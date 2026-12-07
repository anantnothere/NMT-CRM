import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Card } from "@/components/ui/card";
import { getSession } from "@/lib/auth";

const options = [
  { href: "/register", title: "Register as a new member", description: "Create an account. An admin approves it." },
  { href: "/login", title: "Sign in as a team member", description: "For approved members." },
  { href: "/admin-login", title: "Sign in as admin", description: "Team management and analytics." },
];

export default async function Landing() {
  const { user, profile } = await getSession();
  if (user) redirect(profile?.approval_status === "approved" ? "/dashboard" : "/pending");

  return (
    <AuthShell note="hello yellow hair gng">
      <Card className="overflow-hidden">
        <div className="px-7 pt-7 pb-5">
          <h1 className="text-xl font-semibold text-primary">Welcome to NMT</h1>
          <p className="mt-1 text-[13px] text-muted">Choose how you want to continue.</p>
        </div>
        <nav className="border-t border-line">
          {options.map(({ href, title, description }) => (
            <Link
              key={href}
              href={href}
              className="group flex min-h-[68px] items-center gap-4 border-b border-line px-7 py-3.5 transition-colors last:border-0 hover:bg-canvas"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium text-navy">{title}</span>
                <span className="block text-[12px] text-faint">{description}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-faint transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </nav>
      </Card>
      <p className="mt-6 text-center text-xs text-faint">NITT Fest Marketing Team · Internal use only</p>
    </AuthShell>
  );
}
