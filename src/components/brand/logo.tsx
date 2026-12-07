import Image from "next/image";
import { cn } from "@/lib/utils";

/** The NMT champ (yellow-hair mascot) in a soft blue tile. */
export function LogoMark({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-end justify-center overflow-hidden rounded-[11px] bg-blue-100 ring-1 ring-blue-200/70", className)}
      style={{ width: size, height: size }}
    >
      <Image src="/brand/nmt-head.png" alt="" width={size} height={size} className="translate-y-[6%] scale-[1.08]" priority />
    </span>
  );
}

export function Logo({ compact, className, size = 36 }: { compact?: boolean; className?: string; size?: number }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark size={size} />
      {!compact && (
        <div className="leading-none">
          <div className="text-[17px] font-bold tracking-tight text-navy">NMT</div>
          <div className="mt-1 text-[9px] font-semibold tracking-[0.12em] whitespace-nowrap text-muted">NITT FEST MARKETING TEAM</div>
        </div>
      )}
    </div>
  );
}

/** Full-body mascot. */
export function Mascot({ className, priority, bob }: { className?: string; priority?: boolean; bob?: boolean }) {
  return (
    <Image
      src="/brand/nmt-champ.png"
      alt="NMT champ — the yellow-haired mascot"
      width={402}
      height={674}
      priority={priority}
      className={cn("h-auto select-none", bob && "animate-bob", className)}
      draggable={false}
    />
  );
}

export function SpeechBubble({ children, className, side = "left" }: { children: React.ReactNode; className?: string; side?: "left" | "bottom" }) {
  return (
    <div
      className={cn(
        "animate-pop relative inline-block rounded-2xl border-2 border-navy bg-white px-4 py-2.5 text-[15px] font-semibold text-navy shadow-[3px_3px_0_0_#14213D]",
        className,
      )}
    >
      {children}
      {side === "left" ? (
        <span aria-hidden className="absolute top-1/2 -left-[9px] h-4 w-4 -translate-y-1/2 rotate-45 border-b-2 border-l-2 border-navy bg-white" />
      ) : (
        <span aria-hidden className="absolute -bottom-[9px] left-8 h-4 w-4 rotate-45 border-r-2 border-b-2 border-navy bg-white" />
      )}
    </div>
  );
}

export const TAGLINE = "Every Connection. Every Conversation. Every Sponsorship.";
