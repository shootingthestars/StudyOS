import { supabase } from './supabase.js';

const STORAGE_BUCKET = 'playlist-notes';

function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nowIso() {
  return new Date().toISOString();
}

function uid() {
  return crypto.randomUUID();
}

async function requireUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) throw new Error('Not signed in.');
  return user;
}

function checkErr(error) {
  if (error) throw new Error(error.message || 'Database request failed.');
}

async function ensureProfile(userId) {
  const { data, error } = await supabase
    .from('user_profile')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  checkErr(error);
  if (data) return data;

  const { data: inserted, error: insErr } = await supabase
    .from('user_profile')
    .upsert({
      user_id: userId,
      daily_goal_minutes: 30,
      completion_threshold: 95,
      sound_enabled: true,
      auto_advance: true,
      playback_rate: 1.0,
      theme: 'dark',
      selected_semester: 3,
    })
    .select('*')
    .single();
  checkErr(insErr);
  return inserted;
}

async function fetchYouTube(payload) {
  const res = await fetch('/api/youtube', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `YouTube fetch failed (${res.status})`);
  return data;
}

function formatLecture(l) {
  const dur = l.duration_seconds || 0;
  const watched = l.watched_seconds || 0;
  const progressPct = l.completed
    ? 100
    : dur > 0
      ? Math.min(100, Math.round((watched / dur) * 100))
      : 0;
  return {
    id: l.id,
    courseId: l.course_id,
    videoId: l.video_id,
    title: l.title,
    channel: l.channel || '',
    thumbnailUrl: l.thumbnail_url || '',
    position: l.position || 0,
    durationSeconds: dur,
    watchedSeconds: watched,
    highWaterSeconds: l.high_water_seconds || 0,
    completed: Boolean(l.completed),
    progressPct,
    lastWatchedAt: l.last_watched_at || null,
    completedAt: l.completed_at || null,
  };
}

function hydrateCourse(c, allLectures, noteCountMap = new Map()) {
  const lectures = allLectures
    .filter((l) => l.course_id === c.id)
    .sort((a, b) => (a.position || 0) - (b.position || 0))
    .map(formatLecture);

  const totalCount = lectures.length;
  const completedCount = lectures.filter((l) => l.completed).length;
  const totalDurationSeconds = lectures.reduce((s, l) => s + l.durationSeconds, 0);
  const totalWatchedSeconds = lectures.reduce((s, l) => {
    if (l.completed && l.durationSeconds > 0) return s + l.durationSeconds;
    return s + Math.min(l.watchedSeconds, l.durationSeconds || l.watchedSeconds);
  }, 0);

  let progressPct = 0;
  if (totalCount > 0) {
    if (totalDurationSeconds > 0) {
      progressPct = Math.round((totalWatchedSeconds / totalDurationSeconds) * 100);
    } else {
      progressPct = Math.round((completedCount / totalCount) * 100);
    }
    if (completedCount === totalCount) progressPct = 100;
  }

  return {
    id: c.id,
    type: c.type,
    youtubeId: c.youtube_id,
    sourceUrl: c.source_url,
    title: c.title,
    channel: c.channel || '',
    description: c.description || '',
    thumbnailUrl: c.thumbnail_url || '',
    category: c.category || 'General',
    pinned: Boolean(c.pinned),
    targetDate: c.target_date || null,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    lastWatchedAt: c.last_watched_at || null,
    totalCount,
    completedCount,
    totalDurationSeconds,
    totalWatchedSeconds,
    progressPct,
    notesCount: noteCountMap.get(c.id) || 0,
    lectures,
  };
}

async function getCourseById(courseId) {
  const { data: c, error } = await supabase
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .maybeSingle();
  checkErr(error);
  if (!c) return null;

  const [{ data: lectures, error: lErr }, { count, error: nErr }] = await Promise.all([
    supabase.from('lectures').select('*').eq('course_id', courseId).order('position', { ascending: true }),
    supabase.from('playlist_notes').select('id', { count: 'exact', head: true }).eq('course_id', courseId),
  ]);
  checkErr(lErr);
  checkErr(nErr);
  const noteCountMap = new Map([[courseId, count || 0]]);
  return hydrateCourse(c, lectures || [], noteCountMap);
}

async function getAllCourses() {
  const [cRes, lRes, nRes] = await Promise.all([
    supabase.from('courses').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('lectures').select('*').order('position', { ascending: true }),
    supabase.from('playlist_notes').select('course_id'),
  ]);
  checkErr(cRes.error);
  checkErr(lRes.error);
  checkErr(nRes.error);

  const noteCountMap = new Map();
  for (const n of nRes.data || []) {
    noteCountMap.set(n.course_id, (noteCountMap.get(n.course_id) || 0) + 1);
  }
  return (cRes.data || []).map((c) => hydrateCourse(c, lRes.data || [], noteCountMap));
}

function formatTask(t) {
  return {
    id: t.id,
    title: t.title,
    description: t.description || '',
    status: t.status,
    priority: t.priority,
    tag: t.tag || 'General',
    dueDate: t.due_date || null,
    dueTime: t.due_time || '23:59',
    position: t.position || 0,
    timeSpentSeconds: t.time_spent_seconds || 0,
    archived: Boolean(t.archived),
    archivedAt: t.archived_at || null,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
    completedAt: t.completed_at || null,
  };
}

async function getAllTasks() {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .order('position', { ascending: true })
    .order('created_at', { ascending: false });
  checkErr(error);
  return (data || []).map(formatTask);
}

async function getAllAcademicCourses() {
  const [cRes, eRes, mRes] = await Promise.all([
    supabase.from('academic_courses').select('*').order('semester', { ascending: true }).order('created_at', { ascending: true }),
    supabase.from('academic_exams').select('*').order('exam_date', { ascending: true }),
    supabase.from('academic_materials').select('*').order('position', { ascending: true }).order('created_at', { ascending: true }),
  ]);
  checkErr(cRes.error);
  checkErr(eRes.error);
  checkErr(mRes.error);

  return (cRes.data || []).map((c) => {
    const exams = (eRes.data || [])
      .filter((e) => e.course_id === c.id)
      .map((e) => ({
        id: e.id,
        courseId: e.course_id,
        kind: e.kind,
        title: e.title,
        examDate: e.exam_date || null,
        examTime: e.exam_time || '09:00',
        maxMarks: e.max_marks ?? 100,
        obtainedMarks: e.obtained_marks ?? null,
        syllabus: e.syllabus || '',
        completed: Boolean(e.completed),
        createdAt: e.created_at,
        updatedAt: e.updated_at,
      }));
    const materials = (mRes.data || [])
      .filter((m) => m.course_id === c.id)
      .map((m) => ({
        id: m.id,
        courseId: m.course_id,
        name: m.name,
        completed: Boolean(m.completed),
        position: m.position || 0,
        createdAt: m.created_at,
      }));
    return {
      id: c.id,
      semester: c.semester,
      code: c.code || '',
      name: c.name,
      credits: c.credits ?? 4,
      instructor: c.instructor || '',
      notes: c.notes || '',
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      exams,
      materials,
      materialsTotal: materials.length,
      materialsCompleted: materials.filter((m) => m.completed).length,
    };
  });
}

async function getAcademicCourseById(id) {
  const all = await getAllAcademicCourses();
  return all.find((c) => c.id === id) || null;
}

function formatCalendarItem(ci) {
  return {
    id: ci.id,
    title: ci.title,
    description: ci.description || '',
    category: ci.category || 'General',
    date: ci.date,
    time: ci.time || '09:00',
    isDeadline: Boolean(ci.is_deadline),
    sortedOut: Boolean(ci.sorted_out),
    sortedOutAt: ci.sorted_out_at || null,
    linkedType: ci.linked_type || null,
    linkedId: ci.linked_id || null,
    createdAt: ci.created_at,
    updatedAt: ci.updated_at,
  };
}

async function getAllCalendarItems() {
  const { data, error } = await supabase
    .from('calendar_items')
    .select('*')
    .order('date', { ascending: true })
    .order('time', { ascending: true });
  checkErr(error);
  return (data || []).map(formatCalendarItem);
}

