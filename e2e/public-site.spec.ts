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

test("la portada presenta Paradise Circular y cumple axe WCAG seleccionada", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-MX");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dale una segunda vida.");
  await expect(page.getByText(/Construye un mejor planeta\./)).toBeVisible();

  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () => {
    const axeApi = (window as Window & { axe?: AxeApi }).axe;
    if (!axeApi) throw new Error("axe-core no se cargó en la portada");
    const results = await axeApi.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
    return results.violations;
  });
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
});

test("las rutas anteriores no se publican en el scaffold circular", async ({ page }) => {
  for (const path of ["/propiedades", "/premium", "/agentes", "/admin"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
  }
});
