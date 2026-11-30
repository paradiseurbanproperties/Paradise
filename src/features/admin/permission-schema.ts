import { z } from "zod";
import { adminPermissionCodes } from "@/features/admin/account-schema";

const aggregateCount = z.string().regex(/^(0|[1-9]\d*)$/);
const permissionSchema = z.enum(adminPermissionCodes);
const permissionReasons = ["access_approved", "access_removed", "scope_adjusted"] as const;

export const permissionLabels: Record<(typeof adminPermissionCodes)[number], string> = {
  accounts: "Cuentas",
  verification: "Verificación",
  moderation: "Moderación",
};

export const permissionReasonLabels: Record<(typeof permissionReasons)[number], string> = {
  access_approved: "Acceso aprobado",
  access_removed: "Acceso retirado",
  scope_adjusted: "Ajuste de alcance",
};

export const adminPermissionAssignmentsSchema = z.object({
  total: aggregateCount,
  limit: z.number().int().min(1).max(50),
  offset: z.number().int().min(0).max(5000),
  items: z.array(z.object({
    userId: z.uuid(),
    username: z.string().min(3).max(30),
    displayName: z.string().min(1).max(80),
    accountStatus: z.enum(["active", "suspended", "restricted", "closed"]),
    emailConfirmed: z.boolean(),
    isFullAdmin: z.boolean(),
    permissions: z.array(permissionSchema),
    createdAt: z.iso.datetime({ offset: true }),
  }).strict()).max(50),
}).strict();

export const adminPermissionsQuerySchema = z.object({
  q: z.string().trim().max(64).optional().transform((value) => value || ""),
  page: z.string().regex(/^[1-9]\d{0,2}$/).optional().transform((value) => Number(value ?? "1")),
}).refine((value) => value.page <= 201, { path: ["page"], message: "Página fuera de rango." });

export const adminPermissionAssignmentFormSchema = z.object({
  userId: z.uuid(),
  permission: permissionSchema,
  granted: z.enum(["true", "false"]).transform((value) => value === "true"),
  reasonCode: z.enum(permissionReasons),
  q: z.string().trim().max(64).optional().transform((value) => value || ""),
}).strict().refine((value) => {
  return value.granted ? value.reasonCode !== "access_removed" : value.reasonCode !== "access_approved";
}, { path: ["reasonCode"], message: "El motivo debe coincidir con la acción." });

export const adminPermissionActionResultSchema = z.object({
  changed: z.boolean(),
  granted: z.boolean(),
}).strict();

export type AdminPermissionAssignment = z.infer<typeof adminPermissionAssignmentsSchema>["items"][number];
export type AdminPermissionCode = z.infer<typeof permissionSchema>;
export type AdminPermissionReason = (typeof permissionReasons)[number];
