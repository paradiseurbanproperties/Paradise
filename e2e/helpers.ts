import { expect, type Page } from "@playwright/test";

/** Sends hCaptcha's documented test passcode to the local Auth API; it cannot run against another origin. */
export async function setLocalCaptchaTestResponse(page: Page) {
  const origin = new URL(page.url()).origin;
  if (process.env.LOCAL_HCAPTCHA_MODE !== "pass" || origin !== "http://127.0.0.1:3200") {
    throw new Error("El passcode hCaptcha de prueba solo se admite en Paradise local.");
  }

  const widget = page.locator('iframe[src*="hcaptcha.html#frame=checkbox"]');
  await expect(widget).toBeVisible({ timeout: 20_000 });

  const response = "10000000-aaaa-bbbb-cccc-000000000001";
  const token = page.locator('input[name="captchaToken"]');
  await token.evaluate((element, value) => {
    (element as HTMLInputElement).value = value;
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }, response);
  await expect(token).toHaveValue(response);
}
