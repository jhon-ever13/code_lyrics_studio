'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = path.resolve(__dirname);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
  '.webm': 'audio/webm',
  '.mp4': 'video/mp4',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.lrc': 'text/plain; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
};

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://api.piped.private.coffee',
  'https://pipedapi.tokhmi.xyz',
  'https://pipedapi.drgns.space',
];

const INVIDIOUS_INSTANCES = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://yewtu.be',
  'https://invidious.jing.rocks',
  'https://inv.tux.pizza',
];

const INNERTUBE_CLIENTS = [
  {
    name: 'innertube-android-vr',
    userAgent: 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    context: {
      client: {
        clientName: 'ANDROID_VR',
        clientVersion: '1.60.19',
        deviceMake: 'Oculus',
        deviceModel: 'Quest 3',
        osName: 'Android',
        osVersion: '12L',
        androidSdkVersion: 32,
        hl: 'es',
        gl: 'US',
      },
    },
  },
  {
    name: 'innertube-ios',
    userAgent: 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)',
    context: {
      client: {
        clientName: 'IOS',
        clientVersion: '20.10.4',
        deviceMake: 'Apple',
        deviceModel: 'iPhone16,2',
        osName: 'iPhone',
        osVersion: '18.3.2.22D82',
        hl: 'es',
        gl: 'US',
      },
    },
  },
  {
    name: 'innertube-tv',
    userAgent: 'Mozilla/5.0 (ChromiumStylePlatform) Cobalt/Version',
    context: {
      client: {
        clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
        clientVersion: '2.0',
        hl: 'es',
        gl: 'US',
      },
      thirdParty: {
        embedUrl: 'https://www.youtube.com/',
      },
    },
  },
];

const CACHE_TTL_MS = 8 * 60 * 1000;
const infoCache = new Map();
const audioCache = new Map();
const metaDetailCache = new Map(); // Stores captionTracks & shortDescription per video ID
const searchCache = new Map();

let ytDlpChecked = false;
let ytDlpRunner = null; // { cmd, prefixArgs }

function setNoCacheHeaders(headers) {
  headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, proxy-revalidate';
  headers['Pragma'] = 'no-cache';
  headers['Expires'] = '0';
  return headers;
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, setNoCacheHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Range',
  }));
  res.end(body);
}

/**
 * Extract a valid 11-character YouTube video ID from a URL or raw ID.
 */
function extractYouTubeId(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  let parsed;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    return seg && /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
  }

  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
      if (/^[a-zA-Z0-9_-]{11}$/.test(parts[1])) return parts[1];
    }
  }

  return null;
}

function canonicalYouTubeUrl(id) {
  return `https://www.youtube.com/watch?v=${id}`;
}

function runExecFile(cmd, args, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = stderr;
        reject(err);
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

async function detectYtDlpRunner() {
  if (ytDlpChecked) return ytDlpRunner;
  ytDlpChecked = true;
  const candidates = [
    { cmd: 'yt-dlp', prefixArgs: [] },
    { cmd: path.join(ROOT_DIR, 'yt-dlp.exe'), prefixArgs: [] },
    { cmd: 'python', prefixArgs: ['-m', 'yt_dlp'] },
    { cmd: 'python3', prefixArgs: ['-m', 'yt_dlp'] },
  ];
  for (const cand of candidates) {
    try {
      await runExecFile(cand.cmd, [...cand.prefixArgs, '--version'], 3000);
      ytDlpRunner = cand;
      return ytDlpRunner;
    } catch {
      // Try next runner
    }
  }
  ytDlpRunner = null;
  return null;
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000, extraHeaders = {}) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: Object.assign(
      {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'application/json',
      },
      extraHeaders
    ),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return res.json();
}

async function fetchTextWithTimeout(url, timeoutMs = 8500, extraHeaders = {}) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: Object.assign(
      {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'es-419,es;q=0.9,en;q=0.8',
      },
      extraHeaders
    ),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return res.text();
}

function pickBestAudioStreamFromPiped(streams) {
  if (!Array.isArray(streams) || streams.length === 0) return null;
  const audioOnly = streams.filter((s) => s && s.url && (!s.mimeType || s.mimeType.startsWith('audio/')));
  if (audioOnly.length === 0) return null;

  const score = (s) => {
    const mime = (s.mimeType || '').toLowerCase();
    const bitrate = Number(s.bitrate) || 0;
    const m4aBonus = mime.includes('mp4') || mime.includes('m4a') ? 1_000_000 : 0;
    const webmBonus = mime.includes('webm') ? 500_000 : 0;
    return m4aBonus + webmBonus + bitrate;
  };

  audioOnly.sort((a, b) => score(b) - score(a));
  const best = audioOnly[0];
  return {
    streamUrl: best.url,
    mimeType: (best.mimeType || 'audio/mp4').split(';')[0].trim(),
    contentLength: Number(best.contentLength) || 0,
    headers: {},
    source: 'piped',
  };
}

function pickBestAudioStreamFromInvidious(formats) {
  if (!Array.isArray(formats) || formats.length === 0) return null;
  const audioOnly = formats.filter((f) => f && f.url && typeof f.type === 'string' && f.type.startsWith('audio/'));
  if (audioOnly.length === 0) return null;

  const score = (f) => {
    const type = f.type.toLowerCase();
    const bitrate = Number(f.bitrate) || 0;
    const m4aBonus = type.includes('mp4') || type.includes('m4a') ? 1_000_000 : 0;
    const webmBonus = type.includes('webm') ? 500_000 : 0;
    return m4aBonus + webmBonus + bitrate;
  };

  audioOnly.sort((a, b) => score(b) - score(a));
  const best = audioOnly[0];
  return {
    streamUrl: best.url,
    mimeType: best.type.split(';')[0].trim() || 'audio/mp4',
    contentLength: Number(best.clen) || 0,
    headers: {},
    source: 'invidious',
  };
}

function pickBestAudioFromPlayerResponse(playerData, sourceName, userAgent) {
  const adaptive = playerData && playerData.streamingData && playerData.streamingData.adaptiveFormats;
  if (!Array.isArray(adaptive) || adaptive.length === 0) return null;

  const audioOnly = adaptive.filter(
    (f) => f && typeof f.url === 'string' && f.url.startsWith('http') && typeof f.mimeType === 'string' && f.mimeType.startsWith('audio/')
  );
  if (audioOnly.length === 0) return null;

  const score = (f) => {
    const mime = f.mimeType.toLowerCase();
    const bitrate = Number(f.averageBitrate || f.bitrate) || 0;
    const m4aBonus = mime.includes('audio/mp4') ? 1_200_000 : 0;
    const webmBonus = mime.includes('audio/webm') ? 650_000 : 0;
    // Slight preference for original audio track when multi-language audio tracks exist
    const origBonus = f.audioTrack && f.audioTrack.audioIsDefault ? 300_000 : 0;
    return m4aBonus + webmBonus + origBonus + bitrate;
  };

  audioOnly.sort((a, b) => score(b) - score(a));
  const best = audioOnly[0];
  return {
    streamUrl: best.url,
    mimeType: best.mimeType.split(';')[0].trim() || 'audio/mp4',
    contentLength: Number(best.contentLength) || 0,
    headers: userAgent ? { 'User-Agent': userAgent } : {},
    source: sourceName,
  };
}

