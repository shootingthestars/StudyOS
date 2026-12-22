const DEFAULT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+417',
};

/**
 * Parse a YouTube time string like "1m30s", "90", or "1:05:12" into seconds.
 */
export function parseTimeParam(val) {
  if (!val) return 0;
  if (/^\d+$/.test(val)) return Number(val);
  const h = val.match(/(\d+)h/i)?.[1] ?? 0;
  const m = val.match(/(\d+)m/i)?.[1] ?? 0;
  const s = val.match(/(\d+)s/i)?.[1] ?? 0;
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

/**
 * Parse duration badges like "18:40" or "1:02:09" into integer seconds.
 */
export function parseDurationLabel(label) {
  if (!label || typeof label !== 'string') return 0;
  const cleaned = label.trim();
  if (!/^\d+(?::\d{1,2}){1,2}$/.test(cleaned)) return 0;
  const parts = cleaned.split(':').map(Number);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

/**
 * Parse any YouTube URL (video, playlist, video-inside-playlist, shorts, live, youtu.be)
 * and return normalized identifiers.
 */
export function parseYouTubeUrl(input) {
  const raw = String(input || '').trim();
  if (!raw) {
    throw new Error('Please paste a YouTube video or playlist URL.');
  }

  // Raw video ID (11 chars)
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) {
    return { kind: 'video', videoId: raw, playlistId: null, startSeconds: 0 };
  }
  // Raw playlist ID
  if (/^(PL|UU|LL|OL|FL)[a-zA-Z0-9_-]{10,}$/.test(raw)) {
    return { kind: 'playlist', videoId: null, playlistId: raw, startSeconds: 0 };
  }

  const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url;
  try {
    url = new URL(normalized);
  } catch {
    throw new Error('Invalid URL format. Please paste a valid YouTube link.');
  }

  const host = url.hostname.replace(/^www\.|^m\./i, '').toLowerCase();
  if (!['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
    throw new Error('URL must be a YouTube link (youtube.com or youtu.be).');
  }

  let videoId = null;
  let playlistId = url.searchParams.get('list') || null;
  const startSeconds = parseTimeParam(url.searchParams.get('t') || url.searchParams.get('start'));

  // Ignore auto-generated infinite Mix/Radio playlists (RD...)
  if (playlistId && /^RD/.test(playlistId)) {
    playlistId = null;
  }

  if (host === 'youtu.be') {
    const seg = url.pathname.split('/').filter(Boolean)[0];
    if (seg && /^[a-zA-Z0-9_-]{11}$/.test(seg)) videoId = seg;
  } else {
    const vParam = url.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
      videoId = vParam;
    } else {
      const parts = url.pathname.split('/').filter(Boolean);
      if (['shorts', 'live', 'embed', 'v'].includes(parts[0]) && parts[1]) {
        if (/^[a-zA-Z0-9_-]{11}$/.test(parts[1])) {
          videoId = parts[1];
        }
      }
    }
  }

  if (!videoId && !playlistId) {
    throw new Error('Could not find a YouTube video ID or playlist ID in that link.');
  }

  const kind = videoId && playlistId ? 'both' : playlistId ? 'playlist' : 'video';
  return { kind, videoId, playlistId, startSeconds };
}

/**
 * Safely extract a balanced JSON object literal assigned after one of the given marker regexes.
 */
function extractEmbeddedJson(html, markers) {
  for (const marker of markers) {
    const match = marker.exec(html);
    if (!match) continue;
    const startIdx = html.indexOf('{', match.index + match[0].length - 1);
    if (startIdx === -1) continue;

    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = startIdx; i < html.length; i++) {
      const ch = html[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
      } else {
        if (ch === '"') {
          inString = true;
        } else if (ch === '{') {
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth === 0) {
            try {
              return JSON.parse(html.slice(startIdx, i + 1));
            } catch {
              break;
            }
          }
        }
      }
    }
  }
  return null;
}

