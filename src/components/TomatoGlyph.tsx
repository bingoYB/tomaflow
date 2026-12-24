/** Shapes on a 24-unit grid, shared with the charts that draw many fruits in one SVG. */
export const FRUIT_PATH = "M12 5.4c5.7-1.5 10 1.6 10 7.2 0 5.7-4.3 9.6-10 9.6S2 18.3 2 12.6c0-5.6 4.3-8.7 10-7.2Z";
export const SHINE_PATH = "M5 11.2c.4-1.7 1.5-2.9 3-3.5";
export const CALYX_PATH =
  "M12.7 1.4 12.4 4.7c1.3-.9 2.9-1.2 4.5-.8-.9 1.2-2 1.9-3.2 2.2l1.1 2.3c-1.2-.2-2.1-.7-2.8-1.5-.7.8-1.6 1.3-2.8 1.5l1.1-2.3c-1.2-.3-2.3-1-3.2-2.2 1.6-.4 3-.1 4.3.7l.2-3.3Z";

type TomatoGlyphProps = {
  /** Fill of the fruit. Leave out for a fruit that has not set yet: outline only. */
  color?: string;
  className?: string;
};

/** The flat tomato used wherever one fruit stands for one pomodoro. */
export const TomatoGlyph = ({ color, className }: TomatoGlyphProps): JSX.Element => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
    {color ? (
      <>
        <path d={FRUIT_PATH} fill={color} />
        <path d={SHINE_PATH} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" strokeLinecap="round" />
        <path d={CALYX_PATH} fill="var(--leaf)" />
      </>
    ) : (
      <path
        d="M12 5.9c5.3-1.4 9.2 1.5 9.2 6.7 0 5.3-3.9 8.8-9.2 8.8s-9.2-3.5-9.2-8.8C2.8 7.4 6.7 4.5 12 5.9Z"
        fill="none"
        stroke="currentColor"
        strokeOpacity=".42"
        strokeWidth="1.6"
      />
    )}
  </svg>
);
