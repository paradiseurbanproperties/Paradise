import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { setLocalCaptchaTestResponse } from "./helpers";

const password = "Paradise-Auth-2026!";

test("la cuenta descarga sus datos y gestiona su solicitud de eliminación", async ({ page, request }) => {
  test.setTimeout(90_000);
  const apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  expect(apiUrl).toBe("http://127.0.0.1:54321");
  expect(serviceRoleKey).toBeTruthy();
  const service = createClient(apiUrl!, serviceRoleKey!, { auth: { autoRefreshToken: false, persistSession: false } });
  const suffix = Date.now().toString().slice(-9);
  const identities = [
    { email: `privacy-owner-${suffix}@example.test`, username: `privacy_owner_${suffix}` },
    { email: `privacy-other-${suffix}@example.test`, username: `privacy_other_${suffix}` },
  ];
  const ids: string[] = [];

  try {
    for (const identity of identities) {
      const { data, error } = await service.auth.admin.createUser({
        email: identity.email,
        password,
        email_confirm: true,
        user_metadata: {
          username: identity.username,
          display_name: identity.username,
          terms_version: "draft-2026-11-28",
          privacy_version: "draft-2026-11-28",
        },
      });
      if (error || !data.user) throw new Error("No se creó una cuenta ficticia para la prueba local.");
      ids.push(data.user.id);
    }

    const anonymous = await request.get("/api/cuenta/datos");
    expect(anonymous.status()).toBe(401);
    expect(anonymous.headers()["cache-control"]).toContain("no-store");

    await page.goto("/iniciar-sesion");
    await page.getByLabel("Correo electrónico").fill(identities[0]!.email);
    await page.getByLabel("Contraseña").fill(password);
    await setLocalCaptchaTestResponse(page);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);

    const response = await page.request.get("/api/cuenta/datos");
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["content-disposition"]).toContain("attachment");
    const payload = await response.json();
    expect(payload.account.id).toBe(ids[0]);
    expect(payload.account.email).toBe(identities[0]!.email);
    expect(payload.data.profile).toHaveLength(1);
    expect(payload.data.profile[0].id).toBe(ids[0]);
    expect(payload.data.consents.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(payload)).not.toContain(identities[1]!.email);
    expect(JSON.stringify(payload)).not.toContain(ids[1]!);

    await page.goto("/cuenta/seguridad");
    await page.getByRole("button", { name: "Solicitar eliminación" }).click();
    await expect(page).toHaveURL(/eliminacion=solicitada/);
    await expect(page.getByText("Solicitud pendiente desde")).toBeVisible();
    await page.getByRole("button", { name: "Cancelar solicitud" }).click();
    await expect(page).toHaveURL(/eliminacion=cancelada/);
    await expect(page.getByRole("button", { name: "Solicitar eliminación" })).toBeVisible();
  } finally {
    for (const id of ids.reverse()) {
      const { error } = await service.auth.admin.deleteUser(id);
      if (error) throw new Error("No se pudo limpiar una cuenta ficticia local.");
    }
  }
});
