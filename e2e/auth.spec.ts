import { createHmac, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { expect, test } from "@playwright/test";

const password = "Paradise-Auth-2026!";

function totpCode(secret: string, now = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const character of secret.replaceAll("=", "").toUpperCase()) {
    const value = alphabet.indexOf(character);
    if (value < 0) throw new Error("Supabase returned an invalid local TOTP secret.");
    bits += value.toString(2).padStart(5, "0");
  }
  const key: number[] = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) {
    key.push(Number.parseInt(bits.slice(index, index + 8), 2));
  }

  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const digest = createHmac("sha1", Buffer.from(key)).update(counter).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 1_000_000).padStart(6, "0");
}

function runLocalSql(statement: string) {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321") {
    throw new Error("El arnés SQL de administración solo admite Supabase en loopback.");
  }
  const cliEnv: NodeJS.ProcessEnv = {
    ...process.env,
    SUPABASE_TELEMETRY_DISABLED: "1",
    SUPABASE_NO_UPDATE_NOTIFIER: "1",
  };
  delete cliEnv.SUPABASE_SERVICE_ROLE_KEY;
  const result = spawnSync("pnpm", ["dlx", "supabase@3.4.0", "db", "query", statement], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: cliEnv,
    timeout: 20_000,
  });
  if (result.error || result.status !== 0) {
    throw new Error("Falló una preparación SQL local; la salida de Supabase se mantiene oculta.");
  }
}

function localTestAdminSql(username: string, action: "grant" | "revoke") {
  if (!/^[a-z0-9_]{3,30}$/.test(username)) throw new Error("Username local inválido para SQL de prueba.");
  const profile = `select id from public.profiles where username = '${username}'`;
  if (action === "grant") {
    runLocalSql(`insert into public.user_roles (user_id, role) select id, 'admin' from public.profiles where username = '${username}' on conflict do nothing`);
    runLocalSql(`do $$ begin if not exists (select 1 from public.user_roles where role = 'admin' and user_id in (${profile})) then raise exception 'local test admin was not created'; end if; end $$`);
    return;
  }
  runLocalSql(`delete from public.user_roles where role = 'admin' and user_id in (${profile})`);
}

