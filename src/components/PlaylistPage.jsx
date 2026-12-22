import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ExternalLink,
  RefreshCw,
  Trash2,
  Plus,
  Loader2,
  Search,
  Pencil,
  Pin,
  FileText,
  Link2,
  Upload,
  Download,
  Eye,
  X,
  File,
  Layers,
  Calendar,
  Save,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { formatClock, formatFileSize, formatHumanDuration } from '../lib/format.js';

function EpisodeCard({ lecture, onUpdateProgress, onDeleteLecture }) {
  const [sliderVal, setSliderVal] = useState(lecture.watchedSeconds || 0);
  const timerRef = useRef(null);

  useEffect(() => {
    setSliderVal(lecture.watchedSeconds || 0);
  }, [lecture.id, lecture.watchedSeconds]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const duration = lecture.durationSeconds || 0;
  const pct = lecture.completed
    ? 100
    : duration > 0
      ? Math.min(100, Math.round((sliderVal / duration) * 100))
      : 0;

  function scheduleCommit(val) {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      onUpdateProgress(lecture.id, { watchedSeconds: val, source: 'slider' });
    }, 240);
  }

  function commitNow(val) {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onUpdateProgress(lecture.id, { watchedSeconds: val, source: 'slider' });
  }

  return (
    <div
      className={`rounded-xl border p-3.5 transition ${
        lecture.completed
          ? 'border-red-500/30 bg-red-500/[0.04] dark:bg-red-500/[0.06]'
          : 'border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/60'
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() =>
            onUpdateProgress(lecture.id, {
              completed: !lecture.completed,
              reset: lecture.completed,
              source: 'toggle',
            })
          }
          title={lecture.completed ? 'Mark as unwatched' : 'Mark as watched'}
          className={`mt-0.5 shrink-0 transition ${
            lecture.completed
              ? 'text-red-600 dark:text-red-500'
              : 'text-zinc-400 hover:text-red-600 dark:text-zinc-500 dark:hover:text-red-400'
          }`}
        >
          {lecture.completed ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : (
            <Circle className="h-5 w-5" />
          )}
        </button>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                <span className="font-mono-num font-semibold">EP {lecture.position + 1}</span>
                {lecture.completed && (
                  <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                    Watched
                  </span>
                )}
              </div>
              <h4
                className={`mt-0.5 text-sm font-semibold leading-snug ${
                  lecture.completed
                    ? 'text-zinc-500 line-through dark:text-zinc-400'
                    : 'text-zinc-950 dark:text-zinc-100'
                }`}
              >
                {lecture.title}
              </h4>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {!lecture.videoId.startsWith('manual-') && (
                <a
                  href={`https://www.youtube.com/watch?v=${lecture.videoId}${
                    sliderVal > 0 && !lecture.completed ? `&t=${Math.floor(sliderVal)}s` : ''
                  }`}
                  target="_blank"
                  rel="noreferrer"
                  title="Open on YouTube"
                  className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-200 hover:text-zinc-950 dark:hover:bg-zinc-800 dark:hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => onDeleteLecture(lecture.id)}
                title="Remove video from playlist"
                className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-200 hover:text-red-600 dark:hover:bg-zinc-800 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {duration > 0 ? (
            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={duration}
                step={1}
                value={Math.min(sliderVal, duration)}
                aria-label={`Progress for ${lecture.title}`}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setSliderVal(val);
                  scheduleCommit(val);
                }}
                onMouseUp={(e) => commitNow(Number(e.currentTarget.value))}
                onTouchEnd={(e) => commitNow(Number(e.currentTarget.value))}
                className={`quest-slider ${lecture.completed ? 'completed' : ''}`}
                style={{
                  background: `linear-gradient(to right, #DC2626 ${pct}%, var(--lq-track) ${pct}%)`,
                }}
              />
              <div className="flex items-center justify-between font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                <span>
                  {formatClock(sliderVal)} / {formatClock(duration)}
                </span>
                <span className="font-semibold text-red-600 dark:text-red-400">{pct}%</span>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500">Toggle checkmark when watched</p>
          )}
        </div>
      </div>
    </div>
  );
}

