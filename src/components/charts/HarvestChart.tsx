import { useEffect, useMemo, useState } from "react";
import { useElementWidth } from "../../hooks/useElementWidth";
import { ripenessColor } from "../../lib/varieties";
import { CALYX_PATH, FRUIT_PATH, SHINE_PATH } from "../TomatoGlyph";
import { ChartTooltip } from "./ChartTooltip";

export type HarvestDay = {
  key: string;
  dateLabel: string;
  pomodoros: number;
  workLabel: string;
};

type HarvestChartProps = {
  days: HarvestDay[];
  label: string;
};

const MAX_DAYS = 14;
const VINE_Y = 74;
const PLOT_HEIGHT = 292;
const MIN_COLUMN = 48;
const MAX_CONTENT = 1360;

const vineAt = (x: number): number => VINE_Y + Math.sin(x / 118) * 7 + Math.sin(x / 47 + 1) * 2.5;

/**
 * Pomodoros per day as trusses on one vine: a column chart that hangs, one
 * tomato per pomodoro, so the length is the count and the count can be counted.
 */
export const HarvestChart = ({ days, label }: HarvestChartProps): JSX.Element => {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hovered, setHovered] = useState<string | null>(null);
  const [isGrown, setIsGrown] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsGrown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  const gutter = Math.min(Math.max(width * 0.04, 20), 56);
  const contentWidth = Math.min(width, MAX_CONTENT) - gutter * 2;
  const capacity = Math.max(1, Math.min(MAX_DAYS, Math.floor(contentWidth / MIN_COLUMN)));
  const shown = days.slice(-capacity);
  const column = contentWidth > 0 ? Math.min(contentWidth / Math.max(shown.length, 1), 220) : 0;
  const start = (width - column * shown.length) / 2;
  const peak = Math.max(1, ...shown.map((day) => day.pomodoros));
  const radius = Math.min(26, column * 0.225, PLOT_HEIGHT / (peak * 1.05 + 2.4));
  const lead = radius * 1.3 + 5;
  const dateEvery = Math.max(1, Math.ceil(64 / Math.max(column, 1)));

  const vine = useMemo(() => {
    const points: string[] = [];
    for (let x = -10; x <= width + 10; x += 10) {
      points.push(`${x},${vineAt(x).toFixed(1)}`);
    }
    return points.join(" ");
  }, [width]);

  const hoveredIndex = shown.findIndex((day) => day.key === hovered);
  const height = VINE_Y + lead + peak * radius * 1.05 + radius + 56;

  return (
    <div ref={ref} className="relative" data-grown={isGrown} onPointerLeave={() => setHovered(null)}>
      {width > 0 ? (
        <svg width={width} height={height} className="block" role="img" aria-label={`${label}: ${shown.map((day) => `${day.dateLabel} ${day.pomodoros}`).join(", ")}`}>
          <polyline points={vine} fill="none" stroke="var(--leaf)" strokeWidth="5" strokeLinejoin="round" />
          {Array.from({ length: Math.ceil(width / 170) + 1 }, (_, index) => {
            const x = index * 170 + 40;
            const flip = index % 2 === 0 ? 1 : -1;
            return (
              <g key={index} transform={`translate(${x} ${vineAt(x)}) rotate(${flip * 24 - 90}) scale(${1 + (index % 3) * 0.16})`} fill="var(--leaf)">
                <path d="M0 0C4-9 13-14 23-13c2 0 3 2 1 3 5 1 9 4 12 8 1 1 0 3-2 3-3 5-8 8-14 8 1 2-1 3-3 3C9 11 3 6 0 0Z" />
              </g>
            );
          })}

          {shown.map((day, index) => {
            const x = start + column * (index + 0.5);
            const top = vineAt(x);
            const length = lead + Math.max(day.pomodoros - 1, 0) * radius * 1.05;
            const bottom = top + (day.pomodoros > 0 ? length + radius + 26 : lead + 26);
            const isLast = index === shown.length - 1;
            return (
              <g key={day.key}>
                {(shown.length - 1 - index) % dateEvery === 0 ? (
                  <text x={x} y={26} textAnchor="middle" fontSize="13" fontWeight={isLast ? 800 : 500} fill="var(--ink)" fillOpacity={isLast ? 1 : 0.75}>
                    {day.dateLabel}
                  </text>
                ) : null}
                <rect
                  className="truss-hit"
                  x={x - column / 2}
                  y={0}
                  width={column}
                  height={height}
                  fill="transparent"
                  onPointerEnter={() => setHovered(day.key)}
                />
                <g className="truss" pointerEvents="none">
                  <path d={`M${x} ${top}q${index % 2 ? 4 : -4} ${length / 2} 0 ${length}`} fill="none" stroke="var(--leaf)" strokeWidth="3.5" strokeLinecap="round" />
                  {day.pomodoros === 0 ? <circle cx={x} cy={top + lead} r="4.5" fill={ripenessColor("work", 0)} /> : null}
                  {Array.from({ length: day.pomodoros }, (_, fruit) => {
                    const side = (fruit + index) % 2 === 0 ? 1 : -1;
                    const size = radius * 2.2;
                    const cx = x + (day.pomodoros === 1 ? 0 : side * radius * 0.86);
                    const cy = top + lead + fruit * radius * 1.05;
                    return (
                      <g key={fruit} transform={`translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 24})`}>
                        <g className="fruit" style={{ "--delay": `${index * 45 + fruit * 32}ms` } as React.CSSProperties}>
                          <path
                            d={FRUIT_PATH}
                            fill="var(--accent)"
                            stroke="var(--field)"
                            strokeWidth="1.1"
                          />
                          <path d={SHINE_PATH} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" strokeLinecap="round" />
                          <path
                            d={CALYX_PATH}
                            fill="var(--leaf)"
                          />
                        </g>
                      </g>
                    );
                  })}
                </g>
                <text className="font-display" x={x} y={bottom + 8} textAnchor="middle" fontSize="24" fill="var(--ink)" pointerEvents="none">
                  {day.pomodoros}
                </text>
              </g>
            );
          })}
        </svg>
      ) : null}

      {hoveredIndex >= 0 ? (
        <ChartTooltip x={start + column * (hoveredIndex + 0.5)} y={4} width={width} value={shown[hoveredIndex].workLabel} label={shown[hoveredIndex].dateLabel} />
      ) : null}
    </div>
  );
};
