import { z } from "zod";

const categoryValuesSchema = z.object({
  name: z.string().min(1).max(80),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().max(500),
  sortOrder: z.number().int().min(0).max(32767),
  isActive: z.boolean(),
}).strict();

export const adminCategoryConfigurationSchema = z.object({
  categories: z.array(z.object({
    id: z.uuid(),
    ...categoryValuesSchema.shape,
    inUseListingCount: z.string().regex(/^(0|[1-9]\d*)$/),
  }).strict()).max(100),
  recentChanges: z.array(z.object({
    eventId: z.string().regex(/^[1-9]\d*$/),
    categoryId: z.uuid(),
    categoryName: z.string().min(1).max(80),
    actorUsername: z.string().min(3).max(30).nullable(),
    action: z.enum(["created", "updated", "activated", "deactivated"]),
    previousValues: categoryValuesSchema.nullable(),
    newValues: categoryValuesSchema,
    createdAt: z.iso.datetime({ offset: true }),
  }).strict()).max(50),
}).strict();

export const adminCategoryFormSchema = z.object({
  categoryId: z.union([z.literal(""), z.uuid()]),
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(500),
  sortOrder: z.string().regex(/^(0|[1-9]\d{0,4})$/),
  isActive: z.enum(["true", "false"]),
  clientRequestId: z.uuid(),
}).strict().transform((input) => ({
  categoryId: input.categoryId || null,
  name: input.name,
  slug: input.slug,
  description: input.description,
  sortOrder: Number(input.sortOrder),
  isActive: input.isActive === "true",
  clientRequestId: input.clientRequestId,
})).refine((input) => input.sortOrder <= 32767, {
  path: ["sortOrder"],
  message: "El orden debe estar entre 0 y 32767.",
});

export const adminCategoryMutationResultSchema = z.object({
  changed: z.boolean(),
  categoryId: z.uuid(),
}).strict();

export type AdminCategoryConfiguration = z.infer<typeof adminCategoryConfigurationSchema>;
