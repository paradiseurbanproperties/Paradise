import { z } from "zod";

const password = z
  .string()
  .min(12, "Usa al menos 12 caracteres.")
  .max(128, "La contraseña es demasiado larga.")
  .regex(/[a-z]/, "Agrega una letra minúscula.")
  .regex(/[A-Z]/, "Agrega una letra mayúscula.")
  .regex(/[0-9]/, "Agrega un número.")
  .regex(/[^A-Za-z0-9]/, "Agrega un símbolo.");

const email = z.string().trim().toLowerCase().pipe(z.email("Escribe un correo válido."));
const captchaToken = z.string().min(1, "Completa la verificación antiabuso.").max(4096);

export const registrationSchema = z.object({
  displayName: z.string().trim().min(1, "Escribe tu nombre.").max(80, "Usa 80 caracteres o menos."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,30}$/, "Usa de 3 a 30 letras, números o guiones bajos."),
  email,
  password,
  passwordConfirmation: z.string().min(1, "Confirma tu contraseña."),
  termsAccepted: z.literal("on", "Debes aceptar los términos y el aviso de privacidad."),
  captchaToken,
}).refine((value) => value.password === value.passwordConfirmation, {
  path: ["passwordConfirmation"],
  error: "Las contraseñas no coinciden.",
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Escribe tu contraseña.").max(128),
  captchaToken,
  next: z.string().optional(),
});

export const recoverySchema = z.object({ email, captchaToken });

export const newPasswordSchema = z.object({
  password,
  passwordConfirmation: z.string(),
}).refine((value) => value.password === value.passwordConfirmation, {
  path: ["passwordConfirmation"],
  error: "Las contraseñas no coinciden.",
});

export const profileUpdateSchema = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,30}$/, "Usa de 3 a 30 letras, números o guiones bajos."),
  displayName: z.string().trim().min(1, "Escribe tu nombre.").max(80, "Usa 80 caracteres o menos."),
  bio: z.string().trim().max(500, "Usa 500 caracteres o menos."),
  municipality: z.string().trim().max(120, "Usa 120 caracteres o menos."),
});

export type RegistrationInput = z.infer<typeof registrationSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type RecoveryInput = z.infer<typeof recoverySchema>;
export type NewPasswordInput = z.infer<typeof newPasswordSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
