import { z } from "zod";

const identityValuesSchema = z.object({
  siteName: z.string().min(1).max(60),
  tagline: z.string().min(1).max(140),
  supportEmail: z.email().max(254).nullable(),
}).strict();

export const publicPlatformIdentitySchema = identityValuesSchema;

export const adminPlatformIdentitySchema = z.object({
  settings: z.object({
    ...identityValuesSchema.shape,
    updatedAt: z.iso.datetime({ offset: true }),
  }).strict(),
  recentChanges: z.array(z.object({
    eventId: z.string().regex(/^[1-9]\d*$/),
    actorUsername: z.string().min(3).max(30).nullable(),
    previousValues: identityValuesSchema,
    newValues: identityValuesSchema,
    changedAt: z.iso.datetime({ offset: true }),
  }).strict()).max(20),
}).strict();

export const adminPlatformIdentityFormSchema = z.object({
  siteName: z.string().trim().min(1).max(60),
  tagline: z.string().trim().min(1).max(140),
  supportEmail: z.union([z.literal(""), z.email().max(254)]),
  clientRequestId: z.uuid(),
}).strict().transform((input) => ({
  ...input,
  supportEmail: input.supportEmail ? input.supportEmail.toLowerCase() : null,
}));

export const adminPlatformIdentityMutationResultSchema = z.object({
  changed: z.boolean(),
  settings: publicPlatformIdentitySchema,
  updatedAt: z.iso.datetime({ offset: true }),
}).strict();

export type AdminPlatformIdentity = z.infer<typeof adminPlatformIdentitySchema>;
export type PublicPlatformIdentity = z.infer<typeof publicPlatformIdentitySchema>;
