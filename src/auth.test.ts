// @vitest-environment node
import bcrypt from "bcryptjs";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  config: undefined as unknown,
  getAdminLoginLimit: vi.fn(),
}));

vi.mock("next-auth", () => {
  class CredentialsSignin extends Error {
    code = "credentials";
  }
  return {
    CredentialsSignin,
    default: (config: unknown) => {
      mocks.config = config;
      return { handlers: { GET: vi.fn(), POST: vi.fn() }, auth: vi.fn() };
    },
  };
});
vi.mock("next-auth/providers/credentials", () => ({
  default: (options: unknown) => options,
}));
vi.mock("@/lib/admin-login-limit", () => ({ getAdminLoginLimit: mocks.getAdminLoginLimit }));

import { adminJwtCallback, authorizeAdmin } from "@/auth";

const request = new Request("https://bandland.test/api/auth/callback/credentials");
let hashA: string;
let hashB: string;

beforeAll(async () => {
  hashA = await bcrypt.hash("correct horse battery", 4);
  hashB = await bcrypt.hash("a different password", 4);
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.getAdminLoginLimit.mockReset().mockResolvedValue("allowed");
  process.env.ADMIN_PASSWORD_HASH = hashA;
});

describe("admin sign-in", () => {
  it("registers the authorize function and jwt callback with Auth.js", () => {
    const config = mocks.config as {
      providers: { authorize: unknown }[];
      callbacks: { jwt: unknown };
    };
    expect(config.providers[0]?.authorize).toBe(authorizeAdmin);
    expect(config.callbacks.jwt).toBe(adminJwtCallback);
  });

  it("accepts the right password, ignoring surrounding whitespace", async () => {
    await expect(
      authorizeAdmin({ password: "  correct horse battery " }, request),
    ).resolves.toEqual({ id: "admin", name: "Admin" });
  });

  it("signs in when the stored hash kept its quotes and dotenv escapes", async () => {
    process.env.ADMIN_PASSWORD_HASH = `'${hashA.replaceAll("$", "\\$")}'`;
    await expect(authorizeAdmin({ password: "correct horse battery" }, request)).resolves.toEqual({
      id: "admin",
      name: "Admin",
    });
  });

  it("rejects a wrong password", async () => {
    await expect(authorizeAdmin({ password: "nope" }, request)).rejects.toMatchObject({
      code: "invalid_password",
    });
  });

  it("returns null for malformed credentials", async () => {
    await expect(authorizeAdmin({}, request)).resolves.toBeNull();
  });

  it("does not check the password when rate limited", async () => {
    mocks.getAdminLoginLimit.mockResolvedValue("rate_limited");
    await expect(
      authorizeAdmin({ password: "correct horse battery" }, request),
    ).rejects.toMatchObject({ code: "rate_limited" });
  });

  it("fails closed when the hash is missing or not bcrypt", async () => {
    delete process.env.ADMIN_PASSWORD_HASH;
    await expect(authorizeAdmin({ password: "x" }, request)).rejects.toMatchObject({
      code: "missing_hash",
    });
    process.env.ADMIN_PASSWORD_HASH = "plain-text";
    await expect(authorizeAdmin({ password: "x" }, request)).rejects.toMatchObject({
      code: "invalid_hash",
    });
  });
});

describe("admin session", () => {
  async function signIn() {
    const token = await adminJwtCallback({
      token: { name: "Admin" },
      user: { id: "admin", name: "Admin" },
    });
    expect(token).not.toBeNull();
    return token!;
  }

  it("keeps the session while the password is unchanged", async () => {
    const token = await signIn();
    await expect(adminJwtCallback({ token })).resolves.toEqual(token);
  });

  it("ends existing sessions when the password changes", async () => {
    const token = await signIn();
    process.env.ADMIN_PASSWORD_HASH = hashB;
    await expect(adminJwtCallback({ token })).resolves.toBeNull();
  });

  it("ends sessions issued before password fingerprints existed", async () => {
    await expect(adminJwtCallback({ token: { name: "Admin" } })).resolves.toBeNull();
  });

  it("ends sessions when no password hash is configured", async () => {
    const token = await signIn();
    delete process.env.ADMIN_PASSWORD_HASH;
    await expect(adminJwtCallback({ token })).resolves.toBeNull();
  });

  it("does not put the hash itself in the token", async () => {
    const token = await signIn();
    expect(JSON.stringify(token)).not.toContain(hashA);
  });
});
