// Feature flags. Accounts/sign-in need an email service (Resend) + database,
// which are deferred until Pro launches. Until then, sign-in is hidden so users
// don't hit a dead-end "check your email" that never sends. The crate still works
// locally (on-device) without an account. Flip to true when email + DB are wired.
export const ACCOUNTS_ENABLED = false;
