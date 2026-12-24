type ChartTooltipProps = {
  x: number;
  y: number;
  /** Width of the plot, so the tooltip can stay inside it. */
  width: number;
  value: string;
  label: string;
};

export const ChartTooltip = ({ x, y, width, value, label }: ChartTooltipProps): JSX.Element => (
  <div
    className="pointer-events-none absolute left-0 top-0 z-10 whitespace-nowrap rounded-2xl bg-ink px-4 py-2 text-center text-sheet"
    style={{ transform: `translate(calc(${Math.min(Math.max(x, 64), Math.max(width - 64, 64))}px - 50%), calc(${y}px - 100%))` }}
  >
    <p className="display text-lg">{value}</p>
    <p className="text-xs opacity-80">{label}</p>
  </div>
);
