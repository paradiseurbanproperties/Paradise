import { describe, expect, it } from "vitest";
import {
  adminAccountDirectorySchema,
  adminAccountStatusFormSchema,
  adminAccountsQuerySchema,
  adminAuditPageSchema,
} from "@/features/admin/account-schema";

const account = {
  userId: "93000000-0000-4000-8000-000000000002",
  username: "paradise_user",
  displayName: "Cuenta Paradise",
  accountStatus: "active",
  emailConfirmed: true,
  verificationStatus: "unverified",
  isAdmin: false,
  createdAt: "2026-11-29T12:00:00Z",
};

describe("admin account data contracts", () => {
  it("accepts the minimized account directory DTO", () => {
    expect(adminAccountDirectorySchema.safeParse({
      total: "1",
      limit: 25,
      offset: 0,
      items: [account],
    }).success).toBe(true);
  });

  it("rejects email, identity document details and unexpected directory fields", () => {
    expect(adminAccountDirectorySchema.safeParse({
      total: "1",
      limit: 25,
      offset: 0,
      items: [{ ...account, email: "private@example.test" }],
    }).success).toBe(false);
    expect(adminAccountDirectorySchema.safeParse({
      total: "1",
      limit: 25,
      offset: 0,
      items: [{ ...account, documentPath: "identity-documents/secret.png" }],
    }).success).toBe(false);
  });

  it("only accepts bounded directory query and pagination filters", () => {
    expect(adminAccountsQuerySchema.parse({ q: "  ana  ", status: "suspended", page: "2" })).toEqual({
      q: "ana",
      status: "suspended",
      page: 2,
    });
    expect(adminAccountsQuerySchema.safeParse({ page: "202" }).success).toBe(false);
    expect(adminAccountsQuerySchema.safeParse({ status: "deleted" }).success).toBe(false);
  });

  it("requires a controlled reason for status changes and an approved reason for reactivation", () => {
    expect(adminAccountStatusFormSchema.safeParse({
      userId: account.userId,
      status: "suspended",
      reasonCode: "policy_violation",
    }).success).toBe(true);
    expect(adminAccountStatusFormSchema.safeParse({
      userId: account.userId,
      status: "active",
      reasonCode: "policy_violation",
    }).success).toBe(false);
    expect(adminAccountStatusFormSchema.safeParse({
      userId: account.userId,
      status: "active",
      reasonCode: "appeal_approved",
    }).success).toBe(true);
  });

  it("validates minimized audit events and rejects private or free-form values", () => {
    const validEvent = {
      eventId: "1",
      actorUserId: "93000000-0000-4000-8000-000000000001",
      actorUsername: "admin_user",
      subjectUserId: account.userId,
      subjectUsername: account.username,
      action: "account_status_changed",
      outcome: "success",
      previousStatus: "active",
      newStatus: "suspended",
      permissionCode: null,
      previousRateBps: null,
      newRateBps: null,
      reasonCode: "policy_violation",
      createdAt: "2026-11-29T12:00:00Z",
    };
    expect(adminAuditPageSchema.safeParse({ total: "1", limit: 50, offset: 0, items: [validEvent] }).success).toBe(true);
    expect(adminAuditPageSchema.safeParse({
      total: "1",
      limit: 50,
      offset: 0,
      items: [{ ...validEvent, email: "private@example.test" }],
    }).success).toBe(false);
    expect(adminAuditPageSchema.safeParse({
      total: "1",
      limit: 50,
      offset: 0,
      items: [{ ...validEvent, reasonCode: "customer said their password is ..." }],
    }).success).toBe(false);
    expect(adminAuditPageSchema.safeParse({
      total: "1",
      limit: 50,
      offset: 0,
      items: [{
        ...validEvent,
        action: "admin_permission_granted",
        previousStatus: null,
        newStatus: null,
        permissionCode: "moderation",
        reasonCode: "access_approved",
      }],
    }).success).toBe(true);
    expect(adminAuditPageSchema.safeParse({
      total: "1",
      limit: 50,
      offset: 0,
      items: [{
        ...validEvent,
        subjectUserId: null,
        subjectUsername: null,
        action: "commission_rule_changed",
        previousStatus: null,
        newStatus: null,
        previousRateBps: 1000,
        newRateBps: 1250,
        reasonCode: "commission_rate_changed",
      }],
    }).success).toBe(true);
  });
});
