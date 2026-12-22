import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Pencil,
  Save,
  CheckCircle2,
  Circle,
  Link2,
  FileText,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FolderTree,
  Archive,
} from 'lucide-react';
import { computeSubtreeStats } from './InternshipPage.jsx';
import { TaskTimerButton } from './TaskTimerButton.jsx';

const SOURCE_KINDS = ['Link', 'Sheet', 'Video', 'Docs', 'Repo'];

function SourcesDropdownPanel({
  task,
  onCreateSource,
  onUpdateSource,
  onDeleteSource,
}) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('Link');
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editKind, setEditKind] = useState('Link');

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    if (!url.trim()) {
      setError('Paste a resource URL.');
      return;
    }
    try {
      await onCreateSource(task.id, {
        title: title.trim(),
        url: url.trim(),
        kind,
      });
      setTitle('');
      setUrl('');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveEdit(sourceId) {
    setError('');
    try {
      await onUpdateSource(sourceId, {
        title: editTitle.trim(),
        url: editUrl.trim(),
        kind: editKind,
      });
      setEditingId(null);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="mt-2.5 space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
        <span>Embedded Sources ({task.sources.length})</span>
      </div>

      {task.sources.length > 0 ? (
        <div className="space-y-1.5">
          {task.sources.map((src) => {
            const isEditing = editingId === src.id;
            return (
              <div
                key={src.id}
                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900"
              >
                {isEditing ? (
                  <div className="space-y-1.5">
                    <div className="grid gap-1.5 sm:grid-cols-12">
                      <select
                        value={editKind}
                        onChange={(e) => setEditKind(e.target.value)}
                        className="sm:col-span-3 rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                      >
                        {SOURCE_KINDS.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Label"
                        className="sm:col-span-4 rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                      />
                      <input
                        type="text"
                        value={editUrl}
                        onChange={(e) => setEditUrl(e.target.value)}
                        placeholder="URL"
                        className="sm:col-span-5 rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                      />
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded border border-zinc-200 px-2 py-0.5 text-[11px] dark:border-zinc-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(src.id)}
                        className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 rounded bg-zinc-950 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white dark:bg-white dark:text-zinc-950">
                        {src.kind}
                      </span>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-w-0 items-center gap-1 font-semibold text-red-600 hover:underline dark:text-red-400"
                      >
                        <span className="truncate">{src.title || src.url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(src.id);
                          setEditTitle(src.title || '');
                          setEditUrl(src.url);
                          setEditKind(src.kind || 'Link');
                        }}
                        title="Edit source"
                        className="rounded p-1 text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSource(src.id)}
                        title="Delete source"
                        className="rounded p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[11px] text-zinc-500">No source links added yet.</p>
      )}

      <form onSubmit={handleAdd} className="grid gap-1.5 pt-1 sm:grid-cols-12">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          aria-label="Source type"
          className="sm:col-span-2 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-semibold dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
        >
          {SOURCE_KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Label (e.g. NeetCode)"
          className="sm:col-span-3 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
        />
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste source URL (https://...) *"
          className="sm:col-span-5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
        />
        <button
          type="submit"
          className="sm:col-span-2 rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-red-500"
        >
          + Add
        </button>
      </form>
      {error && <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

function NotesDropdownPanel({
  task,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    if (!content.trim()) {
      setError('Write a note first.');
      return;
    }
    try {
      await onCreateNote(task.id, {
        title: title.trim(),
        content: content.trim(),
      });
      setTitle('');
      setContent('');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveEdit(noteId) {
    if (!editContent.trim()) return;
    await onUpdateNote(noteId, {
      title: editTitle.trim(),
      content: editContent.trim(),
    });
    setEditingId(null);
  }

  return (
    <div className="mt-2.5 space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
        Additional Notes ({task.taskNotes.length})
      </div>

      {task.taskNotes.length > 0 ? (
        <div className="space-y-1.5">
          {task.taskNotes.map((n) => {
            const isEditing = editingId === n.id;
            return (
              <div
                key={n.id}
                className="rounded-lg border border-zinc-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                {isEditing ? (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Note title"
                      className="w-full rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                    />
                    <textarea
                      rows={2}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded border border-zinc-200 px-2 py-0.5 text-[11px] dark:border-zinc-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(n.id)}
                        className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {n.title && (
                        <div className="font-bold text-zinc-950 dark:text-white">{n.title}</div>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed text-zinc-700 dark:text-zinc-300">
                        {n.content}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(n.id);
                          setEditTitle(n.title || '');
                          setEditContent(n.content);
                        }}
                        title="Edit note"
                        className="rounded p-1 text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        title="Delete note"
                        className="rounded p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[11px] text-zinc-500">No notes added yet.</p>
      )}

      <form onSubmit={handleAdd} className="space-y-1.5 pt-1">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Note title (optional)"
          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
        />
        <div className="flex gap-1.5">
          <textarea
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write additional notes, patterns, complexity tips..."
            className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
          />
          <button
            type="submit"
            className="self-end rounded-lg bg-zinc-950 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
          >
            Save
          </button>
        </div>
      </form>
      {error && <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

function SubtaskNode({
  task,
  depth = 0,
  childrenMap,
  taskMap,
  activeTimer,
  timerElapsedSeconds,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onStopTimer,
  onOpenTask,
  onCreateTask,
  onUpdateTask,
  onArchiveTask,
  onDeleteTask,
  onCreateSource,
  onUpdateSource,
  onDeleteSource,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
}) {
  const children = childrenMap.get(task.id) || [];
  const stat = computeSubtreeStats(task.id, childrenMap, taskMap);
  const [expanded, setExpanded] = useState(true);
  const [showSources, setShowSources] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showAddChild, setShowAddChild] = useState(false);
  const [childTitle, setChildTitle] = useState('');

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editDesc, setEditDesc] = useState(task.description || '');

  async function handleAddChild(e) {
    e.preventDefault();
    if (!childTitle.trim()) return;
    await onCreateTask({
      parentId: task.id,
      title: childTitle.trim(),
      category: task.category,
    });
    setChildTitle('');
    setShowAddChild(false);
    setExpanded(true);
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editTitle.trim()) return;
    await onUpdateTask(task.id, {
      title: editTitle.trim(),
      description: editDesc.trim(),
    });
    setEditing(false);
  }

  const isDone = stat.totalDescendants > 0 ? stat.pct === 100 : task.completed;

  return (
    <div className={depth > 0 ? 'border-l-2 border-zinc-200 pl-3.5 dark:border-zinc-800' : ''}>
      <div
        className={`rounded-xl border p-3.5 ${
          isDone
            ? 'border-red-500/40 bg-red-50/80 dark:bg-[#171012]'
            : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111114]'
        }`}
      >
        {editing ? (
          <form onSubmit={handleSaveEdit} className="space-y-2">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-bold dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <input
              type="text"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              placeholder="Optional description"
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] dark:border-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white"
              >
                <Save className="h-3 w-3" /> Save
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                {children.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    className="mt-0.5 text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                    title={expanded ? 'Collapse subtasks' : 'Expand subtasks'}
                  >
                    {expanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onUpdateTask(task.id, { completed: !task.completed })}
                  className={`mt-0.5 shrink-0 ${
                    isDone ? 'text-red-600 dark:text-red-500' : 'text-zinc-400 hover:text-red-600'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenTask(task.id)}
                      className={`text-left text-sm font-bold hover:text-red-600 dark:hover:text-red-400 ${
                        isDone
                          ? 'line-through text-zinc-500'
                          : 'text-zinc-950 dark:text-white'
                      }`}
                    >
                      {task.title}
                    </button>
                    {children.length > 0 && (
                      <span className="font-mono-num rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {stat.doneDescendants}/{stat.totalDescendants} · {stat.pct}%
                      </span>
                    )}
                  </div>
                  {task.description && (
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {task.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <TaskTimerButton
                  scope="internship"
                  targetId={task.id}
                  investedSeconds={stat.totalSeconds}
                  activeTimer={activeTimer}
                  timerElapsedSeconds={timerElapsedSeconds}
                  onStartTimer={onStartTimer}
                  onPauseTimer={onPauseTimer}
                  onResumeTimer={onResumeTimer}
                  onStopTimer={onStopTimer}
                />

                <button
                  type="button"
                  onClick={() => setShowSources((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    showSources
                      ? 'border-red-600 bg-red-600 text-white'
                      : 'border-zinc-200 text-zinc-600 hover:border-red-500 dark:border-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  <Link2 className="h-3 w-3" />
                  <span>Sources ({task.sources.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowNotes((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    showNotes
                      ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                      : 'border-zinc-200 text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  <FileText className="h-3 w-3" />
                  <span>Notes ({task.taskNotes.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAddChild((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-300"
                >
                  <Plus className="h-3 w-3" />
                  <span>Subtask</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditTitle(task.title);
                    setEditDesc(task.description || '');
                    setEditing(true);
                  }}
                  title="Edit subtask"
                  className="rounded p-1 text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {onArchiveTask && (
                  <button
                    type="button"
                    onClick={() => onArchiveTask(task.id)}
                    title="Archive subtask (preserves sources & notes)"
                    className="rounded p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  title="Delete subtask"
                  className="rounded p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {showSources && (
              <SourcesDropdownPanel
                task={task}
                onCreateSource={onCreateSource}
                onUpdateSource={onUpdateSource}
                onDeleteSource={onDeleteSource}
              />
            )}

            {showNotes && (
              <NotesDropdownPanel
                task={task}
                onCreateNote={onCreateNote}
                onUpdateNote={onUpdateNote}
                onDeleteNote={onDeleteNote}
              />
            )}

            {showAddChild && (
              <form onSubmit={handleAddChild} className="mt-2.5 flex gap-1.5">
                <input
                  type="text"
                  value={childTitle}
                  onChange={(e) => setChildTitle(e.target.value)}
                  placeholder={`New subtask under "${task.title}"...`}
                  className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500"
                >
                  Add
                </button>
              </form>
            )}
          </>
        )}
      </div>

      {/* Recursive Children */}
      {expanded && children.length > 0 && (
        <div className="mt-2 space-y-2">
          {children.map((child) => (
            <SubtaskNode
              key={child.id}
              task={child}
              depth={depth + 1}
              childrenMap={childrenMap}
              taskMap={taskMap}
              activeTimer={activeTimer}
              timerElapsedSeconds={timerElapsedSeconds}
              onStartTimer={onStartTimer}
              onPauseTimer={onPauseTimer}
              onResumeTimer={onResumeTimer}
              onStopTimer={onStopTimer}
              onOpenTask={onOpenTask}
              onCreateTask={onCreateTask}
              onUpdateTask={onUpdateTask}
              onArchiveTask={onArchiveTask}
              onDeleteTask={onDeleteTask}
              onCreateSource={onCreateSource}
              onUpdateSource={onUpdateSource}
              onDeleteSource={onDeleteSource}
              onCreateNote={onCreateNote}
              onUpdateNote={onUpdateNote}
              onDeleteNote={onDeleteNote}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function InternshipTaskPage({
  taskId,
  internship,
  activeTimer,
  timerElapsedSeconds,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onStopTimer,
  onBack,
  onOpenTask,
  onCreateTask,
  onUpdateTask,
  onArchiveTask,
  onDeleteTask,
  onCreateSource,
  onUpdateSource,
  onDeleteSource,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
}) {
  const tasks = (internship?.tasks || []).filter((t) => !t.archived);

  const { taskMap, childrenMap } = useMemo(() => {
    const tMap = new Map(tasks.map((t) => [t.id, t]));
    const cMap = new Map();
    for (const t of tasks) {
      if (t.parentId) {
        if (!cMap.has(t.parentId)) cMap.set(t.parentId, []);
        cMap.get(t.parentId).push(t);
      }
    }
    return { taskMap: tMap, childrenMap: cMap };
  }, [tasks]);

  const currentTask = taskMap.get(taskId) || null;

  // Build parent breadcrumb chain
  const breadcrumbs = useMemo(() => {
    const chain = [];
    let cur = currentTask;
    while (cur && cur.parentId) {
      const parent = taskMap.get(cur.parentId);
      if (!parent) break;
      chain.unshift(parent);
      cur = parent;
    }
    return chain;
  }, [currentTask, taskMap]);

  const [newSubTitle, setNewSubTitle] = useState('');
  const [newSubDesc, setNewSubDesc] = useState('');
  const [showRootSources, setShowRootSources] = useState(true);
  const [showRootNotes, setShowRootNotes] = useState(true);
  const [editingRoot, setEditingRoot] = useState(false);
  const [rootTitle, setRootTitle] = useState('');
  const [rootDesc, setRootDesc] = useState('');

  if (!currentTask) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-zinc-500">Internship track not found.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
        >
          Back to Internship
        </button>
      </div>
    );
  }

  const stat = computeSubtreeStats(currentTask.id, childrenMap, taskMap);
  const directSubtasks = childrenMap.get(currentTask.id) || [];
  const isDone = stat.totalDescendants > 0 ? stat.pct === 100 : currentTask.completed;

  async function handleAddSubtask(e) {
    e.preventDefault();
    if (!newSubTitle.trim()) return;
    await onCreateTask({
      parentId: currentTask.id,
      title: newSubTitle.trim(),
      description: newSubDesc.trim(),
      category: currentTask.category,
    });
    setNewSubTitle('');
    setNewSubDesc('');
  }

  async function handleSaveRootEdit(e) {
    e.preventDefault();
    if (!rootTitle.trim()) return;
    await onUpdateTask(currentTask.id, {
      title: rootTitle.trim(),
      description: rootDesc.trim(),
    });
    setEditingRoot(false);
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 font-semibold text-zinc-800 hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Internship</span>
          </button>

          {breadcrumbs.map((anc) => (
            <React.Fragment key={anc.id}>
              <span className="text-zinc-400">/</span>
              <button
                type="button"
                onClick={() => onOpenTask(anc.id)}
                className="font-semibold text-zinc-600 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400"
              >
                {anc.title}
              </button>
            </React.Fragment>
          ))}
        </div>

        <button
          type="button"
          onClick={async () => {
            await onDeleteTask(currentTask.id);
            onBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-500 hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete Track</span>
        </button>
      </div>

      {/* Parent Task Header */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-[#111114]">
        {editingRoot ? (
          <form onSubmit={handleSaveRootEdit} className="space-y-2.5">
            <input
              type="text"
              value={rootTitle}
              onChange={(e) => setRootTitle(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm font-bold dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <textarea
              rows={2}
              value={rootDesc}
              onChange={(e) => setRootDesc(e.target.value)}
              placeholder="Track description"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRoot(false)}
                className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs dark:border-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white"
              >
                <Save className="h-3.5 w-3.5" /> Save
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTask(currentTask.id, { completed: !currentTask.completed })
                  }
                  className={`mt-1 shrink-0 ${
                    isDone ? 'text-red-600 dark:text-red-500' : 'text-zinc-400 hover:text-red-600'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-6 w-6" />
                  ) : (
                    <Circle className="h-6 w-6" />
                  )}
                </button>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      {currentTask.category}
                    </span>
                    <span className="font-mono-num text-zinc-500 dark:text-zinc-400">
                      {stat.totalDescendants > 0
                        ? `${stat.doneDescendants}/${stat.totalDescendants} subtasks done`
                        : isDone
                          ? 'Completed'
                          : 'In Progress'}
                    </span>
                    <span className="font-mono-num font-bold text-red-600 dark:text-red-400">
                      {stat.pct}%
                    </span>
                  </div>
                  <h1 className="mt-1 text-xl font-extrabold text-zinc-950 dark:text-white">
                    {currentTask.title}
                  </h1>
                  {currentTask.description && (
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {currentTask.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <TaskTimerButton
                  scope="internship"
                  targetId={currentTask.id}
                  investedSeconds={stat.totalSeconds}
                  activeTimer={activeTimer}
                  timerElapsedSeconds={timerElapsedSeconds}
                  onStartTimer={onStartTimer}
                  onPauseTimer={onPauseTimer}
                  onResumeTimer={onResumeTimer}
                  onStopTimer={onStopTimer}
                />

                <button
                  type="button"
                  onClick={() => setShowRootSources((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    showRootSources
                      ? 'border-red-600 bg-red-600 text-white'
                      : 'border-zinc-200 text-zinc-700 dark:border-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Sources ({currentTask.sources.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowRootNotes((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    showRootNotes
                      ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                      : 'border-zinc-200 text-zinc-700 dark:border-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Notes ({currentTask.taskNotes.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRootTitle(currentTask.title);
                    setRootDesc(currentTask.description || '');
                    setEditingRoot(true);
                  }}
                  title="Edit track"
                  className="rounded-xl border border-zinc-200 p-2 text-zinc-500 hover:text-zinc-950 dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {onArchiveTask && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onArchiveTask(currentTask.id);
                      onBack?.();
                    }}
                    title="Archive track & all subtasks (keeps sources & notes forever)"
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-red-500 dark:hover:text-red-400"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>Archive</span>
                  </button>
                )}
              </div>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full bg-red-600 transition-all duration-300 dark:bg-red-500"
                style={{ width: `${stat.pct}%` }}
              />
            </div>

            {(showRootSources || showRootNotes) && (
              <div className="grid gap-4 lg:grid-cols-2">
                {showRootSources && (
                  <SourcesDropdownPanel
                    task={currentTask}
                    onCreateSource={onCreateSource}
                    onUpdateSource={onUpdateSource}
                    onDeleteSource={onDeleteSource}
                  />
                )}
                {showRootNotes && (
                  <NotesDropdownPanel
                    task={currentTask}
                    onCreateNote={onCreateNote}
                    onUpdateNote={onUpdateNote}
                    onDeleteNote={onDeleteNote}
                  />
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* Subtasks Tree Workspace */}
      <section className="space-y-4">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3 dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center gap-2">
            <FolderTree className="h-4 w-4 text-red-600 dark:text-red-500" />
            <h2 className="text-sm font-extrabold text-zinc-950 dark:text-white">
              Subtasks & Nested Plan ({directSubtasks.length})
            </h2>
          </div>

          <form onSubmit={handleAddSubtask} className="grid gap-2 sm:grid-cols-12">
            <input
              type="text"
              value={newSubTitle}
              onChange={(e) => setNewSubTitle(e.target.value)}
              placeholder={`Add subtask under ${currentTask.title} (e.g. Trees & Graphs, DP)...`}
              className="sm:col-span-5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <input
              type="text"
              value={newSubDesc}
              onChange={(e) => setNewSubDesc(e.target.value)}
              placeholder="Optional description..."
              className="sm:col-span-5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Subtask</span>
            </button>
          </form>
        </div>

        {directSubtasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-white/60 px-6 py-12 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#111114]/50 dark:text-zinc-400">
            No subtasks yet — add one above if you want to break {currentTask.title} down into topics and sub-subtasks.
          </div>
        ) : (
          <div className="space-y-3">
            {directSubtasks.map((sub) => (
              <SubtaskNode
                key={sub.id}
                task={sub}
                depth={0}
                childrenMap={childrenMap}
                taskMap={taskMap}
                activeTimer={activeTimer}
                timerElapsedSeconds={timerElapsedSeconds}
                onStartTimer={onStartTimer}
                onPauseTimer={onPauseTimer}
                onResumeTimer={onResumeTimer}
                onStopTimer={onStopTimer}
                onOpenTask={onOpenTask}
                onCreateTask={onCreateTask}
                onUpdateTask={onUpdateTask}
                onArchiveTask={onArchiveTask}
                onDeleteTask={onDeleteTask}
                onCreateSource={onCreateSource}
                onUpdateSource={onUpdateSource}
                onDeleteSource={onDeleteSource}
                onCreateNote={onCreateNote}
                onUpdateNote={onUpdateNote}
                onDeleteNote={onDeleteNote}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