function extractCaptionTracksFromPlayerResponse(playerData) {
  const tracks =
    playerData &&
    playerData.captions &&
    playerData.captions.playerCaptionsTracklistRenderer &&
    playerData.captions.playerCaptionsTracklistRenderer.captionTracks;
  if (!Array.isArray(tracks)) return [];
  return tracks
    .filter((t) => t && t.baseUrl)
    .map((t) => ({
      baseUrl: t.baseUrl,
      languageCode: String(t.languageCode || '').toLowerCase(),
      kind: String(t.kind || '').toLowerCase(), // 'asr' = auto-generated
      name: (t.name && (t.name.simpleText || (Array.isArray(t.name.runs) && t.name.runs.map((r) => r.text).join('')))) || '',
    }));
}

function extractVideoDetailsFromPlayerResponse(id, playerData, sourceName) {
  const vd = playerData && playerData.videoDetails;
  if (!vd || !vd.title) return null;
  const thumbs = vd.thumbnail && Array.isArray(vd.thumbnail.thumbnails) ? vd.thumbnail.thumbnails : [];
  const bestThumb = thumbs.length > 0 ? thumbs[thumbs.length - 1].url : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const captionTracks = extractCaptionTracksFromPlayerResponse(playerData);
  const shortDescription = String(vd.shortDescription || '');
  return {
    info: {
      ok: true,
      id: vd.videoId || id,
      title: vd.title || `YouTube (${id})`,
      author: vd.author || 'YouTube',
      duration: Number(vd.lengthSeconds) || 0,
      thumbnail: bestThumb,
      hasCaptions: captionTracks.length > 0,
      source: sourceName,
    },
    metaDetail: {
      captionTracks,
      shortDescription,
      keywords: Array.isArray(vd.keywords) ? vd.keywords : [],
    },
  };
}

function extractJsonObjectAfter(text, marker) {
  if (!text || !marker) return null;
  const idx = text.indexOf(marker);
  if (idx === -1) return null;
  const braceStart = text.indexOf('{', idx + marker.length);
  if (braceStart === -1) return null;

  let depth = 0;
  let inString = false;
  let escapeNext = false;
  for (let i = braceStart; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escapeNext) {
        escapeNext = false;
      } else if (ch === '\\') {
        escapeNext = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(braceStart, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function extToAudioMime(ext) {
  const e = String(ext || '').toLowerCase();
  if (e === 'm4a' || e === 'mp4') return 'audio/mp4';
  if (e === 'webm') return 'audio/webm';
  if (e === 'mp3') return 'audio/mpeg';
  if (e === 'ogg' || e === 'opus') return 'audio/ogg';
  return 'audio/mp4';
}

async function resolveWithYtDlp(id) {
  const runner = await detectYtDlpRunner();
  if (!runner) return null;
  const url = canonicalYouTubeUrl(id);
  const { stdout } = await runExecFile(
    runner.cmd,
    [
      ...runner.prefixArgs,
      '--dump-single-json',
      '--no-playlist',
      '--no-warnings',
      '-f',
      'bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio',
      url,
    ],
    18000
  );
  const data = JSON.parse(stdout);
  const captionTracks = [];
  const pushSubs = (subsObj, kind) => {
    if (!subsObj || typeof subsObj !== 'object') return;
    for (const [lang, entries] of Object.entries(subsObj)) {
      if (!Array.isArray(entries)) continue;
      const pref = entries.find((e) => e && e.ext === 'json3' && e.url) || entries.find((e) => e && e.url);
      if (pref) {
        captionTracks.push({
          baseUrl: pref.url,
          languageCode: String(lang).toLowerCase(),
          kind,
          name: lang,
        });
      }
    }
  };
  pushSubs(data.subtitles, '');
  pushSubs(data.automatic_captions, 'asr');

  const info = {
    ok: true,
    id: data.id || id,
    title: data.title || `YouTube (${id})`,
    author: data.uploader || data.channel || data.artist || 'YouTube',
    duration: Number(data.duration) || 0,
    thumbnail: data.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    hasCaptions: captionTracks.length > 0,
    source: 'yt-dlp',
  };

  const audioUrl = data.url || (Array.isArray(data.requested_formats) && data.requested_formats[0]?.url);
  let audio = null;
  if (audioUrl) {
    audio = {
      streamUrl: audioUrl,
      mimeType: extToAudioMime(data.ext),
      contentLength: Number(data.filesize || data.filesize_approx) || 0,
      headers: data.http_headers || {},
      source: 'yt-dlp',
    };
  }
  return {
    info,
    audio,
    metaDetail: {
      captionTracks,
      shortDescription: String(data.description || ''),
      keywords: Array.isArray(data.tags) ? data.tags : [],
    },
  };
}

async function resolveWithInnerTubeClient(id, clientDef) {
  const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
    method: 'POST',
    signal: AbortSignal.timeout(8500),
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': clientDef.userAgent,
      'Accept': 'application/json',
      'Accept-Language': 'es-419,es;q=0.9,en;q=0.8',
    },
    body: JSON.stringify({
      videoId: id,
      context: clientDef.context,
      contentCheckOk: true,
      racyCheckOk: true,
    }),
  });
  if (!res.ok) throw new Error(`InnerTube HTTP ${res.status}`);
  const data = await res.json();
  const playStatus = data && data.playabilityStatus && data.playabilityStatus.status;
  const extracted = extractVideoDetailsFromPlayerResponse(id, data, clientDef.name);
  if (!extracted) return null;
  const audio = playStatus === 'OK'
    ? pickBestAudioFromPlayerResponse(data, clientDef.name, clientDef.userAgent)
    : null;
  return {
    info: extracted.info,
    audio,
    metaDetail: extracted.metaDetail,
  };
}

async function resolveWithYouTubeWatchPage(id) {
  const html = await fetchTextWithTimeout(
    `https://www.youtube.com/watch?v=${id}&hl=es&bpctr=9999999999&has_verified=1`,
    9000
  );
  const playerData =
    extractJsonObjectAfter(html, 'var ytInitialPlayerResponse =') ||
    extractJsonObjectAfter(html, 'ytInitialPlayerResponse =');
  if (!playerData) return null;
  const extracted = extractVideoDetailsFromPlayerResponse(id, playerData, 'yt-watch');
  if (!extracted) return null;
  const audio = pickBestAudioFromPlayerResponse(playerData, 'yt-watch', '');
  return {
    info: extracted.info,
    audio,
    metaDetail: extracted.metaDetail,
  };
}

