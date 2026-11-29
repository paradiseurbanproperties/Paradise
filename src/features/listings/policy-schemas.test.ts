import { describe, expect, it } from "vitest";
import { listingPolicyVersion } from "@/features/listings/policy";
import { parseListingTransitionFormData } from "@/features/listings/policy-schemas";

const listingId = "71000000-0000-4000-8000-000000000001";

function makeForm(action: string, accepted: boolean) {
  const form = new FormData();
  form.set("listingId", listingId);
  form.set("action", action);
  if (accepted) form.set("policyAccepted", "on");
  return form;
}

describe("listing publication policy acceptance", () => {
  it("uses a versioned policy identifier", () => {
    expect(listingPolicyVersion).toBe("listing-policy-2026-11-28-v1");
  });

  it("requires explicit acceptance before submitting for moderation", () => {
    expect(parseListingTransitionFormData(makeForm("submit_for_review", false))).toMatchObject({
      success: false,
      error: { issues: [{ path: ["policyAccepted"] }] },
    });
    expect(parseListingTransitionFormData(makeForm("submit_for_review", true)).success).toBe(true);
  });

  it("does not require policy acceptance to pause or archive", () => {
    expect(parseListingTransitionFormData(makeForm("pause", false)).success).toBe(true);
    expect(parseListingTransitionFormData(makeForm("archive", false)).success).toBe(true);
  });

  it("rejects malformed IDs, unsupported transitions, and file acceptance", () => {
    const malformed = makeForm("submit_for_review", true);
    malformed.set("listingId", "not-a-uuid");
    expect(parseListingTransitionFormData(malformed).success).toBe(false);
    expect(parseListingTransitionFormData(makeForm("sold", true)).success).toBe(false);

    const file = makeForm("submit_for_review", true);
    file.set("policyAccepted", new File(["on"], "accepted.txt", { type: "text/plain" }));
    expect(parseListingTransitionFormData(file).success).toBe(false);
  });
});
