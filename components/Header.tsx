"use client";

import { signOut } from "next-auth/react";
import { useUser } from "@/lib/auth-client";
import Breadcrumbs from "./Breadcrumbs";
import Link from "next/link";
import FundUs from "./FundUs";
import NotificationDropdown from "./NotificationDropdown";
import { SidebarTrigger } from "./ui/sidebar";
import WorkspaceLogo from "./WorkspaceLogo";
import ThemeToggle from "./ThemeToggle";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { LogOut, Settings } from "lucide-react";

function Header() {
  const { user } = useUser();

  return (
    <header className="top-0 left-0 right-0 z-10 border-b border-border bg-card">
      <div className="flex items-center justify-between m-1 mx-4">
        <div className="flex items-center text-foreground text-2xl pr-2 -mx-2">
          <SidebarTrigger className="text-foreground text-4xl" />
        </div>
        <div className="flex items-center justify-between flex-1">
          <h1 className="text-2xl font-bold text-foreground">
            <Link href="/home">
              <WorkspaceLogo width={150} height={50} />
            </Link>
          </h1>
          <Breadcrumbs />
          <div className="flex gap-4 items-center text-foreground">
            <ThemeToggle />
            <FundUs />
            {user && (
              <>
                <NotificationDropdown />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="rounded-full ring-offset-2 focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Account menu"
                    >
                      <Avatar className="size-9">
                        <AvatarImage src={user.image || undefined} alt={user.name} />
                        <AvatarFallback className="text-foreground">
                          {(user.name || user.email).charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    <DropdownMenuLabel className="font-normal">
                      <p className="font-medium truncate">{user.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/setting">
                        <Settings /> Settings
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void signOut({ callbackUrl: "/login" })}>
                      <LogOut /> Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;
