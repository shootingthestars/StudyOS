import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Save,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Calendar,
  Flag,
  GripVertical,
  Archive,
} from 'lucide-react';
import { TaskTimerButton } from './TaskTimerButton.jsx';

const COLUMNS = [
  {
    id: 'planned',
    title: 'Planned',
    subtitle: 'Queued for upcoming sessions',
  },
  {
    id: 'active',
    title: 'Active',
    subtitle: 'In progress right now',
  },
  {
    id: 'done',
    title: 'Done',
    subtitle: 'Completed tasks',
  },
];

const PRIORITY_STYLES = {
  high: 'bg-red-600 text-white',
  medium: 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950',
  low: 'border border-zinc-300 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300',
};

export function TasksPage({
  tasks,
  activeTimer,
  timerElapsedSeconds,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onStopTimer,
  onCreateTask,
  onUpdateTask,
  onArchiveTask,
  onDeleteTask,
  onClearDone,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('active');
  const [priority, setPriority] = useState('medium');
  const [tag, setTag] = useState('Study');
  const [dueDate, setDueDate] = useState('');
  const [createReminder, setCreateReminder] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const [sectionFocus, setSectionFocus] = useState('all'); // 'all' | 'active' | 'planned'
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [dragTaskId, setDragTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  // Edit task
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPriority, setEditPriority] = useState('medium');
  const [editTag, setEditTag] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editStatus, setEditStatus] = useState('planned');

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.archived) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          (t.tag || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tasks, search, priorityFilter]);

  const tasksByCol = useMemo(() => {
    const grouped = { planned: [], active: [], done: [] };
    for (const t of filteredTasks) {
      if (grouped[t.status]) grouped[t.status].push(t);
    }
    return grouped;
  }, [filteredTasks]);

  const visibleColumns = useMemo(() => {
    if (sectionFocus === 'active') return COLUMNS.filter((c) => c.id === 'active');
    if (sectionFocus === 'planned') return COLUMNS.filter((c) => c.id === 'planned');
    return COLUMNS;
  }, [sectionFocus]);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Enter a task title.');
      return;
    }
    setCreating(true);
    try {
      await onCreateTask({
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        tag: tag.trim() || 'General',
        dueDate: dueDate || null,
        createDeadlineReminder: Boolean(createReminder && dueDate),
      });
      setTitle('');
      setDescription('');
      setDueDate('');
      setCreateReminder(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEdit(id) {
    if (!editTitle.trim()) return;
    await onUpdateTask(id, {
      title: editTitle.trim(),
      description: editDesc.trim(),
      priority: editPriority,
      tag: editTag.trim() || 'General',
      dueDate: editDueDate || null,
      status: editStatus,
    });
    setEditingId(null);
  }

  async function handleDrop(colId) {
    setDragOverCol(null);
    if (!dragTaskId) return;
    const task = tasks.find((t) => t.id === dragTaskId);
    setDragTaskId(null);
    if (task && task.status !== colId) {
      await onUpdateTask(task.id, { status: colId });
    }
  }

  return (
    <div className="space-y-6">
      {/* Create Task Bar */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-extrabold text-zinc-950 dark:text-white sm:text-lg">
              Tasks Kanban Board
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Organize Active and Planned tasks — drag cards between columns or use quick move buttons.
            </p>
          </div>
          <div className="flex items-center gap-2 font-mono-num text-xs">
            <span className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 font-bold text-red-600 dark:text-red-400">
              {tasks.filter((t) => t.status === 'active').length} Active
            </span>
            <span className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
              {tasks.filter((t) => t.status === 'planned').length} Planned
            </span>
          </div>
        </div>

        <form onSubmit={handleCreate} className="mt-4 space-y-2.5">
          <div className="grid gap-2 sm:grid-cols-12">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="New task title..."
              className="sm:col-span-4 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Task section"
              className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs font-semibold text-zinc-800 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <option value="active">Active</option>
              <option value="planned">Planned</option>
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              aria-label="Task priority"
              className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs font-semibold text-zinc-800 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
            <input
              type="text"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="Tag (e.g. Sem 3)"
              className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <button
              type="submit"
              disabled={creating}
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-red-500 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description or notes..."
              className="min-w-[200px] flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              aria-label="Due date"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono-num text-xs text-zinc-800 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            />
            {dueDate && (
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={createReminder}
                  onChange={(e) => setCreateReminder(e.target.checked)}
                  className="h-3.5 w-3.5 accent-red-600"
                />
                <span>Also add Calendar Deadline Reminder</span>
              </label>
            )}
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        </form>
      </section>

      {/* Filter & Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All Columns (Kanban)' },
            { id: 'active', label: 'Active Focus' },
            { id: 'planned', label: 'Planned Queue' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionFocus(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                sectionFocus === tab.id
                  ? 'bg-red-600 text-white'
                  : 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks..."
              className="w-44 rounded-xl border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-[#111114] dark:text-white"
            />
          </div>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
            className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-700 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-200"
          >
            <option value="all">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Kanban Columns */}
      <div
        className={`grid gap-4 ${
          visibleColumns.length === 1 ? 'grid-cols-1 max-w-2xl' : 'lg:grid-cols-3'
        }`}
      >
        {visibleColumns.map((col) => {
          const items = tasksByCol[col.id] || [];
          const isDropTarget = dragOverCol === col.id;
          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(col.id);
              }}
              onDragLeave={() => setDragOverCol(null)}
              onDrop={() => handleDrop(col.id)}
              className={`flex min-h-[340px] flex-col rounded-2xl border p-4 transition ${
                isDropTarget
                  ? 'border-red-600 bg-red-500/[0.06]'
                  : col.id === 'active'
                    ? 'border-red-500/35 bg-white dark:bg-[#111114]'
                    : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111114]'
              }`}
            >
              <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                      {col.title}
                    </h2>
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono-num text-[11px] font-bold ${
                        col.id === 'active'
                          ? 'bg-red-600 text-white'
                          : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {items.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{col.subtitle}</p>
                </div>

                {col.id === 'done' && items.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearDone}
                    className="text-[11px] font-semibold text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                  >
                    Clear Done
                  </button>
                )}
              </div>

              <div className="mt-3 flex-1 space-y-2.5">
                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-400 dark:border-zinc-800">
                    Drop tasks here or click move arrows
                  </div>
                ) : (
                  items.map((task) => {
                    const isEditing = editingId === task.id;
                    return (
                      <div
                        key={task.id}
                        draggable={!isEditing}
                        onDragStart={() => setDragTaskId(task.id)}
                        onDragEnd={() => {
                          setDragTaskId(null);
                          setDragOverCol(null);
                        }}
                        className={`rounded-xl border p-3.5 text-xs transition ${
                          task.status === 'done'
                            ? 'border-zinc-200 bg-zinc-50/70 opacity-75 dark:border-zinc-800 dark:bg-zinc-950/40'
                            : 'border-zinc-200 bg-zinc-50/70 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950/70 dark:hover:border-zinc-600'
                        }`}
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                            />
                            <textarea
                              rows={2}
                              value={editDesc}
                              onChange={(e) => setEditDesc(e.target.value)}
                              placeholder="Description"
                              className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                            />
                            <div className="grid grid-cols-2 gap-1.5">
                              <select
                                value={editStatus}
                                onChange={(e) => setEditStatus(e.target.value)}
                                className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                              >
                                <option value="planned">Planned</option>
                                <option value="active">Active</option>
                                <option value="done">Done</option>
                              </select>
                              <select
                                value={editPriority}
                                onChange={(e) => setEditPriority(e.target.value)}
                                className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                              >
                                <option value="high">High</option>
                                <option value="medium">Medium</option>
                                <option value="low">Low</option>
                              </select>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="text"
                                value={editTag}
                                onChange={(e) => setEditTag(e.target.value)}
                                placeholder="Tag"
                                className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                              />
                              <input
                                type="date"
                                value={editDueDate}
                                onChange={(e) => setEditDueDate(e.target.value)}
                                className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                              />
                            </div>
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] dark:border-zinc-800"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(task.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white"
                              >
                                <Save className="h-3 w-3" /> Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <GripVertical className="h-3.5 w-3.5 cursor-grab text-zinc-400" />
                                <span
                                  className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                    PRIORITY_STYLES[task.priority]
                                  }`}
                                >
                                  <Flag className="h-2.5 w-2.5" />
                                  {task.priority}
                                </span>
                                <span className="rounded bg-zinc-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                  {task.tag}
                                </span>
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(task.id);
                                    setEditTitle(task.title);
                                    setEditDesc(task.description || '');
                                    setEditPriority(task.priority);
                                    setEditTag(task.tag || '');
                                    setEditDueDate(task.dueDate || '');
                                    setEditStatus(task.status);
                                  }}
                                  title="Edit task"
                                  className="rounded p-1 text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(task.id)}
                                  title="Delete task"
                                  className="rounded p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>

                            <div>
                              <h3
                                className={`text-sm font-bold leading-snug ${
                                  task.status === 'done'
                                    ? 'line-through text-zinc-500'
                                    : 'text-zinc-950 dark:text-white'
                                }`}
                              >
                                {task.title}
                              </h3>
                              {task.description && (
                                <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                                  {task.description}
                                </p>
                              )}
                              {task.dueDate && (
                                <div className="mt-1.5 inline-flex items-center gap-1 font-mono-num text-[11px] text-red-600 dark:text-red-400">
                                  <Calendar className="h-3 w-3" />
                                  Due {task.dueDate}
                                </div>
                              )}
                            </div>

                            {/* Task Live Timer */}
                            <div className="flex items-center justify-between gap-2">
                              <TaskTimerButton
                                scope="task"
                                targetId={task.id}
                                investedSeconds={task.timeSpentSeconds || 0}
                                activeTimer={activeTimer}
                                timerElapsedSeconds={timerElapsedSeconds}
                                onStartTimer={onStartTimer}
                                onPauseTimer={onPauseTimer}
                                onResumeTimer={onResumeTimer}
                                onStopTimer={onStopTimer}
                              />
                            </div>

                            {/* Quick Column Transitions */}
                            <div className="flex flex-wrap items-center gap-1.5 border-t border-zinc-200/80 pt-2 dark:border-zinc-800/80">
                              {task.status !== 'planned' && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateTask(task.id, { status: 'planned' })}
                                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-semibold text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:text-zinc-300"
                                >
                                  <ArrowLeft className="h-3 w-3" />
                                  Planned
                                </button>
                              )}
                              {task.status !== 'active' && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateTask(task.id, { status: 'active' })}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-600 hover:text-white dark:text-red-400"
                                >
                                  {task.status === 'planned' ? (
                                    <>
                                      Active <ArrowRight className="h-3 w-3" />
                                    </>
                                  ) : (
                                    <>
                                      <ArrowLeft className="h-3 w-3" /> Active
                                    </>
                                  )}
                                </button>
                              )}
                              {task.status !== 'done' && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateTask(task.id, { status: 'done' })}
                                  className="ml-auto inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Done
                                </button>
                              )}
                              {onArchiveTask && (
                                <button
                                  type="button"
                                  onClick={() => onArchiveTask(task.id)}
                                  title="Archive task (stored permanently in Archive Vault)"
                                  className={`${
                                    task.status === 'done'
                                      ? 'ml-auto bg-zinc-950 text-white hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white'
                                      : 'border border-zinc-200 text-zinc-600 hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-red-500 dark:hover:text-red-400'
                                  } inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold`}
                                >
                                  <Archive className="h-3 w-3" />
                                  Archive
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
