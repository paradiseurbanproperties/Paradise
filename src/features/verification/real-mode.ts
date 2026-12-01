import "server-only";

export const IDENTITY_NOTICE_VERSION = "identity-review-v1";
export const MAX_REAL_IDENTITY_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_REAL_IDENTITY_REQUEST_BYTES = MAX_REAL_IDENTITY_FILE_BYTES + 64 * 1024;

export function isRealIdentityVerificationEnabled() {
  return process.env.PARADISE_IDENTITY_REAL_ENABLED === "true"
    && process.env.PARADISE_DEPLOYMENT_ENV === "production"
    && process.env.VERCEL_ENV === "production";
}
