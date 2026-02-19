export type BiomarkerStatus = "optimal" | "suboptimal" | "out-of-range";

export type ReferenceRange = {
  conventional_low: number | null;
  conventional_high: number | null;
  optimal_low: number | null;
  optimal_high: number | null;
};

export function classifyBiomarker(
  value: number,
  range: ReferenceRange
): BiomarkerStatus {
  const { conventional_low, conventional_high, optimal_low, optimal_high } =
    range;

  // Check if outside conventional range first
  if (conventional_low !== null && value < conventional_low) {
    return "out-of-range";
  }
  if (conventional_high !== null && value > conventional_high) {
    return "out-of-range";
  }

  // Check if within optimal range
  if (optimal_low !== null && optimal_high !== null) {
    if (value >= optimal_low && value <= optimal_high) {
      return "optimal";
    }
    return "suboptimal";
  }

  // If only optimal_low (e.g., "greater than X is optimal")
  if (optimal_low !== null && optimal_high === null) {
    return value >= optimal_low ? "optimal" : "suboptimal";
  }

  // If only optimal_high (e.g., "less than X is optimal")
  if (optimal_high !== null && optimal_low === null) {
    return value <= optimal_high ? "optimal" : "suboptimal";
  }

  // No optimal range defined, within conventional = optimal
  return "optimal";
}

export function getStatusLabel(status: BiomarkerStatus): string {
  switch (status) {
    case "optimal":
      return "Optimal";
    case "suboptimal":
      return "Suboptimal";
    case "out-of-range":
      return "Out of Range";
  }
}

export function getStatusColor(status: BiomarkerStatus): string {
  switch (status) {
    case "optimal":
      return "bg-optimal text-optimal-foreground";
    case "suboptimal":
      return "bg-suboptimal text-suboptimal-foreground";
    case "out-of-range":
      return "bg-out-of-range text-out-of-range-foreground";
  }
}
