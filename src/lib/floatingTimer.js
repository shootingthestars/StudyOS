import { formatClock } from './format.js';

export function calcTimerElapsedSeconds(timer) {
  if (!timer) return 0;
  const baseMs = Number(timer.accumulatedMs) || 0;
  if (timer.isPaused || !timer.startedAt) {
    return Math.max(0, Math.floor(baseMs / 1000));
  }
  const segMs = Math.max(0, Date.now() - new Date(timer.startedAt).getTime());
  return Math.max(0, Math.floor((baseMs + segMs) / 1000));
}

const DEFAULT_TITLE = 'StudyOS — Planner, LectureTracker & Academics';
let capturedDefaultTitle = null;
let createdFaviconEl = null;
let lastFaviconMode = 'none';

function getFaviconSvgUri(mode) {
  if (mode === 'running') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#09090b"/><circle cx="16" cy="16" r="9" fill="#dc2626"/><circle cx="16" cy="16" r="3.5" fill="#ffffff"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }
  if (mode === 'paused') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#18181b"/><rect x="10" y="9" width="4" height="14" rx="1.2" fill="#dc2626"/><rect x="18" y="9" width="4" height="14" rx="1.2" fill="#dc2626"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }
  return null;
}

export function syncBrowserTabIndicator(activeTimer, elapsedSeconds) {
  if (typeof document === 'undefined') return;
  if (capturedDefaultTitle === null) {
    capturedDefaultTitle = document.title || DEFAULT_TITLE;
  }

  if (!activeTimer) {
    if (document.title !== capturedDefaultTitle) {
      document.title = capturedDefaultTitle;
    }
    if (lastFaviconMode !== 'none') {
      if (createdFaviconEl) {
        createdFaviconEl.remove();
        createdFaviconEl = null;
      }
      lastFaviconMode = 'none';
    }
    return;
  }

  const clock = formatClock(elapsedSeconds);
  const symbol = activeTimer.isPaused ? '⏸' : '▶';
  const suffix = activeTimer.isPaused ? ' (Paused)' : '';
  document.title = `${symbol} ${clock}${suffix} · ${activeTimer.targetTitle} | StudyOS`;

  const mode = activeTimer.isPaused ? 'paused' : 'running';
  if (mode !== lastFaviconMode) {
    const uri = getFaviconSvgUri(mode);
    if (!createdFaviconEl) {
      createdFaviconEl =
        document.querySelector('link[data-lq-timer-icon="true"]') ||
        document.createElement('link');
      createdFaviconEl.rel = 'icon';
      createdFaviconEl.setAttribute('data-lq-timer-icon', 'true');
      document.head.appendChild(createdFaviconEl);
    }
    createdFaviconEl.href = uri;
    lastFaviconMode = mode;
  }
}

// ==================================================
// Always-On-Top Floating Timer (Document PiP + Video PiP fallback)
// ==================================================

let pipWin = null;
let pipTickInterval = null;
let videoEl = null;
let canvasEl = null;
let videoTickInterval = null;
let latestTimer = null;
let latestTheme = 'dark';
let latestCallbacks = {};
let docPipFailedOnce = false;
let openStateListeners = new Set();

function notifyOpenState() {
  const open = isFloatingTimerOpen();
  for (const fn of openStateListeners) {
    try {
      fn(open);
    } catch {
      // ignore
    }
  }
}

export function subscribeFloatingTimerOpen(fn) {
  openStateListeners.add(fn);
  return () => openStateListeners.delete(fn);
}

export function isFloatingTimerOpen() {
  const docOpen = Boolean(pipWin && !pipWin.closed);
  const vidOpen = Boolean(
    typeof document !== 'undefined' &&
      videoEl &&
      document.pictureInPictureElement === videoEl
  );
  return docOpen || vidOpen;
}

export function getFloatingTimerMode() {
  if (typeof window === 'undefined') return 'none';
  if ('documentPictureInPicture' in window) return 'document-pip';
  if (typeof document !== 'undefined' && document.pictureInPictureEnabled) {
    return 'video-pip';
  }
  return 'none';
}

