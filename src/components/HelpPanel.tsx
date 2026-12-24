import type { TranslationKey } from "../i18n";
import type { ShortcutSettings } from "../types";

type HelpPanelProps = {
  shortcuts: ShortcutSettings;
  t: (key: TranslationKey) => string;
  formatKey: (value: string) => string;
};

const USAGE_LINES = ["helpUsageLine1", "helpUsageLine2", "helpUsageLine3"] as const;

export const HelpPanel = ({ shortcuts, t, formatKey }: HelpPanelProps): JSX.Element => {
  const shortcutRows: Array<[TranslationKey, string]> = [
    ["shortcutStartPause", shortcuts.startPause],
    ["shortcutSwitchTask", shortcuts.switchTask],
    ["shortcutStopTask", shortcuts.stopTask]
  ];

  return (
    <>
      <p className="-mt-4 text-ink/75">{t("helpIntro")}</p>

      <h3 className="mb-3 mt-7 font-bold">{t("helpUsageTitle")}</h3>
      <ol className="space-y-3">
        {USAGE_LINES.map((key, index) => (
          <li key={key} className="grid grid-cols-[1.75rem_1fr] items-baseline">
            <span className="display text-xl text-accent" aria-hidden="true">
              {index + 1}
            </span>
            {/* The copy carries its own "1." for plain lists; the numeral replaces it here. */}
            <span>{t(key).replace(/^\d+\.\s*/, "")}</span>
          </li>
        ))}
      </ol>

      <h3 className="mb-2 mt-8 font-bold">{t("helpShortcutsTitle")}</h3>
      <dl>
        {shortcutRows.map(([key, value]) => (
          <div key={key} className="flex min-h-11 items-center justify-between gap-4 border-t border-ink/15">
            <dt>{t(key)}</dt>
            <dd>
              <kbd className="key-cap font-sans">{formatKey(value)}</kbd>
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
};
