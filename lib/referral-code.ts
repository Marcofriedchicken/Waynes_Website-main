// Partner / referral codes typed on the booking form (step 2), e.g. CSMOTORS.
// Stored in upper case with spaces and symbols removed, so "cs motors" and
// "CSMotors" both become CSMOTORS. Returns "" when nothing usable was typed.
export function normalizeReferralCode(value: unknown): string {
  if (typeof value !== "string") return ""
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 30)
}
