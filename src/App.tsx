import { CircleHelp, Download, Github, Globe2, MoonStar, Settings2, SunMedium } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type SetStateAction } from "react";
import { Dialog } from "./components/Dialog";
import { HelpPanel } from "./components/HelpPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { StatsPanel } from "./components/StatsPanel";
import { TaskPanel } from "./components/TaskPanel";
import { TimerPanel } from "./components/TimerPanel";
import { createTranslator } from "./i18n";
import { useLocalStorageState } from "./hooks/useLocalStorage";
import { playSound } from "./lib/audio";
import {
  LANGUAGE_LIST,
  RTL_LANGUAGES,
  advance,
  createDemoAppState,
  defaultAppState,
  defaultShortcuts,
  defaultTimer,
  millisToNextSecond,
  modeSeconds,
  sanitizeSettings
} from "./lib/state";
import { ensureNotificationPermission, showSystemNotification } from "./lib/notifications";
import { clamp } from "./lib/time";
import { FIELD_COLORS } from "./lib/varieties";
import type { AppState, LanguageCode, Settings, TimerMode } from "./types";

type DeferredPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type PermissionResult = "ok" | "unsupported" | "denied";

const stateStorageKey = "focus-flow-state-v1";
const githubRepoUrl = "https://github.com/bingoYB/tomaflow";

