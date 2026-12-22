import {
  parseYouTubeUrl,
  fetchVideoMetadata,
  fetchPlaylistMetadata,
} from '../server/youtube.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body =
      typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const { url, action = 'import', mode } = body;

    if (!url || !String(url).trim()) {
      return res.status(400).json({ error: 'YouTube URL is required.' });
    }

    const parsed = parseYouTubeUrl(url);
    if (!parsed) {
      return res.status(400).json({ error: 'Could not recognize that YouTube URL.' });
    }

    if (action === 'video') {
      if (!parsed.videoId) {
        return res.status(400).json({ error: 'Provide a single YouTube video URL.' });
      }
      const meta = await fetchVideoMetadata(parsed.videoId);
      return res.status(200).json({ kind: 'video', video: meta });
    }

    if (action === 'playlist' || (parsed.playlistId && mode !== 'video')) {
      if (!parsed.playlistId) {
        return res.status(400).json({ error: 'Provide a YouTube playlist URL.' });
      }
      const meta = await fetchPlaylistMetadata(parsed.playlistId);
      return res.status(200).json({ kind: 'playlist', playlist: meta });
    }

    if (parsed.videoId) {
      const meta = await fetchVideoMetadata(parsed.videoId);
      return res.status(200).json({ kind: 'video', video: meta });
    }

    return res.status(400).json({ error: 'Unsupported YouTube URL.' });
  } catch (err) {
    return res.status(400).json({ error: err?.message || 'Failed to fetch YouTube data.' });
  }
}