async function resolveWithPiped(id) {
  for (const base of PIPED_INSTANCES) {
    try {
      const data = await fetchJsonWithTimeout(`${base}/streams/${id}`, 6500);
      if (!data || data.error) continue;
      const captionTracks = Array.isArray(data.subtitles)
        ? data.subtitles
            .filter((s) => s && s.url)
            .map((s) => ({
              baseUrl: s.url,
              languageCode: String(s.code || '').toLowerCase(),
              kind: s.autoGenerated ? 'asr' : '',
              name: s.name || s.code || '',
            }))
        : [];
      const info = {
        ok: true,
        id,
        title: data.title || `YouTube (${id})`,
        author: data.uploader || 'YouTube',
        duration: Number(data.duration) || 0,
        thumbnail: data.thumbnailUrl || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        hasCaptions: captionTracks.length > 0,
        source: 'piped',
      };
      const audio = pickBestAudioStreamFromPiped(data.audioStreams);
      return {
        info,
        audio,
        metaDetail: {
          captionTracks,
          shortDescription: String(data.description || ''),
          keywords: Array.isArray(data.tags) ? data.tags : [],
        },
      };
    } catch {
      // Try next instance
    }
  }
  return null;
}

async function resolveWithInvidious(id) {
  for (const base of INVIDIOUS_INSTANCES) {
    try {
      const data = await fetchJsonWithTimeout(`${base}/api/v1/videos/${id}`, 6500);
      if (!data || data.error) continue;
      const thumb =
        Array.isArray(data.videoThumbnails) && data.videoThumbnails.length > 0
          ? data.videoThumbnails[0].url
          : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      const captionTracks = Array.isArray(data.captions)
        ? data.captions
            .filter((c) => c && c.url)
            .map((c) => ({
              baseUrl: c.url.startsWith('http') ? c.url : `${base}${c.url}`,
              languageCode: String(c.language_code || '').toLowerCase(),
              kind: /auto/i.test(String(c.label || '')) ? 'asr' : '',
              name: c.label || c.language_code || '',
            }))
        : [];
      const info = {
        ok: true,
        id,
        title: data.title || `YouTube (${id})`,
        author: data.author || 'YouTube',
        duration: Number(data.lengthSeconds) || 0,
        thumbnail: thumb,
        hasCaptions: captionTracks.length > 0,
        source: 'invidious',
      };
      const audio = pickBestAudioStreamFromInvidious(data.adaptiveFormats);
      return {
        info,
        audio,
        metaDetail: {
          captionTracks,
          shortDescription: String(data.description || ''),
          keywords: Array.isArray(data.keywords) ? data.keywords : [],
        },
      };
    } catch {
      // Try next instance
    }
  }
  return null;
}

async function resolveWithOEmbed(id) {
  const target = encodeURIComponent(canonicalYouTubeUrl(id));
  const data = await fetchJsonWithTimeout(`https://www.youtube.com/oembed?url=${target}&format=json`, 7000);
  return {
    info: {
      ok: true,
      id,
      title: data.title || `YouTube (${id})`,
      author: data.author_name || 'YouTube',
      duration: 0,
      thumbnail: data.thumbnail_url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      hasCaptions: false,
      source: 'oembed',
    },
    audio: null,
    metaDetail: null,
  };
}

function setCached(map, key, value) {
  map.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function getCached(map, key) {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value;
}

function storeMetaDetail(id, detail) {
  if (!detail) return;
  const existing = getCached(metaDetailCache, id);
  if (!existing) {
    setCached(metaDetailCache, id, detail);
    return;
  }
  const merged = {
    captionTracks: (detail.captionTracks && detail.captionTracks.length > 0) ? detail.captionTracks : existing.captionTracks,
    shortDescription: detail.shortDescription || existing.shortDescription || '',
    keywords: (detail.keywords && detail.keywords.length > 0) ? detail.keywords : existing.keywords,
  };
  setCached(metaDetailCache, id, merged);
}

function buildResolverPipeline(skipSources) {
  const skip = skipSources || new Set();
  const list = [];
  if (!skip.has('yt-dlp')) list.push({ name: 'yt-dlp', fn: (id) => resolveWithYtDlp(id) });
  for (const clientDef of INNERTUBE_CLIENTS) {
    if (!skip.has(clientDef.name)) {
      list.push({ name: clientDef.name, fn: (id) => resolveWithInnerTubeClient(id, clientDef) });
    }
  }
  if (!skip.has('piped')) list.push({ name: 'piped', fn: (id) => resolveWithPiped(id) });
  if (!skip.has('invidious')) list.push({ name: 'invidious', fn: (id) => resolveWithInvidious(id) });
  if (!skip.has('yt-watch')) list.push({ name: 'yt-watch', fn: (id) => resolveWithYouTubeWatchPage(id) });
  return list;
}

async function resolveYouTubeInfo(id) {
  const cached = getCached(infoCache, id);
  if (cached && cached.duration > 0) return cached;

  const resolvers = [...buildResolverPipeline(null), { name: 'oembed', fn: (vid) => resolveWithOEmbed(vid) }];
  let bestInfo = cached || null;

  for (const r of resolvers) {
    try {
      const result = await r.fn(id);
      if (result && result.metaDetail) storeMetaDetail(id, result.metaDetail);
      if (result && result.audio && result.audio.streamUrl) setCached(audioCache, id, result.audio);
      if (result && result.info) {
        bestInfo = result.info;
        setCached(infoCache, id, result.info);
        // Stop immediately when we have full metadata (duration + ideally audio or captions)
        if (result.info.duration > 0 && (result.audio || result.info.hasCaptions || r.name === 'yt-watch')) {
          return result.info;
        }
      }
    } catch {
      // Fall through to next resolver
    }
  }
  return bestInfo;
}

async function resolveYouTubeAudio(id, opts = {}) {
  const forceRefresh = Boolean(opts.forceRefresh);
  const skipSources = opts.skipSources || new Set();

  if (!forceRefresh) {
    const cached = getCached(audioCache, id);
    if (cached && !skipSources.has(cached.source)) return cached;
  } else {
    audioCache.delete(id);
  }

  const resolvers = buildResolverPipeline(skipSources);
  for (const r of resolvers) {
    try {
      const result = await r.fn(id);
      if (result && result.info) setCached(infoCache, id, result.info);
      if (result && result.metaDetail) storeMetaDetail(id, result.metaDetail);
      if (result && result.audio && result.audio.streamUrl) {
        setCached(audioCache, id, result.audio);
        return result.audio;
      }
    } catch {
      // Fall through to next resolver
    }
  }
  return null;
}

// --- YOUTUBE TIMED CAPTIONS & DESCRIPTION LYRICS PARSERS ---
function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num) || 32))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16) || 32));
}

function cleanCaptionLineText(raw) {
  const cleaned = decodeHtmlEntities(String(raw || ''))
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\[(?:m[uú]sica|music|aplausos|applause|risas|laughter|instrumental|intro|outro|coro|chorus|verso|verse|silencio)[^\]]*\]/gi, '')
    .replace(/\((?:m[uú]sica|music|aplausos|applause|instrumental)\)/gi, '')
    .replace(/[♪♫♬]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || cleaned.length < 2) return '';
  if (/^[\W_]+$/.test(cleaned)) return '';
  return cleaned;
}

