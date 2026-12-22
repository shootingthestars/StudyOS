import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import {
  parseYouTubeUrl,
  fetchVideoMetadata,
  fetchPlaylistMetadata,
} from './youtube.js';
import {
  UPLOADS_DIR,
  getAllCourses,
  getCourseById,
  createCourse,
  updateCourse,
  syncPlaylistItems,
  deleteCourse,
  addLectureToCourse,
  deleteLecture,
  updateLectureProgress,
  getNotesForCourse,
  createNote,
  updateNote,
  deleteNote,
  getPlaylistNotes,
  getPlaylistNoteById,
  createPlaylistNote,
  updatePlaylistNote,
  deletePlaylistNote,
  claimDailyQuest,
  completeFocusSprint,
  updateProfileSettings,
  getGamificationState,
  exportAllData,
  importAllData,
  getAllTasks,
  createTask,
  updateTask,
  archiveTask,
  deleteTask,
  clearDoneTasks,
  getAllAcademicCourses,
  createAcademicCourse,
  updateAcademicCourse,
  deleteAcademicCourse,
  addAcademicExam,
  updateAcademicExam,
  deleteAcademicExam,
  addAcademicMaterials,
  toggleAcademicMaterial,
  deleteAcademicMaterial,
  getAllCalendarItems,
  createCalendarItem,
  updateCalendarItem,
  deleteCalendarItem,
  getInternshipState,
  createInternshipTask,
  updateInternshipTask,
  archiveInternshipTask,
  deleteInternshipTask,
  createInternshipSource,
  updateInternshipSource,
  deleteInternshipSource,
  createInternshipNote,
  updateInternshipNote,
  deleteInternshipNote,
  createWeeklyPlan,
  updateWeeklyPlan,
  deleteWeeklyPlan,
  addWeeklyGoal,
  toggleWeeklyGoal,
  deleteWeeklyGoal,
  getActiveTimer,
  getTimeLogs,
  startTaskTimer,
  pauseTaskTimer,
  resumeTaskTimer,
  stopTaskTimer,
  deleteTimeLog,
  getPlannerState,
  savePlannerPageNotes,
  archivePlannerPage,
  deletePlannerPage,
  createPlannerItem,
  updatePlannerItem,
  deletePlannerItem,
} from './db.js';

