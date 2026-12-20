"use client";

import { useState, type ReactNode } from "react";
import PublicProfileDialog from "./PublicProfileDialog";
import { cn } from "@/lib/utils";
import { useUser } from "@/lib/auth-client";

export default function PersonProfileButton({
  email,
  children,
  className,
}: {
  email?: string | null;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const { user } = useUser();
  const isSelf = Boolean(
    email && user?.email && email.trim().toLowerCase() === user.email.trim().toLowerCase()
  );
  if (!email || isSelf) {
    return <div className={cn("inline-flex max-w-full items-center", className)}>{children}</div>;
  }

  return (
    <>
      <button
        type="button"
        className={cn(
          "inline-flex max-w-full items-center rounded-md text-left transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className
        )}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}
      >
        {children}
      </button>
      <PublicProfileDialog email={email} open={open} onOpenChange={setOpen} />
    </>
  );
}