function mergeCaptionEventsIntoVerses(events) {
  if (!Array.isArray(events) || events.length === 0) return [];
  const sorted = events
    .filter((e) => e && isFinite(e.time) && e.text)
    .sort((a, b) => a.time - b.time);

  const merged = [];
  let cur = null;
  const flush = () => {
    if (cur && cur.text.trim()) {
      merged.push({ time: Number(cur.time.toFixed(2)), text: cur.text.trim() });
    }
    cur = null;
  };

  for (const ev of sorted) {
    const t = Math.max(0, Number(ev.time));
    const txt = ev.text.trim();
    if (!cur) {
      cur = { time: t, endTime: t + (Number(ev.dur) || 2.0), text: txt };
      continue;
    }
    const gap = t - cur.endTime;
    const totalDur = t - cur.time;
    const combinedLen = cur.text.length + 1 + txt.length;
    // Merge very short fragmented auto-caption chunks into natural readable lyric verses
    const shouldMerge =
      (cur.text.length < 20 || txt.length < 14) &&
      gap >= -0.3 &&
      gap <= 0.85 &&
      totalDur <= 3.6 &&
      combinedLen <= 54 &&
      !/[.!?…]$/.test(cur.text);

    if (shouldMerge) {
      cur.text = `${cur.text} ${txt}`.replace(/\s+/g, ' ').trim();
      cur.endTime = Math.max(cur.endTime, t + (Number(ev.dur) || 1.2));
    } else {
      flush();
      cur = { time: t, endTime: t + (Number(ev.dur) || 2.0), text: txt };
    }
  }
  flush();

  // Deduplicate exact repeated adjacent timestamps
  const deduped = [];
  for (const v of merged) {
    const prev = deduped[deduped.length - 1];
    if (prev && Math.abs(prev.time - v.time) < 0.08 && prev.text.toLowerCase() === v.text.toLowerCase()) continue;
    deduped.push(v);
  }
  return deduped;
}

function parseJson3Captions(rawJson) {
  let data;
  try {
    data = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
  } catch {
    return [];
  }
  const events = Array.isArray(data && data.events) ? data.events : [];
  const rawVerses = [];
  for (const ev of events) {
    if (!ev || !Array.isArray(ev.segs)) continue;
    const startMs = Number(ev.tStartMs);
    if (!isFinite(startMs)) continue;
    const durMs = Number(ev.dDurationMs) || 2000;
    const joined = ev.segs.map((s) => (s && s.utf8) || '').join('');
    const txt = cleanCaptionLineText(joined);
    if (txt) {
      rawVerses.push({ time: startMs / 1000, dur: durMs / 1000, text: txt });
    }
  }
  return mergeCaptionEventsIntoVerses(rawVerses);
}

function parseXmlOrVttCaptions(rawText) {
  const txt = String(rawText || '');
  const rawVerses = [];

  // 1. YouTube XML timedtext (<text start="12.34" dur="3.2">...</text> or <p t="12340" d="3200">)
  const xmlTextRe = /<text\b[^>]*\bstart="([\d.]+)"(?:[^>]*\bdur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/gi;
  let m;
  while ((m = xmlTextRe.exec(txt)) !== null) {
    const start = parseFloat(m[1]);
    const dur = parseFloat(m[2]) || 2.2;
    const line = cleanCaptionLineText(m[3]);
    if (isFinite(start) && line) {
      rawVerses.push({ time: start, dur, text: line });
    }
  }
  if (rawVerses.length > 0) return mergeCaptionEventsIntoVerses(rawVerses);

  // 2. WebVTT / SRT format (00:00:12.340 --> 00:00:15.100)
  const vttBlocks = txt.replace(/\r\n/g, '\n').split(/\n{2,}/);
  const tsRe = /(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})/;
  for (const block of vttBlocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const tsIdx = lines.findIndex((l) => tsRe.test(l));
    if (tsIdx === -1) continue;
    const tm = lines[tsIdx].match(tsRe);
    if (!tm) continue;
    const startSec = (parseInt(tm[1] || '0', 10) * 3600) + (parseInt(tm[2], 10) * 60) + parseInt(tm[3], 10) + (parseInt(tm[4], 10) / 1000);
    const endSec = (parseInt(tm[5] || '0', 10) * 3600) + (parseInt(tm[6], 10) * 60) + parseInt(tm[7], 10) + (parseInt(tm[8], 10) / 1000);
    const body = cleanCaptionLineText(lines.slice(tsIdx + 1).join(' '));
    if (isFinite(startSec) && body) {
      rawVerses.push({ time: startSec, dur: Math.max(0.5, endSec - startSec), text: body });
    }
  }
  return mergeCaptionEventsIntoVerses(rawVerses);
}

function rankCaptionTrack(track) {
  let score = 0;
  const lang = String(track.languageCode || '').toLowerCase();
  const isAuto = track.kind === 'asr';
  if (!isAuto) score += 60;
  if (lang === 'es' || lang.startsWith('es-')) score += 45;
  else if (lang === 'en' || lang.startsWith('en-')) score += 30;
  else if (lang) score += 15;
  if (/letra|lyric/i.test(track.name || '')) score += 25;
  return score;
}

