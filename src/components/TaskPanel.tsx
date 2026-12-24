import { Check, GripVertical, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { TranslationKey } from "../i18n";
import { ripenessColor } from "../lib/varieties";
import type { Task } from "../types";
import { NumberField } from "./NumberField";
import { TomatoGlyph } from "./TomatoGlyph";

type TaskPanelProps = {
  tasks: Task[];
  currentTaskId: string | null;
  isTimerRunning: boolean;
  workMinutes: number;
  t: (key: TranslationKey) => string;
  formatDuration: (seconds: number) => string;
  onAddTask: (name: string, estimatedMinutes: number) => void;
  onStartTask: (taskId: string) => void;
  onSelectTaskFocus: (taskId: string) => void;
  onReorderTask: (sourceTaskId: string, targetTaskId: string) => void;
  onToggleDone: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
};

const MAX_PIPS = 8;

/** One small tomato per pomodoro the estimate allows for; anything beyond it is counted, not drawn. */
const EstimatePips = ({ done, planned }: { done: number; planned: number }): JSX.Element => {
  const visible = Math.min(planned, MAX_PIPS);
  const extra = planned > MAX_PIPS ? `${done}/${planned}` : done > planned ? `+${done - planned}` : null;

  return (
    <span className="flex items-center gap-0.5" aria-hidden="true">
      {Array.from({ length: visible }, (_, index) => (
        <TomatoGlyph key={index} color={index < (done / planned) * visible ? ripenessColor("work", 1) : undefined} className="h-[18px] w-[18px]" />
      ))}
      {extra ? <span className="display ms-1 text-base">{extra}</span> : null}
    </span>
  );
};

export const TaskPanel = ({
  tasks,
  currentTaskId,
  isTimerRunning,
  workMinutes,
  t,
  formatDuration,
  onAddTask,
  onStartTask,
  onSelectTaskFocus,
  onReorderTask,
  onToggleDone,
  onDeleteTask
}: TaskPanelProps): JSX.Element => {
  const [name, setName] = useState("");
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>(25);
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dropTaskId, setDropTaskId] = useState<string | null>(null);

  const submitTask = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = name.trim();
    if (!normalized) {
      return;
    }

    onAddTask(normalized, estimatedMinutes);
    setName("");
    setEstimatedMinutes(25);
  };

  const handleDrop = (targetTaskId: string) => {
    if (!draggingTaskId || draggingTaskId === targetTaskId) {
      return;
    }

    onReorderTask(draggingTaskId, targetTaskId);
  };

  const handleSelectTask = (taskId: string) => {
    if (isTimerRunning) {
      return;
    }
    onSelectTaskFocus(taskId);
  };

  return (
    <section className="shell grid gap-x-16 gap-y-10 py-12 lg:grid-cols-[minmax(280px,360px)_1fr] lg:py-16">
      <div className="lg:sticky lg:top-10 lg:self-start">
        <h2 className="display text-4xl sm:text-5xl">{t("tasksTitle")}</h2>

        <form className="mt-8" onSubmit={submitTask}>
          <label className="block text-sm text-ink/75" htmlFor="task-name">
            {t("taskName")}
          </label>
          <input
            id="task-name"
            required
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="field-line text-xl font-bold"
          />

          <div className="mt-5 flex items-center justify-between gap-3">
            <label className="text-sm text-ink/75" htmlFor="task-estimated-minutes">
              {t("estimatedMinutes")}
            </label>
            <span className="-me-2">
              <NumberField id="task-estimated-minutes" min={1} max={600} step={5} value={estimatedMinutes} onChange={setEstimatedMinutes} />
            </span>
          </div>

          <button type="submit" className="pill mt-5 h-12 w-full bg-accent-solid px-6 text-base text-white hover:brightness-110">
            <Plus size={18} strokeWidth={2.6} />
            {t("addTask")}
          </button>
        </form>
      </div>

      <div className="min-w-0">
        {tasks.length === 0 ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center gap-5 rounded-[32px] bg-ink/5 px-6 py-12 text-center">
            <span className="flex items-end gap-2" aria-hidden="true">
              <TomatoGlyph className="h-12 w-12" />
              <TomatoGlyph color={ripenessColor("work", 0)} className="h-16 w-16" />
              <TomatoGlyph className="h-12 w-12" />
            </span>
            <p className="max-w-[24em] text-lg font-bold">{t("emptyTask")}</p>
          </div>
        ) : (
          <>
            <p className="mb-3 text-sm text-ink/75 lg:mt-5">{t("taskCardHint")}</p>
            <ul className="-mx-4">
              {tasks.map((task) => {
                const active = currentTaskId === task.id;
                const planned = Math.max(1, Math.ceil(task.estimatedMinutes / workMinutes));
                return (
                  <li
                    key={task.id}
                    draggable
                    data-drop={dropTaskId === task.id && draggingTaskId !== task.id}
                    onClick={() => handleSelectTask(task.id)}
                    onDragStart={() => setDraggingTaskId(task.id)}
                    onDragEnd={() => {
                      setDraggingTaskId(null);
                      setDropTaskId(null);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDropTaskId(task.id);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      handleDrop(task.id);
                      setDraggingTaskId(null);
                      setDropTaskId(null);
                    }}
                    className={`task-row grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 rounded-3xl px-4 py-5 md:grid-cols-[auto_minmax(0,1fr)_auto_auto] ${
                      active ? "bg-field" : "hover:bg-ink/5"
                    } ${draggingTaskId === task.id ? "opacity-40" : ""} ${isTimerRunning ? "cursor-default" : "cursor-pointer"}`}
                  >
                    <button
                      type="button"
                      aria-pressed={task.completed}
                      aria-label={`${task.completed ? t("reopenTask") : t("markDone")}: ${task.name}`}
                      title={task.completed ? t("reopenTask") : t("markDone")}
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleDone(task.id);
                      }}
                      className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors before:absolute before:-inset-2 ${
                        task.completed ? "border-leaf bg-leaf text-sheet" : "border-ink/40 text-transparent hover:border-leaf hover:text-leaf"
                      }`}
                    >
                      <Check size={16} strokeWidth={3.4} />
                    </button>

                    <div className={`min-w-0 ${task.completed ? "opacity-60" : ""}`}>
                      {/* The click bubbles to the row, which owns selection for mouse and keyboard alike. */}
                      <button
                        type="button"
                        aria-pressed={active}
                        aria-disabled={isTimerRunning}
                        title={isTimerRunning ? undefined : t("focusNow")}
                        className={`block max-w-full cursor-[inherit] break-words text-start text-lg font-bold leading-snug sm:text-xl ${
                          task.completed ? "line-through decoration-2" : ""
                        }`}
                      >
                        {task.name}
                      </button>
                      <p className="mt-0.5 text-sm text-ink/75">
                        {t("actual")} {formatDuration(task.actualWorkSeconds)}
                        <span className="mx-2 opacity-50">/</span>
                        {t("estimated")} {task.estimatedMinutes} {t("minutesUnit")}
                      </p>
                    </div>

                    <div className="order-last col-span-2 col-start-2 md:order-none md:col-span-1 md:col-start-auto">
                      <EstimatePips done={task.completedPomodoros} planned={planned} />
                    </div>

                    <div className="flex items-center">
                      <span className="task-tools flex items-center">
                        <span className="hidden h-10 w-7 cursor-grab items-center justify-center text-ink/60 sm:flex" title={t("dragToSort")}>
                          <GripVertical size={18} />
                        </span>
                        <button
                          type="button"
                          aria-label={`${t("deleteTask")}: ${task.name}`}
                          title={t("deleteTask")}
                          onClick={(event) => {
                            event.stopPropagation();
                            onDeleteTask(task.id);
                          }}
                          className="icon-button text-ink/70 hover:text-ink"
                        >
                          <Trash2 size={17} />
                        </button>
                      </span>
                      <button
                        type="button"
                        aria-label={`${t("startTask")}: ${task.name}`}
                        title={t("startTask")}
                        onClick={(event) => {
                          event.stopPropagation();
                          onStartTask(task.id);
                        }}
                        className={`icon-button ms-1 h-11 w-11 ${active ? "bg-ink text-field hover:bg-ink/85" : "bg-ink/10 hover:bg-ink/20"}`}
                      >
                        <Play size={16} fill="currentColor" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
};
