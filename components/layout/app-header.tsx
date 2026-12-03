"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarClock,
  LogOut,
  Menu,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase-browser";
import { cn } from "@/lib/utils/cn";
import type { UserProfile } from "@/types";
import { Button } from "@/components/ui/button";

interface NavItem {
  href: string;
  label: string;
  exact?: boolean;
}

const USER_NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview" },
  { href: "/rooms", label: "Rooms" },
  { href: "/schedule", label: "Schedule" },
  { href: "/bookings", label: "My Bookings" },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/bookings", label: "Bookings" },
  { href: "/admin/rooms", label: "Rooms" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/master-data", label: "Master Data" },
  { href: "/admin/analytics", label: "Analytics" },
];

export function AppHeader({
  user,
  mode = "user",
}: {
  user: UserProfile;
  mode?: "user" | "admin";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const navItems = mode === "admin" ? ADMIN_NAV : USER_NAV;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white shadow-sm">
      <div className="mx-auto flex h-16 max-w-content items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-extrabold tracking-tight text-foreground"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-[16px]">
              Space<span className="text-primary">Sync</span>
              {mode === "admin" ? (
                <span className="ml-2 rounded-md border border-orange-200 bg-accent-surface px-2 py-0.5 text-[11px] font-bold text-accent">
                  Admin
                </span>
              ) : null}
            </span>
          </Link>

          <nav
            className="hidden md:flex items-center gap-1"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => {
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors",
                    active
                      ? "bg-primary-surface text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-2">
          {user.role === "admin" ? (
            <Link
              href={mode === "admin" ? "/dashboard" : "/admin"}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              {mode === "admin" ? "User View" : "Admin Panel"}
            </Link>
          ) : null}

          <Link
            href="/profile"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors",
              pathname === "/profile"
                ? "bg-blue-50 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <UserIcon className="h-4 w-4" aria-hidden="true" />
            <span className="max-w-[140px] truncate">{user.name}</span>
          </Link>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </Button>
        </div>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:hidden"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="border-t border-border bg-surface px-4 py-3 md:hidden space-y-1">
          {navItems.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                "flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium",
                  active
                    ? "bg-blue-50 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="my-2 border-t border-border pt-2 space-y-1">
            {user.role === "admin" ? (
              <Link
                href={mode === "admin" ? "/dashboard" : "/admin"}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-primary hover:bg-muted"
              >
                <ShieldCheck className="h-4 w-4" />
                {mode === "admin" ? "Switch to User View" : "Switch to Admin Panel"}
              </Link>
            ) : null}
            <Link
              href="/profile"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
            >
              <UserIcon className="h-4 w-4" />
              Profile ({user.name})
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium text-danger hover:bg-danger-surface/60"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
