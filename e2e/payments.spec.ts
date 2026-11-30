import { spawnSync } from "node:child_process";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { setLocalCaptchaTestResponse } from "./helpers";

const password = "Paradise-Auth-2026!";
const termsVersion = "draft-2026-11-28";

async function signIn(page: Page, email: string) {
  await page.goto("/iniciar-sesion");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await setLocalCaptchaTestResponse(page);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
}

function localSql(query: string, readOnly = false) {
  const args = ["dlx", "supabase@3.4.0", "db", "query"];
  if (readOnly) args.push("--read-only");
  args.push(query);
  const result = spawnSync("pnpm", args, {
    encoding: "utf8",
    timeout: 30_000,
    env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1", SUPABASE_NO_UPDATE_NOTIFIER: "1" },
  });
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  if (result.error || result.status !== 0) throw new Error("Falló una consulta local del E2E de pagos.");
  if (readOnly && !output.includes("Target: local stack (127.0.0.1:54322)")) {
    throw new Error("El E2E detuvo la limpieza porque no confirmó la base loopback.");
  }
}

function cleanupLocalListings(listingIds: string[]) {
  if (listingIds.length < 1 || listingIds.length > 4
      || listingIds.some((id) => !/^\w{8}-(?:\w{4}-){3}\w{12}$/.test(id))) throw new Error("IDs locales inválidos.");
  const ids = listingIds.map((id) => `'${id}'::uuid`).join(", ");
  localSql("select 1", true);
  localSql(`do $cleanup$
begin
  alter table public.financial_ledger disable trigger financial_ledger_no_update_or_delete;
  delete from public.financial_ledger where transaction_id in (select id from public.transactions where listing_id in (${ids})) and reversal_of is not null;
  delete from public.financial_ledger where transaction_id in (select id from public.transactions where listing_id in (${ids}));
  alter table public.financial_ledger enable trigger financial_ledger_no_update_or_delete;
  alter table public.refunds disable trigger refunds_no_update_or_delete;
  delete from public.refunds where transaction_id in (select id from public.transactions where listing_id in (${ids}));
  alter table public.refunds enable trigger refunds_no_update_or_delete;
  alter table public.payment_events disable trigger payment_events_no_update_or_delete;
  delete from public.payment_events where payment_id in (select id from public.payments where transaction_id in (select id from public.transactions where listing_id in (${ids})));
  alter table public.payment_events enable trigger payment_events_no_update_or_delete;
  delete from public.payments where transaction_id in (select id from public.transactions where listing_id in (${ids}));
  alter table public.commission_status_history disable trigger commission_history_no_update_or_delete;
  delete from public.commission_status_history where commission_id in (select id from public.commissions where transaction_id in (select id from public.transactions where listing_id in (${ids})));
  alter table public.commission_status_history enable trigger commission_history_no_update_or_delete;
  delete from public.commissions where transaction_id in (select id from public.transactions where listing_id in (${ids}));
  alter table public.review_moderation_events disable trigger review_moderation_events_append_only;
  delete from public.review_moderation_events where report_id in (
    select id from public.review_reports where review_id in (select id from public.reviews where transaction_id in (select id from public.transactions where listing_id in (${ids})))
  );
  alter table public.review_moderation_events enable trigger review_moderation_events_append_only;
  delete from public.review_reports where review_id in (select id from public.reviews where transaction_id in (select id from public.transactions where listing_id in (${ids})));
  delete from public.reviews where transaction_id in (select id from public.transactions where listing_id in (${ids}));
  alter table public.transaction_status_history disable trigger transaction_status_history_append_only;
  delete from public.transaction_status_history where transaction_id in (select id from public.transactions where listing_id in (${ids}));
  alter table public.transaction_status_history enable trigger transaction_status_history_append_only;
  delete from public.transactions where listing_id in (${ids});
  alter table public.offer_status_history disable trigger offer_status_history_append_only;
  delete from public.offer_status_history where offer_id in (
    select offers.id from public.offers as offers join public.conversations as conversations on conversations.id = offers.conversation_id
    where conversations.listing_id in (${ids})
  );
  alter table public.offer_status_history enable trigger offer_status_history_append_only;
  delete from public.offers where conversation_id in (select id from public.conversations where listing_id in (${ids}));
  delete from public.conversations where listing_id in (${ids});
  delete from public.listings where id in (${ids});
end;
$cleanup$`);
}

