"use client";

import { SessionProvider, useSession } from "next-auth/react";
import { createContext, useContext, useCallback, type ReactNode } from "react";
import type { Session } from "next-auth";

const InitialUserContext = createContext<Session["user"] | undefined>(undefined);
export function InitialUserProvider({
  user,
  children,
}: {
  user: Session["user"];
  children: ReactNode;
}) {
  return <InitialUserContext.Provider value={user}>{children}</InitialUserContext.Provider>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}

export function useUser() {
  const { data, update, status } = useSession();
  const initialUser = useContext(InitialUserContext);
  const refreshProfile = useCallback(() => update({}), [update]);
  return { user: data?.user || (status === "loading" ? initialUser : undefined), refreshProfile };
}

export function useAuth() {
  const { status } = useSession();
  const initialUser = useContext(InitialUserContext);
  return {
    isLoaded: status !== "loading" || Boolean(initialUser),
    isSignedIn: status === "authenticated" || (status === "loading" && Boolean(initialUser)),
  };
}
