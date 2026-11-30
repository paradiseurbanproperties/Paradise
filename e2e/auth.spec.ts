import { createHmac, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { expect, test, type BrowserContext } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const password = "Paradise-Auth-2026!";

function safeLocalDiagnostic(value: string) {
  return value
    .replace(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi, "[email]")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[uuid]")
    .replace(/\beyJ[a-zA-Z0-9._-]+/g, "[token]")
    .replace(/[\r\n]+/g, " ")
    .slice(0, 260);
}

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
    const output = `${result.stderr ?? ""}\n${result.stdout ?? ""}`;
    const diagnostics = output.split(/\r?\n/).filter((line) => /\b(ERROR|FATAL|SQLSTATE|error:)\b/i.test(line)).slice(-3).join(" ");
    throw new Error(`Falló una preparación SQL local: ${safeLocalDiagnostic(diagnostics || output.slice(-500))}`);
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

function localTestAdminScopeSql(username: string, grantorUsername: string, action: "delegate-moderation" | "restore-global") {
  if (!/^[a-z0-9_]{3,30}$/.test(username) || !/^[a-z0-9_]{3,30}$/.test(grantorUsername)) {
    throw new Error("Username local inválido para fixture de alcance administrativo.");
  }
  if (action === "delegate-moderation") {
    runLocalSql(`do $$ declare target_id uuid; grantor_id uuid; begin select id into target_id from public.profiles where username = '${username}'; select id into grantor_id from public.profiles where username = '${grantorUsername}'; if target_id is null or grantor_id is null or target_id = grantor_id then raise exception 'local moderation delegation fixture users are invalid'; end if; delete from public.user_roles where user_id = target_id and role = 'admin'; insert into private.admin_permission_grants (user_id, permission_code, granted_by) values (target_id, 'moderation', grantor_id) on conflict (user_id, permission_code) do update set granted_by = excluded.granted_by; if exists (select 1 from public.user_roles where user_id = target_id and role = 'admin') or not exists (select 1 from private.admin_permission_grants where user_id = target_id and permission_code = 'moderation') then raise exception 'local moderation delegation fixture was not created'; end if; end $$`);
    return;
  }
  runLocalSql(`do $$ declare target_id uuid; begin select id into target_id from public.profiles where username = '${username}'; if target_id is null then raise exception 'local test administrator was not found'; end if; delete from private.admin_permission_grants where user_id = target_id and permission_code = 'moderation'; insert into public.user_roles (user_id, role) values (target_id, 'admin') on conflict do nothing; if not exists (select 1 from public.user_roles where user_id = target_id and role = 'admin') then raise exception 'local global admin fixture was not restored'; end if; end $$`);
}

function localAuditFinalizerPermission(action: "grant" | "revoke") {
  const direction = action === "grant" ? "to" : "from";
  runLocalSql(`${action} execute on function public.finish_verification_document_access(uuid, text, integer) ${direction} service_role`);
}

async function cleanupLocalTestData(emails: string[], listingIds: string[]) {
  const apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (apiUrl !== "http://127.0.0.1:54321" || !serviceRoleKey) {
    throw new Error("La limpieza E2E solo admite Supabase local en loopback.");
  }

  const localService = createClient(apiUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: users, error: userError } = await localService.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (userError) throw new Error("No se pudieron consultar las cuentas E2E para limpiarlas.");
  const emailSet = new Set(emails.map((email) => email.toLowerCase()));
  const generatedTestEmail = /^(auth|review|report)-\d+@example\.test$/;
  for (const user of users.users) {
    const localEmail = user.email?.toLowerCase();
    if (!localEmail || (!emailSet.has(localEmail) && !generatedTestEmail.test(localEmail))) continue;

    const { data: ownedListings, error: listingsError } = await localService
      .from("listings")
      .select("id")
      .eq("seller_id", user.id);
    if (listingsError) throw new Error("No se pudieron consultar las publicaciones sintéticas para limpiar.");
    const validListingIds = [...new Set([...listingIds, ...(ownedListings ?? []).map(({ id }) => id)])]
      .filter((id) => /^[0-9a-f-]{36}$/i.test(id));

    const { error: ownReportsError } = await localService
      .from("listing_reports")
      .delete()
      .eq("reporter_id", user.id);
    if (ownReportsError) throw new Error("No se pudieron limpiar las denuncias sintéticas del reportante.");

    if (validListingIds.length) {
      const { error: listingReportsError } = await localService
        .from("listing_reports")
        .delete()
        .in("listing_id", validListingIds);
      if (listingReportsError) throw new Error("No se pudieron limpiar las denuncias de publicaciones sintéticas.");
    }

    if (validListingIds.length) {
      const { data: images, error: imageError } = await localService
        .from("listing_images")
        .select("storage_path")
        .in("listing_id", validListingIds);
      if (imageError) throw new Error("No se pudieron consultar las fotos sintéticas para limpiar Storage.");
      const paths = (images ?? []).map(({ storage_path }) => storage_path);
      if (paths.length) {
        const { error: removalError } = await localService.storage.from("listing-images").remove(paths);
        if (removalError) throw new Error("No se pudieron borrar las fotos sintéticas de Storage local.");
      }
      const { error: listingDeleteError } = await localService.from("listings").delete().in("id", validListingIds);
      if (listingDeleteError) throw new Error("No se pudieron borrar las publicaciones sintéticas locales.");
    }

    const { data: documents, error: documentsError } = await localService
      .from("verification_documents")
      .select("object_path")
      .eq("user_id", user.id);
    if (documentsError) throw new Error("No se pudieron consultar los documentos ficticios para limpiar.");
    const documentPaths = (documents ?? []).map(({ object_path }) => object_path);
    if (documentPaths.length) {
      const { error: removalError } = await localService.storage.from("identity-documents").remove(documentPaths);
      if (removalError) throw new Error("No se pudieron borrar los documentos ficticios de Storage local.");
    }

    const { error: deleteError } = await localService.auth.admin.deleteUser(user.id);
    if (deleteError) {
      const diagnostic = safeLocalDiagnostic(deleteError.message);
      console.error(`[local Auth cleanup] ${deleteError.status ?? "?"}/${deleteError.code ?? "unknown"}: ${diagnostic}`);
      if (!generatedTestEmail.test(localEmail)) throw new Error("La limpieza encontró una cuenta fuera del patrón sintético E2E.");
      runLocalSql(`delete from auth.users where email = '${localEmail}'`);
    }
  }

  const { data: remainingUsers, error: remainingError } = await localService.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (remainingError || remainingUsers.users.some((user) => user.email && generatedTestEmail.test(user.email.toLowerCase()))) {
    throw new Error("Quedaron cuentas sintéticas después de la limpieza E2E local.");
  }
}

test("registro rechaza un token CAPTCHA falso en Supabase Auth", async ({ page }) => {
  test.skip(process.env.LOCAL_TURNSTILE_MODE !== "fail", "requiere el secreto oficial de prueba Turnstile Always fail");
  await page.goto("/registro");
  await page.getByLabel("Nombre visible").fill("Cuenta CAPTCHA Falsa");
  await page.getByLabel("Nombre de usuario").fill(`captcha_${Date.now()}`);
  await page.getByLabel("Correo electrónico").fill(`captcha-${Date.now()}@example.test`);
  await page.getByRole("textbox", { name: /^Contraseña/ }).fill(password);
  await page.getByLabel("Confirma tu contraseña").fill(password);
  await page.getByLabel(/He leído y acepto/).check();
  await page.locator('input[name="captchaToken"]').evaluate((element) => {
    (element as HTMLInputElement).value = "token-invalido-de-prueba";
  });
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.locator(".form-feedback--error")).toContainText("No se pudo validar la verificación antiabuso", { timeout: 20_000 });
});

