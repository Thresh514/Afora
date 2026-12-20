"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { generateAccountRecoveryCode } from "@/actions/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function RecoveryCodeSettings() {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");

  async function generate() {
    setPending(true);
    setMessage("");
    try {
      const newCode = await generateAccountRecoveryCode();
      if (!newCode) throw new Error();
      setCode(newCode);
    } catch {
      setMessage("Unable to generate a recovery code. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="border border-border bg-card/90">
      <CardHeader className="space-y-2 border-b border-border px-6 py-6 md:px-8">
        <CardTitle className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <KeyRound className="size-5 shrink-0 text-brand" aria-hidden />
          Account recovery
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-4 px-6 py-6 sm:flex-row sm:items-center sm:justify-between md:px-8">
        <p className="text-sm text-muted-foreground">
          Keep a one-time recovery code in case you lose access to Google sign-in.
        </p>
        <Dialog
          open={open}
          onOpenChange={(nextOpen) => {
            if (pending) return;
            setOpen(nextOpen);
            if (!nextOpen) {
              setCode("");
              setMessage("");
            }
          }}
        >
          <DialogTrigger asChild>
            <Button variant="outline" className="shrink-0">
              Generate recovery code
            </Button>
          </DialogTrigger>
          <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-xl">
            <DialogHeader className="text-left">
              <DialogTitle>
                {code ? "Save your recovery code" : "Generate a recovery code?"}
              </DialogTitle>
              <DialogDescription>
                {code
                  ? "Store this code somewhere safe. It won’t be shown again."
                  : "Generating a new code replaces any recovery code you saved before."}
              </DialogDescription>
            </DialogHeader>
            {code ? (
              <>
                <code className="break-all rounded-lg border bg-muted p-3 text-center">{code}</code>
                <Button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(code);
                      setMessage("Copied.");
                    } catch {
                      setMessage("Select the code above to copy it manually.");
                    }
                  }}
                >
                  Copy recovery code
                </Button>
              </>
            ) : (
              <Button onClick={generate} disabled={pending}>
                {pending ? "Generating…" : "Generate new code"}
              </Button>
            )}
            {message && (
              <p role="status" className="text-sm text-muted-foreground">
                {message}
              </p>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
