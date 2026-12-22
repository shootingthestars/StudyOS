import React, { useMemo, useState } from 'react';
import {
  Archive,
  Search,
  RotateCcw,
  Trash2,
  BookOpen,
  Kanban,
  Briefcase,
  Link2,
  FileText,
  ExternalLink,
  Clock,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { formatHumanDuration } from '../lib/format.js';

function formatShortDateTime(iso) {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function ArchivedInternshipNode({ task, childrenMap, depth = 0 }) {
  const kids = childrenMap.get(task.id) || [];
  const totalSources = task.sources?.length || 0;
  const totalNotes = task.taskNotes?.length || 0;

  return (
    <div
      className={`space-y-2 ${
        depth > 0
          ? 'ml-4 border-l-2 border-zinc-200 pl-3 dark:border-zinc-800'
          : ''
      }`}
    >
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {task.completed ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-500" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            )}
            <span className="text-xs font-bold text-zinc-950 dark:text-white">
              {task.title}
            </span>
            <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {task.category}
            </span>
          </div>
          {task.timeSpentSeconds > 0 && (
            <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-semibold text-red-600 dark:text-red-400">
              <Clock className="h-3 w-3" />
              {formatHumanDuration(task.timeSpentSeconds)}
            </span>
          )}
        </div>

        {task.description && (
          <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            {task.description}
          </p>
        )}

        {totalSources > 0 && (
          <div className="mt-2 space-y-1">
            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              <Link2 className="h-3 w-3" />
              Sources ({totalSources})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {task.sources.map((src) => (
                <a
                  key={src.id}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600 hover:border-red-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-red-400"
                >
                  <span>{src.title || src.kind || 'Link'}</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              ))}
            </div>
          </div>
        )}

        {totalNotes > 0 && (
          <div className="mt-2 space-y-1">
            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              <FileText className="h-3 w-3" />
              Notes ({totalNotes})
            </div>
            <div className="space-y-1.5">
              {task.taskNotes.map((n) => (
                <div
                  key={n.id}
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {n.title && (
                    <div className="font-bold text-zinc-900 dark:text-zinc-100">
                      {n.title}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">
                    {n.content}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {kids.length > 0 && (
        <div className="space-y-2">
          {kids.map((child) => (
            <ArchivedInternshipNode
              key={child.id}
              task={child}
              childrenMap={childrenMap}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function DeleteConfirmButton({ onConfirm, label = 'Delete' }) {
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            onConfirm();
            setConfirming(false);
          }}
          className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-500"
        >
          Confirm
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-semibold text-zinc-600 dark:border-zinc-800 dark:text-zinc-400"
        >
          Cancel
        </button>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 transition hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-red-500 dark:hover:text-red-400"
    >
      <Trash2 className="h-3 w-3" />
      {label}
    </button>
  );
}

export function ArchivePage({
  planner = { pages: [], items: [] },
  tasks = [],
  internship = { tasks: [], weeklyPlans: [] },
  onRestorePlannerPage,
  onDeletePlannerPage,
  onRestorePlannerItem,
  onDeletePlannerItem,
  onRestoreTask,
  onDeleteTask,
  onRestoreInternshipTask,
  onDeleteInternshipTask,
}) {
  const [tab, setTab] = useState('internship'); // 'planner' | 'tasks' | 'internship'
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  // Planner archived pages & individually archived items
  const archivedPages = useMemo(() => {
    const pages = (planner?.pages || []).filter((p) => p.archived);
    if (!q) return pages;
    return pages.filter((p) => {
      if (p.date.toLowerCase().includes(q) || (p.notes || '').toLowerCase().includes(q)) return true;
      return (planner?.items || []).some(
        (i) => i.date === p.date && i.title.toLowerCase().includes(q)
      );
    });
  }, [planner, q]);

  const archivedPageDates = useMemo(
    () => new Set((planner?.pages || []).filter((p) => p.archived).map((p) => p.date)),
    [planner]
  );

  const archivedLooseItems = useMemo(() => {
    return (planner?.items || []).filter(
      (i) =>
        i.archived &&
        !archivedPageDates.has(i.date) &&
        (!q || i.title.toLowerCase().includes(q) || i.date.toLowerCase().includes(q))
    );
  }, [planner, archivedPageDates, q]);

  // Archived Kanban tasks
  const archivedTasks = useMemo(() => {
    return tasks.filter(
      (t) =>
        t.archived &&
        (!q ||
          t.title.toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          (t.tag || '').toLowerCase().includes(q))
    );
  }, [tasks, q]);

  // Archived Internship trees
  const { archivedInternRoots, internChildrenMap, internTaskMap } = useMemo(() => {
    const all = internship?.tasks || [];
    const map = new Map(all.map((t) => [t.id, t]));
    const children = new Map();
    for (const t of all) {
      if (t.archived && t.parentId) {
        if (!children.has(t.parentId)) children.set(t.parentId, []);
        children.get(t.parentId).push(t);
      }
    }
    const roots = all.filter((t) => {
      if (!t.archived) return false;
      const parent = t.parentId ? map.get(t.parentId) : null;
      return !parent || !parent.archived;
    });

    const matchesSubtree = (nodeId) => {
      const node = map.get(nodeId);
      if (!node) return false;
      if (
        node.title.toLowerCase().includes(q) ||
        (node.description || '').toLowerCase().includes(q) ||
        (node.category || '').toLowerCase().includes(q) ||
        (node.sources || []).some(
          (s) => (s.title || '').toLowerCase().includes(q) || (s.url || '').toLowerCase().includes(q)
        ) ||
        (node.taskNotes || []).some(
          (n) => (n.title || '').toLowerCase().includes(q) || (n.content || '').toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      const kids = children.get(nodeId) || [];
      return kids.some((k) => matchesSubtree(k.id));
    };

    const filteredRoots = q ? roots.filter((r) => matchesSubtree(r.id)) : roots;
    return {
      archivedInternRoots: filteredRoots,
      internChildrenMap: children,
      internTaskMap: map,
    };
  }, [internship, q]);

  const computeArchivedSubtreeSeconds = (rootId) => {
    const node = internTaskMap.get(rootId);
    if (!node) return 0;
    const kids = internChildrenMap.get(rootId) || [];
    return (node.timeSpentSeconds || 0) + kids.reduce((s, k) => s + computeArchivedSubtreeSeconds(k.id), 0);
  };

  const countPlanner = (planner?.pages || []).filter((p) => p.archived).length +
    (planner?.items || []).filter((i) => i.archived && !archivedPageDates.has(i.date)).length;
  const countTasks = tasks.filter((t) => t.archived).length;
  const countIntern = (internship?.tasks || []).filter((t) => {
    if (!t.archived) return false;
    const p = t.parentId ? internTaskMap.get(t.parentId) : null;
    return !p || !p.archived;
  }).length;

  const tabs = [
    { id: 'planner', label: 'Planner', count: countPlanner, icon: BookOpen },
    { id: 'tasks', label: 'Tasks', count: countTasks, icon: Kanban },
    { id: 'internship', label: 'Internship', count: countIntern, icon: Briefcase },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-white dark:bg-red-600">
              <Archive className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
                Archive Vault
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                All-time storage of completed Planner pages, Tasks, and Internship tracks with sources, notes & time invested.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search archived notes, sources..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-8 pr-3 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-red-600 text-white'
                    : 'border border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-red-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono-num text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Planner Archive */}
      {tab === 'planner' && (
        <div className="space-y-4">
          {archivedPages.length === 0 && archivedLooseItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-400">
              No archived planner pages or items match your filter.
            </div>
          ) : (
            <>
              {archivedPages.map((p) => {
                const pageItems = (planner?.items || []).filter((i) => i.date === p.date);
                return (
                  <div
                    key={p.date}
                    className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3 dark:border-zinc-800 dark:bg-[#111114]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-mono-num text-sm font-extrabold text-zinc-950 dark:text-white">
                          {p.date}
                        </h2>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Archived {formatShortDateTime(p.archivedAt)} · {pageItems.length} item(s)
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onRestorePlannerPage(p.date)}
                          className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restore
                        </button>
                        <DeleteConfirmButton onConfirm={() => onDeletePlannerPage(p.date)} />
                      </div>
                    </div>

                    {p.notes && (
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs whitespace-pre-wrap text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                        {p.notes}
                      </div>
                    )}

                    {pageItems.length > 0 && (
                      <div className="space-y-1.5">
                        {pageItems.map((i) => (
                          <div
                            key={i.id}
                            className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                          >
                            {i.completed ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-500" />
                            ) : (
                              <Circle className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                            )}
                            <span className={i.completed ? 'line-through text-zinc-500' : 'text-zinc-900 dark:text-zinc-100'}>
                              {i.title}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {archivedLooseItems.length > 0 && (
                <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-2.5 dark:border-zinc-800 dark:bg-[#111114]">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Individually Archived To-Dos ({archivedLooseItems.length})
                  </h2>
                  {archivedLooseItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.title}
                        </span>
                        <span className="ml-2 font-mono-num text-[11px] text-zinc-500">
                          {item.date}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRestorePlannerItem(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restore
                        </button>
                        <DeleteConfirmButton onConfirm={() => onDeletePlannerItem(item.id)} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Tasks Archive */}
      {tab === 'tasks' && (
        <div className="space-y-3">
          {archivedTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-400">
              No archived Kanban tasks yet. Click Archive on any task card to keep it here forever.
            </div>
          ) : (
            archivedTasks.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111114]"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-zinc-950 dark:text-white">
                      {t.title}
                    </span>
                    <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {t.status}
                    </span>
                    <span className="rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                      {t.tag}
                    </span>
                    {t.timeSpentSeconds > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-semibold text-red-600 dark:text-red-400">
                        <Clock className="h-3 w-3" />
                        {formatHumanDuration(t.timeSpentSeconds)}
                      </span>
                    )}
                  </div>
                  {t.description && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {t.description}
                    </p>
                  )}
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Archived {formatShortDateTime(t.archivedAt)}
                    {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onRestoreTask(t.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Restore
                  </button>
                  <DeleteConfirmButton onConfirm={() => onDeleteTask(t.id)} />
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Internship Archive */}
      {tab === 'internship' && (
        <div className="space-y-4">
          {archivedInternRoots.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-400">
              No archived Internship tracks or subtasks yet. Archive completed tracks to store all their subtasks, sources, and notes permanently.
            </div>
          ) : (
            archivedInternRoots.map((root) => {
              const totalSec = computeArchivedSubtreeSeconds(root.id);
              return (
                <div
                  key={root.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3 dark:border-zinc-800 dark:bg-[#111114]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                          {root.title}
                        </h2>
                        <span className="rounded bg-red-600/15 px-1.5 py-0.5 text-[10px] font-bold text-red-600 dark:text-red-400">
                          {root.category}
                        </span>
                        {totalSec > 0 && (
                          <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                            <Clock className="h-3 w-3" />
                            {formatHumanDuration(totalSec)} total
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Archived {formatShortDateTime(root.archivedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRestoreInternshipTask(root.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Restore
                      </button>
                      <DeleteConfirmButton onConfirm={() => onDeleteInternshipTask(root.id)} />
                    </div>
                  </div>

                  <ArchivedInternshipNode task={root} childrenMap={internChildrenMap} />
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
