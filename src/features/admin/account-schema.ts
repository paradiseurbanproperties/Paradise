import { z } from "zod";

const aggregateCount = z.string().regex(/^(0|[1-9]\d*)$/);

export const accountStatuses = ["active", "suspended", "restricted", "closed"] as const;
export const accountMutationStatuses = ["active", "suspended", "restricted"] as const;
export const accountActionReasons = [
  "policy_violation",
  "suspected_fraud",
  "user_request",
  "safety_risk",
  "compliance_review",
  "appeal_approved",
  "other_policy",
] as const;
export const permissionAuditReasons = ["access_approved", "access_removed", "scope_adjusted"] as const;
export const financeAuditReasons = ["commission_rate_changed"] as const;
export const adminPermissionCodes = ["accounts", "verification", "moderation"] as const;

export const accountStatusLabels: Record<(typeof accountStatuses)[number], string> = {
  active: "Activa",
  suspended: "Suspendida",
  restricted: "Restringida",
  closed: "Cerrada",
};

export const accountActionReasonLabels: Record<(typeof accountActionReasons)[number], string> = {
  policy_violation: "Incumplimiento de política",
  suspected_fraud: "Riesgo de fraude",
  user_request: "Solicitud de la persona",
  safety_risk: "Riesgo de seguridad",
  compliance_review: "Revisión de cumplimiento",
  appeal_approved: "Apelación aprobada",
  other_policy: "Otra política documentada",
};

export const permissionAuditReasonLabels: Record<(typeof permissionAuditReasons)[number], string> = {
  access_approved: "Acceso aprobado",
  access_removed: "Acceso retirado",
  scope_adjusted: "Alcance ajustado",
};

export const adminPermissionLabels: Record<(typeof adminPermissionCodes)[number], string> = {
  accounts: "cuentas",
  verification: "verificación",
  moderation: "moderación",
};

const accountStatusSchema = z.enum(accountStatuses);
const verificationStatusSchema = z.enum([
  "unverified",
  "pending_review",
  "approved",
  "rejected",
  "resubmission_required",
  "revoked",
  "expired",
]);

export const adminAccountDirectorySchema = z.object({
  total: aggregateCount,
  limit: z.number().int().min(1).max(50),
  offset: z.number().int().min(0).max(5000),
  items: z.array(z.object({
    userId: z.uuid(),
    username: z.string().min(3).max(30),
    displayName: z.string().min(1).max(80),
    accountStatus: accountStatusSchema,
    emailConfirmed: z.boolean(),
    verificationStatus: verificationStatusSchema,
    isAdmin: z.boolean(),
    createdAt: z.iso.datetime({ offset: true }),
  }).strict()).max(50),
}).strict();

export const adminAuditPageSchema = z.object({
  total: aggregateCount,
  limit: z.number().int().min(1).max(100),
  offset: z.number().int().min(0).max(5000),
  items: z.array(z.object({
    eventId: aggregateCount,
    actorUserId: z.uuid(),
    actorUsername: z.string().min(3).max(30).nullable(),
    subjectUserId: z.uuid().nullable(),
    subjectUsername: z.string().min(3).max(30).nullable(),
    action: z.enum(["account_status_changed", "admin_permission_granted", "admin_permission_revoked", "commission_rule_changed"]),
    outcome: z.literal("success"),
    previousStatus: z.enum(["active", "suspended", "restricted"]).nullable(),
    newStatus: z.enum(["active", "suspended", "restricted"]).nullable(),
    permissionCode: z.enum(adminPermissionCodes).nullable(),
    previousRateBps: z.number().int().min(0).max(10_000).nullable(),
    newRateBps: z.number().int().min(0).max(10_000).nullable(),
    reasonCode: z.union([z.enum(accountActionReasons), z.enum(permissionAuditReasons), z.enum(financeAuditReasons)]),
    createdAt: z.iso.datetime({ offset: true }),
  }).strict()).max(100),
}).strict();

export const adminAccountsQuerySchema = z.object({
  q: z.string().trim().max(64).optional().transform((value) => value || ""),
  status: z.union([z.literal(""), accountStatusSchema]).optional().transform((value) => value || null),
  page: z.string().regex(/^[1-9]\d{0,2}$/).optional().transform((value) => Number(value ?? "1")),
}).refine((value) => value.page <= 201, { path: ["page"], message: "Página fuera de rango." });

export const adminAccountStatusFormSchema = z.object({
  userId: z.uuid(),
  status: z.enum(accountMutationStatuses),
  reasonCode: z.enum(accountActionReasons),
}).strict().refine((value) => {
  return value.status !== "active" || ["user_request", "appeal_approved", "compliance_review"].includes(value.reasonCode);
}, { path: ["reasonCode"], message: "La reactivación requiere una solicitud o revisión aprobada." });

export type AdminAccount = z.infer<typeof adminAccountDirectorySchema>["items"][number];
export type AdminAuditEvent = z.infer<typeof adminAuditPageSchema>["items"][number];
