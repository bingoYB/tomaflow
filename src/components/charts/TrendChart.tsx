import { useId, useState } from "react";
import { useElementWidth } from "../../hooks/useElementWidth";
import { ChartTooltip } from "./ChartTooltip";

export type TrendPoint = {
  key: string;
  dateLabel: string;
  hours: number;
  valueLabel: string;
};

type TrendChartProps = {
  points: TrendPoint[];
  label: string;
  unit: string;
};

const HEIGHT = 280;
const PAD = { top: 28, right: 20, bottom: 34, left: 34 };

const niceStep = (max: number): number => [0.25, 0.5, 1, 2, 3, 4, 6].find((step) => max / step <= 4) ?? 8;

/** Monotone cubic: smooth, but never overshoots a day that was really measured. */
const smoothPath = (points: Array<[number, number]>): string => {
  if (points.length < 2) {
    return points.length === 1 ? `M${points[0][0]} ${points[0][1]}` : "";
  }

  const slopes = points.slice(1).map((point, index) => (point[1] - points[index][1]) / (point[0] - points[index][0]));
  const tangents = points.map((_, index) => {
    const before = slopes[index - 1];
    const after = slopes[index];
    if (before === undefined) {
      return after;
    }
    if (after === undefined) {
      return before;
    }
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });

  return points.slice(1).reduce((path, [x, y], index) => {
    const [px, py] = points[index];
    const third = (x - px) / 3;
    return `${path}C${px + third} ${py + tangents[index] * third} ${x - third} ${y - tangents[index + 1] * third} ${x} ${y}`;
  }, `M${points[0][0]} ${points[0][1]}`);
};

export const TrendChart = ({ points, label, unit }: TrendChartProps): JSX.Element => {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId();

  const peak = Math.max(0.25, ...points.map((point) => point.hours));
  const step = niceStep(peak);
  const ceiling = Math.ceil(peak / step) * step;
  const plotWidth = Math.max(width - PAD.left - PAD.right, 0);
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const baseline = PAD.top + plotHeight;

  const xAt = (index: number): number => PAD.left + (points.length > 1 ? (index / (points.length - 1)) * plotWidth : plotWidth / 2);
  const yAt = (hours: number): number => baseline - (hours / ceiling) * plotHeight;
  const coordinates = points.map((point, index): [number, number] => [xAt(index), yAt(point.hours)]);
  const line = smoothPath(coordinates);
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(plotWidth / 62))));
  const last = points.length - 1;
  const focus = active ?? last;

  const track = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = plotWidth > 0 ? (event.clientX - box.left - PAD.left) / plotWidth : 0;
    setActive(Math.min(last, Math.max(0, Math.round(ratio * last))));
  };

  return (
    <div ref={ref} className="relative" dir="ltr">
      {width > 0 ? (
        <svg
          width={width}
          height={HEIGHT}
          className="block touch-pan-y"
          role="img"
          aria-label={`${label}: ${points.map((point) => `${point.dateLabel} ${point.valueLabel}`).join(", ")}`}
          onPointerMove={track}
          onPointerDown={track}
          onPointerLeave={() => setActive(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--accent)" stopOpacity=".22" />
              <stop offset="1" stopColor="var(--accent)" stopOpacity=".02" />
            </linearGradient>
          </defs>

          {Array.from({ length: Math.round(ceiling / step) + 1 }, (_, index) => index * step).map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={width - PAD.right} y1={yAt(tick)} y2={yAt(tick)} stroke="var(--ink)" strokeOpacity={tick === 0 ? 0.3 : 0.1} />
              <text x={0} y={yAt(tick) + 4} fontSize="12" fill="var(--ink)" fillOpacity=".7">
                {tick}
                {tick === ceiling ? ` ${unit}` : ""}
              </text>
            </g>
          ))}

          {points.map((point, index) =>
            (last - index) % labelEvery === 0 ? (
              <text
                key={point.key}
                x={xAt(index)}
                y={HEIGHT - 8}
                fontSize="12"
                fontWeight={index === focus ? 800 : 500}
                textAnchor={points.length > 1 && index === last ? "end" : index === 0 && points.length > 1 ? "start" : "middle"}
                fill="var(--ink)"
                fillOpacity={index === focus ? 1 : 0.7}
              >
                {point.dateLabel}
              </text>
            ) : null
          )}

          {points.length > 1 ? <path d={`${line}L${xAt(last)} ${baseline}L${xAt(0)} ${baseline}Z`} fill={`url(#${gradientId})`} /> : null}
          <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

          {active !== null ? <line x1={xAt(active)} x2={xAt(active)} y1={PAD.top} y2={baseline} stroke="var(--ink)" strokeOpacity=".35" /> : null}
          {points.length > 0 ? <circle cx={xAt(focus)} cy={yAt(points[focus].hours)} r="6" fill="var(--accent)" stroke="var(--sheet)" strokeWidth="2.5" /> : null}
        </svg>
      ) : null}

      {active !== null ? <ChartTooltip x={xAt(active)} y={yAt(points[active].hours) - 14} width={width} value={points[active].valueLabel} label={points[active].dateLabel} /> : null}
    </div>
  );
};