const DOC_PIP_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --bg: #ffffff;
    --card: #f4f4f5;
    --border: #e4e4e7;
    --text: #09090b;
    --muted: #71717a;
    --btn-bg: #f4f4f5;
    --btn-text: #18181b;
    --btn-border: #d4d4d8;
    --red: #dc2626;
    --red-hover: #ef4444;
  }
  :root[data-theme="dark"] {
    --bg: #09090b;
    --card: #111114;
    --border: #27272a;
    --text: #fafafa;
    --muted: #a1a1aa;
    --btn-bg: #18181b;
    --btn-text: #fafafa;
    --btn-border: #3f3f46;
  }
  html, body {
    height: 100%;
    width: 100%;
    background: var(--bg);
    color: var(--text);
    font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif;
    overflow: hidden;
    user-select: none;
  }
  .wrap {
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 12px 14px;
    border-top: 3px solid var(--red);
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--red);
  }
  .badge.paused {
    color: var(--muted);
  }
  .dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: var(--red);
    animation: pulse 1.2s ease-in-out infinite;
  }
  .badge.paused .dot {
    background: var(--muted);
    animation: none;
  }
  @keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.35; transform: scale(0.8); }
  }
  .focus-btn {
    border: 1px solid var(--btn-border);
    background: transparent;
    color: var(--muted);
    font-size: 10px;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 6px;
    cursor: pointer;
  }
  .focus-btn:hover {
    color: var(--text);
    border-color: var(--red);
  }
  .mid {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin: 6px 0;
  }
  .title-col {
    min-width: 0;
    flex: 1;
  }
  .title {
    font-size: 13px;
    font-weight: 800;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sub {
    margin-top: 2px;
    font-size: 11px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .clock {
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
    font-size: 26px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: var(--text);
    flex-shrink: 0;
  }
  .actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .btn {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border-radius: 9px;
    padding: 7px 10px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    border: 1px solid var(--btn-border);
    background: var(--btn-bg);
    color: var(--btn-text);
  }
  .btn:hover {
    border-color: var(--red);
  }
  .btn-resume {
    background: var(--text);
    color: var(--bg);
    border-color: var(--text);
  }
  .btn-stop {
    background: var(--red);
    border-color: var(--red);
    color: #ffffff;
  }
  .btn-stop:hover {
    background: var(--red-hover);
    border-color: var(--red-hover);
  }
`;

function buildDocPipDom(win) {
  const doc = win.document;
  doc.title = 'StudyOS Timer';
  doc.documentElement.setAttribute('data-theme', latestTheme === 'light' ? 'light' : 'dark');

  doc.head.innerHTML = '';
  const style = doc.createElement('style');
  style.textContent = DOC_PIP_CSS;
  doc.head.appendChild(style);

  doc.body.innerHTML = `
    <div class="wrap">
      <div class="top">
        <span class="badge" id="lq-pip-badge">
          <span class="dot"></span>
          <span id="lq-pip-status">RUNNING</span>
        </span>
        <button type="button" class="focus-btn" id="lq-pip-focus" title="Return to StudyOS tab">Open App</button>
      </div>
      <div class="mid">
        <div class="title-col">
          <div class="title" id="lq-pip-title">Timer</div>
          <div class="sub" id="lq-pip-sub"></div>
        </div>
        <div class="clock" id="lq-pip-clock">0:00</div>
      </div>
      <div class="actions">
        <button type="button" class="btn" id="lq-pip-toggle">Pause</button>
        <button type="button" class="btn btn-stop" id="lq-pip-stop">Stop</button>
      </div>
    </div>
  `;

  doc.getElementById('lq-pip-focus')?.addEventListener('click', () => {
    try {
      window.focus();
    } catch {
      // ignore
    }
  });

  doc.getElementById('lq-pip-toggle')?.addEventListener('click', () => {
    if (latestTimer?.isPaused) {
      latestCallbacks.onResume?.();
    } else {
      latestCallbacks.onPause?.();
    }
  });

  doc.getElementById('lq-pip-stop')?.addEventListener('click', () => {
    latestCallbacks.onStop?.();
  });
}

function renderDocPip() {
  if (!pipWin || pipWin.closed) return;
  const doc = pipWin.document;
  doc.documentElement.setAttribute('data-theme', latestTheme === 'light' ? 'light' : 'dark');

  const badge = doc.getElementById('lq-pip-badge');
  const statusEl = doc.getElementById('lq-pip-status');
  const titleEl = doc.getElementById('lq-pip-title');
  const subEl = doc.getElementById('lq-pip-sub');
  const clockEl = doc.getElementById('lq-pip-clock');
  const toggleBtn = doc.getElementById('lq-pip-toggle');
  const stopBtn = doc.getElementById('lq-pip-stop');

  if (!latestTimer) {
    if (statusEl) statusEl.textContent = 'IDLE';
    if (clockEl) clockEl.textContent = '0:00';
    return;
  }

  const elapsed = calcTimerElapsedSeconds(latestTimer);
  const paused = Boolean(latestTimer.isPaused);
  if (badge) badge.className = paused ? 'badge paused' : 'badge';
  if (statusEl) statusEl.textContent = paused ? 'PAUSED' : 'RUNNING';

  const displayTitle =
    latestTimer.rootTitle && latestTimer.rootTitle !== latestTimer.targetTitle
      ? `${latestTimer.rootTitle} › ${latestTimer.targetTitle}`
      : latestTimer.targetTitle || 'Task Timer';
  if (titleEl) {
    titleEl.textContent = displayTitle;
    titleEl.title = displayTitle;
  }
  if (subEl) {
    subEl.textContent = `${latestTimer.scope === 'internship' ? 'Internship' : 'Task'} · ${latestTimer.category || 'General'}`;
  }
  if (clockEl) {
    clockEl.textContent = formatClock(elapsed);
  }
  if (toggleBtn) {
    toggleBtn.textContent = paused ? 'Resume' : 'Pause';
    toggleBtn.className = paused ? 'btn btn-resume' : 'btn';
  }
  if (stopBtn) {
    stopBtn.disabled = false;
  }
  syncBrowserTabIndicator(latestTimer, elapsed);
}

function drawCanvasPipFrame() {
  if (!canvasEl) return;
  const ctx = canvasEl.getContext('2d');
  if (!ctx) return;

  const w = canvasEl.width;
  const h = canvasEl.height;
  const dark = latestTheme !== 'light';

  ctx.fillStyle = dark ? '#09090b' : '#ffffff';
  ctx.fillRect(0, 0, w, h);

  // Top red bar
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, w, 6);

  const paused = Boolean(latestTimer?.isPaused);
  const elapsed = calcTimerElapsedSeconds(latestTimer);
  const title = latestTimer?.targetTitle || 'Task Timer';

  ctx.fillStyle = paused ? '#a1a1aa' : '#dc2626';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(paused ? 'PAUSED' : '● RUNNING', 24, 42);

  ctx.fillStyle = dark ? '#fafafa' : '#09090b';
  ctx.font = 'bold 54px monospace';
  ctx.fillText(formatClock(elapsed), 24, 108);

  ctx.fillStyle = dark ? '#a1a1aa' : '#52525b';
  ctx.font = 'bold 20px sans-serif';
  const shortTitle = title.length > 26 ? `${title.slice(0, 25)}…` : title;
  ctx.fillText(shortTitle, 24, 148);

  syncBrowserTabIndicator(latestTimer, elapsed);
}

async function openVideoPipFallback() {
  if (typeof document === 'undefined' || !document.pictureInPictureEnabled) {
    return false;
  }
  try {
    if (!canvasEl) {
      canvasEl = document.createElement('canvas');
      canvasEl.width = 360;
      canvasEl.height = 180;
    }
    drawCanvasPipFrame();

    if (!videoEl) {
      videoEl = document.createElement('video');
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.style.position = 'fixed';
      videoEl.style.width = '1px';
      videoEl.style.height = '1px';
      videoEl.style.opacity = '0';
      videoEl.style.pointerEvents = 'none';
      document.body.appendChild(videoEl);
      videoEl.srcObject = canvasEl.captureStream(2);
      videoEl.addEventListener('leavepictureinpicture', () => {
        if (videoTickInterval) {
          clearInterval(videoTickInterval);
          videoTickInterval = null;
        }
        notifyOpenState();
      });
    }

    await videoEl.play();
    await videoEl.requestPictureInPicture();

    if (videoTickInterval) clearInterval(videoTickInterval);
    videoTickInterval = setInterval(drawCanvasPipFrame, 1000);

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('pause', () => latestCallbacks.onPause?.());
        navigator.mediaSession.setActionHandler('play', () => latestCallbacks.onResume?.());
        navigator.mediaSession.setActionHandler('stop', () => latestCallbacks.onStop?.());
      } catch {
        // ignore unsupported handlers
      }
    }
    notifyOpenState();
    return true;
  } catch {
    return false;
  }
}

function attachFloatingControlsWindow(win, { updateModeOnOpen = true } = {}) {
  pipWin = win;
  buildDocPipDom(win);
  renderDocPip();

  if (pipTickInterval) clearInterval(pipTickInterval);
  pipTickInterval = win.setInterval(() => {
    renderDocPip();
  }, 1000);

  win.addEventListener('pagehide', () => {
    if (pipTickInterval) {
      clearInterval(pipTickInterval);
      pipTickInterval = null;
    }
    pipWin = null;
    notifyOpenState();
  });

  if (updateModeOnOpen) notifyOpenState();
}

function openPopupFallback() {
  if (typeof window === 'undefined') return false;
  try {
    const win = window.open(
      '',
      'StudyOS_FloatingTimer',
      'popup=yes,width=340,height=172,menubar=no,toolbar=no,location=no,status=no'
    );
    if (!win || win.closed) return false;
    attachFloatingControlsWindow(win);
    return true;
  } catch {
    return false;
  }
}

export async function openFloatingTimer({
  timer = null,
  theme = 'dark',
  callbacks = {},
  allowPopupFallback = false,
} = {}) {
  if (timer) latestTimer = timer;
  latestTheme = theme;
  latestCallbacks = callbacks;

  if (pipWin && !pipWin.closed) {
    renderDocPip();
    try {
      pipWin.focus();
    } catch {
      // ignore
    }
    return { opened: true, mode: 'existing' };
  }

  if (typeof window !== 'undefined' && 'documentPictureInPicture' in window && !docPipFailedOnce) {
    try {
      const win = await window.documentPictureInPicture.requestWindow({
        width: 324,
        height: 158,
      });
      if (!latestTimer) {
        try {
          win.close();
        } catch {
          // ignore
        }
        return { opened: false, mode: 'cancelled' };
      }
      attachFloatingControlsWindow(win);
      return { opened: true, mode: 'document-pip' };
    } catch {
      docPipFailedOnce = true;
    }
  }

  if (allowPopupFallback && openPopupFallback()) {
    return { opened: true, mode: 'popup' };
  }

  const videoOk = await openVideoPipFallback();
  if (videoOk) {
    return { opened: true, mode: 'video-pip' };
  }

  if (allowPopupFallback && openPopupFallback()) {
    return { opened: true, mode: 'popup' };
  }

  return { opened: false, mode: 'blocked' };
}

export async function closeFloatingTimer() {
  if (pipTickInterval) {
    clearInterval(pipTickInterval);
    pipTickInterval = null;
  }
  if (pipWin && !pipWin.closed) {
    try {
      pipWin.close();
    } catch {
      // ignore
    }
  }
  pipWin = null;

  if (videoTickInterval) {
    clearInterval(videoTickInterval);
    videoTickInterval = null;
  }
  if (typeof document !== 'undefined' && document.pictureInPictureElement) {
    try {
      await document.exitPictureInPicture();
    } catch {
      // ignore
    }
  }
  notifyOpenState();
}

export function syncFloatingTimerState({ timer, theme, callbacks }) {
  latestTimer = timer;
  if (theme) latestTheme = theme;
  if (callbacks) latestCallbacks = callbacks;

  if (!timer) {
    closeFloatingTimer();
    return;
  }
  if (pipWin && !pipWin.closed) {
    renderDocPip();
  }
  if (typeof document !== 'undefined' && videoEl && document.pictureInPictureElement === videoEl) {
    drawCanvasPipFrame();
  }
}
