"use client";

import { useMemo } from "react";
import { ParentSize } from "@visx/responsive";
import { scaleTime, scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridRows } from "@visx/grid";
import { Group } from "@visx/group";
import { curveMonotoneX } from "@visx/curve";
import {
  useTooltip,
  useTooltipInPortal,
  defaultStyles,
} from "@visx/tooltip";
import { localPoint } from "@visx/event";
import { bisector } from "d3";
import { format } from "date-fns";

type DataPoint = {
  date: Date;
  value: number;
};

type TrendLineChartProps = {
  data: DataPoint[];
  unit: string;
  optimalLow?: number | null;
  optimalHigh?: number | null;
  conventionalLow?: number | null;
  conventionalHigh?: number | null;
  height?: number;
};

const margin = { top: 16, right: 16, bottom: 40, left: 56 };
const chartStroke = "#1c1f23";
const chartGrid = "rgba(35, 38, 42, 0.16)";
const chartAxis = "rgba(24, 27, 31, 0.42)";
const chartLabel = "rgba(24, 27, 31, 0.62)";
const optimalBand = "rgba(151, 180, 208, 0.25)";

const tooltipStyles = {
  ...defaultStyles,
  background: "rgba(247, 248, 249, 0.96)",
  color: "#1a1d22",
  border: "1px solid rgba(27, 30, 35, 0.28)",
  borderRadius: "0px",
  fontSize: "0.75rem",
  padding: "8px 12px",
};

const getDate = (d: DataPoint) => d.date;
const getValue = (d: DataPoint) => d.value;
const bisectDate = bisector<DataPoint, Date>((d) => d.date).left;

function Chart({
  data,
  unit,
  optimalLow,
  optimalHigh,
  conventionalLow,
  conventionalHigh,
  width,
  height,
}: TrendLineChartProps & { width: number; height: number }) {
  const {
    tooltipData,
    tooltipLeft,
    tooltipTop,
    tooltipOpen,
    showTooltip,
    hideTooltip,
  } = useTooltip<DataPoint>();

  const { containerRef, TooltipInPortal } = useTooltipInPortal({
    scroll: true,
  });

  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const xScale = useMemo(
    () =>
      scaleTime({
        range: [0, innerWidth],
        domain: [
          Math.min(...data.map((d) => d.date.getTime())),
          Math.max(...data.map((d) => d.date.getTime())),
        ],
      }),
    [data, innerWidth]
  );

  const yExtent = useMemo(() => {
    const values = data.map(getValue);
    const allVals = [
      ...values,
      ...(optimalLow != null ? [optimalLow] : []),
      ...(optimalHigh != null ? [optimalHigh] : []),
      ...(conventionalLow != null ? [conventionalLow] : []),
      ...(conventionalHigh != null ? [conventionalHigh] : []),
    ];
    const min = Math.min(...allVals);
    const max = Math.max(...allVals);
    const padding = (max - min) * 0.15 || 1;
    return [Math.max(0, min - padding), max + padding] as const;
  }, [data, optimalLow, optimalHigh, conventionalLow, conventionalHigh]);

  const yScale = useMemo(
    () =>
      scaleLinear({
        range: [innerHeight, 0],
        domain: [yExtent[0], yExtent[1]],
        nice: true,
      }),
    [innerHeight, yExtent]
  );

  function handleTooltip(
    event: React.TouchEvent<SVGRectElement> | React.MouseEvent<SVGRectElement>
  ) {
    const { x } = localPoint(event) || { x: 0 };
    const x0 = xScale.invert(x - margin.left);
    const index = bisectDate(data, x0, 1);
    const d0 = data[index - 1];
    const d1 = data[index];
    let d = d0;
    if (d1 && getDate(d1)) {
      d =
        x0.getTime() - getDate(d0).getTime() >
        getDate(d1).getTime() - x0.getTime()
          ? d1
          : d0;
    }
    showTooltip({
      tooltipData: d,
      tooltipLeft: xScale(getDate(d)) + margin.left,
      tooltipTop: yScale(getValue(d)) + margin.top,
    });
  }

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-sm text-muted-foreground"
        style={{ height }}
      >
        No data available
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <svg width={width} height={height}>
        <Group left={margin.left} top={margin.top}>
          <GridRows
            scale={yScale}
            width={innerWidth}
            stroke={chartGrid}
            strokeOpacity={1}
          />

          {/* Optimal range band */}
          {optimalLow != null && optimalHigh != null && (
            <rect
              x={0}
              y={yScale(optimalHigh)}
              width={innerWidth}
              height={yScale(optimalLow) - yScale(optimalHigh)}
              fill={optimalBand}
            />
          )}

          {/* Data line */}
          <LinePath
            data={data}
            x={(d) => xScale(getDate(d))}
            y={(d) => yScale(getValue(d))}
            stroke={chartStroke}
            strokeWidth={2}
            curve={curveMonotoneX}
          />

          {/* Data points */}
          {data.map((d, i) => (
            <circle
              key={i}
              cx={xScale(getDate(d))}
              cy={yScale(getValue(d))}
              r={3.5}
              fill={chartStroke}
              stroke="#f4f4f5"
              strokeWidth={2}
            />
          ))}

          {/* Tooltip hover area */}
          <rect
            width={innerWidth}
            height={innerHeight}
            fill="transparent"
            onMouseMove={handleTooltip}
            onMouseLeave={hideTooltip}
            onTouchMove={handleTooltip}
            onTouchEnd={hideTooltip}
          />

          <AxisBottom
            top={innerHeight}
            scale={xScale}
            tickFormat={(v) => format(v as Date, "MMM yy")}
            stroke={chartAxis}
            tickStroke={chartAxis}
            tickLabelProps={() => ({
              fill: chartLabel,
              fontSize: 11,
              textAnchor: "middle" as const,
            })}
          />

          <AxisLeft
            scale={yScale}
            stroke={chartAxis}
            tickStroke={chartAxis}
            tickLabelProps={() => ({
              fill: chartLabel,
              fontSize: 11,
              textAnchor: "end" as const,
              dy: "0.33em",
            })}
          />
        </Group>
      </svg>

      {tooltipOpen && tooltipData && (
        <TooltipInPortal
          top={tooltipTop}
          left={tooltipLeft}
          style={tooltipStyles}
        >
          <div className="font-medium">
            {getValue(tooltipData)} {unit}
          </div>
          <div className="text-[10px] opacity-70">
            {format(getDate(tooltipData), "d MMM yyyy")}
          </div>
        </TooltipInPortal>
      )}
    </div>
  );
}

export function TrendLineChart(props: TrendLineChartProps) {
  const { height = 300 } = props;
  return (
    <ParentSize>
      {({ width }) =>
        width > 0 ? (
          <Chart {...props} width={width} height={height} />
        ) : null
      }
    </ParentSize>
  );
}
