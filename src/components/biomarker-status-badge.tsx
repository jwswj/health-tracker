import { Badge } from "@/components/ui/badge";
import {
  type BiomarkerStatus,
  getStatusLabel,
  getStatusColor,
} from "@/lib/classification";
import { cn } from "@/lib/utils";

type BiomarkerStatusDisplay = BiomarkerStatus | "not-measured";

type BiomarkerStatusBadgeProps = {
  status: BiomarkerStatusDisplay;
  tone?: "default" | "protocol";
};

function getProtocolStatusColor(status: BiomarkerStatusDisplay): string {
  switch (status) {
    case "optimal":
      return "border-[#6888a8] bg-[#dbe6f2] text-[#1f3346]";
    case "suboptimal":
      return "border-[#a47a7f] bg-[#efdee3] text-[#4d3139]";
    case "out-of-range":
      return "border-[#ab5c62] bg-[#f4dde0] text-[#5f2a30]";
    case "not-measured":
      return "border-black/45 bg-transparent text-foreground/80";
  }
}

export function BiomarkerStatusBadge({
  status,
  tone = "default",
}: BiomarkerStatusBadgeProps) {
  const label = status === "not-measured" ? "Not Measured" : getStatusLabel(status);
  const colorClass =
    tone === "protocol"
      ? getProtocolStatusColor(status)
      : status === "not-measured"
        ? "border border-black/40 bg-muted text-foreground/80"
        : getStatusColor(status);

  return (
    <Badge className={cn("text-xs font-medium", colorClass)}>
      {label}
    </Badge>
  );
}
