import { expect, test } from "@playwright/test";

const password = "Paradise-Auth-2026!";

test("registro rechaza un token CAPTCHA falso en Supabase Auth", async ({ page }) => {
  test.skip(process.env.LOCAL_TURNSTILE_MODE !== "fail", "requiere el secreto oficial de prueba Turnstile Always fail");
  await page.goto("/registro");
  await page.getByLabel("Nombre visible").fill("Cuenta CAPTCHA Falsa");
  await page.getByLabel("Nombre de usuario").fill(`captcha_${Date.now()}`);
  await page.getByLabel("Correo electrónico").fill(`captcha-${Date.now()}@example.test`);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByLabel(/He leído y acepto/).check();
  await page.locator('input[name="captchaToken"]').evaluate((element) => {
    (element as HTMLInputElement).value = "token-invalido-de-prueba";
  });
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.locator(".form-feedback--error")).toContainText("No se pudo validar la verificación antiabuso", { timeout: 20_000 });
});

test("registro, confirmación por correo y perfil privado/público funcionan localmente", async ({ page, request }) => {
  const email = `auth-${Date.now()}@example.test`;
  const username = `paradise_${Date.now().toString().slice(-8)}`;
  const displayName = "Cuenta Paradise Local";

  await page.goto("/registro");
  await page.getByLabel("Nombre visible").fill(displayName);
  await page.getByLabel("Nombre de usuario").fill(username);
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByLabel(/He leído y acepto/).check();
  await expect.poll(async () => page.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("status")).toContainText("recibirás un mensaje para confirmar la cuenta");

  const mailpit = process.env.LOCAL_MAILPIT_URL ?? "http://127.0.0.1:54324";
  let messageId = "";
  await expect.poll(async () => {
    const response = await request.get(`${mailpit}/api/v1/messages?limit=20`);
    if (!response.ok()) return "";
    const payload = await response.json() as { messages?: Array<{ ID: string; To?: Array<{ Address?: string }> }> };
    messageId = payload.messages?.find((message) => message.To?.some((recipient) => recipient.Address?.toLowerCase() === email))?.ID ?? "";
    return messageId;
  }, { timeout: 15_000 }).not.toBe("");

  const mailResponse = await request.get(`${mailpit}/api/v1/message/${encodeURIComponent(messageId)}`);
  expect(mailResponse.ok()).toBeTruthy();
  const message = await mailResponse.json() as { HTML?: string; Text?: string };
  const confirmationContent = `${message.HTML ?? ""}\n${message.Text ?? ""}`.replaceAll("&amp;", "&");
  const verificationUrl = confirmationContent.match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/)?.[0];
  expect(verificationUrl, "Mailpit debe contener el enlace de confirmación de Supabase Auth").toBeTruthy();
  const confirmationResponse = await page.goto(verificationUrl!);
  const authCookies = (await page.context().cookies()).filter((cookie) => cookie.name.includes("auth-token"));
  const redirectChain: string[] = [];
  for (let requestNode = confirmationResponse?.request(); requestNode; requestNode = requestNode.redirectedFrom() ?? undefined) {
    const url = new URL(requestNode.url());
    redirectChain.push(`${url.origin}${url.pathname}`);
  }
  console.log(`[auth callback] final=${new URL(page.url()).origin}${new URL(page.url()).pathname}; chain=${redirectChain.join(" <- ")}; cookies=${authCookies.map((cookie) => `${cookie.name}@${cookie.domain}`).join(",") || "none"}`);

  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(displayName);
  await expect(page.getByText("Confirmado", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Perfil público" }).click();
  await page.getByLabel("Municipio o zona aproximada").fill("Coyoacán");
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByRole("status")).toHaveText("Tu perfil se guardó.");
  await page.getByRole("link", { name: new RegExp(username) }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(displayName);
  await expect(page.getByText("Coyoacán", { exact: true })).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toHaveCount(0);

  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/recuperar");
  await page.getByLabel("Correo electrónico").fill(email);
  await expect.poll(async () => page.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
  await page.getByRole("button", { name: "Enviar instrucciones" }).click();
  await expect(page.getByRole("status")).toContainText("Si existe una cuenta con ese correo");

  let recoveryMessageId = "";
  await expect.poll(async () => {
    const response = await request.get(`${mailpit}/api/v1/messages?limit=20`);
    if (!response.ok()) return "";
    const payload = await response.json() as { messages?: Array<{ ID: string; Subject?: string; To?: Array<{ Address?: string }> }> };
    recoveryMessageId = payload.messages?.find((message) =>
      /reset|password/i.test(message.Subject ?? "")
      && message.To?.some((recipient) => recipient.Address?.toLowerCase() === email),
    )?.ID ?? "";
    return recoveryMessageId;
  }, { timeout: 15_000 }).not.toBe("");

  const recoveryResponse = await request.get(`${mailpit}/api/v1/message/${encodeURIComponent(recoveryMessageId)}`);
  expect(recoveryResponse.ok()).toBeTruthy();
  const recoveryMessage = await recoveryResponse.json() as { HTML?: string; Text?: string };
  const recoveryContent = `${recoveryMessage.HTML ?? ""}\n${recoveryMessage.Text ?? ""}`.replaceAll("&amp;", "&");
  const recoveryUrl = recoveryContent.match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/)?.[0];
  expect(recoveryUrl, "Mailpit debe contener el enlace local de recuperación").toBeTruthy();
  await page.goto(recoveryUrl!);
  await expect(page).toHaveURL(/\/nueva-contrasena$/);
  await page.getByLabel("Nueva contraseña").fill("Paradise-Auth-2027!");
  await page.getByLabel("Confirma la contraseña").fill("Paradise-Auth-2027!");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page).toHaveURL(/\/cuenta\?password=updated$/);

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.goto("/iniciar-sesion");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill("Paradise-Auth-2027!");
  await expect.poll(async () => page.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(displayName);
});
