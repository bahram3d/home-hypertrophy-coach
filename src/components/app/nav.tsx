"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Apple,
  BookOpen,
  CalendarRange,
  ClipboardList,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  PersonStanding,
  Settings,
  ShieldAlert,
  TrendingUp,
  Waves,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ThemeToggle } from "@/components/theme-provider";
import { logoutAction } from "@/app/actions/auth";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Train",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/program", label: "Training Program", icon: CalendarRange },
      { href: "/calisthenics", label: "Calisthenics", icon: PersonStanding },
      { href: "/exercises", label: "Exercise Library", icon: Dumbbell },
      { href: "/tracker", label: "Workout Tracker", icon: ClipboardList },
    ],
  },
  {
    label: "Measure",
    items: [
      { href: "/progress", label: "Progress & Analytics", icon: TrendingUp },
      { href: "/anatomy", label: "Muscle Map", icon: Waves },
      { href: "/nutrition", label: "Nutrition", icon: Apple },
      { href: "/recovery", label: "Recovery", icon: Activity },
    ],
  },
  {
    label: "Manage",
    items: [
      { href: "/equipment", label: "Equipment", icon: Package },
      { href: "/medical", label: "Medical & Safety", icon: ShieldAlert },
      { href: "/learn", label: "Learning Center", icon: BookOpen },
      { href: "/philosophy", label: "Training Philosophy", icon: Moon },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const MOBILE_PRIMARY: NavItem[] = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/program", label: "Program", icon: CalendarRange },
  { href: "/calisthenics", label: "Body", icon: PersonStanding },
  { href: "/exercises", label: "Library", icon: Dumbbell },
  { href: "/tracker", label: "Log", icon: ClipboardList },
  { href: "/progress", label: "Progress", icon: TrendingUp },
];

function useIsActive() {
  const pathname = usePathname();
  return React.useCallback(
    (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)),
    [pathname],
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="Home Hypertrophy Coach dashboard">
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-[6px] bg-accent text-accent-foreground"
      >
        <Dumbbell className="size-4" />
      </span>
      {compact ? null : (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[13px] font-extrabold tracking-tight text-foreground-strong">
            Home Hypertrophy
          </span>
          <span className="mt-1 text-[11px] text-muted-2">Coach</span>
        </span>
      )}
    </Link>
  );
}

export function Sidebar({ email, name }: { email: string; name: string }) {
  const isActive = useIsActive();
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] flex-col border-r border-line bg-elevated lg:flex">
      <div className="flex h-16 items-center border-b border-line px-5">
        <Wordmark />
      </div>
      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-6">
            <p className="px-2.5 pb-2 text-[11px] font-medium text-muted-2">
              {group.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-surface-2 text-foreground-strong"
                          : "text-muted hover:bg-surface/70 hover:text-foreground",
                      )}
                    >
                      {active ? (
                        <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-accent" aria-hidden="true" />
                      ) : null}
                      <Icon className={cn("size-4", active ? "text-accent" : "text-muted-2 group-hover:text-muted")} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <div className="mb-2 flex items-center justify-between gap-2 rounded-md px-2 py-1.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-foreground">{name}</p>
            <p className="truncate text-[11px] text-muted-2">{email}</p>
          </div>
          <ThemeToggle />
        </div>
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" size="sm" className="w-full justify-start gap-2 text-muted">
            <LogOut className="size-4" /> Sign out
          </Button>
        </form>
      </div>
    </aside>
  );
}

export function MobileHeader({ name }: { name: string }) {
  const isActive = useIsActive();
  const [open, setOpen] = React.useState(false);
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-line bg-background/95 px-4 backdrop-blur lg:hidden">
      <Wordmark />
      <div className="flex items-center gap-1">
        <ThemeToggle />
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open navigation menu">
              <Menu className="size-5" />
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-sm">
            <DialogTitle className="sr-only">Navigation</DialogTitle>
            <div className="mb-3 flex items-center justify-between pr-8">
              <Wordmark />
            </div>
            <nav aria-label="All sections" className="flex flex-col gap-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="pb-1.5 text-[11px] font-medium text-muted-2">
                    {group.label}
                  </p>
                  <ul className="grid grid-cols-2 gap-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isActive(item.href);
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={() => setOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex items-center gap-2 rounded-md border px-2.5 py-2.5 text-xs font-medium",
                              active
                                ? "border-accent/40 bg-accent-soft text-accent"
                                : "border-line bg-surface-2 text-foreground",
                            )}
                          >
                            <Icon className="size-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
            <div className="mt-5 flex items-center justify-between border-t border-line pt-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">{name}</p>
              </div>
              <form action={logoutAction}>
                <Button type="submit" variant="secondary" size="sm">
                  <LogOut className="size-4" /> Sign out
                </Button>
              </form>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </header>
  );
}

export function BottomNav() {
  const isActive = useIsActive();
  return (
    <nav
      aria-label="Primary mobile"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-elevated/95 backdrop-blur lg:hidden"
    >
      <ul className="grid grid-cols-6">
        {MOBILE_PRIMARY.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-medium tracking-wide transition-colors",
                  active ? "text-accent" : "text-muted",
                )}
              >
                <Icon className={cn("size-[18px]", active ? "text-accent" : "text-muted-2")} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
