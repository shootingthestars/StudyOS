import React, { useRef, useState } from 'react';
import { X, Download, Upload, Save, Database, CheckCircle2, Sun, Moon, LogOut } from 'lucide-react';

export function SettingsModal({
  profile,
  theme,
  userEmail = null,
  isCloud = false,
  onToggleTheme,
  onClose,
  onSaveSettings,
  onImportBackup,
  onExportBackup,
  onSignOut,
}) {
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(profile?.dailyGoalMinutes || 30);
  const [completionThreshold, setCompletionThreshold] = useState(
    profile?.completionThreshold || 95
  );
  const [soundEnabled, setSoundEnabled] = useState(Boolean(profile?.soundEnabled ?? true));
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef(null);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      await onSaveSettings({
        dailyGoalMinutes: Number(dailyGoalMinutes),
        completionThreshold: Number(completionThreshold),
        soundEnabled,
      });
      setStatusMsg('Preferences saved locally.');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      await onImportBackup(json);
      setStatusMsg('Backup restored into local database!');
    } catch (err) {
      setErrorMsg(err.message || 'Invalid backup JSON file.');
    }
    e.target.value = '';
  }

  const goalPct = ((dailyGoalMinutes - 10) / 170) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            Preferences & Local Data
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          {/* Appearance */}
          <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950">
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">Appearance</span>
            <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => theme !== 'light' && onToggleTheme()}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  theme === 'light'
                    ? 'bg-zinc-950 text-white'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <Sun className="h-3 w-3" />
                Light
              </button>
              <button
                type="button"
                onClick={() => theme !== 'dark' && onToggleTheme()}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  theme === 'dark'
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400'
                }`}
              >
                <Moon className="h-3 w-3" />
                Dark
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              <span>Daily Study Goal</span>
              <span className="font-mono-num text-red-600 dark:text-red-400">
                {dailyGoalMinutes} min/day
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={180}
              step={5}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="quest-slider"
              style={{
                background: `linear-gradient(to right, #DC2626 ${goalPct}%, var(--lq-track) ${goalPct}%)`,
              }}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Auto-Complete Threshold (% slider mark to complete)
            </label>
            <select
              value={completionThreshold}
              onChange={(e) => setCompletionThreshold(Number(e.target.value))}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            >
              <option value={85}>85% (Skip long outros)</option>
              <option value={90}>90% (Recommended for lectures)</option>
              <option value={95}>95% (Default)</option>
              <option value={100}>100% (Strict completion)</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950">
            <span className="font-medium text-zinc-800 dark:text-zinc-200">
              Sound effects on lecture completion
            </span>
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => setSoundEnabled(e.target.checked)}
              className="h-4 w-4 accent-red-600"
            />
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
            </button>
          </div>
        </form>

        {/* Local Persistence */}
        <div className="mt-5 border-t border-zinc-200 pt-4 space-y-3 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            <Database className="h-4 w-4 text-red-600 dark:text-red-500" />
            <span>{isCloud ? 'Cloud Storage (Supabase)' : 'Local SQLite Database'}</span>
          </div>
          <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {isCloud ? (
              <>
                All your courses, playlist notes, uploaded files, daily planner pages, tasks, archive records, timers, and streaks are securely synced to your private account{userEmail ? ` (${userEmail})` : ''}.
              </>
            ) : (
              <>
                All courses, playlist episodes, daily planner pages, tasks, archive records, timers, and streaks persist locally in{' '}
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-red-600 dark:bg-zinc-900 dark:text-red-400">
                  server/data/lecturequest.db
                </code>
                .
              </>
            )}
          </p>

          <div className="flex flex-wrap gap-2">
            {onExportBackup ? (
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
            ) : (
              <a
                href="/api/backup/export"
                download="studyos-backup.json"
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </a>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800"
            >
              <Upload className="h-3.5 w-3.5" />
              Restore / Import JSON
            </button>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-600 hover:text-white dark:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          {statusMsg && (
            <p className="flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              <CheckCircle2 className="h-4 w-4" />
              {statusMsg}
            </p>
          )}
          {errorMsg && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              {errorMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
