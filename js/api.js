(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  // --- YOUTUBE URL PARSER ---
  function extractYouTubeId(url) {
    if (!url) return null;
    const clean = url.trim();
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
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

    const maxStart = Math.max(0, Math.floor((safeDur - 5) * 2) / 2);
    const maxEnd = Math.max(5, Math.ceil(safeDur * 2) / 2);
    if (d.audioStartRange) d.audioStartRange.max = String(maxStart);
    if (d.audioEndRange) d.audioEndRange.max = String(maxEnd);

    if (resetToFull) {
      const almostFull = safeDur > 6 ? Number((safeDur - 0.5).toFixed(1)) : Number(safeDur.toFixed(1));
      state.audioStartSec = 0;
      state.audioEndSec = almostFull;
      if (d.audioStartRange) d.audioStartRange.value = '0';
      if (d.audioStartVal) d.audioStartVal.textContent = '0.0 s';
      if (d.audioEndRange) d.audioEndRange.value = String(almostFull);
      if (d.audioEndVal) d.audioEndVal.textContent = almostFull.toFixed(1) + ' s';
    }
  }

  function cleanTrackTitleForLyrics(rawTitle) {
    return String(rawTitle || '')
      .replace(/\[[^\]]*(official|video|audio|lyrics|letra|hd|4k|visualizer|remaster)[^\]]*\]/gi, '')
      .replace(/\([^)]*(official|video|audio|lyrics|letra|hd|4k|visualizer|remaster)[^)]*\)/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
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

    state.ytSyncActive = false;
    state.ytCurrentTimeSec = 0;
    resetAudioSyncOffset();

    let trackTitle = '';
    let trackAuthor = '';
    let trackDuration = 0;
    let audioImported = false;

    try {
      // 1. Fetch YouTube metadata
      if (canUseBackend) {
        try {
          const infoRes = await fetch('/api/yt-info?url=' + encodeURIComponent(ytUrl));
          if (infoRes.ok) {
            const info = await infoRes.json();
            if (info && info.ok) {
              trackTitle = info.title || '';
              trackAuthor = (info.author || '').replace(/\s*-\s*Topic$/i, '').trim();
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
          // Backend metadata unavailable; continue to audio/iframe fallback
        }
      }

      // 2. Try importing YouTube audio via local backend so it mixes into exported video
      if (canUseBackend) {
        setYtStatus('Descargando audio...', 'loading');
        try {
          const audioRes = await fetch('/api/yt-audio?url=' + encodeURIComponent(ytUrl));
          const ctype = (audioRes.headers.get('content-type') || '').toLowerCase();
          if (audioRes.ok && !ctype.includes('application/json')) {
            const blob = await audioRes.blob();
            if (blob && blob.size > 0) {
              const blobUrl = URL.createObjectURL(blob);
              const label = '▶️ ' + (trackTitle || 'YouTube Audio');
              await loadAudioUrlForPlaybackAndExport(blobUrl, label, true);
              state.isFullLocalTrack = true;
              state.ytSyncActive = false;
              audioImported = true;

              if (d.ytPlayerWrap) {
                d.ytPlayerWrap.classList.add('hidden');
                d.ytPlayerWrap.classList.remove('flex');
              }
              if (d.ytIframe) d.ytIframe.removeAttribute('src');

              // Update duration once <audio> metadata loads if yt-info didn't provide it
              d.songAudio.addEventListener('loadedmetadata', function onYtMeta() {
                d.songAudio.removeEventListener('loadedmetadata', onYtMeta);
                if (d.songAudio.duration && isFinite(d.songAudio.duration)) {
                  applyAudioRangeBounds(d.songAudio.duration, true);
                  if (d.ytDurationBadge) {
                    d.ytDurationBadge.textContent = formatDurationShort(d.songAudio.duration);
                    d.ytDurationBadge.classList.remove('hidden');
                  }
                }
              });

              if (trackDuration > 0) {
                applyAudioRangeBounds(trackDuration, true);
              }
              setYtStatus('Audio importado', 'ok');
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
        setYtStatus('Modo iframe (pantalla)', 'warn');
      }

      // 4. Auto-fetch & adapt synced lyrics for the full/selected duration
      const cleanTitle = cleanTrackTitleForLyrics(trackTitle || d.songTitleInput.value);
      const cleanArtist = (trackAuthor || d.artistInput.value || '').trim();
      const targetDur = state.audioEndSec > 0
        ? state.audioEndSec
        : (state.audioDurationSec > 0 ? state.audioDurationSec : 180);

      const expectedDurationSec = trackDuration > 0
        ? trackDuration
        : (audioImported && d.songAudio && d.songAudio.duration && isFinite(d.songAudio.duration)
          ? d.songAudio.duration
          : 0);

      if (cleanTitle || cleanArtist) {
        const lyricsResult = await fetchBestLyricsForTrack(cleanArtist, cleanTitle, expectedDurationSec);
        if (lyricsResult && lyricsResult.syncedVerses && lyricsResult.syncedVerses.length > 0) {
          state.rawSyncedVerses = lyricsResult.syncedVerses.slice();
          const adapted = CLS.adaptLrcVersesForAudio(lyricsResult.syncedVerses, false, targetDur);
          state.syncedVerses = adapted;
          d.rawLyricsInput.value = adapted.map(v => v.text).join('\n');
        } else if (lyricsResult && lyricsResult.plainLyrics) {
          state.rawSyncedVerses = [];
          const cleanLines = lyricsResult.plainLyrics
            .replace(/\r\n/g, '\n')
            .split('\n')
            .map(l => l.trim())
            .filter(l => l && !/^Paroles de la chanson/i.test(l))
            .slice(0, 32);
          const joined = cleanLines.join('\n');
          d.rawLyricsInput.value = joined;
          state.syncedVerses = CLS.buildEvenTimelineFromRawText(
            joined,
            Math.max(8, targetDur - state.audioStartSec),
            state.audioStartSec
          );
        } else if (d.rawLyricsInput.value.trim()) {
          state.rawSyncedVerses = [];
          state.syncedVerses = CLS.buildEvenTimelineFromRawText(
            d.rawLyricsInput.value,
            Math.max(8, targetDur - state.audioStartSec),
            state.audioStartSec
          );
        }
      }

      state.audioTimelineEnabled = true;
      if (d.syncAudioTimelineToggle) d.syncAudioTimelineToggle.checked = true;
      if (CLS.applyVisualSettings) CLS.applyVisualSettings();
      if (CLS.runLyricsConversion) CLS.runLyricsConversion(d.langSelect.value, true);
      if (CLS.renderVerseSyncEditor) CLS.renderVerseSyncEditor();

      CLS.showToast(
        audioImported
          ? '▶️ Audio de YouTube + letra sincronizada listos para exportar'
          : '▶️ YouTube iframe activo: letra sincronizada en pantalla'
      );
    } finally {
      d.loadYtBtn.disabled = false;
      d.loadYtBtn.textContent = prevBtnText || 'Importar';
    }
  }

  // --- FETCH AUDIO AS LOCAL BLOB SO MEDIARECORDER CAN MIX ONLINE SONGS INTO EXPORTED VIDEO ---
  async function loadAudioUrlForPlaybackAndExport(remoteUrl, displayLabel, isLocalFileBlob) {
    const d = CLS.dom;
    const state = CLS.state;

    if (state.audioUrl && state.audioBlobOwned) {
      URL.revokeObjectURL(state.audioUrl);
      state.audioBlobOwned = false;
    }

    state.audioStartSec = 0;
    state.ytSyncActive = false;
    state.ytCurrentTimeSec = 0;
    resetAudioSyncOffset();
    d.audioStartRange.value = '0';
    d.audioStartVal.textContent = '0.0 s';
    applyAudioRangeBounds(29.5, true);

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

    d.audioName.textContent = displayLabel;
    if (d.quickAudioBadge) {
      d.quickAudioBadge.textContent = displayLabel;
      d.quickAudioBadge.classList.remove('hidden');
    }
    d.clearAudioBtn.classList.remove('hidden');
    d.audioSyncBox.classList.remove('hidden');
    d.audioSyncBox.classList.add('flex');
  }

  // --- FETCH LYRICS (LRCLIB Synced First -> Fallback to lyrics.ovh) ---
  async function fetchBestLyricsForTrack(artist, title, expectedDurationSec) {
    const cleanTitleStr = String(title || '').trim();
    const cleanArtistStr = String(artist || '').trim();
    const normTitle = normalizeMatchText(cleanTitleStr);
    const normArtist = normalizeMatchText(cleanArtistStr);
    const q = (normArtist && normTitle && normTitle.includes(normArtist))
      ? cleanTitleStr
      : `${cleanTitleStr} ${cleanArtistStr}`.trim();

    // 1. Try LRCLIB for timestamped LRC + plain lyrics, scored by title/artist + duration proximity
    try {
      const lrcUrl = 'https://lrclib.net/api/search?q=' + encodeURIComponent(q);
      const res = await fetch(lrcUrl);
      if (res.ok) {
        const list = await res.json();
        const ranked = selectBestLrclibCandidate(list, cleanArtistStr, cleanTitleStr, expectedDurationSec);
        if (ranked && ranked.length > 0) {
          // Prefer highest-scored candidate with valid parsed syncedLyrics
          for (const entry of ranked) {
            const candidate = entry.item;
            if (candidate.syncedLyrics) {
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
          // Fallback to highest-scored candidate with plainLyrics
          for (const entry of ranked) {
            const candidate = entry.item;
            if (candidate.plainLyrics && candidate.plainLyrics.trim()) {
              return {
                source: 'lrclib',
                syncedVerses: [],
                plainLyrics: candidate.plainLyrics,
                duration: Number(candidate.duration) || 0
              };
            }
          }
        }
      }
    } catch (e) {
      // Continue to fallback
    }

    // 2. Fallback: lyrics.ovh plain text
    if (cleanArtistStr && cleanTitleStr) {
      try {
        const ovhUrl = 'https://api.lyrics.ovh/v1/' + encodeURIComponent(cleanArtistStr) + '/' + encodeURIComponent(cleanTitleStr);
        const res = await fetch(ovhUrl);
        if (res.ok) {
          const data = await res.json();
          if (data && data.lyrics) {
            return {
              source: 'lyrics.ovh',
              syncedVerses: [],
              plainLyrics: data.lyrics
            };
          }
        }
      } catch (e) {
        // Ignore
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

      const result = await fetchBestLyricsForTrack(artist, title, expectedDurationSec);
      if (!result) {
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
        state.audioTimelineEnabled = Boolean(state.audioUrl);
        d.rawLyricsInput.value = adapted.map(v => v.text).join('\n');
        if (CLS.runLyricsConversion) CLS.runLyricsConversion(d.langSelect.value, true);
        if (CLS.renderVerseSyncEditor) CLS.renderVerseSyncEditor();
        CLS.showToast('Letra sincronizada (LRC) cargada y adaptada al código');
      } else if (result.plainLyrics) {
        const cleanLines = result.plainLyrics
          .replace(/\r\n/g, '\n')
          .split('\n')
          .map(l => l.trim())
          .filter(l => l && !/^Paroles de la chanson/i.test(l))
          .slice(0, isPreview ? 10 : 22);
        const joined = cleanLines.join('\n');
        d.rawLyricsInput.value = joined;
        state.syncedVerses = CLS.buildEvenTimelineFromRawText(joined, dur, state.audioStartSec);
        state.audioTimelineEnabled = Boolean(state.audioUrl);
        if (CLS.runLyricsConversion) CLS.runLyricsConversion(d.langSelect.value, true);
        if (CLS.renderVerseSyncEditor) CLS.renderVerseSyncEditor();
        CLS.showToast('Letra encontrada y convertida a código');
      }
    } finally {
      d.fetchLyricsApiBtn.disabled = false;
      d.fetchLyricsApiBtn.textContent = '🔍 Buscar letra';
    }
  }

  // --- UNIFIED 1-CLICK SMART SONG SEARCH (Audio + Synced Lyrics + Auto Code) ---
  async function searchSmartSongCatalog(queryInputEl, buttonEl, resultsContainerEl) {
    const d = CLS.dom;
    const q = (queryInputEl.value.trim() || (d.songTitleInput.value.trim() + ' ' + d.artistInput.value.trim()).trim());
    if (!q) {
      CLS.showToast('Escribe el nombre de una canción o artista para buscar');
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
        row.className = 'flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[#12131b] border border-white/10 hover:border-emerald-400/50 transition';

        const left = document.createElement('div');
        left.className = 'flex items-center gap-2.5 min-w-0';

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
        aName.textContent = (track.artistName || '') + (track.collectionName ? ' • ' + track.collectionName : '');
        info.appendChild(tName);
        info.appendChild(aName);

        left.appendChild(img);
        left.appendChild(info);

        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold shrink-0 transition flex items-center gap-1';
        useBtn.textContent = '⚡ Cargar Todo';
        useBtn.addEventListener('click', () => {
          autoSetupSongAndLyrics(track, useBtn, resultsContainerEl);
        });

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
      const cleanTitle = (track.trackName || 'Cancion').replace(/\s*\((feat\.|with|remastered|live)[^)]*\)/gi, '').trim();
      const cleanArtist = (track.artistName || '').trim();

      d.songTitleInput.value = track.trackName || cleanTitle;
      d.artistInput.value = cleanArtist;
      state.isFullLocalTrack = false;
      resetAudioSyncOffset();
      setCoverArt(track.artworkUrl100 || track.artworkUrl60 || '');

      const trackDurFromCatalog = (track && Number(track.trackTimeMillis) > 0)
        ? Number(track.trackTimeMillis) / 1000
        : 0;
      const audioElemDur = (d.songAudio && d.songAudio.duration && isFinite(d.songAudio.duration))
        ? d.songAudio.duration
        : 0;
      const expectedDurationSec = trackDurFromCatalog > 35
        ? trackDurFromCatalog
        : (state.isFullLocalTrack
          ? (state.audioDurationSec > 35 ? state.audioDurationSec : (audioElemDur > 35 ? audioElemDur : 0))
          : 0);

      // 1. Load Audio (as Blob when CORS permits so auto-video export includes music!) and Fetch Synced Lyrics in parallel
      const label = '🎧 ' + (track.trackName || 'Audio') + ' (30s)';
      const [, lyricsResult] = await Promise.all([
        loadAudioUrlForPlaybackAndExport(track.previewUrl, label, false),
        fetchBestLyricsForTrack(cleanArtist, cleanTitle, expectedDurationSec)
      ]);

      // 2. Populate editable verses + timestamps
      if (lyricsResult && lyricsResult.syncedVerses && lyricsResult.syncedVerses.length > 0) {
        state.rawSyncedVerses = lyricsResult.syncedVerses.slice();
        const adapted = CLS.adaptLrcVersesForAudio(lyricsResult.syncedVerses, true, 29.5);
        state.syncedVerses = adapted;
        d.rawLyricsInput.value = adapted.map(v => v.text).join('\n');
      } else if (lyricsResult && lyricsResult.plainLyrics) {
        const lines = lyricsResult.plainLyrics
          .replace(/\r\n/g, '\n')
          .split('\n')
          .map(l => l.trim())
          .filter(l => l && !/^Paroles de la chanson/i.test(l))
          .slice(0, 10);
        const joined = lines.join('\n');
        d.rawLyricsInput.value = joined;
        state.syncedVerses = CLS.buildEvenTimelineFromRawText(joined, 29, 0);
      } else {
        // Keep current textarea lyrics and fit them to the 30s track
        state.syncedVerses = CLS.buildEvenTimelineFromRawText(d.rawLyricsInput.value, 29, 0);
      }

      state.audioTimelineEnabled = true;
      if (d.syncAudioTimelineToggle) d.syncAudioTimelineToggle.checked = true;

      // 3. Convert to selected language, build exact timeline schedule, render editor & start preview!
      if (CLS.applyVisualSettings) CLS.applyVisualSettings();
      if (CLS.runLyricsConversion) CLS.runLyricsConversion(d.langSelect.value, true);
      if (CLS.renderVerseSyncEditor) CLS.renderVerseSyncEditor();
      if (containerToCollapse) {
        containerToCollapse.classList.add('hidden');
        containerToCollapse.classList.remove('flex');
      }

      if (CLS.startPlayback) CLS.startPlayback(true);

      const mixNote = state.audioCanMixInExport ? 'Audio + Letra + Código listos para descargar video' : 'Audio + Letra listos';
      CLS.showToast('⚡ ' + mixNote);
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
  CLS.loadYouTubeLink = loadYouTubeLink;
  CLS.applyAudioRangeBounds = applyAudioRangeBounds;
  CLS.setYtStatus = setYtStatus;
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
