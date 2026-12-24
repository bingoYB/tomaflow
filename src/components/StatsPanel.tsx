import { useMemo } from "react";
import type { TranslationKey } from "../i18n";
import { formatDateLabel } from "../lib/time";
import type { DayStat, Task } from "../types";
import { HarvestChart } from "./charts/HarvestChart";
import { SliceChart, type SliceItem } from "./charts/SliceChart";
import { TrendChart } from "./charts/TrendChart";
import { TomatoGlyph } from "./TomatoGlyph";

type StatsPanelProps = {
  statsByDate: Record<string, DayStat>;
  tasks: Task[];
  language: string;
  t: (key: TranslationKey) => string;
  formatDuration: (seconds: number) => string;
};

// Checked for colour-vision separation in both themes; a sixth task folds into "other".
const SLICE_COLORS = ["var(--slice-1)", "var(--slice-2)", "var(--slice-3)", "var(--slice-4)", "var(--slice-5)"];
const MAX_TABLE_ROWS = 120;

/** Sets the digits of "21 h 40 m" large and leaves the units at reading size. */
const Figure = ({ value }: { value: string }): JSX.Element => (
  <span className="display text-4xl sm:whitespace-nowrap sm:text-5xl xl:text-6xl">
    {value.split(/(\d+)/).map((part, index) =>
      index % 2 === 1 ? (
        part
      ) : (
        <span key={index} className="font-sans text-[0.42em] font-bold">
          {part}
        </span>
      )
    )}
  </span>
);

