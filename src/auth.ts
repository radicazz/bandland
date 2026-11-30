import NextAuth, { CredentialsSignin, type User } from "next-auth";
import type { JWT } from "next-auth/jwt";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getAdminLoginLimit } from "@/lib/admin-login-limit";
import { parseAdminPasswordHash } from "@/lib/admin-password-hash";

const credentialsSchema = z.object({
  password: z.string().min(1),
});

class AdminSignInError extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

const authSecret = process.env.AUTH_SECRET?.trim();
const isProduction = process.env.NODE_ENV === "production";
const resolvedAuthSecret = authSecret || (isProduction ? undefined : "bandland-dev-auth-secret");
const sessionCookieName = isProduction ? "__Host-bandland-admin" : "bandland-admin";

function getConfiguredPasswordHash() {
  const configured = process.env.ADMIN_PASSWORD_HASH?.trim();
  return configured ? parseAdminPasswordHash(configured) : null;
}

export async function authorizeAdmin(
  credentials: Partial<Record<string, unknown>>,
  request: Request,
): Promise<User | null> {
  const parsed = credentialsSchema.safeParse(credentials);
  if (!parsed.success) {
    console.error("[Auth] Invalid credentials schema");
    return null;
  }

  const configuredHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (!configuredHash) {
    console.error("[Auth] ADMIN_PASSWORD_HASH missing from environment");
    throw new AdminSignInError("missing_hash");
  }

  const passwordHash = parseAdminPasswordHash(configuredHash);
  if (!passwordHash) {
    console.error("[Auth] ADMIN_PASSWORD_HASH is not a bcrypt hash");
    throw new AdminSignInError("invalid_hash");
  }

  // scripts/generate-auth.mjs refuses passwords with surrounding whitespace to match this.
  const normalizedPassword = parsed.data.password.trim();
  if (!normalizedPassword) {
    console.error("[Auth] Empty password after trim");
    throw new AdminSignInError("missing_password");
  }

  const limit = await getAdminLoginLimit(request);
  if (limit !== "allowed") throw new AdminSignInError(limit);

  const isValid = await bcrypt.compare(normalizedPassword, passwordHash);

  if (!isValid) {
    throw new AdminSignInError("invalid_password");
  }

  return { id: "admin", name: "Admin" };
}

const encoder = new TextEncoder();

/**
 * A keyed fingerprint of the configured password hash. Sessions carry it, so changing
 * ADMIN_PASSWORD_HASH (or AUTH_SECRET) ends every existing session. Web Crypto keeps it
 * usable in both the Node runtime and Proxy.
 */
async function getPasswordFingerprint() {
  const hash = getConfiguredPasswordHash();
  if (!hash) return null;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`bandland-session:${resolvedAuthSecret ?? ""}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(hash)));
  return Buffer.from(signature).toString("base64url");
}

/**
 * Stamps the password fingerprint on sign-in and checks it on every session read.
 * Returning null makes Auth.js treat the session as signed out and clear the cookie.
 */
export async function adminJwtCallback({
  token,
  user,
}: {
  token: JWT;
  user?: User;
}): Promise<JWT | null> {
  const fingerprint = await getPasswordFingerprint();
  if (!fingerprint) return null;
  if (user) return { ...token, passwordFingerprint: fingerprint };
  return token.passwordFingerprint === fingerprint ? token : null;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...(resolvedAuthSecret ? { secret: resolvedAuthSecret } : {}),
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24,
  },
  pages: {
    signIn: "/admin",
  },
  cookies: {
    sessionToken: {
      name: sessionCookieName,
      options: {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
        secure: isProduction,
      },
    },
  },
  callbacks: {
    jwt: adminJwtCallback,
  },
  providers: [
    Credentials({
      credentials: {
        password: { label: "Password", type: "password" },
      },
      authorize: authorizeAdmin,
    }),
  ],
});

export const { GET, POST } = handlers;
