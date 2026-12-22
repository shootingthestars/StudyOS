import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
  Plus,
  Trash2,
  Pencil,
  Save,
  CheckCircle2,
  Circle,
  FileCheck2,
  Upload,
  Calendar,
  BookOpen,
  Bell,
} from 'lucide-react';

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export function AcademicsPage({
  academicCourses,
  selectedSemester = 3,
  onSelectSemester,
  onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
  onAddMaterials,
  onToggleMaterial,
  onDeleteMaterial,
  onNotify,
}) {
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [courseName, setCourseName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [courseCredits, setCourseCredits] = useState('4');
  const [courseInstructor, setCourseInstructor] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);

  const semCourses = useMemo(
    () => academicCourses.filter((c) => Number(c.semester) === Number(selectedSemester)),
    [academicCourses, selectedSemester]
  );

  const [activeCourseId, setActiveCourseId] = useState(null);

  useEffect(() => {
    if (semCourses.length === 0) {
      setActiveCourseId(null);
    } else if (!semCourses.some((c) => c.id === activeCourseId)) {
      setActiveCourseId(semCourses[0].id);
    }
  }, [semCourses, activeCourseId]);

  const activeCourse = useMemo(
    () => semCourses.find((c) => c.id === activeCourseId) || null,
    [semCourses, activeCourseId]
  );

  // Course edit state
  const [editingCourse, setEditingCourse] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editCredits, setEditCredits] = useState('4');
  const [editInstructor, setEditInstructor] = useState('');

  // Exam add/edit state
  const [newExamKind, setNewExamKind] = useState('quiz');
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamDate, setNewExamDate] = useState('');
  const [newExamTime, setNewExamTime] = useState('09:00');
  const [newExamMax, setNewExamMax] = useState('20');
  const [syncExamCalendar, setSyncExamCalendar] = useState(true);
  const [showAddExam, setShowAddExam] = useState(false);

  const [editingExamId, setEditingExamId] = useState(null);
  const [exTitle, setExTitle] = useState('');
  const [exDate, setExDate] = useState('');
  const [exTime, setExTime] = useState('09:00');
  const [exMax, setExMax] = useState('100');
  const [exObtained, setExObtained] = useState('');
  const [exSyllabus, setExSyllabus] = useState('');

  // Material checklist state (filename-only, zero file storage!)
  const [materialText, setMaterialText] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const filePickerRef = useRef(null);

  const totalCredits = semCourses.reduce((s, c) => s + (Number(c.credits) || 0), 0);

  async function handleAddCourse(e) {
    e.preventDefault();
    if (!courseName.trim()) {
      onNotify('Enter a course name.', 'error');
      return;
    }
    setCreatingCourse(true);
    try {
      const created = await onCreateCourse({
        semester: selectedSemester,
        name: courseName.trim(),
        code: courseCode.trim().toUpperCase(),
        credits: Number(courseCredits) || 4,
        instructor: courseInstructor.trim(),
      });
      setCourseName('');
      setCourseCode('');
      setCourseInstructor('');
      setShowAddCourse(false);
      if (created?.id) setActiveCourseId(created.id);
    } finally {
      setCreatingCourse(false);
    }
  }

  async function handleSaveCourseEdit(e) {
    e.preventDefault();
    if (!activeCourse || !editName.trim()) return;
    await onUpdateCourse(activeCourse.id, {
      name: editName.trim(),
      code: editCode.trim().toUpperCase(),
      credits: Number(editCredits) || 4,
      instructor: editInstructor.trim(),
    });
    setEditingCourse(false);
  }

  async function handleAddExamSubmit(e) {
    e.preventDefault();
    if (!activeCourse) return;
    const defaultTitle =
      newExamKind === 'quiz'
        ? `Quiz ${activeCourse.exams.filter((x) => x.kind === 'quiz').length + 1}`
        : newExamKind === 'mte'
          ? 'Mid-Term Exam (MTE)'
          : 'End-Term Exam (ETE)';
    await onAddExam(activeCourse.id, {
      kind: newExamKind,
      title: newExamTitle.trim() || defaultTitle,
      examDate: newExamDate || null,
      examTime: newExamTime || '09:00',
      maxMarks: Number(newExamMax) || 100,
      syncToCalendar: Boolean(syncExamCalendar && newExamDate),
    });
    setNewExamTitle('');
    setNewExamDate('');
    setShowAddExam(false);
  }

  async function handleSaveExamEdit(examId) {
    await onUpdateExam(examId, {
      title: exTitle.trim(),
      examDate: exDate || null,
      examTime: exTime || '09:00',
      maxMarks: Number(exMax) || 100,
      obtainedMarks: exObtained === '' ? null : Number(exObtained),
      syllabus: exSyllabus.trim(),
    });
    setEditingExamId(null);
  }

  async function handleFilesToChecklist(fileList) {
    if (!activeCourse) return;
    const names = Array.from(fileList || [])
      .map((f) => f.name)
      .filter(Boolean);
    if (names.length === 0) return;
    // Only filenames are sent to the API — file bytes are never uploaded or stored.
    const added = await onAddMaterials(activeCourse.id, names);
    onNotify(
      added > 0
        ? `Added ${added} material item(s) to checklist (names only)`
        : 'All selected filenames are already in your checklist.',
      'success'
    );
  }

  async function handleTextMaterialsSubmit(e) {
    e.preventDefault();
    if (!activeCourse || !materialText.trim()) return;
    const names = materialText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    const added = await onAddMaterials(activeCourse.id, names);
    setMaterialText('');
    onNotify(
      added > 0
        ? `Added ${added} checklist item(s)`
        : 'Item(s) already in checklist.',
      'success'
    );
  }

  return (
    <div className="space-y-6">
      {/* Semester Header Bar */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-zinc-950 dark:text-white sm:text-lg">
                College Academics
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Semester {selectedSemester} · {semCourses.length} course(s) · {totalCredits} credits
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950">
              {SEMESTERS.map((sem) => (
                <button
                  key={sem}
                  type="button"
                  onClick={() => onSelectSemester(sem)}
                  className={`rounded-lg px-2.5 py-1 font-mono-num text-xs font-bold transition ${
                    Number(selectedSemester) === sem
                      ? 'bg-red-600 text-white'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  Sem {sem}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAddCourse((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-red-500 dark:hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Course</span>
            </button>
          </div>
        </div>

        {/* Add Course Inline Form */}
        {showAddCourse && (
          <form
            onSubmit={handleAddCourse}
            className="mt-4 grid gap-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800 sm:grid-cols-12"
          >
            <input
              type="text"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="Code (e.g. CS201)"
              className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <input
              type="text"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="Course Name (e.g. Operating Systems) *"
              className="sm:col-span-4 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <input
              type="number"
              min="0.5"
              max="20"
              step="0.5"
              value={courseCredits}
              onChange={(e) => setCourseCredits(e.target.value)}
              placeholder="Credits"
              className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <input
              type="text"
              value={courseInstructor}
              onChange={(e) => setCourseInstructor(e.target.value)}
              placeholder="Professor (optional)"
              className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
            <button
              type="submit"
              disabled={creatingCourse}
              className="sm:col-span-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
            >
              {creatingCourse ? 'Adding...' : 'Save Course'}
            </button>
          </form>
        )}
      </section>

      {/* Courses List + Course Detail Workspace */}
      {semCourses.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 bg-white/60 px-6 py-16 text-center dark:border-zinc-800 dark:bg-[#111114]/50">
          <BookOpen className="h-7 w-7 text-red-600 dark:text-red-500" />
          <h3 className="mt-3 text-sm font-bold text-zinc-950 dark:text-white">
            No courses in Semester {selectedSemester} yet
          </h3>
          <p className="mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
            Click <strong>Add Course</strong> above to track your Quizzes, MTE, ETE, and generate filename checklists from your course materials.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Course Selector */}
          <aside className="lg:col-span-4 space-y-2.5">
            {semCourses.map((c) => {
              const isSelected = c.id === activeCourse?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActiveCourseId(c.id);
                    setEditingCourse(false);
                  }}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-red-600 bg-red-500/[0.05] dark:bg-red-500/[0.08]'
                      : 'border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#111114] dark:hover:border-zinc-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                        isSelected
                          ? 'bg-red-600 text-white'
                          : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {c.code || `SEM ${c.semester}`}
                    </span>
                    <span className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                      {c.credits} cr
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-zinc-950 dark:text-white">
                    {c.name}
                  </h3>
                  {c.instructor && (
                    <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {c.instructor}
                    </p>
                  )}
                  <div className="mt-3 space-y-1">
                    <div className="flex items-center justify-between font-mono-num text-[11px]">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        Materials: {c.materialsCompleted}/{c.materialsTotal}
                      </span>
                      <span className="font-bold text-red-600 dark:text-red-400">
                        {c.materialsPct}%
                      </span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                      <div
                        className="h-full bg-red-600 transition-all dark:bg-red-500"
                        style={{ width: `${c.materialsPct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Right Active Course Workspace */}
          {activeCourse && (
            <section className="lg:col-span-8 space-y-5">
              {/* Course Header */}
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111114]">
                {editingCourse ? (
                  <form onSubmit={handleSaveCourseEdit} className="grid gap-2.5 sm:grid-cols-12">
                    <input
                      type="text"
                      value={editCode}
                      onChange={(e) => setEditCode(e.target.value)}
                      placeholder="Code"
                      className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                    />
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Course Name"
                      className="sm:col-span-5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                    />
                    <input
                      type="number"
                      step="0.5"
                      value={editCredits}
                      onChange={(e) => setEditCredits(e.target.value)}
                      className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                    />
                    <input
                      type="text"
                      value={editInstructor}
                      onChange={(e) => setEditInstructor(e.target.value)}
                      placeholder="Instructor"
                      className="sm:col-span-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                    />
                    <div className="sm:col-span-12 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingCourse(false)}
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
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        {activeCourse.code && (
                          <span className="rounded bg-red-600 px-2 py-0.5 font-mono-num text-[11px] font-bold text-white">
                            {activeCourse.code}
                          </span>
                        )}
                        <span className="text-zinc-500 dark:text-zinc-400">
                          Semester {activeCourse.semester} · {activeCourse.credits} Credits
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-lg font-extrabold text-zinc-950 dark:text-white">
                        {activeCourse.name}
                      </h2>
                      {activeCourse.instructor && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Instructor: {activeCourse.instructor}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCourse(true);
                          setEditName(activeCourse.name);
                          setEditCode(activeCourse.code || '');
                          setEditCredits(String(activeCourse.credits || 4));
                          setEditInstructor(activeCourse.instructor || '');
                        }}
                        className="rounded-xl border border-zinc-200 p-2 text-zinc-500 hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                        title="Edit course"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCourse(activeCourse.id)}
                        className="rounded-xl border border-zinc-200 p-2 text-zinc-500 hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-red-400"
                        title="Delete course"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Assessments: Quizzes, MTE, ETE */}
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-[#111114]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                      Assessments — Quizzes, MTE & ETE
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Track exam dates, syllabus topics, and marks
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddExam((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-500 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Quiz / Exam
                  </button>
                </div>

                {showAddExam && (
                  <form
                    onSubmit={handleAddExamSubmit}
                    className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <div className="grid gap-2 sm:grid-cols-12">
                      <select
                        value={newExamKind}
                        onChange={(e) => {
                          const k = e.target.value;
                          setNewExamKind(k);
                          setNewExamMax(k === 'quiz' ? '20' : k === 'mte' ? '50' : '100');
                        }}
                        className="sm:col-span-3 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                      >
                        <option value="quiz">Quiz</option>
                        <option value="mte">MTE (Mid-Term)</option>
                        <option value="ete">ETE (End-Term)</option>
                      </select>
                      <input
                        type="text"
                        value={newExamTitle}
                        onChange={(e) => setNewExamTitle(e.target.value)}
                        placeholder="Title (e.g. Quiz 2)"
                        className="sm:col-span-4 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                      />
                      <input
                        type="date"
                        value={newExamDate}
                        onChange={(e) => setNewExamDate(e.target.value)}
                        className="sm:col-span-3 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 font-mono-num text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                      />
                      <input
                        type="number"
                        value={newExamMax}
                        onChange={(e) => setNewExamMax(e.target.value)}
                        placeholder="Max"
                        className="sm:col-span-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 font-mono-num text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                        <input
                          type="checkbox"
                          checked={syncExamCalendar}
                          onChange={(e) => setSyncExamCalendar(e.target.checked)}
                          className="accent-red-600"
                        />
                        <Bell className="h-3.5 w-3.5 text-red-600" />
                        <span>Add Deadline Reminder (24h / 12h / 6h) if date set</span>
                      </label>
                      <button
                        type="submit"
                        className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-500"
                      >
                        Save Assessment
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  {activeCourse.exams.map((ex) => {
                    const isEditing = editingExamId === ex.id;
                    return (
                      <div
                        key={ex.id}
                        className={`rounded-xl border p-3 text-xs transition ${
                          ex.completed
                            ? 'border-red-500/30 bg-red-500/[0.04]'
                            : 'border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/60'
                        }`}
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <div className="grid gap-2 sm:grid-cols-12">
                              <input
                                type="text"
                                value={exTitle}
                                onChange={(e) => setExTitle(e.target.value)}
                                className="sm:col-span-5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                              />
                              <input
                                type="date"
                                value={exDate}
                                onChange={(e) => setExDate(e.target.value)}
                                className="sm:col-span-3 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 font-mono-num text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                              />
                              <input
                                type="number"
                                step="0.5"
                                value={exObtained}
                                onChange={(e) => setExObtained(e.target.value)}
                                placeholder="Scored"
                                className="sm:col-span-2 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 font-mono-num text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                              />
                              <input
                                type="number"
                                step="0.5"
                                value={exMax}
                                onChange={(e) => setExMax(e.target.value)}
                                placeholder="Max"
                                className="sm:col-span-2 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 font-mono-num text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                              />
                            </div>
                            <input
                              type="text"
                              value={exSyllabus}
                              onChange={(e) => setExSyllabus(e.target.value)}
                              placeholder="Syllabus / chapters covered..."
                              className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingExamId(null)}
                                className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] dark:border-zinc-800"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveExamEdit(ex.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white"
                              >
                                <Save className="h-3 w-3" /> Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateExam(ex.id, { completed: !ex.completed })
                                }
                                className={`shrink-0 ${
                                  ex.completed
                                    ? 'text-red-600 dark:text-red-500'
                                    : 'text-zinc-400 hover:text-red-600'
                                }`}
                              >
                                {ex.completed ? (
                                  <CheckCircle2 className="h-4 w-4" />
                                ) : (
                                  <Circle className="h-4 w-4" />
                                )}
                              </button>
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  ex.kind === 'ete'
                                    ? 'bg-red-600 text-white'
                                    : ex.kind === 'mte'
                                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                      : 'border border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                                }`}
                              >
                                {ex.kind}
                              </span>
                              <div className="min-w-0">
                                <div className="font-bold text-zinc-950 dark:text-white">
                                  {ex.title}
                                </div>
                                {(ex.examDate || ex.syllabus) && (
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                                    {ex.examDate && (
                                      <span className="inline-flex items-center gap-1 font-mono-num">
                                        <Calendar className="h-3 w-3" /> {ex.examDate}
                                      </span>
                                    )}
                                    {ex.syllabus && <span>· {ex.syllabus}</span>}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="rounded-lg border border-zinc-200 bg-white px-2 py-1 font-mono-num text-[11px] font-bold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                                {ex.obtainedMarks !== null && ex.obtainedMarks !== undefined
                                  ? `${ex.obtainedMarks} / ${ex.maxMarks}`
                                  : `-- / ${ex.maxMarks}`}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingExamId(ex.id);
                                  setExTitle(ex.title);
                                  setExDate(ex.examDate || '');
                                  setExTime(ex.examTime || '09:00');
                                  setExMax(String(ex.maxMarks || 100));
                                  setExObtained(
                                    ex.obtainedMarks !== null && ex.obtainedMarks !== undefined
                                      ? String(ex.obtainedMarks)
                                      : ''
                                  );
                                  setExSyllabus(ex.syllabus || '');
                                }}
                                title="Edit marks or date"
                                className="rounded p-1 text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteExam(ex.id)}
                                title="Remove assessment"
                                className="rounded p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Course Materials Filename-Only Checklist */}
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-[#111114]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-950 dark:text-white">
                      <FileCheck2 className="h-4 w-4 text-red-600 dark:text-red-500" />
                      <span>
                        Course Materials Checklist ({activeCourse.materialsCompleted}/
                        {activeCourse.materialsTotal})
                      </span>
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Select files from your device or paste names — files are NOT stored, only filenames become your checklist.
                    </p>
                  </div>
                  <span className="font-mono-num text-xs font-bold text-red-600 dark:text-red-400">
                    {activeCourse.materialsPct}%
                  </span>
                </div>

                {/* Dropzone to extract filenames only */}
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
                      handleFilesToChecklist(e.dataTransfer.files);
                    }
                  }}
                  onClick={() => filePickerRef.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-4 text-center transition ${
                    dragOver
                      ? 'border-red-600 bg-red-500/10'
                      : 'border-zinc-300 bg-zinc-50 hover:border-red-500 dark:border-zinc-700 dark:bg-zinc-950/60'
                  }`}
                >
                  <Upload className="h-4 w-4 text-red-600 dark:text-red-500" />
                  <p className="mt-1 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Drop lecture PDFs / slides here or click to pick files
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Extracts filenames only into a checklist
                  </p>
                  <input
                    ref={filePickerRef}
                    type="file"
                    multiple
                    aria-label="Select course material files for checklist"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        handleFilesToChecklist(e.target.files);
                        e.target.value = '';
                      }
                    }}
                    className="hidden"
                  />
                </div>

                {/* Paste / Type Material Names */}
                <form onSubmit={handleTextMaterialsSubmit} className="flex gap-2">
                  <textarea
                    rows={1}
                    value={materialText}
                    onChange={(e) => setMaterialText(e.target.value)}
                    placeholder="Or type / paste material names (one per line or comma-separated)..."
                    className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-red-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </form>

                {/* Checklist Items */}
                {activeCourse.materials.length > 0 ? (
                  <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {activeCourse.materials.map((mat) => (
                      <div
                        key={mat.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                          mat.completed
                            ? 'border-red-500/30 bg-red-500/[0.04]'
                            : 'border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleMaterial(mat.id, !mat.completed)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          {mat.completed ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-red-600 dark:text-red-500" />
                          ) : (
                            <Circle className="h-4 w-4 shrink-0 text-zinc-400" />
                          )}
                          <span
                            className={`truncate font-medium ${
                              mat.completed
                                ? 'line-through text-zinc-500'
                                : 'text-zinc-900 dark:text-zinc-100'
                            }`}
                          >
                            {mat.name}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMaterial(mat.id)}
                          title="Remove checklist item"
                          className="shrink-0 p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-xs text-zinc-400 py-3">
                    No material items yet.
                  </p>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