function extractLyricsFromDescription(description) {
  const desc = String(description || '').replace(/\r\n/g, '\n');
  if (desc.length < 60) return '';

  const lines = desc.split('\n');
  const isNoiseLine = (line) => {
    const t = line.trim();
    if (!t) return true;
    if (t.length > 95) return true;
    if (/https?:\/\/|www\.|\.com|\.net|youtu\.be|spotify|apple\.co|instagram|facebook|tiktok|twitter|whatsapp|suscr[ií]b|subscribe|s[ií]guenos|follow\s+us|contacto|booking|contract|derechos\s+reservados|all\s+rights|provided\s+to\s+youtube|auto-generated\s+by\s+youtube|℗|©|\bprod\.?\s*by\b|\bdirected\s+by\b|\bmezcla\b|\bmaster\b|\bgrabaci[oó]n\b/i.test(t)) {
      return true;
    }
    if (/^#\S+/.test(t) || /^@\S+/.test(t)) return true;
    if (/^\d{1,2}:\d{2}\s/.test(t)) return true;
    return false;
  };

  // Prefer section explicitly following a "Letra:" / "Lyrics:" header
  const headerIdx = lines.findIndex((l) => /^\s*(?:letra|lyrics|canción)\s*[:\-–—]?\s*$/i.test(l));
  const slice = headerIdx !== -1 ? lines.slice(headerIdx + 1) : lines;

  // Find longest clean contiguous lyric cluster (allowing single blank stanza breaks)
  let bestBlock = [];
  let curBlock = [];
  let consecutiveBlanks = 0;
  const commit = () => {
    if (curBlock.length > bestBlock.length) bestBlock = curBlock.slice();
    curBlock = [];
  };

  for (const raw of slice) {
    const t = raw.trim();
    if (!t) {
      consecutiveBlanks++;
      if (consecutiveBlanks >= 2) commit();
      continue;
    }
    if (isNoiseLine(t)) {
      commit();
      consecutiveBlanks = 0;
      continue;
    }
    consecutiveBlanks = 0;
    // Strip section markers like "[Coro]" / "(Estribillo)"
    if (/^[\[(](?:coro|chorus|verso|verse|estribillo|puente|bridge|intro|outro|bis|x\d+)[\])]$/i.test(t)) continue;
    curBlock.push(t);
  }
  commit();

  if (bestBlock.length < 5) return '';
  return bestBlock.slice(0, 64).join('\n');
}

async function resolveYouTubeCaptionsAndDesc(id) {
  let detail = getCached(metaDetailCache, id);
  if (!detail || ((!detail.captionTracks || detail.captionTracks.length === 0) && !detail.shortDescription)) {
    // Try watch page / InnerTube to populate captionTracks & shortDescription
    const fallbackFns = [
      () => resolveWithYouTubeWatchPage(id),
      () => resolveWithInnerTubeClient(id, INNERTUBE_CLIENTS[0]),
      () => resolveWithPiped(id),
    ];
    for (const fn of fallbackFns) {
      try {
        const res = await fn();
        if (res && res.metaDetail) {
          storeMetaDetail(id, res.metaDetail);
          detail = getCached(metaDetailCache, id);
          if (detail && detail.captionTracks && detail.captionTracks.length > 0) break;
        }
      } catch {
        // Continue
      }
    }
  }

  const tracks = detail && Array.isArray(detail.captionTracks) ? detail.captionTracks.slice() : [];
  if (tracks.length > 0) {
    tracks.sort((a, b) => rankCaptionTrack(b) - rankCaptionTrack(a));
    for (const tr of tracks.slice(0, 3)) {
      try {
        const sep = tr.baseUrl.includes('?') ? '&' : '?';
        const json3Url = tr.baseUrl.includes('fmt=') ? tr.baseUrl : `${tr.baseUrl}${sep}fmt=json3`;
        const body = await fetchTextWithTimeout(json3Url, 6500);
        let verses = [];
        if (body.trim().startsWith('{')) {
          verses = parseJson3Captions(body);
        } else {
          verses = parseXmlOrVttCaptions(body);
        }
        if (verses.length >= 3) {
          return {
            ok: true,
            source: 'youtube-captions',
            isAutoGenerated: tr.kind === 'asr',
            lang: tr.languageCode || 'es',
            syncedVerses: verses,
            plainLyrics: verses.map((v) => v.text).join('\n'),
          };
        }
      } catch {
        // Try raw URL (XML/VTT)
        try {
          const rawBody = await fetchTextWithTimeout(tr.baseUrl, 6500);
          const verses = parseXmlOrVttCaptions(rawBody);
          if (verses.length >= 3) {
            return {
              ok: true,
              source: 'youtube-captions',
              isAutoGenerated: tr.kind === 'asr',
              lang: tr.languageCode || 'es',
              syncedVerses: verses,
              plainLyrics: verses.map((v) => v.text).join('\n'),
            };
          }
        } catch {
          // Try next track
        }
      }
    }
  }

  // Fallback: extract embedded lyrics directly from video description
  const descLyrics = detail && detail.shortDescription ? extractLyricsFromDescription(detail.shortDescription) : '';
  if (descLyrics) {
    return {
      ok: true,
      source: 'youtube-description',
      isAutoGenerated: false,
      lang: '',
      syncedVerses: [],
      plainLyrics: descLyrics,
    };
  }

  return null;
}

function proxyAudioStream(req, res, audioInfo, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) {
      reject(new Error('Too many redirects from upstream audio stream'));
      return;
    }

    let parsed;
    try {
      parsed = new URL(audioInfo.streamUrl);
    } catch (err) {
      reject(err);
      return;
    }

    const client = parsed.protocol === 'http:' ? http : https;
    const reqHeaders = {
      'User-Agent':
        (audioInfo.headers && audioInfo.headers['User-Agent']) ||
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept': '*/*',
    };

    if (req.headers.range) {
      reqHeaders['Range'] = req.headers.range;
    }

    const upstreamReq = client.request(
      parsed,
      {
        method: req.method === 'HEAD' ? 'HEAD' : 'GET',
        headers: reqHeaders,
        timeout: 18000,
      },
      (upstreamRes) => {
        const status = upstreamRes.statusCode || 502;
        if ([301, 302, 303, 307, 308].includes(status) && upstreamRes.headers.location) {
          upstreamRes.resume();
          const nextUrl = new URL(upstreamRes.headers.location, parsed).toString();
          proxyAudioStream(req, res, { ...audioInfo, streamUrl: nextUrl }, redirectCount + 1)
            .then(resolve)
            .catch(reject);
          return;
        }

        if (status >= 400) {
          upstreamRes.resume();
          reject(new Error(`Upstream audio returned HTTP ${status}`));
          return;
        }

        const outHeaders = setNoCacheHeaders({
          'Content-Type': upstreamRes.headers['content-type'] || audioInfo.mimeType || 'audio/mp4',
          'Accept-Ranges': upstreamRes.headers['accept-ranges'] || 'bytes',
          'X-Audio-Source': audioInfo.source || 'youtube',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Allow-Headers': 'Range, Content-Type',
          'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, X-Audio-Source',
        });

        const len = upstreamRes.headers['content-length'] || (audioInfo.contentLength > 0 ? String(audioInfo.contentLength) : '');
        if (len) {
          outHeaders['Content-Length'] = len;
        }
        if (upstreamRes.headers['content-range']) {
          outHeaders['Content-Range'] = upstreamRes.headers['content-range'];
        }

        res.writeHead(status, outHeaders);
        if (req.method === 'HEAD') {
          upstreamRes.resume();
          res.end();
          resolve();
          return;
        }

        upstreamRes.pipe(res);
        upstreamRes.on('end', resolve);
        upstreamRes.on('error', (err) => {
          if (!res.headersSent) reject(err);
          else res.destroy(err);
        });
      }
    );

    upstreamReq.on('timeout', () => {
      upstreamReq.destroy(new Error('Upstream audio stream timed out'));
    });

    upstreamReq.on('error', reject);

    req.on('close', () => {
      if (!upstreamReq.destroyed) upstreamReq.destroy();
    });

    upstreamReq.end();
  });
}

async function handleYtInfo(req, res, requestUrl) {
  const rawUrl = requestUrl.searchParams.get('url') || requestUrl.searchParams.get('v') || '';
  const id = extractYouTubeId(rawUrl);
  if (!id) {
    sendJson(res, 400, { ok: false, error: 'Invalid or missing YouTube url parameter.' });
    return;
  }

  const info = await resolveYouTubeInfo(id);
  if (!info) {
    sendJson(res, 502, {
      ok: false,
      error: 'Unable to fetch YouTube video metadata.',
    });
    return;
  }

  sendJson(res, 200, info);
}

async function handleYtAudio(req, res, requestUrl) {
  const rawUrl = requestUrl.searchParams.get('url') || requestUrl.searchParams.get('v') || '';
  const id = extractYouTubeId(rawUrl);
  if (!id) {
    sendJson(res, 400, { ok: false, error: 'Invalid or missing YouTube url parameter.' });
    return;
  }

  const triedSources = new Set();
  let lastErr = null;

  for (let attempt = 0; attempt < 4; attempt++) {
    const audio = await resolveYouTubeAudio(id, {
      forceRefresh: attempt > 0,
      skipSources: triedSources,
    });
    if (!audio) break;

    try {
      await proxyAudioStream(req, res, audio);
      return;
    } catch (err) {
      lastErr = err;
      triedSources.add(audio.source);
      if (res.headersSent) return;
    }
  }

  if (!res.headersSent) {
    sendJson(res, 502, {
      ok: false,
      error: (lastErr && lastErr.message) || 'Unable to stream full YouTube audio from available resolvers.',
    });
  }
}

async function handleYtCaptions(req, res, requestUrl) {
  const rawUrl = requestUrl.searchParams.get('url') || requestUrl.searchParams.get('v') || '';
  const id = extractYouTubeId(rawUrl);
  if (!id) {
    sendJson(res, 400, { ok: false, error: 'Invalid or missing YouTube url parameter.' });
    return;
  }

  const result = await resolveYouTubeCaptionsAndDesc(id);
  if (!result) {
    sendJson(res, 404, { ok: false, error: 'No captions or description lyrics found for this YouTube video.' });
    return;
  }
  sendJson(res, 200, result);
}

function serveStaticFile(req, res, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, setNoCacheHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
    res.end('Bad Request');
    return;
  }

  if (decodedPath === '/') decodedPath = '/index.html';
  const relativePath = decodedPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(ROOT_DIR, relativePath);

  if (resolvedPath !== ROOT_DIR && !resolvedPath.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403, setNoCacheHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
    res.end('Forbidden');
    return;
  }

  fs.stat(resolvedPath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.writeHead(404, setNoCacheHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
      res.end('Not Found');
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, setNoCacheHeaders({
      'Content-Type': contentType,
      'Content-Length': stats.size,
    }));

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(resolvedPath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, setNoCacheHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  });
}

function normalizeTextSimple(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function resolveCanonicalTrackItunes(title, artist) {
  const q = `${title} ${artist}`.trim();
  if (!q) return null;
  try {
    const data = await fetchJsonWithTimeout(
      `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=4`,
      4500
    );
    const list = Array.isArray(data && data.results) ? data.results : [];
    if (list.length === 0) return null;
    const normTitle = normalizeTextSimple(title);
    const best =
      list.find((it) => {
        const nt = normalizeTextSimple(it.trackName || '');
        return nt && normTitle && (nt.includes(normTitle) || normTitle.includes(nt));
      }) || list[0];
    if (!best || !best.trackName) return null;
    return {
      title: String(best.trackName).replace(/\([^)]*(feat\.?|ft\.?|remaster|live|version)[^)]*\)/gi, '').trim(),
      artist: String(best.artistName || '').split(/\s*(?:,|&|feat\.?|ft\.)\s*/i)[0].trim(),
      duration: best.trackTimeMillis ? Math.round(best.trackTimeMillis / 1000) : 0,
    };
  } catch {
    return null;
  }
}

