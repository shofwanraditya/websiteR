import { cn } from "@/lib/utils";
import { MODULE_STATUS_LABEL, type ModuleStatus } from "@/lib/module-status";

const STYLE: Record<ModuleStatus, string> = {
  BELUM_DIBUKA: "border-border text-muted-foreground",
  DIBUKA: "border-signal/40 bg-signal-soft text-signal",
  LEWAT_DEADLINE: "border-destructive/30 bg-danger-soft text-destructive",
};

const DOT: Record<ModuleStatus, string> = {
  BELUM_DIBUKA: "bg-muted-foreground/60",
  DIBUKA: "bg-signal animate-pulse",
  LEWAT_DEADLINE: "bg-destructive",
};

export function ModuleStatusBadge({ status, className }: { status: ModuleStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 font-mono text-[11px] font-medium whitespace-nowrap",
        STYLE[status],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", DOT[status])} aria-hidden="true" />
      {MODULE_STATUS_LABEL[status]}
    </span>
  );
}

export function PublishBadge({ published }: { published: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full border px-2.5 font-mono text-[11px] whitespace-nowrap",
        published ? "border-foreground/20 text-foreground" : "text-muted-foreground border-dashed",
      )}
    >
      {published ? "Terbit" : "Draf"}
    </span>
  );
}