const uploadStorage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const courseId = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const dir = path.join(UPLOADS_DIR, courseId || 'misc');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const base = path
      .basename(file.originalname || 'file')
      .replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${crypto.randomUUID()}-${base}`);
  },
});

const uploadMiddleware = multer({
  storage: uploadStorage,
  limits: { fileSize: 150 * 1024 * 1024, files: 20 },
});

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/state', (_req, res) => {
  try {
    res.json({
      courses: getAllCourses(),
      stats: getGamificationState(),
      tasks: getAllTasks(),
      academicCourses: getAllAcademicCourses(),
      calendarItems: getAllCalendarItems(),
      internship: getInternshipState(),
      planner: getPlannerState(),
      timeLogs: getTimeLogs(),
      activeTimer: getActiveTimer(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/courses/import', async (req, res) => {
  try {
    const { url, mode = 'auto', category = 'General', targetDate = null } = req.body || {};
    const parsed = parseYouTubeUrl(url);

    let importKind = parsed.kind;
    if (importKind === 'both') {
      importKind = mode === 'video' ? 'video' : 'playlist';
    }

    let meta;
    if (importKind === 'playlist') {
      meta = await fetchPlaylistMetadata(parsed.playlistId);
    } else {
      meta = await fetchVideoMetadata(parsed.videoId);
      if (parsed.startSeconds > 0 && meta.items[0]) {
        meta.items[0].watchedSeconds = Math.min(
          parsed.startSeconds,
          meta.items[0].durationSeconds || parsed.startSeconds
        );
      }
    }

    const result = createCourse({
      ...meta,
      category: category?.trim() || 'General',
      targetDate,
    });

    res.status(201).json({
      course: result.course,
      newlyUnlocked: result.newlyUnlocked,
      stats: getGamificationState(),
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to import YouTube link.' });
  }
});

app.post('/api/courses/manual', (req, res) => {
  try {
    const {
      title,
      channel = 'Self Study',
      durationMinutes = 30,
      category = 'General',
      url = '',
      targetDate = null,
    } = req.body || {};
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Title is required.' });
    }
    let videoId = 'manual-' + Date.now();
    let thumbnailUrl = '';
    if (url && String(url).trim()) {
      try {
        const parsed = parseYouTubeUrl(url);
        if (parsed.videoId) {
          videoId = parsed.videoId;
          thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
        }
      } catch {
        // Allow non-YouTube custom reference URL
      }
    }

    const durationSeconds = Math.max(60, Math.round((Number(durationMinutes) || 30) * 60));
    const result = createCourse({
      type: 'video',
      youtubeId: videoId,
      sourceUrl: url || 'manual://lecture',
      title: String(title).trim(),
      channel: String(channel).trim(),
      description: '',
      thumbnailUrl,
      category: String(category).trim() || 'General',
      targetDate,
      items: [
        {
          videoId,
          title: String(title).trim(),
          channel: String(channel).trim(),
          thumbnailUrl,
          durationSeconds,
          position: 0,
        },
      ],
    });

    res.status(201).json({
      course: result.course,
      newlyUnlocked: result.newlyUnlocked,
      stats: getGamificationState(),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/courses/:id', (req, res) => {
  const course = getCourseById(req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });
  res.json({ course });
});

app.patch('/api/courses/:id', (req, res) => {
  const course = updateCourse(req.params.id, req.body || {});
  if (!course) return res.status(404).json({ error: 'Course not found.' });
  res.json({ course, stats: getGamificationState() });
});

app.post('/api/courses/:id/sync', async (req, res) => {
  try {
    const existing = getCourseById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Course not found.' });
    if (existing.type !== 'playlist') {
      return res.status(400).json({ error: 'Only playlists can be synced from YouTube.' });
    }
    const fetched = await fetchPlaylistMetadata(existing.youtubeId);
    const result = syncPlaylistItems(existing.id, fetched.items);
    res.json({
      course: result.course,
      addedCount: result.addedCount,
      stats: getGamificationState(),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/courses/:id/lectures', async (req, res) => {
  try {
    const { url } = req.body || {};
    const parsed = parseYouTubeUrl(url);
    if (!parsed.videoId) {
      return res.status(400).json({ error: 'Please enter a valid YouTube video URL.' });
    }
    const meta = await fetchVideoMetadata(parsed.videoId);
    const course = addLectureToCourse(req.params.id, meta.items[0]);
    if (!course) return res.status(404).json({ error: 'Course not found.' });
    res.status(201).json({ course, stats: getGamificationState() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/courses/:id', (req, res) => {
  const ok = deleteCourse(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Course not found.' });
  res.json({ ok: true, stats: getGamificationState() });
});

app.patch('/api/lectures/:id/progress', (req, res) => {
  try {
    const result = updateLectureProgress(req.params.id, req.body || {});
    if (!result) return res.status(404).json({ error: 'Lecture not found.' });
    res.json({
      ...result,
      stats: getGamificationState(),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/lectures/:id', (req, res) => {
  const result = deleteLecture(req.params.id);
  if (!result) return res.status(404).json({ error: 'Lecture not found.' });
  res.json({
    ...result,
    stats: getGamificationState(),
  });
});

app.get('/api/courses/:id/notes', (req, res) => {
  res.json({ notes: getNotesForCourse(req.params.id) });
});

app.post('/api/notes', (req, res) => {
  try {
    const { courseId, lectureId, timestampSeconds = 0, content } = req.body || {};
    if (!courseId || !lectureId || !content?.trim()) {
      return res.status(400).json({ error: 'Note content is required.' });
    }
    const result = createNote({ courseId, lectureId, timestampSeconds, content });
    res.status(201).json({
      note: result.note,
      newlyUnlocked: result.newlyUnlocked,
      stats: getGamificationState(),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/notes/:id', (req, res) => {
  const note = updateNote(req.params.id, req.body || {});
  if (!note) return res.status(404).json({ error: 'Note not found.' });
  res.json({ note });
});

app.delete('/api/notes/:id', (req, res) => {
  const ok = deleteNote(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Note not found.' });
  res.json({ ok: true });
});

// Playlist Notes (Text, Links, PDFs & Any File Upload)
app.get('/api/courses/:id/playlist-notes', (req, res) => {
  const course = getCourseById(req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });
  res.json({ notes: getPlaylistNotes(req.params.id) });
});

app.post('/api/courses/:id/playlist-notes', (req, res) => {
  try {
    const course = getCourseById(req.params.id);
    if (!course) return res.status(404).json({ error: 'Course not found.' });

    const { kind = 'text', title = '', content = '', linkUrl = '', lectureId = null, pinned = false } =
      req.body || {};

    if (!['text', 'link'].includes(kind)) {
      return res.status(400).json({ error: 'Note kind must be "text" or "link".' });
    }

    let normalizedLink = String(linkUrl || '').trim();
    if (kind === 'link') {
      if (!normalizedLink) {
        return res.status(400).json({ error: 'Please paste a valid URL link.' });
      }
      if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(normalizedLink)) {
        normalizedLink = `https://${normalizedLink}`;
      }
      try {
        new URL(normalizedLink);
      } catch {
        return res.status(400).json({ error: 'Invalid URL format.' });
      }
    } else if (!String(content || '').trim() && !String(title || '').trim()) {
      return res.status(400).json({ error: 'Please write a note or title.' });
    }

    const note = createPlaylistNote({
      courseId: course.id,
      lectureId,
      kind,
      title,
      content,
      linkUrl: normalizedLink,
      pinned,
    });

    res.status(201).json({ note, course: getCourseById(course.id) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/courses/:id/playlist-notes/upload', (req, res) => {
  const course = getCourseById(req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });

  uploadMiddleware.array('files', 20)(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload failed.' });
    }
    const files = req.files || [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'Please select at least one file to upload.' });
    }

    const { title = '', content = '', lectureId = null } = req.body || {};
    const createdNotes = files.map((file) => {
      const relPath = path.relative(UPLOADS_DIR, file.path).split(path.sep).join('/');
      return createPlaylistNote({
        courseId: course.id,
        lectureId: lectureId || null,
        kind: 'file',
        title: files.length === 1 && title.trim() ? title.trim() : file.originalname,
        content,
        fileName: file.originalname,
        storageName: relPath,
        mimeType: file.mimetype || 'application/octet-stream',
        fileSize: file.size || 0,
      });
    });

    res.status(201).json({ notes: createdNotes, course: getCourseById(course.id) });
  });
});

