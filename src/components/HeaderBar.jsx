import React from 'react';
import {
  Flame,
  Trophy,
  Volume2,
  VolumeX,
  Settings,
  LayoutGrid,
  Sun,
  Moon,
  Play,
  CalendarDays,
  Kanban,
  GraduationCap,
  Briefcase,
  Bell,
  Square,
  Pause,
  PictureInPicture2,
  BarChart3,
  BookOpen,
  Archive,
} from 'lucide-react';
import { formatHeaderDate } from '../lib/reminders.js';
import { formatClock } from '../lib/format.js';

export function HeaderBar({
  stats,
  activeView,
  theme,
  activeAlertCount = 0,
  activeTimer = null,
  timerElapsedSeconds = 0,
  isFloatingOpen = false,
  floatingSupported = false,
  now = new Date(),
  onNavigate,
  onPauseTimer,
  onResumeTimer,
  onStopTimer,
  onToggleFloatingTimer,
  onToggleTheme,
  onToggleSound,
  onOpenSettings,
}) {
  const profile = stats?.profile || {
    level: 1,
    rank: 'Initiate Listener',
    totalXp: 0,
    progressPct: 0,
    soundEnabled: true,
  };
  const streak = stats?.streak || { currentStreak: 0 };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'planner', label: 'Planner', icon: BookOpen },
    { id: 'lectures', label: 'Lectures', icon: Play },
    { id: 'tasks', label: 'Tasks', icon: Kanban },
    { id: 'academics', label: 'Academics', icon: GraduationCap },
    { id: 'internship', label: 'Internship', icon: Briefcase },
    { id: 'archive', label: 'Archive', icon: Archive },
    { id: 'trophies', label: 'Analytics', icon: BarChart3 },
  ];

  const isLecturesActive = activeView === 'lectures' || activeView === 'playlist';
  const isInternshipActive = activeView === 'internship' || activeView === 'internship_task';

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur-xl dark:border-zinc-800 dark:bg-[#09090B]/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand + Tool Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="group flex items-center gap-2 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 text-white transition group-hover:bg-red-500">
              <Play className="h-4 w-4 fill-current translate-x-[0.5px]" />
            </div>
            <span className="text-sm font-extrabold tracking-tight text-zinc-950 dark:text-white sm:text-base">
              Study<span className="text-red-600 dark:text-red-500">OS</span>
            </span>
          </button>

          <nav className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.id === 'lectures'
                  ? isLecturesActive
                  : item.id === 'internship'
                    ? isInternshipActive
                    : activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      isActive ? 'text-red-500' : ''
                    }`}
                  />
                  <span className="hidden md:inline">{item.label}</span>
                  <span className="md:hidden">
                    {item.id === 'dashboard'
                      ? 'Home'
                      : item.id === 'academics'
                        ? 'Acad'
                        : item.id === 'internship'
                          ? 'Intern'
                          : item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Active Timer + Clickable Date / Calendar + Minimalist HUD */}
        <div className="flex items-center gap-2">
          {activeTimer && (
            <div
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold shadow-sm ${
                activeTimer.isPaused
                  ? 'border-zinc-300 bg-zinc-900 text-white dark:border-zinc-700 dark:bg-zinc-900'
                  : 'border-red-600 bg-red-600 text-white'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  activeTimer.isPaused ? 'bg-zinc-400' : 'animate-pulse bg-white'
                }`}
              />
              <span className="max-w-[110px] truncate">{activeTimer.targetTitle}</span>
              <span className="font-mono-num">
                {formatClock(timerElapsedSeconds)}
              </span>
              {activeTimer.isPaused && (
                <span className="rounded bg-white/15 px-1 py-0.5 text-[9px] uppercase tracking-wider text-zinc-200">
                  Paused
                </span>
              )}

              {activeTimer.isPaused ? (
                <button
                  type="button"
                  onClick={onResumeTimer}
                  title="Resume timer"
                  className="inline-flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-zinc-950 hover:bg-zinc-200"
                >
                  <Play className="h-2.5 w-2.5 fill-current" />
                  Resume
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPauseTimer}
                  title="Pause timer"
                  className="inline-flex items-center gap-1 rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-extrabold text-white hover:bg-white/30"
                >
                  <Pause className="h-2.5 w-2.5 fill-current" />
                  Pause
                </button>
              )}

              <button
                type="button"
                onClick={onStopTimer}
                title="Stop timer & log time"
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                  activeTimer.isPaused
                    ? 'bg-red-600 text-white hover:bg-red-500'
                    : 'bg-white text-red-600 hover:bg-zinc-100'
                }`}
              >
                <Square className="h-2.5 w-2.5 fill-current" />
                Stop
              </button>

              {floatingSupported && (
                <button
                  type="button"
                  onClick={onToggleFloatingTimer}
                  title={
                    isFloatingOpen
                      ? 'Floating always-on-top widget is open (click to close)'
                      : 'Pin floating timer on top of all tabs & windows'
                  }
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold transition ${
                    isFloatingOpen
                      ? 'bg-zinc-950 text-white'
                      : 'bg-black/25 text-white hover:bg-black/40'
                  }`}
                >
                  <PictureInPicture2 className="h-3 w-3" />
                  <span className="hidden xl:inline">{isFloatingOpen ? 'Pinned' : 'Float'}</span>
                </button>
              )}
            </div>
          )}

          {/* Top Clickable Date -> Opens Calendar & Reminders */}
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            title="Open Calendar & Reminders"
            className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              activeView === 'calendar'
                ? 'border-red-600 bg-red-600 text-white'
                : activeAlertCount > 0
                  ? 'border-red-500/40 bg-red-500/10 text-red-600 hover:border-red-500 dark:text-red-400'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-600'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono-num">{formatHeaderDate(now)}</span>
            {activeAlertCount > 0 && (
              <span
                className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                  activeView === 'calendar'
                    ? 'bg-white text-red-600'
                    : 'bg-red-600 text-white'
                }`}
              >
                <Bell className="h-2.5 w-2.5" />
                {activeAlertCount}
              </span>
            )}
          </button>

          {/* Streak */}
          <div
            className={`hidden items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold sm:flex ${
              streak.currentStreak > 0
                ? 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400'
                : 'border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
            }`}
          >
            <Flame
              className={`h-3.5 w-3.5 ${
                streak.currentStreak > 0
                  ? 'fill-red-600 text-red-600 dark:fill-red-500 dark:text-red-500'
                  : ''
              }`}
            />
            <span className="font-mono-num">{streak.currentStreak}d</span>
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle light and dark theme"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={onToggleSound}
            title={profile.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:text-white"
          >
            {profile.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-red-600 dark:text-red-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
            )}
          </button>

          {/* Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings & Backup"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:text-white"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
