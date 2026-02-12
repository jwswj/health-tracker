import { Badge } from "@/components/ui/badge";
import {
  type BiomarkerStatus,
  getStatusLabel,
  getStatusColor,
} from "@/lib/classification";
import { cn } from "@/lib/utils";

type BiomarkerStatusBadgeProps = {
  status: BiomarkerStatus;
  tone?: "default" | "protocol";
};

function getProtocolStatusColor(status: BiomarkerStatus): string {
  switch (status) {
    case "optimal":
      return "border-[#6888a8] bg-[#dbe6f2] text-[#1f3346]";
    case "suboptimal":
      return "border-[#a47a7f] bg-[#efdee3] text-[#4d3139]";
    case "out-of-range":
      return "border-[#ab5c62] bg-[#f4dde0] text-[#5f2a30]";
  }
}

export function BiomarkerStatusBadge({
  status,
  tone = "default",
}: BiomarkerStatusBadgeProps) {
  const colorClass =
    tone === "protocol" ? getProtocolStatusColor(status) : getStatusColor(status);

  return (
    <Badge className={cn("text-xs font-medium", colorClass)}>
      {getStatusLabel(status)}
    </Badge>
  );
}
