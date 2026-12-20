import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import RecoverySignIn from "@/components/RecoverySignIn";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const params = await searchParams;
  const callbackUrl = params.callbackUrl;
  // Only navigate back to internal paths after login.
  let destination = "/home";
  if (typeof callbackUrl === "string") {
    try {
      const origin = process.env.NEXTAUTH_URL || "http://localhost:3000";
      const url = new URL(callbackUrl, origin);
      if (
        url.origin === new URL(origin).origin &&
        !url.pathname.startsWith("/login") &&
        !url.pathname.startsWith("//")
      ) {
        destination = url.pathname + url.search + url.hash;
      }
    } catch {
      // Ignore malformed callback URLs.
    }
  }
  if ((await auth())?.user.email) redirect(destination);

  return (
    <main className="afora-login flex min-h-screen flex-col items-center justify-center bg-gradient-to-r from-afora/10 via-afora/5 to-afora/10 px-4 py-12">
      <div className="flex w-full max-w-md flex-col gap-4">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="w-fit -ml-1 text-muted-foreground hover:text-foreground"
        >
          <Link href="/">
            <ArrowLeft className="size-4" aria-hidden />
            Back
          </Link>
        </Button>
        <div className="space-y-7 rounded-2xl border border-border bg-card px-6 py-8 text-center shadow-lg sm:p-10">
          <Image
            src="/logoFull.svg"
            alt="Afora"
            width={148}
            height={48}
            className="mx-auto"
            priority
          />
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
              Welcome to Afora
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              Sign in or create an account to get started.
            </p>
          </div>
          {params.error && (
            <p role="alert" className="text-sm text-destructive">
              {params.error === "AccessDenied"
                ? "Please use a Google account with a verified email address."
                : params.error === "CredentialsSignin" || params.error === "RecoveryUnavailable"
                  ? "Account recovery failed. Please try again."
                  : "Google sign-in failed. Please try again."}
            </p>
          )}
          <div className="space-y-3">
            <GoogleSignInButton callbackUrl={destination} />
            <RecoverySignIn callbackUrl={destination} />
          </div>
        </div>
      </div>
    </main>
  );
}
