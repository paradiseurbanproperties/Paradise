import { spawnSync } from "node:child_process";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const password = "Paradise-Auth-2026!";
const termsVersion = "draft-2026-11-28";

async function signIn(page: Page, email: string) {
  await page.goto("/iniciar-sesion");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await expect.poll(async () => page.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
}

async function startConversation(page: Page, listingId: string, title: string, message: string) {
  await page.goto(`/publicaciones/${listingId}`);
  await page.getByLabel(`Primer mensaje para ${title}`).fill(message);
  await page.getByRole("button", { name: "Enviar mensaje" }).click();
  await expect(page).toHaveURL(/\/cuenta\/mensajes\/[0-9a-f-]{36}$/i);
  return new URL(page.url()).pathname;
}

async function sendOffer(page: Page, conversationPath: string, amount: string) {
  await page.goto(conversationPath);
  await page.getByLabel("Importe de la oferta (MXN)").fill(amount);
  await page.getByRole("button", { name: "Enviar oferta" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Tu oferta quedó registrada" })).toBeVisible();
}

function cleanupLocalListing(listingId: string) {
  if (!/^\w{8}-(?:\w{4}-){3}\w{12}$/.test(listingId)) throw new Error("ID de prueba inválido para limpieza local.");

  const environment = { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1", SUPABASE_NO_UPDATE_NOTIFIER: "1" };
  const runLocalQuery = (query: string, readOnly = false) => {
    const args = ["dlx", "supabase@3.4.0", "db", "query"];
    if (readOnly) args.push("--read-only");
    args.push(query);
    const result = spawnSync("pnpm", args, { encoding: "utf8", env: environment, timeout: 30_000 });
    const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
    if (result.error) throw new Error(`La CLI local no pudo ejecutarse (${result.error.name}).`);
    if (result.status !== 0) {
      let detail = "sin detalle SQL";
      try {
        const payload = JSON.parse(result.stdout ?? "") as { error?: { message?: unknown } };
        if (typeof payload.error?.message === "string") detail = payload.error.message.slice(0, 240);
      } catch {
        detail = "respuesta de error no estructurada";
      }
      throw new Error(`Falló una consulta local de limpieza (exit ${result.status ?? "unknown"}: ${detail}).`);
    }
    // CLI v3 targets local by default; the write query intentionally has no --remote flag.
    if (readOnly && !output.includes("Target: local stack (127.0.0.1:54322)")) {
      throw new Error("La limpieza se detuvo porque la consulta preflight no confirmó loopback 127.0.0.1:54322.");
    }
    return output;
  };

  runLocalQuery("select 1", true);

  const sql = `do $cleanup$
begin
alter table public.offer_status_history disable trigger offer_status_history_append_only;
alter table public.transaction_status_history disable trigger transaction_status_history_append_only;
delete from public.transaction_status_history where transaction_id in (
  select id from public.transactions where listing_id = '${listingId}'::uuid
);
alter table public.commission_status_history disable trigger commission_history_no_update_or_delete;
delete from public.commission_status_history where commission_id in (
  select id from public.commissions where transaction_id in (
    select id from public.transactions where listing_id = '${listingId}'::uuid
  )
);
alter table public.commission_status_history enable trigger commission_history_no_update_or_delete;
delete from public.commissions where transaction_id in (
  select id from public.transactions where listing_id = '${listingId}'::uuid
);
delete from public.transactions where listing_id = '${listingId}'::uuid;
delete from public.offer_status_history where offer_id in (
  select offers.id from public.offers as offers
  join public.conversations as conversations on conversations.id = offers.conversation_id
  where conversations.listing_id = '${listingId}'::uuid
);
delete from public.offers where conversation_id in (
  select id from public.conversations where listing_id = '${listingId}'::uuid
);
delete from public.conversations where listing_id = '${listingId}'::uuid;
delete from public.listings where id = '${listingId}'::uuid;
alter table public.offer_status_history enable trigger offer_status_history_append_only;
alter table public.transaction_status_history enable trigger transaction_status_history_append_only;
end;
$cleanup$`;

  runLocalQuery(sql);
}

test("ofertas en paralelo reservan una sola venta, permiten cancelar y cerrar fuera de Paradise", async ({ browser }) => {
  test.setTimeout(180_000);
  const apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  expect(apiUrl).toBe("http://127.0.0.1:54321");
  expect(serviceRoleKey).toBeTruthy();

  const service = createClient(apiUrl!, serviceRoleKey!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const suffix = Date.now().toString().slice(-8);
  const identities = [
    { email: `offer-seller-${suffix}@example.test`, username: `offerseller_${suffix}`, name: "Vendedora de prueba" },
    { email: `offer-buyer-one-${suffix}@example.test`, username: `offerbuyer1_${suffix}`, name: "Compradora uno" },
    { email: `offer-buyer-two-${suffix}@example.test`, username: `offerbuyer2_${suffix}`, name: "Compradora dos" },
  ];
  const users: Array<{ id: string; email: string }> = [];
  const contexts: BrowserContext[] = [];
  let listingId: string | null = null;
  let testFailure: unknown;

  try {
    for (const identity of identities) {
      const { data, error } = await service.auth.admin.createUser({
        email: identity.email,
        password,
        email_confirm: true,
        user_metadata: {
          username: identity.username,
          display_name: identity.name,
          terms_version: termsVersion,
          privacy_version: termsVersion,
        },
      });
      if (error || !data.user) throw new Error("No se pudo preparar una cuenta ficticia para ofertas locales.");
      users.push({ id: data.user.id, email: identity.email });
    }

    const reviewedAt = new Date().toISOString();
    const { error: verificationError } = await service.from("verification_requests").insert(
      users.map(({ id }) => ({
        user_id: id,
        status: "approved",
        is_demo: true,
        reviewed_at: reviewedAt,
        closed_at: reviewedAt,
      })),
    );
    if (verificationError) throw new Error("No se pudieron preparar verificaciones ficticias para ofertas.");

    const { data: category, error: categoryError } = await service
      .from("categories")
      .select("id")
      .eq("slug", "tecnologia")
      .single();
    if (categoryError || !category) throw new Error("No se encontró la categoría local para el fixture de ofertas.");

    const title = `Consola circular ${suffix}`;
    const { data: listing, error: listingError } = await service.from("listings").insert({
      seller_id: users[0]!.id,
      category_id: category.id,
      title,
      description: "Artículo ficticio de prueba para validar ofertas y reserva en dos sesiones locales.",
      physical_condition: "good",
      circularity_type: "reused",
      price_mxn_minor: 18500,
      currency: "MXN",
      status: "active",
      delivery_options: ["pickup"],
    }).select("id").single();
    if (listingError || !listing) throw new Error("No se pudo preparar la publicación ficticia.");
    listingId = listing.id;

    const buyerOneContext = await browser.newContext();
    const buyerTwoContext = await browser.newContext();
    const sellerOneContext = await browser.newContext();
    const sellerTwoContext = await browser.newContext();
    contexts.push(buyerOneContext, buyerTwoContext, sellerOneContext, sellerTwoContext);
    const buyerOnePage = await buyerOneContext.newPage();
    const buyerTwoPage = await buyerTwoContext.newPage();
    const sellerOnePage = await sellerOneContext.newPage();
    const sellerTwoPage = await sellerTwoContext.newPage();

    await signIn(buyerOnePage, identities[1]!.email);
    const buyerOneConversation = await startConversation(buyerOnePage, listing.id, title, "Me interesa la consola.");
    await sendOffer(buyerOnePage, buyerOneConversation, "150.00");

    await signIn(buyerTwoPage, identities[2]!.email);
    const buyerTwoConversation = await startConversation(buyerTwoPage, listing.id, title, "También me interesa.");
    await sendOffer(buyerTwoPage, buyerTwoConversation, "160.00");

    await Promise.all([
      signIn(sellerOnePage, identities[0]!.email),
      signIn(sellerTwoPage, identities[0]!.email),
    ]);
    await Promise.all([
      sellerOnePage.goto(buyerOneConversation),
      sellerTwoPage.goto(buyerTwoConversation),
    ]);
    await Promise.all([
      expect(sellerOnePage.getByRole("button", { name: "Aceptar y reservar" })).toBeVisible(),
      expect(sellerTwoPage.getByRole("button", { name: "Aceptar y reservar" })).toBeVisible(),
    ]);

    await Promise.all([
      sellerOnePage.getByRole("button", { name: "Aceptar y reservar" }).click(),
      sellerTwoPage.getByRole("button", { name: "Aceptar y reservar" }).click(),
    ]);
    await Promise.all([
      expect(sellerOnePage).toHaveURL(/oferta=(aceptada|cerrada)$/),
      expect(sellerTwoPage).toHaveURL(/oferta=(aceptada|cerrada)$/),
    ]);
    const sellerOneAfterRace = sellerOnePage.url();
    const sellerTwoAfterRace = sellerTwoPage.url();
    const sellerOneOutcome = new URL(sellerOneAfterRace).searchParams.get("oferta");
    const sellerTwoOutcome = new URL(sellerTwoAfterRace).searchParams.get("oferta");
    expect([sellerOneOutcome, sellerTwoOutcome].sort()).toEqual(["aceptada", "cerrada"]);
    const acceptedPath = sellerOneOutcome === "aceptada" ? buyerOneConversation : buyerTwoConversation;

    const acceptedSellerPage = acceptedPath === buyerOneConversation ? sellerOnePage : sellerTwoPage;
    const cancelButton = acceptedSellerPage.getByRole("button", { name: "Cancelar antes del pago" });
    await expect(cancelButton).toBeVisible();
    await cancelButton.click();
    await expect(acceptedSellerPage).toHaveURL(/operacion=cancelada/);
    await expect(acceptedSellerPage.getByText("La operación se canceló antes del pago y el artículo volvió a estar disponible.")).toBeVisible();

    await Promise.all([
      sendOffer(buyerOnePage, buyerOneConversation, "140.00"),
      sendOffer(buyerTwoPage, buyerTwoConversation, "145.00"),
    ]);
    await acceptedSellerPage.goto("/cuenta/publicaciones");
    const externalAmount = acceptedSellerPage.getByLabel("Precio acordado fuera de Paradise (MXN)");
    await externalAmount.fill("180.00");
    await acceptedSellerPage.getByRole("button", { name: "Registrar venta externa" }).click();
    await expect(acceptedSellerPage).toHaveURL(/externa=registrada/);
    await expect(acceptedSellerPage.getByText("Registramos el cierre externo. No se contabiliza como pago, comisión o ingreso de Paradise.")).toBeVisible();
    await expect(acceptedSellerPage.getByText("Vendida", { exact: true })).toBeVisible();

    await buyerOnePage.goto(buyerOneConversation);
    await buyerTwoPage.goto(buyerTwoConversation);
    await expect(buyerOnePage.getByText("Tu oferta · Rechazada", { exact: true }).first()).toBeVisible();
    await expect(buyerTwoPage.getByText("Tu oferta · Rechazada", { exact: true }).first()).toBeVisible();
  } catch (error) {
    testFailure = error;
  } finally {
    await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
    let cleanupFailure: unknown;
    try {
      if (listingId) cleanupLocalListing(listingId);
    } catch (error) {
      cleanupFailure = error;
    }
    for (const user of users) {
      const { error } = await service.auth.admin.deleteUser(user.id);
      if (error) cleanupFailure ??= new Error("No se pudo limpiar una cuenta sintética de ofertas locales.");
    }
    if (testFailure) throw testFailure;
    if (cleanupFailure) throw cleanupFailure;
  }
});
