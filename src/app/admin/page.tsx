import type { Metadata } from "next";
import { AuthError, CredentialsSignin } from "next-auth";
import { redirect } from "next/navigation";

import { signIn, auth } from "@/auth";
import { Container } from "@/components/Container";
import { PasswordField } from "@/components/admin/PasswordField";
import { getLoginMessage } from "@/components/admin/login-message";
import { site } from "@/config/site";

type AdminPageProps = {
  searchParams?: Promise<{
    error?: string;
    code?: string;
  }>;
};

// Absolute: this segment's layout template does not apply to its own page.
export const metadata: Metadata = { title: { absolute: `Sign in · Admin · ${site.name}` } };

async function authenticate(formData: FormData) {
  "use server";
  const passwordValue = formData.get("password");

  const password = typeof passwordValue === "string" ? passwordValue.trim() : "";

  if (password.length === 0) {
    redirect("/admin?error=missing");
  }

  try {
    await signIn("credentials", { password, redirectTo: "/admin/dashboard" });
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      if (error.code === "missing_hash" || error.code === "invalid_hash") {
        console.error(`[Admin] Sign-in misconfigured: ${error.code} (ADMIN_PASSWORD_HASH)`);
        redirect("/admin?error=config");
      }
      redirect(`/admin?error=credentials&code=${encodeURIComponent(error.code)}`);
    }
    if (error instanceof AuthError) {
      console.error(`[Admin] Sign-in failed: ${error.type}`, error);
      redirect("/admin?error=config");
    }
    throw error;
  }
}

export default async function AdminLoginPage({ searchParams }: AdminPageProps) {
  const session = await auth();
  if (session?.user) {
    redirect("/admin/dashboard");
  }

  const resolvedSearchParams = await searchParams;
  const message = getLoginMessage(resolvedSearchParams?.error, resolvedSearchParams?.code);

  return (
    <Container className="flex min-h-[calc(100dvh-4rem)] items-center justify-center py-10 sm:py-16">
      <div className="panel w-full max-w-md p-5 sm:p-8">
        <p className="kicker">Admin</p>
        <h1 className="headline mt-4 text-4xl sm:text-5xl">Access panel</h1>
        <p className="mt-2 text-sm text-text-muted">
          Enter the shared password to manage shows and merch.
        </p>
        <form action={authenticate} className="mt-6 space-y-4">
          <PasswordField
            name="password"
            label="Password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
            error={message?.text}
            invalid={message?.invalid ?? false}
          />
          <button type="submit" className="btn-zine-red w-full">
            Sign in
          </button>
        </form>
      </div>
    </Container>
  );
}
