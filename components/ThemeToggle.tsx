"use client";

import { useWorkspacePreferences } from "@/components/providers/WorkspacePreferencesProvider";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const { update, loading, unavailable, saving } = useWorkspacePreferences();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <button
        aria-label="Toggle theme"
        className="inline-flex size-9 items-center justify-center rounded-full bg-card text-foreground transition hover:bg-accent"
      >
        <Sun className="size-5" />
      </button>
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <button
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      disabled={loading || saving}
      onClick={() => {
        const theme = isDark ? "light" : "dark";
        if (unavailable) setTheme(theme);
        else void update({ theme });
      }}
      className="inline-flex size-9 items-center justify-center rounded-full bg-card text-foreground transition hover:bg-accent hover:text-accent-foreground"
    >
      {isDark ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  );
}