async function handleLyricsProxy(req, res, requestUrl) {
  const title = (requestUrl.searchParams.get('title') || '').trim();
  const artist = (requestUrl.searchParams.get('artist') || '').trim();
  const duration = Number(requestUrl.searchParams.get('duration')) || 0;
  if (!title && !artist) {
    sendJson(res, 400, { ok: false, error: 'Missing title or artist parameter.' });
    return;
  }

  const pickBest = (list, targetTitle, targetArtist) => {
    if (!Array.isArray(list) || list.length === 0) return null;
    const withLyrics = list.filter((x) => x && (x.syncedLyrics || x.plainLyrics));
    if (withLyrics.length === 0) return null;
    const nt = normalizeTextSimple(targetTitle);
    const na = normalizeTextSimple(targetArtist);
    withLyrics.sort((a, b) => {
      const score = (x) => {
        let s = x.syncedLyrics ? 120 : 15;
        const xt = normalizeTextSimple(x.trackName || x.name || '');
        const xa = normalizeTextSimple(x.artistName || '');
        if (nt && xt === nt) s += 55;
        else if (nt && xt && (xt.includes(nt) || nt.includes(xt))) s += 30;
        if (na && xa === na) s += 40;
        else if (na && xa && (xa.includes(na) || na.includes(xa))) s += 22;
        if (duration > 35 && x.duration) {
          const diff = Math.abs(x.duration - duration);
          s += diff <= 4 ? 45 : diff <= 12 ? 15 : -Math.min(40, diff);
        }
        return s;
      };
      return score(b) - score(a);
    });
    return withLyrics[0];
  };

  const searchPairs = [{ title, artist }];
  // Swapped pair handles YouTube titles ordered "Song - Artist"
  if (title && artist && title.toLowerCase() !== artist.toLowerCase()) {
    searchPairs.push({ title: artist, artist: title });
  }
  const strippedTitle = title.replace(/\s*[:\-–—]\s*.+$/, '').trim();
  if (strippedTitle && strippedTitle !== title && strippedTitle.length >= 3) {
    searchPairs.push({ title: strippedTitle, artist });
  }

  let bestPlain = null;
  const runLrclibSearch = async (t, a) => {
    const urls = [];
    if (t && a) {
      urls.push(`https://lrclib.net/api/search?track_name=${encodeURIComponent(t)}&artist_name=${encodeURIComponent(a)}`);
      urls.push(`https://lrclib.net/api/search?q=${encodeURIComponent(`${t} ${a}`)}`);
    } else if (t) {
      urls.push(`https://lrclib.net/api/search?q=${encodeURIComponent(t)}`);
    }
    for (const url of urls) {
      try {
        const data = await fetchJsonWithTimeout(url, 5500);
        const best = pickBest(Array.isArray(data) ? data : (data ? [data] : []), t, a);
        if (best && best.syncedLyrics) return best;
        if (best && best.plainLyrics && !bestPlain) bestPlain = best;
      } catch {
        // Continue
      }
    }
    return null;
  };

  for (const pair of searchPairs) {
    const hit = await runLrclibSearch(pair.title, pair.artist);
    if (hit && hit.syncedLyrics) {
      sendJson(res, 200, {
        ok: true,
        source: 'lrclib-proxy',
        syncedLyrics: hit.syncedLyrics,
        plainLyrics: hit.plainLyrics || '',
        duration: Number(hit.duration) || 0,
      });
      return;
    }
  }

  // Title-only fallback on LRCLIB (catches mismatched YouTube channel names!)
  if (title && title.length >= 3) {
    const titleHit = await runLrclibSearch(title, '');
    if (titleHit && titleHit.syncedLyrics) {
      sendJson(res, 200, {
        ok: true,
        source: 'lrclib-proxy',
        syncedLyrics: titleHit.syncedLyrics,
        plainLyrics: titleHit.plainLyrics || '',
        duration: Number(titleHit.duration) || 0,
      });
      return;
    }
  }

  // iTunes Canonical Metadata Normalization -> re-try LRCLIB synced before falling back to plain
  const canonical = await resolveCanonicalTrackItunes(title, artist);
  if (canonical && (canonical.title !== title || canonical.artist !== artist)) {
    const canonHit = await runLrclibSearch(canonical.title, canonical.artist);
    if (canonHit && canonHit.syncedLyrics) {
      sendJson(res, 200, {
        ok: true,
        source: 'lrclib-canonical',
        syncedLyrics: canonHit.syncedLyrics,
        plainLyrics: canonHit.plainLyrics || '',
        duration: Number(canonHit.duration) || canonical.duration || 0,
      });
      return;
    }
    searchPairs.push({ title: canonical.title, artist: canonical.artist });
  }

  if (bestPlain) {
    sendJson(res, 200, {
      ok: true,
      source: 'lrclib-proxy',
      syncedLyrics: '',
      plainLyrics: bestPlain.plainLyrics,
      duration: Number(bestPlain.duration) || 0,
    });
    return;
  }

  // Plain Lyrics Fallbacks: lyrics.ovh + lyrist
  for (const pair of searchPairs) {
    if (!pair.artist || !pair.title) continue;
    try {
      const ovh = await fetchJsonWithTimeout(
        `https://api.lyrics.ovh/v1/${encodeURIComponent(pair.artist)}/${encodeURIComponent(pair.title)}`,
        4800
      );
      if (ovh && ovh.lyrics && ovh.lyrics.trim()) {
        sendJson(res, 200, {
          ok: true,
          source: 'lyrics.ovh-proxy',
          syncedLyrics: '',
          plainLyrics: ovh.lyrics,
          duration: 0,
        });
        return;
      }
    } catch {
      // Ignore
    }
    try {
      const lyr = await fetchJsonWithTimeout(
        `https://lyrist.vercel.app/api/${encodeURIComponent(pair.title)}/${encodeURIComponent(pair.artist)}`,
        4200
      );
      if (lyr && lyr.lyrics && lyr.lyrics.trim()) {
        sendJson(res, 200, {
          ok: true,
          source: 'lyrist-proxy',
          syncedLyrics: '',
          plainLyrics: lyr.lyrics,
          duration: 0,
        });
        return;
      }
    } catch {
      // Ignore
    }
  }

  sendJson(res, 404, { ok: false, error: 'Lyrics not found.' });
}

