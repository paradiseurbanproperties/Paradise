import { expect, test } from "@playwright/test";
import axe from "axe-core";

type AxeApi = {
  run: (
    context: Document,
    options: { runOnly: { type: "tag"; values: string[] } },
  ) => Promise<{
    violations: Array<{ id: string; impact: string | null; help: string; nodes: Array<{ target: string[] }> }>;
  }>;
};

test("la portada ofrece un control de tema funcional y cumple axe WCAG", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-MX");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Marketplace de artículos reutilizados");
  await expect(page.locator(".circular-hero__lead")).toContainText("Compra y vende artículos usados o restaurados en México.");
  await expect(page.getByRole("search")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver todos los artículos" })).toHaveAttribute("href", "/publicaciones");

  const themeToggle = page.getByRole("button", { name: "Activar modo oscuro" });
  await expect(themeToggle).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.addScriptTag({ content: axe.source });
  const audit = async () => page.evaluate(async () => {
    const axeApi = (window as Window & { axe?: AxeApi }).axe;
    if (!axeApi) throw new Error("axe-core no se cargó en la portada");
    const results = await axeApi.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
    return results.violations;
  });
  const lightViolations = await audit();
  expect(lightViolations, JSON.stringify(lightViolations, null, 2)).toEqual([]);

  await themeToggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Activar modo claro" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("paradise-theme"))).toBe("dark");
  await expect.poll(() => page.locator(".site-nav a").first().evaluate((link) => getComputedStyle(link).color)).toBe("rgb(192, 194, 195)");
  const darkViolations = await audit();
  expect(darkViolations, JSON.stringify(darkViolations, null, 2)).toEqual([]);

  await page.getByRole("button", { name: "Activar modo claro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.emulateMedia({ colorScheme: "dark" });
  await page.evaluate(() => localStorage.removeItem("paradise-theme"));
  await page.reload();
  expect(await page.evaluate(() => window.matchMedia("(prefers-color-scheme: dark)").matches)).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("el catálogo público acepta búsquedas y muestra un vacío real sin datos de ejemplo", async ({ page }) => {
  const query = `sinresultados${Date.now()}`;
  const response = await page.goto(`/publicaciones?q=${query}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Artículos con una segunda vida.");
  await expect(page.getByLabel("Buscar", { exact: true })).toHaveValue(query);
  await expect(page.getByRole("heading", { name: "No encontramos artículos con esos filtros." })).toBeVisible();
  await expect(page.locator(".marketplace-card")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Explorar artículos" })).toHaveAttribute("href", "/publicaciones");
});

test("la portada permite saltar al contenido y cabe en viewport móvil", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.locator(".skip-link").focus();
  await expect(page.locator(".skip-link")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#contenido$/);
  await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
});

test("las rutas inmobiliarias no existen y la administración exige sesión", async ({ page }) => {
  for (const path of ["/propiedades", "/premium", "/agentes"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
  }

  const adminResponse = await page.goto("/admin");
  expect(adminResponse?.status()).toBe(200);
  expect(new URL(page.url()).pathname).toBe("/iniciar-sesion");
});

test("la política de publicaciones es pública, versionada y accesible desde el footer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Artículos permitidos" }).click();
  await expect(page).toHaveURL(/\/politica-de-publicaciones$/);
  await expect(page.getByRole("heading", { name: "Política de publicaciones." })).toBeVisible();
  await expect(page.locator(".legal-page .eyebrow")).toContainText("listing-policy-2026-11-28-v1");
  await expect(page.getByRole("heading", { name: "Artículos que no aceptamos" })).toBeVisible();
  await expect(page.locator(".legal-page ul").first().getByRole("listitem")).toHaveCount(9);
  await expect(page.getByRole("link", { name: /Red de Alerta Rápida/ })).toHaveAttribute("href", "https://www.alertas.gob.mx/inicio");
});
