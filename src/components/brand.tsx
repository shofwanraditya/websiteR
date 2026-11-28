import { cn } from "@/lib/utils";

/** Logo: chip dengan jalur PCB, garis tipis, tanpa ornamen berlebih. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7", className)} fill="none">
      <rect x="8" y="8" width="16" height="16" rx="2.5" className="stroke-foreground" strokeWidth="1.6" />
      <rect x="12.5" y="12.5" width="7" height="7" rx="1" className="fill-signal" />
      {[11, 16, 21].map((p) => (
        <g key={p} className="stroke-muted-foreground" strokeWidth="1.4" strokeLinecap="round">
          <path d={`M${p} 8V4`} />
          <path d={`M${p} 24v4`} />
          <path d={`M8 ${p}H4`} />
          <path d={`M24 ${p}h4`} />
        </g>
      ))}
    </svg>
  );
}

export function BrandName({ className }: { className?: string }) {
  return (
    <span className={cn("flex flex-col leading-none", className)}>
      <span className="font-mono text-sm font-semibold tracking-tight">
        Rn<span className="text-signal">EST</span>
      </span>
      <span className="text-muted-foreground text-[11px]">Portal Praktikum</span>
    </span>
  );
}