// --- FULL-TRACK YOUTUBE SEARCH (/api/yt-search) ---
function parseLengthTextToSec(lenStr) {
  const s = String(lenStr || '').trim();
  if (!s) return 0;
  if (/^\d+$/.test(s)) return Number(s) || 0;
  const parts = s.split(':').map((p) => parseInt(p, 10));
  if (parts.some((n) => !isFinite(n) || n < 0)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function getRunsText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (typeof node.simpleText === 'string') return node.simpleText;
  if (Array.isArray(node.runs)) return node.runs.map((r) => (r && r.text) || '').join('');
  return '';
}

function collectYouTubeVideoRenderers(rootObj, out = [], depth = 0) {
  if (!rootObj || typeof rootObj !== 'object' || depth > 14 || out.length >= 20) return out;
  if (rootObj.videoRenderer && rootObj.videoRenderer.videoId) {
    const vr = rootObj.videoRenderer;
    const dur = parseLengthTextToSec(getRunsText(vr.lengthText));
    out.push({
      id: String(vr.videoId),
      title: getRunsText(vr.title),
      author: getRunsText(vr.ownerText) || getRunsText(vr.longBylineText) || '',
      duration: dur,
      thumbnail: `https://i.ytimg.com/vi/${vr.videoId}/hqdefault.jpg`,
    });
    return out;
  }
  if (Array.isArray(rootObj)) {
    for (let i = 0; i < rootObj.length && out.length < 20; i++) {
      collectYouTubeVideoRenderers(rootObj[i], out, depth + 1);
    }
  } else {
    for (const val of Object.values(rootObj)) {
      if (val && typeof val === 'object') {
        collectYouTubeVideoRenderers(val, out, depth + 1);
        if (out.length >= 20) break;
      }
    }
  }
  return out;
}

function scoreYouTubeSearchCandidate(item, targetTitle, targetArtist, expectedDurationSec, rawQuery) {
  if (!item || !item.id) return -Infinity;
  const dur = Number(item.duration) || 0;
  // Filter out shorts (<35s), livestreams (0s), and 1-hour mixes (>14 min)
  if (dur > 0 && (dur < 35 || dur > 840)) return -1000;

  let score = dur >= 60 ? 30 : 0;
  const normTitle = normalizeTextSimple(item.title || '');
  const normAuthor = normalizeTextSimple(item.author || '');
  const normTargetTitle = normalizeTextSimple(targetTitle || '');
  const normTargetArtist = normalizeTextSimple(targetArtist || '');
  const normQ = normalizeTextSimple(rawQuery || `${targetTitle} ${targetArtist}`);

  if (normTargetTitle) {
    if (normTitle.includes(normTargetTitle)) {
      score += 55;
    } else {
      const words = normTargetTitle.split(' ').filter((w) => w.length > 1);
      if (words.length > 0) {
        const hits = words.filter((w) => normTitle.includes(w)).length;
        score += Math.round((hits / words.length) * 40);
      }
    }
  }

  if (normTargetArtist) {
    if (normAuthor.includes(normTargetArtist) || normTitle.includes(normTargetArtist)) {
      score += 42;
    } else {
      const aWords = normTargetArtist.split(' ').filter((w) => w.length > 1);
      if (aWords.length > 0) {
        const hits = aWords.filter((w) => normAuthor.includes(w) || normTitle.includes(w)).length;
        score += Math.round((hits / aWords.length) * 30);
      }
    }
  }

  // Prefer official audio / Topic / VEVO / Official Video
  if (/-\s*topic$/i.test(item.author || '')) score += 30;
  if (/\b(official\s+audio|audio\s+oficial)\b/i.test(item.title || '')) score += 26;
  if (/\bvevo\b/i.test(item.author || '')) score += 20;
  if (/\b(official\s+(?:music\s+)?video|video\s+oficial)\b/i.test(item.title || '')) score += 14;

  // Penalize covers / karaoke / tutorials / remixes unless requested in query
  const badVariants = ['karaoke', 'instrumental', 'cover', 'tutorial', 'reaction', 'reaccion', 'slowed', 'reverb', 'sped up', 'nightcore', '8d', '1 hour', '1 hora', 'remix', 'mashup', 'parodia', 'en vivo', 'live'];
  for (const kw of badVariants) {
    if (normTitle.includes(kw) && !normQ.includes(kw)) {
      score -= (kw === 'en vivo' || kw === 'live') ? 18 : 42;
    }
  }

  // Strong bonus for matching expected full-song duration from iTunes catalog
  const expDur = Number(expectedDurationSec) || 0;
  if (expDur > 45 && dur > 0) {
    const diff = Math.abs(dur - expDur);
    if (diff <= 5) score += 60;
    else if (diff <= 12) score += 40;
    else if (diff <= 25) score += 18;
    else if (diff > 90) score -= 35;
  }

  return score;
}

async function searchYouTubeInnerTube(query) {
  const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    signal: AbortSignal.timeout(7500),
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept': 'application/json',
      'Accept-Language': 'es-419,es;q=0.9,en;q=0.8',
    },
    body: JSON.stringify({
      query,
      context: {
        client: {
          clientName: 'WEB',
          clientVersion: '2.20250301.00.00',
          hl: 'es',
          gl: 'US',
        },
      },
    }),
  });
  if (!res.ok) throw new Error(`InnerTube search HTTP ${res.status}`);
  const data = await res.json();
  return collectYouTubeVideoRenderers(data);
}

