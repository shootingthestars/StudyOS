import React, { useState } from 'react';
import { X, Save, Plus, RefreshCw, Pin, Loader2 } from 'lucide-react';
import { CATEGORIES } from '../lib/format.js';

export function EditCourseModal({
  course,
  onClose,
  onSave,
  onAddLecture,
  onSyncPlaylist,
}) {
  const [title, setTitle] = useState(course.title || '');
  const [channel, setChannel] = useState(course.channel || '');
  const [category, setCategory] = useState(course.category || 'General');
  const [description, setDescription] = useState(course.description || '');
  const [targetDate, setTargetDate] = useState(course.targetDate || '');
  const [pinned, setPinned] = useState(Boolean(course.pinned));

  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [addingVideo, setAddingVideo] = useState(false);
  const [error, setError] = useState('');

  async function handleSave(e) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Course title cannot be empty.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(course.id, {
        title: title.trim(),
        channel: channel.trim(),
        category,
        description,
        targetDate: targetDate || null,
        pinned,
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddVideo(e) {
    e.preventDefault();
    if (!newVideoUrl.trim()) return;
    setAddingVideo(true);
    setError('');
    try {
      await onAddLecture(course.id, newVideoUrl.trim());
      setNewVideoUrl('');
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingVideo(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">Edit Quest Details</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Channel / Creator
              </label>
              <input
                type="text"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Target Completion Date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => setPinned((p) => !p)}
                className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                  pinned
                    ? 'border-red-600 bg-red-600/10 text-red-600 dark:text-red-400'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400'
                }`}
              >
                <Pin className="h-3.5 w-3.5" />
                <span>{pinned ? 'Pinned to Top' : 'Pin to Top'}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Notes / Goal
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>

        {/* Manage videos */}
        <div className="mt-5 border-t border-zinc-200 pt-4 space-y-3 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Videos ({course.totalCount})
            </h3>
            {course.type === 'playlist' && (
              <button
                type="button"
                onClick={() => onSyncPlaylist(course.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-500 dark:text-red-400"
              >
                <RefreshCw className="h-3 w-3" />
                Sync from YouTube
              </button>
            )}
          </div>

          <form onSubmit={handleAddVideo} className="flex gap-2">
            <input
              type="text"
              value={newVideoUrl}
              onChange={(e) => setNewVideoUrl(e.target.value)}
              placeholder="Add another YouTube video URL..."
              className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <button
              type="submit"
              disabled={addingVideo}
              className="inline-flex items-center gap-1 rounded-xl bg-zinc-950 px-3 py-2 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-60 dark:bg-zinc-800 dark:hover:bg-red-600"
            >
              {addingVideo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>Add</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
