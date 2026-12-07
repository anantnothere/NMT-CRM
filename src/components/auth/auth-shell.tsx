import Link from "next/link";
import { Logo, TAGLINE } from "@/components/brand/logo";

export function AuthShell({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-primary p-12 text-white lg:flex lg:flex-col">
        <Link href="/" className="relative z-10 w-fit">
          <Logo onDark />
        </Link>
        <span aria-hidden className="absolute top-1/2 -right-40 size-[620px] -translate-y-1/2 rounded-full bg-white/[0.05]" />
        <span aria-hidden className="absolute top-1/2 -right-24 size-[380px] -translate-y-1/2 rounded-full border-2 border-brand/60" />
        <div className="relative mt-auto max-w-[30rem]">
          {note ? <p className="mb-4 text-[13px] font-medium text-brand">{note}</p> : null}
          <h2 className="text-[42px] leading-[1.05] font-extrabold tracking-tight">{TAGLINE}</h2>
          <p className="mt-5 max-w-[26rem] text-[15px] leading-relaxed text-white/70">
            The sponsorship workspace of the NITT Fest Marketing Team. Every company, every call and every follow-up in one place.
          </p>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 lg:hidden">
            <Link href="/" className="inline-block">
              <Logo />
            </Link>
          </div>
          {note ? <p className="mb-3 text-[13px] font-medium text-muted lg:hidden">{note}</p> : null}
          {children}
        </div>
      </main>
    </div>
  );
}