async function getInternshipState() {
  const [tRes, sRes, nRes, pRes, gRes] = await Promise.all([
    supabase.from('internship_tasks').select('*').order('position', { ascending: true }).order('created_at', { ascending: true }),
    supabase.from('internship_sources').select('*').order('created_at', { ascending: true }),
    supabase.from('internship_task_notes').select('*').order('created_at', { ascending: false }),
    supabase.from('internship_weekly_plans').select('*').order('week_start', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('internship_weekly_goals').select('*').order('position', { ascending: true }).order('created_at', { ascending: true }),
  ]);
  checkErr(tRes.error);
  checkErr(sRes.error);
  checkErr(nRes.error);
  checkErr(pRes.error);
  checkErr(gRes.error);

  const sourcesByTask = new Map();
  for (const s of sRes.data || []) {
    if (!sourcesByTask.has(s.task_id)) sourcesByTask.set(s.task_id, []);
    sourcesByTask.get(s.task_id).push({
      id: s.id,
      taskId: s.task_id,
      title: s.title || '',
      url: s.url,
      kind: s.kind || 'Link',
      createdAt: s.created_at,
      updatedAt: s.updated_at,
    });
  }

  const notesByTask = new Map();
  for (const n of nRes.data || []) {
    if (!notesByTask.has(n.task_id)) notesByTask.set(n.task_id, []);
    notesByTask.get(n.task_id).push({
      id: n.id,
      taskId: n.task_id,
      title: n.title || '',
      content: n.content,
      createdAt: n.created_at,
      updatedAt: n.updated_at,
    });
  }

  const tasks = (tRes.data || []).map((r) => ({
    id: r.id,
    parentId: r.parent_id || null,
    title: r.title,
    description: r.description || '',
    category: r.category || 'Prep',
    status: r.status || 'active',
    priority: r.priority || 'medium',
    completed: Boolean(r.completed),
    position: r.position || 0,
    timeSpentSeconds: r.time_spent_seconds || 0,
    archived: Boolean(r.archived),
    archivedAt: r.archived_at || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    sources: sourcesByTask.get(r.id) || [],
    taskNotes: notesByTask.get(r.id) || [],
  }));

  const goalsByPlan = new Map();
  for (const g of gRes.data || []) {
    if (!goalsByPlan.has(g.plan_id)) goalsByPlan.set(g.plan_id, []);
    goalsByPlan.get(g.plan_id).push({
      id: g.id,
      planId: g.plan_id,
      title: g.title,
      completed: Boolean(g.completed),
      position: g.position || 0,
      createdAt: g.created_at,
    });
  }

  const weeklyPlans = (pRes.data || []).map((wp) => {
    const goals = goalsByPlan.get(wp.id) || [];
    const total = goals.length;
    const done = goals.filter((g) => g.completed).length;
    const progressPct = total > 0 ? Math.round((done / total) * 100) : wp.progress_pct || 0;
    return {
      id: wp.id,
      weekStart: wp.week_start,
      weekLabel: wp.week_label,
      goalSummary: wp.goal_summary || '',
      progressPct,
      manualProgressPct: wp.progress_pct || 0,
      notes: wp.notes || '',
      createdAt: wp.created_at,
      updatedAt: wp.updated_at,
      goals,
      goalsCompleted: done,
      goalsTotal: total,
    };
  });

  return { tasks, weeklyPlans };
}

async function getPlannerState() {
  const [pRes, iRes] = await Promise.all([
    supabase.from('planner_pages').select('*').order('date', { ascending: false }),
    supabase.from('planner_items').select('*').order('date', { ascending: false }).order('position', { ascending: true }).order('created_at', { ascending: true }),
  ]);
  checkErr(pRes.error);
  checkErr(iRes.error);

  return {
    pages: (pRes.data || []).map((p) => ({
      date: p.date,
      notes: p.notes || '',
      archived: Boolean(p.archived),
      archivedAt: p.archived_at || null,
      updatedAt: p.updated_at,
    })),
    items: (iRes.data || []).map((i) => ({
      id: i.id,
      date: i.date,
      title: i.title,
      completed: Boolean(i.completed),
      position: i.position || 0,
      archived: Boolean(i.archived),
      archivedAt: i.archived_at || null,
      createdAt: i.created_at,
      updatedAt: i.updated_at,
    })),
  };
}

async function getTimeLogs(limit = 1500) {
  const { data, error } = await supabase
    .from('time_logs')
    .select('*')
    .order('ended_at', { ascending: false })
    .limit(limit);
  checkErr(error);
  return (data || []).map((l) => ({
    id: l.id,
    scope: l.scope,
    targetId: l.target_id,
    targetTitle: l.target_title,
    rootTitle: l.root_title || '',
    category: l.category || 'General',
    date: l.date,
    startedAt: l.started_at,
    endedAt: l.ended_at,
    durationSeconds: l.duration_seconds || 0,
  }));
}

function formatActiveTimer(row) {
  if (!row) return null;
  return {
    scope: row.scope,
    targetId: row.target_id,
    targetTitle: row.target_title,
    rootTitle: row.root_title || '',
    category: row.category || 'General',
    startedAt: row.started_at,
    sessionStartedAt: row.session_started_at || row.started_at,
    isPaused: Boolean(row.is_paused),
    pausedAt: row.paused_at || null,
    accumulatedMs: Number(row.accumulated_ms) || 0,
  };
}

async function getActiveTimer() {
  const { data, error } = await supabase.from('active_timer').select('*').maybeSingle();
  checkErr(error);
  return formatActiveTimer(data);
}

async function ensureDailyActivity(userId, dateStr) {
  await supabase
    .from('daily_activity')
    .upsert({ user_id: userId, date: dateStr }, { onConflict: 'user_id,date', ignoreDuplicates: true });
}

async function addDailyActivity(userId, dateStr, { studySeconds = 0, lecturesCompleted = 0 } = {}) {
  await ensureDailyActivity(userId, dateStr);
  const { data: row } = await supabase
    .from('daily_activity')
    .select('*')
    .eq('user_id', userId)
    .eq('date', dateStr)
    .maybeSingle();
  await supabase
    .from('daily_activity')
    .update({
      study_seconds: Math.max(0, (row?.study_seconds || 0) + studySeconds),
      lectures_completed: Math.max(0, (row?.lectures_completed || 0) + lecturesCompleted),
    })
    .eq('user_id', userId)
    .eq('date', dateStr);
}

async function getStatsState(userId) {
  const profile = await ensureProfile(userId);
  const [actRes, cRes, lRes] = await Promise.all([
    supabase.from('daily_activity').select('*').order('date', { ascending: true }),
    supabase.from('courses').select('id'),
    supabase.from('lectures').select('completed'),
  ]);
  checkErr(actRes.error);
  checkErr(cRes.error);
  checkErr(lRes.error);

  const actRows = actRes.data || [];
  const activeDates = new Set(
    actRows
      .filter((r) => (r.study_seconds || 0) > 0 || (r.lectures_completed || 0) > 0)
      .map((r) => r.date)
  );

  // Compute current streak
  let currentStreak = 0;
  const cursor = new Date();
  if (!activeDates.has(todayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDates.has(todayKey(cursor))) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Compute longest streak
  const sortedDates = [...activeDates].sort();
  let longestStreak = 0;
  let run = 0;
  let prev = null;
  for (const dStr of sortedDates) {
    if (!prev) {
      run = 1;
    } else {
      const diff = Math.round((new Date(`${dStr}T00:00:00`) - new Date(`${prev}T00:00:00`)) / 86400000);
      run = diff === 1 ? run + 1 : 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = dStr;
  }

  const todayRow = actRows.find((r) => r.date === todayKey());
  const totalStudySeconds = actRows.reduce((s, r) => s + (r.study_seconds || 0), 0);
  const totalLectures = (lRes.data || []).length;
  const completedLectures = (lRes.data || []).filter((l) => l.completed).length;

  return {
    profile: {
      level: 1,
      rank: '',
      totalXp: 0,
      currentLevelXp: 0,
      nextLevelXp: 150,
      progressPct: 0,
      dailyGoalMinutes: profile.daily_goal_minutes ?? 30,
      completionThreshold: profile.completion_threshold ?? 95,
      soundEnabled: Boolean(profile.sound_enabled),
      autoAdvance: Boolean(profile.auto_advance),
      playbackRate: profile.playback_rate ?? 1.0,
      theme: profile.theme || 'dark',
      selectedSemester: profile.selected_semester ?? 3,
    },
    streak: {
      currentStreak,
      longestStreak,
    },
    today: {
      date: todayKey(),
      studySeconds: todayRow?.study_seconds || 0,
      studyMinutes: Math.floor((todayRow?.study_seconds || 0) / 60),
      lecturesCompleted: todayRow?.lectures_completed || 0,
      xpEarned: 0,
    },
    totals: {
      totalCourses: (cRes.data || []).length,
      totalLectures,
      completedLectures,
      totalStudySeconds,
    },
    activity: actRows.map((r) => ({
      date: r.date,
      studySeconds: r.study_seconds || 0,
      xpEarned: 0,
      lecturesCompleted: r.lectures_completed || 0,
    })),
    achievements: [],
    dailyQuests: [],
    recentXpEvents: [],
  };
}

async function formatPlaylistNote(n) {
  let fileUrl = '';
  if (n.kind === 'file' && n.storage_path) {
    const { data } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(n.storage_path, 3600);
    fileUrl = data?.signedUrl || '';
  }
  return {
    id: n.id,
    courseId: n.course_id,
    lectureId: n.lecture_id || null,
    kind: n.kind,
    title: n.title || '',
    content: n.content || '',
    linkUrl: n.link_url || '',
    fileName: n.file_name || '',
    storageName: n.storage_path || '',
    mimeType: n.mime_type || '',
    fileSize: Number(n.file_size) || 0,
    pinned: Boolean(n.pinned),
    fileUrl,
    createdAt: n.created_at,
    updatedAt: n.updated_at,
  };
}

async function getPlaylistNotesForCourse(courseId) {
  const { data, error } = await supabase
    .from('playlist_notes')
    .select('*')
    .eq('course_id', courseId)
    .order('pinned', { ascending: false })
    .order('created_at', { ascending: false });
  checkErr(error);
  return Promise.all((data || []).map(formatPlaylistNote));
}

export const supabaseApi = {
  getState: async () => {
    const user = await requireUser();
    const [courses, stats, tasks, academicCourses, calendarItems, internship, planner, timeLogs, activeTimer] =
      await Promise.all([
        getAllCourses(),
        getStatsState(user.id),
        getAllTasks(),
        getAllAcademicCourses(),
        getAllCalendarItems(),
        getInternshipState(),
        getPlannerState(),
        getTimeLogs(),
        getActiveTimer(),
      ]);
    return {
      courses,
      stats,
      tasks,
      academicCourses,
      calendarItems,
      internship,
      planner,
      timeLogs,
      activeTimer,
    };
  },

  importYouTube: async ({ url, category = 'General', mode }) => {
    const user = await requireUser();
    const yt = await fetchYouTube({ url, action: 'import', mode });
    const now = nowIso();
    const courseId = uid();

    if (yt.kind === 'playlist') {
      const pl = yt.playlist;
      const ytId = pl.youtubeId || pl.playlistId;
      const plItems = pl.items || pl.videos || [];
      const { error } = await supabase.from('courses').insert({
        id: courseId,
        user_id: user.id,
        type: 'playlist',
        youtube_id: ytId,
        source_url: pl.sourceUrl || url,
        title: pl.title,
        channel: pl.channel || '',
        description: pl.description || '',
        thumbnail_url: pl.thumbnailUrl || '',
        category,
        created_at: now,
        updated_at: now,
      });
      checkErr(error);

      const lecRows = plItems.map((v, idx) => ({
        id: uid(),
        user_id: user.id,
        course_id: courseId,
        video_id: v.videoId,
        title: v.title,
        channel: v.channel || pl.channel || '',
        thumbnail_url: v.thumbnailUrl || '',
        position: idx,
        duration_seconds: v.durationSeconds || 0,
      }));
      for (let i = 0; i < lecRows.length; i += 100) {
        const { error: lErr } = await supabase.from('lectures').insert(lecRows.slice(i, i + 100));
        checkErr(lErr);
      }
    } else {
      const v = yt.video;
      const ytId = v.youtubeId || v.videoId;
      const { error } = await supabase.from('courses').insert({
        id: courseId,
        user_id: user.id,
        type: 'video',
        youtube_id: ytId,
        source_url: v.sourceUrl || url,
        title: v.title,
        channel: v.channel || '',
        description: v.description || '',
        thumbnail_url: v.thumbnailUrl || '',
        category,
        created_at: now,
        updated_at: now,
      });
      checkErr(error);
      const { error: lErr } = await supabase.from('lectures').insert({
        id: uid(),
        user_id: user.id,
        course_id: courseId,
        video_id: ytId,
        title: v.title,
        channel: v.channel || '',
        thumbnail_url: v.thumbnailUrl || '',
        position: 0,
        duration_seconds: v.durationSeconds || 0,
      });
      checkErr(lErr);
    }

    return {
      course: await getCourseById(courseId),
      stats: await getStatsState(user.id),
      newlyUnlocked: [],
    };
  },

  createManualCourse: async (payload) => {
    const user = await requireUser();
    const now = nowIso();
    const courseId = uid();
    const { error } = await supabase.from('courses').insert({
      id: courseId,
      user_id: user.id,
      type: 'video',
      youtube_id: `manual-${courseId.slice(0, 8)}`,
      source_url: '',
      title: payload.title || 'Untitled Lecture',
      channel: payload.channel || 'Custom',
      category: payload.category || 'General',
      created_at: now,
      updated_at: now,
    });
    checkErr(error);
    const { error: lErr } = await supabase.from('lectures').insert({
      id: uid(),
      user_id: user.id,
      course_id: courseId,
      video_id: `manual-${courseId.slice(0, 8)}`,
      title: payload.title || 'Untitled Lecture',
      channel: payload.channel || 'Custom',
      position: 0,
      duration_seconds: Number(payload.durationSeconds) || 0,
    });
    checkErr(lErr);
    return { course: await getCourseById(courseId), stats: await getStatsState(user.id), newlyUnlocked: [] };
  },

  updateCourse: async (id, payload) => {
    const user = await requireUser();
    const patch = { updated_at: nowIso() };
    if (payload.title !== undefined) patch.title = payload.title;
    if (payload.channel !== undefined) patch.channel = payload.channel;
    if (payload.category !== undefined) patch.category = payload.category;
    if (payload.pinned !== undefined) patch.pinned = Boolean(payload.pinned);
    if (payload.targetDate !== undefined) patch.target_date = payload.targetDate || null;
    const { error } = await supabase.from('courses').update(patch).eq('id', id);
    checkErr(error);
    return { course: await getCourseById(id), stats: await getStatsState(user.id) };
  },

  syncPlaylist: async (id) => {
    const user = await requireUser();
    const existing = await getCourseById(id);
    if (!existing || existing.type !== 'playlist') throw new Error('Playlist not found.');
    const yt = await fetchYouTube({ url: existing.sourceUrl, action: 'playlist' });
    const existingIds = new Set(existing.lectures.map((l) => l.videoId));
    const missing = (yt.playlist?.items || yt.playlist?.videos || []).filter((v) => !existingIds.has(v.videoId));
    if (missing.length > 0) {
      const startPos = existing.lectures.length;
      const rows = missing.map((v, i) => ({
        id: uid(),
        user_id: user.id,
        course_id: id,
        video_id: v.videoId,
        title: v.title,
        channel: v.channel || existing.channel,
        thumbnail_url: v.thumbnailUrl || '',
        position: startPos + i,
        duration_seconds: v.durationSeconds || 0,
      }));
      const { error } = await supabase.from('lectures').insert(rows);
      checkErr(error);
    }
    return { course: await getCourseById(id), addedCount: missing.length, stats: await getStatsState(user.id) };
  },

  addLectureToCourse: async (courseId, url) => {
    const user = await requireUser();
    const existing = await getCourseById(courseId);
    if (!existing) throw new Error('Course not found.');
    const yt = await fetchYouTube({ url, action: 'video' });
    const v = yt.video;
    const vid = v.youtubeId || v.videoId;
    const { error } = await supabase.from('lectures').insert({
      id: uid(),
      user_id: user.id,
      course_id: courseId,
      video_id: vid,
      title: v.title,
      channel: v.channel || existing.channel,
      thumbnail_url: v.thumbnailUrl || '',
      position: existing.lectures.length,
      duration_seconds: v.durationSeconds || 0,
    });
    checkErr(error);
    return { course: await getCourseById(courseId), stats: await getStatsState(user.id) };
  },

  deleteCourse: async (id) => {
    const user = await requireUser();
    const { data: files } = await supabase
      .from('playlist_notes')
      .select('storage_path')
      .eq('course_id', id)
      .eq('kind', 'file');
    if (files?.length) {
      await supabase.storage
        .from(STORAGE_BUCKET)
        .remove(files.map((f) => f.storage_path).filter(Boolean));
    }
    const { error } = await supabase.from('courses').delete().eq('id', id);
    checkErr(error);
    return { ok: true, stats: await getStatsState(user.id) };
  },

  updateLectureProgress: async (lectureId, payload) => {
    const user = await requireUser();
    const { data: lec, error } = await supabase
      .from('lectures')
      .select('*')
      .eq('id', lectureId)
      .single();
    checkErr(error);

    const now = nowIso();
    const dateStr = todayKey();
    const dur = lec.duration_seconds || 0;
    const prevWatched = lec.watched_seconds || 0;
    const wasCompleted = Boolean(lec.completed);

    let nextWatched = prevWatched;
    let nextCompleted = wasCompleted;

    if (payload.completed !== undefined) {
      nextCompleted = Boolean(payload.completed);
      nextWatched = nextCompleted ? (dur > 0 ? dur : prevWatched) : 0;
    } else if (payload.watchedSeconds !== undefined) {
      nextWatched = Math.max(0, Math.round(Number(payload.watchedSeconds) || 0));
      if (dur > 0) nextWatched = Math.min(dur, nextWatched);
      nextCompleted = dur > 0 ? nextWatched / dur >= 0.95 : false;
    } else if (payload.progressPct !== undefined) {
      const pct = Math.max(0, Math.min(100, Number(payload.progressPct) || 0));
      nextWatched = dur > 0 ? Math.round((pct / 100) * dur) : 0;
      nextCompleted = pct >= 95;
    }

    const deltaSec = Math.max(0, nextWatched - prevWatched);
    const lectureCompletedNow = !wasCompleted && nextCompleted;

    const { error: uErr } = await supabase
      .from('lectures')
      .update({
        watched_seconds: nextWatched,
        high_water_seconds: Math.max(lec.high_water_seconds || 0, nextWatched),
        completed: nextCompleted,
        last_watched_at: now,
        completed_at: nextCompleted ? (lec.completed_at || now) : null,
      })
      .eq('id', lectureId);
    checkErr(uErr);

    await supabase.from('courses').update({ last_watched_at: now, updated_at: now }).eq('id', lec.course_id);
    if (deltaSec > 0 || lectureCompletedNow) {
      await addDailyActivity(user.id, dateStr, {
        studySeconds: deltaSec,
        lecturesCompleted: lectureCompletedNow ? 1 : 0,
      });
    }

    const course = await getCourseById(lec.course_id);
    const playlistCompletedNow =
      lectureCompletedNow && course.totalCount > 1 && course.completedCount === course.totalCount;

    return {
      course,
      stats: await getStatsState(user.id),
      lectureCompletedNow,
      playlistCompletedNow,
      xpGained: 0,
      leveledUp: false,
      newlyUnlocked: [],
    };
  },

  deleteLecture: async (lectureId) => {
    const user = await requireUser();
    const { data: lec } = await supabase.from('lectures').select('course_id').eq('id', lectureId).maybeSingle();
    if (!lec) throw new Error('Lecture not found.');
    const { error } = await supabase.from('lectures').delete().eq('id', lectureId);
    checkErr(error);
    const { count } = await supabase
      .from('lectures')
      .select('id', { count: 'exact', head: true })
      .eq('course_id', lec.course_id);
    if (count === 0) {
      await supabase.from('courses').delete().eq('id', lec.course_id);
      return { deletedCourse: true, stats: await getStatsState(user.id) };
    }
    return { deletedCourse: false, course: await getCourseById(lec.course_id), stats: await getStatsState(user.id) };
  },

  // Playlist Notes & Storage File Uploads
  getPlaylistNotes: async (courseId) => {
    return { notes: await getPlaylistNotesForCourse(courseId) };
  },

  createPlaylistNote: async (courseId, payload) => {
    const user = await requireUser();
    const now = nowIso();
    const id = uid();
    const { error } = await supabase.from('playlist_notes').insert({
      id,
      user_id: user.id,
      course_id: courseId,
      lecture_id: payload.lectureId || null,
      kind: payload.kind || 'text',
      title: payload.title || '',
      content: payload.content || '',
      link_url: payload.linkUrl || '',
      pinned: Boolean(payload.pinned),
      created_at: now,
      updated_at: now,
    });
    checkErr(error);
    return { notes: await getPlaylistNotesForCourse(courseId) };
  },

  uploadPlaylistFiles: async (courseId, formData) => {
    const user = await requireUser();
    const files = formData.getAll('files');
    const title = String(formData.get('title') || '').trim();
    const lectureId = String(formData.get('lectureId') || '').trim() || null;
    const now = nowIso();

    for (const file of files) {
      const safeName = String(file.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${user.id}/${courseId}/${uid()}-${safeName}`;
      const { error: upErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, file, { contentType: file.type || 'application/octet-stream', upsert: false });
      checkErr(upErr);

      const { error: dbErr } = await supabase.from('playlist_notes').insert({
        id: uid(),
        user_id: user.id,
        course_id: courseId,
        lecture_id: lectureId,
        kind: 'file',
        title: title || file.name,
        file_name: file.name,
        storage_path: storagePath,
        mime_type: file.type || 'application/octet-stream',
        file_size: file.size || 0,
        created_at: now,
        updated_at: now,
      });
      checkErr(dbErr);
    }

    return { notes: await getPlaylistNotesForCourse(courseId) };
  },

  updatePlaylistNote: async (noteId, payload) => {
    const patch = { updated_at: nowIso() };
    if (payload.title !== undefined) patch.title = payload.title;
    if (payload.content !== undefined) patch.content = payload.content;
    if (payload.linkUrl !== undefined) patch.link_url = payload.linkUrl;
    if (payload.pinned !== undefined) patch.pinned = Boolean(payload.pinned);
    const { data, error } = await supabase
      .from('playlist_notes')
      .update(patch)
      .eq('id', noteId)
      .select('*')
      .single();
    checkErr(error);
    return { note: await formatPlaylistNote(data) };
  },

  deletePlaylistNote: async (noteId) => {
    const { data: note } = await supabase.from('playlist_notes').select('*').eq('id', noteId).maybeSingle();
    if (note?.kind === 'file' && note.storage_path) {
      await supabase.storage.from(STORAGE_BUCKET).remove([note.storage_path]);
    }
    const { error } = await supabase.from('playlist_notes').delete().eq('id', noteId);
    checkErr(error);
    return { ok: true };
  },

  // Kanban Tasks
  createTask: async (payload) => {
    const user = await requireUser();
    const now = nowIso();
    const id = uid();
    const row = {
      id,
      user_id: user.id,
      title: String(payload.title || '').trim(),
      description: payload.description || '',
      status: ['planned', 'active', 'done'].includes(payload.status) ? payload.status : 'planned',
      priority: ['low', 'medium', 'high'].includes(payload.priority) ? payload.priority : 'medium',
      tag: payload.tag || 'General',
      due_date: payload.dueDate || null,
      due_time: payload.dueTime || '23:59',
      position: 0,
      completed_at: payload.status === 'done' ? now : null,
      created_at: now,
      updated_at: now,
    };
    const { data, error } = await supabase.from('tasks').insert(row).select('*').single();
    checkErr(error);

    let calendarItem = null;
    if (payload.createReminder && payload.dueDate) {
      const ciRes = await supabase
        .from('calendar_items')
        .insert({
          id: uid(),
          user_id: user.id,
          title: row.title,
          description: row.description,
          category: row.tag,
          date: row.due_date,
          time: row.due_time,
          is_deadline: true,
          linked_type: 'task',
          linked_id: id,
          created_at: now,
          updated_at: now,
        })
        .select('*')
        .single();
      if (!ciRes.error && ciRes.data) calendarItem = formatCalendarItem(ciRes.data);
    }

    return { task: formatTask(data), calendarItem, stats: await getStatsState(user.id), xpGained: 0 };
  },

  updateTask: async (id, payload) => {
    const user = await requireUser();
    const now = nowIso();
    const patch = { updated_at: now };
    if (payload.title !== undefined) patch.title = payload.title;
    if (payload.description !== undefined) patch.description = payload.description;
    if (payload.status !== undefined) {
      patch.status = payload.status;
      patch.completed_at = payload.status === 'done' ? now : null;
    }
    if (payload.priority !== undefined) patch.priority = payload.priority;
    if (payload.tag !== undefined) patch.tag = payload.tag;
    if (payload.dueDate !== undefined) patch.due_date = payload.dueDate || null;
    if (payload.dueTime !== undefined) patch.due_time = payload.dueTime || '23:59';
    const { data, error } = await supabase.from('tasks').update(patch).eq('id', id).select('*').single();
    checkErr(error);
    return { task: formatTask(data), stats: await getStatsState(user.id), xpGained: 0 };
  },

  archiveTask: async (id, archived = true) => {
    const now = nowIso();
    const { data, error } = await supabase
      .from('tasks')
      .update({ archived: Boolean(archived), archived_at: archived ? now : null, updated_at: now })
      .eq('id', id)
      .select('*')
      .single();
    checkErr(error);
    if (archived) {
      await supabase.from('active_timer').delete().eq('scope', 'task').eq('target_id', id);
    }
    return { task: formatTask(data), activeTimer: await getActiveTimer() };
  },

  deleteTask: async (id) => {
    await supabase.from('active_timer').delete().eq('scope', 'task').eq('target_id', id);
    const { error } = await supabase.from('tasks').delete().eq('id', id);
    checkErr(error);
    return { ok: true };
  },

  clearDoneTasks: async () => {
    const { error } = await supabase.from('tasks').delete().eq('status', 'done').eq('archived', false);
    checkErr(error);
    return { tasks: await getAllTasks() };
  },

  // College Academics
  createAcademicCourse: async (payload) => {
    const user = await requireUser();
    const now = nowIso();
    const id = uid();
    const { error } = await supabase.from('academic_courses').insert({
      id,
      user_id: user.id,
      semester: Number(payload.semester) || 3,
      code: payload.code || '',
      name: payload.name,
      credits: Number(payload.credits) || 4,
      instructor: payload.instructor || '',
      notes: payload.notes || '',
      created_at: now,
      updated_at: now,
    });
    checkErr(error);
    return { academicCourse: await getAcademicCourseById(id) };
  },

  updateAcademicCourse: async (id, payload) => {
    const patch = { updated_at: nowIso() };
    if (payload.semester !== undefined) patch.semester = Number(payload.semester);
    if (payload.code !== undefined) patch.code = payload.code;
    if (payload.name !== undefined) patch.name = payload.name;
    if (payload.credits !== undefined) patch.credits = Number(payload.credits);
    if (payload.instructor !== undefined) patch.instructor = payload.instructor;
    if (payload.notes !== undefined) patch.notes = payload.notes;
    const { error } = await supabase.from('academic_courses').update(patch).eq('id', id);
    checkErr(error);
    return { academicCourse: await getAcademicCourseById(id) };
  },

  deleteAcademicCourse: async (id) => {
    const { error } = await supabase.from('academic_courses').delete().eq('id', id);
    checkErr(error);
    return { ok: true };
  },

  addAcademicExam: async (courseId, payload) => {
    const user = await requireUser();
    const now = nowIso();
    const id = uid();
    const { error } = await supabase.from('academic_exams').insert({
      id,
      user_id: user.id,
      course_id: courseId,
      kind: payload.kind || 'quiz',
      title: payload.title,
      exam_date: payload.examDate || null,
      exam_time: payload.examTime || '09:00',
      max_marks: Number(payload.maxMarks) || 100,
      obtained_marks: payload.obtainedMarks ?? null,
      syllabus: payload.syllabus || '',
      completed: Boolean(payload.completed),
      created_at: now,
      updated_at: now,
    });
    checkErr(error);
    let calendarItem = null;
    if (payload.createReminder && payload.examDate) {
      const ciRes = await supabase
        .from('calendar_items')
        .insert({
          id: uid(),
          user_id: user.id,
          title: payload.title,
          category: String(payload.kind || 'exam').toUpperCase(),
          date: payload.examDate,
          time: payload.examTime || '09:00',
          is_deadline: true,
          linked_type: 'exam',
          linked_id: id,
          created_at: now,
          updated_at: now,
        })
        .select('*')
        .single();
      if (!ciRes.error && ciRes.data) calendarItem = formatCalendarItem(ciRes.data);
    }
    return { academicCourse: await getAcademicCourseById(courseId), calendarItem };
  },

  updateAcademicExam: async (examId, payload) => {
    const { data: ex } = await supabase.from('academic_exams').select('course_id').eq('id', examId).single();
    const patch = { updated_at: nowIso() };
    if (payload.kind !== undefined) patch.kind = payload.kind;
    if (payload.title !== undefined) patch.title = payload.title;
    if (payload.examDate !== undefined) patch.exam_date = payload.examDate || null;
    if (payload.examTime !== undefined) patch.exam_time = payload.examTime || '09:00';
    if (payload.maxMarks !== undefined) patch.max_marks = Number(payload.maxMarks);
    if (payload.obtainedMarks !== undefined) patch.obtained_marks = payload.obtainedMarks;
    if (payload.syllabus !== undefined) patch.syllabus = payload.syllabus;
    if (payload.completed !== undefined) patch.completed = Boolean(payload.completed);
    const { error } = await supabase.from('academic_exams').update(patch).eq('id', examId);
    checkErr(error);
    return { academicCourse: await getAcademicCourseById(ex.course_id) };
  },

  deleteAcademicExam: async (examId) => {
    const { data: ex } = await supabase.from('academic_exams').select('course_id').eq('id', examId).single();
    const { error } = await supabase.from('academic_exams').delete().eq('id', examId);
    checkErr(error);
    return { academicCourse: await getAcademicCourseById(ex.course_id) };
  },

  addAcademicMaterials: async (courseId, names) => {
    const user = await requireUser();
    const now = nowIso();
    const clean = (names || []).map((n) => String(n || '').trim()).filter(Boolean);
    if (clean.length > 0) {
      const rows = clean.map((name, i) => ({
        id: uid(),
        user_id: user.id,
        course_id: courseId,
        name,
        position: i,
        created_at: now,
      }));
      const { error } = await supabase.from('academic_materials').insert(rows);
      checkErr(error);
    }
    return { academicCourse: await getAcademicCourseById(courseId), addedCount: clean.length };
  },

  toggleAcademicMaterial: async (materialId, completed) => {
    const user = await requireUser();
    const { data: mat } = await supabase.from('academic_materials').select('course_id').eq('id', materialId).single();
    const { error } = await supabase.from('academic_materials').update({ completed: Boolean(completed) }).eq('id', materialId);
    checkErr(error);
    return { academicCourse: await getAcademicCourseById(mat.course_id), stats: await getStatsState(user.id), xpGained: 0 };
  },

  deleteAcademicMaterial: async (materialId) => {
    const { data: mat } = await supabase.from('academic_materials').select('course_id').eq('id', materialId).single();
    const { error } = await supabase.from('academic_materials').delete().eq('id', materialId);
    checkErr(error);
    return { academicCourse: await getAcademicCourseById(mat.course_id) };
  },

  // Calendar
  createCalendarItem: async (payload) => {
    const user = await requireUser();
    const now = nowIso();
    const { data, error } = await supabase
      .from('calendar_items')
      .insert({
        id: uid(),
        user_id: user.id,
        title: payload.title,
        description: payload.description || '',
        category: payload.category || 'General',
        date: payload.date,
        time: payload.time || '09:00',
        is_deadline: Boolean(payload.isDeadline),
        created_at: now,
        updated_at: now,
      })
      .select('*')
      .single();
    checkErr(error);
    return { calendarItem: formatCalendarItem(data) };
  },

  updateCalendarItem: async (id, payload) => {
    const now = nowIso();
    const patch = { updated_at: now };
    if (payload.title !== undefined) patch.title = payload.title;
    if (payload.description !== undefined) patch.description = payload.description;
    if (payload.category !== undefined) patch.category = payload.category;
    if (payload.date !== undefined) patch.date = payload.date;
    if (payload.time !== undefined) patch.time = payload.time;
    if (payload.isDeadline !== undefined) patch.is_deadline = Boolean(payload.isDeadline);
    if (payload.sortedOut !== undefined) {
      patch.sorted_out = Boolean(payload.sortedOut);
      patch.sorted_out_at = payload.sortedOut ? now : null;
    }
    const { data, error } = await supabase.from('calendar_items').update(patch).eq('id', id).select('*').single();
    checkErr(error);
    return { calendarItem: formatCalendarItem(data) };
  },

  deleteCalendarItem: async (id) => {
    const { error } = await supabase.from('calendar_items').delete().eq('id', id);
    checkErr(error);
    return { ok: true };
  },

  // Internship Tracker
  createInternshipTask: async (payload) => {
    const user = await requireUser();
    const now = nowIso();
    const id = uid();
    const { error } = await supabase.from('internship_tasks').insert({
      id,
      user_id: user.id,
      parent_id: payload.parentId || null,
      title: payload.title,
      description: payload.description || '',
      category: payload.category || 'Prep',
      status: payload.status || 'active',
      priority: payload.priority || 'medium',
      completed: Boolean(payload.completed),
      created_at: now,
      updated_at: now,
    });
    checkErr(error);
    return { id, internship: await getInternshipState() };
  },

  updateInternshipTask: async (id, payload) => {
    const user = await requireUser();
    const patch = { updated_at: nowIso() };
    if (payload.title !== undefined) patch.title = payload.title;
    if (payload.description !== undefined) patch.description = payload.description;
    if (payload.category !== undefined) patch.category = payload.category;
    if (payload.status !== undefined) patch.status = payload.status;
    if (payload.priority !== undefined) patch.priority = payload.priority;
    if (payload.completed !== undefined) {
      patch.completed = Boolean(payload.completed);
      patch.status = payload.completed ? 'done' : 'active';
    }
    const { error } = await supabase.from('internship_tasks').update(patch).eq('id', id);
    checkErr(error);
    return { internship: await getInternshipState(), stats: await getStatsState(user.id), xpGained: 0 };
  },

  archiveInternshipTask: async (taskId, archived = true) => {
    const { data: allRows, error } = await supabase.from('internship_tasks').select('id, parent_id');
    checkErr(error);
    const byParent = new Map();
    const byId = new Map();
    for (const r of allRows || []) {
      byId.set(r.id, r);
      if (r.parent_id) {
        if (!byParent.has(r.parent_id)) byParent.set(r.parent_id, []);
        byParent.get(r.parent_id).push(r.id);
      }
    }
    const ids = [];
    const stack = [taskId];
    while (stack.length > 0) {
      const cur = stack.pop();
      ids.push(cur);
      for (const kid of byParent.get(cur) || []) stack.push(kid);
    }
    const now = nowIso();
    const { error: uErr } = await supabase
      .from('internship_tasks')
      .update({ archived: Boolean(archived), archived_at: archived ? now : null, updated_at: now })
      .in('id', ids);
    checkErr(uErr);

    if (!archived) {
      const ancestors = [];
      let pId = byId.get(taskId)?.parent_id;
      let guard = 0;
      while (pId && guard < 30) {
        guard++;
        ancestors.push(pId);
        pId = byId.get(pId)?.parent_id;
      }
      if (ancestors.length > 0) {
        await supabase
          .from('internship_tasks')
          .update({ archived: false, archived_at: null, updated_at: now })
          .in('id', ancestors);
      }
    } else {
      const active = await getActiveTimer();
      if (active?.scope === 'internship' && ids.includes(active.targetId)) {
        await supabase.from('active_timer').delete().eq('scope', 'internship');
      }
    }
    return { internship: await getInternshipState(), activeTimer: await getActiveTimer() };
  },

  deleteInternshipTask: async (id) => {
    const { error } = await supabase.from('internship_tasks').delete().eq('id', id);
    checkErr(error);
    const active = await getActiveTimer();
    if (active?.scope === 'internship') {
      const { data: exists } = await supabase
        .from('internship_tasks')
        .select('id')
        .eq('id', active.targetId)
        .maybeSingle();
      if (!exists) await supabase.from('active_timer').delete().eq('scope', 'internship');
    }
    return { internship: await getInternshipState() };
  },

  createInternshipSource: async (taskId, payload) => {
    const user = await requireUser();
    const now = nowIso();
    let url = String(payload.url || '').trim();
    if (!url) throw new Error('Source URL is required.');
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(url)) url = `https://${url}`;
    const { error } = await supabase.from('internship_sources').insert({
      id: uid(),
      user_id: user.id,
      task_id: taskId,
      title: payload.title || '',
      url,
      kind: payload.kind || 'Link',
      created_at: now,
      updated_at: now,
    });
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  updateInternshipSource: async (sourceId, payload) => {
    const patch = { updated_at: nowIso() };
    if (payload.title !== undefined) patch.title = payload.title;
    if (payload.url !== undefined) patch.url = payload.url;
    if (payload.kind !== undefined) patch.kind = payload.kind;
    const { error } = await supabase.from('internship_sources').update(patch).eq('id', sourceId);
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  deleteInternshipSource: async (sourceId) => {
    const { error } = await supabase.from('internship_sources').delete().eq('id', sourceId);
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  createInternshipNote: async (taskId, payload) => {
    const user = await requireUser();
    const now = nowIso();
    const { error } = await supabase.from('internship_task_notes').insert({
      id: uid(),
      user_id: user.id,
      task_id: taskId,
      title: payload.title || '',
      content: payload.content || '',
      created_at: now,
      updated_at: now,
    });
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  updateInternshipNote: async (noteId, payload) => {
    const patch = { updated_at: nowIso() };
    if (payload.title !== undefined) patch.title = payload.title;
    if (payload.content !== undefined) patch.content = payload.content;
    const { error } = await supabase.from('internship_task_notes').update(patch).eq('id', noteId);
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  deleteInternshipNote: async (noteId) => {
    const { error } = await supabase.from('internship_task_notes').delete().eq('id', noteId);
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  createWeeklyPlan: async (payload) => {
    const user = await requireUser();
    const now = nowIso();
    const planId = uid();
    const { error } = await supabase.from('internship_weekly_plans').insert({
      id: planId,
      user_id: user.id,
      week_start: payload.weekStart || todayKey(),
      week_label: payload.weekLabel || 'Current Week',
      goal_summary: payload.goalSummary || '',
      progress_pct: Number(payload.progressPct) || 0,
      notes: payload.notes || '',
      created_at: now,
      updated_at: now,
    });
    checkErr(error);
    const goals = (payload.goals || []).map((g) => String(g || '').trim()).filter(Boolean);
    if (goals.length > 0) {
      await supabase.from('internship_weekly_goals').insert(
        goals.map((title, i) => ({
          id: uid(),
          user_id: user.id,
          plan_id: planId,
          title,
          position: i,
          created_at: now,
        }))
      );
    }
    return { internship: await getInternshipState() };
  },

  updateWeeklyPlan: async (id, payload) => {
    const patch = { updated_at: nowIso() };
    if (payload.weekLabel !== undefined) patch.week_label = payload.weekLabel;
    if (payload.goalSummary !== undefined) patch.goal_summary = payload.goalSummary;
    if (payload.progressPct !== undefined) patch.progress_pct = Number(payload.progressPct);
    if (payload.notes !== undefined) patch.notes = payload.notes;
    const { error } = await supabase.from('internship_weekly_plans').update(patch).eq('id', id);
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  deleteWeeklyPlan: async (id) => {
    const { error } = await supabase.from('internship_weekly_plans').delete().eq('id', id);
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  addWeeklyGoal: async (planId, title) => {
    const user = await requireUser();
    const { error } = await supabase.from('internship_weekly_goals').insert({
      id: uid(),
      user_id: user.id,
      plan_id: planId,
      title,
      created_at: nowIso(),
    });
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  toggleWeeklyGoal: async (goalId, completed) => {
    const { error } = await supabase.from('internship_weekly_goals').update({ completed: Boolean(completed) }).eq('id', goalId);
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  deleteWeeklyGoal: async (goalId) => {
    const { error } = await supabase.from('internship_weekly_goals').delete().eq('id', goalId);
    checkErr(error);
    return { internship: await getInternshipState() };
  },

  // Timers & Time Logs
  stopTimer: async () => {
    const user = await requireUser();
    const active = await getActiveTimer();
    if (!active) {
      return {
        activeTimer: null,
        logged: null,
        xpGained: 0,
        newlyUnlocked: [],
        tasks: await getAllTasks(),
        internship: await getInternshipState(),
        timeLogs: await getTimeLogs(),
        stats: await getStatsState(user.id),
      };
    }

    const endedDate = new Date();
    const endedAt = endedDate.toISOString();
    const segMs = active.isPaused ? 0 : Math.max(0, endedDate.getTime() - new Date(active.startedAt).getTime());
    const totalMs = (Number(active.accumulatedMs) || 0) + segMs;
    const elapsedSeconds = Math.max(1, Math.round(totalMs / 1000));
    const dateStr = todayKey(endedDate);
    const logId = uid();

    const { error: lErr } = await supabase.from('time_logs').insert({
      id: logId,
      user_id: user.id,
      scope: active.scope,
      target_id: active.targetId,
      target_title: active.targetTitle,
      root_title: active.rootTitle || '',
      category: active.category || 'General',
      date: dateStr,
      started_at: active.sessionStartedAt || active.startedAt,
      ended_at: endedAt,
      duration_seconds: elapsedSeconds,
    });
    checkErr(lErr);

    if (active.scope === 'task') {
      const { data: t } = await supabase.from('tasks').select('time_spent_seconds').eq('id', active.targetId).maybeSingle();
      if (t) {
        await supabase.from('tasks').update({ time_spent_seconds: (t.time_spent_seconds || 0) + elapsedSeconds }).eq('id', active.targetId);
      }
    } else {
      const { data: it } = await supabase.from('internship_tasks').select('time_spent_seconds').eq('id', active.targetId).maybeSingle();
      if (it) {
        await supabase.from('internship_tasks').update({ time_spent_seconds: (it.time_spent_seconds || 0) + elapsedSeconds }).eq('id', active.targetId);
      }
    }

    await addDailyActivity(user.id, dateStr, { studySeconds: elapsedSeconds });
    await supabase.from('active_timer').delete().eq('user_id', user.id);

    return {
      activeTimer: null,
      logged: {
        id: logId,
        scope: active.scope,
        targetId: active.targetId,
        targetTitle: active.targetTitle,
        rootTitle: active.rootTitle,
        category: active.category,
        date: dateStr,
        durationSeconds: elapsedSeconds,
      },
      xpGained: 0,
      newlyUnlocked: [],
      tasks: await getAllTasks(),
      internship: await getInternshipState(),
      timeLogs: await getTimeLogs(),
      stats: await getStatsState(user.id),
    };
  },

  startTimer: async (scope, targetId) => {
    const user = await requireUser();
    let targetTitle = '';
    let rootTitle = '';
    let category = 'General';

    if (scope === 'task') {
      const { data: t } = await supabase.from('tasks').select('id, title, tag').eq('id', targetId).maybeSingle();
      if (!t) throw new Error('Task not found.');
      targetTitle = t.title;
      rootTitle = t.title;
      category = t.tag || 'Task';
    } else {
      const { data: all } = await supabase.from('internship_tasks').select('id, parent_id, title, category');
      const map = new Map((all || []).map((r) => [r.id, r]));
      const cur = map.get(targetId);
      if (!cur) throw new Error('Internship task not found.');
      targetTitle = cur.title;
      category = cur.category || 'Internship';
      let root = cur;
      let guard = 0;
      while (root.parent_id && guard < 30 && map.has(root.parent_id)) {
        guard++;
        root = map.get(root.parent_id);
      }
      rootTitle = root.title;
    }

    let stoppedPrevious = null;
    const existing = await getActiveTimer();
    if (existing) {
      if (existing.scope === scope && existing.targetId === targetId) {
        if (existing.isPaused) {
          const resumed = await supabaseApi.resumeTimer();
          return {
            ...resumed,
            stoppedPrevious: null,
            xpGained: 0,
            newlyUnlocked: [],
            tasks: await getAllTasks(),
            internship: await getInternshipState(),
            timeLogs: await getTimeLogs(),
            stats: await getStatsState(user.id),
          };
        }
        return {
          activeTimer: existing,
          stoppedPrevious: null,
          xpGained: 0,
          newlyUnlocked: [],
          tasks: await getAllTasks(),
          internship: await getInternshipState(),
          timeLogs: await getTimeLogs(),
          stats: await getStatsState(user.id),
        };
      }
      const prevRes = await supabaseApi.stopTimer();
      stoppedPrevious = prevRes.logged || null;
    }

    const startedAt = nowIso();
    const { data, error } = await supabase
      .from('active_timer')
      .upsert({
        user_id: user.id,
        scope,
        target_id: targetId,
        target_title: targetTitle,
        root_title: rootTitle,
        category,
        started_at: startedAt,
        session_started_at: startedAt,
        is_paused: false,
        paused_at: null,
        accumulated_ms: 0,
      })
      .select('*')
      .single();
    checkErr(error);

    return {
      activeTimer: formatActiveTimer(data),
      stoppedPrevious,
      xpGained: 0,
      newlyUnlocked: [],
      tasks: await getAllTasks(),
      internship: await getInternshipState(),
      timeLogs: await getTimeLogs(),
      stats: await getStatsState(user.id),
    };
  },

  pauseTimer: async () => {
    const user = await requireUser();
    const active = await getActiveTimer();
    if (!active) return { activeTimer: null };
    if (active.isPaused) return { activeTimer: active };

    const pausedDate = new Date();
    const segMs = Math.max(0, pausedDate.getTime() - new Date(active.startedAt).getTime());
    const nextAcc = (Number(active.accumulatedMs) || 0) + segMs;
    const { data, error } = await supabase
      .from('active_timer')
      .update({ is_paused: true, paused_at: pausedDate.toISOString(), accumulated_ms: nextAcc })
      .eq('user_id', user.id)
      .select('*')
      .single();
    checkErr(error);
    return { activeTimer: formatActiveTimer(data) };
  },

  resumeTimer: async () => {
    const user = await requireUser();
    const active = await getActiveTimer();
    if (!active) return { activeTimer: null };
    if (!active.isPaused) return { activeTimer: active };

    const { data, error } = await supabase
      .from('active_timer')
      .update({ is_paused: false, paused_at: null, started_at: nowIso() })
      .eq('user_id', user.id)
      .select('*')
      .single();
    checkErr(error);
    return { activeTimer: formatActiveTimer(data) };
  },

  deleteTimeLog: async (id) => {
    const { data: existing } = await supabase.from('time_logs').select('*').eq('id', id).maybeSingle();
    if (!existing) throw new Error('Time log not found.');
    const { error } = await supabase.from('time_logs').delete().eq('id', id);
    checkErr(error);

    if (existing.scope === 'task') {
      const { data: t } = await supabase.from('tasks').select('time_spent_seconds').eq('id', existing.target_id).maybeSingle();
      if (t) {
        await supabase
          .from('tasks')
          .update({ time_spent_seconds: Math.max(0, (t.time_spent_seconds || 0) - existing.duration_seconds) })
          .eq('id', existing.target_id);
      }
    } else {
      const { data: it } = await supabase.from('internship_tasks').select('time_spent_seconds').eq('id', existing.target_id).maybeSingle();
      if (it) {
        await supabase
          .from('internship_tasks')
          .update({ time_spent_seconds: Math.max(0, (it.time_spent_seconds || 0) - existing.duration_seconds) })
          .eq('id', existing.target_id);
      }
    }

    return {
      tasks: await getAllTasks(),
      internship: await getInternshipState(),
      timeLogs: await getTimeLogs(),
    };
  },

  // Daily Planner
  getPlanner: async () => ({ planner: await getPlannerState() }),

  savePlannerNotes: async (date, notes) => {
    const user = await requireUser();
    const { error } = await supabase.from('planner_pages').upsert({
      user_id: user.id,
      date,
      notes: String(notes ?? ''),
      updated_at: nowIso(),
    });
    checkErr(error);
    return { planner: await getPlannerState() };
  },

  archivePlannerPage: async (date, archived = true) => {
    const user = await requireUser();
    const now = nowIso();
    await supabase.from('planner_pages').upsert(
      { user_id: user.id, date, archived: Boolean(archived), archived_at: archived ? now : null, updated_at: now },
      { onConflict: 'user_id,date' }
    );
    await supabase
      .from('planner_items')
      .update({ archived: Boolean(archived), archived_at: archived ? now : null, updated_at: now })
      .eq('date', date);
    return { planner: await getPlannerState() };
  },

  deletePlannerPage: async (date) => {
    await supabase.from('planner_items').delete().eq('date', date);
    await supabase.from('planner_pages').delete().eq('date', date);
    return { planner: await getPlannerState() };
  },

  createPlannerItem: async (date, title) => {
    const user = await requireUser();
    const now = nowIso();
    const id = uid();
    await supabase.from('planner_pages').upsert({ user_id: user.id, date, updated_at: now }, { onConflict: 'user_id,date', ignoreDuplicates: true });
    const { error } = await supabase.from('planner_items').insert({
      id,
      user_id: user.id,
      date,
      title: String(title || '').trim(),
      created_at: now,
      updated_at: now,
    });
    checkErr(error);
    return { id, planner: await getPlannerState() };
  },

  updatePlannerItem: async (id, payload) => {
    const now = nowIso();
    const { data: existing } = await supabase.from('planner_items').select('date').eq('id', id).single();
    const patch = { updated_at: now };
    if (payload.title !== undefined) patch.title = payload.title;
    if (payload.completed !== undefined) patch.completed = Boolean(payload.completed);
    if (payload.archived !== undefined) {
      patch.archived = Boolean(payload.archived);
      patch.archived_at = payload.archived ? now : null;
    }
    const { error } = await supabase.from('planner_items').update(patch).eq('id', id);
    checkErr(error);
    if (payload.archived === false && existing?.date) {
      await supabase
        .from('planner_pages')
        .update({ archived: false, archived_at: null, updated_at: now })
        .eq('date', existing.date);
    }
    return { planner: await getPlannerState() };
  },

  deletePlannerItem: async (id) => {
    const { error } = await supabase.from('planner_items').delete().eq('id', id);
    checkErr(error);
    return { planner: await getPlannerState() };
  },

  claimQuest: async () => ({ ok: true }),

  updateProfile: async (payload) => {
    const user = await requireUser();
    await ensureProfile(user.id);
    const patch = { updated_at: nowIso() };
    if (payload.dailyGoalMinutes !== undefined) patch.daily_goal_minutes = Number(payload.dailyGoalMinutes);
    if (payload.completionThreshold !== undefined) patch.completion_threshold = Number(payload.completionThreshold);
    if (payload.soundEnabled !== undefined) patch.sound_enabled = Boolean(payload.soundEnabled);
    if (payload.autoAdvance !== undefined) patch.auto_advance = Boolean(payload.autoAdvance);
    if (payload.playbackRate !== undefined) patch.playback_rate = Number(payload.playbackRate);
    if (payload.theme !== undefined) patch.theme = payload.theme;
    if (payload.selectedSemester !== undefined) patch.selected_semester = Number(payload.selectedSemester);
    const { error } = await supabase.from('user_profile').update(patch).eq('user_id', user.id);
    checkErr(error);
    return { stats: await getStatsState(user.id) };
  },

  exportBackup: async () => {
    const [
      profile,
      courses,
      lectures,
      tasks,
      academic_courses,
      academic_exams,
      academic_materials,
      calendar_items,
      internship_tasks,
      internship_sources,
      internship_task_notes,
      internship_weekly_plans,
      internship_weekly_goals,
      planner_pages,
      planner_items,
      time_logs,
      daily_activity,
    ] = await Promise.all([
      supabase.from('user_profile').select('*').maybeSingle(),
      supabase.from('courses').select('*'),
      supabase.from('lectures').select('*'),
      supabase.from('tasks').select('*'),
      supabase.from('academic_courses').select('*'),
      supabase.from('academic_exams').select('*'),
      supabase.from('academic_materials').select('*'),
      supabase.from('calendar_items').select('*'),
      supabase.from('internship_tasks').select('*'),
      supabase.from('internship_sources').select('*'),
      supabase.from('internship_task_notes').select('*'),
      supabase.from('internship_weekly_plans').select('*'),
      supabase.from('internship_weekly_goals').select('*'),
      supabase.from('planner_pages').select('*'),
      supabase.from('planner_items').select('*'),
      supabase.from('time_logs').select('*'),
      supabase.from('daily_activity').select('*'),
    ]);
    return {
      version: 2,
      exportedAt: nowIso(),
      profile: profile.data || null,
      courses: courses.data || [],
      lectures: lectures.data || [],
      tasks: tasks.data || [],
      academic_courses: academic_courses.data || [],
      academic_exams: academic_exams.data || [],
      academic_materials: academic_materials.data || [],
      calendar_items: calendar_items.data || [],
      internship_tasks: internship_tasks.data || [],
      internship_sources: internship_sources.data || [],
      internship_task_notes: internship_task_notes.data || [],
      internship_weekly_plans: internship_weekly_plans.data || [],
      internship_weekly_goals: internship_weekly_goals.data || [],
      planner_pages: planner_pages.data || [],
      planner_items: planner_items.data || [],
      time_logs: time_logs.data || [],
      daily_activity: daily_activity.data || [],
    };
  },

  importBackup: async (backup) => {
    const user = await requireUser();
    const now = nowIso();
    if (!backup || !Array.isArray(backup.courses) || !Array.isArray(backup.lectures)) {
      throw new Error('Invalid StudyOS backup JSON.');
    }

    // Remap IDs to fresh UUIDs so multiple users can safely import backups with zero collisions
    const courseMap = new Map();
    const taskMap = new Map();
    const acMap = new Map();
    const itMap = new Map();
    const wpMap = new Map();

    // Profile
    if (backup.profile) {
      await supabase.from('user_profile').upsert({
        user_id: user.id,
        daily_goal_minutes: backup.profile.daily_goal_minutes ?? 30,
        completion_threshold: backup.profile.completion_threshold ?? 95,
        sound_enabled: Boolean(backup.profile.sound_enabled ?? true),
        auto_advance: Boolean(backup.profile.auto_advance ?? true),
        playback_rate: backup.profile.playback_rate ?? 1.0,
        theme: backup.profile.theme || 'dark',
        selected_semester: backup.profile.selected_semester ?? 3,
      });
    }

    // Courses
    if (backup.courses.length > 0) {
      const cRows = backup.courses.map((c) => {
        const nid = uid();
        courseMap.set(c.id, nid);
        return {
          id: nid,
          user_id: user.id,
          type: c.type,
          youtube_id: c.youtube_id,
          source_url: c.source_url,
          title: c.title,
          channel: c.channel || '',
          description: c.description || '',
          thumbnail_url: c.thumbnail_url || '',
          category: c.category || 'General',
          pinned: Boolean(c.pinned),
          target_date: c.target_date || null,
          created_at: c.created_at || now,
          updated_at: c.updated_at || now,
          last_watched_at: c.last_watched_at || null,
        };
      });
      const { error } = await supabase.from('courses').insert(cRows);
      checkErr(error);
    }

    // Lectures (chunked for large playlists)
    const lRows = backup.lectures
      .filter((l) => courseMap.has(l.course_id))
      .map((l) => ({
        id: uid(),
        user_id: user.id,
        course_id: courseMap.get(l.course_id),
        video_id: l.video_id,
        title: l.title,
        channel: l.channel || '',
        thumbnail_url: l.thumbnail_url || '',
        position: l.position || 0,
        duration_seconds: l.duration_seconds || 0,
        watched_seconds: l.watched_seconds || 0,
        high_water_seconds: l.high_water_seconds || 0,
        completed: Boolean(l.completed),
        last_watched_at: l.last_watched_at || null,
        completed_at: l.completed_at || null,
      }));
    for (let i = 0; i < lRows.length; i += 100) {
      const { error } = await supabase.from('lectures').insert(lRows.slice(i, i + 100));
      checkErr(error);
    }

    // Tasks
    if (Array.isArray(backup.tasks) && backup.tasks.length > 0) {
      const tRows = backup.tasks.map((t) => {
        const nid = uid();
        taskMap.set(t.id, nid);
        return {
          id: nid,
          user_id: user.id,
          title: t.title,
          description: t.description || '',
          status: t.status || 'planned',
          priority: t.priority || 'medium',
          tag: t.tag || 'General',
          due_date: t.due_date || null,
          due_time: t.due_time || '23:59',
          position: t.position || 0,
          time_spent_seconds: t.time_spent_seconds || 0,
          archived: Boolean(t.archived),
          archived_at: t.archived_at || null,
          created_at: t.created_at || now,
          updated_at: t.updated_at || now,
          completed_at: t.completed_at || null,
        };
      });
      const { error } = await supabase.from('tasks').insert(tRows);
      checkErr(error);
    }

    // Academic courses, exams, materials
    if (Array.isArray(backup.academic_courses) && backup.academic_courses.length > 0) {
      const acRows = backup.academic_courses.map((ac) => {
        const nid = uid();
        acMap.set(ac.id, nid);
        return {
          id: nid,
          user_id: user.id,
          semester: ac.semester || 3,
          code: ac.code || '',
          name: ac.name,
          credits: ac.credits ?? 4,
          instructor: ac.instructor || '',
          notes: ac.notes || '',
          created_at: ac.created_at || now,
          updated_at: ac.updated_at || now,
        };
      });
      const { error } = await supabase.from('academic_courses').insert(acRows);
      checkErr(error);
    }
    if (Array.isArray(backup.academic_exams) && backup.academic_exams.length > 0) {
      const aeRows = backup.academic_exams
        .filter((e) => acMap.has(e.course_id))
        .map((e) => ({
          id: uid(),
          user_id: user.id,
          course_id: acMap.get(e.course_id),
          kind: e.kind || 'quiz',
          title: e.title,
          exam_date: e.exam_date || null,
          exam_time: e.exam_time || '09:00',
          max_marks: e.max_marks ?? 100,
          obtained_marks: e.obtained_marks ?? null,
          syllabus: e.syllabus || '',
          completed: Boolean(e.completed),
          created_at: e.created_at || now,
          updated_at: e.updated_at || now,
        }));
      if (aeRows.length > 0) {
        const { error } = await supabase.from('academic_exams').insert(aeRows);
        checkErr(error);
      }
    }
    if (Array.isArray(backup.academic_materials) && backup.academic_materials.length > 0) {
      const amRows = backup.academic_materials
        .filter((m) => acMap.has(m.course_id))
        .map((m) => ({
          id: uid(),
          user_id: user.id,
          course_id: acMap.get(m.course_id),
          name: m.name,
          completed: Boolean(m.completed),
          position: m.position || 0,
          created_at: m.created_at || now,
        }));
      if (amRows.length > 0) {
        const { error } = await supabase.from('academic_materials').insert(amRows);
        checkErr(error);
      }
    }

    // Calendar items
    if (Array.isArray(backup.calendar_items) && backup.calendar_items.length > 0) {
      const ciRows = backup.calendar_items.map((ci) => ({
        id: uid(),
        user_id: user.id,
        title: ci.title,
        description: ci.description || '',
        category: ci.category || 'General',
        date: ci.date,
        time: ci.time || '09:00',
        is_deadline: Boolean(ci.is_deadline),
        sorted_out: Boolean(ci.sorted_out),
        sorted_out_at: ci.sorted_out_at || null,
        linked_type: ci.linked_type || null,
        linked_id: null,
        created_at: ci.created_at || now,
        updated_at: ci.updated_at || now,
      }));
      const { error } = await supabase.from('calendar_items').insert(ciRows);
      checkErr(error);
    }

    // Internship tasks (topological parent-first order)
    if (Array.isArray(backup.internship_tasks) && backup.internship_tasks.length > 0) {
      for (const it of backup.internship_tasks) {
        itMap.set(it.id, uid());
      }
      const pending = [...backup.internship_tasks];
      const inserted = new Set();
      let guard = 0;
      while (pending.length > 0 && guard < 30) {
        guard++;
        const batch = [];
        for (let i = pending.length - 1; i >= 0; i--) {
          const item = pending[i];
          if (!item.parent_id || inserted.has(item.parent_id) || !itMap.has(item.parent_id)) {
            batch.push({
              id: itMap.get(item.id),
              user_id: user.id,
              parent_id: item.parent_id && itMap.has(item.parent_id) ? itMap.get(item.parent_id) : null,
              title: item.title,
              description: item.description || '',
              category: item.category || 'Prep',
              status: item.status || 'active',
              priority: item.priority || 'medium',
              completed: Boolean(item.completed),
              position: item.position || 0,
              time_spent_seconds: item.time_spent_seconds || 0,
              archived: Boolean(item.archived),
              archived_at: item.archived_at || null,
              created_at: item.created_at || now,
              updated_at: item.updated_at || now,
            });
            inserted.add(item.id);
            pending.splice(i, 1);
          }
        }
        if (batch.length > 0) {
          const { error } = await supabase.from('internship_tasks').insert(batch);
          checkErr(error);
        }
      }
    }

    if (Array.isArray(backup.internship_sources) && backup.internship_sources.length > 0) {
      const sRows = backup.internship_sources
        .filter((s) => itMap.has(s.task_id))
        .map((s) => ({
          id: uid(),
          user_id: user.id,
          task_id: itMap.get(s.task_id),
          title: s.title || '',
          url: s.url,
          kind: s.kind || 'Link',
          created_at: s.created_at || now,
          updated_at: s.updated_at || now,
        }));
      if (sRows.length > 0) {
        const { error } = await supabase.from('internship_sources').insert(sRows);
        checkErr(error);
      }
    }

    if (Array.isArray(backup.internship_task_notes) && backup.internship_task_notes.length > 0) {
      const nRows = backup.internship_task_notes
        .filter((n) => itMap.has(n.task_id))
        .map((n) => ({
          id: uid(),
          user_id: user.id,
          task_id: itMap.get(n.task_id),
          title: n.title || '',
          content: n.content || '',
          created_at: n.created_at || now,
          updated_at: n.updated_at || now,
        }));
      if (nRows.length > 0) {
        const { error } = await supabase.from('internship_task_notes').insert(nRows);
        checkErr(error);
      }
    }

    if (Array.isArray(backup.internship_weekly_plans) && backup.internship_weekly_plans.length > 0) {
      const wpRows = backup.internship_weekly_plans.map((wp) => {
        const nid = uid();
        wpMap.set(wp.id, nid);
        return {
          id: nid,
          user_id: user.id,
          week_start: wp.week_start,
          week_label: wp.week_label,
          goal_summary: wp.goal_summary || '',
          progress_pct: wp.progress_pct || 0,
          notes: wp.notes || '',
          created_at: wp.created_at || now,
          updated_at: wp.updated_at || now,
        };
      });
      const { error } = await supabase.from('internship_weekly_plans').insert(wpRows);
      checkErr(error);
    }

    if (Array.isArray(backup.internship_weekly_goals) && backup.internship_weekly_goals.length > 0) {
      const wgRows = backup.internship_weekly_goals
        .filter((g) => wpMap.has(g.plan_id))
        .map((g) => ({
          id: uid(),
          user_id: user.id,
          plan_id: wpMap.get(g.plan_id),
          title: g.title,
          completed: Boolean(g.completed),
          position: g.position || 0,
          created_at: g.created_at || now,
        }));
      if (wgRows.length > 0) {
        const { error } = await supabase.from('internship_weekly_goals').insert(wgRows);
        checkErr(error);
      }
    }

    // Planner pages & items
    if (Array.isArray(backup.planner_pages) && backup.planner_pages.length > 0) {
      await supabase.from('planner_pages').upsert(
        backup.planner_pages.map((p) => ({
          user_id: user.id,
          date: p.date,
          notes: p.notes || '',
          archived: Boolean(p.archived),
          archived_at: p.archived_at || null,
          updated_at: p.updated_at || now,
        }))
      );
    }
    if (Array.isArray(backup.planner_items) && backup.planner_items.length > 0) {
      await supabase.from('planner_items').insert(
        backup.planner_items.map((pi) => ({
          id: uid(),
          user_id: user.id,
          date: pi.date,
          title: pi.title,
          completed: Boolean(pi.completed),
          position: pi.position || 0,
          archived: Boolean(pi.archived),
          archived_at: pi.archived_at || null,
          created_at: pi.created_at || now,
          updated_at: pi.updated_at || now,
        }))
      );
    }

    // Time logs
    if (Array.isArray(backup.time_logs) && backup.time_logs.length > 0) {
      await supabase.from('time_logs').insert(
        backup.time_logs.map((tl) => ({
          id: uid(),
          user_id: user.id,
          scope: tl.scope,
          target_id:
            tl.scope === 'task'
              ? taskMap.get(tl.target_id) || tl.target_id
              : itMap.get(tl.target_id) || tl.target_id,
          target_title: tl.target_title,
          root_title: tl.root_title || '',
          category: tl.category || 'General',
          date: tl.date,
          started_at: tl.started_at,
          ended_at: tl.ended_at,
          duration_seconds: tl.duration_seconds || 0,
        }))
      );
    }

    // Daily activity
    if (Array.isArray(backup.daily_activity) && backup.daily_activity.length > 0) {
      await supabase.from('daily_activity').upsert(
        backup.daily_activity.map((da) => ({
          user_id: user.id,
          date: da.date,
          study_seconds: da.study_seconds || 0,
          lectures_completed: da.lectures_completed || 0,
          focus_sprints: da.focus_sprints || 0,
        }))
      );
    }

    return supabaseApi.getState();
  },
};