test("el comprador resuelve un intento pendiente, completa la entrega y puede reembolsar antes de ella", async ({ browser }) => {
  test.setTimeout(180_000);
  const apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  expect(apiUrl).toBe("http://127.0.0.1:54321");
  expect(serviceRoleKey).toBeTruthy();
  const service = createClient(apiUrl!, serviceRoleKey!, { auth: { autoRefreshToken: false, persistSession: false } });
  const suffix = Date.now().toString().slice(-8);
  const identities = [
    { email: `payment-seller-${suffix}@example.test`, username: `payseller_${suffix}`, name: "Vendedora de prueba" },
    { email: `payment-buyer-${suffix}@example.test`, username: `paybuyer_${suffix}`, name: "Compradora de prueba" },
  ];
  const users: Array<{ id: string; email: string }> = [];
  const contexts: BrowserContext[] = [];
  const listingIds: string[] = [];
  let failure: unknown;

  try {
    for (const identity of identities) {
      const { data, error } = await service.auth.admin.createUser({
        email: identity.email,
        password,
        email_confirm: true,
        user_metadata: { username: identity.username, display_name: identity.name, terms_version: termsVersion, privacy_version: termsVersion },
      });
      if (error || !data.user) throw new Error("No se pudo preparar una cuenta sintética local.");
      users.push({ id: data.user.id, email: identity.email });
    }

    const reviewedAt = new Date().toISOString();
    const { error: verificationError } = await service.from("verification_requests").insert(
      users.map(({ id }) => ({ user_id: id, status: "approved", is_demo: true, reviewed_at: reviewedAt, closed_at: reviewedAt })),
    );
    if (verificationError) throw new Error("No se prepararon las verificaciones sintéticas.");
    const { data: category, error: categoryError } = await service.from("categories").select("id").eq("slug", "tecnologia").single();
    if (categoryError || !category) throw new Error("No se encontró la categoría para el E2E.");

    const title = `Artículo de pago simulado ${suffix}`;
    const { data: listing, error: listingError } = await service.from("listings").insert({
      seller_id: users[0]!.id,
      category_id: category.id,
      title,
      description: "Artículo sintético para probar el flujo académico de pago de Paradise.",
      physical_condition: "good",
      circularity_type: "reused",
      price_mxn_minor: 10005,
      currency: "MXN",
      status: "active",
      delivery_options: ["pickup"],
      weight_grams: 2500,
    }).select("id").single();
    if (listingError || !listing) throw new Error("No se pudo crear el artículo ficticio.");
    listingIds.push(listing.id);

    const buyerContext = await browser.newContext();
    const sellerContext = await browser.newContext();
    contexts.push(buyerContext, sellerContext);
    const buyer = await buyerContext.newPage();
    const seller = await sellerContext.newPage();
    await Promise.all([signIn(buyer, identities[1]!.email), signIn(seller, identities[0]!.email)]);

    await buyer.goto(`/publicaciones/${listing.id}`);
    await buyer.getByLabel(`Primer mensaje para ${title}`).fill("Quiero comprar este artículo en la demostración.");
    await buyer.getByRole("button", { name: "Enviar mensaje" }).click();
    await expect(buyer).toHaveURL(/\/cuenta\/mensajes\/[0-9a-f-]{36}$/i);
    const conversationPath = new URL(buyer.url()).pathname;
    await buyer.getByLabel("Importe de la oferta (MXN)").fill("100.05");
    await buyer.getByRole("button", { name: "Enviar oferta" }).click();
    await expect(buyer.getByRole("status").filter({ hasText: "Tu oferta quedó registrada" })).toBeVisible();

    await seller.goto(conversationPath);
    await seller.getByRole("button", { name: "Aceptar y reservar" }).click();
    await expect(seller).toHaveURL(/oferta=aceptada/);
    await expect(seller.getByText("Comisión calculada", { exact: true })).toBeVisible();
    await expect(seller.getByText("Neto estimado del vendedor: $90.04")).toBeVisible();

    await buyer.goto(conversationPath);
    await buyer.getByLabel("Resultado del simulador académico").selectOption("pending");
    await buyer.getByRole("button", { name: "Probar pago simulado" }).click();
    await expect(buyer).toHaveURL(/pago=pendiente/);
    await buyer.getByLabel("Resultado del simulador académico").selectOption("success");
    await buyer.getByRole("button", { name: "Resolver intento simulado" }).click();
    await expect(buyer).toHaveURL(/pago=simulado/);
    await expect(buyer.getByText("El resultado de éxito fue simulado. No se realizó ningún cobro ni transferencia.")).toBeVisible();
    await expect(buyer.getByText("Pendiente de entrega", { exact: true })).toBeVisible();

    await seller.goto(conversationPath);
    await seller.getByRole("button", { name: "Confirmar entrega" }).click();
    await expect(seller).toHaveURL(/operacion=entregada/);
    await buyer.goto(conversationPath);
    await buyer.getByRole("button", { name: "Confirmar y completar compra" }).click();
    await expect(buyer).toHaveURL(/operacion=completada/);
    await expect(buyer.getByText("La compra quedó completada.")).toBeVisible();

    await buyer.goto("/cuenta/impacto");
    await expect(buyer.getByRole("heading", { name: "Mi impacto" })).toBeVisible();
    await expect(buyer.locator(".account-status")).toContainText("Compras completadas");
    await expect(buyer.locator(".account-status")).toContainText("2500 g");
    await expect(buyer.getByText(/CO₂, agua y residuos: no disponibles/)).toBeVisible();
    await seller.goto("/cuenta/impacto");
    await expect(seller.locator(".account-status")).toContainText("Ventas completadas");
    await expect(seller.locator(".account-status > div").filter({ hasText: "Ventas completadas" })).toContainText("1");
    await expect(seller.locator(".account-status")).toContainText("2500 g");

    await buyer.goto(conversationPath);

    const buyerReview = "La compra fue clara y la entrega se completó en buen estado.";
    await buyer.getByLabel("Calificación").selectOption("4");
    await buyer.getByLabel("Tu opinión (5 a 1,000 caracteres)").fill(buyerReview);
    await buyer.getByRole("button", { name: "Guardar opinión" }).click();
    await expect(buyer).toHaveURL(/resena=guardada/);
    await buyer.goto(`/perfil/${identities[0]!.username}`);
    await expect(buyer.getByText(buyerReview)).toHaveCount(0);

    const sellerReview = "La compradora se comunicó con respeto y cumplió el acuerdo.";
    await seller.goto(conversationPath);
    await seller.getByLabel("Calificación").selectOption("5");
    await seller.getByLabel("Tu opinión (5 a 1,000 caracteres)").fill(sellerReview);
    await seller.getByRole("button", { name: "Guardar opinión" }).click();
    await expect(seller).toHaveURL(/resena=guardada/);

    await buyer.goto(`/perfil/${identities[0]!.username}`);
    await expect(buyer.getByText(buyerReview)).toBeVisible();
    await expect(buyer.getByText("4.00", { exact: true })).toBeVisible();
    await buyer.goto("/cuenta/operaciones");
    await expect(buyer.getByRole("heading", { name: "Mis compras", exact: true })).toBeVisible();
    await expect(buyer.getByText(title, { exact: true })).toBeVisible();
    await seller.goto(`/perfil/${identities[1]!.username}`);
    await expect(seller.getByText(sellerReview)).toBeVisible();
    await expect(seller.getByText("5.00", { exact: true })).toBeVisible();
    await seller.goto(`/perfil/${identities[0]!.username}`);
    await seller.goto("/cuenta/operaciones");
    await expect(seller.getByRole("heading", { name: "Mis ventas", exact: true })).toBeVisible();
    await expect(seller.getByText(title, { exact: true })).toBeVisible();
    await seller.goto(`/perfil/${identities[0]!.username}`);
    await seller.getByLabel("Tu respuesta pública (5 a 500 caracteres)").fill("Gracias por tu opinión y por cuidar el artículo.");
    await seller.getByRole("button", { name: "Responder una vez" }).click();
    await expect(seller.getByText("Gracias por tu opinión y por cuidar el artículo.")).toBeVisible();

    await buyer.goto(`/perfil/${identities[0]!.username}`);
    await expect(buyer.getByText("Gracias por tu opinión y por cuidar el artículo.")).toBeVisible();

    const refundTitle = `Artículo de reembolso simulado ${suffix}`;
    const { data: refundListing, error: refundListingError } = await service.from("listings").insert({
      seller_id: users[0]!.id,
      category_id: category.id,
      title: refundTitle,
      description: "Segundo artículo sintético para probar reembolsos académicos.",
      physical_condition: "good",
      circularity_type: "reused",
      price_mxn_minor: 10005,
      currency: "MXN",
      status: "active",
      delivery_options: ["pickup"],
    }).select("id").single();
    if (refundListingError || !refundListing) throw new Error("No se pudo preparar el artículo local para reembolso.");
    listingIds.push(refundListing.id);
    await buyer.goto(`/publicaciones/${refundListing.id}`);
    await buyer.getByLabel(`Primer mensaje para ${refundTitle}`).fill("Quiero comprar este segundo artículo para probar el reembolso.");
    await buyer.getByRole("button", { name: "Enviar mensaje" }).click();
    await expect(buyer).toHaveURL(/\/cuenta\/mensajes\/[0-9a-f-]{36}$/i);
    const refundConversationPath = new URL(buyer.url()).pathname;
    await buyer.getByLabel("Importe de la oferta (MXN)").fill("100.05");
    await buyer.getByRole("button", { name: "Enviar oferta" }).click();
    await expect(buyer.getByRole("status").filter({ hasText: "Tu oferta quedó registrada" })).toBeVisible();
    await seller.goto(refundConversationPath);
    await seller.getByRole("button", { name: "Aceptar y reservar" }).click();
    await expect(seller).toHaveURL(/oferta=aceptada/);
    await buyer.goto(refundConversationPath);
    await buyer.getByRole("button", { name: "Probar pago simulado" }).click();
    await expect(buyer).toHaveURL(/pago=simulado/);
    await buyer.getByRole("button", { name: "Solicitar reembolso simulado" }).click();
    await expect(buyer).toHaveURL(/reembolso=simulado/);
    await expect(buyer.getByText("El reembolso quedó registrado en el simulador. No se movió dinero real.")).toBeVisible();
    const { data: reopened, error: reopenedError } = await service.from("listings").select("status").eq("id", refundListing.id).single();
    if (reopenedError || reopened?.status !== "active") throw new Error("El reembolso no reabrió la publicación local.");
  } catch (error) {
    failure = error;
  } finally {
    await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
    let cleanupFailure: unknown;
    try {
      if (listingIds.length) cleanupLocalListings(listingIds);
    } catch (error) {
      cleanupFailure = error;
    }
    for (const user of users) {
      const { error } = await service.auth.admin.deleteUser(user.id);
      if (error) cleanupFailure ??= new Error("No se pudo retirar una cuenta sintética del E2E.");
    }
    if (failure) throw failure;
    if (cleanupFailure) throw cleanupFailure;
  }
});
