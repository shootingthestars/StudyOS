import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DB_PATH = process.env.LECTUREQUEST_DB_PATH
  ? path.resolve(process.env.LECTUREQUEST_DB_PATH)
  : path.join(DATA_DIR, 'lecturequest.db');
export const UPLOADS_DIR = process.env.LECTUREQUEST_UPLOADS_DIR
  ? path.resolve(process.env.LECTUREQUEST_UPLOADS_DIR)
  : path.join(DATA_DIR, 'uploads');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('video', 'playlist')),
    youtube_id TEXT NOT NULL,
    source_url TEXT NOT NULL,
    title TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    thumbnail_url TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'General',
    pinned INTEGER NOT NULL DEFAULT 0,
    target_date TEXT DEFAULT NULL,
    boss_bonus_awarded INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_watched_at TEXT DEFAULT NULL
  );

  CREATE TABLE IF NOT EXISTS lectures (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    video_id TEXT NOT NULL,
    title TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT '',
    thumbnail_url TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    watched_seconds INTEGER NOT NULL DEFAULT 0,
    high_water_seconds INTEGER NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0,
    completion_xp_awarded INTEGER NOT NULL DEFAULT 0,
    last_watched_at TEXT DEFAULT NULL,
    completed_at TEXT DEFAULT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_lectures_course ON lectures(course_id, position);

  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    lecture_id TEXT NOT NULL REFERENCES lectures(id) ON DELETE CASCADE,
    timestamp_seconds INTEGER NOT NULL DEFAULT 0,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_notes_lecture ON notes(lecture_id, timestamp_seconds);

  CREATE TABLE IF NOT EXISTS daily_activity (
    date TEXT PRIMARY KEY,
    study_seconds INTEGER NOT NULL DEFAULT 0,
    xp_earned INTEGER NOT NULL DEFAULT 0,
    lectures_completed INTEGER NOT NULL DEFAULT 0,
    focus_sprints INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS xp_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    amount INTEGER NOT NULL,
    label TEXT NOT NULL,
    course_id TEXT DEFAULT NULL,
    lecture_id TEXT DEFAULT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS achievements (
    id TEXT PRIMARY KEY,
    unlocked_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    total_xp INTEGER NOT NULL DEFAULT 0,
    daily_goal_minutes INTEGER NOT NULL DEFAULT 30,
    completion_threshold INTEGER NOT NULL DEFAULT 95,
    sound_enabled INTEGER NOT NULL DEFAULT 1,
    auto_advance INTEGER NOT NULL DEFAULT 1,
    playback_rate REAL NOT NULL DEFAULT 1.0,
    theme TEXT NOT NULL DEFAULT 'dark',
    daily_quests_claimed TEXT NOT NULL DEFAULT '{}'
  );

  INSERT OR IGNORE INTO user_profile (id) VALUES (1);
`);

try {
  db.exec(`ALTER TABLE user_profile ADD COLUMN theme TEXT NOT NULL DEFAULT 'dark'`);
} catch {
  // column already exists
}

try {
  db.exec(`ALTER TABLE user_profile ADD COLUMN selected_semester INTEGER NOT NULL DEFAULT 3`);
} catch {
  // column already exists
}

db.exec(`
  CREATE TABLE IF NOT EXISTS playlist_notes (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    lecture_id TEXT DEFAULT NULL REFERENCES lectures(id) ON DELETE SET NULL,
    kind TEXT NOT NULL CHECK (kind IN ('text', 'link', 'file')),
    title TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    link_url TEXT NOT NULL DEFAULT '',
    file_name TEXT NOT NULL DEFAULT '',
    storage_name TEXT NOT NULL DEFAULT '',
    mime_type TEXT NOT NULL DEFAULT '',
    file_size INTEGER NOT NULL DEFAULT 0,
    pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_playlist_notes_course
    ON playlist_notes(course_id, pinned DESC, created_at DESC);

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'done')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    tag TEXT NOT NULL DEFAULT 'General',
    due_date TEXT DEFAULT NULL,
    due_time TEXT DEFAULT '23:59',
    position INTEGER NOT NULL DEFAULT 0,
    xp_awarded INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    completed_at TEXT DEFAULT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status, position);

  CREATE TABLE IF NOT EXISTS academic_courses (
    id TEXT PRIMARY KEY,
    semester INTEGER NOT NULL DEFAULT 3,
    code TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    credits REAL NOT NULL DEFAULT 4,
    instructor TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_academic_courses_sem ON academic_courses(semester, created_at);

  CREATE TABLE IF NOT EXISTS academic_exams (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES academic_courses(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('quiz', 'mte', 'ete')),
    title TEXT NOT NULL,
    exam_date TEXT DEFAULT NULL,
    exam_time TEXT DEFAULT '09:00',
    max_marks REAL NOT NULL DEFAULT 100,
    obtained_marks REAL DEFAULT NULL,
    syllabus TEXT NOT NULL DEFAULT '',
    completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_academic_exams_course ON academic_exams(course_id, kind, exam_date);

  CREATE TABLE IF NOT EXISTS academic_materials (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES academic_courses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    xp_awarded INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_academic_materials_course ON academic_materials(course_id, position);

  CREATE TABLE IF NOT EXISTS calendar_items (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'General',
    date TEXT NOT NULL,
    time TEXT NOT NULL DEFAULT '09:00',
    is_deadline INTEGER NOT NULL DEFAULT 0,
    sorted_out INTEGER NOT NULL DEFAULT 0,
    sorted_out_at TEXT DEFAULT NULL,
    linked_type TEXT DEFAULT NULL,
    linked_id TEXT DEFAULT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_calendar_date ON calendar_items(date, sorted_out);

  CREATE TABLE IF NOT EXISTS internship_tasks (
    id TEXT PRIMARY KEY,
    parent_id TEXT DEFAULT NULL REFERENCES internship_tasks(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Prep',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planned', 'active', 'done')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    completed INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    xp_awarded INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_internship_tasks_parent ON internship_tasks(parent_id, position);

  CREATE TABLE IF NOT EXISTS internship_sources (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES internship_tasks(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'Link',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_internship_sources_task ON internship_sources(task_id, created_at);

  CREATE TABLE IF NOT EXISTS internship_task_notes (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES internship_tasks(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_internship_notes_task ON internship_task_notes(task_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS internship_weekly_plans (
    id TEXT PRIMARY KEY,
    week_start TEXT NOT NULL,
    week_label TEXT NOT NULL,
    goal_summary TEXT NOT NULL DEFAULT '',
    progress_pct INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_internship_weeks_start ON internship_weekly_plans(week_start DESC, created_at DESC);

  CREATE TABLE IF NOT EXISTS internship_weekly_goals (
    id TEXT PRIMARY KEY,
    plan_id TEXT NOT NULL REFERENCES internship_weekly_plans(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_internship_weekly_goals_plan ON internship_weekly_goals(plan_id, position);

  CREATE TABLE IF NOT EXISTS time_logs (
    id TEXT PRIMARY KEY,
    scope TEXT NOT NULL CHECK (scope IN ('task', 'internship')),
    target_id TEXT NOT NULL,
    target_title TEXT NOT NULL,
    root_title TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'General',
    date TEXT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_time_logs_date ON time_logs(date DESC, started_at DESC);
  CREATE INDEX IF NOT EXISTS idx_time_logs_target ON time_logs(scope, target_id);

  CREATE TABLE IF NOT EXISTS active_timer (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    scope TEXT NOT NULL CHECK (scope IN ('task', 'internship')),
    target_id TEXT NOT NULL,
    target_title TEXT NOT NULL,
    root_title TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'General',
    started_at TEXT NOT NULL
  );
`);

try {
  db.exec(`ALTER TABLE tasks ADD COLUMN time_spent_seconds INTEGER NOT NULL DEFAULT 0`);
} catch {
  // column already exists
}

try {
  db.exec(`ALTER TABLE internship_tasks ADD COLUMN time_spent_seconds INTEGER NOT NULL DEFAULT 0`);
} catch {
  // column already exists
}

for (const ddl of [
  `ALTER TABLE active_timer ADD COLUMN is_paused INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE active_timer ADD COLUMN paused_at TEXT`,
  `ALTER TABLE active_timer ADD COLUMN accumulated_ms INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE active_timer ADD COLUMN session_started_at TEXT`,
  `ALTER TABLE tasks ADD COLUMN archived INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE tasks ADD COLUMN archived_at TEXT DEFAULT NULL`,
  `ALTER TABLE internship_tasks ADD COLUMN archived INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE internship_tasks ADD COLUMN archived_at TEXT DEFAULT NULL`,
]) {
  try {
    db.exec(ddl);
  } catch {
    // column already exists
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS planner_pages (
    date TEXT PRIMARY KEY,
    notes TEXT NOT NULL DEFAULT '',
    archived INTEGER NOT NULL DEFAULT 0,
    archived_at TEXT DEFAULT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS planner_items (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    archived_at TEXT DEFAULT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_planner_items_date ON planner_items(date, position ASC, created_at ASC);
`);

export const ACHIEVEMENTS_CATALOG = [
  {
    id: 'first_quest',
    title: 'Quest Accepted',
    description: 'Add your first YouTube lecture or playlist',
    xp: 50,
    icon: 'Compass',
  },
  {
    id: 'first_clear',
    title: 'First Blood',
    description: 'Complete your first lecture 100%',
    xp: 100,
    icon: 'CheckCircle2',
  },
  {
    id: 'playlist_starter',
    title: 'Campaign Ready',
    description: 'Import a multi-video YouTube playlist',
    xp: 75,
    icon: 'Layers',
  },
  {
    id: 'playlist_conqueror',
    title: 'Boss Defeated',
    description: 'Complete every lecture in a playlist',
    xp: 500,
    icon: 'Crown',
  },
  {
    id: 'streak_3',
    title: 'Momentum Ignited',
    description: 'Study 3 days in a row',
    xp: 150,
    icon: 'Flame',
  },
  {
    id: 'streak_7',
    title: 'Unstoppable Week',
    description: 'Maintain a 7-day study streak',
    xp: 350,
    icon: 'Zap',
  },
  {
    id: 'hour_scholar',
    title: '60-Minute Club',
    description: 'Log 60+ minutes of study in one day',
    xp: 150,
    icon: 'Clock',
  },
  {
    id: 'xp_1000',
    title: 'XP Hunter',
    description: 'Reach 1,000 total XP across your study quests',
    xp: 150,
    icon: 'BookOpen',
  },
  {
    id: 'library_5',
    title: 'Curriculum Builder',
    description: 'Track 5 or more courses or videos',
    xp: 100,
    icon: 'Library',
  },
  {
    id: 'ten_cleared',
    title: 'Deca-Scholar',
    description: 'Complete 10 lectures across your library',
    xp: 250,
    icon: 'Trophy',
  },
];

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeLevelInfo(totalXp) {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let needed = 150;
  while (remaining >= needed) {
    remaining -= needed;
    level++;
    needed = 150 + (level - 1) * 75;
  }

  let rank = 'Initiate Listener';
  if (level >= 31) rank = 'Grandmaster Polymath';
  else if (level >= 22) rank = 'Knowledge Architect';
  else if (level >= 15) rank = 'Lecture Slayer';
  else if (level >= 10) rank = 'Deep Work Ranger';
  else if (level >= 6) rank = 'Scholar Explorer';
  else if (level >= 3) rank = 'Focus Apprentice';

  return {
    level,
    rank,
    totalXp: Math.floor(totalXp),
    currentLevelXp: remaining,
    nextLevelXp: needed,
    progressPct: Math.min(100, Math.round((remaining / needed) * 100)),
  };
}

function ensureTodayActivity(dateStr = todayKey()) {
  db.prepare(`INSERT OR IGNORE INTO daily_activity (date) VALUES (?)`).run(dateStr);
}

export function grantXp(amount, eventType, label, courseId = null, lectureId = null) {
  const cleanAmount = Math.max(0, Math.round(amount));
  if (cleanAmount <= 0) return 0;

  const now = new Date().toISOString();
  const today = todayKey();
  ensureTodayActivity(today);

  db.prepare(`UPDATE user_profile SET total_xp = total_xp + ? WHERE id = 1`).run(cleanAmount);
  db.prepare(`UPDATE daily_activity SET xp_earned = xp_earned + ? WHERE date = ?`).run(
    cleanAmount,
    today
  );
  db.prepare(
    `INSERT INTO xp_events (id, event_type, amount, label, course_id, lecture_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), eventType, cleanAmount, label, courseId, lectureId, now);

  return cleanAmount;
}

export function computeStreak() {
  const rows = db
    .prepare(
      `SELECT date, study_seconds, xp_earned, lectures_completed
       FROM daily_activity
       WHERE study_seconds > 0 OR lectures_completed > 0 OR xp_earned >= 20
       ORDER BY date DESC`
    )
    .all();

  if (rows.length === 0) return { currentStreak: 0, longestStreak: 0, studiedToday: false };

  const activeSet = new Set(rows.map((r) => r.date));
  const today = new Date();
  const todayStr = todayKey(today);
  const studiedToday = activeSet.has(todayStr);

  // Current streak counts from today if active today, otherwise from yesterday if active yesterday
  let currentStreak = 0;
  const cursor = new Date(today);
  if (!studiedToday) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeSet.has(todayKey(cursor))) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Longest streak
  const sortedAsc = [...activeSet].sort();
  let longestStreak = 0;
  let run = 0;
  let prevDate = null;
  for (const dStr of sortedAsc) {
    const d = new Date(`${dStr}T00:00:00`);
    if (prevDate) {
      const diffDays = Math.round((d - prevDate) / 86400000);
      run = diffDays === 1 ? run + 1 : 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = d;
  }

  return { currentStreak, longestStreak, studiedToday };
}

export function evaluateAchievements() {
  const unlockedRows = db.prepare(`SELECT id, unlocked_at FROM achievements`).all();
  const unlockedSet = new Set(unlockedRows.map((r) => r.id));

  const courseCount = db.prepare(`SELECT COUNT(*) AS c FROM courses`).get().c;
  const playlistCount = db
    .prepare(`SELECT COUNT(*) AS c FROM courses WHERE type = 'playlist'`)
    .get().c;
  const completedLectures = db
    .prepare(`SELECT COUNT(*) AS c FROM lectures WHERE completed = 1`)
    .get().c;
  const completedPlaylists = db
    .prepare(`SELECT COUNT(*) AS c FROM courses WHERE type = 'playlist' AND boss_bonus_awarded = 1`)
    .get().c;
  const profile = db.prepare(`SELECT total_xp FROM user_profile WHERE id = 1`).get();
  const maxDaySeconds =
    db.prepare(`SELECT COALESCE(MAX(study_seconds), 0) AS m FROM daily_activity`).get().m || 0;
  const { currentStreak, longestStreak } = computeStreak();
  const bestStreak = Math.max(currentStreak, longestStreak);

  const checks = {
    first_quest: courseCount >= 1,
    first_clear: completedLectures >= 1,
    playlist_starter: playlistCount >= 1,
    playlist_conqueror: completedPlaylists >= 1,
    streak_3: bestStreak >= 3,
    streak_7: bestStreak >= 7,
    hour_scholar: maxDaySeconds >= 3600,
    xp_1000: (profile?.total_xp || 0) >= 1000,
    library_5: courseCount >= 5,
    ten_cleared: completedLectures >= 10,
  };

  const newlyUnlocked = [];
  const now = new Date().toISOString();

  for (const item of ACHIEVEMENTS_CATALOG) {
    if (!unlockedSet.has(item.id) && checks[item.id]) {
      db.prepare(`INSERT OR IGNORE INTO achievements (id, unlocked_at) VALUES (?, ?)`).run(
        item.id,
        now
      );
      grantXp(item.xp, 'achievement', `Badge: ${item.title}`);
      newlyUnlocked.push({ ...item, unlockedAt: now });
    }
  }

  return newlyUnlocked;
}

function hydrateCourse(courseRow) {
  if (!courseRow) return null;
  const lectures = db
    .prepare(
      `SELECT id, course_id AS courseId, video_id AS videoId, title, channel, thumbnail_url AS thumbnailUrl,
              position, duration_seconds AS durationSeconds, watched_seconds AS watchedSeconds,
              high_water_seconds AS highWaterSeconds, completed, completion_xp_awarded AS completionXpAwarded,
              last_watched_at AS lastWatchedAt, completed_at AS completedAt
       FROM lectures WHERE course_id = ? ORDER BY position ASC`
    )
    .all(courseRow.id)
    .map((l) => {
      const pct =
        l.completed
          ? 100
          : l.durationSeconds > 0
            ? Math.min(99, Math.round((l.watchedSeconds / l.durationSeconds) * 100))
            : 0;
      return {
        ...l,
        completed: Boolean(l.completed),
        completionXpAwarded: Boolean(l.completionXpAwarded),
        progressPct: pct,
      };
    });

  const legacyNotesCount = db
    .prepare(`SELECT COUNT(*) AS c FROM notes WHERE course_id = ?`)
    .get(courseRow.id).c;
  const playlistNotesCount = db
    .prepare(`SELECT COUNT(*) AS c FROM playlist_notes WHERE course_id = ?`)
    .get(courseRow.id).c;
  const notesCount = legacyNotesCount + playlistNotesCount;

  const totalDurationSeconds = lectures.reduce((s, l) => s + (l.durationSeconds || 0), 0);
  const totalWatchedSeconds = lectures.reduce((s, l) => {
    if (l.completed && l.durationSeconds > 0) return s + l.durationSeconds;
    return s + Math.min(l.watchedSeconds || 0, l.durationSeconds || l.watchedSeconds || 0);
  }, 0);
  const completedCount = lectures.filter((l) => l.completed).length;

  let progressPct = 0;
  if (lectures.length > 0) {
    if (completedCount === lectures.length) {
      progressPct = 100;
    } else if (totalDurationSeconds > 0) {
      progressPct = Math.min(99, Math.round((totalWatchedSeconds / totalDurationSeconds) * 100));
    } else {
      progressPct = Math.round((completedCount / lectures.length) * 100);
    }
  }

  // Next active lecture to push user to resume/complete
  const nextLecture =
    lectures.find((l) => !l.completed && l.watchedSeconds > 0) ||
    lectures.find((l) => !l.completed) ||
    lectures[0] ||
    null;

  return {
    id: courseRow.id,
    type: courseRow.type,
    youtubeId: courseRow.youtube_id,
    sourceUrl: courseRow.source_url,
    title: courseRow.title,
    channel: courseRow.channel,
    description: courseRow.description,
    thumbnailUrl: courseRow.thumbnail_url,
    category: courseRow.category,
    pinned: Boolean(courseRow.pinned),
    targetDate: courseRow.target_date,
    bossBonusAwarded: Boolean(courseRow.boss_bonus_awarded),
    createdAt: courseRow.created_at,
    updatedAt: courseRow.updated_at,
    lastWatchedAt: courseRow.last_watched_at,
    totalDurationSeconds,
    totalWatchedSeconds,
    completedCount,
    totalCount: lectures.length,
    progressPct,
    notesCount,
    nextLectureId: nextLecture?.id || null,
    lectures,
  };
}

export function getAllCourses() {
  const rows = db
    .prepare(
      `SELECT * FROM courses ORDER BY pinned DESC, COALESCE(last_watched_at, created_at) DESC`
    )
    .all();
  return rows.map(hydrateCourse);
}

export function getCourseById(courseId) {
  const row = db.prepare(`SELECT * FROM courses WHERE id = ?`).get(courseId);
  return hydrateCourse(row);
}

export function createCourse(payload) {
  const now = new Date().toISOString();
  const courseId = crypto.randomUUID();
  const items = payload.items || [];

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO courses (
        id, type, youtube_id, source_url, title, channel, description,
        thumbnail_url, category, pinned, target_date, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      courseId,
      payload.type,
      payload.youtubeId,
      payload.sourceUrl,
      payload.title,
      payload.channel || '',
      payload.description || '',
      payload.thumbnailUrl || '',
      payload.category || 'General',
      payload.pinned ? 1 : 0,
      payload.targetDate || null,
      now,
      now
    );

    const insertLecture = db.prepare(
      `INSERT INTO lectures (
        id, course_id, video_id, title, channel, thumbnail_url,
        position, duration_seconds, watched_seconds, high_water_seconds
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    items.forEach((item, idx) => {
      const initPos = Number(item.watchedSeconds) || 0;
      insertLecture.run(
        crypto.randomUUID(),
        courseId,
        item.videoId,
        item.title,
        item.channel || payload.channel || '',
        item.thumbnailUrl || '',
        idx,
        Math.max(0, Math.round(item.durationSeconds || 0)),
        initPos,
        initPos
      );
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const newlyUnlocked = evaluateAchievements();
  return { course: getCourseById(courseId), newlyUnlocked };
}

export function updateCourse(courseId, updates) {
  const existing = db.prepare(`SELECT * FROM courses WHERE id = ?`).get(courseId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextTitle = updates.title !== undefined ? String(updates.title).trim() : existing.title;
  const nextCategory =
    updates.category !== undefined ? String(updates.category).trim() || 'General' : existing.category;
  const nextChannel =
    updates.channel !== undefined ? String(updates.channel).trim() : existing.channel;
  const nextDescription =
    updates.description !== undefined ? String(updates.description) : existing.description;
  const nextPinned = updates.pinned !== undefined ? (updates.pinned ? 1 : 0) : existing.pinned;
  const nextTargetDate =
    updates.targetDate !== undefined ? updates.targetDate || null : existing.target_date;

  db.prepare(
    `UPDATE courses
     SET title = ?, category = ?, channel = ?, description = ?, pinned = ?, target_date = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    nextTitle || existing.title,
    nextCategory,
    nextChannel,
    nextDescription,
    nextPinned,
    nextTargetDate,
    now,
    courseId
  );

  return getCourseById(courseId);
}

export function syncPlaylistItems(courseId, fetchedItems) {
  const existing = db.prepare(`SELECT * FROM courses WHERE id = ?`).get(courseId);
  if (!existing) return null;

  const existingLectures = db
    .prepare(`SELECT id, video_id, position FROM lectures WHERE course_id = ?`)
    .all(courseId);
  const existingByVideoId = new Map(existingLectures.map((l) => [l.video_id, l]));

  const now = new Date().toISOString();
  let addedCount = 0;

  db.exec('BEGIN');
  try {
    const insertLecture = db.prepare(
      `INSERT INTO lectures (
        id, course_id, video_id, title, channel, thumbnail_url,
        position, duration_seconds
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const updateMeta = db.prepare(
      `UPDATE lectures SET title = ?, position = ?, duration_seconds = CASE WHEN duration_seconds = 0 THEN ? ELSE duration_seconds END WHERE id = ?`
    );

    fetchedItems.forEach((item, idx) => {
      const match = existingByVideoId.get(item.videoId);
      if (match) {
        updateMeta.run(item.title, idx, Math.round(item.durationSeconds || 0), match.id);
      } else {
        addedCount++;
        insertLecture.run(
          crypto.randomUUID(),
          courseId,
          item.videoId,
          item.title,
          item.channel || existing.channel || '',
          item.thumbnailUrl || '',
          idx,
          Math.max(0, Math.round(item.durationSeconds || 0))
        );
      }
    });

    db.prepare(`UPDATE courses SET updated_at = ? WHERE id = ?`).run(now, courseId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { course: getCourseById(courseId), addedCount };
}

export function deleteCourse(courseId) {
  const res = db.prepare(`DELETE FROM courses WHERE id = ?`).run(courseId);
  if (res.changes > 0) {
    const courseUploadDir = path.join(UPLOADS_DIR, courseId);
    try {
      fs.rmSync(courseUploadDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup issues
    }
  }
  return res.changes > 0;
}

export function addLectureToCourse(courseId, item) {
  const course = db.prepare(`SELECT * FROM courses WHERE id = ?`).get(courseId);
  if (!course) return null;

  const maxPos =
    db.prepare(`SELECT COALESCE(MAX(position), -1) AS m FROM lectures WHERE course_id = ?`).get(courseId)
      .m ?? -1;
  const lectureId = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO lectures (
      id, course_id, video_id, title, channel, thumbnail_url, position, duration_seconds
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    lectureId,
    courseId,
    item.videoId,
    item.title,
    item.channel || course.channel || '',
    item.thumbnailUrl || '',
    maxPos + 1,
    Math.max(0, Math.round(item.durationSeconds || 0))
  );

  // If course was single video and now has >1 lecture, promote to playlist
  const count = db.prepare(`SELECT COUNT(*) AS c FROM lectures WHERE course_id = ?`).get(courseId).c;
  if (count > 1 && course.type === 'video') {
    db.prepare(`UPDATE courses SET type = 'playlist', updated_at = ? WHERE id = ?`).run(now, courseId);
  } else {
    db.prepare(`UPDATE courses SET updated_at = ? WHERE id = ?`).run(now, courseId);
  }

  return getCourseById(courseId);
}

export function deleteLecture(lectureId) {
  const lec = db.prepare(`SELECT course_id FROM lectures WHERE id = ?`).get(lectureId);
  if (!lec) return null;
  const count = db
    .prepare(`SELECT COUNT(*) AS c FROM lectures WHERE course_id = ?`)
    .get(lec.course_id).c;
  if (count <= 1) {
    // Delete the whole course if it was the only lecture
    deleteCourse(lec.course_id);
    return { deletedCourse: true, course: null };
  }
  db.prepare(`DELETE FROM lectures WHERE id = ?`).run(lectureId);
  return { deletedCourse: false, course: getCourseById(lec.course_id) };
}

/**
 * Core gamified progress update handler.
 * Supports:
 * - Automated live playback sync (`source: 'player'`)
 * - Manual slider scrub (`source: 'slider'`)
 * - Direct complete / uncomplete / reset (`completed: true/false`)
 */
export function updateLectureProgress(lectureId, payload) {
  const lec = db.prepare(`SELECT * FROM lectures WHERE id = ?`).get(lectureId);
  if (!lec) return null;

  const course = db.prepare(`SELECT * FROM courses WHERE id = ?`).get(lec.course_id);
  const profile = db.prepare(`SELECT * FROM user_profile WHERE id = 1`).get();
  const threshold = (profile?.completion_threshold || 95) / 100;
  const now = new Date().toISOString();
  const today = todayKey();
  ensureTodayActivity(today);

  const prevLevel = computeLevelInfo(profile.total_xp).level;

  let durationSeconds =
    payload.durationSeconds && payload.durationSeconds > 0
      ? Math.round(payload.durationSeconds)
      : lec.duration_seconds;

  let watchedSeconds =
    payload.watchedSeconds !== undefined
      ? Math.max(0, Math.round(payload.watchedSeconds))
      : lec.watched_seconds;

  if (durationSeconds > 0 && watchedSeconds > durationSeconds) {
    watchedSeconds = durationSeconds;
  }

  let completed = lec.completed === 1;
  if (payload.completed !== undefined) {
    completed = Boolean(payload.completed);
    if (completed && durationSeconds > 0 && payload.watchedSeconds === undefined) {
      watchedSeconds = durationSeconds;
    } else if (!completed && payload.watchedSeconds === undefined && payload.reset) {
      watchedSeconds = 0;
    }
  } else if (durationSeconds > 0 && watchedSeconds / durationSeconds >= threshold) {
    completed = true;
  } else if (durationSeconds > 0 && watchedSeconds / durationSeconds < threshold && payload.source === 'slider') {
    // Allow dragging the slider below completion threshold to reopen an episode
    completed = false;
  }

  let xpGained = 0;
  const xpReasons = [];

  // 1. Live player watch time XP + daily study seconds
  const studyDelta = Math.max(0, Math.min(60, Math.round(payload.studyDeltaSeconds || 0)));
  if (studyDelta > 0) {
    db.prepare(`UPDATE daily_activity SET study_seconds = study_seconds + ? WHERE date = ?`).run(
      studyDelta,
      today
    );
    // 10 XP per minute (1 XP per 6 seconds)
    const watchXp = Math.max(1, Math.round(studyDelta / 6));
    xpGained += grantXp(watchXp, 'watch', `Watched ${lec.title}`, lec.course_id, lec.id);
  }

  // 2. Manual slider progress XP (only for newly reached seconds beyond high_water_seconds)
  let nextHighWater = Math.max(lec.high_water_seconds, watchedSeconds);
  if (payload.source === 'slider' && watchedSeconds > lec.high_water_seconds) {
    const newProgressSec = watchedSeconds - lec.high_water_seconds;
    // 4 XP per newly covered minute via manual slider, plus record reasonable study minutes if first log
    const sliderXp = Math.min(180, Math.max(1, Math.round((newProgressSec / 60) * 4)));
    xpGained += grantXp(sliderXp, 'watch', `Progress updated: ${lec.title}`, lec.course_id, lec.id);
    if (studyDelta === 0) {
      const creditStudy = Math.min(newProgressSec, 3600);
      db.prepare(`UPDATE daily_activity SET study_seconds = study_seconds + ? WHERE date = ?`).run(
        creditStudy,
        today
      );
    }
  }

  // 3. Lecture Clear Bonus XP (only awarded once per lecture!)
  let nextCompletionAwarded = lec.completion_xp_awarded;
  if (completed && lec.completion_xp_awarded === 0) {
    nextCompletionAwarded = 1;
    const clearBonus = 100;
    xpGained += grantXp(clearBonus, 'lecture_clear', `Completed: ${lec.title}`, lec.course_id, lec.id);
    xpReasons.push(`Lecture Cleared +${clearBonus} XP`);
    db.prepare(
      `UPDATE daily_activity SET lectures_completed = lectures_completed + 1 WHERE date = ?`
    ).run(today);
  }

  const completedAt = completed ? lec.completed_at || now : null;

  db.prepare(
    `UPDATE lectures
     SET duration_seconds = ?, watched_seconds = ?, high_water_seconds = ?,
         completed = ?, completion_xp_awarded = ?, last_watched_at = ?, completed_at = ?
     WHERE id = ?`
  ).run(
    durationSeconds,
    watchedSeconds,
    nextHighWater,
    completed ? 1 : 0,
    nextCompletionAwarded,
    now,
    completedAt,
    lectureId
  );

  db.prepare(`UPDATE courses SET last_watched_at = ?, updated_at = ? WHERE id = ?`).run(
    now,
    now,
    lec.course_id
  );

  // 4. Playlist Boss Clear Bonus XP if every lecture in a playlist is completed
  let playlistCompletedNow = false;
  if (course && course.type === 'playlist' && course.boss_bonus_awarded === 0) {
    const remaining = db
      .prepare(`SELECT COUNT(*) AS c FROM lectures WHERE course_id = ? AND completed = 0`)
      .get(course.id).c;
    if (remaining === 0) {
      playlistCompletedNow = true;
      db.prepare(`UPDATE courses SET boss_bonus_awarded = 1 WHERE id = ?`).run(course.id);
      const bossBonus = 500;
      xpGained += grantXp(
        bossBonus,
        'playlist_boss',
        `Playlist Conquered: ${course.title}`,
        course.id,
        null
      );
      xpReasons.push(`Playlist Boss Cleared +${bossBonus} XP`);
    }
  }

  const newlyUnlocked = evaluateAchievements();
  const updatedProfile = db.prepare(`SELECT * FROM user_profile WHERE id = 1`).get();
  const newLevelInfo = computeLevelInfo(updatedProfile.total_xp);

  return {
    course: getCourseById(lec.course_id),
    xpGained,
    xpReasons,
    leveledUp: newLevelInfo.level > prevLevel,
    newLevel: newLevelInfo.level,
    lectureCompletedNow: completed && lec.completed === 0,
    playlistCompletedNow,
    newlyUnlocked,
  };
}

export function getNotesForCourse(courseId) {
  return db
    .prepare(
      `SELECT id, course_id AS courseId, lecture_id AS lectureId,
              timestamp_seconds AS timestampSeconds, content,
              created_at AS createdAt, updated_at AS updatedAt
       FROM notes WHERE course_id = ? ORDER BY timestamp_seconds ASC, created_at DESC`
    )
    .all(courseId);
}

export function createNote({ courseId, lectureId, timestampSeconds, content }) {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO notes (id, course_id, lecture_id, timestamp_seconds, content, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, courseId, lectureId, Math.max(0, Math.round(timestampSeconds || 0)), content.trim(), now, now);

  const newlyUnlocked = evaluateAchievements();
  const note = db
    .prepare(
      `SELECT id, course_id AS courseId, lecture_id AS lectureId,
              timestamp_seconds AS timestampSeconds, content,
              created_at AS createdAt, updated_at AS updatedAt
       FROM notes WHERE id = ?`
    )
    .get(id);
  return { note, newlyUnlocked };
}

export function updateNote(noteId, { content, timestampSeconds }) {
  const existing = db.prepare(`SELECT * FROM notes WHERE id = ?`).get(noteId);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(`UPDATE notes SET content = ?, timestamp_seconds = ?, updated_at = ? WHERE id = ?`).run(
    content !== undefined ? content.trim() : existing.content,
    timestampSeconds !== undefined ? Math.max(0, Math.round(timestampSeconds)) : existing.timestamp_seconds,
    now,
    noteId
  );
  return db
    .prepare(
      `SELECT id, course_id AS courseId, lecture_id AS lectureId,
              timestamp_seconds AS timestampSeconds, content,
              created_at AS createdAt, updated_at AS updatedAt
       FROM notes WHERE id = ?`
    )
    .get(noteId);
}

export function deleteNote(noteId) {
  return db.prepare(`DELETE FROM notes WHERE id = ?`).run(noteId).changes > 0;
}

function formatPlaylistNote(row) {
  if (!row) return null;
  return {
    id: row.id,
    courseId: row.course_id,
    lectureId: row.lecture_id || null,
    kind: row.kind,
    title: row.title,
    content: row.content,
    linkUrl: row.link_url,
    fileName: row.file_name,
    storageName: row.storage_name,
    mimeType: row.mime_type,
    fileSize: row.file_size,
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getPlaylistNotes(courseId) {
  const rows = db
    .prepare(
      `SELECT * FROM playlist_notes
       WHERE course_id = ?
       ORDER BY pinned DESC, created_at DESC`
    )
    .all(courseId);
  return rows.map(formatPlaylistNote);
}

export function getPlaylistNoteById(noteId) {
  const row = db.prepare(`SELECT * FROM playlist_notes WHERE id = ?`).get(noteId);
  return formatPlaylistNote(row);
}

export function createPlaylistNote(payload) {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO playlist_notes (
      id, course_id, lecture_id, kind, title, content, link_url,
      file_name, storage_name, mime_type, file_size, pinned, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    payload.courseId,
    payload.lectureId || null,
    payload.kind,
    (payload.title || '').trim(),
    (payload.content || '').trim(),
    (payload.linkUrl || '').trim(),
    payload.fileName || '',
    payload.storageName || '',
    payload.mimeType || '',
    Number(payload.fileSize) || 0,
    payload.pinned ? 1 : 0,
    now,
    now
  );
  return getPlaylistNoteById(id);
}

export function updatePlaylistNote(noteId, updates) {
  const existing = db.prepare(`SELECT * FROM playlist_notes WHERE id = ?`).get(noteId);
  if (!existing) return null;
  const now = new Date().toISOString();

  const title = updates.title !== undefined ? String(updates.title).trim() : existing.title;
  const content = updates.content !== undefined ? String(updates.content).trim() : existing.content;
  const linkUrl = updates.linkUrl !== undefined ? String(updates.linkUrl).trim() : existing.link_url;
  const lectureId =
    updates.lectureId !== undefined ? updates.lectureId || null : existing.lecture_id;
  const pinned = updates.pinned !== undefined ? (updates.pinned ? 1 : 0) : existing.pinned;

  db.prepare(
    `UPDATE playlist_notes
     SET title = ?, content = ?, link_url = ?, lecture_id = ?, pinned = ?, updated_at = ?
     WHERE id = ?`
  ).run(title, content, linkUrl, lectureId, pinned, now, noteId);

  return getPlaylistNoteById(noteId);
}

export function deletePlaylistNote(noteId) {
  const existing = db.prepare(`SELECT * FROM playlist_notes WHERE id = ?`).get(noteId);
  if (!existing) return null;
  db.prepare(`DELETE FROM playlist_notes WHERE id = ?`).run(noteId);

  if (existing.storage_name) {
    const absPath = path.resolve(UPLOADS_DIR, existing.storage_name);
    if (absPath.startsWith(UPLOADS_DIR)) {
      try {
        if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
      } catch {
        // ignore unlink errors
      }
    }
  }
  return { deleted: true, courseId: existing.course_id };
}

export function computeDailyQuests(todayRow, profile) {
  const claimedMap = JSON.parse(profile.daily_quests_claimed || '{}');
  const todayStr = todayKey();
  const claimedToday = new Set(claimedMap[todayStr] || []);
  const goalMins = profile.daily_goal_minutes || 30;
  const studiedMins = Math.floor((todayRow?.study_seconds || 0) / 60);
  const completedToday = todayRow?.lectures_completed || 0;
  const focusSprints = todayRow?.focus_sprints || 0;

  return [
    {
      id: 'quest_daily_goal',
      title: `Study ${goalMins} minutes today`,
      progress: Math.min(goalMins, studiedMins),
      target: goalMins,
      unit: 'min',
      xpReward: 120,
      completed: studiedMins >= goalMins,
      claimed: claimedToday.has('quest_daily_goal'),
    },
    {
      id: 'quest_clear_lecture',
      title: 'Finish 1 lecture today',
      progress: Math.min(1, completedToday),
      target: 1,
      unit: 'lecture',
      xpReward: 100,
      completed: completedToday >= 1,
      claimed: claimedToday.has('quest_clear_lecture'),
    },
    {
      id: 'quest_deep_push',
      title: 'Finish 2 lectures today',
      progress: Math.min(2, completedToday),
      target: 2,
      unit: 'lectures',
      xpReward: 180,
      completed: completedToday >= 2,
      claimed: claimedToday.has('quest_deep_push'),
    },
  ];
}

export function claimDailyQuest(questId) {
  const todayStr = todayKey();
  ensureTodayActivity(todayStr);
  const profile = db.prepare(`SELECT * FROM user_profile WHERE id = 1`).get();
  const todayRow = db.prepare(`SELECT * FROM daily_activity WHERE date = ?`).get(todayStr);
  const quests = computeDailyQuests(todayRow, profile);
  const target = quests.find((q) => q.id === questId);

  if (!target) throw new Error('Unknown daily quest.');
  if (!target.completed) throw new Error('Quest requirements are not completed yet.');
  if (target.claimed) throw new Error('Daily quest already claimed today.');

  const prevLevel = computeLevelInfo(profile.total_xp).level;
  const claimedMap = JSON.parse(profile.daily_quests_claimed || '{}');
  claimedMap[todayStr] = [...new Set([...(claimedMap[todayStr] || []), questId])];

  db.prepare(`UPDATE user_profile SET daily_quests_claimed = ? WHERE id = 1`).run(
    JSON.stringify(claimedMap)
  );
  const xpGained = grantXp(target.xpReward, 'daily_quest', `Daily Quest: ${target.title}`);
  const updatedProfile = db.prepare(`SELECT * FROM user_profile WHERE id = 1`).get();
  const newLevelInfo = computeLevelInfo(updatedProfile.total_xp);

  return {
    xpGained,
    leveledUp: newLevelInfo.level > prevLevel,
    newLevel: newLevelInfo.level,
  };
}

export function completeFocusSprint(minutes = 25, courseId = null, lectureId = null) {
  const todayStr = todayKey();
  ensureTodayActivity(todayStr);
  const profile = db.prepare(`SELECT * FROM user_profile WHERE id = 1`).get();
  const prevLevel = computeLevelInfo(profile.total_xp).level;

  db.prepare(`UPDATE daily_activity SET focus_sprints = focus_sprints + 1 WHERE date = ?`).run(
    todayStr
  );
  const bonus = Math.max(50, Math.round(minutes * 3));
  const xpGained = grantXp(bonus, 'focus_sprint', `${minutes}m Focus Sprint Completed`, courseId, lectureId);

  const updatedProfile = db.prepare(`SELECT * FROM user_profile WHERE id = 1`).get();
  const newLevelInfo = computeLevelInfo(updatedProfile.total_xp);
  const newlyUnlocked = evaluateAchievements();

  return {
    xpGained,
    leveledUp: newLevelInfo.level > prevLevel,
    newLevel: newLevelInfo.level,
    newlyUnlocked,
  };
}

export function updateProfileSettings(updates) {
  const existing = db.prepare(`SELECT * FROM user_profile WHERE id = 1`).get();
  const dailyGoalMinutes =
    updates.dailyGoalMinutes !== undefined
      ? Math.max(5, Math.min(480, Number(updates.dailyGoalMinutes) || 30))
      : existing.daily_goal_minutes;
  const completionThreshold =
    updates.completionThreshold !== undefined
      ? Math.max(70, Math.min(100, Number(updates.completionThreshold) || 95))
      : existing.completion_threshold;
  const soundEnabled =
    updates.soundEnabled !== undefined ? (updates.soundEnabled ? 1 : 0) : existing.sound_enabled;
  const autoAdvance =
    updates.autoAdvance !== undefined ? (updates.autoAdvance ? 1 : 0) : existing.auto_advance;
  const playbackRate =
    updates.playbackRate !== undefined
      ? Math.max(0.5, Math.min(3, Number(updates.playbackRate) || 1))
      : existing.playback_rate;
  const theme =
    updates.theme === 'light' || updates.theme === 'dark' ? updates.theme : existing.theme || 'dark';
  const selectedSemester =
    updates.selectedSemester !== undefined
      ? Math.max(1, Math.min(12, Number(updates.selectedSemester) || 3))
      : existing.selected_semester || 3;

  db.prepare(
    `UPDATE user_profile
     SET daily_goal_minutes = ?, completion_threshold = ?, sound_enabled = ?, auto_advance = ?, playback_rate = ?, theme = ?, selected_semester = ?
     WHERE id = 1`
  ).run(
    dailyGoalMinutes,
    completionThreshold,
    soundEnabled,
    autoAdvance,
    playbackRate,
    theme,
    selectedSemester
  );

  return getGamificationState();
}

export function getGamificationState() {
  const todayStr = todayKey();
  ensureTodayActivity(todayStr);

  const profile = db.prepare(`SELECT * FROM user_profile WHERE id = 1`).get();
  const todayRow = db.prepare(`SELECT * FROM daily_activity WHERE date = ?`).get(todayStr);
  const levelInfo = computeLevelInfo(profile.total_xp);
  const streak = computeStreak();
  const dailyQuests = computeDailyQuests(todayRow, profile);

  const unlockedRows = db.prepare(`SELECT id, unlocked_at FROM achievements`).all();
  const unlockedMap = new Map(unlockedRows.map((r) => [r.id, r.unlocked_at]));
  const achievements = ACHIEVEMENTS_CATALOG.map((item) => ({
    ...item,
    unlocked: unlockedMap.has(item.id),
    unlockedAt: unlockedMap.get(item.id) || null,
  }));

  const totals = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM courses) AS totalCourses,
         (SELECT COUNT(*) FROM lectures) AS totalLectures,
         (SELECT COUNT(*) FROM lectures WHERE completed = 1) AS completedLectures,
         (SELECT COALESCE(SUM(study_seconds), 0) FROM daily_activity) AS totalStudySeconds`
    )
    .get();

  const activityHistory = db
    .prepare(
      `SELECT date, study_seconds AS studySeconds, xp_earned AS xpEarned,
              lectures_completed AS lecturesCompleted, focus_sprints AS focusSprints
       FROM daily_activity
       ORDER BY date DESC
       LIMIT 84`
    )
    .all();

  const recentXpEvents = db
    .prepare(
      `SELECT id, event_type AS eventType, amount, label, course_id AS courseId, created_at AS createdAt
       FROM xp_events
       ORDER BY created_at DESC
       LIMIT 15`
    )
    .all();

  return {
    profile: {
      ...levelInfo,
      dailyGoalMinutes: profile.daily_goal_minutes,
      completionThreshold: profile.completion_threshold,
      soundEnabled: Boolean(profile.sound_enabled),
      autoAdvance: Boolean(profile.auto_advance),
      playbackRate: profile.playback_rate,
      theme: profile.theme === 'light' ? 'light' : 'dark',
      selectedSemester: profile.selected_semester || 3,
    },
    streak,
    today: {
      date: todayStr,
      studySeconds: todayRow?.study_seconds || 0,
      studyMinutes: Math.floor((todayRow?.study_seconds || 0) / 60),
      xpEarned: todayRow?.xp_earned || 0,
      lecturesCompleted: todayRow?.lectures_completed || 0,
      focusSprints: todayRow?.focus_sprints || 0,
    },
    dailyQuests,
    achievements,
    totals,
    activityHistory,
    recentXpEvents,
  };
}

export function exportAllData() {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: db.prepare(`SELECT * FROM user_profile WHERE id = 1`).get(),
    courses: db.prepare(`SELECT * FROM courses`).all(),
    lectures: db.prepare(`SELECT * FROM lectures`).all(),
    notes: db.prepare(`SELECT * FROM notes`).all(),
    playlist_notes: db.prepare(`SELECT * FROM playlist_notes`).all(),
    tasks: db.prepare(`SELECT * FROM tasks`).all(),
    academic_courses: db.prepare(`SELECT * FROM academic_courses`).all(),
    academic_exams: db.prepare(`SELECT * FROM academic_exams`).all(),
    academic_materials: db.prepare(`SELECT * FROM academic_materials`).all(),
    calendar_items: db.prepare(`SELECT * FROM calendar_items`).all(),
    internship_tasks: db.prepare(`SELECT * FROM internship_tasks`).all(),
    internship_sources: db.prepare(`SELECT * FROM internship_sources`).all(),
    internship_task_notes: db.prepare(`SELECT * FROM internship_task_notes`).all(),
    internship_weekly_plans: db.prepare(`SELECT * FROM internship_weekly_plans`).all(),
    internship_weekly_goals: db.prepare(`SELECT * FROM internship_weekly_goals`).all(),
    time_logs: db.prepare(`SELECT * FROM time_logs`).all(),
    planner_pages: db.prepare(`SELECT * FROM planner_pages`).all(),
    planner_items: db.prepare(`SELECT * FROM planner_items`).all(),
    daily_activity: db.prepare(`SELECT * FROM daily_activity`).all(),
    achievements: db.prepare(`SELECT * FROM achievements`).all(),
    xp_events: db.prepare(`SELECT * FROM xp_events ORDER BY created_at DESC LIMIT 200`).all(),
  };
}

export function importAllData(backup) {
  if (!backup || !Array.isArray(backup.courses) || !Array.isArray(backup.lectures)) {
    throw new Error('Invalid LectureQuest backup file format.');
  }

  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM active_timer; DELETE FROM time_logs; DELETE FROM planner_items; DELETE FROM planner_pages; DELETE FROM internship_weekly_goals; DELETE FROM internship_weekly_plans; DELETE FROM internship_task_notes; DELETE FROM internship_sources; DELETE FROM internship_tasks; DELETE FROM calendar_items; DELETE FROM academic_materials; DELETE FROM academic_exams; DELETE FROM academic_courses; DELETE FROM tasks; DELETE FROM playlist_notes; DELETE FROM notes; DELETE FROM lectures; DELETE FROM courses; DELETE FROM daily_activity; DELETE FROM achievements; DELETE FROM xp_events;');

    if (backup.profile) {
      db.prepare(
        `UPDATE user_profile
         SET total_xp = ?, daily_goal_minutes = ?, completion_threshold = ?,
             sound_enabled = ?, auto_advance = ?, playback_rate = ?, theme = ?, selected_semester = ?, daily_quests_claimed = ?
         WHERE id = 1`
      ).run(
        backup.profile.total_xp || 0,
        backup.profile.daily_goal_minutes || 30,
        backup.profile.completion_threshold || 95,
        backup.profile.sound_enabled ?? 1,
        backup.profile.auto_advance ?? 1,
        backup.profile.playback_rate || 1,
        backup.profile.theme === 'light' ? 'light' : 'dark',
        backup.profile.selected_semester || 3,
        backup.profile.daily_quests_claimed || '{}'
      );
    }

    const insCourse = db.prepare(
      `INSERT INTO courses (
        id, type, youtube_id, source_url, title, channel, description,
        thumbnail_url, category, pinned, target_date, boss_bonus_awarded,
        created_at, updated_at, last_watched_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of backup.courses) {
      insCourse.run(
        c.id,
        c.type,
        c.youtube_id,
        c.source_url,
        c.title,
        c.channel || '',
        c.description || '',
        c.thumbnail_url || '',
        c.category || 'General',
        c.pinned || 0,
        c.target_date || null,
        c.boss_bonus_awarded || 0,
        c.created_at,
        c.updated_at,
        c.last_watched_at || null
      );
    }

    const insLec = db.prepare(
      `INSERT INTO lectures (
        id, course_id, video_id, title, channel, thumbnail_url, position,
        duration_seconds, watched_seconds, high_water_seconds, completed,
        completion_xp_awarded, last_watched_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const l of backup.lectures) {
      insLec.run(
        l.id,
        l.course_id,
        l.video_id,
        l.title,
        l.channel || '',
        l.thumbnail_url || '',
        l.position || 0,
        l.duration_seconds || 0,
        l.watched_seconds || 0,
        l.high_water_seconds || 0,
        l.completed || 0,
        l.completion_xp_awarded || 0,
        l.last_watched_at || null,
        l.completed_at || null
      );
    }

    if (Array.isArray(backup.notes)) {
      const insNote = db.prepare(
        `INSERT INTO notes (id, course_id, lecture_id, timestamp_seconds, content, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const n of backup.notes) {
        insNote.run(
          n.id,
          n.course_id,
          n.lecture_id,
          n.timestamp_seconds || 0,
          n.content,
          n.created_at,
          n.updated_at
        );
      }
    }

    if (Array.isArray(backup.playlist_notes)) {
      const insPn = db.prepare(
        `INSERT INTO playlist_notes (
          id, course_id, lecture_id, kind, title, content, link_url,
          file_name, storage_name, mime_type, file_size, pinned, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const pn of backup.playlist_notes) {
        insPn.run(
          pn.id,
          pn.course_id,
          pn.lecture_id || null,
          pn.kind,
          pn.title || '',
          pn.content || '',
          pn.link_url || '',
          pn.file_name || '',
          pn.storage_name || '',
          pn.mime_type || '',
          pn.file_size || 0,
          pn.pinned || 0,
          pn.created_at,
          pn.updated_at
        );
      }
    }

    if (Array.isArray(backup.daily_activity)) {
      const insAct = db.prepare(
        `INSERT INTO daily_activity (date, study_seconds, xp_earned, lectures_completed, focus_sprints)
         VALUES (?, ?, ?, ?, ?)`
      );
      for (const a of backup.daily_activity) {
        insAct.run(
          a.date,
          a.study_seconds || 0,
          a.xp_earned || 0,
          a.lectures_completed || 0,
          a.focus_sprints || 0
        );
      }
    }

    if (Array.isArray(backup.achievements)) {
      const insAch = db.prepare(`INSERT INTO achievements (id, unlocked_at) VALUES (?, ?)`);
      for (const ach of backup.achievements) {
        insAch.run(ach.id, ach.unlocked_at);
      }
    }

    if (Array.isArray(backup.xp_events)) {
      const insEv = db.prepare(
        `INSERT INTO xp_events (id, event_type, amount, label, course_id, lecture_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ev of backup.xp_events) {
        insEv.run(
          ev.id,
          ev.event_type,
          ev.amount,
          ev.label,
          ev.course_id || null,
          ev.lecture_id || null,
          ev.created_at
        );
      }
    }

    if (Array.isArray(backup.tasks)) {
      const insTask = db.prepare(
        `INSERT INTO tasks (id, title, description, status, priority, tag, due_date, due_time, position, xp_awarded, time_spent_seconds, archived, archived_at, created_at, updated_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const t of backup.tasks) {
        insTask.run(
          t.id,
          t.title,
          t.description || '',
          t.status || 'planned',
          t.priority || 'medium',
          t.tag || 'General',
          t.due_date || null,
          t.due_time || '23:59',
          t.position || 0,
          t.xp_awarded || 0,
          t.time_spent_seconds || 0,
          t.archived || 0,
          t.archived_at || null,
          t.created_at,
          t.updated_at,
          t.completed_at || null
        );
      }
    }

    if (Array.isArray(backup.academic_courses)) {
      const insAc = db.prepare(
        `INSERT INTO academic_courses (id, semester, code, name, credits, instructor, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ac of backup.academic_courses) {
        insAc.run(
          ac.id,
          ac.semester || 3,
          ac.code || '',
          ac.name,
          ac.credits ?? 4,
          ac.instructor || '',
          ac.notes || '',
          ac.created_at,
          ac.updated_at
        );
      }
    }

    if (Array.isArray(backup.academic_exams)) {
      const insEx = db.prepare(
        `INSERT INTO academic_exams (id, course_id, kind, title, exam_date, exam_time, max_marks, obtained_marks, syllabus, completed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ex of backup.academic_exams) {
        insEx.run(
          ex.id,
          ex.course_id,
          ex.kind,
          ex.title,
          ex.exam_date || null,
          ex.exam_time || '09:00',
          ex.max_marks ?? 100,
          ex.obtained_marks ?? null,
          ex.syllabus || '',
          ex.completed || 0,
          ex.created_at,
          ex.updated_at
        );
      }
    }

    if (Array.isArray(backup.academic_materials)) {
      const insMat = db.prepare(
        `INSERT INTO academic_materials (id, course_id, name, completed, position, xp_awarded, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const m of backup.academic_materials) {
        insMat.run(
          m.id,
          m.course_id,
          m.name,
          m.completed || 0,
          m.position || 0,
          m.xp_awarded || 0,
          m.created_at
        );
      }
    }

    if (Array.isArray(backup.calendar_items)) {
      const insCal = db.prepare(
        `INSERT INTO calendar_items (id, title, description, category, date, time, is_deadline, sorted_out, sorted_out_at, linked_type, linked_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ci of backup.calendar_items) {
        insCal.run(
          ci.id,
          ci.title,
          ci.description || '',
          ci.category || 'General',
          ci.date,
          ci.time || '09:00',
          ci.is_deadline || 0,
          ci.sorted_out || 0,
          ci.sorted_out_at || null,
          ci.linked_type || null,
          ci.linked_id || null,
          ci.created_at,
          ci.updated_at
        );
      }
    }

    if (Array.isArray(backup.internship_tasks)) {
      const insIt = db.prepare(
        `INSERT INTO internship_tasks (id, parent_id, title, description, category, status, priority, completed, position, xp_awarded, time_spent_seconds, archived, archived_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const it of backup.internship_tasks) {
        insIt.run(
          it.id,
          it.parent_id || null,
          it.title,
          it.description || '',
          it.category || 'Prep',
          it.status || 'active',
          it.priority || 'medium',
          it.completed || 0,
          it.position || 0,
          it.xp_awarded || 0,
          it.time_spent_seconds || 0,
          it.archived || 0,
          it.archived_at || null,
          it.created_at,
          it.updated_at
        );
      }
    }

    if (Array.isArray(backup.internship_sources)) {
      const insIs = db.prepare(
        `INSERT INTO internship_sources (id, task_id, title, url, kind, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const s of backup.internship_sources) {
        insIs.run(s.id, s.task_id, s.title || '', s.url, s.kind || 'Link', s.created_at, s.updated_at);
      }
    }

    if (Array.isArray(backup.internship_task_notes)) {
      const insIn = db.prepare(
        `INSERT INTO internship_task_notes (id, task_id, title, content, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      for (const n of backup.internship_task_notes) {
        insIn.run(n.id, n.task_id, n.title || '', n.content, n.created_at, n.updated_at);
      }
    }

    if (Array.isArray(backup.internship_weekly_plans)) {
      const insWp = db.prepare(
        `INSERT INTO internship_weekly_plans (id, week_start, week_label, goal_summary, progress_pct, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const wp of backup.internship_weekly_plans) {
        insWp.run(
          wp.id,
          wp.week_start,
          wp.week_label,
          wp.goal_summary || '',
          wp.progress_pct || 0,
          wp.notes || '',
          wp.created_at,
          wp.updated_at
        );
      }
    }

    if (Array.isArray(backup.internship_weekly_goals)) {
      const insWg = db.prepare(
        `INSERT INTO internship_weekly_goals (id, plan_id, title, completed, position, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      for (const wg of backup.internship_weekly_goals) {
        insWg.run(wg.id, wg.plan_id, wg.title, wg.completed || 0, wg.position || 0, wg.created_at);
      }
    }

    if (Array.isArray(backup.time_logs)) {
      const insTl = db.prepare(
        `INSERT INTO time_logs (id, scope, target_id, target_title, root_title, category, date, started_at, ended_at, duration_seconds)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const tl of backup.time_logs) {
        insTl.run(
          tl.id,
          tl.scope,
          tl.target_id,
          tl.target_title,
          tl.root_title || '',
          tl.category || 'General',
          tl.date,
          tl.started_at,
          tl.ended_at,
          tl.duration_seconds || 0
        );
      }
    }

    if (Array.isArray(backup.planner_pages)) {
      const insPp = db.prepare(
        `INSERT INTO planner_pages (date, notes, archived, archived_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`
      );
      for (const p of backup.planner_pages) {
        insPp.run(p.date, p.notes || '', p.archived || 0, p.archived_at || null, p.updated_at || new Date().toISOString());
      }
    }

    if (Array.isArray(backup.planner_items)) {
      const insPi = db.prepare(
        `INSERT INTO planner_items (id, date, title, completed, position, archived, archived_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const pi of backup.planner_items) {
        insPi.run(
          pi.id,
          pi.date,
          pi.title,
          pi.completed || 0,
          pi.position || 0,
          pi.archived || 0,
          pi.archived_at || null,
          pi.created_at || new Date().toISOString(),
          pi.updated_at || new Date().toISOString()
        );
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    courses: getAllCourses(),
    stats: getGamificationState(),
    tasks: getAllTasks(),
    academicCourses: getAllAcademicCourses(),
    calendarItems: getAllCalendarItems(),
    internship: getInternshipState(),
    planner: getPlannerState(),
    timeLogs: getTimeLogs(),
    activeTimer: getActiveTimer(),
  };
}


// ============================
// KANBAN TASKS (Planned / Active / Done)
// ============================

function formatTask(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    tag: row.tag,
    dueDate: row.due_date || null,
    dueTime: row.due_time || '23:59',
    position: row.position,
    xpAwarded: Boolean(row.xp_awarded),
    timeSpentSeconds: row.time_spent_seconds || 0,
    archived: Boolean(row.archived),
    archivedAt: row.archived_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at || null,
  };
}

export function getAllTasks() {
  const rows = db
    .prepare(
      `SELECT * FROM tasks ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'planned' THEN 1 ELSE 2 END, position ASC, created_at DESC`
    )
    .all();
  return rows.map(formatTask);
}

export function createTask(payload) {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const status = ['planned', 'active', 'done'].includes(payload.status) ? payload.status : 'planned';
  const priority = ['low', 'medium', 'high'].includes(payload.priority) ? payload.priority : 'medium';
  const maxPos =
    db.prepare(`SELECT COALESCE(MAX(position), -1) AS m FROM tasks WHERE status = ?`).get(status).m ?? -1;

  const xpAwarded = status === 'done' ? 1 : 0;
  const completedAt = status === 'done' ? now : null;

  db.prepare(
    `INSERT INTO tasks (
      id, title, description, status, priority, tag, due_date, due_time,
      position, xp_awarded, created_at, updated_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    String(payload.title || '').trim(),
    String(payload.description || '').trim(),
    status,
    priority,
    String(payload.tag || 'General').trim() || 'General',
    payload.dueDate || null,
    payload.dueTime || '23:59',
    maxPos + 1,
    xpAwarded,
    now,
    now,
    completedAt
  );

  let xpGained = 0;
  if (status === 'done') {
    xpGained = grantXp(25, 'task_done', `Task Done: ${String(payload.title).trim()}`);
  }

  return { task: formatTask(db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(id)), xpGained };
}

export function updateTask(taskId, updates) {
  const existing = db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(taskId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const title = updates.title !== undefined ? String(updates.title).trim() || existing.title : existing.title;
  const description =
    updates.description !== undefined ? String(updates.description).trim() : existing.description;
  const status = ['planned', 'active', 'done'].includes(updates.status)
    ? updates.status
    : existing.status;
  const priority = ['low', 'medium', 'high'].includes(updates.priority)
    ? updates.priority
    : existing.priority;
  const tag =
    updates.tag !== undefined ? String(updates.tag).trim() || 'General' : existing.tag;
  const dueDate = updates.dueDate !== undefined ? updates.dueDate || null : existing.due_date;
  const dueTime = updates.dueTime !== undefined ? updates.dueTime || '23:59' : existing.due_time;
  const position =
    updates.position !== undefined ? Number(updates.position) || 0 : existing.position;

  let xpAwarded = existing.xp_awarded;
  let xpGained = 0;
  if (status === 'done' && existing.xp_awarded === 0) {
    xpAwarded = 1;
    xpGained = grantXp(25, 'task_done', `Task Done: ${title}`);
  }
  const completedAt = status === 'done' ? existing.completed_at || now : null;

  db.prepare(
    `UPDATE tasks
     SET title = ?, description = ?, status = ?, priority = ?, tag = ?, due_date = ?, due_time = ?,
         position = ?, xp_awarded = ?, updated_at = ?, completed_at = ?
     WHERE id = ?`
  ).run(
    title,
    description,
    status,
    priority,
    tag,
    dueDate,
    dueTime,
    position,
    xpAwarded,
    now,
    completedAt,
    taskId
  );

  return { task: formatTask(db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(taskId)), xpGained };
}

export function deleteTask(taskId) {
  db.prepare(`DELETE FROM active_timer WHERE scope = 'task' AND target_id = ?`).run(taskId);
  return db.prepare(`DELETE FROM tasks WHERE id = ?`).run(taskId).changes > 0;
}

export function archiveTask(taskId, archived = true) {
  const existing = db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(taskId);
  if (!existing) return null;
  const now = new Date().toISOString();
  const flag = archived ? 1 : 0;
  const archivedAt = archived ? now : null;
  db.prepare(`UPDATE tasks SET archived = ?, archived_at = ?, updated_at = ? WHERE id = ?`).run(
    flag,
    archivedAt,
    now,
    taskId
  );
  if (archived) {
    db.prepare(`DELETE FROM active_timer WHERE scope = 'task' AND target_id = ?`).run(taskId);
  }
  return formatTask(db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(taskId));
}

export function clearDoneTasks() {
  return db.prepare(`DELETE FROM tasks WHERE status = 'done' AND archived = 0`).run().changes;
}

// ============================
// COLLEGE ACADEMICS (Semesters, Courses, Quizzes/MTE/ETE, Material Checklists)
// ============================

function hydrateAcademicCourse(row) {
  if (!row) return null;
  const exams = db
    .prepare(
      `SELECT id, course_id AS courseId, kind, title, exam_date AS examDate, exam_time AS examTime,
              max_marks AS maxMarks, obtained_marks AS obtainedMarks, syllabus, completed,
              created_at AS createdAt, updated_at AS updatedAt
       FROM academic_exams WHERE course_id = ?
       ORDER BY CASE kind WHEN 'quiz' THEN 0 WHEN 'mte' THEN 1 ELSE 2 END, COALESCE(exam_date, '9999-12-31') ASC, created_at ASC`
    )
    .all(row.id)
    .map((e) => ({ ...e, completed: Boolean(e.completed) }));

  const materials = db
    .prepare(
      `SELECT id, course_id AS courseId, name, completed, position, xp_awarded AS xpAwarded, created_at AS createdAt
       FROM academic_materials WHERE course_id = ? ORDER BY position ASC, created_at ASC`
    )
    .all(row.id)
    .map((m) => ({ ...m, completed: Boolean(m.completed), xpAwarded: Boolean(m.xpAwarded) }));

  const matTotal = materials.length;
  const matDone = materials.filter((m) => m.completed).length;

  return {
    id: row.id,
    semester: row.semester,
    code: row.code,
    name: row.name,
    credits: row.credits,
    instructor: row.instructor,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    exams,
    materials,
    materialsCompleted: matDone,
    materialsTotal: matTotal,
    materialsPct: matTotal > 0 ? Math.round((matDone / matTotal) * 100) : 0,
  };
}

export function getAllAcademicCourses(semester = null) {
  const rows = semester
    ? db
        .prepare(`SELECT * FROM academic_courses WHERE semester = ? ORDER BY created_at ASC`)
        .all(Number(semester))
    : db
        .prepare(`SELECT * FROM academic_courses ORDER BY semester ASC, created_at ASC`)
        .all();
  return rows.map(hydrateAcademicCourse);
}

export function createAcademicCourse(payload) {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const semester = Math.max(1, Math.min(12, Number(payload.semester) || 3));

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO academic_courses (id, semester, code, name, credits, instructor, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      semester,
      String(payload.code || '').trim(),
      String(payload.name || '').trim(),
      Number(payload.credits) || 4,
      String(payload.instructor || '').trim(),
      String(payload.notes || '').trim(),
      now,
      now
    );

    if (payload.seedDefaults !== false) {
      const insExam = db.prepare(
        `INSERT INTO academic_exams (id, course_id, kind, title, max_marks, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      insExam.run(crypto.randomUUID(), id, 'quiz', 'Quiz 1', 20, now, now);
      insExam.run(crypto.randomUUID(), id, 'mte', 'Mid-Term Exam (MTE)', 50, now, now);
      insExam.run(crypto.randomUUID(), id, 'ete', 'End-Term Exam (ETE)', 100, now, now);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return hydrateAcademicCourse(db.prepare(`SELECT * FROM academic_courses WHERE id = ?`).get(id));
}

export function updateAcademicCourse(courseId, updates) {
  const existing = db.prepare(`SELECT * FROM academic_courses WHERE id = ?`).get(courseId);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE academic_courses
     SET semester = ?, code = ?, name = ?, credits = ?, instructor = ?, notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    updates.semester !== undefined ? Math.max(1, Math.min(12, Number(updates.semester) || existing.semester)) : existing.semester,
    updates.code !== undefined ? String(updates.code).trim() : existing.code,
    updates.name !== undefined ? String(updates.name).trim() || existing.name : existing.name,
    updates.credits !== undefined ? Number(updates.credits) || existing.credits : existing.credits,
    updates.instructor !== undefined ? String(updates.instructor).trim() : existing.instructor,
    updates.notes !== undefined ? String(updates.notes).trim() : existing.notes,
    now,
    courseId
  );
  return hydrateAcademicCourse(db.prepare(`SELECT * FROM academic_courses WHERE id = ?`).get(courseId));
}

export function deleteAcademicCourse(courseId) {
  return db.prepare(`DELETE FROM academic_courses WHERE id = ?`).run(courseId).changes > 0;
}

export function addAcademicExam(courseId, payload) {
  const course = db.prepare(`SELECT id FROM academic_courses WHERE id = ?`).get(courseId);
  if (!course) return null;
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const kind = ['quiz', 'mte', 'ete'].includes(payload.kind) ? payload.kind : 'quiz';
  db.prepare(
    `INSERT INTO academic_exams (
      id, course_id, kind, title, exam_date, exam_time, max_marks, obtained_marks, syllabus, completed, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    courseId,
    kind,
    String(payload.title || (kind === 'quiz' ? 'Quiz' : kind.toUpperCase())).trim(),
    payload.examDate || null,
    payload.examTime || '09:00',
    Number(payload.maxMarks) || 100,
    payload.obtainedMarks !== undefined && payload.obtainedMarks !== '' && payload.obtainedMarks !== null
      ? Number(payload.obtainedMarks)
      : null,
    String(payload.syllabus || '').trim(),
    payload.completed ? 1 : 0,
    now,
    now
  );
  return hydrateAcademicCourse(db.prepare(`SELECT * FROM academic_courses WHERE id = ?`).get(courseId));
}

export function updateAcademicExam(examId, updates) {
  const existing = db.prepare(`SELECT * FROM academic_exams WHERE id = ?`).get(examId);
  if (!existing) return null;
  const now = new Date().toISOString();
  const kind = ['quiz', 'mte', 'ete'].includes(updates.kind) ? updates.kind : existing.kind;
  const obtainedMarks =
    updates.obtainedMarks === '' || updates.obtainedMarks === null
      ? null
      : updates.obtainedMarks !== undefined
        ? Number(updates.obtainedMarks)
        : existing.obtained_marks;

  db.prepare(
    `UPDATE academic_exams
     SET kind = ?, title = ?, exam_date = ?, exam_time = ?, max_marks = ?, obtained_marks = ?, syllabus = ?, completed = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    kind,
    updates.title !== undefined ? String(updates.title).trim() || existing.title : existing.title,
    updates.examDate !== undefined ? updates.examDate || null : existing.exam_date,
    updates.examTime !== undefined ? updates.examTime || '09:00' : existing.exam_time,
    updates.maxMarks !== undefined ? Number(updates.maxMarks) || existing.max_marks : existing.max_marks,
    obtainedMarks,
    updates.syllabus !== undefined ? String(updates.syllabus).trim() : existing.syllabus,
    updates.completed !== undefined ? (updates.completed ? 1 : 0) : existing.completed,
    now,
    examId
  );

  return hydrateAcademicCourse(
    db.prepare(`SELECT * FROM academic_courses WHERE id = ?`).get(existing.course_id)
  );
}

export function deleteAcademicExam(examId) {
  const existing = db.prepare(`SELECT course_id FROM academic_exams WHERE id = ?`).get(examId);
  if (!existing) return null;
  db.prepare(`DELETE FROM academic_exams WHERE id = ?`).run(examId);
  return hydrateAcademicCourse(
    db.prepare(`SELECT * FROM academic_courses WHERE id = ?`).get(existing.course_id)
  );
}

export function addAcademicMaterials(courseId, names = []) {
  const course = db.prepare(`SELECT id FROM academic_courses WHERE id = ?`).get(courseId);
  if (!course) return null;

  const existingNames = new Set(
    db
      .prepare(`SELECT name FROM academic_materials WHERE course_id = ?`)
      .all(courseId)
      .map((r) => r.name.toLowerCase())
  );

  const maxPos =
    db
      .prepare(`SELECT COALESCE(MAX(position), -1) AS m FROM academic_materials WHERE course_id = ?`)
      .get(courseId).m ?? -1;

  const now = new Date().toISOString();
  const ins = db.prepare(
    `INSERT INTO academic_materials (id, course_id, name, completed, position, xp_awarded, created_at)
     VALUES (?, ?, ?, 0, ?, 0, ?)`
  );

  let pos = maxPos;
  let addedCount = 0;
  for (const raw of names) {
    const clean = String(raw || '').trim();
    if (!clean || existingNames.has(clean.toLowerCase())) continue;
    existingNames.add(clean.toLowerCase());
    pos++;
    addedCount++;
    ins.run(crypto.randomUUID(), courseId, clean, pos, now);
  }

  return {
    course: hydrateAcademicCourse(db.prepare(`SELECT * FROM academic_courses WHERE id = ?`).get(courseId)),
    addedCount,
  };
}

export function toggleAcademicMaterial(materialId, completed) {
  const existing = db.prepare(`SELECT * FROM academic_materials WHERE id = ?`).get(materialId);
  if (!existing) return null;

  const nextCompleted = completed !== undefined ? (completed ? 1 : 0) : existing.completed ? 0 : 1;
  let xpAwarded = existing.xp_awarded;
  let xpGained = 0;

  if (nextCompleted === 1 && existing.xp_awarded === 0) {
    xpAwarded = 1;
    xpGained = grantXp(10, 'academic_material', `Covered material: ${existing.name}`);
  }

  db.prepare(`UPDATE academic_materials SET completed = ?, xp_awarded = ? WHERE id = ?`).run(
    nextCompleted,
    xpAwarded,
    materialId
  );

  return {
    course: hydrateAcademicCourse(
      db.prepare(`SELECT * FROM academic_courses WHERE id = ?`).get(existing.course_id)
    ),
    xpGained,
  };
}

export function deleteAcademicMaterial(materialId) {
  const existing = db.prepare(`SELECT course_id FROM academic_materials WHERE id = ?`).get(materialId);
  if (!existing) return null;
  db.prepare(`DELETE FROM academic_materials WHERE id = ?`).run(materialId);
  return hydrateAcademicCourse(
    db.prepare(`SELECT * FROM academic_courses WHERE id = ?`).get(existing.course_id)
  );
}

// ============================
// CALENDAR & DEADLINE REMINDERS
// ============================

function formatCalendarItem(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: row.date,
    time: row.time || '09:00',
    isDeadline: Boolean(row.is_deadline),
    sortedOut: Boolean(row.sorted_out),
    sortedOutAt: row.sorted_out_at || null,
    linkedType: row.linked_type || null,
    linkedId: row.linked_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getAllCalendarItems() {
  const rows = db
    .prepare(`SELECT * FROM calendar_items ORDER BY date ASC, time ASC, created_at ASC`)
    .all();
  return rows.map(formatCalendarItem);
}

export function createCalendarItem(payload) {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const isDeadline = payload.isDeadline ? 1 : 0;
  const time = payload.time || (isDeadline ? '23:59' : '09:00');
  db.prepare(
    `INSERT INTO calendar_items (
      id, title, description, category, date, time, is_deadline, sorted_out,
      sorted_out_at, linked_type, linked_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?)`
  ).run(
    id,
    String(payload.title || '').trim(),
    String(payload.description || '').trim(),
    String(payload.category || (isDeadline ? 'Deadline' : 'General')).trim(),
    String(payload.date || todayKey()).trim(),
    time,
    isDeadline,
    payload.linkedType || null,
    payload.linkedId || null,
    now,
    now
  );
  return formatCalendarItem(db.prepare(`SELECT * FROM calendar_items WHERE id = ?`).get(id));
}

export function updateCalendarItem(itemId, updates) {
  const existing = db.prepare(`SELECT * FROM calendar_items WHERE id = ?`).get(itemId);
  if (!existing) return null;
  const now = new Date().toISOString();
  const sortedOut =
    updates.sortedOut !== undefined ? (updates.sortedOut ? 1 : 0) : existing.sorted_out;
  const sortedOutAt = sortedOut
    ? existing.sorted_out_at || now
    : null;

  db.prepare(
    `UPDATE calendar_items
     SET title = ?, description = ?, category = ?, date = ?, time = ?, is_deadline = ?,
         sorted_out = ?, sorted_out_at = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    updates.title !== undefined ? String(updates.title).trim() || existing.title : existing.title,
    updates.description !== undefined ? String(updates.description).trim() : existing.description,
    updates.category !== undefined ? String(updates.category).trim() || existing.category : existing.category,
    updates.date !== undefined ? String(updates.date).trim() || existing.date : existing.date,
    updates.time !== undefined ? String(updates.time).trim() || existing.time : existing.time,
    updates.isDeadline !== undefined ? (updates.isDeadline ? 1 : 0) : existing.is_deadline,
    sortedOut,
    sortedOutAt,
    now,
    itemId
  );

  return formatCalendarItem(db.prepare(`SELECT * FROM calendar_items WHERE id = ?`).get(itemId));
}

export function deleteCalendarItem(itemId) {
  return db.prepare(`DELETE FROM calendar_items WHERE id = ?`).run(itemId).changes > 0;
}


// ============================
// INTERNSHIP TRACKER (Recursive Subtasks, Sources, Notes, Weekly Planning)
// ============================

function formatInternshipTask(row, sourcesByTask, notesByTask) {
  return {
    id: row.id,
    parentId: row.parent_id || null,
    title: row.title,
    description: row.description,
    category: row.category,
    status: row.status,
    priority: row.priority,
    completed: Boolean(row.completed),
    position: row.position,
    xpAwarded: Boolean(row.xp_awarded),
    timeSpentSeconds: row.time_spent_seconds || 0,
    archived: Boolean(row.archived),
    archivedAt: row.archived_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    sources: sourcesByTask.get(row.id) || [],
    taskNotes: notesByTask.get(row.id) || [],
  };
}

function formatWeeklyPlan(row, goalsByPlan) {
  const goals = goalsByPlan.get(row.id) || [];
  const totalGoals = goals.length;
  const doneGoals = goals.filter((g) => g.completed).length;
  const progressPct =
    totalGoals > 0 ? Math.round((doneGoals / totalGoals) * 100) : row.progress_pct || 0;

  return {
    id: row.id,
    weekStart: row.week_start,
    weekLabel: row.week_label,
    goalSummary: row.goal_summary,
    progressPct,
    manualProgressPct: row.progress_pct || 0,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    goals,
    goalsCompleted: doneGoals,
    goalsTotal: totalGoals,
  };
}

export function getInternshipState() {
  const taskRows = db
    .prepare(`SELECT * FROM internship_tasks ORDER BY position ASC, created_at ASC`)
    .all();

  const sourceRows = db
    .prepare(
      `SELECT id, task_id AS taskId, title, url, kind, created_at AS createdAt, updated_at AS updatedAt
       FROM internship_sources ORDER BY created_at ASC`
    )
    .all();
  const sourcesByTask = new Map();
  for (const s of sourceRows) {
    if (!sourcesByTask.has(s.taskId)) sourcesByTask.set(s.taskId, []);
    sourcesByTask.get(s.taskId).push(s);
  }

  const noteRows = db
    .prepare(
      `SELECT id, task_id AS taskId, title, content, created_at AS createdAt, updated_at AS updatedAt
       FROM internship_task_notes ORDER BY created_at DESC`
    )
    .all();
  const notesByTask = new Map();
  for (const n of noteRows) {
    if (!notesByTask.has(n.taskId)) notesByTask.set(n.taskId, []);
    notesByTask.get(n.taskId).push(n);
  }

  const tasks = taskRows.map((r) => formatInternshipTask(r, sourcesByTask, notesByTask));

  const planRows = db
    .prepare(`SELECT * FROM internship_weekly_plans ORDER BY week_start DESC, created_at DESC`)
    .all();
  const goalRows = db
    .prepare(
      `SELECT id, plan_id AS planId, title, completed, position, created_at AS createdAt
       FROM internship_weekly_goals ORDER BY position ASC, created_at ASC`
    )
    .all()
    .map((g) => ({ ...g, completed: Boolean(g.completed) }));
  const goalsByPlan = new Map();
  for (const g of goalRows) {
    if (!goalsByPlan.has(g.planId)) goalsByPlan.set(g.planId, []);
    goalsByPlan.get(g.planId).push(g);
  }

  const weeklyPlans = planRows.map((p) => formatWeeklyPlan(p, goalsByPlan));
  return { tasks, weeklyPlans };
}

export function createInternshipTask(payload) {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const parentId = payload.parentId || null;
  if (parentId) {
    const parent = db.prepare(`SELECT id FROM internship_tasks WHERE id = ?`).get(parentId);
    if (!parent) throw new Error('Parent task not found.');
  }

  const maxPos = parentId
    ? db
        .prepare(`SELECT COALESCE(MAX(position), -1) AS m FROM internship_tasks WHERE parent_id = ?`)
        .get(parentId).m ?? -1
    : db
        .prepare(`SELECT COALESCE(MAX(position), -1) AS m FROM internship_tasks WHERE parent_id IS NULL`)
        .get().m ?? -1;

  const status = ['planned', 'active', 'done'].includes(payload.status) ? payload.status : 'active';
  const priority = ['low', 'medium', 'high'].includes(payload.priority) ? payload.priority : 'medium';

  db.prepare(
    `INSERT INTO internship_tasks (
      id, parent_id, title, description, category, status, priority, completed, position, xp_awarded, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?, ?)`
  ).run(
    id,
    parentId,
    String(payload.title || '').trim(),
    String(payload.description || '').trim(),
    String(payload.category || 'Prep').trim() || 'Prep',
    status,
    priority,
    maxPos + 1,
    now,
    now
  );

  return { id, internship: getInternshipState() };
}

export function updateInternshipTask(taskId, updates) {
  const existing = db.prepare(`SELECT * FROM internship_tasks WHERE id = ?`).get(taskId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const title = updates.title !== undefined ? String(updates.title).trim() || existing.title : existing.title;
  const description =
    updates.description !== undefined ? String(updates.description).trim() : existing.description;
  const category =
    updates.category !== undefined ? String(updates.category).trim() || existing.category : existing.category;
  const priority = ['low', 'medium', 'high'].includes(updates.priority)
    ? updates.priority
    : existing.priority;

  let completed = existing.completed;
  let status = ['planned', 'active', 'done'].includes(updates.status)
    ? updates.status
    : existing.status;

  if (updates.completed !== undefined) {
    completed = updates.completed ? 1 : 0;
    status = completed ? 'done' : status === 'done' ? 'active' : status;
  } else if (updates.status !== undefined) {
    completed = status === 'done' ? 1 : 0;
  }

  let xpAwarded = existing.xp_awarded;
  let xpGained = 0;
  if (completed === 1 && existing.xp_awarded === 0) {
    xpAwarded = 1;
    xpGained = grantXp(20, 'internship_task', `Internship: ${title}`);
  }

  db.prepare(
    `UPDATE internship_tasks
     SET title = ?, description = ?, category = ?, status = ?, priority = ?, completed = ?, xp_awarded = ?, updated_at = ?
     WHERE id = ?`
  ).run(title, description, category, status, priority, completed, xpAwarded, now, taskId);

  return { internship: getInternshipState(), xpGained };
}

export function archiveInternshipTask(taskId, archived = true) {
  const root = db.prepare(`SELECT id, parent_id FROM internship_tasks WHERE id = ?`).get(taskId);
  if (!root) return null;

  const allRows = db.prepare(`SELECT id, parent_id FROM internship_tasks`).all();
  const childrenByParent = new Map();
  for (const r of allRows) {
    if (r.parent_id) {
      if (!childrenByParent.has(r.parent_id)) childrenByParent.set(r.parent_id, []);
      childrenByParent.get(r.parent_id).push(r.id);
    }
  }

  const targetIds = [];
  const stack = [taskId];
  while (stack.length > 0) {
    const cur = stack.pop();
    targetIds.push(cur);
    const kids = childrenByParent.get(cur) || [];
    for (const k of kids) stack.push(k);
  }

  const now = new Date().toISOString();
  const flag = archived ? 1 : 0;
  const archivedAt = archived ? now : null;

  db.exec('BEGIN');
  try {
    const upd = db.prepare(
      `UPDATE internship_tasks SET archived = ?, archived_at = ?, updated_at = ? WHERE id = ?`
    );
    for (const id of targetIds) {
      upd.run(flag, archivedAt, now, id);
    }
    if (archived) {
      const active = db
        .prepare(`SELECT target_id FROM active_timer WHERE id = 1 AND scope = 'internship'`)
        .get();
      if (active && targetIds.includes(active.target_id)) {
        db.prepare(`DELETE FROM active_timer WHERE id = 1`).run();
      }
    } else if (root.parent_id) {
      // When restoring a subtask, make sure its parent chain is also restored so it stays visible
      let parentId = root.parent_id;
      let guard = 0;
      while (parentId && guard < 30) {
        guard++;
        const p = db.prepare(`SELECT id, parent_id FROM internship_tasks WHERE id = ?`).get(parentId);
        if (!p) break;
        upd.run(0, null, now, p.id);
        parentId = p.parent_id;
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getInternshipState();
}

export function deleteInternshipTask(taskId) {
  const res = db.prepare(`DELETE FROM internship_tasks WHERE id = ?`).run(taskId);
  if (res.changes === 0) return null;
  const active = db.prepare(`SELECT target_id FROM active_timer WHERE id = 1 AND scope = 'internship'`).get();
  if (active) {
    const stillExists = db.prepare(`SELECT id FROM internship_tasks WHERE id = ?`).get(active.target_id);
    if (!stillExists) db.prepare(`DELETE FROM active_timer WHERE id = 1`).run();
  }
  return getInternshipState();
}

export function createInternshipSource(taskId, payload) {
  const task = db.prepare(`SELECT id FROM internship_tasks WHERE id = ?`).get(taskId);
  if (!task) return null;

  let url = String(payload.url || '').trim();
  if (!url) throw new Error('Source URL is required.');
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(url)) {
    url = `https://${url}`;
  }
  new URL(url);

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO internship_sources (id, task_id, title, url, kind, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    taskId,
    String(payload.title || '').trim(),
    url,
    String(payload.kind || 'Link').trim() || 'Link',
    now,
    now
  );

  return getInternshipState();
}

export function updateInternshipSource(sourceId, updates) {
  const existing = db.prepare(`SELECT * FROM internship_sources WHERE id = ?`).get(sourceId);
  if (!existing) return null;

  let url = updates.url !== undefined ? String(updates.url).trim() : existing.url;
  if (!url) throw new Error('Source URL cannot be empty.');
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(url)) {
    url = `https://${url}`;
  }
  new URL(url);

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE internship_sources SET title = ?, url = ?, kind = ?, updated_at = ? WHERE id = ?`
  ).run(
    updates.title !== undefined ? String(updates.title).trim() : existing.title,
    url,
    updates.kind !== undefined ? String(updates.kind).trim() || existing.kind : existing.kind,
    now,
    sourceId
  );

  return getInternshipState();
}

export function deleteInternshipSource(sourceId) {
  const res = db.prepare(`DELETE FROM internship_sources WHERE id = ?`).run(sourceId);
  if (res.changes === 0) return null;
  return getInternshipState();
}

export function createInternshipNote(taskId, payload) {
  const task = db.prepare(`SELECT id FROM internship_tasks WHERE id = ?`).get(taskId);
  if (!task) return null;
  const content = String(payload.content || '').trim();
  if (!content) throw new Error('Note content is required.');

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO internship_task_notes (id, task_id, title, content, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), taskId, String(payload.title || '').trim(), content, now, now);

  return getInternshipState();
}

export function updateInternshipNote(noteId, updates) {
  const existing = db.prepare(`SELECT * FROM internship_task_notes WHERE id = ?`).get(noteId);
  if (!existing) return null;
  const now = new Date().toISOString();
  const content =
    updates.content !== undefined ? String(updates.content).trim() || existing.content : existing.content;
  const title = updates.title !== undefined ? String(updates.title).trim() : existing.title;

  db.prepare(
    `UPDATE internship_task_notes SET title = ?, content = ?, updated_at = ? WHERE id = ?`
  ).run(title, content, now, noteId);

  return getInternshipState();
}

export function deleteInternshipNote(noteId) {
  const res = db.prepare(`DELETE FROM internship_task_notes WHERE id = ?`).run(noteId);
  if (res.changes === 0) return null;
  return getInternshipState();
}

export function createWeeklyPlan(payload) {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const weekStart = String(payload.weekStart || todayKey()).trim();
  const weekLabel = String(payload.weekLabel || `Week of ${weekStart}`).trim();

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO internship_weekly_plans (id, week_start, week_label, goal_summary, progress_pct, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      weekStart,
      weekLabel,
      String(payload.goalSummary || '').trim(),
      Math.max(0, Math.min(100, Number(payload.progressPct) || 0)),
      String(payload.notes || '').trim(),
      now,
      now
    );

    if (Array.isArray(payload.goals)) {
      const insGoal = db.prepare(
        `INSERT INTO internship_weekly_goals (id, plan_id, title, completed, position, created_at)
         VALUES (?, ?, ?, 0, ?, ?)`
      );
      payload.goals.forEach((g, idx) => {
        const clean = String(g || '').trim();
        if (clean) insGoal.run(crypto.randomUUID(), id, clean, idx, now);
      });
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getInternshipState();
}

export function updateWeeklyPlan(planId, updates) {
  const existing = db.prepare(`SELECT * FROM internship_weekly_plans WHERE id = ?`).get(planId);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE internship_weekly_plans
     SET week_start = ?, week_label = ?, goal_summary = ?, progress_pct = ?, notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    updates.weekStart !== undefined ? String(updates.weekStart).trim() : existing.week_start,
    updates.weekLabel !== undefined ? String(updates.weekLabel).trim() || existing.week_label : existing.week_label,
    updates.goalSummary !== undefined ? String(updates.goalSummary).trim() : existing.goal_summary,
    updates.progressPct !== undefined
      ? Math.max(0, Math.min(100, Math.round(Number(updates.progressPct) || 0)))
      : existing.progress_pct,
    updates.notes !== undefined ? String(updates.notes).trim() : existing.notes,
    now,
    planId
  );
  return getInternshipState();
}

export function deleteWeeklyPlan(planId) {
  const res = db.prepare(`DELETE FROM internship_weekly_plans WHERE id = ?`).run(planId);
  if (res.changes === 0) return null;
  return getInternshipState();
}

export function addWeeklyGoal(planId, title) {
  const plan = db.prepare(`SELECT id FROM internship_weekly_plans WHERE id = ?`).get(planId);
  if (!plan) return null;
  const clean = String(title || '').trim();
  if (!clean) throw new Error('Goal item cannot be empty.');
  const maxPos =
    db
      .prepare(`SELECT COALESCE(MAX(position), -1) AS m FROM internship_weekly_goals WHERE plan_id = ?`)
      .get(planId).m ?? -1;
  db.prepare(
    `INSERT INTO internship_weekly_goals (id, plan_id, title, completed, position, created_at)
     VALUES (?, ?, ?, 0, ?, ?)`
  ).run(crypto.randomUUID(), planId, clean, maxPos + 1, new Date().toISOString());
  return getInternshipState();
}

export function toggleWeeklyGoal(goalId, completed) {
  const existing = db.prepare(`SELECT * FROM internship_weekly_goals WHERE id = ?`).get(goalId);
  if (!existing) return null;
  const next = completed !== undefined ? (completed ? 1 : 0) : existing.completed ? 0 : 1;
  db.prepare(`UPDATE internship_weekly_goals SET completed = ? WHERE id = ?`).run(next, goalId);
  return getInternshipState();
}

export function deleteWeeklyGoal(goalId) {
  const res = db.prepare(`DELETE FROM internship_weekly_goals WHERE id = ?`).run(goalId);
  if (res.changes === 0) return null;
  return getInternshipState();
}


// ============================
// PER-TASK LIVE TIMERS & TIME LOGS
// ============================

export function getActiveTimer() {
  const row = db
    .prepare(
      `SELECT scope, target_id AS targetId, target_title AS targetTitle,
              root_title AS rootTitle, category, started_at AS startedAt,
              session_started_at AS sessionStartedAt,
              is_paused AS isPaused, paused_at AS pausedAt,
              accumulated_ms AS accumulatedMs
       FROM active_timer WHERE id = 1`
    )
    .get();
  if (!row) return null;
  return {
    scope: row.scope,
    targetId: row.targetId,
    targetTitle: row.targetTitle,
    rootTitle: row.rootTitle,
    category: row.category,
    startedAt: row.startedAt,
    sessionStartedAt: row.sessionStartedAt || row.startedAt,
    isPaused: Boolean(row.isPaused),
    pausedAt: row.pausedAt || null,
    accumulatedMs: Number(row.accumulatedMs) || 0,
  };
}

export function getTimeLogs(limit = 1500) {
  return db
    .prepare(
      `SELECT id, scope, target_id AS targetId, target_title AS targetTitle,
              root_title AS rootTitle, category, date, started_at AS startedAt,
              ended_at AS endedAt, duration_seconds AS durationSeconds
       FROM time_logs
       ORDER BY ended_at DESC
       LIMIT ?`
    )
    .all(Number(limit) || 1500);
}

function getInternshipRootTitle(taskId) {
  let cur = db.prepare(`SELECT id, parent_id, title FROM internship_tasks WHERE id = ?`).get(taskId);
  if (!cur) return '';
  let guard = 0;
  while (cur.parent_id && guard < 30) {
    guard++;
    const parent = db
      .prepare(`SELECT id, parent_id, title FROM internship_tasks WHERE id = ?`)
      .get(cur.parent_id);
    if (!parent) break;
    cur = parent;
  }
  return cur.title;
}

export function stopTaskTimer() {
  const active = db.prepare(`SELECT * FROM active_timer WHERE id = 1`).get();
  if (!active) {
    return {
      activeTimer: null,
      logged: null,
      xpGained: 0,
      tasks: getAllTasks(),
      internship: getInternshipState(),
      timeLogs: getTimeLogs(),
      stats: getGamificationState(),
    };
  }

  const endedDate = new Date();
  const endedAt = endedDate.toISOString();
  const startedMs = new Date(active.started_at).getTime();
  const segMs = active.is_paused ? 0 : Math.max(0, endedDate.getTime() - startedMs);
  const totalMs = (Number(active.accumulated_ms) || 0) + segMs;
  const elapsedSeconds = Math.max(1, Math.round(totalMs / 1000));
  const sessionStart = active.session_started_at || active.started_at;
  const dateStr = todayKey(endedDate);
  const logId = crypto.randomUUID();

  ensureTodayActivity(dateStr);

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO time_logs (id, scope, target_id, target_title, root_title, category, date, started_at, ended_at, duration_seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      logId,
      active.scope,
      active.target_id,
      active.target_title,
      active.root_title || '',
      active.category || 'General',
      dateStr,
      sessionStart,
      endedAt,
      elapsedSeconds
    );

    if (active.scope === 'task') {
      db.prepare(`UPDATE tasks SET time_spent_seconds = time_spent_seconds + ? WHERE id = ?`).run(
        elapsedSeconds,
        active.target_id
      );
    } else if (active.scope === 'internship') {
      db.prepare(
        `UPDATE internship_tasks SET time_spent_seconds = time_spent_seconds + ? WHERE id = ?`
      ).run(elapsedSeconds, active.target_id);
    }

    db.prepare(`UPDATE daily_activity SET study_seconds = study_seconds + ? WHERE date = ?`).run(
      elapsedSeconds,
      dateStr
    );

    db.prepare(`DELETE FROM active_timer WHERE id = 1`).run();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  let xpGained = 0;
  if (elapsedSeconds >= 10) {
    const focusXp = Math.max(1, Math.round(elapsedSeconds / 12));
    xpGained = grantXp(
      focusXp,
      'task_timer',
      `Timed: ${active.target_title} (${Math.max(1, Math.round(elapsedSeconds / 60))}m)`
    );
  }
  const newlyUnlocked = evaluateAchievements();

  const logged = db
    .prepare(
      `SELECT id, scope, target_id AS targetId, target_title AS targetTitle,
              root_title AS rootTitle, category, date, started_at AS startedAt,
              ended_at AS endedAt, duration_seconds AS durationSeconds
       FROM time_logs WHERE id = ?`
    )
    .get(logId);

  return {
    activeTimer: null,
    logged,
    xpGained,
    newlyUnlocked,
    tasks: getAllTasks(),
    internship: getInternshipState(),
    timeLogs: getTimeLogs(),
    stats: getGamificationState(),
  };
}

export function pauseTaskTimer() {
  const active = db.prepare(`SELECT * FROM active_timer WHERE id = 1`).get();
  if (!active) return { activeTimer: null };
  if (active.is_paused) return { activeTimer: getActiveTimer() };

  const pausedDate = new Date();
  const pausedAt = pausedDate.toISOString();
  const segMs = Math.max(0, pausedDate.getTime() - new Date(active.started_at).getTime());
  const nextAccumulated = (Number(active.accumulated_ms) || 0) + segMs;

  db.prepare(
    `UPDATE active_timer
     SET is_paused = 1, paused_at = ?, accumulated_ms = ?
     WHERE id = 1`
  ).run(pausedAt, nextAccumulated);

  return { activeTimer: getActiveTimer() };
}

export function resumeTaskTimer() {
  const active = db.prepare(`SELECT * FROM active_timer WHERE id = 1`).get();
  if (!active) return { activeTimer: null };
  if (!active.is_paused) return { activeTimer: getActiveTimer() };

  const resumedAt = new Date().toISOString();
  db.prepare(
    `UPDATE active_timer
     SET is_paused = 0, paused_at = NULL, started_at = ?
     WHERE id = 1`
  ).run(resumedAt);

  return { activeTimer: getActiveTimer() };
}

export function startTaskTimer(scope, targetId) {
  if (!['task', 'internship'].includes(scope)) {
    throw new Error('Invalid timer scope.');
  }

  let targetTitle = '';
  let rootTitle = '';
  let category = 'General';

  if (scope === 'task') {
    const t = db.prepare(`SELECT id, title, tag FROM tasks WHERE id = ?`).get(targetId);
    if (!t) throw new Error('Task not found.');
    targetTitle = t.title;
    rootTitle = t.title;
    category = t.tag || 'Task';
  } else {
    const it = db
      .prepare(`SELECT id, parent_id, title, category FROM internship_tasks WHERE id = ?`)
      .get(targetId);
    if (!it) throw new Error('Internship task not found.');
    targetTitle = it.title;
    rootTitle = getInternshipRootTitle(targetId);
    category = it.category || 'Internship';
  }

  let stoppedRes = null;
  const existingActive = getActiveTimer();
  if (existingActive) {
    if (existingActive.scope === scope && existingActive.targetId === targetId) {
      if (existingActive.isPaused) {
        return {
          ...resumeTaskTimer(),
          stoppedPrevious: null,
          xpGained: 0,
          newlyUnlocked: [],
          tasks: getAllTasks(),
          internship: getInternshipState(),
          timeLogs: getTimeLogs(),
          stats: getGamificationState(),
        };
      }
      return {
        activeTimer: existingActive,
        stoppedPrevious: null,
        xpGained: 0,
        newlyUnlocked: [],
        tasks: getAllTasks(),
        internship: getInternshipState(),
        timeLogs: getTimeLogs(),
        stats: getGamificationState(),
      };
    }
    stoppedRes = stopTaskTimer();
  }

  const startedAt = new Date().toISOString();
  db.prepare(
    `INSERT OR REPLACE INTO active_timer (id, scope, target_id, target_title, root_title, category, started_at, session_started_at, is_paused, paused_at, accumulated_ms)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, 0, NULL, 0)`
  ).run(scope, targetId, targetTitle, rootTitle, category, startedAt, startedAt);

  return {
    activeTimer: getActiveTimer(),
    stoppedPrevious: stoppedRes?.logged || null,
    xpGained: stoppedRes?.xpGained || 0,
    newlyUnlocked: stoppedRes?.newlyUnlocked || [],
    tasks: getAllTasks(),
    internship: getInternshipState(),
    timeLogs: getTimeLogs(),
    stats: getGamificationState(),
  };
}

export function deleteTimeLog(logId) {
  const existing = db.prepare(`SELECT * FROM time_logs WHERE id = ?`).get(logId);
  if (!existing) return null;

  db.exec('BEGIN');
  try {
    db.prepare(`DELETE FROM time_logs WHERE id = ?`).run(logId);
    if (existing.scope === 'task') {
      db.prepare(
        `UPDATE tasks SET time_spent_seconds = MAX(0, time_spent_seconds - ?) WHERE id = ?`
      ).run(existing.duration_seconds, existing.target_id);
    } else if (existing.scope === 'internship') {
      db.prepare(
        `UPDATE internship_tasks SET time_spent_seconds = MAX(0, time_spent_seconds - ?) WHERE id = ?`
      ).run(existing.duration_seconds, existing.target_id);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    tasks: getAllTasks(),
    internship: getInternshipState(),
    timeLogs: getTimeLogs(),
  };
}

// ============================
// DATE-WISE DAILY PLANNER & ARCHIVE
// ============================

function isValidDateKey(dateStr) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''));
}

export function getPlannerState() {
  const pages = db
    .prepare(
      `SELECT date, notes, archived, archived_at AS archivedAt, updated_at AS updatedAt
       FROM planner_pages
       ORDER BY date DESC`
    )
    .all()
    .map((p) => ({
      date: p.date,
      notes: p.notes || '',
      archived: Boolean(p.archived),
      archivedAt: p.archivedAt || null,
      updatedAt: p.updatedAt,
    }));

  const items = db
    .prepare(
      `SELECT id, date, title, completed, position, archived, archived_at AS archivedAt,
              created_at AS createdAt, updated_at AS updatedAt
       FROM planner_items
       ORDER BY date DESC, position ASC, created_at ASC`
    )
    .all()
    .map((i) => ({
      id: i.id,
      date: i.date,
      title: i.title,
      completed: Boolean(i.completed),
      position: i.position || 0,
      archived: Boolean(i.archived),
      archivedAt: i.archivedAt || null,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
    }));

  return { pages, items };
}

function ensurePlannerPageRow(date, now) {
  db.prepare(
    `INSERT OR IGNORE INTO planner_pages (date, notes, archived, archived_at, updated_at)
     VALUES (?, '', 0, NULL, ?)`
  ).run(date, now);
}

export function savePlannerPageNotes(date, notes) {
  if (!isValidDateKey(date)) throw new Error('Invalid date format (expected YYYY-MM-DD).');
  const now = new Date().toISOString();
  ensurePlannerPageRow(date, now);
  db.prepare(
    `UPDATE planner_pages SET notes = ?, updated_at = ? WHERE date = ?`
  ).run(String(notes ?? ''), now, date);
  return getPlannerState();
}

export function archivePlannerPage(date, archived = true) {
  if (!isValidDateKey(date)) throw new Error('Invalid date format (expected YYYY-MM-DD).');
  const now = new Date().toISOString();
  const flag = archived ? 1 : 0;
  const archivedAt = archived ? now : null;
  db.exec('BEGIN');
  try {
    ensurePlannerPageRow(date, now);
    db.prepare(
      `UPDATE planner_pages SET archived = ?, archived_at = ?, updated_at = ? WHERE date = ?`
    ).run(flag, archivedAt, now, date);
    db.prepare(
      `UPDATE planner_items SET archived = ?, archived_at = ?, updated_at = ? WHERE date = ?`
    ).run(flag, archivedAt, now, date);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return getPlannerState();
}

export function deletePlannerPage(date) {
  if (!isValidDateKey(date)) throw new Error('Invalid date format (expected YYYY-MM-DD).');
  db.exec('BEGIN');
  try {
    db.prepare(`DELETE FROM planner_items WHERE date = ?`).run(date);
    db.prepare(`DELETE FROM planner_pages WHERE date = ?`).run(date);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return getPlannerState();
}

export function createPlannerItem(date, title) {
  if (!isValidDateKey(date)) throw new Error('Invalid date format (expected YYYY-MM-DD).');
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('Planner item text is required.');
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  ensurePlannerPageRow(date, now);
  const maxRow = db
    .prepare(`SELECT COALESCE(MAX(position), -1) AS maxPos FROM planner_items WHERE date = ?`)
    .get(date);
  const position = (maxRow?.maxPos ?? -1) + 1;
  db.prepare(
    `INSERT INTO planner_items (id, date, title, completed, position, archived, archived_at, created_at, updated_at)
     VALUES (?, ?, ?, 0, ?, 0, NULL, ?, ?)`
  ).run(id, date, cleanTitle, position, now, now);
  db.prepare(`UPDATE planner_pages SET updated_at = ? WHERE date = ?`).run(now, date);
  return { id, planner: getPlannerState() };
}

export function updatePlannerItem(id, updates = {}) {
  const existing = db.prepare(`SELECT * FROM planner_items WHERE id = ?`).get(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  const title =
    updates.title !== undefined ? String(updates.title).trim() || existing.title : existing.title;
  const completed =
    updates.completed !== undefined ? (updates.completed ? 1 : 0) : existing.completed;
  const archived =
    updates.archived !== undefined ? (updates.archived ? 1 : 0) : existing.archived;
  const archivedAt =
    updates.archived !== undefined
      ? updates.archived
        ? now
        : null
      : existing.archived_at;

  db.prepare(
    `UPDATE planner_items
     SET title = ?, completed = ?, archived = ?, archived_at = ?, updated_at = ?
     WHERE id = ?`
  ).run(title, completed, archived, archivedAt, now, id);

  if (updates.archived === false) {
    // Ensure parent day page is visible when restoring an item
    db.prepare(
      `UPDATE planner_pages SET archived = 0, archived_at = NULL, updated_at = ? WHERE date = ?`
    ).run(now, existing.date);
  }
  return getPlannerState();
}

export function deletePlannerItem(id) {
  const res = db.prepare(`DELETE FROM planner_items WHERE id = ?`).run(id);
  if (res.changes === 0) return null;
  return getPlannerState();
}