function localAuditFinalizerPermission(action: "grant" | "revoke") {
  const direction = action === "grant" ? "to" : "from";
  runLocalSql(`${action} execute on function public.finish_verification_document_access(uuid, text, integer) ${direction} service_role`);
}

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
  test.setTimeout(90_000);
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

  await page.goto("/cuenta/verificacion");
  await page.locator("#verification-document").setInputFiles({
    name: "imagen-falsa.png",
    mimeType: "image/png",
    buffer: Buffer.from("no es una imagen de identidad"),
  });
  await page.getByRole("button", { name: "Enviar demostración" }).click();
  await expect(page.locator(".verification-form [role='alert']")).toContainText("Solo se acepta la imagen ficticia");
  await page.locator("#verification-document").setInputFiles("public/demo/verificacion-ficticia.png");
  await page.getByRole("button", { name: "Enviar demostración" }).click();
  await expect(page.getByRole("status")).toContainText("se envió para revisión local");
  await expect(page.getByText("pending review", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Enviar demostración" })).toBeDisabled();

  const deniedPreview = await page.context().request.get(`/api/admin/verificaciones/${randomUUID()}/documento`);
  expect(deniedPreview.status()).toBe(404);
  expect(deniedPreview.headers()["cache-control"]).toContain("no-store");
  await page.goto("/admin/verificaciones");
  await expect(page).toHaveURL("http://127.0.0.1:3200/");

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

  await page.goto("/cuenta/seguridad");
  await page.getByRole("button", { name: "Configurar autenticador" }).click();
  const secretElement = page.locator(".mfa-secret");
  await expect(secretElement).toBeVisible();
  const totpSecret = (await secretElement.textContent())?.trim().toUpperCase();
  expect(totpSecret).toMatch(/^[A-Z2-7]{16,}$/);
  await page.locator("#mfa-enrollment-code").fill(totpCode(totpSecret!));
  await page.getByRole("button", { name: "Verificar y activar" }).click();
  await expect(page.getByText("Segundo factor verificado en esta sesión.", { exact: true })).toBeVisible();

  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/iniciar-sesion");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill("Paradise-Auth-2027!");
  await expect.poll(async () => page.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion\/mfa\?next=%2Fcuenta$/);
  await page.getByLabel("Código de la app autenticadora").fill(totpCode(totpSecret!));
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(displayName);

  const reviewEmail = `review-${Date.now()}@example.test`;
  const reviewUsername = `review_${Date.now().toString().slice(-8)}`;
  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.goto("/registro");
  await page.getByLabel("Nombre visible").fill("Solicitante Local Ficticio");
  await page.getByLabel("Nombre de usuario").fill(reviewUsername);
  await page.getByLabel("Correo electrónico").fill(reviewEmail);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByLabel(/He leído y acepto/).check();
  await expect.poll(async () => page.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("status")).toContainText("recibirás un mensaje para confirmar la cuenta");

  let reviewMessageId = "";
  await expect.poll(async () => {
    const response = await request.get(`${mailpit}/api/v1/messages?limit=20`);
    if (!response.ok()) return "";
    const payload = await response.json() as { messages?: Array<{ ID: string; To?: Array<{ Address?: string }> }> };
    reviewMessageId = payload.messages?.find((item) => item.To?.some((recipient) => recipient.Address?.toLowerCase() === reviewEmail))?.ID ?? "";
    return reviewMessageId;
  }, { timeout: 15_000 }).not.toBe("");
  const reviewMailResponse = await request.get(`${mailpit}/api/v1/message/${encodeURIComponent(reviewMessageId)}`);
  expect(reviewMailResponse.ok()).toBeTruthy();
  const reviewMail = await reviewMailResponse.json() as { HTML?: string; Text?: string };
  const reviewMailContent = `${reviewMail.HTML ?? ""}\n${reviewMail.Text ?? ""}`.replaceAll("&amp;", "&");
  const reviewVerificationUrl = reviewMailContent.match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/)?.[0];
  expect(reviewVerificationUrl, "Mailpit debe contener la confirmación del solicitante local").toBeTruthy();
  await page.goto(reviewVerificationUrl!);
  await expect(page).toHaveURL(/\/cuenta$/);

  await page.goto("/cuenta/verificacion");
  await page.locator("#verification-document").setInputFiles("public/demo/verificacion-ficticia.png");
  await page.getByRole("button", { name: "Enviar demostración" }).click();
  await expect(page.getByRole("status")).toContainText("se envió para revisión local");
  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();

  await page.goto("/iniciar-sesion");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill("Paradise-Auth-2027!");
  await expect.poll(async () => page.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion\/mfa\?next=%2Fcuenta$/);
  await page.getByLabel("Código de la app autenticadora").fill(totpCode(totpSecret!));
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);

  let auditFinalizerRevoked = false;
  try {
    localTestAdminSql(username, "grant");
    const cronSecret = process.env.CRON_SECRET;
    expect(cronSecret).toBeTruthy();
    runLocalSql(`update public.verification_documents documents set retention_at = pg_catalog.now() - interval '1 minute' from public.verification_requests requests join public.profiles profiles on profiles.id = requests.user_id where documents.request_id = requests.id and profiles.username = '${username}'`);

    const unauthorizedPurge = await request.get("/api/internal/purge-verifications");
    expect(unauthorizedPurge.status()).toBe(401);
    expect(unauthorizedPurge.headers()["cache-control"]).toContain("no-store");

    const purgeResponse = await request.get("/api/internal/purge-verifications", {
      headers: { authorization: `Bearer ${cronSecret}` },
    });
    expect(purgeResponse.status()).toBe(200);
    expect(await purgeResponse.json()).toMatchObject({ removed: 1, failed: 0 });
    runLocalSql(`do $$ declare v_user_id uuid; begin select id into v_user_id from public.profiles where username = '${username}'; if not exists (select 1 from public.verification_requests where user_id = v_user_id and status = 'expired') or exists (select 1 from public.verification_documents where user_id = v_user_id) or not exists (select 1 from public.verification_document_access_events events join public.verification_requests requests on requests.id = events.request_id where requests.user_id = v_user_id and events.event_type = 'purged') then raise exception 'scheduled retention did not purge the expired document'; end if; end $$`);

    await page.goto("/admin/verificaciones");
    await expect(page.getByRole("heading", { name: "Revisión de archivos ficticios." })).toBeVisible();

    const requestCard = page.locator(".verification-card").filter({ hasText: `@${reviewUsername}` });
    await expect(requestCard).toBeVisible();
    const requestId = await requestCard.locator('input[name="requestId"]').inputValue();
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/i);
    const preview = requestCard.locator(".verification-preview");
    await expect(preview).toBeVisible();

    localAuditFinalizerPermission("revoke");
    auditFinalizerRevoked = true;
    try {
      const failedAuditResult = await page.evaluate(async (id) => {
        const response = await fetch(`/api/admin/verificaciones/${id}/documento`, { cache: "no-store" });
        return {
          status: response.status,
          cacheControl: response.headers.get("cache-control"),
          bytes: (await response.arrayBuffer()).byteLength,
        };
      }, requestId);
      expect(failedAuditResult.status).toBe(503);
      expect(failedAuditResult.cacheControl).toContain("no-store");
      expect(failedAuditResult.bytes).toBe(0);
      runLocalSql(`do $$ declare v_actor uuid; begin select id into v_actor from public.profiles where username = '${username}'; if not exists (select 1 from public.verification_document_access_events attempts where attempts.request_id = '${requestId}' and attempts.actor_id = v_actor and attempts.event_type = 'attempt' and not exists (select 1 from public.verification_document_access_events results where results.attempt_id = attempts.id and results.event_type in ('served', 'failed'))) then raise exception 'failed audit did not leave a recorded unserved attempt'; end if; end $$`);
    } finally {
      localAuditFinalizerPermission("grant");
      auditFinalizerRevoked = false;
    }

    const proxyResult = await page.evaluate(async (id) => {
      const response = await fetch(`/api/admin/verificaciones/${id}/documento`, { cache: "no-store" });
      return {
        status: response.status,
        cacheControl: response.headers.get("cache-control"),
        contentType: response.headers.get("content-type"),
        bytes: (await response.arrayBuffer()).byteLength,
      };
    }, requestId);
    expect(proxyResult.status).toBe(200);
    expect(proxyResult.cacheControl).toContain("no-store");
    expect(proxyResult.contentType).toContain("image/jpeg");
    expect(proxyResult.bytes).toBeGreaterThan(0);

    runLocalSql(`do $$ declare v_actor uuid; begin select id into v_actor from public.profiles where username = '${username}'; if not exists (select 1 from public.verification_document_access_events where request_id = '${requestId}' and actor_id = v_actor and event_type = 'attempt') or not exists (select 1 from public.verification_document_access_events where request_id = '${requestId}' and actor_id = v_actor and event_type = 'served') then raise exception 'audited preview events were not recorded'; end if; end $$`);

    await requestCard.getByRole("button", { name: "Guardar decisión" }).click();
    await expect(page.getByRole("status")).toContainText("La decisión quedó registrada y el archivo se eliminó.");
    runLocalSql(`do $$ declare v_reviewer uuid; begin select id into v_reviewer from public.profiles where username = '${username}'; if not exists (select 1 from public.verification_requests where id = '${requestId}' and status = 'approved') or not exists (select 1 from public.verification_reviews where request_id = '${requestId}' and reviewer_id = v_reviewer and decision = 'approved') or exists (select 1 from public.verification_documents where request_id = '${requestId}') or not exists (select 1 from public.verification_document_access_events where request_id = '${requestId}' and event_type = 'purged') then raise exception 'local review or immediate Storage cleanup was incomplete'; end if; end $$`);
  } finally {
    if (auditFinalizerRevoked) localAuditFinalizerPermission("grant");
    localTestAdminSql(username, "revoke");
  }
});
