"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import * as D from "@radix-ui/react-dialog";
import {
  BarChart3,
  CalendarClock,
  ChevronRight,
  Database,
  FileDown,
  Grid2x2,
  Home,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  Settings,
  Trophy,
  Upload,
  Users,
  UsersRound,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { ContactFormDialog } from "@/components/contacts/dialogs";
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { signOutAction } from "@/app/actions/auth";
import { cn, initials } from "@/lib/utils";

type Nav = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number };

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(href + "/"));
}

export function AppShell({
  children,
  user,
  dueCount,
  pendingMembers,
}: {
  children: React.ReactNode;
  user: { name: string; email: string; role: "admin" | "member" };
  dueCount: number;
  pendingMembers: number;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const isAdmin = user.role === "admin";

  const nav: Nav[] = isAdmin
    ? [
        { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/contacts", label: "Contacts", icon: UsersRound },
        { href: "/follow-ups", label: "Follow-ups", icon: CalendarClock, badge: dueCount },
        { href: "/admin/members", label: "Team Members", icon: Users, badge: pendingMembers },
        { href: "/admin/database", label: "Global Database", icon: Database },
        { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
        { href: "/admin/reports", label: "Reports", icon: FileDown },
        { href: "/settings", label: "Settings", icon: Settings },
      ]
    : [
        { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/contacts", label: "Contacts", icon: UsersRound },
        { href: "/follow-ups", label: "Follow-ups", icon: CalendarClock, badge: dueCount },
        { href: "/performance", label: "My Performance", icon: Trophy },
        { href: "/settings", label: "Settings", icon: Settings },
      ];

  // Close the "More" sheet whenever the route changes (render-time sync).
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setMoreOpen(false);
  }

  const moreItems = nav.filter((n) => !["/dashboard", "/contacts", "/follow-ups"].includes(n.href));
  const moreActive = moreItems.some((n) => isActive(pathname, n.href));
  const moreBadge = moreItems.reduce((a, n) => a + (n.badge ?? 0), 0);

  return (
    <div className="min-h-dvh">
      {/* ---------------- Desktop sidebar ---------------- */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-16 items-center px-5">
          <Link href="/dashboard" aria-label="NMT home">
            <Logo />
          </Link>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3" aria-label="Main">
          {nav.map(({ href, label, icon: Icon, badge }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-3 rounded-[10px] px-3 py-2 text-[13.5px] font-medium transition-colors",
                  active ? "bg-soft text-primary" : "text-slate-600 hover:bg-slate-50 hover:text-navy",
                )}
              >
                {active ? <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r-full bg-primary" /> : null}
                <Icon className={cn("h-[18px] w-[18px]", active ? "text-primary" : "text-slate-400 group-hover:text-slate-600")} />
                <span className="flex-1">{label}</span>
                {badge ? (
                  <span
                    className={cn(
                      "min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] leading-none font-semibold",
                      active ? "bg-primary text-white" : "bg-blue-100 text-primary",
                    )}
                  >
                    {badge > 99 ? "99+" : badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mx-3 mb-3 flex items-center gap-3 overflow-hidden rounded-2xl border border-blue-100 bg-soft p-3">
          <Image src="/brand/nmt-head.png" alt="" width={40} height={40} className="shrink-0" />
          <p className="text-[12px] leading-snug text-slate-600">
            <span className="font-semibold text-navy">Pro tip, gng:</span> press{" "}
            <kbd className="rounded border border-blue-200 bg-white px-1 text-[10px] font-semibold">⌘K</kbd> to search anything.
          </p>
        </div>

        <div className="border-t border-line p-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <Avatar name={user.name} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-navy">{user.name}</div>
              <div className="truncate text-[11.5px] text-muted">{isAdmin ? "Admin" : "Team member"}</div>
            </div>
            <form action={signOutAction}>
              <button type="submit" className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy" aria-label="Sign out" title="Sign out">
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        {/* ---------------- Top bar ---------------- */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-white/85 px-4 backdrop-blur-md sm:h-16 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="lg:hidden" aria-label="NMT home">
            <LogoMark size={34} />
          </Link>
          <GlobalSearch isAdmin={isAdmin} />
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/contacts/import"
              className="hidden h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium text-slate-600 hover:bg-slate-100 hover:text-navy md:inline-flex"
            >
              <Upload className="h-4 w-4" /> Import
            </Link>
            <DropdownMenu>
              <DropdownTrigger className="rounded-full ring-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden" aria-label="Account menu">
                <Avatar name={user.name} small />
              </DropdownTrigger>
              <DropdownContent>
                <div className="px-2.5 py-2">
                  <div className="text-[13px] font-semibold text-navy">{user.name}</div>
                  <div className="truncate text-xs text-muted">{user.email}</div>
                </div>
                <DropdownSeparator />
                <DropdownItem asChild>
                  <Link href="/settings">
                    <Settings /> Settings
                  </Link>
                </DropdownItem>
                <DropdownItem onSelect={() => signOutAction()}>
                  <LogOut /> Sign out
                </DropdownItem>
              </DropdownContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>

      {/* ---------------- Mobile bottom tab bar ---------------- */}
      <nav
        aria-label="Main"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/90 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
          <TabLink href="/dashboard" label="Home" icon={Home} active={isActive(pathname, "/dashboard")} />
          <TabLink href="/contacts" label="Contacts" icon={UsersRound} active={isActive(pathname, "/contacts")} />
          <div className="flex justify-center">
            <button
              onClick={() => setAdding(true)}
              aria-label="Add contact"
              className="-mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-white shadow-lg shadow-blue-600/35 ring-4 ring-white transition-transform active:scale-95"
            >
              <Plus className="h-6 w-6" strokeWidth={2.5} />
            </button>
          </div>
          <TabLink href="/follow-ups" label="Follow-ups" icon={CalendarClock} active={isActive(pathname, "/follow-ups")} badge={dueCount} />
          <button
            onClick={() => setMoreOpen(true)}
            className={cn("relative flex flex-col items-center gap-0.5 py-1 text-[10.5px] font-medium", moreActive ? "text-primary" : "text-slate-500")}
            aria-haspopup="dialog"
          >
            <Grid2x2 className="h-[22px] w-[22px]" strokeWidth={moreActive ? 2.4 : 2} />
            More
            {moreBadge ? <span className="absolute top-0 right-[calc(50%-18px)] h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" /> : null}
          </button>
        </div>
      </nav>

      {/* More sheet */}
      <D.Root open={moreOpen} onOpenChange={setMoreOpen}>
        <D.Portal>
          <D.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-navy/30 backdrop-blur-[2px] lg:hidden" />
          <D.Content className="dialog-content pb-safe fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-white shadow-pop focus:outline-none lg:hidden">
            <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200" />
            <div className="flex items-center gap-3 px-5 pt-4 pb-3">
              <Avatar name={user.name} />
              <div className="min-w-0 flex-1">
                <D.Title className="truncate text-[15px] font-semibold text-navy">{user.name}</D.Title>
                <D.Description className="truncate text-xs text-muted">
                  {isAdmin ? "Admin" : "Team member"} · {user.email}
                </D.Description>
              </div>
            </div>
            <div className="px-3 pb-3">
              {moreItems.map(({ href, label, icon: Icon, badge }) => (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-medium",
                    isActive(pathname, href) ? "bg-soft text-primary" : "text-navy active:bg-slate-100",
                  )}
                >
                  <Icon className="h-5 w-5 text-slate-400" />
                  <span className="flex-1">{label}</span>
                  {badge ? <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-semibold text-white">{badge}</span> : null}
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                </Link>
              ))}
              <Link href="/contacts/import" className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-navy active:bg-slate-100">
                <Upload className="h-5 w-5 text-slate-400" />
                <span className="flex-1">Import contacts</span>
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </Link>
              <form action={signOutAction} className="mt-1 border-t border-line pt-1">
                <button type="submit" className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-red-600 active:bg-red-50">
                  <LogOut className="h-5 w-5" /> Sign out
                </button>
              </form>
            </div>
          </D.Content>
        </D.Portal>
      </D.Root>

      <ContactFormDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}

function Avatar({ name, small }: { name: string; small?: boolean }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-navy font-semibold text-white",
        small ? "h-8 w-8 text-[11px]" : "h-9 w-9 text-xs",
      )}
    >
      {initials(name)}
    </span>
  );
}

function TabLink({
  href,
  label,
  icon: Icon,
  active,
  badge,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  active: boolean;
  badge?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn("relative flex flex-col items-center gap-0.5 py-1 text-[10.5px] font-medium transition-colors", active ? "text-primary" : "text-slate-500")}
    >
      <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.4 : 2} />
      {label}
      {badge ? (
        <span className="absolute -top-0.5 left-[calc(50%+4px)] min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] leading-4 font-semibold text-white ring-2 ring-white">
          {badge > 9 ? "9+" : badge}
        </span>
      ) : null}
    </Link>
  );
}

function GlobalSearch({ isAdmin }: { isAdmin: boolean }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))) {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      role="search"
      className="relative w-full max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        const q = value.trim();
        const base = isAdmin ? "/admin/database" : "/contacts";
        router.push(q ? `${base}?q=${encodeURIComponent(q)}` : base);
        ref.current?.blur();
      }}
    >
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        enterKeyHint="search"
        placeholder={isAdmin ? "Search all contacts…" : "Search contacts…"}
        aria-label="Search contacts"
        className="h-9.5 w-full rounded-[10px] border border-transparent bg-slate-100/80 pr-3 pl-9 text-[16px] text-navy placeholder:text-slate-400 transition-colors focus:border-primary focus:bg-white focus:ring-4 focus:ring-blue-100 focus:outline-none sm:pr-12 sm:text-sm"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-md border border-line bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:block">
        ⌘K
      </kbd>
    </form>
  );
}
