"use client";

import { useMemo } from "react";
import { scaleTime, scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
import { curveMonotoneX } from "@visx/curve";
import type { BiomarkerStatus } from "@/lib/classification";
import { classifyBiomarker } from "@/lib/classification";

type DataPoint = {
  date: Date;
  value: number;
  status: BiomarkerStatus;
};

type BiomarkerSparklineProps = {
  readings: { value: number; recorded_at: string }[];
  conventionalLow: number | null;
  conventionalHigh: number | null;
  optimalLow: number | null;
  optimalHigh: number | null;
  width?: number;
  height?: number;
};

const statusColor: Record<BiomarkerStatus, string> = {
  optimal: "var(--optimal)",
  suboptimal: "var(--suboptimal)",
  "out-of-range": "var(--out-of-range)",
};

export function BiomarkerSparkline({
  readings,
  conventionalLow,
  conventionalHigh,
  optimalLow,
  optimalHigh,
  width = 180,
  height = 44,
}: BiomarkerSparklineProps) {
  const padX = 6;
  const padY = 6;

  const data: DataPoint[] = useMemo(
    () =>
      readings.map((r) => ({
        date: new Date(r.recorded_at),
        value: r.value,
        status: classifyBiomarker(r.value, {
          conventional_low: conventionalLow,
          conventional_high: conventionalHigh,
          optimal_low: optimalLow,
          optimal_high: optimalHigh,
        }),
      })),
    [readings, conventionalLow, conventionalHigh, optimalLow, optimalHigh]
  );

  const xScale = useMemo(() => {
    const latestDate = data[data.length - 1]?.date ?? new Date("2000-01-01T00:00:00.000Z");
    const startDate = new Date(latestDate);
    startDate.setDate(startDate.getDate() - 30);

    if (data.length <= 1) {
      return scaleTime({
        range: [padX, width - padX],
        domain: [startDate, latestDate],
      });
    }

    return scaleTime({
      range: [padX, width - padX],
      domain: [data[0].date, data[data.length - 1].date],
    });
  }, [data, width]);

  const yScale = useMemo(() => {
    const values = data.map((d) => d.value);
    const allVals = [
      ...values,
      ...(optimalLow != null ? [optimalLow] : []),
      ...(optimalHigh != null ? [optimalHigh] : []),
      ...(conventionalLow != null ? [conventionalLow] : []),
      ...(conventionalHigh != null ? [conventionalHigh] : []),
    ];
    const min = Math.min(...allVals);
    const max = Math.max(...allVals);
    const yPad = (max - min) * 0.2 || max * 0.1 || 1;
    return scaleLinear({
      range: [height - padY, padY],
      domain: [Math.max(0, min - yPad), max + yPad],
    });
  }, [data, height, optimalLow, optimalHigh, conventionalLow, conventionalHigh]);

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-muted-foreground"
        style={{ width, height }}
      >
        --
      </div>
    );
  }

  const bandLow = optimalLow ?? conventionalLow;
  const bandHigh = optimalHigh ?? conventionalHigh;

  return (
    <svg width={width} height={height} className="overflow-visible">
      {/* Optimal range band */}
      {bandLow != null && bandHigh != null && (
        <rect
          x={0}
          y={yScale(bandHigh)}
          width={width}
          height={Math.max(0, yScale(bandLow) - yScale(bandHigh))}
          fill="var(--optimal)"
          fillOpacity={0.1}
          rx={3}
        />
      )}

      {/* Conventional range boundaries as dashed lines */}
      {conventionalLow != null && (
        <line
          x1={0}
          x2={width}
          y1={yScale(conventionalLow)}
          y2={yScale(conventionalLow)}
          stroke="var(--out-of-range)"
          strokeWidth={0.75}
          strokeDasharray="3,3"
          strokeOpacity={0.4}
        />
      )}
      {conventionalHigh != null && (
        <line
          x1={0}
          x2={width}
          y1={yScale(conventionalHigh)}
          y2={yScale(conventionalHigh)}
          stroke="var(--out-of-range)"
          strokeWidth={0.75}
          strokeDasharray="3,3"
          strokeOpacity={0.4}
        />
      )}

      {/* Trend line */}
      {data.length > 1 && (
        <LinePath
          data={data}
          x={(d) => xScale(d.date)}
          y={(d) => yScale(d.value)}
          stroke="var(--muted-foreground)"
          strokeWidth={1.5}
          strokeOpacity={0.5}
          curve={curveMonotoneX}
        />
      )}

      {/* Data points - colored by status */}
      {data.map((d, i) => {
        const isLatest = i === data.length - 1;
        const r = isLatest ? 4 : d.status === "out-of-range" ? 3.5 : 2.5;
        return (
          <circle
            key={i}
            cx={xScale(d.date)}
            cy={yScale(d.value)}
            r={r}
            fill={statusColor[d.status]}
            stroke={isLatest ? "var(--background)" : "none"}
            strokeWidth={isLatest ? 2 : 0}
          />
        );
      })}
    </svg>
  );
}
