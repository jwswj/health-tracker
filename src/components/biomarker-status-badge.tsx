import { Badge } from "@/components/ui/badge";
import {
  type BiomarkerStatus,
  getStatusLabel,
  getStatusColor,
} from "@/lib/classification";
import { cn } from "@/lib/utils";

export function BiomarkerStatusBadge({ status }: { status: BiomarkerStatus }) {
  return (
    <Badge className={cn("text-xs font-medium", getStatusColor(status))}>
      {getStatusLabel(status)}
    </Badge>
  );
}
