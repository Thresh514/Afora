"use client";

import { useState, type FormEvent } from "react";
import { CircleHelp, KeyRound } from "lucide-react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeRecoveryCode, RECOVERY_PROVIDER, recoveryCodeScheme } from "@/lib/recovery-code";

export default function RecoverySignIn({ callbackUrl }: { callbackUrl: string }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const legacy = recoveryCodeScheme(normalizeRecoveryCode(code)) === "legacy_sha256";

  async function recover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const normalized = normalizeRecoveryCode(code);
    if (!recoveryCodeScheme(normalized)) {
      setError("Enter the full recovery code you saved from Afora.");
      return;
    }

    setPending(true);
    setError("");
    try {
      const result = await signIn(RECOVERY_PROVIDER, {
        code: normalized,
        email: legacy ? email : "",
        callbackUrl,
        redirect: false,
      });
      if (result?.ok && !result.error && result.url) {
        window.location.assign(callbackUrl);
        return;
      }
      setError(
        result?.error === "CredentialsSignin"
          ? "We couldn’t verify that code. Check your details and try again later."
          : "Account recovery is unavailable right now. Please try again."
      );
    } catch {
      setError("Account recovery is unavailable right now. Please try again.");
    }
    setPending(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (pending) return;
        setOpen(open);
        if (!open) {
          setCode("");
          setEmail("");
          setError("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          className="mx-auto h-9 gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <CircleHelp className="size-4" aria-hidden />
          Unable to log in?
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md gap-5 rounded-2xl p-6 sm:p-8">
        <span className="grid size-10 place-items-center rounded-xl bg-afora/10 text-afora">
          <KeyRound className="size-5" aria-hidden />
        </span>
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">Recover your account</DialogTitle>
          <DialogDescription>
            Enter the recovery code you saved from Afora to sign in. Each code can be used once.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={recover} aria-busy={pending}>
          <div className="space-y-2">
            <Label htmlFor="account-recovery-code">Recovery code</Label>
            <Input
              id="account-recovery-code"
              type="password"
              className="h-11 font-mono"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setError("");
              }}
              maxLength={128}
              autoComplete="off"
              spellCheck={false}
              readOnly={pending}
              required
            />
          </div>
          {legacy && (
            <div className="space-y-2">
              <Label htmlFor="account-recovery-email">Original account email</Label>
              <Input
                id="account-recovery-email"
                type="email"
                className="h-11"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError("");
                }}
                autoComplete="email"
                maxLength={254}
                readOnly={pending}
                required
              />
              <p className="text-xs text-muted-foreground">
                Older recovery codes also need the email you used for Afora.
              </p>
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="h-11 w-full" disabled={pending}>
            {pending ? "Recovering…" : "Recover account"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
