(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  // --- YOUTUBE URL PARSER ---
  function extractYouTubeId(url) {
    if (!url) return null;
    const clean = String(url).trim();
    const patterns = [
      /(?:(?:www\.|m\.|music\.)?youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/|(?:www\.|m\.)?youtube(?:-nocookie)?\.com\/(?:embed|shorts|live|v)\/)([A-Za-z0-9_-]{11})/,
      /^([A-Za-z0-9_-]{11})$/
    ];
    for (const rx of patterns) {
      const m = clean.match(rx);
      if (m && m[1]) return m[1];
    }
    return null;
  }

  let ytMessageListenerBound = false;

  function formatDurationShort(sec) {
    const safe = Math.max(0, Math.round(Number(sec) || 0));
    const mins = Math.floor(safe / 60);
    const rem = String(safe % 60).padStart(2, '0');
    return mins + ':' + rem;
  }

  function formatBytesShort(bytes) {
    const b = Number(bytes) || 0;
    if (b >= 1024 * 1024) return (b / (1024 * 1024)).toFixed(1) + ' MB';
    if (b >= 1024) return Math.round(b / 1024) + ' KB';
    return b + ' B';
  }

  function setAudioLoadProgress(pct, text, visible) {
    const d = CLS.dom || {};
    if (!d.ytLoadProgressWrap) return;
    if (visible === false) {
      d.ytLoadProgressWrap.classList.add('hidden');
      d.ytLoadProgressWrap.classList.remove('flex');
      return;
    }
    d.ytLoadProgressWrap.classList.remove('hidden');
    d.ytLoadProgressWrap.classList.add('flex');
    const safePct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    if (d.ytLoadProgressBar) d.ytLoadProgressBar.style.width = safePct + '%';
    if (d.ytLoadProgressPct) d.ytLoadProgressPct.textContent = safePct + '%';
    if (d.ytLoadProgressText && text) d.ytLoadProgressText.textContent = text;
  }

  function updateAudioFullStatus(metaText) {
    const d = CLS.dom || {};
    if (d.audioLoadMeta && metaText !== undefined) {
      d.audioLoadMeta.textContent = metaText;
    }
  }

  function setLyricsSourceBadge(label, tone) {
    const badge = CLS.dom && CLS.dom.lyricsSourceBadge;
    if (!badge) return;
    if (!label) {
      badge.classList.add('hidden');
      badge.textContent = '';
      return;
    }
    badge.classList.remove('hidden');
    badge.textContent = label;
    badge.className = 'text-[10px] font-code px-2 py-0.5 rounded-full border truncate max-w-[190px] ';
    if (tone === 'ok') {
      badge.className += 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200';
    } else if (tone === 'yt') {
      badge.className += 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200';
    } else if (tone === 'warn') {
      badge.className += 'bg-amber-500/15 border-amber-400/40 text-amber-200';
    } else {
      badge.className += 'bg-indigo-500/15 border-indigo-400/35 text-indigo-200';
    }
  }

  function setYtStatus(text, tone) {
    const badge = CLS.dom.ytStatusBadge;
    if (!badge) return;
    badge.textContent = text;
    badge.className = 'text-[10px] px-2 py-0.5 rounded-full border ';
    if (tone === 'ok') {
      badge.className += 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200';
    } else if (tone === 'warn') {
      badge.className += 'bg-amber-500/15 border-amber-500/35 text-amber-200';
    } else if (tone === 'error') {
      badge.className += 'bg-rose-500/15 border-rose-500/35 text-rose-200';
    } else if (tone === 'loading') {
      badge.className += 'bg-indigo-500/15 border-indigo-500/35 text-indigo-200';
    } else {
      badge.className += 'bg-white/5 border-white/10 text-zinc-400';
    }
  }

  function applyAudioRangeBounds(totalDurSec, resetToFull) {
    const d = CLS.dom;
    const state = CLS.state;
    const safeDur = Math.max(5, Number(totalDurSec) || 30);
    state.audioDurationSec = safeDur;

    const maxStart = Math.max(0, Math.floor((safeDur - 2) * 2) / 2);
    const maxEnd = Math.max(5, Math.ceil(safeDur * 2) / 2);
    if (d.audioStartRange) d.audioStartRange.max = String(maxStart);
    if (d.audioEndRange) d.audioEndRange.max = String(maxEnd);

    if (resetToFull) {
      const almostFull = safeDur > 6 ? Number((safeDur - 0.5).toFixed(1)) : Number(safeDur.toFixed(1));
      state.audioStartSec = 0;
      state.audioEndSec = almostFull;
      if (d.audioStartRange) d.audioStartRange.value = '0';
      if (d.audioStartVal) d.audioStartVal.textContent = '0:00 (0s)';
      if (d.audioEndRange) d.audioEndRange.value = String(almostFull);
      if (d.audioEndVal) d.audioEndVal.textContent = formatDurationShort(almostFull) + ' (' + Math.round(almostFull) + 's)';
    }

    if (typeof CLS.updateMinuteRangeInputs === 'function') {
      CLS.updateMinuteRangeInputs();
    }
  }

  function buildGenreHint() {
    const seen = new Set();
    const parts = [];
    for (let i = 0; i < arguments.length; i++) {
      const val = arguments[i];
      if (val !== null && val !== undefined) {
        const cleaned = String(val).trim().toLowerCase().replace(/\s+/g, ' ');
        if (cleaned && !seen.has(cleaned)) {
          seen.add(cleaned);
          parts.push(cleaned);
        }
      }
    }
    return parts.join(' ').trim();
  }

  async function fetchWithTimeout(url, options, timeoutMs) {
    const ms = Number(timeoutMs) || 5500;
    if (typeof AbortController === 'undefined') {
      return fetch(url, options);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const merged = Object.assign({}, options || {}, { signal: ctrl.signal });
      return await fetch(url, merged);
    } finally {
      clearTimeout(timer);
    }
  }

  function cleanTrackTitleForLyrics(rawTitle) {
    return String(rawTitle || '')
      .replace(/\.(mp3|wav|m4a|ogg|flac|aac|webm)$/i, '')
      .replace(/_/g, ' ')
      .replace(/#\S+/g, '')
      .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '')
      .replace(/\|.+$/g, '')
      .replace(/\/\/.+$/g, '')
      .replace(/\[[^\]]*(official|oficial|video|audio|lyrics|letra|hd|4k|hq|full|visualizer|remaster|live|vivo|remix|version|versión|topic|mv|clip|sub|español|prod\.?|20\d\d|19\d\d)[^\]]*\]/gi, '')
      .replace(/\([^)]*(official|oficial|video|audio|lyrics|letra|hd|4k|hq|full|visualizer|remaster|feat\.?|ft\.?|with|live|en vivo|remix|version|versión|radio edit|ac[uú]stic\w*|single|bonus|deluxe|explicit|clean|sub\s*español|prod\.?|20\d\d|19\d\d)[^)]*\)/gi, '')
      .replace(/\b(official\s+music\s+video|video\s+oficial|audio\s+oficial|letra\s+oficial|video\s+lyric|lyric\s+video|full\s+hd|4k\s+uhd|sub\s+español)\b/gi, '')
      .replace(/\s+(?:feat\.?|ft\.?|con|with)\s+.+$/i, '')
      .replace(/\s+[-–—]\s*(?:single|en vivo|live|remaster\w*|remix|audio|video oficial|official\b|letra|lyrics).*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function cleanArtistForLyrics(rawArtist) {
    const cleaned = String(rawArtist || '')
      .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '')
      .replace(/\s*[-–—]\s*topic$/i, '')
      .replace(/\b(vevo|official|oficial|music|records|channel|tv|hd|lyrics|letra|producciones|studio|estudios)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    const primary = cleaned
      .split(/\s*(?:,|&|\bfeat\.?\b|\bft\.?\b|\bx\b|\by\b|\band\b|\/)\s*/i)[0]
      .trim();
    return primary || cleaned;
  }

  function parseArtistAndTitle(rawTitle, rawAuthor) {
    const baseTitle = String(rawTitle || '')
      .replace(/\.(mp3|wav|m4a|ogg|flac|aac|webm)$/i, '')
      .replace(/_/g, ' ')
      .replace(/\|.+$/g, '')
      .trim();
    const baseAuthor = String(rawAuthor || '').trim();

    let artist = baseAuthor;
    let title = baseTitle;

    // Split "Artist - Song Title" (common in YouTube videos & MP3 filenames)
    const dashMatch = baseTitle.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (dashMatch) {
      const left = dashMatch[1].trim();
      const right = dashMatch[2].trim();
      const rightIsTagOnly = /^(official|oficial|video|audio|lyrics|letra|en vivo|live|single|remaster|remix)/i.test(right);
      if (left.length >= 2 && right.length >= 2 && !rightIsTagOnly) {
        const cleanLeft = cleanArtistForLyrics(left);
        const cleanRight = cleanTrackTitleForLyrics(right);
        const normAuthor = normalizeMatchText(cleanArtistForLyrics(baseAuthor));
        const normLeft = normalizeMatchText(cleanLeft);
        const normRight = normalizeMatchText(cleanRight);
        if (!normAuthor || normAuthor.includes(normLeft) || normLeft.includes(normAuthor)) {
          artist = cleanLeft || baseAuthor;
          title = cleanRight || right;
        } else if (normRight && (normAuthor.includes(normRight) || normRight.includes(normAuthor))) {
          artist = cleanRight || baseAuthor;
          title = cleanTrackTitleForLyrics(left) || left;
        } else {
          artist = cleanLeft || baseAuthor;
          title = cleanRight || right;
        }
      }
    }

    const finalTitle = cleanTrackTitleForLyrics(title) || baseTitle;
    const finalArtist = cleanArtistForLyrics(artist);
    return {
      title: finalTitle,
      artist: finalArtist,
      fullArtist: artist.replace(/\s*[-–—]\s*topic$/i, '').trim()
    };
  }

  function resetAudioSyncOffset() {
    if (CLS.state) CLS.state.audioSyncOffsetSec = 0;
    if (typeof CLS.setAudioSyncOffset === 'function') {
      CLS.setAudioSyncOffset(0);
    }
  }

  function normalizeMatchText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stripCoreTitleNoise(str) {
    return normalizeMatchText(
      String(str || '')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\([^)]*(feat\.?|ft\.?|with|official|video|audio|lyrics|letra|hd|4k|visualizer|remaster\w*|version|edit)[^)]*\)/gi, ' ')
        .replace(/\b(?:feat\.?|ft\.?)\s+.+$/i, ' ')
    );
  }

  function computeTokenOverlapRatio(targetNorm, candidateNorm) {
    if (!targetNorm || !candidateNorm) return 0;
    const targetTokens = Array.from(new Set(targetNorm.split(' ').filter(t => t.length > 1)));
    const candSet = new Set(candidateNorm.split(' ').filter(t => t.length > 1));
    if (targetTokens.length === 0 || candSet.size === 0) return 0;
    let hits = 0;
    for (const tok of targetTokens) {
      if (candSet.has(tok)) hits++;
    }
    return hits / targetTokens.length;
  }

  function scoreLrclibCandidate(item, targetArtist, targetTitle, expectedDurationSec) {
    if (!item || typeof item !== 'object') return -Infinity;
    const hasSynced = typeof item.syncedLyrics === 'string' && item.syncedLyrics.trim().length > 0;
    const hasPlain = typeof item.plainLyrics === 'string' && item.plainLyrics.trim().length > 0;
    if (!hasSynced && !hasPlain) return -Infinity;

    let score = hasSynced ? 100 : 10;

    const rawItemTitle = item.trackName || item.name || '';
    const rawItemArtist = item.artistName || '';
    const rawItemAlbum = item.albumName || '';

    const normTargetTitle = normalizeMatchText(targetTitle);
    const coreTargetTitle = stripCoreTitleNoise(targetTitle);
    const normTargetArtist = normalizeMatchText(targetArtist);
    const coreTargetArtist = stripCoreTitleNoise(targetArtist);

    const normItemTitle = normalizeMatchText(rawItemTitle);
    const coreItemTitle = stripCoreTitleNoise(rawItemTitle);
    const normItemArtist = normalizeMatchText(rawItemArtist);
    const coreItemArtist = stripCoreTitleNoise(rawItemArtist);

    // Handle YouTube-style "Artist - Song Title" combined titles
    let splitArtistNorm = '';
    let splitTitleCore = '';
    const dashParts = String(targetTitle || '').split(/\s+[-–—]\s+/);
    if (dashParts.length >= 2) {
      splitArtistNorm = normalizeMatchText(dashParts[0]);
      splitTitleCore = stripCoreTitleNoise(dashParts.slice(1).join(' '));
    }

    // 1. Title match scoring
    if (normTargetTitle) {
      if (normItemTitle && normItemTitle === normTargetTitle) {
        score += 50;
      } else if (coreItemTitle && (coreItemTitle === coreTargetTitle || (splitTitleCore && coreItemTitle === splitTitleCore))) {
        score += 42;
      } else if (
        coreItemTitle && coreTargetTitle &&
        (normItemTitle.includes(coreTargetTitle) || coreTargetTitle.includes(coreItemTitle) ||
          (splitTitleCore && (normItemTitle.includes(splitTitleCore) || splitTitleCore.includes(coreItemTitle))))
      ) {
        score += 25;
      } else {
        const titleRatio = Math.max(
          computeTokenOverlapRatio(coreTargetTitle || normTargetTitle, coreItemTitle || normItemTitle),
          splitTitleCore ? computeTokenOverlapRatio(splitTitleCore, coreItemTitle || normItemTitle) : 0
        );
        score += titleRatio > 0 ? Math.round(20 * titleRatio) : -15;
      }
    }

    // 2. Artist match scoring
    if (normTargetArtist || splitArtistNorm) {
      const effectiveTargetArtist = normTargetArtist || splitArtistNorm;
      const effectiveCoreArtist = coreTargetArtist || splitArtistNorm;
      if (normItemArtist && (normItemArtist === effectiveTargetArtist || (splitArtistNorm && normItemArtist === splitArtistNorm))) {
        score += 40;
      } else if (
        coreItemArtist && effectiveCoreArtist &&
        (normItemArtist.includes(effectiveCoreArtist) || effectiveCoreArtist.includes(coreItemArtist) ||
          (splitArtistNorm && (normItemArtist.includes(splitArtistNorm) || splitArtistNorm.includes(coreItemArtist))))
      ) {
        score += 30;
      } else {
        const artistRatio = Math.max(
          computeTokenOverlapRatio(effectiveCoreArtist, coreItemArtist || normItemArtist),
          splitArtistNorm ? computeTokenOverlapRatio(splitArtistNorm, coreItemArtist || normItemArtist) : 0
        );
        if (artistRatio > 0) {
          score += Math.round(22 * artistRatio);
        } else if (normItemArtist && normTargetTitle && normTargetTitle.includes(normItemArtist)) {
          score += 18;
        } else {
          score -= 15;
        }
      }
    }

    // 3. Variant penalty/bonus (avoid live/remix/karaoke/sped-up unless requested)
    const queryCombined = `${normTargetTitle} ${normTargetArtist}`;
    const itemCombined = `${normItemTitle} ${normalizeMatchText(rawItemAlbum)}`;
    const variantKeywords = ['live', 'remix', 'karaoke', 'instrumental', 'acoustic', 'sped up', 'slowed', 'nightcore', '8d', 'radio edit'];
    for (const kw of variantKeywords) {
      const inQuery = queryCombined.includes(kw);
      const inItem = itemCombined.includes(kw);
      if (inItem && !inQuery) {
        score -= 12;
      } else if (inItem && inQuery) {
        score += 10;
      }
    }

    // 4. Duration proximity scoring (only when full track duration > 35s is known)
    const expDur = Number(expectedDurationSec);
    const itemDur = Number(item.duration);
    if (isFinite(expDur) && expDur > 35 && isFinite(itemDur) && itemDur > 0) {
      const diff = Math.abs(itemDur - expDur);
      if (diff <= 1.5) {
        score += 70;
      } else if (diff <= 3.0) {
        score += 60;
      } else if (diff <= 5.0) {
        score += 50;
      } else if (diff <= 10.0) {
        score += 20;
      } else if (diff <= 20.0) {
        score -= 10;
      } else if (diff <= 40.0) {
        score -= 30;
      } else {
        score -= 45;
      }
    }

    return score;
  }

  function selectBestLrclibCandidate(list, artist, title, expectedDurationSec) {
    if (!Array.isArray(list) || list.length === 0) return null;
    const ranked = list
      .filter(item => item && (item.syncedLyrics || item.plainLyrics))
      .map((item, idx) => ({
        item,
        idx,
        score: scoreLrclibCandidate(item, artist, title, expectedDurationSec)
      }))
      .sort((a, b) => (b.score - a.score) || (a.idx - b.idx));

    return ranked.length > 0 ? ranked : null;
  }

  function ensureYtMessageListener() {
    if (ytMessageListenerBound) return;
    ytMessageListenerBound = true;
    const d = CLS.dom;
    const state = CLS.state;

    if (d.ytIframe) {
      d.ytIframe.addEventListener('load', () => {
        if (!d.ytIframe.src || !d.ytIframe.contentWindow) return;
        try {
          d.ytIframe.contentWindow.postMessage(
            JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }),
            '*'
          );
        } catch (e) {
          // Ignore cross-origin postMessage errors
        }
      });
    }

    window.addEventListener('message', (event) => {
      if (!state.ytSyncActive || !d.ytIframe || event.source !== d.ytIframe.contentWindow) return;
      let payload = event.data;
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload);
        } catch (e) {
          return;
        }
      }
      if (!payload || payload.event !== 'infoDelivery' || !payload.info) return;
      if (typeof payload.info.currentTime === 'number' && isFinite(payload.info.currentTime)) {
        state.ytCurrentTimeSec = payload.info.currentTime;
      }
      if (typeof payload.info.duration === 'number' && isFinite(payload.info.duration) && payload.info.duration > 0) {
        if (Math.abs((state.audioDurationSec || 0) - payload.info.duration) > 1) {
          applyAudioRangeBounds(payload.info.duration, state.audioEndSec <= 0 || state.audioEndSec === 180);
          if (d.ytDurationBadge) {
            d.ytDurationBadge.textContent = formatDurationShort(payload.info.duration);
            d.ytDurationBadge.classList.remove('hidden');
          }
        }
      }
    });
  }

  async function loadYouTubeLink() {
    const d = CLS.dom;
    const state = CLS.state;
    const id = extractYouTubeId(d.ytUrlInput.value);
    if (!id) {
      setYtStatus('Link inválido', 'error');
      CLS.showToast('Pega un enlace válido de YouTube (watch, youtu.be o shorts)');
      return;
    }

    const ytUrl = 'https://www.youtube.com/watch?v=' + id;
    const canUseBackend = window.location.protocol !== 'file:';
    const prevBtnText = d.loadYtBtn.textContent;
    d.loadYtBtn.disabled = true;
    d.loadYtBtn.textContent = 'Cargando...';
    setYtStatus('Consultando...', 'loading');
    setAudioLoadProgress(8, 'Consultando metadatos de YouTube...', true);
    setLyricsSourceBadge('', '');

    state.ytSyncActive = false;
    state.ytCurrentTimeSec = 0;
    state.audioAnalysis = null;
    resetAudioSyncOffset();

    let rawInfoTitle = '';
    let rawInfoAuthor = '';
    let trackTitle = '';
    let trackAuthor = '';
    let trackDuration = 0;
    let audioSourceTag = '';
    let audioImported = false;
    let downloadedBytes = 0;

    try {
      // 1. Fetch YouTube metadata
      if (canUseBackend) {
        try {
          const infoRes = await fetch('/api/yt-info?url=' + encodeURIComponent(ytUrl));
          if (infoRes.ok) {
            const info = await infoRes.json();
            if (info && info.ok) {
              rawInfoTitle = info.title || '';
              rawInfoAuthor = info.author || '';
              trackTitle = rawInfoTitle;
              trackAuthor = rawInfoAuthor.replace(/\s*-\s*Topic$/i, '').trim();
              trackDuration = Number(info.duration) || 0;
              if (trackTitle) d.songTitleInput.value = trackTitle;
              if (trackAuthor) d.artistInput.value = trackAuthor;
              setCoverArt(info.thumbnail || ('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'));
              if (trackDuration > 0) {
                applyAudioRangeBounds(trackDuration, true);
                if (d.ytDurationBadge) {
                  d.ytDurationBadge.textContent = formatDurationShort(trackDuration);
                  d.ytDurationBadge.classList.remove('hidden');
                }
              }
            }
          }
        } catch (e) {
          // Backend metadata unavailable; continue to oEmbed fallback
        }
      }

      // 1b. Browser-side oEmbed fallback (works even over file:// or if local backend isn't running)
      if (!trackTitle) {
        try {
          const oeRes = await fetchWithTimeout(
            'https://noembed.com/embed?url=' + encodeURIComponent(ytUrl),
            {},
            4500
          );
          if (oeRes.ok) {
            const oe = await oeRes.json();
            if (oe && oe.title) {
              rawInfoTitle = oe.title || '';
              rawInfoAuthor = oe.author_name || '';
              const parsedYt = parseArtistAndTitle(rawInfoTitle, rawInfoAuthor);
              trackTitle = parsedYt.title || rawInfoTitle;
              trackAuthor = parsedYt.fullArtist || parsedYt.artist || rawInfoAuthor;
              if (trackTitle) d.songTitleInput.value = trackTitle;
              if (trackAuthor) d.artistInput.value = trackAuthor;
              setCoverArt(oe.thumbnail_url || ('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'));
            }
          }
        } catch (e) {
          // Continue without oEmbed metadata
        }
      }

      state.detectedGenreHint = buildGenreHint(
        rawInfoTitle,
        rawInfoAuthor,
        d.songTitleInput && d.songTitleInput.value,
        d.artistInput && d.artistInput.value
      );

      // 2. Import FULL YouTube audio via local backend with real streaming progress (0% -> 82%)
      if (canUseBackend) {
        setYtStatus('Descargando audio...', 'loading');
        setAudioLoadProgress(16, 'Conectando al stream completo de YouTube...', true);
        try {
          const audioRes = await fetch('/api/yt-audio?url=' + encodeURIComponent(ytUrl));
          const ctype = (audioRes.headers.get('content-type') || '').toLowerCase();
          audioSourceTag = audioRes.headers.get('x-audio-source') || 'youtube';
          if (audioRes.ok && !ctype.includes('application/json')) {
            const headerLen = Number(audioRes.headers.get('content-length')) || 0;
            const estLen = headerLen > 0 ? headerLen : Math.max(512 * 1024, (trackDuration || 180) * 16500);
            let blob = null;

            if (audioRes.body && typeof audioRes.body.getReader === 'function') {
              const reader = audioRes.body.getReader();
              const chunks = [];
              let received = 0;
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (value && value.byteLength) {
                  chunks.push(value);
                  received += value.byteLength;
                  const ratio = Math.min(0.98, received / Math.max(1, estLen));
                  const pct = 18 + Math.round(ratio * 64);
                  const sizeMsg = headerLen > 0
                    ? `${formatBytesShort(received)} / ${formatBytesShort(headerLen)}`
                    : formatBytesShort(received);
                  setAudioLoadProgress(pct, `Descargando música completa (${sizeMsg})...`, true);
                }
              }
              downloadedBytes = received;
              blob = new Blob(chunks, { type: ctype || 'audio/mp4' });
            } else {
              blob = await audioRes.blob();
              downloadedBytes = blob ? blob.size : 0;
            }

            if (blob && blob.size > 0) {
              const blobUrl = URL.createObjectURL(blob);
              const label = '▶️ ' + (trackTitle || 'YouTube Audio');
              await loadAudioUrlForPlaybackAndExport(blobUrl, label, true, trackDuration > 0 ? trackDuration : undefined);
              state.isFullLocalTrack = true;
              state.ytSyncActive = false;
              audioImported = true;

              if (d.ytPlayerWrap) {
                d.ytPlayerWrap.classList.add('hidden');
                d.ytPlayerWrap.classList.remove('flex');
              }
              if (d.ytIframe) d.ytIframe.removeAttribute('src');

              const updateMetaLabel = (durSec) => {
                const durText = durSec > 0 ? formatDurationShort(durSec) : 'completa';
                const sizePart = downloadedBytes > 0 ? (' • ' + formatBytesShort(downloadedBytes)) : '';
                updateAudioFullStatus(`YouTube completo (${durText}${sizePart}) • ✅ Listo para exportar en video`);
              };

              d.songAudio.addEventListener('loadedmetadata', function onYtMeta() {
                d.songAudio.removeEventListener('loadedmetadata', onYtMeta);
                if (d.songAudio.duration && isFinite(d.songAudio.duration)) {
                  applyAudioRangeBounds(d.songAudio.duration, true);
                  if (d.ytDurationBadge) {
                    d.ytDurationBadge.textContent = formatDurationShort(d.songAudio.duration);
                    d.ytDurationBadge.classList.remove('hidden');
                  }
                  updateMetaLabel(d.songAudio.duration);
                }
              });

              if (trackDuration > 0) {
                applyAudioRangeBounds(trackDuration, true);
              }
              updateMetaLabel(trackDuration);
              setYtStatus('Audio completo ✓', 'ok');
              setAudioLoadProgress(84, 'Audio completo cargado • Buscando letra y subtítulos...', true);
            }
          }
        } catch (e) {
          audioImported = false;
        }
      }

      // 3. Fallback to YouTube iframe with enablejsapi=1 if /api/yt-audio failed
      if (!audioImported) {
        ensureYtMessageListener();
        state.ytSyncActive = true;
        state.ytCurrentTimeSec = 0;
        d.ytIframe.src = 'https://www.youtube.com/embed/' + id + '?rel=0&enablejsapi=1';
        d.ytPlayerWrap.classList.remove('hidden');
        d.ytPlayerWrap.classList.add('flex');
        if (d.audioSyncBox) {
          d.audioSyncBox.classList.remove('hidden');
          d.audioSyncBox.classList.add('flex');
        }
        if (trackDuration <= 0 && state.audioDurationSec <= 0) {
          applyAudioRangeBounds(180, true);
        }
        if (d.audioName) d.audioName.textContent = '▶️ ' + (trackTitle || 'YouTube (iframe)');
        updateAudioFullStatus(
          (trackDuration > 0 ? ('YouTube ' + formatDurationShort(trackDuration) + ' • ') : 'YouTube • ') +
          '⚠️ Modo iframe (para mezclar audio en video ejecuta el servidor local o sube MP3)'
        );
        setYtStatus('Modo iframe', 'warn');
        setAudioLoadProgress(80, 'Reproductor YouTube listo • Buscando letra y subtítulos...', true);
      }

      // 4. Auto-fetch & adapt synced lyrics (LRCLIB + YouTube Timed Captions + iTunes Canonical + Description + Lyrics.ovh)
      const parsedYtMeta = parseArtistAndTitle(
        rawInfoTitle || trackTitle || d.songTitleInput.value,
        rawInfoAuthor || trackAuthor || d.artistInput.value
      );
      const cleanTitle = parsedYtMeta.title || cleanTrackTitleForLyrics(trackTitle || d.songTitleInput.value);
      const cleanArtist = parsedYtMeta.artist || cleanArtistForLyrics(trackAuthor || d.artistInput.value);
      if (parsedYtMeta.title && d.songTitleInput) d.songTitleInput.value = parsedYtMeta.title;
      if (parsedYtMeta.fullArtist && d.artistInput) d.artistInput.value = parsedYtMeta.fullArtist;
      const targetDur = state.audioEndSec > 0
        ? state.audioEndSec
        : (state.audioDurationSec > 0 ? state.audioDurationSec : 180);

      const expectedDurationSec = trackDuration > 0
        ? trackDuration
        : (audioImported && d.songAudio && d.songAudio.duration && isFinite(d.songAudio.duration)
          ? d.songAudio.duration
          : 0);

      let foundLyricsKind = 'none';
      let foundLyricsSource = '';
      if (cleanTitle || cleanArtist || canUseBackend) {
        const lyricsResult = await fetchBestLyricsForTrack(cleanArtist, cleanTitle, expectedDurationSec, { ytUrl });
        if (lyricsResult && lyricsResult.syncedVerses && lyricsResult.syncedVerses.length > 0) {
          foundLyricsKind = 'synced';
          foundLyricsSource = lyricsResult.source || 'lrclib';
          state.rawSyncedVerses = lyricsResult.syncedVerses.slice();
          const adapted = CLS.adaptLrcVersesForAudio(lyricsResult.syncedVerses, false, targetDur);
          state.syncedVerses = adapted;
          d.rawLyricsInput.value = adapted.map(v => v.text).join('\n');
          if (foundLyricsSource === 'youtube-captions') {
            setLyricsSourceBadge('🎬 Subtítulos YT (con tiempo)', 'yt');
          } else {
            setLyricsSourceBadge('✅ Letra LRC sincronizada', 'ok');
          }
        } else if (lyricsResult && lyricsResult.plainLyrics) {
          foundLyricsKind = 'plain';
          foundLyricsSource = lyricsResult.source || 'plain';
          state.rawSyncedVerses = [];
          const cleanLines = lyricsResult.plainLyrics
            .replace(/\r\n/g, '\n')
            .split('\n')
            .map(l => l.trim())
            .filter(l => l && !/^Paroles de la chanson/i.test(l))
            .slice(0, 56);
          const joined = cleanLines.join('\n');
          d.rawLyricsInput.value = joined;
          const builder = CLS.buildSmartTimelineFromPlainText || CLS.buildEvenTimelineFromRawText;
          state.syncedVerses = builder(
            joined,
            Math.max(8, targetDur - state.audioStartSec),
            state.audioStartSec,
            state.audioAnalysis
          );
          setLyricsSourceBadge(
            foundLyricsSource === 'youtube-description' ? '📝 Letra de descripción YT' : '📝 Letra auto-adaptada',
            'info'
          );
        } else if (d.rawLyricsInput.value.trim()) {
          state.rawSyncedVerses = [];
          const builder = CLS.buildSmartTimelineFromPlainText || CLS.buildEvenTimelineFromRawText;
          state.syncedVerses = builder(
            d.rawLyricsInput.value,
            Math.max(8, targetDur - state.audioStartSec),
            state.audioStartSec,
            state.audioAnalysis
          );
          setLyricsSourceBadge('⚠️ Sin letra en catálogo', 'warn');
        } else {
          setLyricsSourceBadge('⚠️ Sin letra en catálogo', 'warn');
        }
      }

      state.audioTimelineEnabled = true;
      if (d.syncAudioTimelineToggle) d.syncAudioTimelineToggle.checked = true;
      if (CLS.applyVisualSettings) CLS.applyVisualSettings();
      if (CLS.runLyricsConversion) CLS.runLyricsConversion(d.langSelect.value, true);
      if (CLS.renderVerseSyncEditor) CLS.renderVerseSyncEditor();
      if (typeof CLS.updateMinuteRangeInputs === 'function') CLS.updateMinuteRangeInputs();
      if (CLS.waveform && typeof CLS.waveform.decodeAudioUrl === 'function' && state.audioUrl) {
        CLS.waveform.decodeAudioUrl(state.audioUrl);
      }

      const finalStatusMsg = foundLyricsKind === 'synced'
        ? (foundLyricsSource === 'youtube-captions'
          ? '✅ Audio + Subtítulos sincronizados de YouTube listos'
          : '✅ Audio completo + Letra sincronizada (LRC) listos')
        : foundLyricsKind === 'plain'
          ? '✅ Audio + Letra adaptada al ritmo listos'
          : '✅ Audio listo (sin letra automática en catálogo — pégala o usa 🥁 Marcar en vivo)';
      setAudioLoadProgress(100, finalStatusMsg, true);

      const lyricsMsg = foundLyricsKind === 'synced'
        ? (foundLyricsSource === 'youtube-captions' ? 'subtítulos sincronizados de YouTube' : 'letra sincronizada (LRC)')
        : foundLyricsKind === 'plain'
          ? 'letra automática adaptada'
          : 'sin letra en catálogo (pégala o pulsa 🔍 Buscar letra)';
      CLS.showToast(
        (audioImported ? '▶️ Audio completo de YouTube + ' : '▶️ YouTube iframe + ') + lyricsMsg
      );
    } finally {
      d.loadYtBtn.disabled = false;
      d.loadYtBtn.textContent = prevBtnText || '▶️ Importar YT';
    }
  }

  // Reusable streaming YouTube audio downloader with live progress bar updates
  async function downloadYouTubeAudioBlobWithProgress(ytUrl, expectedDurationSec) {
    const audioRes = await fetch('/api/yt-audio?url=' + encodeURIComponent(ytUrl));
    const ctype = (audioRes.headers.get('content-type') || '').toLowerCase();
    const source = audioRes.headers.get('x-audio-source') || 'youtube';
    if (!audioRes.ok || ctype.includes('application/json')) return null;

    const headerLen = Number(audioRes.headers.get('content-length')) || 0;
    const estLen = headerLen > 0 ? headerLen : Math.max(512 * 1024, (expectedDurationSec || 180) * 16500);
    let blob = null;
    let downloadedBytes = 0;

    if (audioRes.body && typeof audioRes.body.getReader === 'function') {
      const reader = audioRes.body.getReader();
      const chunks = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength) {
          chunks.push(value);
          downloadedBytes += value.byteLength;
          const ratio = Math.min(0.98, downloadedBytes / Math.max(1, estLen));
          const pct = 18 + Math.round(ratio * 64);
          const sizeMsg = headerLen > 0
            ? `${formatBytesShort(downloadedBytes)} / ${formatBytesShort(headerLen)}`
            : formatBytesShort(downloadedBytes);
          setAudioLoadProgress(pct, `Descargando canción completa (${sizeMsg})...`, true);
        }
      }
      blob = new Blob(chunks, { type: ctype || 'audio/mp4' });
    } else {
      blob = await audioRes.blob();
      downloadedBytes = blob ? blob.size : 0;
    }

    if (!blob || blob.size === 0) return null;
    return {
      blobUrl: URL.createObjectURL(blob),
      downloadedBytes,
      source
    };
  }

  // --- FETCH AUDIO AS LOCAL BLOB SO MEDIARECORDER CAN MIX ONLINE SONGS INTO EXPORTED VIDEO ---
  async function loadAudioUrlForPlaybackAndExport(remoteUrl, displayLabel, isLocalFileBlob, expectedDurSec) {
    const d = CLS.dom;
    const state = CLS.state;

    if (state.audioUrl && state.audioBlobOwned) {
      URL.revokeObjectURL(state.audioUrl);
      state.audioBlobOwned = false;
    }

    state.audioStartSec = 0;
    state.ytSyncActive = false;
    state.ytCurrentTimeSec = 0;
    state.audioAnalysis = null;
    resetAudioSyncOffset();
    if (d.audioStartRange) d.audioStartRange.value = '0';
    if (d.audioStartVal) d.audioStartVal.textContent = '0:00 (0s)';

    const initDur = (expectedDurSec && isFinite(expectedDurSec) && expectedDurSec > 5)
      ? Number(expectedDurSec)
      : (isLocalFileBlob ? 180 : 29.5);
    applyAudioRangeBounds(initDur, true);

    // Attach duration sync BEFORE calling load() so fast in-memory Blob URLs never miss loadedmetadata!
    const syncRealAudioDur = () => {
      if (d.songAudio && d.songAudio.duration && isFinite(d.songAudio.duration) && d.songAudio.duration > 5) {
        const realDur = d.songAudio.duration;
        applyAudioRangeBounds(realDur, true);
        if (d.ytDurationBadge) {
          d.ytDurationBadge.textContent = formatDurationShort(realDur);
          d.ytDurationBadge.classList.remove('hidden');
        }
      }
    };
    if (d.songAudio && typeof d.songAudio.addEventListener === 'function') {
      d.songAudio.addEventListener('loadedmetadata', function onInitMeta() {
        d.songAudio.removeEventListener('loadedmetadata', onInitMeta);
        syncRealAudioDur();
      });
    }

    if (isLocalFileBlob) {
      state.audioUrl = remoteUrl;
      state.audioBlobOwned = true;
      state.audioCanMixInExport = true;
      d.songAudio.setAttribute('crossorigin', 'anonymous');
      d.songAudio.src = remoteUrl;
      d.songAudio.load();
    } else {
      // Try fetching remote preview into a local Blob URL so Web Audio API + MediaRecorder never hit CORS taint!
      let blobUrl = null;
      try {
        const res = await fetch(remoteUrl, { mode: 'cors' });
        if (res.ok) {
          const blob = await res.blob();
          blobUrl = URL.createObjectURL(blob);
        }
      } catch (e) {
        blobUrl = null;
      }

      if (blobUrl) {
        state.audioUrl = blobUrl;
        state.audioBlobOwned = true;
        state.audioCanMixInExport = true;
        d.songAudio.setAttribute('crossorigin', 'anonymous');
        d.songAudio.src = blobUrl;
      } else {
        // Fallback: stream directly without crossorigin so playback always works
        state.audioUrl = remoteUrl;
        state.audioBlobOwned = false;
        state.audioCanMixInExport = false;
        d.songAudio.removeAttribute('crossorigin');
        d.songAudio.src = remoteUrl;
      }
      d.songAudio.load();
    }

    if (d.songAudio && d.songAudio.readyState >= 1) {
      syncRealAudioDur();
    }

    d.audioName.textContent = displayLabel;
    updateAudioFullStatus(
      state.audioCanMixInExport
        ? (isLocalFileBlob
          ? ('Canción completa (' + formatDurationShort(initDur) + ') • ✅ Se mezcla en el video exportado')
          : 'Preview 30s cargado • ✅ Se mezcla en el video exportado')
        : 'Audio en streaming • ⚠️ Reproducción activa'
    );
    if (d.quickAudioBadge) {
      d.quickAudioBadge.textContent = displayLabel;
      d.quickAudioBadge.classList.remove('hidden');
    }
    d.clearAudioBtn.classList.remove('hidden');
    d.audioSyncBox.classList.remove('hidden');
    d.audioSyncBox.classList.add('flex');
  }

  function extractLyricsFromLrclibList(list, artist, title, expectedDurationSec, minTitleOverlap) {
    const ranked = selectBestLrclibCandidate(list, artist, title, expectedDurationSec);
    if (!ranked || ranked.length === 0) return null;

    const coreTitle = stripCoreTitleNoise(title) || normalizeMatchText(title);
    const passesOverlap = (candidate) => {
      if (!minTitleOverlap || !coreTitle) return true;
      const candTitle = stripCoreTitleNoise(candidate.trackName || candidate.name || '') || normalizeMatchText(candidate.trackName || candidate.name || '');
      if (!candTitle) return false;
      if (candTitle === coreTitle || candTitle.includes(coreTitle) || coreTitle.includes(candTitle)) return true;
      return computeTokenOverlapRatio(coreTitle, candTitle) >= minTitleOverlap;
    };

    for (const entry of ranked) {
      const candidate = entry.item;
      if (candidate.syncedLyrics && passesOverlap(candidate)) {
        const parsedLrc = CLS.parseLrcLyrics ? CLS.parseLrcLyrics(candidate.syncedLyrics) : [];
        if (parsedLrc.length > 0) {
          return {
            source: 'lrclib',
            syncedVerses: parsedLrc,
            plainLyrics: candidate.plainLyrics || '',
            duration: Number(candidate.duration) || 0
          };
        }
      }
    }
    for (const entry of ranked) {
      const candidate = entry.item;
      if (candidate.plainLyrics && candidate.plainLyrics.trim() && passesOverlap(candidate)) {
        return {
          source: 'lrclib',
          syncedVerses: [],
          plainLyrics: candidate.plainLyrics,
          duration: Number(candidate.duration) || 0
        };
      }
    }
    return null;
  }

  // --- FETCH LYRICS (Multi-Strategy LRCLIB -> Swapped -> YouTube Captions -> iTunes Canonical -> Server Proxy -> lyrics.ovh) ---
  async function fetchBestLyricsForTrack(artist, title, expectedDurationSec, opts) {
    const parsed = parseArtistAndTitle(title, artist);
    const cleanTitleStr = parsed.title || String(title || '').trim();
    const primaryArtist = parsed.artist || String(artist || '').trim();
    const fullArtist = parsed.fullArtist || primaryArtist;
    const ytUrl = opts && opts.ytUrl ? String(opts.ytUrl) : '';
    const canUseBackend = typeof window !== 'undefined' && window.location && window.location.protocol !== 'file:';
    if (!cleanTitleStr && !primaryArtist && !ytUrl) return null;

    let bestPlainFallback = null;
    let ytDescFallback = null;

    const tryLrclibUrl = async (url, targetArtist, targetTitle, minOverlap) => {
      try {
        const res = await fetchWithTimeout(url, {}, 5000);
        if (!res.ok) return null;
        const payload = await res.json();
        const list = Array.isArray(payload) ? payload : (payload && typeof payload === 'object' ? [payload] : []);
        if (list.length === 0) return null;
        const found = extractLyricsFromLrclibList(list, targetArtist, targetTitle, expectedDurationSec, minOverlap);
        if (found && found.syncedVerses && found.syncedVerses.length > 0) return found;
        if (found && found.plainLyrics && !bestPlainFallback) bestPlainFallback = found;
      } catch (e) {
        // Ignore network/timeout and continue cascade
      }
      return null;
    };

    // 1. Exact LRCLIB /api/get when both artist & title exist
    if (cleanTitleStr && primaryArtist) {
      const exactUrl = 'https://lrclib.net/api/get?track_name=' + encodeURIComponent(cleanTitleStr) +
        '&artist_name=' + encodeURIComponent(primaryArtist);
      const exactHit = await tryLrclibUrl(exactUrl, primaryArtist, cleanTitleStr, 0);
      if (exactHit) return exactHit;
    }

    // 2. Structured LRCLIB /api/search?track_name=...&artist_name=...
    if (cleanTitleStr && primaryArtist) {
      const structUrl = 'https://lrclib.net/api/search?track_name=' + encodeURIComponent(cleanTitleStr) +
        '&artist_name=' + encodeURIComponent(primaryArtist);
      const structHit = await tryLrclibUrl(structUrl, primaryArtist, cleanTitleStr, 0);
      if (structHit) return structHit;
    }

    // 3. Combined query LRCLIB /api/search?q=<title> <primaryArtist>
    const normTitle = normalizeMatchText(cleanTitleStr);
    const normArtist = normalizeMatchText(primaryArtist);
    const combinedQ = (normArtist && normTitle && normTitle.includes(normArtist))
      ? cleanTitleStr
      : `${cleanTitleStr} ${primaryArtist}`.trim();
    if (combinedQ) {
      const qHit = await tryLrclibUrl('https://lrclib.net/api/search?q=' + encodeURIComponent(combinedQ), primaryArtist, cleanTitleStr, 0);
      if (qHit) return qHit;
    }

    // 3b. Swapped artist <-> title fallback (handles YouTube videos titled "Song Name - Artist Name"!)
    if (cleanTitleStr && primaryArtist && normTitle !== normArtist) {
      const swappedUrl = 'https://lrclib.net/api/search?track_name=' + encodeURIComponent(primaryArtist) +
        '&artist_name=' + encodeURIComponent(cleanTitleStr);
      const swappedHit = await tryLrclibUrl(swappedUrl, cleanTitleStr, primaryArtist, 0.5);
      if (swappedHit) return swappedHit;
    }

    // 4. Title-only LRCLIB fallback (recovers songs with feat./remix/different channel artist names)
    if (cleanTitleStr && cleanTitleStr.length >= 3 && combinedQ !== cleanTitleStr) {
      const titleHit = await tryLrclibUrl('https://lrclib.net/api/search?q=' + encodeURIComponent(cleanTitleStr), primaryArtist, cleanTitleStr, 0.55);
      if (titleHit) return titleHit;
    }

    // 5. Server-side /api/lyrics (includes iTunes canonical metadata normalization + LRCLIB + lyrics.ovh + lyrist)
    if (canUseBackend && (cleanTitleStr || primaryArtist)) {
      try {
        const proxyUrl = '/api/lyrics?title=' + encodeURIComponent(cleanTitleStr) +
          '&artist=' + encodeURIComponent(primaryArtist) +
          (expectedDurationSec > 0 ? '&duration=' + encodeURIComponent(String(Math.round(expectedDurationSec))) : '');
        const res = await fetchWithTimeout(proxyUrl, {}, 7500);
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok) {
            const parsedLrc = (data.syncedLyrics && CLS.parseLrcLyrics)
              ? CLS.parseLrcLyrics(data.syncedLyrics)
              : [];
            if (parsedLrc.length > 0) {
              return {
                source: data.source || 'lrclib-proxy',
                syncedVerses: parsedLrc,
                plainLyrics: data.plainLyrics || '',
                duration: Number(data.duration) || 0
              };
            }
            if (data.plainLyrics && data.plainLyrics.trim() && !bestPlainFallback) {
              bestPlainFallback = {
                source: data.source || 'server-proxy',
                syncedVerses: [],
                plainLyrics: data.plainLyrics,
                duration: Number(data.duration) || 0
              };
            }
          }
        }
      } catch (e) {
        // Ignore if local backend does not expose /api/lyrics
      }
    }

    // 6. YouTube Timed Subtitles / Captions (REAL timestamped lyrics directly from YouTube video!)
    if (canUseBackend && ytUrl) {
      try {
        const capRes = await fetchWithTimeout('/api/yt-captions?url=' + encodeURIComponent(ytUrl), {}, 7500);
        if (capRes.ok) {
          const cap = await capRes.json();
          if (cap && cap.ok) {
            if (Array.isArray(cap.syncedVerses) && cap.syncedVerses.length >= 3) {
              return {
                source: 'youtube-captions',
                isAutoGenerated: Boolean(cap.isAutoGenerated),
                syncedVerses: cap.syncedVerses,
                plainLyrics: cap.plainLyrics || '',
                duration: expectedDurationSec || 0
              };
            }
            if (cap.plainLyrics && cap.plainLyrics.trim()) {
              ytDescFallback = {
                source: cap.source || 'youtube-description',
                syncedVerses: [],
                plainLyrics: cap.plainLyrics,
                duration: expectedDurationSec || 0
              };
            }
          }
        }
      } catch (e) {
        // Ignore if captions unavailable
      }
    }

    // 7. Return best plain lyrics found from LRCLIB / Server Proxy / YouTube Description
    if (bestPlainFallback) return bestPlainFallback;
    if (ytDescFallback) return ytDescFallback;

    // 8. Browser-direct lyrics.ovh fallback (essential when opened via file://)
    if (primaryArtist && cleanTitleStr) {
      const pairsToTry = [{ a: primaryArtist, t: cleanTitleStr }];
      if (fullArtist && fullArtist !== primaryArtist) pairsToTry.push({ a: fullArtist, t: cleanTitleStr });
      if (normTitle !== normArtist) pairsToTry.push({ a: cleanTitleStr, t: primaryArtist });
      for (const pair of pairsToTry) {
        try {
          const ovhUrl = 'https://api.lyrics.ovh/v1/' + encodeURIComponent(pair.a) + '/' + encodeURIComponent(pair.t);
          const res = await fetchWithTimeout(ovhUrl, {}, 4500);
          if (res.ok) {
            const data = await res.json();
            if (data && data.lyrics && data.lyrics.trim()) {
              return {
                source: 'lyrics.ovh',
                syncedVerses: [],
                plainLyrics: data.lyrics
              };
            }
          }
        } catch (e) {
          // Ignore timeout/404
        }
      }
    }

    return null;
  }

  async function fetchLyricsFromApi() {
    const d = CLS.dom;
    const state = CLS.state;
    const artist = d.artistInput.value.trim();
    const title = d.songTitleInput.value.trim();
    if (!artist && !title) {
      CLS.showToast('Escribe el título o artista para buscar la letra');
      return;
    }

    d.fetchLyricsApiBtn.disabled = true;
    d.fetchLyricsApiBtn.textContent = 'Buscando...';
    try {
      const audioElemDur = (d.songAudio && d.songAudio.duration && isFinite(d.songAudio.duration))
        ? d.songAudio.duration
        : 0;
      const isFullTrack = Boolean(state.isFullLocalTrack || state.ytSyncActive);
      const expectedDurationSec = isFullTrack
        ? (audioElemDur > 35 ? audioElemDur : (state.audioDurationSec > 35 ? state.audioDurationSec : 0))
        : 0;

      const activeYtId = d.ytUrlInput ? extractYouTubeId(d.ytUrlInput.value) : null;
      const ytUrlOpt = activeYtId ? ('https://www.youtube.com/watch?v=' + activeYtId) : '';
      const result = await fetchBestLyricsForTrack(artist, title, expectedDurationSec, ytUrlOpt ? { ytUrl: ytUrlOpt } : undefined);
      if (!result) {
        setLyricsSourceBadge('⚠️ Sin letra en catálogo', 'warn');
        CLS.showToast('No se encontró la letra automáticamente. Pégala o edítala abajo.');
        return;
      }

      const isPreview = Boolean(state.audioUrl && !state.isFullLocalTrack);
      const dur = audioElemDur > 0
        ? audioElemDur
        : (state.audioDurationSec > 0 ? state.audioDurationSec : 29);

      if (result.syncedVerses && result.syncedVerses.length > 0) {
        state.rawSyncedVerses = result.syncedVerses.slice();
        const adapted = CLS.adaptLrcVersesForAudio(result.syncedVerses, isPreview, dur);
        state.syncedVerses = adapted;
        state.audioTimelineEnabled = Boolean(state.audioUrl || state.ytSyncActive);
        d.rawLyricsInput.value = adapted.map(v => v.text).join('\n');
        if (CLS.runLyricsConversion) CLS.runLyricsConversion(d.langSelect.value, true);
        if (CLS.renderVerseSyncEditor) CLS.renderVerseSyncEditor();
        setLyricsSourceBadge(
          result.source === 'youtube-captions' ? '🎬 Subtítulos YT (con tiempo)' : '✅ Letra LRC sincronizada',
          result.source === 'youtube-captions' ? 'yt' : 'ok'
        );
        CLS.showToast(
          result.source === 'youtube-captions'
            ? 'Subtítulos sincronizados de YouTube cargados y adaptados'
            : 'Letra sincronizada (LRC) cargada y adaptada al código'
        );
      } else if (result.plainLyrics) {
        state.rawSyncedVerses = [];
        const cleanLines = result.plainLyrics
          .replace(/\r\n/g, '\n')
          .split('\n')
          .map(l => l.trim())
          .filter(l => l && !/^Paroles de la chanson/i.test(l))
          .slice(0, isPreview ? 12 : 48);
        const joined = cleanLines.join('\n');
        d.rawLyricsInput.value = joined;
        const builder = CLS.buildSmartTimelineFromPlainText || CLS.buildEvenTimelineFromRawText;
        state.syncedVerses = builder(joined, dur, state.audioStartSec, state.audioAnalysis);
        state.audioTimelineEnabled = Boolean(state.audioUrl || state.ytSyncActive);
        if (CLS.runLyricsConversion) CLS.runLyricsConversion(d.langSelect.value, true);
        if (CLS.renderVerseSyncEditor) CLS.renderVerseSyncEditor();
        setLyricsSourceBadge(
          result.source === 'youtube-description' ? '📝 Letra de descripción YT' : '📝 Letra auto-adaptada',
          'info'
        );
        CLS.showToast('Letra encontrada y adaptada al código');
      }
    } finally {
      d.fetchLyricsApiBtn.disabled = false;
      d.fetchLyricsApiBtn.textContent = '🔍 Buscar letra';
    }
  }

  // --- UNIFIED 1-CLICK SMART SONG SEARCH (Audio + Synced Lyrics + Auto Code — also auto-detects YouTube links!) ---
  async function searchSmartSongCatalog(queryInputEl, buttonEl, resultsContainerEl) {
    const d = CLS.dom;
    const rawVal = queryInputEl ? queryInputEl.value.trim() : '';
    // If user pasted a YouTube link directly into the top search bar, route seamlessly to full YouTube importer in Sync sub-tab!
    if (rawVal && /(?:youtube\.com|youtu\.be)/i.test(rawVal) && extractYouTubeId(rawVal)) {
      if (d.ytUrlInput) d.ytUrlInput.value = rawVal;
      if (typeof CLS.switchEditorTab === 'function') CLS.switchEditorTab('sync');
      return loadYouTubeLink();
    }

    const q = (rawVal || (d.songTitleInput.value.trim() + ' ' + d.artistInput.value.trim()).trim());
    if (!q) {
      CLS.showToast('Escribe el nombre de una canción, artista o pega un link de YouTube');
      return;
    }

    queryInputEl.value = q;
    if (d.musicSearchInput && queryInputEl !== d.musicSearchInput) d.musicSearchInput.value = q;
    if (d.smartSongSearchInput && queryInputEl !== d.smartSongSearchInput) d.smartSongSearchInput.value = q;

    const prevLabel = buttonEl.textContent;
    buttonEl.disabled = true;
    buttonEl.textContent = 'Buscando...';
    resultsContainerEl.innerHTML = '<div class="text-[11px] text-zinc-400 px-2 py-2">Buscando audio + letra sincronizada...</div>';
    resultsContainerEl.classList.remove('hidden');
    resultsContainerEl.classList.add('flex');

    try {
      const url = 'https://itunes.apple.com/search?term=' + encodeURIComponent(q) + '&media=music&entity=song&limit=6';
      const res = await fetch(url);
      if (!res.ok) throw new Error('network');
      const data = await res.json();
      const tracks = (data && data.results ? data.results : []).filter(t => t.previewUrl);

      if (tracks.length === 0) {
        resultsContainerEl.innerHTML = '<div class="text-[11px] text-zinc-400 px-2 py-2">No se encontraron canciones. Prueba con otro nombre o sube tu MP3.</div>';
        return;
      }

      resultsContainerEl.innerHTML = '';
      tracks.forEach(track => {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[#12131b] border border-white/10 hover:border-emerald-400/50 transition cursor-pointer';

        const left = document.createElement('div');
        left.className = 'flex items-center gap-2.5 min-w-0 flex-1';

        const img = document.createElement('img');
        img.src = track.artworkUrl60 || track.artworkUrl100 || '';
        img.alt = track.trackName || 'Portada';
        img.className = 'w-9 h-9 rounded-lg object-cover shrink-0 bg-zinc-800';

        const info = document.createElement('div');
        info.className = 'min-w-0';
        const tName = document.createElement('div');
        tName.className = 'text-xs font-semibold text-white truncate';
        tName.textContent = track.trackName || 'Sin título';
        const aName = document.createElement('div');
        aName.className = 'text-[10.5px] text-zinc-400 truncate';
        const durTag = track.trackTimeMillis > 0 ? (' • ' + formatDurationShort(track.trackTimeMillis / 1000)) : '';
        aName.textContent = (track.artistName || '') + durTag + (track.collectionName ? ' • ' + track.collectionName : '');
        info.appendChild(tName);
        info.appendChild(aName);

        left.appendChild(img);
        left.appendChild(info);

        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold shrink-0 transition flex items-center gap-1';
        useBtn.textContent = '⚡ Cargar Completa';

        const triggerLoad = (ev) => {
          if (ev) ev.stopPropagation();
          if (useBtn.disabled) return;
          autoSetupSongAndLyrics(track, useBtn, resultsContainerEl);
        };
        useBtn.addEventListener('click', triggerLoad);
        row.addEventListener('click', triggerLoad);

        row.appendChild(left);
        row.appendChild(useBtn);
        resultsContainerEl.appendChild(row);
      });
    } catch (err) {
      resultsContainerEl.innerHTML = '<div class="text-[11px] text-rose-300 px-2 py-2">Sin conexión al catálogo online. Puedes cargar un archivo MP3 local y pegar tu letra.</div>';
    } finally {
      buttonEl.disabled = false;
      buttonEl.textContent = prevLabel;
    }
  }

  function setCoverArt(url) {
    const d = CLS.dom;
    const state = CLS.state;
    state.coverArtUrl = url || null;
    state.coverArtImg = null;
    if (d.vinylIcon) {
      d.vinylIcon.style.backgroundImage = url ? 'url("' + url + '")' : '';
      d.vinylIcon.classList.toggle('has-cover', Boolean(url));
    }
    if (!url) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (state.coverArtUrl === url) state.coverArtImg = img;
    };
    img.src = url;
  }

  async function autoSetupSongAndLyrics(track, triggerBtn, containerToCollapse) {
    const d = CLS.dom;
    const state = CLS.state;
    const originalText = triggerBtn ? triggerBtn.textContent : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = '⏳ Preparando...';
    }

    try {
      const parsedTrack = parseArtistAndTitle(track.trackName || 'Cancion', track.artistName || '');
      const cleanTitle = parsedTrack.title || (track.trackName || 'Cancion').trim();
      const cleanArtist = parsedTrack.artist || (track.artistName || '').trim();

      state.detectedGenreHint = buildGenreHint(
        track && track.primaryGenreName,
        track && track.collectionName,
        track && track.trackName,
        track && track.artistName
      );

      d.songTitleInput.value = track.trackName || cleanTitle;
      d.artistInput.value = (track.artistName || cleanArtist || '').trim();
      state.isFullLocalTrack = false;
      resetAudioSyncOffset();
      setCoverArt(track.artworkUrl100 || track.artworkUrl60 || '');

      const trackDurFromCatalog = (track && Number(track.trackTimeMillis) > 0)
        ? Number(track.trackTimeMillis) / 1000
        : 0;
      const expectedDurationSec = trackDurFromCatalog > 35 ? trackDurFromCatalog : 0;
      const canUseBackend = typeof window !== 'undefined' && window.location && window.location.protocol !== 'file:';

      setAudioLoadProgress(10, 'Buscando versión completa y letra sincronizada...', true);
      setYtStatus('Buscando completa...', 'loading');
      setLyricsSourceBadge('', '');

      // 1. Try finding the FULL song on YouTube via /api/yt-search in parallel with synced lyrics!
      const searchFullYtPromise = canUseBackend
        ? (async () => {
            try {
              const sUrl = '/api/yt-search?title=' + encodeURIComponent(cleanTitle) +
                '&artist=' + encodeURIComponent(cleanArtist) +
                (expectedDurationSec > 0 ? '&duration=' + encodeURIComponent(String(Math.round(expectedDurationSec))) : '');
              const sRes = await fetchWithTimeout(sUrl, {}, 8500);
              if (sRes.ok) {
                const found = await sRes.json();
                if (found && found.ok && found.url) return found;
              }
            } catch (e) {
              // Fall back to iTunes preview if full YouTube search fails
            }
            return null;
          })()
        : Promise.resolve(null);

      const [ytMatch, initialLyrics] = await Promise.all([
        searchFullYtPromise,
        fetchBestLyricsForTrack(cleanArtist, cleanTitle, expectedDurationSec)
      ]);

      let lyricsResult = initialLyrics;
      let loadedFullSong = false;
      let effectiveDur = trackDurFromCatalog > 35 ? trackDurFromCatalog : 29.5;
      let ytUrlUsed = '';

      if (ytMatch && ytMatch.url) {
        ytUrlUsed = ytMatch.url;
        if (d.ytUrlInput) d.ytUrlInput.value = ytMatch.url;
        const estFullDur = Number(ytMatch.duration) > 35 ? Number(ytMatch.duration) : (expectedDurationSec || 180);
        setAudioLoadProgress(18, 'Descargando canción completa (' + formatDurationShort(estFullDur) + ')...', true);
        try {
          const dl = await downloadYouTubeAudioBlobWithProgress(ytMatch.url, estFullDur);
          if (dl && dl.blobUrl) {
            const label = '🎵 ' + (track.trackName || cleanTitle) + ' (' + formatDurationShort(estFullDur) + ')';
            await loadAudioUrlForPlaybackAndExport(dl.blobUrl, label, true, estFullDur);
            state.isFullLocalTrack = true;
            loadedFullSong = true;
            effectiveDur = estFullDur;
            if (d.ytDurationBadge) {
              d.ytDurationBadge.textContent = formatDurationShort(estFullDur);
              d.ytDurationBadge.classList.remove('hidden');
            }
            const sizePart = dl.downloadedBytes > 0 ? (' • ' + formatBytesShort(dl.downloadedBytes)) : '';
            updateAudioFullStatus(`Canción completa (${formatDurationShort(estFullDur)}${sizePart}) • ✅ Lista para elegir tramo y exportar`);
            setYtStatus('Completa ✓', 'ok');
          }
        } catch (e) {
          loadedFullSong = false;
        }

        // If LRCLIB didn't return synced lyrics, try YouTube captions/description on the matched full video!
        if ((!lyricsResult || !lyricsResult.syncedVerses || lyricsResult.syncedVerses.length === 0) && canUseBackend) {
          setAudioLoadProgress(88, 'Buscando subtítulos cronometrados de YouTube...', true);
          const ytLyrics = await fetchBestLyricsForTrack(cleanArtist, cleanTitle, effectiveDur, { ytUrl: ytUrlUsed });
          if (ytLyrics && ((ytLyrics.syncedVerses && ytLyrics.syncedVerses.length > 0) || !lyricsResult)) {
            lyricsResult = ytLyrics;
          }
        }
      }

      // Fallback cleanly to 30s iTunes preview ONLY if full YouTube audio could not be downloaded
      if (!loadedFullSong) {
        const label = '🎧 ' + (track.trackName || 'Audio') + ' (30s preview)';
        await loadAudioUrlForPlaybackAndExport(track.previewUrl, label, false, 29.5);
        state.isFullLocalTrack = false;
        effectiveDur = 29.5;
        if (d.ytDurationBadge) {
          d.ytDurationBadge.textContent = '0:30';
          d.ytDurationBadge.classList.remove('hidden');
        }
        updateAudioFullStatus(
          canUseBackend
            ? 'Preview 30s (para canción completa pega su link de YouTube o sube MP3)'
            : 'Preview 30s (abre vía node server.js para cargar canciones completas)'
        );
        setYtStatus('Preview 30s', 'warn');
      }

      // 2. Populate editable verses + timestamps across FULL song (when full) or 30s (when preview)
      let foundLyricsKind = 'none';
      const isPreviewMode = !loadedFullSong;
      const targetDur = state.audioEndSec > 0 ? state.audioEndSec : effectiveDur;

      if (lyricsResult && lyricsResult.syncedVerses && lyricsResult.syncedVerses.length > 0) {
        foundLyricsKind = 'synced';
        state.rawSyncedVerses = lyricsResult.syncedVerses.slice();
        const adapted = CLS.adaptLrcVersesForAudio(lyricsResult.syncedVerses, isPreviewMode, targetDur);
        state.syncedVerses = adapted;
        d.rawLyricsInput.value = adapted.map(v => v.text).join('\n');
      } else if (lyricsResult && lyricsResult.plainLyrics) {
        foundLyricsKind = 'plain';
        state.rawSyncedVerses = [];
        const lines = lyricsResult.plainLyrics
          .replace(/\r\n/g, '\n')
          .split('\n')
          .map(l => l.trim())
          .filter(l => l && !/^Paroles de la chanson/i.test(l))
          .slice(0, isPreviewMode ? 12 : 56);
        const joined = lines.join('\n');
        d.rawLyricsInput.value = joined;
        const builder = CLS.buildSmartTimelineFromPlainText || CLS.buildEvenTimelineFromRawText;
        state.syncedVerses = builder(joined, Math.max(8, targetDur), 0, state.audioAnalysis);
      } else {
        state.rawSyncedVerses = [];
        const builder = CLS.buildSmartTimelineFromPlainText || CLS.buildEvenTimelineFromRawText;
        state.syncedVerses = builder(d.rawLyricsInput.value, Math.max(8, targetDur), 0, state.audioAnalysis);
      }

      state.audioTimelineEnabled = true;
      if (d.syncAudioTimelineToggle) d.syncAudioTimelineToggle.checked = true;

      // 3. Convert to selected language, build exact timeline schedule, render editor & start preview!
      if (CLS.applyVisualSettings) CLS.applyVisualSettings();
      if (CLS.runLyricsConversion) {
        CLS.runLyricsConversion(d.langSelect.value, true);
      } else if (CLS.startPlayback) {
        CLS.startPlayback(true);
      }
      if (CLS.renderVerseSyncEditor) CLS.renderVerseSyncEditor();
      if (typeof CLS.updateMinuteRangeInputs === 'function') CLS.updateMinuteRangeInputs();
      if (CLS.waveform && typeof CLS.waveform.decodeAudioUrl === 'function' && state.audioUrl) {
        CLS.waveform.decodeAudioUrl(state.audioUrl);
      }
      if (containerToCollapse) {
        containerToCollapse.classList.add('hidden');
        containerToCollapse.classList.remove('flex');
      }

      const fullTag = loadedFullSong ? ('Canción completa (' + formatDurationShort(effectiveDur) + ')') : 'Audio 30s';
      setAudioLoadProgress(
        100,
        '✅ ' + fullTag + (foundLyricsKind === 'synced' ? ' + Letra sincronizada listos' : (foundLyricsKind === 'plain' ? ' + Letra adaptada listos' : ' listo')),
        true
      );

      if (foundLyricsKind === 'synced') {
        const isYtCap = lyricsResult && lyricsResult.source === 'youtube-captions';
        setLyricsSourceBadge(isYtCap ? '🎬 Subtítulos YT (con tiempo)' : '✅ Letra LRC sincronizada', isYtCap ? 'yt' : 'ok');
        CLS.showToast('⚡ ' + fullTag + ' + ' + (isYtCap ? 'Subtítulos YT' : 'Letra LRC') + ' + Código listos');
      } else if (foundLyricsKind === 'plain') {
        setLyricsSourceBadge('📝 Letra auto-adaptada', 'info');
        CLS.showToast('⚡ ' + fullTag + ' + Letra + Código generados automáticamente');
      } else {
        setLyricsSourceBadge('⚠️ Sin letra en catálogo', 'warn');
        CLS.showToast('🎧 ' + fullTag + ' cargado (sin letra en catálogo — pégala o prueba 🔍 Buscar letra)');
      }
    } finally {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = originalText;
      }
    }
  }

  function searchOnlineMusic() {
    const d = CLS.dom;
    return searchSmartSongCatalog(d.musicSearchInput, d.musicSearchBtn, d.musicResultsList);
  }

  function autoSyncTypingSpeedToAudio() {
    const d = CLS.dom;
    const state = CLS.state;
    CLS.parseSource();
    const totalChars = Math.max(1, state.totalChars);
    const lineCount = Math.max(1, state.lines.length);
    const audioDur = (d.songAudio.duration && isFinite(d.songAudio.duration)) ? d.songAudio.duration : 29;
    const availableSec = Math.max(6, audioDur - state.audioStartSec - 1.8);

    // Also redistribute verse timestamps evenly across available audio window
    if (state.syncedVerses && state.syncedVerses.length > 0) {
      state.syncedVerses = CLS.buildEvenTimelineFromRawText(
        state.syncedVerses.map(v => v.text).join('\n'),
        availableSec + 1.8,
        state.audioStartSec
      );
      CLS.computeCodeSchedule();
      if (CLS.renderVerseSyncEditor) CLS.renderVerseSyncEditor();
    }

    const linePauseMs = Number(d.linePauseRange.value);
    const totalPauseMs = Math.max(0, (lineCount - 1) * linePauseMs);
    const typingBudgetMs = Math.max(2500, availableSec * 1000 - totalPauseMs);
    const idealMsPerChar = Math.max(18, Math.min(165, Math.round(typingBudgetMs / totalChars)));

    d.speedRange.value = String(idealMsPerChar);
    d.speedVal.textContent = idealMsPerChar + ' ms/letra';
    CLS.savePreferences();
    if (CLS.startPlayback) CLS.startPlayback(true);
    CLS.showToast('Tiempos y velocidad adaptados automáticamente a ' + availableSec.toFixed(0) + 's de audio');
  }

  CLS.extractYouTubeId = extractYouTubeId;
  CLS.parseArtistAndTitle = parseArtistAndTitle;
  CLS.cleanTrackTitleForLyrics = cleanTrackTitleForLyrics;
  CLS.cleanArtistForLyrics = cleanArtistForLyrics;
  CLS.loadYouTubeLink = loadYouTubeLink;
  CLS.applyAudioRangeBounds = applyAudioRangeBounds;
  CLS.setYtStatus = setYtStatus;
  CLS.setAudioLoadProgress = setAudioLoadProgress;
  CLS.updateAudioFullStatus = updateAudioFullStatus;
  CLS.setLyricsSourceBadge = setLyricsSourceBadge;
  CLS.formatDurationShort = formatDurationShort;
  CLS.loadAudioUrlForPlaybackAndExport = loadAudioUrlForPlaybackAndExport;
  CLS.fetchBestLyricsForTrack = fetchBestLyricsForTrack;
  CLS.scoreLrclibCandidate = scoreLrclibCandidate;
  CLS.selectBestLrclibCandidate = selectBestLrclibCandidate;
  CLS.fetchLyricsFromApi = fetchLyricsFromApi;
  CLS.searchSmartSongCatalog = searchSmartSongCatalog;
  CLS.autoSetupSongAndLyrics = autoSetupSongAndLyrics;
  CLS.searchOnlineMusic = searchOnlineMusic;
  CLS.autoSyncTypingSpeedToAudio = autoSyncTypingSpeedToAudio;
})();
