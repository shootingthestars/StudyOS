import React from 'react';
import { Play, Pause, Square, Clock } from 'lucide-react';
import { formatClock, formatHumanDuration } from '../lib/format.js';

export function TaskTimerButton({
  scope,
  targetId,
  investedSeconds = 0,
  activeTimer,
  timerElapsedSeconds = 0,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onStopTimer,
  compact = false,
}) {
  const isThisTarget =
    activeTimer?.scope === scope && activeTimer?.targetId === targetId;
  const isPaused = isThisTarget && Boolean(activeTimer?.isPaused);
  const isRunning = isThisTarget && !isPaused;

  const displayInvested = investedSeconds + (isThisTarget ? timerElapsedSeconds : 0);

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {displayInvested > 0 && (
        <span
          title={`Total time invested: ${formatClock(displayInvested)}`}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono-num text-[11px] font-semibold ${
            isRunning
              ? 'bg-red-600/15 text-red-600 dark:text-red-400'
              : isPaused
                ? 'border border-zinc-400 bg-zinc-200 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
                : 'border border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
          }`}
        >
          <Clock className="h-3 w-3" />
          {isThisTarget ? formatClock(displayInvested) : formatHumanDuration(displayInvested)}
        </span>
      )}

      {isThisTarget ? (
        <>
          {isPaused ? (
            <button
              type="button"
              onClick={onResumeTimer}
              title="Resume timer"
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 font-mono-num text-[11px] font-bold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <Play className="h-2.5 w-2.5 fill-current" />
              <span>{compact ? 'Resume' : `Resume ${formatClock(timerElapsedSeconds)}`}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onPauseTimer}
              title="Pause timer"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-900 transition hover:border-red-500 hover:text-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-red-500 dark:hover:text-red-400"
            >
              <Pause className="h-2.5 w-2.5 fill-current" />
              <span>Pause</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStopTimer}
            title="Stop timer & log time"
            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 font-mono-num text-[11px] font-bold text-white transition hover:bg-red-500"
          >
            <Square className="h-2.5 w-2.5 fill-current" />
            <span>{compact ? 'Stop' : `Stop ${formatClock(timerElapsedSeconds)}`}</span>
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => onStartTimer(scope, targetId)}
          title="Start live task timer"
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-semibold text-zinc-700 transition hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-red-500 dark:hover:text-red-400"
        >
          <Play className="h-2.5 w-2.5 fill-current" />
          {!compact && <span>Timer</span>}
        </button>
      )}
    </div>
  );
}
