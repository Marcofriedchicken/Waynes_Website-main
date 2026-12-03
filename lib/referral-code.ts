// Partner / referral codes typed on the booking form (step 2), e.g. TEN8NINE.
// Codes are strict: they must match the Partners table's "Partner code" exactly,
// in capital letters with no spaces. Only blank space before or after the code
// is removed (phones often add a space after autocomplete). Returns "" when
// nothing was typed.
export function normalizeReferralCode(value: unknown): string {
  if (typeof value !== "string") return ""
  return value.trim().slice(0, 30)
}

/** True when the code has the allowed shape: capital letters and digits only. */
export function isWellFormedReferralCode(code: string): boolean {
  return /^[A-Z0-9]+$/.test(code)
}