export function cleanThumbnailUrl(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/**
 * Fetch metadata for a single YouTube video without requiring an API key.
 */
export async function fetchVideoMetadata(videoId) {
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  let title = '';
  let channel = '';
  let durationSeconds = 0;
  let description = '';
  let thumbnailUrl = cleanThumbnailUrl(videoId);

  try {
    const res = await fetch(watchUrl, { headers: DEFAULT_HEADERS });
    if (res.ok) {
      const html = await res.text();
      const playerResponse = extractEmbeddedJson(html, [
        /var\s+ytInitialPlayerResponse\s*=\s*\{/,
        /ytInitialPlayerResponse\s*=\s*\{/,
      ]);
      if (playerResponse?.videoDetails) {
        const vd = playerResponse.videoDetails;
        title = vd.title || '';
        channel = vd.author || '';
        durationSeconds = Number(vd.lengthSeconds) || 0;
        description = (vd.shortDescription || '').slice(0, 500);
      }
    }
  } catch {
    // Fall through to oEmbed fallback
  }

  // Fallback to oEmbed if watch HTML parsing didn't yield title
  if (!title) {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    const oRes = await fetch(oembedUrl);
    if (!oRes.ok) {
      throw new Error(`Could not load YouTube video "${videoId}". Check that the video exists and is public/unlisted.`);
    }
    const oData = await oRes.json();
    title = oData.title || `YouTube Video (${videoId})`;
    channel = oData.author_name || 'YouTube Creator';
    thumbnailUrl = oData.thumbnail_url || thumbnailUrl;
  }

  return {
    type: 'video',
    youtubeId: videoId,
    sourceUrl: watchUrl,
    title: title.trim(),
    channel: (channel || 'YouTube Creator').trim(),
    description,
    thumbnailUrl,
    durationSeconds,
    items: [
      {
        videoId,
        title: title.trim(),
        channel: (channel || 'YouTube Creator').trim(),
        thumbnailUrl,
        durationSeconds,
        position: 0,
      },
    ],
  };
}

function extractPlaylistItemsFromNode(root, fallbackChannel) {
  const items = [];
  let continuationToken = null;

  function parseLockup(lm) {
    const videoId = lm.contentId;
    if (!videoId || lm.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO') return null;

    const meta = lm.metadata?.lockupMetadataViewModel;
    const title = meta?.title?.content || `Lecture (${videoId})`;
    if (/^\[(Private|Deleted) video\]$/i.test(title.trim())) return null;

    const a11yChannel = meta?.image?.decoratedAvatarViewModel?.a11yLabel || '';
    const channel = a11yChannel.replace(/^Go to channel\s+/i, '').trim() || fallbackChannel;

    let durationLabel = '';
    const overlays = lm.contentImage?.thumbnailViewModel?.overlays || [];
    for (const ov of overlays) {
      const badges = ov.thumbnailBottomOverlayViewModel?.badges || [];
      for (const b of badges) {
        const text = b.thumbnailBadgeViewModel?.text;
        if (text && /^\d+(?::\d{1,2}){1,2}$/.test(text.trim())) {
          durationLabel = text.trim();
          break;
        }
      }
      if (durationLabel) break;
    }

    return {
      videoId,
      title: title.trim(),
      channel,
      thumbnailUrl: cleanThumbnailUrl(videoId),
      durationSeconds: parseDurationLabel(durationLabel),
    };
  }

  function parsePlaylistVideoRenderer(r) {
    const videoId = r.videoId;
    if (!videoId) return null;
    const title =
      r.title?.runs?.map((x) => x.text).join('') ||
      r.title?.simpleText ||
      `Lecture (${videoId})`;
    if (/^\[(Private|Deleted) video\]$/i.test(title.trim())) return null;

    const channel =
      r.shortBylineText?.runs?.[0]?.text ||
      r.ownerText?.runs?.[0]?.text ||
      fallbackChannel;
    const durationSeconds =
      Number(r.lengthSeconds) ||
      parseDurationLabel(r.lengthText?.simpleText || '');

    return {
      videoId,
      title: title.trim(),
      channel: channel.trim(),
      thumbnailUrl: cleanThumbnailUrl(videoId),
      durationSeconds,
    };
  }

  function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (node.lockupViewModel) {
      const parsed = parseLockup(node.lockupViewModel);
      if (parsed) items.push(parsed);
      return;
    }
    if (node.playlistVideoRenderer) {
      const parsed = parsePlaylistVideoRenderer(node.playlistVideoRenderer);
      if (parsed) items.push(parsed);
      return;
    }
    if (node.continuationItemViewModel) {
      const tok =
        node.continuationItemViewModel?.continuationCommand?.innertubeCommand
          ?.continuationCommand?.token;
      if (tok && !continuationToken) continuationToken = tok;
      return;
    }
    if (node.continuationItemRenderer) {
      const tok =
        node.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
      if (tok && !continuationToken) continuationToken = tok;
      return;
    }
    if (Array.isArray(node)) {
      for (const el of node) walk(el);
    } else {
      for (const val of Object.values(node)) walk(val);
    }
  }

  walk(root);
  return { items, continuationToken };
}

/**
 * Fetch metadata and ALL videos for a YouTube playlist without an API key,
 * following Innertube continuation tokens for >100-video playlists.
 */
export async function fetchPlaylistMetadata(playlistId) {
  const playlistUrl = `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`;
  let initialData = null;
  let apiKey = null;
  let clientVersion = '2.20250201.00.00';

  // Primary: Direct YouTube Innertube browse API (reliable on datacenter IPs like Vercel)
  try {
    const browseRes = await fetch('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false', {
      method: 'POST',
      headers: {
        ...DEFAULT_HEADERS,
        'Content-Type': 'application/json',
        Origin: 'https://www.youtube.com',
        Referer: playlistUrl,
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion,
            hl: 'en',
            gl: 'US',
          },
        },
        browseId: `VL${playlistId}`,
      }),
    });
    if (browseRes.ok) {
      const json = await browseRes.json();
      if (json?.contents) {
        initialData = json;
      }
    }
  } catch {
    // Fall back to HTML scrape below
  }

  // Fallback: Scrape playlist HTML page for ytInitialData
  if (!initialData) {
    const res = await fetch(playlistUrl, { headers: DEFAULT_HEADERS });
    if (!res.ok) {
      throw new Error(`Could not reach YouTube playlist "${playlistId}" (HTTP ${res.status}).`);
    }

    const html = await res.text();
    initialData = extractEmbeddedJson(html, [
      /var\s+ytInitialData\s*=\s*\{/,
      /ytInitialData\s*=\s*\{/,
    ]);
    if (!initialData) {
      throw new Error('Could not parse playlist data from YouTube. Make sure the playlist is public or unlisted.');
    }

    apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1] || null;
    clientVersion =
      html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] || clientVersion;
  }

  const headerRenderer =
    initialData.header?.playlistHeaderRenderer ||
    initialData.header?.pageHeaderRenderer ||
    {};
  const metaRenderer = initialData.metadata?.playlistMetadataRenderer || {};

  const title = (
    metaRenderer.title ||
    headerRenderer.title?.simpleText ||
    headerRenderer.pageTitle ||
    `YouTube Playlist (${playlistId})`
  ).trim();

  const channel = (
    headerRenderer.ownerText?.runs?.[0]?.text ||
    'YouTube Creator'
  ).trim();

  const description = (
    metaRenderer.description ||
    headerRenderer.descriptionText?.simpleText ||
    ''
  ).slice(0, 500);

  // Extract from contents ONLY (avoids comments continuation tokens)
  const contentRoot = initialData.contents || initialData;
  const collected = [];
  const seenIds = new Set();

  let { items, continuationToken } = extractPlaylistItemsFromNode(contentRoot, channel);
  for (const item of items) {
    if (!seenIds.has(item.videoId)) {
      seenIds.add(item.videoId);
      collected.push({ ...item, position: collected.length });
    }
  }

  // Follow continuation pages for playlists > 100 videos
  let pages = 0;
  while (continuationToken && pages < 25) {
    pages++;
    try {
      const contUrl = apiKey
        ? `https://www.youtube.com/youtubei/v1/browse?key=${encodeURIComponent(apiKey)}`
        : 'https://www.youtube.com/youtubei/v1/browse?prettyPrint=false';
      const cRes = await fetch(contUrl, {
        method: 'POST',
        headers: {
          ...DEFAULT_HEADERS,
          'Content-Type': 'application/json',
          Origin: 'https://www.youtube.com',
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: 'WEB',
              clientVersion,
              hl: 'en',
              gl: 'US',
            },
          },
          continuation: continuationToken,
        }),
      });
      if (!cRes.ok) break;
      const cJson = await cRes.json();
      const next = extractPlaylistItemsFromNode(cJson.onResponseReceivedActions || cJson, channel);
      for (const item of next.items) {
        if (!seenIds.has(item.videoId)) {
          seenIds.add(item.videoId);
          collected.push({ ...item, position: collected.length });
        }
      }
      continuationToken = next.continuationToken;
    } catch {
      break;
    }
  }

  if (collected.length === 0) {
    throw new Error(
      'This playlist appears empty, private, or unavailable. Only public or unlisted playlists can be imported.'
    );
  }

  const totalDurationSeconds = collected.reduce(
    (sum, item) => sum + (item.durationSeconds || 0),
    0
  );

  return {
    type: 'playlist',
    youtubeId: playlistId,
    sourceUrl: playlistUrl,
    title,
    channel,
    description,
    thumbnailUrl: collected[0]?.thumbnailUrl || '',
    durationSeconds: totalDurationSeconds,
    items: collected,
  };
}
