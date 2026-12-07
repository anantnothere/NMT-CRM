"use client";

import Link from "next/link";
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
  PlusCircle,
  Search,
  Settings,
  Upload,
  Users,
  UsersRound,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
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
        { href: "/performance", label: "My Performance", icon: BarChart3 },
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
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-white lg:flex">
        <div className="px-5 pt-6 pb-5">
          <Link href="/dashboard" aria-label="NMT home">
            <Logo compact />
          </Link>
        </div>
        <div className="mb-1 px-6 text-[11px] font-medium text-faint">{isAdmin ? "Admin" : "Team workspace"}</div>
        <nav className="flex-1 space-y-px overflow-y-auto px-3 pb-4" aria-label="Main">
          {nav.map(({ href, label, icon: Icon, badge }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] transition-colors",
                  active ? "bg-soft/70 font-semibold text-primary" : "text-muted hover:bg-canvas hover:text-navy",
                )}
              >
                {active ? <span aria-hidden className="absolute top-1.5 bottom-1.5 -left-3 w-[3px] rounded-r-full bg-brand" /> : null}
                <Icon className={cn("h-[17px] w-[17px]", active ? "text-primary" : "text-faint")} />
                <span className="flex-1 truncate">{label}</span>
                {badge ? (
                  <span
                    className={cn(
                      "min-w-5 rounded-full bg-canvas px-1.5 py-0.5 text-center text-[11px] leading-none font-medium tabular text-muted ring-1 ring-line",
                    )}
                  >
                    {badge > 99 ? "99+" : badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>


        <div className="border-t border-line px-2 py-2">
          <div className="flex items-center gap-3 px-3 py-2">
            <Avatar name={user.name} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-navy">{user.name}</div>
              <div className="truncate text-[11px] text-faint">{isAdmin ? "Admin" : "Team member"}</div>
            </div>
            <form action={signOutAction}>
              <button type="submit" className="rounded-md p-1.5 text-faint transition-colors hover:bg-canvas hover:text-navy" aria-label="Sign out" title="Sign out">
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="lg:pl-60">
        {/* ---------------- Top bar ---------------- */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-10">
          <Link href="/dashboard" className="lg:hidden" aria-label="NMT home">
            <Logo compact size={28} />
          </Link>
          <GlobalSearch isAdmin={isAdmin} />
          <div className="ml-auto flex items-center gap-2">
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

        <main className="mx-auto w-full max-w-[1280px] px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:py-9">{children}</main>
      </div>

      {/* ---------------- Mobile bottom tab bar ---------------- */}
      <nav
        aria-label="Main"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5">
          <TabLink href="/dashboard" label="Home" icon={Home} active={isActive(pathname, "/dashboard")} />
          <TabLink href="/contacts" label="Contacts" icon={UsersRound} active={isActive(pathname, "/contacts")} />
          <button onClick={() => setAdding(true)} aria-label="Add contact" className={tabClass(false)}>
            <span className={pillClass(false)}>
              <PlusCircle className="h-[19px] w-[19px]" />
            </span>
            Add
          </button>
          <TabLink href="/follow-ups" label="Follow-ups" icon={CalendarClock} active={isActive(pathname, "/follow-ups")} badge={dueCount} />
          <button
            onClick={() => setMoreOpen(true)}
            className={tabClass(moreActive)}
            aria-haspopup="dialog"
          >
            <span className={pillClass(moreActive)}>
              <Grid2x2 className="h-[19px] w-[19px]" />
            </span>
            More
            {moreBadge ? <span className="absolute top-2 right-[calc(50%-18px)] h-2 w-2 rounded-full bg-primary ring-2 ring-white" /> : null}
          </button>
        </div>
      </nav>

      {/* More sheet */}
      <D.Root open={moreOpen} onOpenChange={setMoreOpen}>
        <D.Portal>
          <D.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-navy/40 lg:hidden" />
          <D.Content className="dialog-content pb-safe fixed inset-x-0 bottom-0 z-50 rounded-t-2xl bg-white focus:outline-none lg:hidden">
            <div className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-line" />
            <div className="flex items-center gap-3 px-5 pt-4 pb-3">
              <Avatar name={user.name} />
              <div className="min-w-0 flex-1">
                <D.Title className="truncate text-[14px] font-semibold text-navy">{user.name}</D.Title>
                <D.Description className="truncate text-xs text-faint">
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
                    "flex min-h-12 items-center gap-3 rounded-lg px-3 text-[14px]",
                    isActive(pathname, href) ? "bg-soft/70 font-semibold text-primary" : "text-navy active:bg-canvas",
                  )}
                >
                  <Icon className="h-[18px] w-[18px] text-faint" />
                  <span className="flex-1">{label}</span>
                  {badge ? <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted ring-1 ring-line">{badge}</span> : null}
                  <ChevronRight className="h-4 w-4 text-faint" />
                </Link>
              ))}
              <Link href="/contacts/import" className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-[14px] text-navy active:bg-canvas">
                <Upload className="h-[18px] w-[18px] text-faint" />
                <span className="flex-1">Import contacts</span>
                <ChevronRight className="h-4 w-4 text-faint" />
              </Link>
              <form action={signOutAction} className="mt-1 border-t border-line pt-1">
                <button type="submit" className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-[14px] text-muted active:bg-canvas">
                  <LogOut className="h-[18px] w-[18px] text-faint" /> Sign out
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
        "flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-white",
        small ? "h-8 w-8 text-[11px]" : "h-8 w-8 text-[12px]",
      )}
    >
      {initials(name)}
    </span>
  );
}

function tabClass(active: boolean) {
  return cn("relative flex flex-col items-center gap-1 py-2.5 text-[11px]", active ? "font-semibold text-primary" : "text-faint");
}
function pillClass(active: boolean) {
  return cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-brand-soft");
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
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  badge?: number;
}) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
      <span className={pillClass(active)}>
        <Icon className="h-[19px] w-[19px]" />
      </span>
      {label}
      {badge ? (
        <span className="absolute top-1.5 left-[calc(50%+8px)] min-w-4 rounded-full bg-primary px-1 text-center text-[10px] leading-4 font-semibold text-white ring-2 ring-white">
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
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-faint" />
      <input
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        enterKeyHint="search"
        placeholder={isAdmin ? "Search all contacts…" : "Search contacts…"}
        aria-label="Search contacts"
        className="h-9 w-full rounded-lg border border-line bg-canvas pr-3 pl-9 text-[16px] text-navy placeholder:text-faint transition-colors focus:border-primary/40 focus:bg-white focus:outline-none sm:pr-12 sm:text-[13px]"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-line bg-white px-1.5 py-0.5 text-[10px] font-medium text-faint sm:block">
        ⌘K
      </kbd>
    </form>
  );
}
