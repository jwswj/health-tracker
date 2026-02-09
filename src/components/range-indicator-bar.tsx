"use client";

import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type RangeIndicatorBarProps = {
  value: number;
  unit: string;
  conventionalLow: number | null;
  conventionalHigh: number | null;
  optimalLow: number | null;
  optimalHigh: number | null;
};

export function RangeIndicatorBar({
  value,
  unit,
  conventionalLow,
  conventionalHigh,
  optimalLow,
  optimalHigh,
}: RangeIndicatorBarProps) {
  // Determine the visual range: from 20% below low to 20% above high
  const low = conventionalLow ?? (optimalLow ?? 0) * 0.5;
  const high = conventionalHigh ?? (optimalHigh ?? value * 2) * 1.5;
  const padding = (high - low) * 0.2;
  const rangeMin = Math.max(0, low - padding);
  const rangeMax = high + padding;

  const toPercent = (v: number) =>
    Math.max(0, Math.min(100, ((v - rangeMin) / (rangeMax - rangeMin)) * 100));

  const valuePercent = toPercent(value);
  const convLowPct = conventionalLow !== null ? toPercent(conventionalLow) : 0;
  const convHighPct =
    conventionalHigh !== null ? toPercent(conventionalHigh) : 100;
  const optLowPct = optimalLow !== null ? toPercent(optimalLow) : convLowPct;
  const optHighPct =
    optimalHigh !== null ? toPercent(optimalHigh) : convHighPct;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="relative h-3 w-full min-w-[120px] rounded-full bg-out-of-range/20">
            {/* Conventional range (suboptimal) */}
            <div
              className="absolute top-0 h-full rounded-full bg-suboptimal/30"
              style={{
                left: `${convLowPct}%`,
                width: `${convHighPct - convLowPct}%`,
              }}
            />
            {/* Optimal range */}
            <div
              className="absolute top-0 h-full rounded-full bg-optimal/40"
              style={{
                left: `${optLowPct}%`,
                width: `${optHighPct - optLowPct}%`,
              }}
            />
            {/* Value marker */}
            <div
              className={cn(
                "absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background shadow-sm",
                value >= (optimalLow ?? -Infinity) &&
                  value <= (optimalHigh ?? Infinity)
                  ? "bg-optimal"
                  : value >= (conventionalLow ?? -Infinity) &&
                      value <= (conventionalHigh ?? Infinity)
                    ? "bg-suboptimal"
                    : "bg-out-of-range"
              )}
              style={{ left: `${valuePercent}%` }}
            />
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <p className="font-medium">
            {value} {unit}
          </p>
          {optimalLow !== null && optimalHigh !== null && (
            <p className="text-xs text-muted-foreground">
              Optimal: {optimalLow}–{optimalHigh} {unit}
            </p>
          )}
          {conventionalLow !== null && conventionalHigh !== null && (
            <p className="text-xs text-muted-foreground">
              Reference: {conventionalLow}–{conventionalHigh} {unit}
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