app.get('/api/playlist-notes/:noteId/file', (req, res) => {
  const note = getPlaylistNoteById(req.params.noteId);
  if (!note || note.kind !== 'file' || !note.storageName) {
    return res.status(404).json({ error: 'File not found.' });
  }

  const absPath = path.resolve(UPLOADS_DIR, note.storageName);
  if (!absPath.startsWith(path.resolve(UPLOADS_DIR)) || !fs.existsSync(absPath)) {
    return res.status(404).json({ error: 'Stored file missing on disk.' });
  }

  if (req.query.download === '1') {
    return res.download(absPath, note.fileName || 'download');
  }

  res.setHeader('Content-Type', note.mimeType || 'application/octet-stream');
  const safeName = (note.fileName || 'file').replace(/["\r\n]/g, '_');
  res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
  res.sendFile(absPath);
});

app.patch('/api/playlist-notes/:noteId', (req, res) => {
  const note = updatePlaylistNote(req.params.noteId, req.body || {});
  if (!note) return res.status(404).json({ error: 'Note not found.' });
  res.json({ note });
});

app.delete('/api/playlist-notes/:noteId', (req, res) => {
  const result = deletePlaylistNote(req.params.noteId);
  if (!result) return res.status(404).json({ error: 'Note not found.' });
  res.json({ ok: true, course: getCourseById(result.courseId) });
});

// ============================
// KANBAN TASKS CRUD
// ============================

app.get('/api/tasks', (_req, res) => {
  res.json({ tasks: getAllTasks() });
});

app.post('/api/tasks', (req, res) => {
  try {
    const { title, createDeadlineReminder = false, dueDate, dueTime } = req.body || {};
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Task title is required.' });
    }
    const result = createTask(req.body || {});
    let calendarItem = null;
    if (createDeadlineReminder && dueDate) {
      calendarItem = createCalendarItem({
        title: `Task: ${result.task.title}`,
        description: result.task.description,
        category: 'Task',
        date: dueDate,
        time: dueTime || '23:59',
        isDeadline: true,
        linkedType: 'task',
        linkedId: result.task.id,
      });
    }
    res.status(201).json({
      task: result.task,
      xpGained: result.xpGained,
      calendarItem,
      stats: getGamificationState(),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/tasks/:id', (req, res) => {
  try {
    const result = updateTask(req.params.id, req.body || {});
    if (!result) return res.status(404).json({ error: 'Task not found.' });
    res.json({ task: result.task, xpGained: result.xpGained, stats: getGamificationState() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/tasks/:id/archive', (req, res) => {
  try {
    const archived = req.body?.archived !== false;
    const task = archiveTask(req.params.id, archived);
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    res.json({ task, activeTimer: getActiveTimer() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/tasks/:id', (req, res) => {
  const ok = deleteTask(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Task not found.' });
  res.json({ ok: true });
});

app.delete('/api/tasks', (_req, res) => {
  const deletedCount = clearDoneTasks();
  res.json({ deletedCount, tasks: getAllTasks() });
});

// ============================
// COLLEGE ACADEMICS CRUD
// ============================

app.get('/api/academics/courses', (req, res) => {
  const sem = req.query.semester ? Number(req.query.semester) : null;
  res.json({ academicCourses: getAllAcademicCourses(sem) });
});

app.post('/api/academics/courses', (req, res) => {
  try {
    const { name } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Course name is required.' });
    }
    const course = createAcademicCourse(req.body || {});
    res.status(201).json({ academicCourse: course });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/academics/courses/:id', (req, res) => {
  const course = updateAcademicCourse(req.params.id, req.body || {});
  if (!course) return res.status(404).json({ error: 'Academic course not found.' });
  res.json({ academicCourse: course });
});

app.delete('/api/academics/courses/:id', (req, res) => {
  const ok = deleteAcademicCourse(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Academic course not found.' });
  res.json({ ok: true });
});

app.post('/api/academics/courses/:id/exams', (req, res) => {
  try {
    const course = addAcademicExam(req.params.id, req.body || {});
    if (!course) return res.status(404).json({ error: 'Academic course not found.' });
    let calendarItem = null;
    if (req.body?.syncToCalendar && req.body?.examDate) {
      calendarItem = createCalendarItem({
        title: `${course.code ? course.code + ' · ' : ''}${course.name}: ${req.body.title || req.body.kind?.toUpperCase()}`,
        category: 'Exam',
        date: req.body.examDate,
        time: req.body.examTime || '09:00',
        isDeadline: true,
        linkedType: 'exam',
        linkedId: course.id,
      });
    }
    res.status(201).json({ academicCourse: course, calendarItem });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/academics/exams/:id', (req, res) => {
  const course = updateAcademicExam(req.params.id, req.body || {});
  if (!course) return res.status(404).json({ error: 'Exam not found.' });
  res.json({ academicCourse: course });
});

app.delete('/api/academics/exams/:id', (req, res) => {
  const course = deleteAcademicExam(req.params.id);
  if (!course) return res.status(404).json({ error: 'Exam not found.' });
  res.json({ academicCourse: course });
});

app.post('/api/academics/courses/:id/materials', (req, res) => {
  try {
    const { names } = req.body || {};
    if (!Array.isArray(names) || names.length === 0) {
      return res.status(400).json({ error: 'Provide one or more material names.' });
    }
    const result = addAcademicMaterials(req.params.id, names);
    if (!result) return res.status(404).json({ error: 'Academic course not found.' });
    res.status(201).json({ academicCourse: result.course, addedCount: result.addedCount });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/academics/materials/:id', (req, res) => {
  const result = toggleAcademicMaterial(req.params.id, req.body?.completed);
  if (!result) return res.status(404).json({ error: 'Material item not found.' });
  res.json({ academicCourse: result.course, xpGained: result.xpGained, stats: getGamificationState() });
});

app.delete('/api/academics/materials/:id', (req, res) => {
  const course = deleteAcademicMaterial(req.params.id);
  if (!course) return res.status(404).json({ error: 'Material item not found.' });
  res.json({ academicCourse: course });
});

// ============================
// CALENDAR & DEADLINE REMINDERS CRUD
// ============================

app.get('/api/calendar', (_req, res) => {
  res.json({ calendarItems: getAllCalendarItems() });
});

app.post('/api/calendar', (req, res) => {
  try {
    const { title, date } = req.body || {};
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Title is required.' });
    }
    if (!date) {
      return res.status(400).json({ error: 'Date is required.' });
    }
    const item = createCalendarItem(req.body || {});
    res.status(201).json({ calendarItem: item });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/calendar/:id', (req, res) => {
  const item = updateCalendarItem(req.params.id, req.body || {});
  if (!item) return res.status(404).json({ error: 'Calendar item not found.' });
  res.json({ calendarItem: item });
});

app.delete('/api/calendar/:id', (req, res) => {
  const ok = deleteCalendarItem(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Calendar item not found.' });
  res.json({ ok: true });
});

// ============================
// INTERNSHIP TRACKER CRUD
// ============================

app.get('/api/internship', (_req, res) => {
  res.json({ internship: getInternshipState() });
});

app.post('/api/internship/tasks', (req, res) => {
  try {
    const { title } = req.body || {};
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Task title is required.' });
    }
    const result = createInternshipTask(req.body || {});
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/internship/tasks/:id', (req, res) => {
  try {
    const result = updateInternshipTask(req.params.id, req.body || {});
    if (!result) return res.status(404).json({ error: 'Internship task not found.' });
    res.json({ ...result, stats: getGamificationState() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/internship/tasks/:id/archive', (req, res) => {
  try {
    const archived = req.body?.archived !== false;
    const internship = archiveInternshipTask(req.params.id, archived);
    if (!internship) return res.status(404).json({ error: 'Internship task not found.' });
    res.json({ internship, activeTimer: getActiveTimer() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/internship/tasks/:id', (req, res) => {
  const internship = deleteInternshipTask(req.params.id);
  if (!internship) return res.status(404).json({ error: 'Internship task not found.' });
  res.json({ internship });
});

app.post('/api/internship/tasks/:id/sources', (req, res) => {
  try {
    const internship = createInternshipSource(req.params.id, req.body || {});
    if (!internship) return res.status(404).json({ error: 'Internship task not found.' });
    res.status(201).json({ internship });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/internship/sources/:sourceId', (req, res) => {
  try {
    const internship = updateInternshipSource(req.params.sourceId, req.body || {});
    if (!internship) return res.status(404).json({ error: 'Source link not found.' });
    res.json({ internship });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/internship/sources/:sourceId', (req, res) => {
  const internship = deleteInternshipSource(req.params.sourceId);
  if (!internship) return res.status(404).json({ error: 'Source link not found.' });
  res.json({ internship });
});

app.post('/api/internship/tasks/:id/notes', (req, res) => {
  try {
    const internship = createInternshipNote(req.params.id, req.body || {});
    if (!internship) return res.status(404).json({ error: 'Internship task not found.' });
    res.status(201).json({ internship });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/internship/notes/:noteId', (req, res) => {
  try {
    const internship = updateInternshipNote(req.params.noteId, req.body || {});
    if (!internship) return res.status(404).json({ error: 'Note not found.' });
    res.json({ internship });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/internship/notes/:noteId', (req, res) => {
  const internship = deleteInternshipNote(req.params.noteId);
  if (!internship) return res.status(404).json({ error: 'Note not found.' });
  res.json({ internship });
});

app.post('/api/internship/weekly-plans', (req, res) => {
  try {
    const { weekLabel, goalSummary } = req.body || {};
    if (!String(weekLabel || '').trim() && !String(goalSummary || '').trim()) {
      return res.status(400).json({ error: 'Enter a week label or goal.' });
    }
    const internship = createWeeklyPlan(req.body || {});
    res.status(201).json({ internship });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/internship/weekly-plans/:id', (req, res) => {
  try {
    const internship = updateWeeklyPlan(req.params.id, req.body || {});
    if (!internship) return res.status(404).json({ error: 'Weekly plan not found.' });
    res.json({ internship });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/internship/weekly-plans/:id', (req, res) => {
  const internship = deleteWeeklyPlan(req.params.id);
  if (!internship) return res.status(404).json({ error: 'Weekly plan not found.' });
  res.json({ internship });
});

app.post('/api/internship/weekly-plans/:id/goals', (req, res) => {
  try {
    const internship = addWeeklyGoal(req.params.id, req.body?.title);
    if (!internship) return res.status(404).json({ error: 'Weekly plan not found.' });
    res.status(201).json({ internship });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/internship/weekly-goals/:goalId', (req, res) => {
  const internship = toggleWeeklyGoal(req.params.goalId, req.body?.completed);
  if (!internship) return res.status(404).json({ error: 'Weekly goal not found.' });
  res.json({ internship });
});

app.delete('/api/internship/weekly-goals/:goalId', (req, res) => {
  const internship = deleteWeeklyGoal(req.params.goalId);
  if (!internship) return res.status(404).json({ error: 'Weekly goal not found.' });
  res.json({ internship });
});

// ============================
// PER-TASK LIVE TIMERS & TIME LOGS
// ============================

app.get('/api/timers', (_req, res) => {
  res.json({
    activeTimer: getActiveTimer(),
    timeLogs: getTimeLogs(),
  });
});

app.post('/api/timers/start', (req, res) => {
  try {
    const { scope, targetId } = req.body || {};
    if (!scope || !targetId) {
      return res.status(400).json({ error: 'scope and targetId are required.' });
    }
    const result = startTaskTimer(scope, targetId);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/timers/pause', (_req, res) => {
  try {
    const result = pauseTaskTimer();
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/timers/resume', (_req, res) => {
  try {
    const result = resumeTaskTimer();
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/timers/stop', (_req, res) => {
  try {
    const result = stopTaskTimer();
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/time-logs/:id', (req, res) => {
  const result = deleteTimeLog(req.params.id);
  if (!result) return res.status(404).json({ error: 'Time log not found.' });
  res.json(result);
});

// ============================
// DATE-WISE DAILY PLANNER & ARCHIVE
// ============================

app.get('/api/planner', (_req, res) => {
  res.json({ planner: getPlannerState() });
});

app.put('/api/planner/pages/:date', (req, res) => {
  try {
    const planner = savePlannerPageNotes(req.params.date, req.body?.notes ?? '');
    res.json({ planner });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/planner/pages/:date/archive', (req, res) => {
  try {
    const archived = req.body?.archived !== false;
    const planner = archivePlannerPage(req.params.date, archived);
    res.json({ planner });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/planner/pages/:date', (req, res) => {
  try {
    const planner = deletePlannerPage(req.params.date);
    res.json({ planner });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/planner/items', (req, res) => {
  try {
    const { date, title } = req.body || {};
    const result = createPlannerItem(date, title);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/planner/items/:id', (req, res) => {
  try {
    const planner = updatePlannerItem(req.params.id, req.body || {});
    if (!planner) return res.status(404).json({ error: 'Planner item not found.' });
    res.json({ planner });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/planner/items/:id', (req, res) => {
  const planner = deletePlannerItem(req.params.id);
  if (!planner) return res.status(404).json({ error: 'Planner item not found.' });
  res.json({ planner });
});

app.post('/api/quests/:id/claim', (req, res) => {
  try {
    const result = claimDailyQuest(req.params.id);
    res.json({ ...result, stats: getGamificationState() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/focus/complete', (req, res) => {
  try {
    const { minutes = 25, courseId = null, lectureId = null } = req.body || {};
    const result = completeFocusSprint(minutes, courseId, lectureId);
    res.json({ ...result, stats: getGamificationState() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/profile', (req, res) => {
  try {
    const stats = updateProfileSettings(req.body || {});
    res.json({ stats });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/backup/export', (_req, res) => {
  const data = exportAllData();
  res.setHeader('Content-Disposition', 'attachment; filename="lecturequest-backup.json"');
  res.json(data);
});

app.post('/api/backup/import', (req, res) => {
  try {
    const data = importAllData(req.body);
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Serve production Vite build when available
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`LectureQuest API listening on http://localhost:${PORT}`);
});
