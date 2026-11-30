import { z } from "zod";

const listingImageLimitSchema = z.number().int().min(1).max(10);

export const adminListingImageSettingsSchema = z.object({
  settings: z.object({
    maxListingImages: listingImageLimitSchema,
    updatedAt: z.iso.datetime({ offset: true }),
  }).strict(),
  recentChanges: z.array(z.object({
    eventId: z.string().regex(/^[1-9]\d*$/),
    actorUsername: z.string().min(3).max(30).nullable(),
    previousMaxListingImages: listingImageLimitSchema,
    newMaxListingImages: listingImageLimitSchema,
    changedAt: z.iso.datetime({ offset: true }),
  }).strict()).max(20),
}).strict();

export const adminListingImageLimitFormSchema = z.object({
  maxListingImages: z.coerce.number().int().min(1).max(10),
  clientRequestId: z.uuid(),
}).strict();

export const adminListingImageLimitMutationResultSchema = z.object({
  changed: z.boolean(),
  settings: z.object({ maxListingImages: listingImageLimitSchema }).strict(),
  updatedAt: z.iso.datetime({ offset: true }),
}).strict();

export type AdminListingImageSettings = z.infer<typeof adminListingImageSettingsSchema>;
