import Link from "next/link";
import { Logo, Mascot, SpeechBubble, TAGLINE } from "@/components/brand/logo";
import { STATUSES, STATUS_META } from "@/lib/status";

export function AuthShell({ children, quip = "hello yellow hair gng 👋" }: { children: React.ReactNode; quip?: string }) {
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Brand panel — desktop */}
      <aside className="bg-dots relative hidden overflow-hidden border-r border-blue-100 bg-soft p-10 lg:flex lg:flex-col">
        <Link href="/" className="relative z-10 w-fit">
          <Logo size={40} />
        </Link>

        <div className="relative flex flex-1 items-center justify-center">
          <div className="relative flex items-end gap-2">
            <Mascot bob priority className="w-[min(15vw,190px)] drop-shadow-[0_18px_24px_rgba(20,33,61,0.12)]" />
            <SpeechBubble className="mb-[min(22vw,250px)] ml-1 max-w-64 text-[17px] text-balance">{quip}</SpeechBubble>
          </div>
        </div>

        <div className="relative z-10">
          <p className="max-w-md text-[26px] leading-tight font-semibold tracking-tight text-navy">{TAGLINE}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-white/80 px-2.5 py-1 text-xs font-medium text-slate-600">
                <span className={`h-2 w-2 rounded-full ${STATUS_META[s].dot}`} />
                {STATUS_META[s].short}
              </span>
            ))}
          </div>
        </div>
      </aside>

      {/* Content */}
      <main className="flex min-h-dvh flex-col">
        {/* Mobile brand header */}
        <div className="bg-dots relative overflow-hidden border-b border-blue-100 bg-soft px-5 pt-5 lg:hidden">
          <Link href="/" className="relative z-10 inline-block">
            <Logo size={34} />
          </Link>
          <div className="mt-2 flex items-end gap-3">
            <Mascot bob priority className="-mb-1 w-[92px]" />
            <SpeechBubble className="mb-16 text-[14px]">{quip}</SpeechBubble>
          </div>
        </div>
        <div className="flex flex-1 items-start justify-center px-5 pt-8 pb-10 sm:px-6 lg:items-center lg:py-12">
          <div className="animate-fade-in w-full max-w-[420px]">{children}</div>
        </div>
        <p className="pb-safe px-6 pb-6 text-center text-xs text-slate-400 lg:hidden">{TAGLINE}</p>
      </main>
    </div>
  );
}