async function searchYouTubeHtml(query) {
  const html = await fetchTextWithTimeout(
    `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=es`,
    8000
  );
  const initData =
    extractJsonObjectAfter(html, 'var ytInitialData =') ||
    extractJsonObjectAfter(html, 'ytInitialData =');
  if (!initData) return [];
  return collectYouTubeVideoRenderers(initData);
}

async function searchYouTubePiped(query) {
  for (const base of PIPED_INSTANCES) {
    try {
      const data = await fetchJsonWithTimeout(`${base}/search?q=${encodeURIComponent(query)}&filter=music_songs`, 5500);
      const items = Array.isArray(data && data.items) ? data.items : [];
      const mapped = items
        .map((it) => {
          const id = extractYouTubeId(it && it.url ? `https://youtube.com${it.url}` : '');
          if (!id) return null;
          return {
            id,
            title: it.title || '',
            author: it.uploaderName || '',
            duration: Number(it.duration) || 0,
            thumbnail: it.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          };
        })
        .filter(Boolean);
      if (mapped.length > 0) return mapped;
    } catch {
      // Next instance
    }
  }
  return [];
}

async function searchYouTubeInvidious(query) {
  for (const base of INVIDIOUS_INSTANCES) {
    try {
      const list = await fetchJsonWithTimeout(`${base}/api/v1/search?q=${encodeURIComponent(query)}&type=video`, 5500);
      if (!Array.isArray(list) || list.length === 0) continue;
      const mapped = list
        .filter((it) => it && it.videoId)
        .slice(0, 12)
        .map((it) => ({
          id: String(it.videoId),
          title: it.title || '',
          author: it.author || '',
          duration: Number(it.lengthSeconds) || 0,
          thumbnail: `https://i.ytimg.com/vi/${it.videoId}/hqdefault.jpg`,
        }));
      if (mapped.length > 0) return mapped;
    } catch {
      // Next instance
    }
  }
  return [];
}

async function resolveYouTubeSearch(query, title, artist, expectedDurationSec) {
  const cacheKey = `${normalizeTextSimple(query)}|${Math.round(Number(expectedDurationSec) || 0)}`;
  const cached = getCached(searchCache, cacheKey);
  if (cached) return cached;

  const searchers = [
    { name: 'innertube-search', fn: searchYouTubeInnerTube },
    { name: 'yt-html-search', fn: searchYouTubeHtml },
    { name: 'piped-search', fn: searchYouTubePiped },
    { name: 'invidious-search', fn: searchYouTubeInvidious },
  ];

  for (const s of searchers) {
    try {
      const candidates = await s.fn(query);
      if (!Array.isArray(candidates) || candidates.length === 0) continue;
      const ranked = candidates
        .map((c) => ({
          item: c,
          score: scoreYouTubeSearchCandidate(c, title, artist, expectedDurationSec, query),
        }))
        .filter((r) => r.score > -500)
        .sort((a, b) => b.score - a.score);

      if (ranked.length > 0) {
        const best = ranked[0].item;
        const result = {
          ok: true,
          id: best.id,
          title: best.title,
          author: best.author,
          duration: best.duration,
          thumbnail: best.thumbnail,
          url: canonicalYouTubeUrl(best.id),
          source: s.name,
        };
        setCached(searchCache, cacheKey, result);
        return result;
      }
    } catch {
      // Try next searcher
    }
  }
  return null;
}

async function handleYtSearch(req, res, requestUrl) {
  const title = (requestUrl.searchParams.get('title') || '').trim();
  const artist = (requestUrl.searchParams.get('artist') || '').trim();
  const rawQ = (requestUrl.searchParams.get('q') || '').trim();
  const duration = Number(requestUrl.searchParams.get('duration')) || 0;
  if (!rawQ && !title && !artist) {
    sendJson(res, 400, { ok: false, error: 'Missing q, title, or artist parameter.' });
    return;
  }
  const query = rawQ || `${artist} ${title} official audio`.trim();

  const found = await resolveYouTubeSearch(query, title || rawQ, artist, duration);
  if (!found) {
    sendJson(res, 404, { ok: false, error: 'No matching full YouTube track found.' });
    return;
  }
  sendJson(res, 200, found);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, setNoCacheHeaders({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Range',
    }));
    res.end();
    return;
  }

  let requestUrl;
  try {
    requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  } catch {
    sendJson(res, 400, { ok: false, error: 'Malformed request URL.' });
    return;
  }

  if (requestUrl.pathname === '/api/yt-info') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
      return;
    }
    await handleYtInfo(req, res, requestUrl);
    return;
  }

  if (requestUrl.pathname === '/api/yt-audio') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
      return;
    }
    await handleYtAudio(req, res, requestUrl);
    return;
  }

  if (requestUrl.pathname === '/api/yt-captions') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
      return;
    }
    await handleYtCaptions(req, res, requestUrl);
    return;
  }

  if (requestUrl.pathname === '/api/yt-search') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
      return;
    }
    await handleYtSearch(req, res, requestUrl);
    return;
  }

  if (requestUrl.pathname === '/api/lyrics') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
      return;
    }
    await handleLyricsProxy(req, res, requestUrl);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, setNoCacheHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
    res.end('Method Not Allowed');
    return;
  }

  serveStaticFile(req, res, requestUrl.pathname);
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`Code Lyrics Studio server listening on http://localhost:${PORT}`);
  });
}

module.exports = {
  extractYouTubeId,
  extractJsonObjectAfter,
  parseJson3Captions,
  parseXmlOrVttCaptions,
  extractLyricsFromDescription,
  mergeCaptionEventsIntoVerses,
  cleanCaptionLineText,
  parseLengthTextToSec,
  collectYouTubeVideoRenderers,
  scoreYouTubeSearchCandidate,
};
