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

test("dos participantes reciben mensajes privados en tiempo real y un tercero no abre el hilo", async ({ browser }) => {
  test.setTimeout(120_000);
  const apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  expect(apiUrl).toBe("http://127.0.0.1:54321");
  expect(serviceRoleKey).toBeTruthy();

  const service = createClient(apiUrl!, serviceRoleKey!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const suffix = Date.now().toString().slice(-8);
  const identities = [
    { email: `message-buyer-${suffix}@example.test`, username: `msgbuyer_${suffix}`, name: "Compradora de prueba" },
    { email: `message-seller-${suffix}@example.test`, username: `msgseller_${suffix}`, name: "Vendedora de prueba" },
    { email: `message-third-${suffix}@example.test`, username: `msgthird_${suffix}`, name: "Tercera de prueba" },
  ];
  const users: Array<{ id: string; email: string }> = [];
  const contexts: BrowserContext[] = [];
  let listingId: string | null = null;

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
      if (error || !data.user) throw new Error("No se pudo preparar una cuenta ficticia para mensajería local.");
      users.push({ id: data.user.id, email: identity.email });
    }

    const reviewedAt = new Date().toISOString();
    const { error: verificationError } = await service.from("verification_requests").insert(
      users.slice(0, 2).map(({ id }) => ({
        user_id: id,
        status: "approved",
        is_demo: true,
        reviewed_at: reviewedAt,
        closed_at: reviewedAt,
      })),
    );
    if (verificationError) throw new Error("No se pudieron preparar las verificaciones ficticias.");

    const { data: category, error: categoryError } = await service
      .from("categories")
      .select("id")
      .eq("slug", "tecnologia")
      .single();
    if (categoryError || !category) throw new Error("No se encontró la categoría local para el fixture.");

    const { data: listing, error: listingError } = await service.from("listings").insert({
      seller_id: users[1]!.id,
      category_id: category.id,
      title: "Lámpara de prueba de mensajería",
      description: "Artículo ficticio para comprobar una conversación privada entre dos sesiones locales.",
      physical_condition: "good",
      circularity_type: "reused",
      price_mxn_minor: 18500,
      currency: "MXN",
      status: "active",
      delivery_options: ["pickup"],
    }).select("id").single();
    if (listingError || !listing) throw new Error("No se pudo preparar la publicación sintética.");
    listingId = listing.id;

    const buyerContext = await browser.newContext();
    const sellerContext = await browser.newContext();
    const thirdContext = await browser.newContext();
    contexts.push(buyerContext, sellerContext, thirdContext);
    const buyerPage = await buyerContext.newPage();
    const sellerPage = await sellerContext.newPage();
    const thirdPage = await thirdContext.newPage();

    await signIn(buyerPage, identities[0]!.email);
    await buyerPage.goto(`/publicaciones/${listing.id}`);
    await buyerPage.getByLabel("Primer mensaje para Lámpara de prueba de mensajería").fill("Hola, ¿sigue disponible?");
    await buyerPage.getByRole("button", { name: "Enviar mensaje" }).click();
    await expect(buyerPage).toHaveURL(/\/cuenta\/mensajes\/[0-9a-f-]{36}$/i);
    const conversationPath = new URL(buyerPage.url()).pathname;
    await expect(buyerPage.getByText("Actualización en tiempo real conectada.", { exact: true })).toBeVisible({ timeout: 20_000 });

    await signIn(sellerPage, identities[1]!.email);
    await expect(sellerPage.getByRole("link", { name: "Notificaciones (1 sin leer)" })).toBeVisible();
    await sellerPage.goto("/cuenta/notificaciones");
    await expect(sellerPage.getByRole("heading", { name: "Notificaciones." })).toBeVisible();
    const firstNotification = sellerPage.locator(".notification-card").filter({ hasText: identities[0]!.name });
    await expect(firstNotification).toContainText("Lámpara de prueba de mensajería");
    await expect(sellerPage.getByText("1 sin leer", { exact: true })).toBeVisible();
    await firstNotification.getByRole("button", { name: "Marcar como leída" }).click();
    await expect(sellerPage.locator(".notification-card").filter({ hasText: identities[0]!.name })).toHaveAttribute("aria-label", "Notificación leída");
    await expect(sellerPage.getByText("0 sin leer", { exact: true })).toBeVisible();

    await buyerPage.getByLabel("Tu mensaje").fill("Mensaje en tiempo real desde comprador.");
    await buyerPage.getByRole("button", { name: "Enviar mensaje" }).click();
    await expect(buyerPage.getByText("Mensaje en tiempo real desde comprador.", { exact: true })).toBeVisible();
    await expect(sellerPage.locator(".notification-card--unread")).toHaveCount(1, { timeout: 20_000 });
    await expect(sellerPage.getByText("1 sin leer", { exact: true })).toBeVisible();

    await sellerPage.goto("/cuenta/mensajes");
    const inboxRow = sellerPage.locator(".conversation-summary").filter({ hasText: "Lámpara de prueba de mensajería" });
    await expect(inboxRow).toContainText("Mensaje en tiempo real desde comprador.");
    await inboxRow.locator(".conversation-summary__main").click();
    await expect(sellerPage.getByText("Actualización en tiempo real conectada.", { exact: true })).toBeVisible({ timeout: 20_000 });

    await expect(sellerPage.getByText("Mensaje en tiempo real desde comprador.", { exact: true })).toBeVisible({ timeout: 20_000 });

    await sellerPage.getByLabel("Tu mensaje").fill("Respuesta en tiempo real desde vendedora.");
    await sellerPage.getByRole("button", { name: "Enviar mensaje" }).click();
    await expect(buyerPage.getByText("Respuesta en tiempo real desde vendedora.", { exact: true })).toBeVisible({ timeout: 20_000 });

    await signIn(thirdPage, identities[2]!.email);
    const deniedResponse = await thirdPage.goto(conversationPath);
    expect(deniedResponse?.status()).toBe(404);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    if (listingId) {
      const { error } = await service.from("listings").delete().eq("id", listingId);
      if (error) throw new Error("No se pudo limpiar la publicación sintética de mensajería.");
    }
    for (const user of users) {
      const { error } = await service.auth.admin.deleteUser(user.id);
      if (error) throw new Error("No se pudo limpiar una cuenta sintética de mensajería.");
    }
  }
});