export const StatsPanel = ({ statsByDate, tasks, language, t, formatDuration }: StatsPanelProps): JSX.Element => {
  const { totalWorkSeconds, totalBreakSeconds, totalPomodoros, focusRate, dayStats, tableRows, shares } = useMemo(() => {
    const days = Object.values(statsByDate).sort((a, b) => a.date.localeCompare(b.date));
    const taskNameMap = new Map(tasks.map((task) => [task.id, task.name]));

    const totalWork = days.reduce((sum, item) => sum + item.workSeconds, 0);
    const totalBreak = days.reduce((sum, item) => sum + item.breakSeconds, 0);

    const rows = days.flatMap((item) =>
      Object.entries(item.taskSeconds)
        .filter(([, seconds]) => seconds > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([taskId, seconds], index) => ({
          date: item.date,
          isFirstOfDay: index === 0,
          taskName: taskNameMap.get(taskId) ?? `#${taskId.slice(0, 6)}`,
          seconds
        }))
    );

    const secondsByTask = new Map<string, number>();
    rows.forEach((row) => {
      secondsByTask.set(row.taskName, (secondsByTask.get(row.taskName) ?? 0) + row.seconds);
    });

    const newestFirst = [...rows].sort((a, b) => b.date.localeCompare(a.date));

    return {
      totalWorkSeconds: totalWork,
      totalBreakSeconds: totalBreak,
      totalPomodoros: days.reduce((sum, item) => sum + item.pomodoros, 0),
      focusRate: totalWork + totalBreak > 0 ? totalWork / (totalWork + totalBreak) : 0,
      dayStats: days,
      tableRows: newestFirst.slice(0, MAX_TABLE_ROWS),
      shares: Array.from(secondsByTask.entries()).sort((a, b) => b[1] - a[1])
    };
  }, [statsByDate, tasks]);

  const sliceItems = useMemo<SliceItem[]>(() => {
    const named = shares.slice(0, SLICE_COLORS.length).map(([name, seconds], index) => ({
      key: name,
      name,
      value: seconds,
      valueLabel: formatDuration(seconds),
      color: SLICE_COLORS[index]
    }));
    const rest = shares.slice(SLICE_COLORS.length).reduce((sum, [, seconds]) => sum + seconds, 0);
    return rest > 0 ? [...named, { key: "__other__", name: t("otherTasks"), value: rest, valueLabel: formatDuration(rest), color: "var(--slice-rest)" }] : named;
  }, [formatDuration, shares, t]);

  const metrics = [
    { title: t("completedPomodoros"), value: `${totalPomodoros}` },
    { title: t("totalWork"), value: formatDuration(totalWorkSeconds) },
    { title: t("totalBreak"), value: formatDuration(totalBreakSeconds) },
    { title: t("focusRate"), value: `${Math.round(focusRate * 100)}%` }
  ];

  const hasData = dayStats.length > 0;

  return (
    <>
      <section className="overflow-hidden rounded-t-[40px] bg-field pt-14 sm:rounded-t-[56px] lg:pt-20">
        <div className="shell">
          <h2 className="display text-4xl sm:text-5xl">{t("statsTitle")}</h2>
          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 lg:flex lg:justify-between lg:gap-x-10">
            {metrics.map((metric) => (
              <div key={metric.title} className="flex min-w-0 flex-col-reverse justify-end gap-1.5">
                <dt className="text-sm text-ink/75">{metric.title}</dt>
                <dd>
                  <Figure value={metric.value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {hasData ? (
          <div className="pb-6 pt-16">
            <h3 className="shell mb-5 text-base font-bold">{t("pomodoroBar")}</h3>
            <HarvestChart
              label={t("pomodoroBar")}
              days={dayStats.map((item) => ({
                key: item.date,
                dateLabel: formatDateLabel(item.date, language),
                pomodoros: item.pomodoros,
                workLabel: formatDuration(item.workSeconds)
              }))}
            />
          </div>
        ) : (
          <div className="shell flex items-center gap-4 pb-16 pt-14 text-lg font-bold">
            <TomatoGlyph className="h-9 w-9 shrink-0" />
            {t("noData")}
          </div>
        )}
      </section>

      {hasData ? (
        <section className="shell grid gap-x-16 gap-y-16 py-16 lg:grid-cols-[1.35fr_1fr] lg:py-20">
          <article className="min-w-0">
            <h3 className="mb-6 text-base font-bold">{t("dailyWorkLine")}</h3>
            <TrendChart
              label={t("dailyWorkLine")}
              unit={t("hoursUnit")}
              points={dayStats.map((item) => ({
                key: item.date,
                dateLabel: formatDateLabel(item.date, language),
                hours: item.workSeconds / 3600,
                valueLabel: formatDuration(item.workSeconds)
              }))}
            />
          </article>

          {sliceItems.length > 0 ? (
            <article className="min-w-0">
              <h3 className="mb-6 text-base font-bold">{t("taskSharePie")}</h3>
              <SliceChart label={t("taskSharePie")} items={sliceItems} />
            </article>
          ) : null}

          {tableRows.length > 0 ? (
            <article className="min-w-0 lg:col-span-2">
              <h3 className="mb-4 text-base font-bold">{t("dailyTaskTable")}</h3>
              <div className="relative max-h-[420px] overflow-auto" tabIndex={0} role="region" aria-label={t("dailyTaskTable")}>
                <table className="w-full border-collapse text-start">
                  <thead className="sticky top-0 bg-sheet text-sm text-ink/75">
                    <tr>
                      <th className="py-3 pe-6 text-start font-medium">{t("date")}</th>
                      <th className="py-3 pe-6 text-start font-medium">{t("task")}</th>
                      <th className="py-3 text-end font-medium">{t("duration")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((row, index) => (
                      <tr key={index} className={row.isFirstOfDay ? "border-t border-ink/15" : ""}>
                        <td className="whitespace-nowrap py-2.5 pe-6 font-bold">
                          {row.isFirstOfDay ? <time dateTime={row.date}>{formatDateLabel(row.date, language)}</time> : <span className="sr-only">{row.date}</span>}
                        </td>
                        <td className="w-full break-words py-2.5 pe-6">{row.taskName}</td>
                        <td className="whitespace-nowrap py-2.5 text-end font-bold tabular-nums">{formatDuration(row.seconds)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ) : null}
        </section>
      ) : null}
    </>
  );
};
