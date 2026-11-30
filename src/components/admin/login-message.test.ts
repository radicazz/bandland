import { describe, expect, it } from "vitest";

import { getLoginMessage } from "./login-message";

describe("getLoginMessage", () => {
  it("gives one generic message for every configuration problem", () => {
    const messages = [
      getLoginMessage("config"),
      getLoginMessage("credentials", "missing_hash"),
      getLoginMessage("credentials", "invalid_hash"),
      getLoginMessage("auth", "MissingSecret"),
      getLoginMessage("auth", "InvalidCallbackUrl"),
    ];
    expect(new Set(messages.map((message) => message?.text)).size).toBe(1);
    expect(messages[0]?.text).not.toMatch(/ADMIN_PASSWORD_HASH|AUTH_|Vercel/);
    expect(messages[0]?.invalid).toBe(false);
  });

  it("marks password errors as invalid input", () => {
    expect(getLoginMessage("credentials", "invalid_password")?.invalid).toBe(true);
    expect(getLoginMessage("missing")?.invalid).toBe(true);
    expect(getLoginMessage("credentials", "rate_limited")?.invalid).toBe(false);
    expect(getLoginMessage(undefined)).toBeNull();
  });
});
