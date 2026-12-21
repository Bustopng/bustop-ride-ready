// Read once at startup, before the sign-in client consumes the link, so /reset-password knows
// the visitor arrived from a password-reset email.
export const arrivedFromRecoveryLink =
  typeof window !== "undefined" && window.location.hash.includes("type=recovery");
