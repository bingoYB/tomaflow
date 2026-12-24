import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { clamp } from "../lib/time";

type NumberFieldProps = {
  id: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
};

/**
 * Number input with stepper buttons. What is typed stays as typed until blur,
 * so clearing the box to enter a new number does not snap it to the minimum.
 */
export const NumberField = ({ id, value, min, max, step = 1, unit, onChange }: NumberFieldProps): JSX.Element => {
  const [draft, setDraft] = useState<string | null>(null);

  const nudge = (delta: number) => {
    setDraft(null);
    onChange(clamp(value + delta, min, max));
  };

  const type = (text: string) => {
    setDraft(text);
    const parsed = Math.round(Number(text));
    if (text.trim() !== "" && Number.isFinite(parsed) && parsed >= min) {
      onChange(clamp(parsed, min, max));
    }
  };

  return (
    <span className="inline-flex items-center gap-1" dir="ltr">
      <button type="button" tabIndex={-1} aria-hidden="true" className="icon-button" disabled={value <= min} onClick={() => nudge(-step)}>
        <Minus size={16} />
      </button>
      <span className="inline-flex items-baseline justify-center gap-1">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={draft ?? value}
          onChange={(event) => type(event.target.value)}
          onBlur={() => setDraft(null)}
          className="display w-[2.1em] rounded-lg bg-transparent text-center text-2xl outline-none focus-visible:bg-ink/10"
        />
        {unit ? <span className="text-sm text-ink/70">{unit}</span> : null}
      </span>
      <button type="button" tabIndex={-1} aria-hidden="true" className="icon-button" disabled={value >= max} onClick={() => nudge(step)}>
        <Plus size={16} />
      </button>
    </span>
  );
};
