import type { ThemeMode, TimerMode } from "../types";

/**
 * Each timer mode is a tomato variety. A round starts on the unripe fruit and
 * walks through these four stages until time is up.
 */
export type Variety = {
  /** unripe, breaker, turning, ripe */
  skin: [string, string, string, string];
};

export const VARIETIES: Record<TimerMode, Variety> = {
  work: { skin: ["#7f9a2c", "#c9b545", "#f0701c", "#e01f10"] },
  shortBreak: { skin: ["#86a030", "#cfc24a", "#f6b021", "#f59a00"] },
  longBreak: { skin: ["#6f8f3a", "#a08a4a", "#8e3a58", "#7a2450"] }
};

/** Page background per mode; mirrors --field in index.css so canvas and browser chrome match it. */
export const FIELD_COLORS: Record<ThemeMode, Record<TimerMode, string>> = {
  light: { work: "#f9c4b8", shortBreak: "#f9dd86", longBreak: "#dccdee" },
  dark: { work: "#2c0710", shortBreak: "#2a1c04", longBreak: "#1c102c" }
};

const mixHex = (from: string, to: string, amount: number): string => {
  const channel = (offset: number): string => {
    const a = parseInt(from.slice(offset, offset + 2), 16);
    const b = parseInt(to.slice(offset, offset + 2), 16);
    return Math.round(a + (b - a) * amount)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
};

/** Flat colour for the small tomatoes, on the same ripening scale as the big one. */
export const ripenessColor = (mode: TimerMode, ripeness: number): string => {
  const { skin } = VARIETIES[mode];
  const position = Math.min(Math.max(ripeness, 0), 1) * (skin.length - 1);
  const index = Math.min(Math.floor(position), skin.length - 2);
  return mixHex(skin[index], skin[index + 1], position - index);
};
