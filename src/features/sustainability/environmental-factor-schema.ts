import { z } from "zod";
import {
  environmentalFactorRejectionReasons,
  environmentalFactorRetirementReasons,
  environmentalIndicatorDefinitions,
} from "@/features/sustainability/environmental-factor-constants";

const indicatorCodeSchema = z.enum([
  "avoided_waste_kg",
  "avoided_co2e_kg",
  "water_saved_l",
  "recovered_material_kg",
]);

const factorValueTextSchema = z.string().regex(/^(?:0|[1-9]\d{0,5})(?:\.\d{1,8})?$/, {
  message: "Usa un valor decimal no negativo, con hasta seis enteros y ocho decimales.",
});

const uncertaintyTextSchema = z.string().regex(/^(?:0|[1-9]\d?)(?:\.\d{1,4})?$|^100(?:\.0{1,4})?$/, {
  message: "La incertidumbre debe estar entre 0 y 100, con hasta cuatro decimales.",
});

const httpsUrlSchema = z.string().url().refine((value) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}, "La fuente debe usar HTTPS.");

const factorInputSchema = z.object({
  categoryId: z.uuid(),
  indicatorCode: indicatorCodeSchema,
  factorValue: factorValueTextSchema,
  uncertaintyPercent: uncertaintyTextSchema,
  uncertaintyBasis: z.string().trim().min(10).max(1000),
  sourceTitle: z.string().trim().min(3).max(240),
  sourceUrl: httpsUrlSchema,
  methodology: z.string().trim().min(20).max(4000),
  scopeDescription: z.string().trim().min(10).max(2000),
  validFrom: z.iso.date(),
  validTo: z.union([z.literal(""), z.iso.date()]),
  clientRequestId: z.uuid(),
}).strict().transform((input) => ({
  ...input,
  unit: environmentalIndicatorDefinitions[input.indicatorCode].unit,
  factorValue: Number(input.factorValue),
  uncertaintyPercent: Number(input.uncertaintyPercent),
  validTo: input.validTo || null,
})).refine((input) => input.validTo === null || input.validTo >= input.validFrom, {
  path: ["validTo"],
  message: "La fecha final no puede ser anterior a la fecha inicial.",
});

export const environmentalFactorFormSchema = factorInputSchema;

export const environmentalFactorReviewFormSchema = z.object({
  factorId: z.uuid(),
  decision: z.enum(["approve", "reject", "retire"]),
  reasonCode: z.enum([
    "methodology_reviewed",
    ...environmentalFactorRejectionReasons,
    ...environmentalFactorRetirementReasons,
  ]),
  clientRequestId: z.uuid(),
}).strict().refine((input) => {
  if (input.decision === "approve") return input.reasonCode === "methodology_reviewed";
  if (input.decision === "reject") return (environmentalFactorRejectionReasons as readonly string[]).includes(input.reasonCode);
  return (environmentalFactorRetirementReasons as readonly string[]).includes(input.reasonCode);
}, {
  path: ["reasonCode"],
  message: "El motivo no corresponde a la decisión.",
});

const environmentalFactorSchema = z.object({
  id: z.uuid(),
  categoryId: z.uuid(),
  categoryName: z.string().min(1).max(80),
  indicatorCode: indicatorCodeSchema,
  version: z.number().int().positive(),
  factorValue: z.string().regex(/^(?:0|[1-9]\d{0,5})(?:\.\d{1,8})?$/),
  unit: z.string().min(1).max(24),
  uncertaintyPercent: z.string().regex(/^(?:0|[1-9]\d?)(?:\.\d{1,4})?$|^100(?:\.0{1,4})?$/),
  uncertaintyBasis: z.string().min(10).max(1000),
  sourceTitle: z.string().min(3).max(240),
  sourceUrl: httpsUrlSchema,
  sourceAccessedAt: z.iso.date(),
  methodology: z.string().min(20).max(4000),
  scopeDescription: z.string().min(10).max(2000),
  validFrom: z.iso.date(),
  validTo: z.iso.date().nullable(),
  submittedByUsername: z.string().min(3).max(30).nullable(),
  reviewedByUsername: z.string().min(3).max(30).nullable(),
  submittedAt: z.iso.datetime({ offset: true }),
  reviewedAt: z.iso.datetime({ offset: true }).nullable(),
  status: z.enum(["pending_review", "active", "rejected", "retired", "superseded"]),
  reviewReasonCode: z.string().nullable(),
  canReview: z.boolean(),
}).strict();

const environmentalFactorEventSchema = z.object({
  eventId: z.string().regex(/^[1-9]\d*$/),
  factorId: z.uuid(),
  categoryName: z.string().min(1).max(80),
  indicatorCode: indicatorCodeSchema,
  version: z.number().int().positive(),
  actorUsername: z.string().min(3).max(30).nullable(),
  action: z.enum(["submitted", "approved", "rejected", "retired", "superseded"]),
  previousStatus: z.enum(["pending_review", "active", "rejected", "retired", "superseded"]).nullable(),
  newStatus: z.enum(["pending_review", "active", "rejected", "retired", "superseded"]),
  reasonCode: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
}).strict();

export const environmentalFactorCatalogSchema = z.object({
  categories: z.array(z.object({
    id: z.uuid(),
    name: z.string().min(1).max(80),
  }).strict()).max(100),
  factors: z.array(environmentalFactorSchema).max(200),
  recentEvents: z.array(environmentalFactorEventSchema).max(100),
}).strict();

export const environmentalFactorSubmitResultSchema = z.object({
  factorId: z.uuid(),
  version: z.number().int().positive(),
  status: z.literal("pending_review"),
}).strict();

export const environmentalFactorReviewResultSchema = z.object({
  factorId: z.uuid(),
  status: z.enum(["active", "rejected", "retired"]),
}).strict();

export type EnvironmentalFactorCatalog = z.infer<typeof environmentalFactorCatalogSchema>;
