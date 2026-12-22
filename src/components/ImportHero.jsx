import React, { useMemo, useState } from 'react';
import {
  Link2,
  Plus,
  Loader2,
  CheckCircle2,
  Layers,
  Video,
  Gift,
  PenLine,
  ExternalLink,
  ArrowUpRight,
} from 'lucide-react';
import {
  CATEGORIES,
  detectYouTubeInput,
  formatClock,
  formatHumanDuration,
} from '../lib/format.js';

export function ImportHero({
  courses,
  stats,
  onImportUrl,
  onCreateManual,
  onUpdateProgress,
  onOpenPlaylist,
  onClaimQuest,
}) {
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState('General');
  const [importMode, setImportMode] = useState('playlist');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showManual, setShowManual] = useState(false);

  const [manualTitle, setManualTitle] = useState('');
  const [manualChannel, setManualChannel] = useState('');
  const [manualMins, setManualMins] = useState('45');
  const [manualUrl, setManualUrl] = useState('');

  const detected = useMemo(() => detectYouTubeInput(url), [url]);

  const spotlight = useMemo(() => {
    const candidates = [];
    for (const c of courses) {
      for (const l of c.lectures || []) {
        if (l.completed) continue;
        const pct = l.progressPct || 0;
        const remaining =
          l.durationSeconds > 0 ? Math.max(0, l.durationSeconds - l.watchedSeconds) : 999999;
        const score =
          (pct >= 50 ? 1000 + pct : pct > 0 ? 500 + pct : 0) +
          (c.pinned ? 200 : 0) +
          (l.lastWatchedAt ? 100 : 0);
        candidates.push({ course: c, lecture: l, pct, remaining, score });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0] || null;
  }, [courses]);

  async function handleSubmitUrl(e) {
    e.preventDefault();
    setError('');
    if (!url.trim()) {
      setError('Paste a YouTube video or playlist link.');
      return;
    }
    setLoading(true);
    try {
      const mode = detected?.kind === 'both' ? importMode : 'auto';
      await onImportUrl({ url: url.trim(), mode, category });
      setUrl('');
    } catch (err) {
      setError(err.message || 'Could not import that YouTube link.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitManual(e) {
    e.preventDefault();
    setError('');
    if (!manualTitle.trim()) {
      setError('Enter a lecture title.');
      return;
    }
    setLoading(true);
    try {
      await onCreateManual({
        title: manualTitle.trim(),
        channel: manualChannel.trim() || 'Self Study',
        durationMinutes: Number(manualMins) || 30,
        category,
        url: manualUrl.trim(),
      });
      setManualTitle('');
      setManualChannel('');
      setManualUrl('');
      setShowManual(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const dailyQuests = stats?.dailyQuests || [];

  return (
    <section className="space-y-4">
      {/* Minimalist Import Card */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold tracking-tight text-zinc-950 dark:text-white sm:text-lg">
              Track your YouTube lectures
            </h1>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Paste a video or playlist link, then slide your progress or mark episodes watched.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowManual((v) => !v);
              setError('');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-white"
          >
            <PenLine className="h-3.5 w-3.5" />
            <span>{showManual ? 'Paste Link' : 'Manual'}</span>
          </button>
        </div>

        {!showManual ? (
          <form onSubmit={handleSubmitUrl} className="mt-4 space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="https://www.youtube.com/watch?v=... or playlist?list=..."
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2.5 pl-10 pr-4 text-sm text-zinc-950 placeholder-zinc-400 outline-none transition focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:placeholder-zinc-600 dark:focus:border-red-500"
                />
              </div>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Category"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs font-medium text-zinc-800 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-red-500 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Fetching...</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 stroke-[2.5]" />
                    <span>Add Lecture</span>
                  </>
                )}
              </button>
            </div>

            {detected && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {detected.kind === 'video' && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-100 px-2.5 py-1 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                    <Video className="h-3.5 w-3.5 text-red-600 dark:text-red-500" />
                    Single Video ({detected.videoId})
                  </span>
                )}
                {detected.kind === 'playlist' && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-red-600 dark:text-red-400">
                    <Layers className="h-3.5 w-3.5" />
                    Playlist detected — imports all episodes
                  </span>
                )}
                {detected.kind === 'both' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-zinc-500 dark:text-zinc-400">Import as:</span>
                    <button
                      type="button"
                      onClick={() => setImportMode('playlist')}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold transition ${
                        importMode === 'playlist'
                          ? 'border-red-600 bg-red-600 text-white'
                          : 'border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      Full Playlist
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportMode('video')}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold transition ${
                        importMode === 'video'
                          ? 'border-red-600 bg-red-600 text-white'
                          : 'border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      <Video className="h-3.5 w-3.5" />
                      Single Video
                    </button>
                  </div>
                )}
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handleSubmitManual} className="mt-4 grid gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="Lecture Title *"
              className="sm:col-span-4 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <input
              type="text"
              value={manualChannel}
              onChange={(e) => setManualChannel(e.target.value)}
              placeholder="Channel / Source"
              className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <input
              type="number"
              min="1"
              max="3000"
              value={manualMins}
              onChange={(e) => setManualMins(e.target.value)}
              placeholder="Mins"
              className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={loading}
              className="sm:col-span-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500"
            >
              Create
            </button>
            <input
              type="text"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="Optional URL"
              className="sm:col-span-12 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
            />
          </form>
        )}

        {error && (
          <p className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>

      {/* Momentum Push + Daily Bounties */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Next Up / Push to Finish */}
        <div className="lg:col-span-12 flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-500">
              {spotlight && spotlight.pct >= 50 ? 'Almost Done — Finish It' : 'Up Next'}
            </span>
          </div>

          {spotlight ? (
            <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-900 dark:border-zinc-800 sm:w-40">
                {spotlight.lecture.thumbnailUrl ? (
                  <img
                    src={spotlight.lecture.thumbnailUrl}
                    alt={spotlight.lecture.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-zinc-600">
                    <Video className="h-7 w-7" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 h-1 bg-zinc-800">
                  <div
                    className="h-full bg-red-600 dark:bg-red-500"
                    style={{ width: `${spotlight.pct}%` }}
                  />
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                  {spotlight.course.type === 'playlist'
                    ? `${spotlight.course.title} · Ep ${spotlight.lecture.position + 1}`
                    : spotlight.course.channel}
                </div>
                <h3 className="line-clamp-2 text-sm font-bold text-zinc-950 dark:text-white">
                  {spotlight.lecture.title}
                </h3>
                <div className="flex flex-wrap items-center gap-3 font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-bold text-red-600 dark:text-red-400">
                    {spotlight.pct}%
                  </span>
                  {spotlight.lecture.durationSeconds > 0 && (
                    <span>
                      {formatClock(spotlight.lecture.watchedSeconds)} /{' '}
                      {formatClock(spotlight.lecture.durationSeconds)} (
                      {formatHumanDuration(spotlight.remaining)} left)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProgress(spotlight.lecture.id, {
                        completed: true,
                        source: 'toggle',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Mark Watched</span>
                  </button>

                  {spotlight.course.type === 'playlist' && (
                    <button
                      type="button"
                      onClick={() => onOpenPlaylist(spotlight.course.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-400 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-600"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>Episodes</span>
                    </button>
                  )}

                  {!spotlight.lecture.videoId.startsWith('manual-') && (
                    <a
                      href={`https://www.youtube.com/watch?v=${spotlight.lecture.videoId}${
                        spotlight.lecture.watchedSeconds > 0
                          ? `&t=${Math.floor(spotlight.lecture.watchedSeconds)}s`
                          : ''
                      }`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-600 transition hover:text-zinc-950 dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                    >
                      <span>YouTube</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-zinc-200 p-4 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              {courses.length === 0
                ? 'Paste a YouTube link above to start tracking.'
                : 'Everything in your library is completed. Add a new lecture above.'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