function getFileExtension(name = '') {
  const parts = String(name).split('.');
  return parts.length > 1 ? parts.pop().toUpperCase().slice(0, 5) : 'FILE';
}

function isPreviewable(note) {
  const mime = (note.mimeType || '').toLowerCase();
  const ext = (note.fileName || '').toLowerCase();
  if (mime === 'application/pdf' || ext.endsWith('.pdf')) return 'pdf';
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(ext)) return 'image';
  if (
    mime.startsWith('text/') ||
    /\.(txt|md|csv|json|py|js|jsx|ts|tsx|html|css|sql|yaml|yml)$/i.test(ext)
  ) {
    return 'text';
  }
  return null;
}

function getHostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

function FilePreviewModal({ note, onClose }) {
  const [textBody, setTextBody] = useState(null);
  const previewType = isPreviewable(note);
  const fileUrl = note.fileUrl || `/api/playlist-notes/${note.id}/file`;

  useEffect(() => {
    if (previewType !== 'text') return;
    fetch(fileUrl)
      .then((r) => r.text())
      .then((t) => setTextBody(t))
      .catch(() => setTextBody('Could not load text preview.'));
  }, [previewType, fileUrl]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-zinc-950 dark:text-white">
              {note.title || note.fileName}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {note.fileName} · {formatFileSize(note.fileSize)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={`${fileUrl}?download=1`}
              download={note.fileName}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
            <a
              href={fileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Tab
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-zinc-100 dark:bg-zinc-950">
          {previewType === 'pdf' && (
            <iframe
              src={fileUrl}
              title={note.fileName}
              className="h-full w-full border-0"
            />
          )}
          {previewType === 'image' && (
            <div className="flex h-full items-center justify-center p-4">
              <img
                src={fileUrl}
                alt={note.fileName}
                className="max-h-full max-w-full rounded-lg object-contain"
              />
            </div>
          )}
          {previewType === 'text' && (
            <pre className="p-5 font-mono-num text-xs leading-relaxed text-zinc-900 whitespace-pre-wrap dark:text-zinc-100">
              {textBody ?? 'Loading preview...'}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}

export function PlaylistPage({
  course,
  onBack,
  onUpdateProgress,
  onSyncPlaylist,
  onAddLecture,
  onDeleteLecture,
  onEditCourse,
  onDeleteCourse,
  onCourseSynced,
  onNotify,
}) {
  const [epSearch, setEpSearch] = useState('');
  const [epFilter, setEpFilter] = useState('all'); // 'all' | 'remaining' | 'watched'
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [addingVideo, setAddingVideo] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Playlist Notes State (Text + Links + Files)
  const [notes, setNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [noteFilter, setNoteFilter] = useState('all'); // 'all' | 'text' | 'link' | 'file'
  const [composerKind, setComposerKind] = useState('text'); // 'text' | 'link' | 'file'

  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteLinkUrl, setNoteLinkUrl] = useState('');
  const [noteLectureId, setNoteLectureId] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [submittingNote, setSubmittingNote] = useState(false);
  const [noteError, setNoteError] = useState('');

  // Editing an existing note
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editLinkUrl, setEditLinkUrl] = useState('');

  // Preview file modal
  const [previewNote, setPreviewNote] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!course?.id) return;
    setNotesLoading(true);
    api
      .getPlaylistNotes(course.id)
      .then((res) => setNotes(res.notes || []))
      .catch(() => {})
      .finally(() => setNotesLoading(false));
  }, [course?.id]);

  const lectures = course?.lectures || [];
  const filteredLectures = useMemo(() => {
    let list = lectures;
    if (epFilter === 'remaining') list = list.filter((l) => !l.completed);
    else if (epFilter === 'watched') list = list.filter((l) => l.completed);
    if (epSearch.trim()) {
      const q = epSearch.toLowerCase();
      list = list.filter((l) => l.title.toLowerCase().includes(q));
    }
    return list;
  }, [lectures, epFilter, epSearch]);

  const filteredNotes = useMemo(() => {
    if (noteFilter === 'all') return notes;
    return notes.filter((n) => n.kind === noteFilter);
  }, [notes, noteFilter]);

  const lectureMap = useMemo(
    () => new Map(lectures.map((l) => [l.id, l])),
    [lectures]
  );

  if (!course) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-zinc-500">Playlist not found.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
        >
          Back to Library
        </button>
      </div>
    );
  }

  const isCourseDone = course.progressPct === 100 && course.completedCount === course.totalCount;

  async function handleSync() {
    setSyncing(true);
    try {
      await onSyncPlaylist(course.id);
    } finally {
      setSyncing(false);
    }
  }

  async function handleAddEp(e) {
    e.preventDefault();
    if (!newVideoUrl.trim()) return;
    setAddingVideo(true);
    try {
      await onAddLecture(course.id, newVideoUrl.trim());
      setNewVideoUrl('');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setAddingVideo(false);
    }
  }

  async function handleCreateTextOrLink(e) {
    e.preventDefault();
    setNoteError('');
    setSubmittingNote(true);
    try {
      const res = await api.createPlaylistNote(course.id, {
        kind: composerKind,
        title: noteTitle.trim(),
        content: noteContent.trim(),
        linkUrl: composerKind === 'link' ? noteLinkUrl.trim() : '',
        lectureId: noteLectureId || null,
      });
      setNotes((prev) => [res.note, ...prev]);
      if (res.course && onCourseSynced) onCourseSynced(res.course);
      setNoteTitle('');
      setNoteContent('');
      setNoteLinkUrl('');
      setNoteLectureId('');
      onNotify(composerKind === 'link' ? 'Link saved to playlist' : 'Note saved', 'success');
    } catch (err) {
      setNoteError(err.message);
    } finally {
      setSubmittingNote(false);
    }
  }

  async function handleUploadFiles(filesToUpload) {
    const arr = Array.from(filesToUpload || []);
    if (arr.length === 0) {
      setNoteError('Choose one or more files to upload.');
      return;
    }
    setNoteError('');
    setSubmittingNote(true);
    try {
      const formData = new FormData();
      arr.forEach((f) => formData.append('files', f));
      if (noteTitle.trim()) formData.append('title', noteTitle.trim());
      if (noteContent.trim()) formData.append('content', noteContent.trim());
      if (noteLectureId) formData.append('lectureId', noteLectureId);

      const res = await api.uploadPlaylistFiles(course.id, formData);
      setNotes((prev) => [...(res.notes || []), ...prev]);
      if (res.course && onCourseSynced) onCourseSynced(res.course);
      setSelectedFiles([]);
      setNoteTitle('');
      setNoteContent('');
      setNoteLectureId('');
      onNotify(`Uploaded ${arr.length} file(s)`, 'success');
    } catch (err) {
      setNoteError(err.message);
    } finally {
      setSubmittingNote(false);
    }
  }

  async function handleTogglePin(note) {
    try {
      const res = await api.updatePlaylistNote(note.id, { pinned: !note.pinned });
      setNotes((prev) => {
        const next = prev.map((n) => (n.id === note.id ? res.note : n));
        return next.sort((a, b) => Number(b.pinned) - Number(a.pinned) || new Date(b.createdAt) - new Date(a.createdAt));
      });
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleSaveEdit(noteId) {
    try {
      const res = await api.updatePlaylistNote(noteId, {
        title: editTitle.trim(),
        content: editContent.trim(),
        linkUrl: editLinkUrl.trim(),
      });
      setNotes((prev) => prev.map((n) => (n.id === noteId ? res.note : n)));
      setEditingNoteId(null);
      onNotify('Note updated', 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleDeleteNoteItem(noteId) {
    try {
      const res = await api.deletePlaylistNote(noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      if (res.course && onCourseSynced) onCourseSynced(res.course);
      onNotify('Note removed', 'info');
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-200 dark:hover:border-zinc-600 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Library</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {course.type === 'playlist' && (
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-400 disabled:opacity-50 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>Sync Playlist</span>
            </button>
          )}

          {course.youtubeId && !course.youtubeId.startsWith('manual-') && (
            <a
              href={
                course.type === 'playlist'
                  ? `https://www.youtube.com/playlist?list=${course.youtubeId}`
                  : `https://www.youtube.com/watch?v=${course.youtubeId}`
              }
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-300"
            >
              <span>YouTube</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={() => onEditCourse(course)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-300"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-500 transition hover:border-red-500/50 hover:text-red-600 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-400 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onDeleteCourse(course.id)}
                className="rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-500"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-300"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Playlist Overview Hero */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-900 dark:border-zinc-800 sm:w-56">
            {course.thumbnailUrl ? (
              <img
                src={course.thumbnailUrl}
                alt={course.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-zinc-500">
                <Layers className="h-9 w-9" />
              </div>
            )}
            <div className="absolute left-2.5 top-2.5 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Playlist · {course.totalCount}
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                {course.category}
              </span>
              {course.pinned && (
                <span className="inline-flex items-center gap-1 rounded-md bg-zinc-950 px-2 py-0.5 text-[11px] font-bold text-white dark:bg-white dark:text-zinc-950">
                  <Pin className="h-3 w-3" /> Pinned
                </span>
              )}
              {course.targetDate && (
                <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                  <Calendar className="h-3.5 w-3.5" /> Target: {course.targetDate}
                </span>
              )}
              {isCourseDone && (
                <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  <CheckCircle2 className="h-3 w-3" /> Completed
                </span>
              )}
            </div>

            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white sm:text-xl">
                {course.title}
              </h1>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {course.channel}
                {course.description ? ` — ${course.description}` : ''}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {course.completedCount} / {course.totalCount} episodes watched
                </span>
                <div className="flex items-center gap-3 font-mono-num">
                  {course.totalDurationSeconds > 0 && (
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {formatHumanDuration(course.totalWatchedSeconds)} /{' '}
                      {formatHumanDuration(course.totalDurationSeconds)}
                    </span>
                  )}
                  <span className="font-bold text-red-600 dark:text-red-400">
                    {course.progressPct}%
                  </span>
                </div>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className="h-full bg-red-600 transition-all duration-300 dark:bg-red-500"
                  style={{ width: `${course.progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Episodes (Left) + Notes & Files (Right) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Episodes & Sliders */}
        <section className="lg:col-span-7 flex flex-col rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111114]">
          <div className="border-b border-zinc-200 p-4 space-y-3 dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                Episodes ({lectures.length})
              </h2>
              <div className="flex items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'remaining', label: 'Remaining' },
                  { id: 'watched', label: 'Watched' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setEpFilter(f.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      epFilter === f.id
                        ? 'bg-red-600 text-white'
                        : 'text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {lectures.length > 5 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={epSearch}
                  onChange={(e) => setEpSearch(e.target.value)}
                  placeholder="Search episodes in this playlist..."
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-8 pr-3 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                />
              </div>
            )}
          </div>

          <div className="max-h-[680px] flex-1 space-y-2.5 overflow-y-auto p-4">
            {filteredLectures.length > 0 ? (
              filteredLectures.map((lec) => (
                <EpisodeCard
                  key={lec.id}
                  lecture={lec}
                  onUpdateProgress={onUpdateProgress}
                  onDeleteLecture={onDeleteLecture}
                />
              ))
            ) : (
              <p className="py-8 text-center text-xs text-zinc-500">
                No episodes match this filter.
              </p>
            )}
          </div>

          <form
            onSubmit={handleAddEp}
            className="flex gap-2 border-t border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/50"
          >
            <input
              type="text"
              value={newVideoUrl}
              onChange={(e) => setNewVideoUrl(e.target.value)}
              placeholder="Add another YouTube video URL to this playlist..."
              className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={addingVideo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-600 disabled:opacity-50 dark:bg-red-600 dark:hover:bg-red-500"
            >
              {addingVideo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>Add Video</span>
            </button>
          </form>
        </section>

        {/* Right: Playlist Notes & Files Vault */}
        <section className="lg:col-span-5 flex flex-col rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111114]">
          <div className="border-b border-zinc-200 p-4 space-y-3 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                Notes & Files ({notes.length})
              </h2>
              <div className="flex items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'text', label: 'Text' },
                  { id: 'link', label: 'Links' },
                  { id: 'file', label: 'Files' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setNoteFilter(tab.id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                      noteFilter === tab.id
                        ? 'bg-red-600 text-white'
                        : 'text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Composer Mode Switcher */}
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950">
              <button
                type="button"
                onClick={() => {
                  setComposerKind('text');
                  setNoteError('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  composerKind === 'text'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Text</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setComposerKind('link');
                  setNoteError('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  composerKind === 'link'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Link</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setComposerKind('file');
                  setNoteError('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  composerKind === 'file'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload File</span>
              </button>
            </div>

            {/* Composer Form */}
            {composerKind !== 'file' ? (
              <form onSubmit={handleCreateTextOrLink} className="space-y-2.5">
                {composerKind === 'link' && (
                  <input
                    type="text"
                    value={noteLinkUrl}
                    onChange={(e) => setNoteLinkUrl(e.target.value)}
                    placeholder="Paste URL (GitHub, PDF, slides, article)..."
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                  />
                )}

                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder={composerKind === 'link' ? 'Link label (optional)' : 'Note title (optional)'}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                />

                <textarea
                  rows={composerKind === 'text' ? 3 : 2}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder={
                    composerKind === 'link'
                      ? 'Short note about this link (optional)...'
                      : 'Write your lecture notes, formulas, or key takeaways...'
                  }
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                />

                <div className="flex items-center gap-2">
                  <select
                    value={noteLectureId}
                    onChange={(e) => setNoteLectureId(e.target.value)}
                    aria-label="Tag episode"
                    className="min-w-0 flex-1 truncate rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs text-zinc-700 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                  >
                    <option value="">General Playlist Note</option>
                    {lectures.map((l) => (
                      <option key={l.id} value={l.id}>
                        Ep {l.position + 1}: {l.title}
                      </option>
                    ))}
                  </select>

                  <button
                    type="submit"
                    disabled={submittingNote}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-500 disabled:opacity-50"
                  >
                    {submittingNote ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>{composerKind === 'link' ? 'Save Link' : 'Save Note'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-2.5">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    if (e.dataTransfer.files?.length) {
                      handleUploadFiles(e.dataTransfer.files);
                    }
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
                    dragOver
                      ? 'border-red-600 bg-red-500/10'
                      : 'border-zinc-300 bg-zinc-50 hover:border-red-500 dark:border-zinc-700 dark:bg-zinc-950/70 dark:hover:border-red-500'
                  }`}
                >
                  <Upload className="h-5 w-5 text-red-600 dark:text-red-500" />
                  <p className="mt-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Drop PDFs or any files here, or click to browse
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    PDF, slides, docs, images, code, zip — any file type up to 150 MB
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    aria-label="Upload files as playlist notes"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        setSelectedFiles(Array.from(e.target.files));
                      }
                    }}
                    className="hidden"
                  />
                </div>

                {selectedFiles.length > 0 && (
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                    <div className="flex items-center justify-between font-semibold text-zinc-700 dark:text-zinc-200">
                      <span>{selectedFiles.length} file(s) ready</span>
                      <button
                        type="button"
                        onClick={() => setSelectedFiles([])}
                        className="text-[11px] text-zinc-400 hover:text-red-500"
                      >
                        Clear
                      </button>
                    </div>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {selectedFiles.map((f, i) => (
                        <li key={i} className="truncate">
                          {f.name} ({formatFileSize(f.size)})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <input
                  type="text"
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Optional note or description for uploaded file..."
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                />

                <div className="flex items-center gap-2">
                  <select
                    value={noteLectureId}
                    onChange={(e) => setNoteLectureId(e.target.value)}
                    aria-label="Tag episode for file"
                    className="min-w-0 flex-1 truncate rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs text-zinc-700 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                  >
                    <option value="">General Playlist Resource</option>
                    {lectures.map((l) => (
                      <option key={l.id} value={l.id}>
                        Ep {l.position + 1}: {l.title}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={submittingNote || selectedFiles.length === 0}
                    onClick={() => handleUploadFiles(selectedFiles)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-500 disabled:opacity-50"
                  >
                    {submittingNote ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>Upload</span>
                  </button>
                </div>
              </div>
            )}

            {noteError && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                {noteError}
              </p>
            )}
          </div>

          {/* Saved Notes List */}
          <div className="max-h-[560px] flex-1 space-y-2.5 overflow-y-auto p-4">
            {notesLoading ? (
              <div className="flex justify-center py-8 text-xs text-zinc-400">
                <Loader2 className="h-5 w-5 animate-spin text-red-600" />
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-200 px-4 py-10 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                No notes or files yet. Add typed notes, paste reference links, or upload PDFs & study files above.
              </div>
            ) : (
              filteredNotes.map((n) => {
                const taggedLecture = n.lectureId ? lectureMap.get(n.lectureId) : null;
                const previewKind = n.kind === 'file' ? isPreviewable(n) : null;
                const isEditing = editingNoteId === n.id;

                return (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3.5 text-xs transition ${
                      n.pinned
                        ? 'border-red-500/40 bg-red-500/[0.04] dark:bg-red-500/[0.07]'
                        : 'border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/60'
                    }`}
                  >
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            n.kind === 'file'
                              ? 'bg-red-600 text-white'
                              : n.kind === 'link'
                                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                : 'border border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                          }`}
                        >
                          {n.kind === 'file'
                            ? getFileExtension(n.fileName)
                            : n.kind === 'link'
                              ? 'LINK'
                              : 'NOTE'}
                        </span>

                        {taggedLecture && (
                          <span className="max-w-[190px] truncate rounded bg-zinc-200/80 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            Ep {taggedLecture.position + 1}: {taggedLecture.title}
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleTogglePin(n)}
                          title={n.pinned ? 'Unpin note' : 'Pin note'}
                          className={`rounded p-1 transition ${
                            n.pinned
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                          }`}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(n.id);
                            setEditTitle(n.title || '');
                            setEditContent(n.content || '');
                            setEditLinkUrl(n.linkUrl || '');
                          }}
                          title="Edit note"
                          className="rounded p-1 text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNoteItem(n.id)}
                          title="Delete note"
                          className="rounded p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Body or Edit Form */}
                    {isEditing ? (
                      <div className="mt-2.5 space-y-2">
                        {n.kind === 'link' && (
                          <input
                            type="text"
                            value={editLinkUrl}
                            onChange={(e) => setEditLinkUrl(e.target.value)}
                            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                          />
                        )}
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Title"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                        />
                        <textarea
                          rows={2}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          placeholder="Content"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] dark:border-zinc-800"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(n.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            <Save className="h-3 w-3" /> Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 space-y-1.5">
                        {n.title && (
                          <h4 className="font-bold text-zinc-950 dark:text-white">{n.title}</h4>
                        )}

                        {n.kind === 'link' && n.linkUrl && (
                          <a
                            href={n.linkUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-red-600 transition hover:border-red-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-red-400"
                          >
                            <Link2 className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{getHostname(n.linkUrl)}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        )}

                        {n.content && (
                          <p className="whitespace-pre-wrap leading-relaxed text-zinc-700 dark:text-zinc-300">
                            {n.content}
                          </p>
                        )}

                        {n.kind === 'file' && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                            <div className="flex min-w-0 items-center gap-2">
                              <File className="h-4 w-4 shrink-0 text-red-600 dark:text-red-500" />
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                                  {n.fileName}
                                </div>
                                <div className="font-mono-num text-[10px] text-zinc-500">
                                  {formatFileSize(n.fileSize)}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              {previewKind && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewNote(n)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
                                >
                                  <Eye className="h-3 w-3" />
                                  Preview
                                </button>
                              )}
                              <a
                                href={n.fileUrl || `/api/playlist-notes/${n.id}/file?download=1`}
                                download={n.fileName}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                              >
                                <Download className="h-3 w-3" />
                                Download
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {previewNote && (
        <FilePreviewModal note={previewNote} onClose={() => setPreviewNote(null)} />
      )}
    </div>
  );
}
