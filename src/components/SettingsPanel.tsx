import { BellRing, ChevronDown, MoonStar, SunMedium } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { TranslationKey } from "../i18n";
import { LANGUAGE_LIST, SOUND_OPTIONS } from "../lib/state";
import type { LanguageCode, Settings, ShortcutSettings, SoundPreset } from "../types";
import { NumberField } from "./NumberField";

type PermissionResult = "ok" | "unsupported" | "denied";

type ShortcutField = keyof ShortcutSettings;

type SettingsPanelProps = {
  settings: Settings;
  t: (key: TranslationKey) => string;
  onUpdateSettings: (updater: (prev: Settings) => Settings) => void;
  onPreviewSound: () => void;
  onToggleSystemNotification: (enabled: boolean) => Promise<PermissionResult>;
  onClearData: () => void;
};

type DurationField = keyof Pick<Settings, "workMinutes" | "shortBreakMinutes" | "longBreakMinutes" | "longBreakInterval">;

const DURATION_FIELDS: Array<{ field: DurationField; min: number; max: number }> = [
  { field: "workMinutes", min: 1, max: 180 },
  { field: "shortBreakMinutes", min: 1, max: 60 },
  { field: "longBreakMinutes", min: 1, max: 120 },
  { field: "longBreakInterval", min: 2, max: 8 }
];

type SelectProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
};

const Select = ({ id, value, onChange, children }: SelectProps): JSX.Element => (
  <span className="relative inline-flex max-w-[60%] shrink-0 items-center">
    <select
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-11 w-full cursor-pointer appearance-none rounded-full border-0 bg-ink/10 pe-10 ps-5 text-base font-bold transition-colors hover:bg-ink/15 [&>option]:bg-sheet [&>option]:text-ink"
    >
      {children}
    </select>
    <ChevronDown size={16} className="pointer-events-none absolute end-4" aria-hidden="true" />
  </span>
);

const Row = ({ label, htmlFor, children }: { label: ReactNode; htmlFor?: string; children: ReactNode }): JSX.Element => (
  <div className="flex min-h-[56px] items-center justify-between gap-4">
    <label htmlFor={htmlFor} className="min-w-0">
      {label}
    </label>
    {children}
  </div>
);

const toShortcutKey = (event: KeyboardEvent): string | null => {
  if (event.code === "Space" || event.key === " ") {
    return " ";
  }

  const key = event.key.toLowerCase();
  if (key.length === 1) {
    return key;
  }

  return null;
};

const shortcutDisplay = (value: string, t: (key: TranslationKey) => string): string => {
  if (value === " ") {
    return t("spaceKey");
  }
  return value.toUpperCase();
};

