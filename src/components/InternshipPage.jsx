import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Plus,
  Trash2,
  Pencil,
  Save,
  ArrowRight,
  CheckCircle2,
  Circle,
  Link2,
  FileText,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Archive,
} from 'lucide-react';
import { toLocalDateKey } from '../lib/reminders.js';
import { TaskTimerButton } from './TaskTimerButton.jsx';

const PREP_CATEGORIES = ['DSA', 'Development', 'System Design', 'Projects', 'CS Core', 'Applications', 'Prep'];

function getCurrentWeekDefaults() {
  const now = new Date();
  const day = now.getDay(); // 0 Sun..6 Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(now);
  mon.setDate(now.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);

  const fmt = (d) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return {
    weekStart: toLocalDateKey(mon),
    weekLabel: `Week of ${fmt(mon)} – ${fmt(sun)}`,
  };
}

export function computeSubtreeStats(rootId, childrenMap, taskMap) {
  const directChildren = childrenMap.get(rootId) || [];
  if (directChildren.length === 0) {
    const t = taskMap.get(rootId);
    return {
      totalDescendants: 0,
      doneDescendants: 0,
      pct: t?.completed ? 100 : 0,
      totalSources: t?.sources?.length || 0,
      totalNotes: t?.taskNotes?.length || 0,
      totalSeconds: t?.timeSpentSeconds || 0,
    };
  }

  let totalDescendants = 0;
  let doneDescendants = 0;
  let totalSources = taskMap.get(rootId)?.sources?.length || 0;
  let totalNotes = taskMap.get(rootId)?.taskNotes?.length || 0;
  let totalSeconds = taskMap.get(rootId)?.timeSpentSeconds || 0;

  function walk(nodeId) {
    const kids = childrenMap.get(nodeId) || [];
    for (const k of kids) {
      totalDescendants++;
      if (k.completed) doneDescendants++;
      totalSources += k.sources?.length || 0;
      totalNotes += k.taskNotes?.length || 0;
      totalSeconds += k.timeSpentSeconds || 0;
      walk(k.id);
    }
  }
  walk(rootId);

  return {
    totalDescendants,
    doneDescendants,
    pct: totalDescendants > 0 ? Math.round((doneDescendants / totalDescendants) * 100) : 0,
    totalSources,
    totalNotes,
    totalSeconds,
  };
}

