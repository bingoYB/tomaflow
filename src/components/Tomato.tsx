import { useEffect, useRef, useState } from "react";
import { createTomatoRenderer, hexToLinear, type Rgb, type TomatoRenderer } from "../lib/tomatoRenderer";
import { FIELD_COLORS, VARIETIES, ripenessColor } from "../lib/varieties";
import type { ThemeMode, TimerMode } from "../types";
import { TomatoGlyph } from "./TomatoGlyph";

type TomatoProps = {
  mode: TimerMode;
  theme: ThemeMode;
  progress: number;
  secondsLeft: number;
  isRunning: boolean;
  label: string;
  onPress: () => void;
};

type Skin = [Rgb, Rgb, Rgb, Rgb];

type Pose = {
  ripe: number;
  spin: number;
  spinVelocity: number;
  whirl: number;
  tiltX: number;
  tiltY: number;
  field: Rgb;
  skin: Skin;
};

const TAU = Math.PI * 2;
const TICK_ANGLE = TAU / 60;
const REST_ANGLE = 0.5;
const MAX_PIXELS = 1100;

const skinOf = (mode: TimerMode): Skin => VARIETIES[mode].skin.map(hexToLinear) as Skin;
const fieldOf = (theme: ThemeMode, mode: TimerMode): Rgb => hexToLinear(FIELD_COLORS[theme][mode]);

/**
 * The fruit between minutes and seconds. At rest it is ripe; pressing start
 * winds it back to green and it ripens as the round runs, turning one notch
 * a second like the kitchen timer the technique is named after.
 *
 * Frames are only drawn while something is moving, so a running timer costs a
 * short burst each second and a paused one costs nothing.
 */
export const Tomato = ({ mode, theme, progress, secondsLeft, isRunning, label, onPress }: TomatoProps): JSX.Element => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isFlat, setIsFlat] = useState(false);
  const isResting = !isRunning && progress === 0;
  const ripeness = isResting ? 1 : progress;

  const goal = useRef({ ripe: ripeness, spin: REST_ANGLE, tiltX: 0, tiltY: 0, field: fieldOf(theme, mode), skin: skinOf(mode) });
  const pose = useRef<Pose>({ ...goal.current, spinVelocity: 0, whirl: 0 });
  const wake = useRef<() => void>(() => undefined);
  const previous = useRef({ mode, secondsLeft, isResting });

  useEffect(() => {
    const last = previous.current;
    const target = goal.current;
    target.ripe = ripeness;
    target.field = fieldOf(theme, mode);
    target.skin = skinOf(mode);

    if (last.mode !== mode) {
      pose.current.whirl = -TAU * 0.75;
    } else if (last.isResting && isRunning) {
      pose.current.whirl = TAU;
    } else if (isRunning && secondsLeft < last.secondsLeft) {
      target.spin += TICK_ANGLE * (last.secondsLeft - secondsLeft);
      // Nothing is drawn while the tab is hidden, so turns can pile up. Whole turns look alike: drop them.
      pose.current.spin += TAU * Math.trunc((target.spin - pose.current.spin) / TAU);
    }

    previous.current = { mode, secondsLeft, isResting };
    wake.current();
  }, [isResting, isRunning, mode, ripeness, secondsLeft, theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || isFlat) {
      return;
    }

    let renderer: TomatoRenderer | null = createTomatoRenderer(canvas);
    if (!renderer) {
      setIsFlat(true);
      return;
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(pointer: fine)");
    let frameId = 0;
    let lastTime = 0;
    let slowFrames = 0;
    let quality = 1;
    let isVisible = true;

    const draw = (scale: number) => {
      const density = window.devicePixelRatio || 1;
      const { ripe, spin, whirl, tiltX, tiltY, field, skin } = pose.current;
      renderer?.draw({
        size: Math.max(64, Math.round(Math.min(canvas.clientWidth * density, MAX_PIXELS) * scale)),
        samples: density < 1.75 && scale === 1 ? 2 : 1,
        spin: spin + whirl,
        ripe,
        tiltX,
        tiltY,
        field,
        skin
      });
    };

    const step = (now: number) => {
      frameId = 0;
      const interval = lastTime ? now - lastTime : 16;
      lastTime = now;
      const dt = Math.min(interval, 50) / 1000;
      const current = pose.current;
      const target = goal.current;
      let distance = 0;

      const ease = (from: number, to: number, rate: number): number => {
        const next = reducedMotion.matches ? to : to + (from - to) * Math.exp(-rate * dt);
        const gap = Math.abs(next - to);
        distance = Math.max(distance, gap);
        return gap < 0.0008 ? to : next;
      };
      const easeColor = (from: Rgb, to: Rgb): Rgb => [ease(from[0], to[0], 5), ease(from[1], to[1], 5), ease(from[2], to[2], 5)];

      current.ripe = ease(current.ripe, target.ripe, 4);
      current.whirl = ease(current.whirl, 0, 3.4);
      current.tiltX = ease(current.tiltX, target.tiltX, 6);
      current.tiltY = ease(current.tiltY, target.tiltY, 6);
      current.field = easeColor(current.field, target.field);
      current.skin = current.skin.map((color, index) => easeColor(color, target.skin[index])) as Skin;

      if (reducedMotion.matches) {
        current.spin = target.spin;
        current.spinVelocity = 0;
      } else {
        // Under-damped on purpose: each second lands with a small mechanical kick.
        current.spinVelocity += (-240 * (current.spin - target.spin) - 17 * current.spinVelocity) * dt;
        current.spin += current.spinVelocity * dt;
        distance = Math.max(distance, Math.abs(current.spin - target.spin), Math.abs(current.spinVelocity) * 0.05);
      }

      if (distance >= 0.0008 && isVisible) {
        // Step resolution down on machines that cannot keep up; the resting frame is always sharp.
        slowFrames = interval > 45 && interval < 400 ? slowFrames + 1 : 0;
        if (slowFrames > 5 && quality > 0.45) {
          quality *= 0.72;
          slowFrames = 0;
        }
        draw(quality);
        frameId = window.requestAnimationFrame(step);
        return;
      }

      draw(1);
      lastTime = 0;
    };

    wake.current = () => {
      if (!frameId && isVisible) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!finePointer.matches || reducedMotion.matches || !isVisible) {
        return;
      }
      const box = canvas.getBoundingClientRect();
      const clampUnit = (value: number): number => Math.min(1, Math.max(-1, value));
      goal.current.tiltX = clampUnit((event.clientX - box.left - box.width / 2) / (window.innerWidth / 2));
      goal.current.tiltY = clampUnit((event.clientY - box.top - box.height / 2) / (window.innerHeight / 2));
      wake.current();
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      renderer = null;
      setIsFlat(true);
    };

    const resize = new ResizeObserver(() => wake.current());
    const visibility = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      wake.current();
    });

    resize.observe(canvas);
    visibility.observe(canvas);
    canvas.addEventListener("webglcontextlost", onContextLost);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    wake.current();

    return () => {
      window.cancelAnimationFrame(frameId);
      wake.current = () => undefined;
      resize.disconnect();
      visibility.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      window.removeEventListener("pointermove", onPointerMove);
      renderer?.dispose();
    };
  }, [isFlat]);

  return (
    <button type="button" className="tomato" tabIndex={-1} aria-label={label} onClick={onPress}>
      {isFlat ? <TomatoGlyph color={ripenessColor(mode, ripeness)} /> : <canvas ref={canvasRef} />}
    </button>
  );
};