export const SettingsPanel = ({ settings, t, onUpdateSettings, onPreviewSound, onToggleSystemNotification, onClearData }: SettingsPanelProps): JSX.Element => {
  const [notificationFeedback, setNotificationFeedback] = useState<string>("");
  const [editingShortcut, setEditingShortcut] = useState<ShortcutField | null>(null);

  const handleToggleNotification = async (enabled: boolean) => {
    const result = await onToggleSystemNotification(enabled);
    if (result === "unsupported") {
      setNotificationFeedback(t("notificationUnsupported"));
      return;
    }

    if (result === "denied") {
      setNotificationFeedback(t("notificationDenied"));
      return;
    }

    setNotificationFeedback("");
  };

  useEffect(() => {
    if (!editingShortcut) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setEditingShortcut(null);
        return;
      }

      const nextKey = toShortcutKey(event);
      if (!nextKey) {
        return;
      }

      event.preventDefault();
      onUpdateSettings((prev) => ({
        ...prev,
        shortcuts: {
          ...prev.shortcuts,
          [editingShortcut]: nextKey
        }
      }));
      setEditingShortcut(null);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [editingShortcut, onUpdateSettings]);

  const patchNumber = (field: DurationField, value: number) => {
    onUpdateSettings((prev) => ({
      ...prev,
      [field]: value
    }));
  };

  const volumePercent = Math.round(settings.notificationVolume * 100);

  const shortcutItems: Array<{ field: ShortcutField; labelKey: TranslationKey }> = [
    { field: "startPause", labelKey: "shortcutStartPause" },
    { field: "switchTask", labelKey: "shortcutSwitchTask" },
    { field: "stopTask", labelKey: "shortcutStopTask" }
  ];

  return (
    <div className="space-y-6">
      <section>
        {DURATION_FIELDS.map(({ field, min, max }) => (
          <Row key={field} htmlFor={`setting-${field}`} label={t(field)}>
            <span className="-me-2 shrink-0">
              <NumberField id={`setting-${field}`} min={min} max={max} value={settings[field]} onChange={(value) => patchNumber(field, value)} />
            </span>
          </Row>
        ))}
      </section>

      <section className="border-t border-ink/15 pt-5">
        <Row htmlFor="setting-sound" label={t("sound")}>
          <Select id="setting-sound" value={settings.notificationSound} onChange={(value) => onUpdateSettings((prev) => ({ ...prev, notificationSound: value as SoundPreset }))}>
            {SOUND_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {t(item.labelKey)}
              </option>
            ))}
          </Select>
        </Row>

        <Row
          htmlFor="setting-volume"
          label={
            <>
              {t("volume")} <span className="ms-1 font-bold tabular-nums">{volumePercent}%</span>
            </>
          }
        >
          <button type="button" onClick={onPreviewSound} className="pill h-11 shrink-0 bg-ink/10 px-4 hover:bg-ink/15">
            <BellRing size={16} />
            {t("preview")}
          </button>
        </Row>
        <input
          id="setting-volume"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={settings.notificationVolume}
          onChange={(event) =>
            onUpdateSettings((prev) => ({
              ...prev,
              notificationVolume: Number(event.target.value)
            }))
          }
          className="slider"
          style={{ "--fill": `${volumePercent}%` } as React.CSSProperties}
        />

        <Row htmlFor="setting-notification" label={t("systemNotification")}>
          <input
            id="setting-notification"
            type="checkbox"
            role="switch"
            checked={settings.enableSystemNotification}
            onChange={(event) => {
              void handleToggleNotification(event.target.checked);
            }}
            className="switch"
          />
        </Row>
        {notificationFeedback ? (
          <p role="status" className="rounded-2xl bg-ink/5 px-4 py-3 text-sm">
            {notificationFeedback}
          </p>
        ) : null}
      </section>

      <section className="border-t border-ink/15 pt-5">
        <Row htmlFor="setting-language" label={t("language")}>
          <Select id="setting-language" value={settings.language} onChange={(value) => onUpdateSettings((prev) => ({ ...prev, language: value as LanguageCode }))}>
            {LANGUAGE_LIST.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </Select>
        </Row>

        <fieldset className="flex min-h-[56px] items-center justify-between gap-4">
          <legend className="float-start contents">{t("theme")}</legend>
          <div className="flex rounded-full bg-ink/10 p-1">
            {(["light", "dark"] as const).map((value) => (
              <label
                key={value}
                className={`pill h-9 cursor-pointer px-4 text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${
                  settings.theme === value ? "bg-ink text-sheet" : "hover:bg-ink/10"
                }`}
              >
                <input
                  type="radio"
                  name="theme"
                  className="sr-only"
                  checked={settings.theme === value}
                  onChange={() =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      theme: value
                    }))
                  }
                />
                {value === "light" ? <SunMedium size={16} /> : <MoonStar size={16} />}
                {t(value)}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="border-t border-ink/15 pt-6">
        <h3 className="font-bold">{t("shortcutSettingsTitle")}</h3>
        <p className="mt-1 text-sm text-ink/75" role="status">
          {editingShortcut ? t("shortcutPressAnyKey") : t("shortcutEditHint")}
        </p>
        <div className="-mx-4 mt-3">
          {shortcutItems.map((item) => {
            const active = editingShortcut === item.field;
            return (
              <button
                key={item.field}
                type="button"
                onClick={() => setEditingShortcut(item.field)}
                className={`flex min-h-12 w-full items-center justify-between gap-4 rounded-2xl px-4 py-2 text-start transition-colors ${active ? "bg-accent-solid text-white" : "hover:bg-ink/5"}`}
              >
                <span>{t(item.labelKey)}</span>
                <kbd className={`key-cap font-sans ${active ? "border-white/60" : ""}`}>{active ? "…" : shortcutDisplay(settings.shortcuts[item.field], t)}</kbd>
              </button>
            );
          })}
        </div>
      </section>

      <section className="border-t border-ink/15 pt-6">
        <button
          type="button"
          onClick={() => {
            if (confirm(t("clearDataConfirm"))) {
              onClearData();
            }
          }}
          className="pill h-12 w-full border-2 border-accent px-6 text-accent hover:border-accent-solid hover:bg-accent-solid hover:text-white"
        >
          {t("clearData")}
        </button>
      </section>
    </div>
  );
};
