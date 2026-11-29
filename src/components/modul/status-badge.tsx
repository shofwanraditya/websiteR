import { StatusBadge, type BadgeTone } from "@/components/status-badge";
import { MODULE_STATUS_LABEL, type ModuleStatus } from "@/lib/module-status";

const TONE: Record<ModuleStatus, BadgeTone> = {
  BELUM_DIBUKA: "neutral",
  DIBUKA: "success",
  LEWAT_DEADLINE: "outline",
};

export function ModuleStatusBadge({ status, className }: { status: ModuleStatus; className?: string }) {
  return (
    <StatusBadge tone={TONE[status]} className={className}>
      {MODULE_STATUS_LABEL[status]}
    </StatusBadge>
  );
}

export function PublishBadge({ published }: { published: boolean }) {
  return <StatusBadge tone={published ? "outline" : "neutral"}>{published ? "Terbit" : "Draf"}</StatusBadge>;
}
