import { describe, expect, it } from "vitest";
import { newPasswordSchema, registrationSchema, signInSchema } from "@/features/auth/schemas";

const validRegistration = {
  displayName: "  Cuenta Paradise  ",
  username: "Circular_User",
  email: "  PERSONA@EXAMPLE.TEST ",
  password: "Paradise-Auth-2026!",
  passwordConfirmation: "Paradise-Auth-2026!",
  termsAccepted: "on",
  captchaToken: "captcha-response",
};

describe("schemas de autenticación", () => {
  it("normaliza los datos públicos del registro y el correo", () => {
    const parsed = registrationSchema.parse(validRegistration);
    expect(parsed.displayName).toBe("Cuenta Paradise");
    expect(parsed.username).toBe("circular_user");
    expect(parsed.email).toBe("persona@example.test");
  });

  it("exige consentimiento, CAPTCHA y una contraseña fuerte", () => {
    expect(registrationSchema.safeParse({ ...validRegistration, termsAccepted: undefined }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...validRegistration, captchaToken: "" }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...validRegistration, password: "password123" }).success).toBe(false);
  });

  it("exige confirmar la contraseña y rechaza valores diferentes", () => {
    expect(registrationSchema.safeParse({ ...validRegistration, passwordConfirmation: undefined }).success).toBe(false);
    const mismatch = registrationSchema.safeParse({ ...validRegistration, passwordConfirmation: "Different-Password-2026!" });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) expect(mismatch.error.flatten().fieldErrors.passwordConfirmation).toContain("Las contraseñas no coinciden.");
    expect(registrationSchema.safeParse(validRegistration).success).toBe(true);
  });

  it("valida los datos básicos de acceso y la confirmación de contraseña", () => {
    expect(signInSchema.safeParse({ email: "user@example.test", password: "x", captchaToken: "token" }).success).toBe(true);
    expect(newPasswordSchema.safeParse({ password: "Paradise-Auth-2026!", passwordConfirmation: "otra" }).success).toBe(false);
  });
});