function WeeklyPlanCard({
  plan,
  onUpdatePlan,
  onDeletePlan,
  onAddGoal,
  onToggleGoal,
  onDeleteGoal,
}) {
  const [sliderPct, setSliderPct] = useState(plan.progressPct || 0);
  const [newGoal, setNewGoal] = useState('');
  const [editing, setEditing] = useState(false);
  const [editLabel, setEditLabel] = useState(plan.weekLabel);
  const [editGoalSummary, setEditGoalSummary] = useState(plan.goalSummary || '');
  const [editNotes, setEditNotes] = useState(plan.notes || '');
  const sliderTimerRef = useRef(null);

  useEffect(() => {
    setSliderPct(plan.progressPct || 0);
  }, [plan.id, plan.progressPct]);

  useEffect(() => {
    return () => {
      if (sliderTimerRef.current) clearTimeout(sliderTimerRef.current);
    };
  }, []);

  const hasChecklist = plan.goalsTotal > 0;

  function scheduleSliderSave(val) {
    if (sliderTimerRef.current) clearTimeout(sliderTimerRef.current);
    sliderTimerRef.current = setTimeout(() => {
      onUpdatePlan(plan.id, { progressPct: val });
    }, 240);
  }

  function commitSliderNow(val) {
    if (sliderTimerRef.current) {
      clearTimeout(sliderTimerRef.current);
      sliderTimerRef.current = null;
    }
    onUpdatePlan(plan.id, { progressPct: val });
  }

  async function handleSaveEdit() {
    await onUpdatePlan(plan.id, {
      weekLabel: editLabel.trim() || plan.weekLabel,
      goalSummary: editGoalSummary.trim(),
      notes: editNotes.trim(),
    });
    setEditing(false);
  }

  async function handleAddGoalSubmit(e) {
    e.preventDefault();
    if (!newGoal.trim()) return;
    await onAddGoal(plan.id, newGoal.trim());
    setNewGoal('');
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-xs space-y-3 dark:border-zinc-800 dark:bg-zinc-950/60">
      {editing ? (
        <div className="space-y-2">
          <input
            type="text"
            value={editLabel}
            onChange={(e) => setEditLabel(e.target.value)}
            placeholder="Week title"
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
          />
          <textarea
            rows={2}
            value={editGoalSummary}
            onChange={(e) => setEditGoalSummary(e.target.value)}
            placeholder="What do you plan to achieve this week?"
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
          />
          <textarea
            rows={2}
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="Additional weekly notes..."
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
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
              type="button"
              onClick={handleSaveEdit}
              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              <Save className="h-3 w-3" /> Save
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                <CalendarRange className="h-3 w-3" />
                <span>{plan.weekLabel}</span>
              </div>
              {plan.goalSummary && (
                <p className="mt-1 whitespace-pre-wrap text-sm font-bold leading-snug text-zinc-950 dark:text-white">
                  {plan.goalSummary}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setEditLabel(plan.weekLabel);
                  setEditGoalSummary(plan.goalSummary || '');
                  setEditNotes(plan.notes || '');
                  setEditing(true);
                }}
                title="Edit weekly plan"
                className="rounded p-1 text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeletePlan(plan.id)}
                title="Delete weekly plan"
                className="rounded p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Weekly Progress Bar / Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-zinc-600 dark:text-zinc-400">
                {hasChecklist
                  ? `${plan.goalsCompleted}/${plan.goalsTotal} targets achieved`
                  : 'Weekly Progress'}
              </span>
              <span className="font-mono-num font-bold text-red-600 dark:text-red-400">
                {hasChecklist ? plan.progressPct : sliderPct}%
              </span>
            </div>

            {hasChecklist ? (
              <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className="h-full bg-red-600 transition-all duration-300 dark:bg-red-500"
                  style={{ width: `${plan.progressPct}%` }}
                />
              </div>
            ) : (
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={sliderPct}
                aria-label={`Weekly progress for ${plan.weekLabel}`}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setSliderPct(val);
                  scheduleSliderSave(val);
                }}
                onMouseUp={(e) => commitSliderNow(Number(e.currentTarget.value))}
                onTouchEnd={(e) => commitSliderNow(Number(e.currentTarget.value))}
                className={`quest-slider ${sliderPct === 100 ? 'completed' : ''}`}
                style={{
                  background: `linear-gradient(to right, #DC2626 ${sliderPct}%, var(--lq-track) ${sliderPct}%)`,
                }}
              />
            )}
          </div>

          {/* Weekly Milestone Checklist */}
          {plan.goals.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {plan.goals.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <button
                    type="button"
                    onClick={() => onToggleGoal(g.id, !g.completed)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {g.completed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-500" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    )}
                    <span
                      className={`truncate ${
                        g.completed
                          ? 'line-through text-zinc-500'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {g.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(g.id)}
                    className="text-zinc-400 hover:text-red-600"
                    title="Remove target"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add Weekly Milestone Input */}
          <form onSubmit={handleAddGoalSubmit} className="flex gap-1.5">
            <input
              type="text"
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
              placeholder="+ Add weekly milestone..."
              className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
            <button
              type="submit"
              className="rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-600 dark:bg-zinc-800 dark:hover:bg-red-600"
            >
              Add
            </button>
          </form>

          {plan.notes && (
            <p className="rounded-lg border border-zinc-200/80 bg-white/80 p-2 text-[11px] whitespace-pre-wrap text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
              {plan.notes}
            </p>
          )}
        </>
      )}
    </div>
  );
}

export function InternshipPage({
  internship,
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
  onDeleteSource,
  onCreateWeeklyPlan,
  onUpdateWeeklyPlan,
  onDeleteWeeklyPlan,
  onAddWeeklyGoal,
  onToggleWeeklyGoal,
  onDeleteWeeklyGoal,
}) {
  const tasks = (internship?.tasks || []).filter((t) => !t.archived);
  const weeklyPlans = internship?.weeklyPlans || [];

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('DSA');
  const [description, setDescription] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);

  // Quick source dropdown state per parent card
  const [openSourcesFor, setOpenSourcesFor] = useState({});
  const [quickSourceUrl, setQuickSourceUrl] = useState('');
  const [quickSourceTitle, setQuickSourceTitle] = useState('');

  // Weekly Planner Create Form
  const defaults = useMemo(() => getCurrentWeekDefaults(), []);
  const [showWeekForm, setShowWeekForm] = useState(false);
  const [weekLabel, setWeekLabel] = useState(defaults.weekLabel);
  const [weekStart, setWeekStart] = useState(defaults.weekStart);
  const [goalSummary, setGoalSummary] = useState('');
  const [weekGoalsText, setWeekGoalsText] = useState('');
  const [weekNotes, setWeekNotes] = useState('');

  const { parentTasks, childrenMap, taskMap } = useMemo(() => {
    const tMap = new Map(tasks.map((t) => [t.id, t]));
    const cMap = new Map();
    const parents = [];
    for (const t of tasks) {
      if (!t.parentId) {
        parents.push(t);
      } else {
        if (!cMap.has(t.parentId)) cMap.set(t.parentId, []);
        cMap.get(t.parentId).push(t);
      }
    }
    return { parentTasks: parents, childrenMap: cMap, taskMap: tMap };
  }, [tasks]);

  async function handleCreateParentTask(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreatingTask(true);
    try {
      await onCreateTask({
        title: title.trim(),
        category,
        description: description.trim(),
        parentId: null,
      });
      setTitle('');
      setDescription('');
    } finally {
      setCreatingTask(false);
    }
  }

  async function handleQuickAddSource(taskId) {
    if (!quickSourceUrl.trim()) return;
    await onCreateSource(taskId, {
      url: quickSourceUrl.trim(),
      title: quickSourceTitle.trim(),
      kind: 'Link',
    });
    setQuickSourceUrl('');
    setQuickSourceTitle('');
  }

  async function handleCreateWeekSubmit(e) {
    e.preventDefault();
    const goals = weekGoalsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    await onCreateWeeklyPlan({
      weekStart,
      weekLabel: weekLabel.trim() || defaults.weekLabel,
      goalSummary: goalSummary.trim(),
      notes: weekNotes.trim(),
      goals,
    });
    setGoalSummary('');
    setWeekGoalsText('');
    setWeekNotes('');
    setShowWeekForm(false);
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-zinc-950 dark:text-white sm:text-lg">
                Internship Prep & Weekly Planner
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Create tracks like DSA or System Design, click any task to open its own workspace with nested subtasks, source links, and notes.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono-num text-xs">
            <span className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
              {parentTasks.length} Track(s)
            </span>
            <span className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 font-bold text-red-600 dark:text-red-400">
              {weeklyPlans.length} Week Plan(s)
            </span>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Parent Tasks / Tracks */}
        <section className="lg:col-span-7 space-y-4">
          {/* Add Track Form */}
          <form
            onSubmit={handleCreateParentTask}
            className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-2.5 dark:border-zinc-800 dark:bg-[#111114]"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              New Internship Track / Task
            </div>
            <div className="grid gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. DSA, System Design, Resume & Applications..."
                className="sm:col-span-6 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Track category"
                className="sm:col-span-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs font-semibold text-zinc-800 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
              >
                {PREP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={creatingTask}
                className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-red-500 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>Add Track</span>
              </button>
            </div>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description or goal for this track..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
          </form>

          {/* Tracks List */}
          {parentTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-200 bg-white/60 px-6 py-14 text-center dark:border-zinc-800 dark:bg-[#111114]/50">
              <Briefcase className="mx-auto h-7 w-7 text-red-600 dark:text-red-500" />
              <h3 className="mt-3 text-sm font-bold text-zinc-950 dark:text-white">
                No internship tracks added yet
              </h3>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Add a parent task like <strong>DSA</strong> above, then click it to plan subtasks, sources, and notes.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {parentTasks.map((task) => {
                const stat = computeSubtreeStats(task.id, childrenMap, taskMap);
                const sourcesOpen = Boolean(openSourcesFor[task.id]);
                const isDone =
                  stat.totalDescendants > 0
                    ? stat.pct === 100
                    : task.completed;

                return (
                  <div
                    key={task.id}
                    className={`rounded-2xl border bg-white p-4 transition dark:bg-[#111114] ${
                      isDone
                        ? 'border-red-500/40'
                        : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTask(task.id, { completed: !task.completed })
                          }
                          title={task.completed ? 'Mark incomplete' : 'Mark complete'}
                          className={`mt-0.5 shrink-0 ${
                            isDone
                              ? 'text-red-600 dark:text-red-500'
                              : 'text-zinc-400 hover:text-red-600'
                          }`}
                        >
                          {isDone ? (
                            <CheckCircle2 className="h-5 w-5" />
                          ) : (
                            <Circle className="h-5 w-5" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-zinc-950 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white dark:bg-white dark:text-zinc-950">
                              {task.category}
                            </span>
                            {stat.totalDescendants > 0 && (
                              <span className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                                {stat.doneDescendants}/{stat.totalDescendants} subtasks
                              </span>
                            )}
                            <span className="font-mono-num text-[11px] font-bold text-red-600 dark:text-red-400">
                              {stat.pct}%
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => onOpenTask(task.id)}
                            className="mt-1 block text-left text-base font-extrabold text-zinc-950 transition hover:text-red-600 dark:text-white dark:hover:text-red-400"
                          >
                            {task.title}
                          </button>

                          {task.description && (
                            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                              {task.description}
                            </p>
                          )}

                          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                            <div
                              className="h-full bg-red-600 transition-all duration-300 dark:bg-red-500"
                              style={{ width: `${stat.pct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {onArchiveTask && (
                          <button
                            type="button"
                            onClick={() => onArchiveTask(task.id)}
                            title="Archive track & all subtasks (keeps sources and notes forever)"
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-semibold text-zinc-600 transition hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-red-500 dark:hover:text-red-400"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Archive</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          title="Delete track"
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 dark:hover:bg-zinc-800 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Footer Controls: Sources Dropdown + Notes count + Open Track Page */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/80 pt-3 dark:border-zinc-800/80">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenSourcesFor((prev) => ({
                              ...prev,
                              [task.id]: !prev[task.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:border-red-500 dark:border-zinc-800 dark:text-zinc-300"
                        >
                          <Link2 className="h-3 w-3 text-red-600 dark:text-red-400" />
                          <span>Sources ({task.sources.length})</span>
                          {sourcesOpen ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenTask(task.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:text-zinc-400"
                        >
                          <FileText className="h-3 w-3" />
                          <span>Notes ({stat.totalNotes})</span>
                        </button>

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
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenTask(task.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
                      >
                        <span>Open & Plan</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Quick Sources Dropdown */}
                    {sourcesOpen && (
                      <div className="mt-3 space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                        {task.sources.length > 0 ? (
                          <div className="space-y-1.5">
                            {task.sources.map((src) => (
                              <div
                                key={src.id}
                                className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900"
                              >
                                <a
                                  href={src.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-red-600 hover:underline dark:text-red-400"
                                >
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                  <span className="truncate">{src.title || src.url}</span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => onDeleteSource(src.id)}
                                  className="text-zinc-400 hover:text-red-600"
                                  title="Delete source"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-zinc-500">No source links yet.</p>
                        )}

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <input
                            type="text"
                            value={quickSourceTitle}
                            onChange={(e) => setQuickSourceTitle(e.target.value)}
                            placeholder="Label (optional)"
                            className="w-28 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={quickSourceUrl}
                            onChange={(e) => setQuickSourceUrl(e.target.value)}
                            placeholder="Paste resource URL..."
                            className="flex-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleQuickAddSource(task.id)}
                            className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Weekly Planning */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-[#111114]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                  Weekly Planning
                </h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Set weekly goals and track how far you are along the way
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWeekForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl bg-zinc-950 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Week</span>
              </button>
            </div>

            {showWeekForm && (
              <form
                onSubmit={handleCreateWeekSubmit}
                className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={weekLabel}
                    onChange={(e) => setWeekLabel(e.target.value)}
                    placeholder="Week Label"
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                  <input
                    type="date"
                    value={weekStart}
                    onChange={(e) => setWeekStart(e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono-num text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                </div>
                <textarea
                  rows={2}
                  value={goalSummary}
                  onChange={(e) => setGoalSummary(e.target.value)}
                  placeholder="What do you plan to achieve by this week?"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
                <textarea
                  rows={2}
                  value={weekGoalsText}
                  onChange={(e) => setWeekGoalsText(e.target.value)}
                  placeholder="Optional weekly checklist targets (one per line)..."
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
                <input
                  type="text"
                  value={weekNotes}
                  onChange={(e) => setWeekNotes(e.target.value)}
                  placeholder="Additional weekly notes (optional)"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowWeekForm(false)}
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs dark:border-zinc-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-500"
                  >
                    Save Week Plan
                  </button>
                </div>
              </form>
            )}

            {weeklyPlans.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-200 px-4 py-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                No weekly plans yet. Click <strong>New Week</strong> to map what you want to finish this week and track your progress.
              </div>
            ) : (
              <div className="space-y-3">
                {weeklyPlans.map((plan) => (
                  <WeeklyPlanCard
                    key={plan.id}
                    plan={plan}
                    onUpdatePlan={onUpdateWeeklyPlan}
                    onDeletePlan={onDeleteWeeklyPlan}
                    onAddGoal={onAddWeeklyGoal}
                    onToggleGoal={onToggleWeeklyGoal}
                    onDeleteGoal={onDeleteWeeklyGoal}
                  />
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