const safeRandomId = (): string => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const formatDurationWithUnits = (seconds: number, hoursLabel: string, minutesLabel: string): string => {
  const totalMinutes = Math.floor(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${totalMinutes} ${minutesLabel}`;
  }

  if (minutes === 0) {
    return `${hours} ${hoursLabel}`;
  }

  return `${hours} ${hoursLabel} ${minutes} ${minutesLabel}`;
};

const getSkippedMode = (mode: TimerMode): TimerMode => {
  if (mode === "work") {
    return "shortBreak";
  }
  return "work";
};

const isDemoHash = (hash: string): boolean => {
  const normalized = hash.replace(/^#/, "").trim().toLowerCase();
  if (!normalized) {
    return false;
  }

  return normalized.split("&").includes("demo");
};

const keyFromEvent = (event: KeyboardEvent): string | null => {
  if (event.code === "Space" || event.key === " ") {
    return " ";
  }

  const key = event.key.toLowerCase();
  if (key.length === 1) {
    return key;
  }

  return null;
};

const isInputLikeTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tag = target.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") {
    return true;
  }

  if (target.isContentEditable || target.closest("[contenteditable='true']")) {
    return true;
  }

  return target.getAttribute("role") === "textbox";
};

const App = (): JSX.Element => {
  const [persistedState, setPersistedState] = useLocalStorageState<AppState>(stateStorageKey, defaultAppState());
  const [demoState, setDemoState] = useState<AppState>(() => createDemoAppState());
  const [isDemoMode, setIsDemoMode] = useState(() => (typeof window !== "undefined" ? isDemoHash(window.location.hash) : false));
  const state = isDemoMode ? demoState : persistedState;
  const setState = useCallback(
    (updater: SetStateAction<AppState>) => {
      if (isDemoMode) {
        setDemoState(updater);
        return;
      }

      setPersistedState(updater);
    },
    [isDemoMode, setPersistedState]
  );
  const [installPrompt, setInstallPrompt] = useState<DeferredPromptEvent | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  // A completion found in the saved state was announced when it happened; only later ones are news.
  const announcedCompletionsRef = useRef(new Set([persistedState.timer?.lastCompletion?.at]));
  const t = useMemo(() => createTranslator(state.settings.language), [state.settings.language]);
  const lastCompletionAt = state.timer.lastCompletion?.at;
  const shortcuts = state.settings.shortcuts ?? defaultShortcuts;
  const settingsForView: Settings = { ...state.settings, shortcuts };
  const logoSrc = `${import.meta.env.BASE_URL}icons/icon-192.png`;

  const currentTask = state.tasks.find((task) => task.id === state.timer.currentTaskId);
  const currentTaskName = currentTask?.name ?? t("noTask");
  const totalSeconds = modeSeconds(state.timer.mode, settingsForView);

  const formatShortcutKey = useCallback(
    (value: string): string => {
      if (value === " ") {
        return t("spaceKey");
      }
      return value.toUpperCase();
    },
    [t]
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const syncDemoMode = () => {
      const nextDemoMode = isDemoHash(window.location.hash);
      setIsDemoMode(nextDemoMode);
      if (nextDemoMode) {
        setDemoState(createDemoAppState());
      }
    };

    syncDemoMode();
    window.addEventListener("hashchange", syncDemoMode);
    return () => {
      window.removeEventListener("hashchange", syncDemoMode);
    };
  }, []);

  useEffect(() => {
    const now = Date.now();
    setState((prev) => {
      const nextSettings = sanitizeSettings(prev.settings as Settings);
      const timer = prev.timer ?? defaultTimer(nextSettings);
      const fullSeconds = modeSeconds(timer.mode, nextSettings);
      const pausedSeconds = timer.secondsLeft > 0 ? clamp(timer.secondsLeft, 1, fullSeconds) : fullSeconds;
      const nextState = {
        ...prev,
        settings: nextSettings,
        timer: {
          ...timer,
          secondsLeft: timer.isRunning ? timer.secondsLeft : pausedSeconds
        }
      };
      return advance(nextState, now);
    });
  }, [setState]);

  const { isRunning, advancedAt } = state.timer;

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    let timeoutId = 0;
    const catchUp = () => {
      const now = Date.now();
      setState((prev) => advance(prev, now));
    };
    const schedule = () => {
      timeoutId = window.setTimeout(() => {
        catchUp();
        schedule();
      }, millisToNextSecond(advancedAt, Date.now()));
    };

    schedule();
    document.addEventListener("visibilitychange", catchUp);
    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", catchUp);
    };
  }, [advancedAt, isRunning, setState]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", state.settings.theme === "dark");
    root.dataset.mode = state.timer.mode;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", FIELD_COLORS[state.settings.theme][state.timer.mode]);
  }, [state.settings.theme, state.timer.mode]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = state.settings.language;
    root.dir = RTL_LANGUAGES.has(state.settings.language) ? "rtl" : "ltr";
  }, [state.settings.language]);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as DeferredPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);

  useEffect(() => {
    if (!state.timer.lastCompletion || !lastCompletionAt) {
      return;
    }

    if (announcedCompletionsRef.current.has(lastCompletionAt)) {
      return;
    }
    announcedCompletionsRef.current.add(lastCompletionAt);

    void playSound(state.settings.notificationSound, state.settings.notificationVolume);

    if (!state.settings.enableSystemNotification) {
      return;
    }

    const title = state.timer.lastCompletion.mode === "work" ? t("notifWorkDoneTitle") : t("notifBreakDoneTitle");
    const body = state.timer.lastCompletion.mode === "work" ? t("notifWorkDoneBody") : t("notifBreakDoneBody");

    showSystemNotification(title, body);
  }, [lastCompletionAt, state.settings.enableSystemNotification, state.settings.notificationSound, state.settings.notificationVolume, state.timer.lastCompletion, t]);

  const formatDuration = useCallback(
    (seconds: number): string => formatDurationWithUnits(seconds, t("hoursUnit"), t("minutesUnit")),
    [t]
  );

  const switchMode = useCallback(
    (mode: TimerMode) => {
      setState((prev) => ({
        ...prev,
        timer: {
          ...prev.timer,
          mode,
          isRunning: false,
          secondsLeft: modeSeconds(mode, prev.settings)
        }
      }));
    },
    [setState]
  );

  const toggleRunning = useCallback(() => {
    const now = Date.now();
    setState((prev) => {
      if (!prev.timer.isRunning) {
        return { ...prev, timer: { ...prev.timer, isRunning: true, advancedAt: now } };
      }

      const current = advance(prev, now);
      return { ...current, timer: { ...current.timer, isRunning: false } };
    });
  }, [setState]);

  const resetCurrentMode = useCallback(() => {
    setState((prev) => ({
      ...prev,
      timer: {
        ...prev.timer,
        isRunning: false,
        secondsLeft: modeSeconds(prev.timer.mode, prev.settings)
      }
    }));
  }, [setState]);

  const skipCurrentMode = useCallback(() => {
    setState((prev) => {
      const nextMode = getSkippedMode(prev.timer.mode);
      return {
        ...prev,
        timer: {
          ...prev.timer,
          mode: nextMode,
          isRunning: false,
          secondsLeft: modeSeconds(nextMode, prev.settings)
        }
      };
    });
  }, [setState]);

  const addTask = useCallback(
    (name: string, estimatedMinutes: number) => {
      setState((prev) => ({
        ...prev,
        tasks: [
          {
            id: safeRandomId(),
            name,
            estimatedMinutes: Math.max(1, Math.round(estimatedMinutes)),
            createdAt: new Date().toISOString(),
            completed: false,
            actualWorkSeconds: 0,
            completedPomodoros: 0
          },
          ...prev.tasks
        ]
      }));
    },
    [setState]
  );

  const selectTaskFocus = useCallback(
    (taskId: string) => {
      setState((prev) => {
        if (prev.timer.isRunning) {
          return prev;
        }

        return {
          ...prev,
          timer: {
            ...prev.timer,
            currentTaskId: prev.timer.currentTaskId === taskId ? null : taskId
          }
        };
      });
    },
    [setState]
  );

  const reorderTask = useCallback(
    (sourceTaskId: string, targetTaskId: string) => {
      setState((prev) => {
        const sourceIndex = prev.tasks.findIndex((task) => task.id === sourceTaskId);
        const targetIndex = prev.tasks.findIndex((task) => task.id === targetTaskId);

        if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
          return prev;
        }

        const nextTasks = [...prev.tasks];
        const [movedTask] = nextTasks.splice(sourceIndex, 1);
        nextTasks.splice(targetIndex, 0, movedTask);
        return {
          ...prev,
          tasks: nextTasks
        };
      });
    },
    [setState]
  );

  const startTaskFocus = useCallback(
    (taskId: string) => {
      const now = Date.now();
      setState((prev) => ({
        ...prev,
        timer: {
          ...prev.timer,
          currentTaskId: taskId,
          mode: "work",
          isRunning: true,
          advancedAt: now,
          secondsLeft: modeSeconds("work", prev.settings)
        }
      }));
    },
    [setState]
  );

  const cycleFocusTask = useCallback(() => {
    setState((prev) => {
      if (prev.timer.isRunning || prev.tasks.length === 0) {
        return prev;
      }

      const currentIndex = prev.tasks.findIndex((task) => task.id === prev.timer.currentTaskId);
      const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % prev.tasks.length;

      return {
        ...prev,
        timer: {
          ...prev.timer,
          currentTaskId: prev.tasks[nextIndex].id
        }
      };
    });
  }, [setState]);

  const stopFocusedTask = useCallback(() => {
    const now = Date.now();
    setState((prev) => {
      const current = advance(prev, now);
      return { ...current, timer: { ...current.timer, isRunning: false, currentTaskId: null } };
    });
  }, [setState]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isSettingsOpen || isHelpOpen || isInputLikeTarget(event.target) || event.repeat) {
        return;
      }

      const pressed = keyFromEvent(event);
      if (!pressed) {
        return;
      }

      if (pressed === shortcuts.startPause) {
        event.preventDefault();
        toggleRunning();
        return;
      }

      if (pressed === shortcuts.switchTask) {
        event.preventDefault();
        cycleFocusTask();
        return;
      }

      if (pressed === shortcuts.stopTask) {
        event.preventDefault();
        stopFocusedTask();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [
    cycleFocusTask,
    isHelpOpen,
    isSettingsOpen,
    shortcuts.startPause,
    shortcuts.stopTask,
    shortcuts.switchTask,
    stopFocusedTask,
    toggleRunning
  ]);

  const toggleTaskDone = useCallback(
    (taskId: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((task) =>
          task.id === taskId
            ? {
                ...task,
                completed: !task.completed
              }
            : task
        )
      }));
    },
    [setState]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((task) => task.id !== taskId),
        timer: {
          ...prev.timer,
          currentTaskId: prev.timer.currentTaskId === taskId ? null : prev.timer.currentTaskId
        }
      }));
    },
    [setState]
  );

  const updateSettings = useCallback(
    (updater: (prev: Settings) => Settings) => {
      setState((prev) => {
        const nextSettings = sanitizeSettings(updater(prev.settings));
        const fullSeconds = modeSeconds(prev.timer.mode, nextSettings);
        const isDurationChanged = fullSeconds !== modeSeconds(prev.timer.mode, prev.settings);
        const syncedTimer =
          prev.timer.isRunning || !isDurationChanged ? prev.timer : { ...prev.timer, secondsLeft: fullSeconds };

        return {
          ...prev,
          settings: nextSettings,
          timer: syncedTimer
        };
      });
    },
    [setState]
  );

  const previewSound = useCallback(() => {
    void playSound(state.settings.notificationSound, state.settings.notificationVolume);
  }, [state.settings.notificationSound, state.settings.notificationVolume]);

  const changeLanguage = useCallback(
    (language: LanguageCode) => {
      updateSettings((prev) => ({
        ...prev,
        language
      }));
    },
    [updateSettings]
  );

  const toggleTheme = useCallback(() => {
    updateSettings((prev) => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : "dark"
    }));
  }, [updateSettings]);

  const toggleSystemNotification = useCallback(
    async (enabled: boolean): Promise<PermissionResult> => {
      if (!enabled) {
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            enableSystemNotification: false
          }
        }));
        return "ok";
      }

      const permission = await ensureNotificationPermission();
      if (permission === "unsupported") {
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            enableSystemNotification: false
          }
        }));
        return "unsupported";
      }

      if (permission !== "granted") {
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            enableSystemNotification: false
          }
        }));
        return "denied";
      }

      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          enableSystemNotification: true
        }
      }));
      return "ok";
    },
    [setState]
  );

  const installApp = useCallback(async () => {
    if (!installPrompt) {
      return;
    }

    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }, [installPrompt]);

  const clearData = useCallback(() => {
    localStorage.removeItem(stateStorageKey);
    window.location.reload();
  }, []);

  return (
    <>
      <div className="stage">
        <header className="shell flex h-[72px] items-center justify-between gap-3 max-[360px]:gap-1">
          <div className="flex min-w-0 items-center gap-2.5 max-[360px]:gap-1.5">
            <img src={logoSrc} alt="" width={36} height={36} className="h-9 w-9 shrink-0" />
            <h1 aria-label={t("appTitle")} className="display truncate text-2xl max-[430px]:sr-only">
              TomaFlow
            </h1>
            {isDemoMode ? <span className="shrink-0 rounded-full bg-ink/10 px-2.5 py-1 text-xs font-bold max-[360px]:px-2">{t("demoTag")}</span> : null}
          </div>

          <nav className="-me-2 flex items-center sm:gap-1">
            <div className="icon-button relative gap-2 px-2.5 text-sm font-bold focus-within:outline focus-within:outline-2 focus-within:outline-ink">
              <Globe2 size={19} aria-hidden="true" />
              <span className="hidden sm:inline" aria-hidden="true">
                {LANGUAGE_LIST.find((item) => item.code === state.settings.language)?.label}
              </span>
              <select
                value={state.settings.language}
                onChange={(event) => changeLanguage(event.target.value as LanguageCode)}
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-base opacity-0"
                aria-label={t("language")}
              >
                {LANGUAGE_LIST.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <button type="button" onClick={toggleTheme} aria-label={t("theme")} title={state.settings.theme === "dark" ? t("light") : t("dark")} className="icon-button">
              {state.settings.theme === "dark" ? <SunMedium size={20} /> : <MoonStar size={20} />}
            </button>
            <button type="button" onClick={() => setIsHelpOpen(true)} aria-label={t("helpEntry")} title={t("helpEntry")} className="icon-button">
              <CircleHelp size={20} />
            </button>
            <a href={githubRepoUrl} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub" className="icon-button">
              <Github size={20} />
            </a>
            <button type="button" onClick={() => setIsSettingsOpen(true)} aria-label={t("settingsTitle")} title={t("settingsTitle")} className="icon-button">
              <Settings2 size={20} />
            </button>
            {installPrompt ? (
              <button
                type="button"
                onClick={() => {
                  void installApp();
                }}
                aria-label={t("installationHint")}
                title={t("installationHint")}
                className="icon-button ms-1 bg-ink text-field hover:bg-ink/85"
              >
                <Download size={18} />
              </button>
            ) : null}
          </nav>
        </header>

        <TimerPanel
          mode={state.timer.mode}
          theme={state.settings.theme}
          secondsLeft={state.timer.secondsLeft}
          totalSeconds={totalSeconds}
          isRunning={state.timer.isRunning}
          currentTaskName={currentTaskName}
          canSwitchTask={!state.timer.isRunning && state.tasks.length > 0}
          completedWorkSessions={state.timer.completedWorkSessions}
          longBreakInterval={state.settings.longBreakInterval}
          startKeyLabel={formatShortcutKey(shortcuts.startPause)}
          t={t}
          onToggleRunning={toggleRunning}
          onReset={resetCurrentMode}
          onSkip={skipCurrentMode}
          onSwitchMode={switchMode}
          onSwitchTask={cycleFocusTask}
        />
      </div>

      <main className="bg-field">
        <div className="rounded-t-[40px] bg-sheet sm:rounded-t-[56px]">
          <TaskPanel
            tasks={state.tasks}
            currentTaskId={state.timer.currentTaskId}
            isTimerRunning={state.timer.isRunning}
            workMinutes={state.settings.workMinutes}
            t={t}
            formatDuration={formatDuration}
            onAddTask={addTask}
            onStartTask={startTaskFocus}
            onSelectTaskFocus={selectTaskFocus}
            onReorderTask={reorderTask}
            onToggleDone={toggleTaskDone}
            onDeleteTask={deleteTask}
          />
          <StatsPanel statsByDate={state.statsByDate} tasks={state.tasks} language={state.settings.language} t={t} formatDuration={formatDuration} />
        </div>
      </main>

      <Dialog open={isHelpOpen} title={t("helpTitle")} closeLabel={t("close")} variant="center" onClose={() => setIsHelpOpen(false)}>
        <HelpPanel shortcuts={shortcuts} t={t} formatKey={formatShortcutKey} />
      </Dialog>

      <Dialog open={isSettingsOpen} title={t("settingsTitle")} closeLabel={t("close")} variant="side" onClose={() => setIsSettingsOpen(false)}>
        <SettingsPanel
          settings={settingsForView}
          t={t}
          onUpdateSettings={updateSettings}
          onPreviewSound={previewSound}
          onToggleSystemNotification={toggleSystemNotification}
          onClearData={clearData}
        />
      </Dialog>
    </>
  );
};

export default App;
