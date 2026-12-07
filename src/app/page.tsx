import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, LogIn, ShieldCheck, UserPlus } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { getSession } from "@/lib/auth";

const options = [
  {
    href: "/register",
    icon: UserPlus,
    title: "Register as New Member",
    description: "Create your account. An admin will approve it.",
    primary: true,
  },
  { href: "/login", icon: LogIn, title: "Login as Team Member", description: "Approved members sign in here." },
  { href: "/admin-login", icon: ShieldCheck, title: "Login as Admin", description: "Team management & analytics." },
];

export default async function Landing() {
  const { user, profile } = await getSession();
  if (user) redirect(profile?.approval_status === "approved" ? "/dashboard" : "/pending");

  return (
    <AuthShell quip="hello yellow hair gng 👋">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-navy sm:text-[32px]">Hey, NMT Champ!</h1>
      <p className="mt-2 text-[15px] text-muted">Your sponsorship journey starts here.</p>

      <div className="mt-7 space-y-3">
        {options.map(({ href, icon: Icon, title, description, primary }) => (
          <Link
            key={href}
            href={href}
            className={
              "group flex min-h-[76px] items-center gap-4 rounded-2xl border p-4 transition-all duration-150 hover:-translate-y-px hover:shadow-card active:scale-[0.99] " +
              (primary
                ? "border-primary/30 bg-soft hover:border-primary/60"
                : "border-line bg-white hover:border-slate-300")
            }
          >
            <span
              className={
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl " +
                (primary ? "bg-primary text-white" : "bg-slate-100 text-navy group-hover:bg-soft group-hover:text-primary")
              }
            >
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-navy">{title}</span>
              <span className="block text-[13px] text-muted">{description}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </div>

      <p className="mt-8 text-center text-xs text-slate-400">NITT Fest Marketing Team · Internal use only</p>
    </AuthShell>
  );
}
