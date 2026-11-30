import { describe, expect, it } from "vitest";
import {
  adminPermissionActionResultSchema,
  adminPermissionAssignmentFormSchema,
  adminPermissionAssignmentsSchema,
  adminPermissionsQuerySchema,
} from "@/features/admin/permission-schema";

const userId = "94000000-0000-4000-8000-000000000005";

describe("admin permission contracts", () => {
  it("validates minimized permission directory responses", () => {
    expect(adminPermissionAssignmentsSchema.safeParse({
      total: "1",
      limit: 25,
      offset: 0,
      items: [{
        userId,
        username: "scope_user",
        displayName: "Operación Paradise",
        accountStatus: "active",
        emailConfirmed: true,
        isFullAdmin: false,
        permissions: ["moderation"],
        createdAt: "2026-11-30T12:00:00Z",
      }],
    }).success).toBe(true);
    expect(adminPermissionAssignmentsSchema.safeParse({
      total: "1",
      limit: 25,
      offset: 0,
      items: [{
        userId,
        username: "scope_user",
        displayName: "Operación Paradise",
        accountStatus: "active",
        emailConfirmed: true,
        isFullAdmin: false,
        permissions: ["finance"],
        createdAt: "2026-11-30T12:00:00Z",
      }],
    }).success).toBe(false);
  });

  it("rejects invalid and overlong search/pagination inputs", () => {
    expect(adminPermissionsQuerySchema.parse({ q: "  maria  ", page: "2" })).toEqual({ q: "maria", page: 2 });
    expect(adminPermissionsQuerySchema.safeParse({ page: "202" }).success).toBe(false);
  });

  it("requires the reason to match the grant or revoke operation", () => {
    expect(adminPermissionAssignmentFormSchema.safeParse({
      userId, permission: "accounts", granted: "true", reasonCode: "access_approved",
    }).success).toBe(true);
    expect(adminPermissionAssignmentFormSchema.safeParse({
      userId, permission: "accounts", granted: "false", reasonCode: "access_removed",
    }).success).toBe(true);
    expect(adminPermissionAssignmentFormSchema.safeParse({
      userId, permission: "finance", granted: "true", reasonCode: "access_approved",
    }).success).toBe(false);
    expect(adminPermissionAssignmentFormSchema.safeParse({
      userId, permission: "accounts", granted: "true", reasonCode: "access_removed",
    }).success).toBe(false);
  });

  it("accepts only the exact assignment action response", () => {
    expect(adminPermissionActionResultSchema.safeParse({ changed: true, granted: false }).success).toBe(true);
    expect(adminPermissionActionResultSchema.safeParse({ changed: true, granted: true, userId }).success).toBe(false);
  });
});