test("registro, confirmación por correo y perfil privado/público funcionan localmente", async ({ page, request, browser }) => {
  test.setTimeout(240_000);
  const email = `auth-${Date.now()}@example.test`;
  const reportEmail = `report-${Date.now()}@example.test`;
  const username = `paradise_${Date.now().toString().slice(-8)}`;
  const reportUsername = `report_${Date.now().toString().slice(-8)}`;
  const displayName = "Cuenta Paradise Local";
  const testListingIds: string[] = [];
  let pendingListingId: string | undefined;
  let reviewSellerStorageState: Awaited<ReturnType<BrowserContext["storageState"]>> | null = null;

  // Clear only generated local E2E accounts left by interrupted runs; audit history itself remains append-only.
  await cleanupLocalTestData([], []);

  await page.goto("/registro");
  await page.getByLabel("Nombre visible").fill(displayName);
  await page.getByLabel("Nombre de usuario").fill(username);
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByRole("textbox", { name: /^Contraseña/ }).fill(password);
  await page.getByLabel("Confirma tu contraseña").fill(password);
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

  await page.goto("/cuenta/publicaciones");
  await page.getByLabel("Categoría").selectOption({ label: "Tecnología" });
  await page.getByLabel("Título").fill("Cámara reutilizada de prueba");
  await page.getByLabel("Descripción").fill("Cámara funcional para probar fotos y borradores en el entorno local.");
  await page.getByLabel("Estado físico").selectOption("good");
  await page.getByLabel("Tipo de circularidad").selectOption("reused");
  await page.locator("#priceMxn").fill("1250.00");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page).toHaveURL(/\/cuenta\/publicaciones\/[0-9a-f-]+\/editar\?created=1$/);
  const firstListingId = new URL(page.url()).pathname.match(/\/publicaciones\/([0-9a-f-]+)\/editar$/)?.[1];
  expect(firstListingId).toMatch(/^[0-9a-f-]{36}$/i);
  testListingIds.push(firstListingId!);
  await expect(page.getByRole("heading", { name: "Fotografías del artículo" })).toBeVisible();
  await expect(page.locator(".listing-price-history")).toContainText("Precio inicial");
  await page.getByText("Vista previa privada de la ficha").click();
  await expect(page.getByRole("article", { name: "Vista previa del artículo" })).toContainText("Cámara reutilizada de prueba");

  const firstPhoto = await sharp({
    create: { width: 96, height: 64, channels: 3, background: { r: 35, g: 75, b: 55 } },
  }).png().toBuffer();
  const secondPhoto = await sharp({
    create: { width: 80, height: 80, channels: 3, background: { r: 120, g: 168, b: 134 } },
  }).png().toBuffer();
  await page.locator("#listingImage").setInputFiles({ name: "circular-1.jpg", mimeType: "image/jpeg", buffer: firstPhoto });
  await page.getByLabel("Texto alternativo (opcional)").fill("Primera foto");
  await page.getByRole("button", { name: "Añadir foto" }).click();
  await expect(page.getByRole("status")).toContainText("Foto añadida.");
  await expect(page.locator(".listing-image-item")).toHaveCount(1);

  await page.locator("#listingImage").setInputFiles({ name: "circular-2.png", mimeType: "image/png", buffer: secondPhoto });
  await page.getByLabel("Texto alternativo (opcional)").fill("Segunda foto");
  await page.getByRole("button", { name: "Añadir foto" }).click();
  await expect(page.getByRole("status")).toContainText("Foto añadida.");
  await expect(page.locator(".listing-image-item")).toHaveCount(2);
  await page.getByRole("button", { name: "Mover foto 2 arriba" }).click();
  await expect(page.locator(".listing-image-item__details").first()).toContainText("Segunda foto");

  await page.getByRole("button", { name: "Eliminar foto 1" }).click();
  await expect(page.getByRole("status")).toContainText("Foto eliminada.");
  await expect(page.locator(".listing-image-item")).toHaveCount(1);
  await expect(page.locator(".listing-image-item__details").first()).toContainText("Primera foto");
  await page.getByRole("button", { name: "Eliminar foto 1" }).click();
  await expect(page.getByRole("status")).toContainText("Foto eliminada.");
  await expect(page.locator(".listing-image-item")).toHaveCount(0);

  await page.locator("#priceMxn").fill("1325.50");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Cambios guardados." })).toBeVisible();
  await expect(page.locator(".listing-price-history li")).toHaveCount(2);
  await expect(page.locator(".listing-price-history")).toContainText("$1,250.00 → $1,325.50");

  await page.goto("/cuenta/publicaciones");
  const sourceListingCard = page.locator(".seller-listing").filter({ hasText: "Cámara reutilizada de prueba" });
  await sourceListingCard.getByRole("button", { name: "Duplicar como borrador" }).click();
  await expect(page).toHaveURL(/\/cuenta\/publicaciones\/[0-9a-f-]+\/editar\?duplicated=1$/);
  const duplicateListingId = new URL(page.url()).pathname.match(/\/publicaciones\/([0-9a-f-]+)\/editar$/)?.[1];
  expect(duplicateListingId).toMatch(/^[0-9a-f-]{36}$/i);
  testListingIds.push(duplicateListingId!);
  await expect(page.getByText("Se creó una copia como borrador.", { exact: false })).toBeVisible();
  await expect(page.locator("#title")).toHaveValue("Copia de Cámara reutilizada de prueba");
  await expect(page.locator("#priceMxn")).toHaveValue("1325.50");
  await expect(page.getByText("Aún no has añadido fotografías.")).toBeVisible();

  const idorListingId = randomUUID();
  const idorResponse = await page.request.post(`/api/cuenta/publicaciones/${idorListingId}/imagenes`, {
    headers: { Origin: "http://127.0.0.1:3200" },
    multipart: { image: { name: "synthetic.png", mimeType: "image/png", buffer: firstPhoto }, altText: "" },
  });
  expect(idorResponse.status()).toBe(404);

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
  await page.getByRole("textbox", { name: /^Contraseña/ }).fill(password);
  await page.getByLabel("Confirma tu contraseña").fill(password);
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
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Resumen de Paradise" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Finanzas simuladas" })).toBeVisible();
    await expect(page.getByText("Solo simulación", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "7 días" }).click();
    await expect(page).toHaveURL(/\/admin\?period=7$/);
    await expect(page.getByRole("link", { name: "7 días" })).toHaveAttribute("aria-current", "page");
    await page.setViewportSize({ width: 390, height: 844 });
    const dashboardWidth = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dashboardWidth.content).toBeLessThanOrEqual(dashboardWidth.viewport);
    await page.setViewportSize({ width: 1280, height: 900 });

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

    const sellerContext = await browser.newContext();
    try {
      const sellerPage = await sellerContext.newPage();
      await sellerPage.goto("/iniciar-sesion");
      await sellerPage.getByLabel("Correo electrónico").fill(reviewEmail);
      await sellerPage.getByLabel("Contraseña").fill(password);
      await expect.poll(async () => sellerPage.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
      await sellerPage.getByRole("button", { name: "Iniciar sesión" }).click();
      await expect(sellerPage).toHaveURL(/\/cuenta$/);

      await sellerPage.goto("/cuenta/publicaciones");
      await sellerPage.getByLabel("Categoría").selectOption({ label: "Tecnología" });
      await sellerPage.getByLabel("Título").fill("Lámpara circular en moderación");
      await sellerPage.getByLabel("Descripción").fill("Lámpara funcional para verificar moderación y acceso temporal a su fotografía.");
      await sellerPage.getByLabel("Estado físico").selectOption("good");
      await sellerPage.getByLabel("Tipo de circularidad").selectOption("reused");
      await sellerPage.locator("#priceMxn").fill("450.00");
      await sellerPage.getByRole("button", { name: "Guardar borrador" }).click();
      await expect(sellerPage).toHaveURL(/\/cuenta\/publicaciones\/[0-9a-f-]+\/editar\?created=1$/);
      pendingListingId = new URL(sellerPage.url()).pathname.match(/\/publicaciones\/([0-9a-f-]+)\/editar$/)?.[1];
      expect(pendingListingId).toMatch(/^[0-9a-f-]{36}$/i);
      testListingIds.push(pendingListingId!);
      await sellerPage.locator("#listingImage").setInputFiles({ name: "moderation.png", mimeType: "image/png", buffer: firstPhoto });
      await sellerPage.getByRole("button", { name: "Añadir foto" }).click();
      await expect(sellerPage.getByRole("status")).toContainText("Foto añadida.");

      const policyAcceptance = sellerPage.locator(`#listing-policy-${pendingListingId}`);
      await expect(policyAcceptance).toHaveAttribute("required", "");
      await sellerPage.getByRole("button", { name: "Enviar a revisión" }).click();
      await expect.poll(() => policyAcceptance.evaluate((input) => (input as HTMLInputElement).validity.valueMissing)).toBe(true);
      await policyAcceptance.check();
      await expect(sellerPage.getByRole("link", { name: /Política de publicaciones/ })).toHaveAttribute("href", "/politica-de-publicaciones");
      await sellerPage.getByRole("button", { name: "Enviar a revisión" }).click();
      await expect(sellerPage.getByText("La publicación espera una decisión de moderación.")).toBeVisible();
      reviewSellerStorageState = await sellerContext.storageState();
    } finally {
      await sellerContext.close();
    }

    await page.goto("/admin/publicaciones");
    const listingCard = page.locator(".listing-review-card").filter({ hasText: "Lámpara circular en moderación" });
    await expect(listingCard).toHaveCount(1);
    await expect(listingCard).toBeVisible();
    const moderationImage = listingCard.locator(".listing-review-images img");
    await expect(moderationImage).toBeVisible();
    await expect.poll(() => moderationImage.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await listingCard.getByRole("button", { name: "Aprobar y publicar" }).click();
    await expect(page.getByRole("status")).toContainText("La decisión quedó registrada");
    runLocalSql(`do $$ begin if not exists (select 1 from public.listings where id = '${pendingListingId}' and status = 'active') or not exists (select 1 from public.listing_status_history where listing_id = '${pendingListingId}' and reason_code = 'moderation_approved') or not exists (select 1 from public.listing_policy_acceptances acceptances join public.profiles profiles on profiles.id = acceptances.user_id where profiles.username = '${reviewUsername}' and acceptances.policy_version = 'listing-policy-2026-11-28-v1') then raise exception 'listing moderation, acceptance or audit record was not persisted'; end if; end $$`);

    const locationSellerContext = await browser.newContext({
      storageState: reviewSellerStorageState ?? undefined,
      permissions: ["geolocation"],
      geolocation: { latitude: 19.436, longitude: -99.126 },
    });
    try {
      const locationSellerPage = await locationSellerContext.newPage();
      await locationSellerPage.goto(`/cuenta/publicaciones/${pendingListingId}/editar`);
      await locationSellerPage.getByRole("button", { name: "Usar mi ubicación como zona aproximada" }).click();
      await expect(locationSellerPage.getByText("Zona lista: aproximadamente 1 km de precisión. Aún no se ha guardado.", { exact: true })).toBeVisible();
      await locationSellerPage.getByRole("button", { name: "Guardar zona aproximada" }).click();
      await expect(locationSellerPage.getByText("Esta publicación tiene una zona aproximada guardada.", { exact: true })).toBeVisible();
    } finally {
      await locationSellerContext.close();
    }
    runLocalSql(`do $$ begin if not exists (select 1 from private.listing_approximate_locations where listing_id = '${pendingListingId}' and latitude = 19.44 and longitude = -99.13) then raise exception 'the listing location was not stored at the expected coarse precision'; end if; end $$`);

    const anonymousMarketplaceContext = await browser.newContext({
      permissions: ["geolocation"],
      geolocation: { latitude: 19.436, longitude: -99.126 },
    });
    try {
      const marketplacePage = await anonymousMarketplaceContext.newPage();
      const catalogResponse = await marketplacePage.goto(`/publicaciones?q=${encodeURIComponent("Lámpara circular")}`);
      expect(catalogResponse?.status()).toBe(200);
      await marketplacePage.getByRole("button", { name: "Buscar con mi zona aproximada" }).click();
      const nearbyCard = marketplacePage.locator(".nearby-search__results .marketplace-card").filter({ hasText: "Lámpara circular en moderación" });
      await expect(nearbyCard).toBeVisible();
      await expect(marketplacePage.getByRole("heading", { name: "Artículos en un radio de 10 km" })).toBeVisible();
      await marketplacePage.getByLabel("Distancia máxima").selectOption("5");
      await expect(marketplacePage.getByRole("heading", { name: "Artículos en un radio de 10 km" })).toBeVisible();
      await marketplacePage.getByRole("button", { name: "Actualizar artículos cercanos" }).click();
      await expect(marketplacePage.getByRole("heading", { name: "Artículos en un radio de 5 km" })).toBeVisible();
      await expect(nearbyCard.getByText("A menos de 1 km", { exact: true })).toBeVisible();
      await expect(marketplacePage.getByText("La ubicación aproximada se usa solo para esta sesión de búsqueda.", { exact: true })).toBeVisible();
      expect(new URL(marketplacePage.url()).search).not.toMatch(/(?:latitude|longitude|lat|lng)=/i);
      await marketplacePage.getByRole("button", { name: "Quitar ubicación" }).click();
      await expect(marketplacePage.locator(".nearby-search__results")).toHaveCount(0);

      const marketplaceCard = marketplacePage.locator(".marketplace-card").filter({ hasText: "Lámpara circular en moderación" });
      await expect(marketplaceCard).toBeVisible();
      await expect(marketplaceCard.getByText("Identidad verificada", { exact: true })).toBeVisible();
      const publicProductImage = marketplaceCard.locator("img");
      await expect(publicProductImage).toBeVisible();
      await expect.poll(() => publicProductImage.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

      const filteredResponse = await marketplacePage.goto("/publicaciones?min=450&max=450&condition=good&circularity=reused&verified=1&sort=price_asc");
      expect(filteredResponse?.status()).toBe(200);
      await expect(marketplacePage.locator(".marketplace-card").filter({ hasText: "Lámpara circular en moderación" })).toBeVisible();

      const mexicoToday = await marketplacePage.evaluate(() => {
        const parts = new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Mexico_City",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).formatToParts(new Date());
        const part = (type: "year" | "month" | "day") => parts.find((item) => item.type === type)?.value ?? "";
        return `${part("year")}-${part("month")}-${part("day")}`;
      });
      const publicationDateResponse = await marketplacePage.goto(`/publicaciones?from=${mexicoToday}&to=${mexicoToday}`);
      expect(publicationDateResponse?.status()).toBe(200);
      await expect(marketplacePage.locator(".marketplace-card").filter({ hasText: "Lámpara circular en moderación" })).toBeVisible();
      await expect(marketplacePage.getByLabel("Publicado desde")).toHaveValue(mexicoToday);
      await expect(marketplacePage.getByLabel("Publicado hasta")).toHaveValue(mexicoToday);

      const futureDateResponse = await marketplacePage.goto("/publicaciones?from=2999-12-31");
      expect(futureDateResponse?.status()).toBe(200);
      await expect(marketplacePage.getByRole("heading", { name: "No encontramos artículos con esos filtros." })).toBeVisible();
      await marketplacePage.goto(`/publicaciones?min=450&max=450&condition=good&circularity=reused&verified=1&sort=price_asc`);

      await marketplacePage.getByRole("heading", { name: "Lámpara circular en moderación" }).getByRole("link").click();
      await expect(marketplacePage).toHaveURL(new RegExp(`/publicaciones/${pendingListingId}$`));
      await expect(marketplacePage.getByRole("heading", { level: 1, name: "Lámpara circular en moderación" })).toBeVisible();
      await expect(marketplacePage.getByRole("heading", { name: "Descripción" })).toBeVisible();
      await expect(marketplacePage.getByRole("link", { name: "Denunciar esta publicación" })).toHaveAttribute("href", `/publicaciones/${pendingListingId}/denunciar`);
      await expect(marketplacePage.locator(".listing-gallery img")).toHaveCount(1);
    } finally {
      await anonymousMarketplaceContext.close();
    }

    const reporterFollowupContext = await browser.newContext();
    try {
      const reportPage = await reporterFollowupContext.newPage();
      await reportPage.goto("/registro");
      await reportPage.getByLabel("Nombre visible").fill("Reportante Local Ficticio");
      await reportPage.getByLabel("Nombre de usuario").fill(reportUsername);
      await reportPage.getByLabel("Correo electrónico").fill(reportEmail);
      await reportPage.getByRole("textbox", { name: /^Contraseña/ }).fill(password);
      await reportPage.getByLabel("Confirma tu contraseña").fill(password);
      await reportPage.getByLabel(/He leído y acepto/).check();
      await expect.poll(async () => reportPage.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
      await reportPage.getByRole("button", { name: "Crear cuenta" }).click();
      await expect(reportPage.getByRole("status")).toContainText("recibirás un mensaje para confirmar la cuenta");

      let reportMessageId = "";
      await expect.poll(async () => {
        const response = await request.get(`${mailpit}/api/v1/messages?limit=30`);
        if (!response.ok()) return "";
        const payload = await response.json() as { messages?: Array<{ ID: string; To?: Array<{ Address?: string }> }> };
        reportMessageId = payload.messages?.find((item) => item.To?.some((recipient) => recipient.Address?.toLowerCase() === reportEmail))?.ID ?? "";
        return reportMessageId;
      }, { timeout: 15_000 }).not.toBe("");
      const reportMailResponse = await request.get(`${mailpit}/api/v1/message/${encodeURIComponent(reportMessageId)}`);
      expect(reportMailResponse.ok()).toBeTruthy();
      const reportMail = await reportMailResponse.json() as { HTML?: string; Text?: string };
      const reportMailContent = `${reportMail.HTML ?? ""}\n${reportMail.Text ?? ""}`.replaceAll("&amp;", "&");
      const reportVerificationUrl = reportMailContent.match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/)?.[0];
      expect(reportVerificationUrl, "Mailpit debe contener la confirmación del reportante local").toBeTruthy();
      await reportPage.goto(reportVerificationUrl!);
      await expect(reportPage).toHaveURL(/\/cuenta$/);

      await reportPage.goto(`/publicaciones/${pendingListingId}`);
      await reportPage.getByRole("button", { name: "Guardar Lámpara circular en moderación en favoritos" }).click();
      await expect(reportPage).toHaveURL(new RegExp(`/publicaciones/${pendingListingId}\\?favorito=added$`));
      await expect(reportPage.getByRole("status")).toContainText("se agregó a tus favoritos");
      await reportPage.goto("/cuenta/favoritos");
      await expect(reportPage.getByRole("heading", { level: 1, name: "Mis favoritos." })).toBeVisible();
      await expect(reportPage.getByRole("heading", { name: "Lámpara circular en moderación" })).toBeVisible();
      await reportPage.getByRole("button", { name: "Quitar Lámpara circular en moderación de favoritos" }).click();
      await expect(reportPage).toHaveURL(/\/cuenta\/favoritos\?favorito=removed$/);
      await expect(reportPage.getByRole("status")).toContainText("se quitó de tus favoritos");
      await expect(reportPage.getByText("Aún no guardas artículos.")).toBeVisible();

      await reportPage.goto(`/publicaciones/${pendingListingId}/denunciar`);
      await expect(reportPage.getByRole("heading", { name: "Denunciar publicación." })).toBeVisible();
      await expect(reportPage.getByText("El vendedor no verá quién envió el reporte", { exact: false })).toBeVisible();
      await reportPage.locator("#reportReason").selectOption("unsafe_item");
      await reportPage.getByLabel(/Detalles/).fill("La instalación eléctrica parece dañada y podría causar una descarga.");
      await reportPage.getByRole("button", { name: "Enviar denuncia" }).click();
      await expect(reportPage).toHaveURL(/\/cuenta\/reportes\?report=submitted$/);
      await expect(reportPage.getByRole("heading", { name: "Lámpara circular en moderación" })).toBeVisible();
      await expect(reportPage.getByText("Artículo potencialmente inseguro", { exact: true })).toBeVisible();
      await expect(reportPage.getByText("En revisión", { exact: true })).toBeVisible();

      await reportPage.goto(`/publicaciones/${pendingListingId}/denunciar`);
      await reportPage.locator("#reportReason").selectOption("unsafe_item");
      await reportPage.getByLabel(/Detalles/).fill("La instalación eléctrica parece dañada y podría causar una descarga.");
      await reportPage.getByRole("button", { name: "Enviar denuncia" }).click();
      await expect(reportPage).toHaveURL(/\/cuenta\/reportes\?report=duplicate$/);
      await expect(reportPage.getByRole("status")).toContainText("Ya tienes un reporte abierto");
    } finally {
      await reporterFollowupContext.close();
    }

    const sellerReportContext = await browser.newContext();
    try {
      const sellerReportPage = await sellerReportContext.newPage();
      await sellerReportPage.goto("/iniciar-sesion");
      await sellerReportPage.getByLabel("Correo electrónico").fill(reviewEmail);
      await sellerReportPage.getByLabel("Contraseña").fill(password);
      await expect.poll(async () => sellerReportPage.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
      await sellerReportPage.getByRole("button", { name: "Iniciar sesión" }).click();
      await expect(sellerReportPage).toHaveURL(/\/cuenta$/);
      await sellerReportPage.goto("/cuenta/reportes");
      await expect(sellerReportPage.getByText("Aún no has enviado reportes de publicaciones.")).toBeVisible();
      await expect(sellerReportPage.getByText("La instalación eléctrica parece dañada", { exact: false })).toHaveCount(0);
    } finally {
      await sellerReportContext.close();
    }

    await page.goto("/admin/reportes");
    const reportCard = page.locator(".listing-report-card--admin").filter({ hasText: "Lámpara circular en moderación" });
    await expect(reportCard).toBeVisible();
    await expect(reportCard.getByText("La instalación eléctrica parece dañada", { exact: false })).toBeVisible();
    await reportCard.getByRole("button", { name: "Cerrar reporte" }).click();
    await expect(page.getByRole("status")).toContainText("La decisión quedó guardada");

    const reportContext = await browser.newContext();
    try {
      const reportPage = await reportContext.newPage();
      await reportPage.goto("/iniciar-sesion");
      await reportPage.getByLabel("Correo electrónico").fill(reportEmail);
      await reportPage.getByLabel("Contraseña").fill(password);
      await expect.poll(async () => reportPage.locator('input[name="captchaToken"]').inputValue(), { timeout: 20_000 }).not.toBe("");
      await reportPage.getByRole("button", { name: "Iniciar sesión" }).click();
      await expect(reportPage).toHaveURL(/\/cuenta$/);
      await reportPage.goto("/cuenta/reportes");
      await expect(reportPage.getByText("Cerrado sin retirar la publicación", { exact: true })).toBeVisible();
      await expect(reportPage.getByText("No se encontró una infracción", { exact: false })).toBeVisible();
    } finally {
      await reportContext.close();
    }

    runLocalSql(`do $$ declare v_report_id uuid; begin select reports.id into v_report_id from public.listing_reports reports join public.profiles reporter on reporter.id = reports.reporter_id where reporter.username = '${reportUsername}' and reports.listing_id = '${pendingListingId}'; if v_report_id is null or not exists (select 1 from public.listing_reports where id = v_report_id and status = 'dismissed' and resolution_code = 'no_violation') or (select count(*) from public.listing_report_events where report_id = v_report_id) <> 2 then raise exception 'local report resolution or audit trail was not persisted'; end if; end $$`);

    await page.goto(`/admin/usuarios?q=${encodeURIComponent(reviewUsername)}`);
    const targetAccount = page.locator(".admin-account-card").filter({ hasText: `@${reviewUsername}` });
    await expect(targetAccount).toBeVisible();
    const directoryText = await page.locator("body").innerText();
    expect(directoryText).not.toContain(reviewEmail);
    await targetAccount.locator('select[name="status"]').selectOption("suspended");
    await targetAccount.locator('select[name="reasonCode"]').selectOption("policy_violation");
    await targetAccount.getByRole("button", { name: "Guardar estado" }).click();
    await expect(page).toHaveURL(/\/admin\/usuarios\?change=saved$/);
    await expect(page.getByText("El estado se actualizó y quedó registrado en la auditoría.", { exact: true })).toBeVisible();

    await page.goto(`/admin/usuarios?q=${encodeURIComponent(reviewUsername)}`);
    const suspendedAccount = page.locator(".admin-account-card").filter({ hasText: `@${reviewUsername}` });
    await suspendedAccount.locator('select[name="status"]').selectOption("active");
    await suspendedAccount.locator('select[name="reasonCode"]').selectOption("appeal_approved");
    await suspendedAccount.getByRole("button", { name: "Guardar estado" }).click();
    await expect(page).toHaveURL(/\/admin\/usuarios\?change=saved$/);

    await page.goto("/admin/auditoria");
    const accountEvents = page.locator(".admin-audit-card").filter({ hasText: `@${reviewUsername}` });
    await expect(accountEvents).toHaveCount(2);
    await expect(accountEvents.getByText("Suspendida → Activa", { exact: true }).first()).toBeVisible();
    const auditText = await page.locator("body").innerText();
    expect(auditText).not.toContain(reviewEmail);

    await page.goto(`/admin/permisos?q=${encodeURIComponent(reportUsername)}`);
    let permissionAccount = page.locator(".admin-account-card").filter({ hasText: `@${reportUsername}` });
    await expect(permissionAccount).toBeVisible();
    await permissionAccount.locator(".admin-permission-controls form").filter({ hasText: "Cuentas" }).getByRole("button", { name: "Conceder" }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/permisos\\?change=saved&q=${reportUsername}$`));

    await page.goto(`/admin/permisos?q=${encodeURIComponent(reportUsername)}`);
    permissionAccount = page.locator(".admin-account-card").filter({ hasText: `@${reportUsername}` });
    await permissionAccount.locator(".admin-permission-controls form").filter({ hasText: "Moderación" }).getByRole("button", { name: "Conceder" }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/permisos\\?change=saved&q=${reportUsername}$`));

    await page.goto(`/admin/permisos?q=${encodeURIComponent(reportUsername)}`);
    permissionAccount = page.locator(".admin-account-card").filter({ hasText: `@${reportUsername}` });
    await expect(permissionAccount.locator(".admin-account-card__facts")).toContainText("Cuentas, Moderación");
    await permissionAccount.locator(".admin-permission-controls form").filter({ hasText: "Cuentas" }).getByRole("button", { name: "Retirar" }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/permisos\\?change=saved&q=${reportUsername}$`));

    await page.goto("/admin/auditoria");
    const permissionEvents = page.locator(".admin-audit-card").filter({ hasText: `@${reportUsername}` });
    await expect(permissionEvents.filter({ hasText: "Permiso de cuentas concedido" })).toHaveCount(1);
    await expect(permissionEvents.filter({ hasText: "Permiso de moderación concedido" })).toHaveCount(1);
    await expect(permissionEvents.filter({ hasText: "Permiso de cuentas retirado" })).toHaveCount(1);

    localTestAdminScopeSql(username, reportUsername, "delegate-moderation");
    try {
      const moderatedListings = await page.goto("/admin/publicaciones");
      expect(moderatedListings?.status()).toBe(200);
      await expect(page.getByRole("heading", { name: "Moderación de publicaciones." })).toBeVisible();
      await expect(page.getByRole("link", { name: "Publicaciones" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Reportes" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Reseñas" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Resumen" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Cuentas" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Verificación" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Permisos" })).toHaveCount(0);
      const deniedDashboard = await page.goto("/admin");
      expect(deniedDashboard?.status()).toBe(404);
      const deniedAccounts = await page.goto("/admin/usuarios");
      expect(deniedAccounts?.status()).toBe(404);
      const allowedReports = await page.goto("/admin/reportes");
      expect(allowedReports?.status()).toBe(200);
      await expect(page.getByRole("heading", { name: "Reportes de publicaciones." })).toBeVisible();
    } finally {
      localTestAdminScopeSql(username, reportUsername, "restore-global");
    }

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Resumen de Paradise" })).toBeVisible();
    await page.goto("/admin/finanzas");
    await expect(page.getByRole("heading", { name: "Finanzas y comisiones." })).toBeVisible();
    const csvDownload = page.waitForEvent("download");
    await page.getByRole("link", { name: "Descargar CSV" }).click();
    const financeCsv = await csvDownload;
    expect(financeCsv.suggestedFilename()).toMatch(/^paradise-finanzas-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.csv$/);
    await page.goto("/admin/configuracion");
    await expect(page.getByRole("heading", { name: "Configuración del catálogo." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Tecnología" })).toBeVisible();
    await page.goto("/admin/configuracion/general");
    await expect(page.getByRole("heading", { name: "Identidad pública." })).toBeVisible();
    await expect(page.getByLabel("Nombre de la plataforma")).toHaveValue("Paradise");
    await expect(page.getByLabel("Eslogan")).toHaveValue("Dale una segunda vida. Construye un mejor planeta.");
    await page.goto("/admin/configuracion/publicaciones");
    await expect(page.getByRole("heading", { name: "Límites de publicaciones." })).toBeVisible();
    const imageLimit = Number(await page.getByLabel("Máximo de fotografías").inputValue());
    expect(imageLimit).toBeGreaterThanOrEqual(1);
    expect(imageLimit).toBeLessThanOrEqual(10);
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Resumen de Paradise" })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    const adminDirectoryWidth = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(adminDirectoryWidth.content).toBeLessThanOrEqual(adminDirectoryWidth.viewport);
    await page.setViewportSize({ width: 1280, height: 900 });
  } finally {
    try {
      if (auditFinalizerRevoked) localAuditFinalizerPermission("grant");
      localTestAdminSql(username, "revoke");
    } finally {
      try {
        await cleanupLocalTestData([email, reviewEmail, reportEmail], testListingIds);
      } catch (error) {
        console.error(`[local E2E cleanup] ${error instanceof Error ? error.message : "falló"}`);
      }
    }
  }
});
