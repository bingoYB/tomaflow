import { ArrowLeftRight, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { useState } from "react";
import type { TranslationKey } from "../i18n";
import { modeLabelKey } from "../i18n";
import { MODE_OPTIONS } from "../lib/state";
import { secondsToClock } from "../lib/time";
import { ripenessColor } from "../lib/varieties";
import type { ThemeMode, TimerMode } from "../types";
import { Tomato } from "./Tomato";
import { TomatoGlyph } from "./TomatoGlyph";

type TimerPanelProps = {
  mode: TimerMode;
  theme: ThemeMode;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  currentTaskName: string;
  canSwitchTask: boolean;
  completedWorkSessions: number;
  longBreakInterval: number;
  startKeyLabel: string;
  t: (key: TranslationKey) => string;
  onToggleRunning: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSwitchMode: (mode: TimerMode) => void;
  onSwitchTask: () => void;
};

const Digit = ({ value }: { value: string }): JSX.Element => {
  const [shown, setShown] = useState<{ current: string; previous: string | null }>({ current: value, previous: null });

  if (shown.current !== value) {
    setShown({ current: value, previous: shown.current });
  }

  return (
    <span className="digit">
      {shown.previous === null ? (
        <span data-digit={shown.current}>{shown.current}</span>
      ) : (
        <>
          <span key={`in-${shown.current}`} data-digit={shown.current} className="digit-in">
            {shown.current}
          </span>
          <span key={`out-${shown.previous}`} data-digit={shown.previous} className="digit-out">
            {shown.previous}
          </span>
        </>
      )}
    </span>
  );
};

const Digits = ({ value }: { value: string }): JSX.Element => (
  <span className="clock-pair" aria-hidden="true">
    {value.split("").map((digit, index) => (
      <Digit key={value.length - index} value={digit} />
    ))}
  </span>
);

/** Fruits left to pick before the long break; the one in progress ripens with the timer. */
const RoundTruss = ({ filled, total, ripening }: { filled: number; total: number; ripening: number | null }): JSX.Element => (
  <span className="round-truss relative flex shrink-0 items-start gap-1.5 pt-2" aria-hidden="true">
    <span className="absolute inset-x-0 top-1.5 h-0.5 rounded-full bg-leaf" />
    {Array.from({ length: total }, (_, index) => {
      const color = index < filled ? ripenessColor("work", 1) : index === filled && ripening !== null ? ripenessColor("work", ripening) : undefined;
      return <TomatoGlyph key={index} color={color} className="relative h-7 w-7" />;
    })}
  </span>
);

export const TimerPanel = ({
  mode,
  theme,
  secondsLeft,
  totalSeconds,
  isRunning,
  currentTaskName,
  canSwitchTask,
  completedWorkSessions,
  longBreakInterval,
  startKeyLabel,
  t,
  onToggleRunning,
  onReset,
  onSkip,
  onSwitchMode,
  onSwitchTask
}: TimerPanelProps): JSX.Element => {
  const progress = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;
  const clock = secondsToClock(secondsLeft);
  const [minutes, seconds] = clock.split(":");
  const toggleLabel = isRunning ? t("pause") : t("start");

  const remainder = completedWorkSessions % longBreakInterval;
  const filled = remainder === 0 && completedWorkSessions > 0 && mode === "longBreak" ? longBreakInterval : remainder;
  const ripening = mode === "work" && (isRunning || progress > 0) ? progress : null;

  return (
    <>
      <div className="clock-frame">
        <div className="clock" dir="ltr" role="timer" aria-label={clock} style={{ "--digits": minutes.length + seconds.length } as React.CSSProperties}>
          <Digits value={minutes} />
          <Tomato
            mode={mode}
            theme={theme}
            progress={progress}
            secondsLeft={secondsLeft}
            isRunning={isRunning}
            label={toggleLabel}
            onPress={onToggleRunning}
          />
          <Digits value={seconds} />
        </div>
      </div>

      <div className="shell relative grid grid-cols-[minmax(0,1fr)] items-end gap-x-6 gap-y-5 pb-7 pt-3 wide:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] wide:pb-9">
        <div className="order-2 grid grid-cols-3 gap-1 sm:flex sm:justify-center wide:order-none wide:justify-start" role="group" aria-label={t("timerTitle")}>
          {MODE_OPTIONS.map((item) => {
            const active = item === mode;
            return (
              <button
                key={item}
                type="button"
                onClick={() => onSwitchMode(item)}
                aria-pressed={active}
                className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-3xl px-1 py-2 text-center text-[13px] font-bold leading-tight transition duration-200 active:scale-[0.97] sm:flex-row sm:gap-2 sm:text-start sm:rounded-full sm:py-0 sm:pe-3.5 sm:ps-2.5 sm:text-sm ${active ? "bg-ink/10" : "text-ink/75 hover:bg-ink/5 hover:text-ink"}`}
              >
                <TomatoGlyph color={ripenessColor(item, 1)} className="h-6 w-6 shrink-0 sm:h-5 sm:w-5" />
                {t(modeLabelKey(item))}
              </button>
            );
          })}
        </div>

        <div className="order-1 flex min-w-0 flex-col items-center gap-4 wide:order-none">
          <button
            type="button"
            onClick={onSwitchTask}
            disabled={!canSwitchTask}
            title={t("shortcutSwitchTask")}
            aria-label={`${t("currentTask")}: ${currentTaskName}`}
            className="group inline-flex max-w-full items-center gap-2 rounded-full px-3 py-1 text-lg font-bold transition-colors enabled:hover:bg-ink/10"
          >
            <span className="max-w-[17em] truncate">{currentTaskName}</span>
            {canSwitchTask ? <ArrowLeftRight size={15} className="shrink-0 opacity-55 transition-opacity group-hover:opacity-100" /> : null}
          </button>

          <div className="flex items-center gap-3">
            <button type="button" onClick={onReset} aria-label={t("reset")} title={t("reset")} className="icon-button h-14 w-14 bg-ink/10 hover:bg-ink/20">
              <RotateCcw size={20} />
            </button>
            <button type="button" onClick={onToggleRunning} className="pill h-16 min-w-[150px] bg-ink px-6 sm:min-w-[196px] sm:px-8 text-lg text-field hover:bg-ink/90">
              {isRunning ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
              {toggleLabel}
              <kbd className="ms-1 hidden rounded-md bg-field/15 px-2 py-0.5 font-sans text-xs font-bold lg:inline">{startKeyLabel}</kbd>
            </button>
            <button type="button" onClick={onSkip} aria-label={t("skip")} title={t("skip")} className="icon-button h-14 w-14 bg-ink/10 hover:bg-ink/20">
              <SkipForward size={20} />
            </button>
          </div>
        </div>

        <div className="round-tally order-3 flex items-center justify-center gap-4 wide:order-none wide:justify-end">
          <p className="text-sm text-ink/75">
            {t("completedPomodoros")} <span className="display ms-1 align-[-0.1em] text-2xl text-ink">{completedWorkSessions}</span>
          </p>
          <RoundTruss filled={filled} total={longBreakInterval} ripening={ripening} />
        </div>
      </div>
    </>
  );
};
