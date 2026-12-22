import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Pencil,
  Trash2,
  Layers,
  Video,
  Pin,
  RefreshCw,
  Calendar,
  ExternalLink,
  ListChecks,
} from 'lucide-react';
import { formatClock, formatHumanDuration } from '../lib/format.js';

export function CourseTile({
  course,
  onOpenPlaylist,
  onUpdateProgress,
  onEdit,
  onSyncPlaylist,
  onDelete,
}) {
  const isPlaylist = course.type === 'playlist';
  const activeLecture =
    course.lectures?.find((l) => l.id === course.nextLectureId) || course.lectures?.[0];

  const [sliderSeconds, setSliderSeconds] = useState(activeLecture?.watchedSeconds || 0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const commitTimerRef = useRef(null);

  useEffect(() => {
    setSliderSeconds(activeLecture?.watchedSeconds || 0);
  }, [activeLecture?.id, activeLecture?.watchedSeconds]);

  useEffect(() => {
    return () => {
      if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    };
  }, []);

  const duration = activeLecture?.durationSeconds || 0;
  const isCourseDone = course.progressPct === 100 && course.completedCount === course.totalCount;

  const sliderPct =
    activeLecture?.completed && sliderSeconds >= duration
      ? 100
      : duration > 0
        ? Math.min(100, Math.round((sliderSeconds / duration) * 100))
        : 0;

  function scheduleCommit(val) {
    if (!activeLecture) return;
    if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    commitTimerRef.current = setTimeout(() => {
      onUpdateProgress(activeLecture.id, {
        watchedSeconds: val,
        source: 'slider',
      });
    }, 240);
  }

  function commitNow(val) {
    if (!activeLecture) return;
    if (commitTimerRef.current) {
      clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    onUpdateProgress(activeLecture.id, {
      watchedSeconds: val,
      source: 'slider',
    });
  }

  async function handleSync() {
    setSyncing(true);
    try {
      await onSyncPlaylist(course.id);
    } finally {
      setSyncing(false);
    }
  }

  const daysUntilTarget = course.targetDate
    ? Math.ceil((new Date(`${course.targetDate}T23:59:59`) - new Date()) / 86400000)
    : null;

  const youtubeHref = activeLecture && !activeLecture.videoId.startsWith('manual-')
    ? isPlaylist
      ? `https://www.youtube.com/playlist?list=${course.youtubeId}`
      : `https://www.youtube.com/watch?v=${activeLecture.videoId}${
          sliderSeconds > 0 && !activeLecture.completed ? `&t=${Math.floor(sliderSeconds)}s` : ''
        }`
    : null;

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border transition duration-150 ${
        isCourseDone
          ? 'border-red-600/40 bg-white dark:border-red-500/40 dark:bg-[#111114]'
          : 'border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#111114] dark:hover:border-zinc-700'
      }`}
    >
      {/* Thumbnail Header */}
      <div
        onClick={() => (isPlaylist ? onOpenPlaylist(course.id) : null)}
        className={`relative aspect-video overflow-hidden bg-zinc-900 ${
          isPlaylist ? 'cursor-pointer' : ''
        }`}
      >
        {course.thumbnailUrl ? (
          <img
            src={course.thumbnailUrl}
            alt={course.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-zinc-600">
            <Video className="h-10 w-10" />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/40" />

        {/* Top Badges */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              isPlaylist
                ? 'bg-red-600 text-white'
                : 'border border-white/20 bg-black/75 text-white'
            }`}
          >
            {isPlaylist ? (
              <>
                <Layers className="h-3 w-3" />
                Playlist · {course.totalCount}
              </>
            ) : (
              <>
                <Video className="h-3 w-3" />
                Video
              </>
            )}
          </span>

          {course.pinned && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-zinc-950">
              <Pin className="h-3 w-3" />
              Pinned
            </span>
          )}
        </div>

        {/* Top Right Completion / Deadline */}
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          {isCourseDone ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              <CheckCircle2 className="h-3 w-3" />
              Completed
            </span>
          ) : (
            daysUntilTarget !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                  daysUntilTarget < 0
                    ? 'bg-red-600 text-white'
                    : 'bg-black/75 text-zinc-200'
                }`}
              >
                <Calendar className="h-3 w-3" />
                {daysUntilTarget < 0
                  ? `${Math.abs(daysUntilTarget)}d late`
                  : daysUntilTarget === 0
                    ? 'Due today'
                    : `${daysUntilTarget}d left`}
              </span>
            )
          )}
        </div>

        {/* Bottom Metadata Overlay */}
        <div className="absolute inset-x-3 bottom-2.5 flex items-center justify-between text-[11px] font-medium text-zinc-200">
          <span className="rounded bg-black/65 px-2 py-0.5">{course.category}</span>
          {course.totalDurationSeconds > 0 && (
            <span className="font-mono-num rounded bg-black/70 px-2 py-0.5">
              {formatHumanDuration(course.totalDurationSeconds)}
            </span>
          )}
        </div>

        {/* Bottom Progress Bar */}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-zinc-800">
          <div
            className="h-full bg-red-600 transition-all duration-300 dark:bg-red-500"
            style={{ width: `${course.progressPct}%` }}
          />
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between p-4 space-y-3.5">
        <div>
          <h3
            onClick={() => (isPlaylist ? onOpenPlaylist(course.id) : null)}
            className={`line-clamp-2 text-sm font-bold leading-snug text-zinc-950 dark:text-white ${
              isPlaylist ? 'cursor-pointer hover:text-red-600 dark:hover:text-red-400' : ''
            }`}
          >
            {course.title}
          </h3>
          <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
            {course.channel || 'YouTube'}
          </p>
        </div>

        {/* Overall Course Completion Stat */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">
              {isPlaylist
                ? `${course.completedCount}/${course.totalCount} episodes${
                    course.notesCount > 0 ? ` · ${course.notesCount} notes` : ''
                  }`
                : isCourseDone
                  ? 'Watched'
                  : 'Progress'}
            </span>
            <span className="font-mono-num font-bold text-red-600 dark:text-red-400">
              {course.progressPct}%
            </span>
          </div>

          {course.totalDurationSeconds > 0 && (
            <div className="flex items-center justify-between font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
              <span>{formatHumanDuration(course.totalWatchedSeconds)} watched</span>
              <span>
                {formatHumanDuration(
                  Math.max(0, course.totalDurationSeconds - course.totalWatchedSeconds)
                )}{' '}
                left
              </span>
            </div>
          )}
        </div>

        {/* Interactive Slider */}
        {activeLecture && (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2 dark:border-zinc-800 dark:bg-zinc-950/70">
            {isPlaylist && (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="truncate font-medium text-zinc-700 dark:text-zinc-300">
                  Ep {activeLecture.position + 1}: {activeLecture.title}
                </span>
                <span className="font-mono-num shrink-0 font-bold text-red-600 dark:text-red-400">
                  {sliderPct}%
                </span>
              </div>
            )}

            {duration > 0 ? (
              <>
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={1}
                  value={Math.min(sliderSeconds, duration)}
                  aria-label={`Watched progress for ${activeLecture.title}`}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSliderSeconds(val);
                    scheduleCommit(val);
                  }}
                  onMouseUp={(e) => commitNow(Number(e.currentTarget.value))}
                  onTouchEnd={(e) => commitNow(Number(e.currentTarget.value))}
                  className={`quest-slider ${activeLecture.completed ? 'completed' : ''}`}
                  style={{
                    background: `linear-gradient(to right, #DC2626 ${sliderPct}%, var(--lq-track) ${sliderPct}%)`,
                  }}
                />
                <div className="flex items-center justify-between font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span>{formatClock(sliderSeconds)}</span>
                  <span>{formatClock(duration)}</span>
                </div>
              </>
            ) : (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Toggle watched when completed.
              </p>
            )}
          </div>
        )}

        {/* Minimalist Action Row */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {isPlaylist ? (
            <button
              type="button"
              onClick={() => onOpenPlaylist(course.id)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-2 text-xs font-bold text-white transition hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
            >
              <ListChecks className="h-3.5 w-3.5" />
              <span>Open Playlist</span>
            </button>
          ) : (
            activeLecture && (
              <button
                type="button"
                onClick={() =>
                  onUpdateProgress(activeLecture.id, {
                    completed: !activeLecture.completed,
                    reset: activeLecture.completed,
                    source: 'toggle',
                  })
                }
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  activeLecture.completed
                    ? 'border border-red-600/40 bg-red-600/10 text-red-600 hover:bg-red-600/20 dark:text-red-400'
                    : 'bg-zinc-950 text-white hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white'
                }`}
              >
                {activeLecture.completed ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Watched</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Mark Watched</span>
                  </>
                )}
              </button>
            )
          )}

          {isPlaylist && activeLecture && (
            <button
              type="button"
              title={activeLecture.completed ? 'Reopen active episode' : 'Mark active episode watched'}
              onClick={() =>
                onUpdateProgress(activeLecture.id, {
                  completed: !activeLecture.completed,
                  reset: activeLecture.completed,
                  source: 'toggle',
                })
              }
              className={`rounded-xl border p-2 transition ${
                activeLecture.completed
                  ? 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400'
                  : 'border-zinc-200 text-zinc-600 hover:border-red-500/50 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-red-400'
              }`}
            >
              {activeLecture.completed ? (
                <RotateCcw className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          {youtubeHref && (
            <a
              href={youtubeHref}
              target="_blank"
              rel="noreferrer"
              title="Open on YouTube"
              className="rounded-xl border border-zinc-200 p-2 text-zinc-500 transition hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          {isPlaylist && (
            <button
              type="button"
              title="Sync playlist from YouTube"
              disabled={syncing}
              onClick={handleSync}
              className="rounded-xl border border-zinc-200 p-2 text-zinc-500 transition hover:border-zinc-400 hover:text-zinc-950 disabled:opacity-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            </button>
          )}

          <button
            type="button"
            title="Edit course"
            onClick={() => onEdit(course)}
            className="rounded-xl border border-zinc-200 p-2 text-zinc-500 transition hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-white"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              title="Delete course"
              onClick={() => setConfirmDelete(true)}
              className="rounded-xl border border-zinc-200 p-2 text-zinc-500 transition hover:border-red-500/40 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onDelete(course.id)}
                className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-red-500"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-zinc-200 px-2 py-1.5 text-[11px] text-zinc-600 dark:border-zinc-800 dark:text-zinc-300"
              >
                No
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
