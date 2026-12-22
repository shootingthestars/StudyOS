export function formatClock(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatHumanDuration(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  if (sec < 60) return `${sec}s`;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) {
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${m}m`;
}

export function formatFileSize(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function detectYouTubeInput(raw) {
  const val = String(raw || '').trim();
  if (!val) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(val)) {
    return { kind: 'video', videoId: val, playlistId: null };
  }
  if (/^(PL|UU|LL|OL|FL)[a-zA-Z0-9_-]{10,}$/.test(val)) {
    return { kind: 'playlist', videoId: null, playlistId: val };
  }

  try {
    const normalized = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\.|^m\./i, '').toLowerCase();
    if (!['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) return null;

    let videoId = null;
    let playlistId = url.searchParams.get('list') || null;
    if (playlistId && /^RD/.test(playlistId)) playlistId = null;

    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0];
      if (seg && /^[a-zA-Z0-9_-]{11}$/.test(seg)) videoId = seg;
    } else {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) videoId = v;
      else {
        const parts = url.pathname.split('/').filter(Boolean);
        if (['shorts', 'live', 'embed', 'v'].includes(parts[0]) && /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || '')) {
          videoId = parts[1];
        }
      }
    }

    if (!videoId && !playlistId) return null;
    const kind = videoId && playlistId ? 'both' : playlistId ? 'playlist' : 'video';
    return { kind, videoId, playlistId };
  } catch {
    return null;
  }
}

export const CATEGORIES = [
  'General',
  'Computer Science',
  'AI & ML',
  'Web Dev',
  'Math & Physics',
  'System Design',
  'Design & Product',
  'Business',
  'Languages',
];
