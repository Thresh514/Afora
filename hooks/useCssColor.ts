"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

function resolveCssColor(variable: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  if (!raw) return fallback;
  if (raw.startsWith("#") || raw.startsWith("rgb") || raw.startsWith("hsl")) return raw;
  return `hsl(${raw})`;
}

export function useCssColor(variable: string, fallback: string) {
  const { resolvedTheme } = useTheme();
  const [color, setColor] = useState(fallback);

  useEffect(() => {
    setColor(resolveCssColor(variable, fallback));
  }, [variable, fallback, resolvedTheme]);

  return color;
}
