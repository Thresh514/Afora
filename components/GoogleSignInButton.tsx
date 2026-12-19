"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { FcGoogle } from "react-icons/fc";
import { Button } from "@/components/ui/button";

export default function GoogleSignInButton({ callbackUrl }: { callbackUrl: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        className="w-full h-11 gap-3"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(false);
          try {
            await signIn("google", { callbackUrl });
          } catch {
            setError(true);
            setPending(false);
          }
        }}
      >
        <FcGoogle className="size-5" aria-hidden />
        {pending ? "Connecting…" : "Continue with Google"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          Unable to connect to Google. Please try again.
        </p>
      )}
    </div>
  );
}
