import Image from "next/image";
import { cn } from "@/lib/utils";

/** The NMT mascot head, used as the brand mark. */
export function LogoMark({ className, size = 32, onDark }: { className?: string; size?: number; onDark?: boolean }) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-end justify-center overflow-hidden rounded-[9px]",
        onDark ? "bg-white" : "bg-brand-soft",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <Image src="/brand/nmt-head.png" alt="" width={size} height={size} className="translate-y-[6%] scale-[1.08]" priority />
    </span>
  );
}

export function Logo({ compact, className, size = 32, onDark }: { compact?: boolean; className?: string; size?: number; onDark?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark size={size} onDark={onDark} />
      <span className={cn("text-[17px] font-extrabold tracking-tight", onDark ? "text-white" : "text-navy")}>NMT</span>
      {!compact && (
        <span
          className={cn(
            "border-l pl-2.5 text-[12px] leading-tight font-medium whitespace-nowrap",
            onDark ? "border-white/25 text-white/75" : "border-line text-muted",
          )}
        >
          NITT Fest Marketing Team
        </span>
      )}
    </div>
  );
}

export const TAGLINE = "Every Connection. Every Conversation. Every Sponsorship.";
