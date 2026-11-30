const CONFIGURATION_MESSAGE =
  "Sign-in is unavailable because of a configuration problem. Contact the site administrator.";

/**
 * Visitor-facing text for `/admin?error=...&code=...`. Setup problems share one message;
 * the detail goes to the server logs. `invalid` marks errors about the typed password.
 */
export function getLoginMessage(error: string | undefined, code?: string) {
  if (!error) return null;
  if (error === "missing" || code === "missing_password") {
    return { text: "Password is required.", invalid: true };
  }
  if (error === "credentials") {
    if (code === "rate_limited") {
      return { text: "Too many sign-in attempts. Try again in a few minutes.", invalid: false };
    }
    if (code === "rate_limit_unavailable") {
      return { text: "Sign-in is temporarily unavailable. Try again later.", invalid: false };
    }
    if (code === "invalid_password") {
      return { text: "Password did not match. Please try again.", invalid: true };
    }
    if (code !== "missing_hash" && code !== "invalid_hash") {
      return { text: "Invalid credentials. Please try again.", invalid: true };
    }
  }
  if (error === "config" || error === "auth" || error === "credentials") {
    return { text: CONFIGURATION_MESSAGE, invalid: false };
  }
  return { text: "Unable to sign in. Please try again.", invalid: false };
}
