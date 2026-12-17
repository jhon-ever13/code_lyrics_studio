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
];

const INVIDIOUS_INSTANCES = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://yewtu.be',
  'https://invidious.jing.rocks',
];

const CACHE_TTL_MS = 5 * 60 * 1000;
const infoCache = new Map();
const audioCache = new Map();

let ytDlpChecked = false;
let ytDlpAvailable = false;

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
    execFile(cmd, args, { timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = stderr;
        reject(err);
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

async function hasYtDlp() {
  if (ytDlpChecked) return ytDlpAvailable;
  ytDlpChecked = true;
  try {
    await runExecFile('yt-dlp', ['--version'], 3000);
    ytDlpAvailable = true;
  } catch {
    ytDlpAvailable = false;
  }
  return ytDlpAvailable;
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent': 'CodeLyricsStudio/2.0 (+http://localhost:8080)',
      'Accept': 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return res.json();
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
    mimeType: best.mimeType || 'audio/mp4',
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

function extToAudioMime(ext) {
  const e = String(ext || '').toLowerCase();
  if (e === 'm4a' || e === 'mp4') return 'audio/mp4';
  if (e === 'webm') return 'audio/webm';
  if (e === 'mp3') return 'audio/mpeg';
  if (e === 'ogg' || e === 'opus') return 'audio/ogg';
  return 'audio/mp4';
}

async function resolveWithYtDlp(id) {
  if (!(await hasYtDlp())) return null;
  const url = canonicalYouTubeUrl(id);
  const { stdout } = await runExecFile(
    'yt-dlp',
    [
      '--dump-single-json',
      '--no-playlist',
      '--no-warnings',
      '-f',
      'bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio',
      url,
    ],
    15000
  );
  const data = JSON.parse(stdout);
  const info = {
    ok: true,
    id: data.id || id,
    title: data.title || `YouTube (${id})`,
    author: data.uploader || data.channel || data.artist || 'YouTube',
    duration: Number(data.duration) || 0,
    thumbnail: data.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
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
  return { info, audio };
}

async function resolveWithPiped(id) {
  for (const base of PIPED_INSTANCES) {
    try {
      const data = await fetchJsonWithTimeout(`${base}/streams/${id}`, 7000);
      if (!data || data.error) continue;
      const info = {
        ok: true,
        id,
        title: data.title || `YouTube (${id})`,
        author: data.uploader || 'YouTube',
        duration: Number(data.duration) || 0,
        thumbnail: data.thumbnailUrl || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        source: 'piped',
      };
      const audio = pickBestAudioStreamFromPiped(data.audioStreams);
      return { info, audio };
    } catch {
      // Try next instance
    }
  }
  return null;
}

async function resolveWithInvidious(id) {
  for (const base of INVIDIOUS_INSTANCES) {
    try {
      const data = await fetchJsonWithTimeout(`${base}/api/v1/videos/${id}`, 7000);
      if (!data || data.error) continue;
      const thumb =
        Array.isArray(data.videoThumbnails) && data.videoThumbnails.length > 0
          ? data.videoThumbnails[0].url
          : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      const info = {
        ok: true,
        id,
        title: data.title || `YouTube (${id})`,
        author: data.author || 'YouTube',
        duration: Number(data.lengthSeconds) || 0,
        thumbnail: thumb,
        source: 'invidious',
      };
      const audio = pickBestAudioStreamFromInvidious(data.adaptiveFormats);
      return { info, audio };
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
      source: 'oembed',
    },
    audio: null,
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

async function resolveYouTubeInfo(id) {
  const cached = getCached(infoCache, id);
  if (cached) return cached;

  const resolvers = [resolveWithYtDlp, resolveWithPiped, resolveWithInvidious, resolveWithOEmbed];
  for (const fn of resolvers) {
    try {
      const result = await fn(id);
      if (result && result.info) {
        setCached(infoCache, id, result.info);
        if (result.audio) setCached(audioCache, id, result.audio);
        return result.info;
      }
    } catch {
      // Fall through to next resolver
    }
  }
  return null;
}

async function resolveYouTubeAudio(id, forceRefresh = false) {
  if (!forceRefresh) {
    const cached = getCached(audioCache, id);
    if (cached) return cached;
  } else {
    audioCache.delete(id);
  }

  const resolvers = [resolveWithYtDlp, resolveWithPiped, resolveWithInvidious];
  for (const fn of resolvers) {
    try {
      const result = await fn(id);
      if (result && result.info) setCached(infoCache, id, result.info);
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
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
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
        timeout: 15000,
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
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Allow-Headers': 'Range, Content-Type',
          'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
        });

        if (upstreamRes.headers['content-length']) {
          outHeaders['Content-Length'] = upstreamRes.headers['content-length'];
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
      error: 'Unable to fetch YouTube video metadata (yt-dlp, Piped, Invidious, and oEmbed all failed).',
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

  let audio = await resolveYouTubeAudio(id, false);
  if (!audio) {
    sendJson(res, 502, {
      ok: false,
      error: 'Unable to resolve YouTube audio stream (yt-dlp unavailable and public Piped/Invidious instances failed).',
    });
    return;
  }

  try {
    await proxyAudioStream(req, res, audio);
  } catch (err) {
    // Cached stream URL may have expired; refresh once before failing
    if (!res.headersSent) {
      const refreshed = await resolveYouTubeAudio(id, true);
      if (refreshed) {
        try {
          await proxyAudioStream(req, res, refreshed);
          return;
        } catch (retryErr) {
          if (!res.headersSent) {
            sendJson(res, 502, { ok: false, error: retryErr.message || 'Failed to stream YouTube audio.' });
          }
          return;
        }
      }
      sendJson(res, 502, { ok: false, error: err.message || 'Failed to stream YouTube audio.' });
    }
  }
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

async function handleLyricsProxy(req, res, requestUrl) {
  const title = (requestUrl.searchParams.get('title') || '').trim();
  const artist = (requestUrl.searchParams.get('artist') || '').trim();
  const duration = Number(requestUrl.searchParams.get('duration')) || 0;
  if (!title && !artist) {
    sendJson(res, 400, { ok: false, error: 'Missing title or artist parameter.' });
    return;
  }

  const pickBest = (list) => {
    if (!Array.isArray(list) || list.length === 0) return null;
    const withLyrics = list.filter(x => x && (x.syncedLyrics || x.plainLyrics));
    if (withLyrics.length === 0) return null;
    withLyrics.sort((a, b) => {
      const sA = (a.syncedLyrics ? 100 : 0) - (duration > 35 && a.duration ? Math.abs(a.duration - duration) : 0);
      const sB = (b.syncedLyrics ? 100 : 0) - (duration > 35 && b.duration ? Math.abs(b.duration - duration) : 0);
      return sB - sA;
    });
    return withLyrics[0];
  };

  const candidates = [];
  if (title && artist) {
    candidates.push(`https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`);
    candidates.push(`https://lrclib.net/api/search?q=${encodeURIComponent(`${title} ${artist}`)}`);
  }
  if (title) {
    candidates.push(`https://lrclib.net/api/search?q=${encodeURIComponent(title)}`);
  }

  let bestPlain = null;
  for (const url of candidates) {
    try {
      const data = await fetchJsonWithTimeout(url, 6000);
      const best = pickBest(Array.isArray(data) ? data : (data ? [data] : []));
      if (best && best.syncedLyrics) {
        sendJson(res, 200, {
          ok: true,
          source: 'lrclib-proxy',
          syncedLyrics: best.syncedLyrics,
          plainLyrics: best.plainLyrics || '',
          duration: Number(best.duration) || 0,
        });
        return;
      }
      if (best && best.plainLyrics && !bestPlain) bestPlain = best;
    } catch {
      // Try next candidate
    }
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

  if (artist && title) {
    try {
      const ovh = await fetchJsonWithTimeout(
        `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`,
        5500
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
  }

  sendJson(res, 404, { ok: false, error: 'Lyrics not found.' });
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

server.listen(PORT, HOST, () => {
  console.log(`Code Lyrics Studio server listening on http://localhost:${PORT}`);
});
