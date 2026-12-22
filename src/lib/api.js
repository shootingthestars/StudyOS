import { isSupabaseConfigured } from './supabase.js';
import { supabaseApi } from './supabaseApi.js';

async function request(url, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = isFormData
    ? { ...(options.headers || {}) }
    : { 'Content-Type': 'application/json', ...(options.headers || {}) };

  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

const localApi = {
  getState: () => request('/api/state'),
  importYouTube: (payload) =>
    request('/api/courses/import', { method: 'POST', body: JSON.stringify(payload) }),
  createManualCourse: (payload) =>
    request('/api/courses/manual', { method: 'POST', body: JSON.stringify(payload) }),
  updateCourse: (id, payload) =>
    request(`/api/courses/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  syncPlaylist: (id) =>
    request(`/api/courses/${id}/sync`, { method: 'POST' }),
  addLectureToCourse: (id, url) =>
    request(`/api/courses/${id}/lectures`, { method: 'POST', body: JSON.stringify({ url }) }),
  deleteCourse: (id) =>
    request(`/api/courses/${id}`, { method: 'DELETE' }),
  updateLectureProgress: (id, payload) =>
    request(`/api/lectures/${id}/progress`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteLecture: (id) =>
    request(`/api/lectures/${id}`, { method: 'DELETE' }),

  // Playlist Notes & File Uploads
  getPlaylistNotes: (courseId) =>
    request(`/api/courses/${courseId}/playlist-notes`),
  createPlaylistNote: (courseId, payload) =>
    request(`/api/courses/${courseId}/playlist-notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  uploadPlaylistFiles: (courseId, formData) =>
    request(`/api/courses/${courseId}/playlist-notes/upload`, {
      method: 'POST',
      body: formData,
    }),
  updatePlaylistNote: (noteId, payload) =>
    request(`/api/playlist-notes/${noteId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deletePlaylistNote: (noteId) =>
    request(`/api/playlist-notes/${noteId}`, { method: 'DELETE' }),

  // Kanban Tasks
  createTask: (payload) =>
    request('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (id, payload) =>
    request(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteTask: (id) =>
    request(`/api/tasks/${id}`, { method: 'DELETE' }),
  clearDoneTasks: () =>
    request('/api/tasks', { method: 'DELETE' }),

  // College Academics
  createAcademicCourse: (payload) =>
    request('/api/academics/courses', { method: 'POST', body: JSON.stringify(payload) }),
  updateAcademicCourse: (id, payload) =>
    request(`/api/academics/courses/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteAcademicCourse: (id) =>
    request(`/api/academics/courses/${id}`, { method: 'DELETE' }),
  addAcademicExam: (courseId, payload) =>
    request(`/api/academics/courses/${courseId}/exams`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAcademicExam: (examId, payload) =>
    request(`/api/academics/exams/${examId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteAcademicExam: (examId) =>
    request(`/api/academics/exams/${examId}`, { method: 'DELETE' }),
  addAcademicMaterials: (courseId, names) =>
    request(`/api/academics/courses/${courseId}/materials`, {
      method: 'POST',
      body: JSON.stringify({ names }),
    }),
  toggleAcademicMaterial: (materialId, completed) =>
    request(`/api/academics/materials/${materialId}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),
  deleteAcademicMaterial: (materialId) =>
    request(`/api/academics/materials/${materialId}`, { method: 'DELETE' }),

  // Calendar & Deadline Reminders
  createCalendarItem: (payload) =>
    request('/api/calendar', { method: 'POST', body: JSON.stringify(payload) }),
  updateCalendarItem: (id, payload) =>
    request(`/api/calendar/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteCalendarItem: (id) =>
    request(`/api/calendar/${id}`, { method: 'DELETE' }),

  // Internship Tracker
  createInternshipTask: (payload) =>
    request('/api/internship/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updateInternshipTask: (id, payload) =>
    request(`/api/internship/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteInternshipTask: (id) =>
    request(`/api/internship/tasks/${id}`, { method: 'DELETE' }),
  createInternshipSource: (taskId, payload) =>
    request(`/api/internship/tasks/${taskId}/sources`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateInternshipSource: (sourceId, payload) =>
    request(`/api/internship/sources/${sourceId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteInternshipSource: (sourceId) =>
    request(`/api/internship/sources/${sourceId}`, { method: 'DELETE' }),
  createInternshipNote: (taskId, payload) =>
    request(`/api/internship/tasks/${taskId}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateInternshipNote: (noteId, payload) =>
    request(`/api/internship/notes/${noteId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteInternshipNote: (noteId) =>
    request(`/api/internship/notes/${noteId}`, { method: 'DELETE' }),
  createWeeklyPlan: (payload) =>
    request('/api/internship/weekly-plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateWeeklyPlan: (id, payload) =>
    request(`/api/internship/weekly-plans/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteWeeklyPlan: (id) =>
    request(`/api/internship/weekly-plans/${id}`, { method: 'DELETE' }),
  addWeeklyGoal: (planId, title) =>
    request(`/api/internship/weekly-plans/${planId}/goals`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  toggleWeeklyGoal: (goalId, completed) =>
    request(`/api/internship/weekly-goals/${goalId}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),
  deleteWeeklyGoal: (goalId) =>
    request(`/api/internship/weekly-goals/${goalId}`, { method: 'DELETE' }),

  // Per-Task Timers & Time Logs
  startTimer: (scope, targetId) =>
    request('/api/timers/start', {
      method: 'POST',
      body: JSON.stringify({ scope, targetId }),
    }),
  pauseTimer: () =>
    request('/api/timers/pause', { method: 'POST' }),
  resumeTimer: () =>
    request('/api/timers/resume', { method: 'POST' }),
  stopTimer: () =>
    request('/api/timers/stop', { method: 'POST' }),
  deleteTimeLog: (id) =>
    request(`/api/time-logs/${id}`, { method: 'DELETE' }),

  // Archive helpers
  archiveTask: (id, archived = true) =>
    request(`/api/tasks/${id}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ archived }),
    }),
  archiveInternshipTask: (id, archived = true) =>
    request(`/api/internship/tasks/${id}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ archived }),
    }),

  // Date-wise Daily Planner
  getPlanner: () => request('/api/planner'),
  savePlannerNotes: (date, notes) =>
    request(`/api/planner/pages/${date}`, {
      method: 'PUT',
      body: JSON.stringify({ notes }),
    }),
  archivePlannerPage: (date, archived = true) =>
    request(`/api/planner/pages/${date}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ archived }),
    }),
  deletePlannerPage: (date) =>
    request(`/api/planner/pages/${date}`, { method: 'DELETE' }),
  createPlannerItem: (date, title) =>
    request('/api/planner/items', {
      method: 'POST',
      body: JSON.stringify({ date, title }),
    }),
  updatePlannerItem: (id, payload) =>
    request(`/api/planner/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deletePlannerItem: (id) =>
    request(`/api/planner/items/${id}`, { method: 'DELETE' }),

  claimQuest: (id) =>
    request(`/api/quests/${id}/claim`, { method: 'POST' }),
  updateProfile: (payload) =>
    request('/api/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  importBackup: (payload) =>
    request('/api/backup/import', { method: 'POST', body: JSON.stringify(payload) }),
  exportBackup: () => request('/api/backup/export'),
};

export const api = isSupabaseConfigured ? supabaseApi : localApi;
