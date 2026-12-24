import { useState } from "react";

export type SliceItem = {
  key: string;
  name: string;
  value: number;
  valueLabel: string;
  color: string;
};

type SliceChartProps = {
  items: SliceItem[];
  label: string;
};

const CENTER = 160;
const CORE = 34;
const WALL_RADIUS = 128;
const ROUNDING = 9;
const INSET = 4.5 + ROUNDING;

const polar = (radius: number, angle: number): [number, number] => [CENTER + radius * Math.sin(angle), CENTER - radius * Math.cos(angle)];

/** A seed chamber: the wedge pulled in from its walls, then fattened by a round-joined stroke. */
const chamberPath = (from: number, to: number): string | null => {
  const half = (to - from) / 2;
  const outer = WALL_RADIUS - ROUNDING;
  const inner = half < Math.PI / 2 ? Math.max(CORE + ROUNDING, INSET / Math.sin(half)) : CORE + ROUNDING;
  if (inner >= outer - 2) {
    return null;
  }

  const outerTrim = Math.asin(INSET / outer);
  const innerTrim = Math.min(Math.asin(Math.min(1, INSET / inner)), half);
  const point = (radius: number, angle: number): string => polar(radius, angle).map((value) => value.toFixed(2)).join(" ");
  const large = (span: number): number => (span > Math.PI ? 1 : 0);

  return [
    `M${point(inner, from + innerTrim)}`,
    `L${point(outer, from + outerTrim)}`,
    `A${outer} ${outer} 0 ${large(to - from - outerTrim * 2)} 1 ${point(outer, to - outerTrim)}`,
    `L${point(inner, to - innerTrim)}`,
    `A${inner} ${inner} 0 ${large(to - from - innerTrim * 2)} 0 ${point(inner, from + innerTrim)}`,
    "Z"
  ].join("");
};

const seedsIn = (from: number, to: number): Array<{ x: number; y: number; turn: number }> =>
  [66, 90, 112].flatMap((radius, row) => {
    const margin = 21 / radius;
    const span = to - from - margin * 2;
    if (span < 0) {
      return [];
    }

    const count = Math.max(1, Math.floor((span * radius) / 27) + (row % 2 === 0 ? 1 : 0));
    return Array.from({ length: count }, (_, index) => {
      const angle = from + margin + (count === 1 ? span / 2 : (index / (count - 1)) * span);
      const [x, y] = polar(radius + (index % 2 === 0 ? 3 : -3), angle);
      return { x, y, turn: (angle * 180) / Math.PI + (index % 2 === 0 ? 9 : -9) };
    });
  });

/** Share of work per task, drawn as a tomato cut across: every task gets a seed chamber. */
export const SliceChart = ({ items, label }: SliceChartProps): JSX.Element => {
  const [active, setActive] = useState<string | null>(null);
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const share = (value: number): string => `${total > 0 ? Math.round((value / total) * 100) : 0}%`;

  let cursor = 0;
  const chambers = items.map((item) => {
    const from = cursor;
    cursor += total > 0 ? (item.value / total) * Math.PI * 2 : 0;
    return { item, from, to: cursor };
  });

  return (
    <div className="flex flex-col items-center gap-8 sm:flex-row lg:flex-col xl:flex-row" onPointerLeave={() => setActive(null)}>
      <svg viewBox="0 0 320 320" className="w-full max-w-[280px] shrink-0" role="img" aria-label={`${label}: ${items.map((item) => `${item.name} ${share(item.value)}`).join(", ")}`}>
        <path
          d="M160 9c30-6 62 2 88 20 34 18 58 58 60 98 8 46-6 92-36 124-28 36-76 60-116 58-44 2-88-20-114-56C14 218 4 170 14 128c4-42 28-76 62-94 26-18 56-26 84-25Z"
          fill="var(--accent)"
        />
        <circle cx={CENTER} cy={CENTER} r={WALL_RADIUS + 9} fill="var(--flesh)" />
        {chambers.map(({ item, from, to }) => {
          const single = items.length === 1;
          const path = single ? null : chamberPath(from, to);
          return (
            <g
              key={item.key}
              onPointerEnter={() => setActive(item.key)}
              className="transition-opacity duration-200"
              opacity={active === null || active === item.key ? 1 : 0.35}
            >
              {single ? (
                <circle cx={CENTER} cy={CENTER} r={(CORE + WALL_RADIUS) / 2} fill="none" stroke={item.color} strokeWidth={WALL_RADIUS - CORE} />
              ) : path ? (
                <path d={path} fill={item.color} stroke={item.color} strokeWidth={ROUNDING * 2} strokeLinejoin="round" />
              ) : (
                <circle cx={polar(WALL_RADIUS - 16, (from + to) / 2)[0]} cy={polar(WALL_RADIUS - 16, (from + to) / 2)[1]} r="4" fill={item.color} />
              )}
              {seedsIn(from, to).map((seed, index) => (
                <g key={index} transform={`translate(${seed.x.toFixed(1)} ${seed.y.toFixed(1)}) rotate(${seed.turn.toFixed(1)})`}>
                  <ellipse rx="6.5" ry="9.5" fill="#fff" fillOpacity=".16" />
                  <path d="M0-6.5C2.8-3 3.8-.5 3.8 2A3.8 3.8 0 0 1-3.8 2C-3.8-.5-2.8-3 0-6.5Z" fill="var(--seed)" />
                </g>
              ))}
            </g>
          );
        })}
      </svg>

      <ul className="w-full min-w-0 flex-1">
        {items.map((item) => (
          <li
            key={item.key}
            onPointerEnter={() => setActive(item.key)}
            className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-3 py-2 transition-opacity duration-200 ${active === null || active === item.key ? "" : "opacity-45"}`}
          >
            <span className="h-3.5 w-3.5 translate-y-0.5 rounded-full" style={{ background: item.color }} aria-hidden="true" />
            <span className="min-w-0">
              <span className="block truncate font-bold">{item.name}</span>
              <span className="block text-sm text-ink/75">{item.valueLabel}</span>
            </span>
            <span className="display text-2xl">{share(item.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
