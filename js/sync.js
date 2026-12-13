(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  // Parse LRC string `[mm:ss.xx] Verse text` (with optional `[offset:±ms]`) -> Array<{ time: number, text: string }>
  function parseLrcLyrics(lrcText) {
    if (!lrcText || typeof lrcText !== 'string') return [];
    const lines = lrcText.replace(/\r\n/g, '\n').split('\n');
    const parsed = [];
    const timeTagRx = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
    const offsetTagRx = /\[offset\s*:\s*([+-]?\d+(?:\.\d+)?)\s*\]/i;

    // Extract optional global LRC [offset:±ms] header tag (in seconds)
    let offsetSec = 0;
    for (const rawLine of lines) {
      const offMatch = rawLine.match(offsetTagRx);
      if (offMatch) {
        const msVal = parseFloat(offMatch[1]);
        if (isFinite(msVal)) {
          offsetSec = msVal / 1000;
        }
      }
    }

    for (const rawLine of lines) {
      let match;
      const timestamps = [];
      timeTagRx.lastIndex = 0;
      while ((match = timeTagRx.exec(rawLine)) !== null) {
        const mins = parseInt(match[1], 10) || 0;
        const secs = parseInt(match[2], 10) || 0;
        let ms = 0;
        if (match[3]) {
          const frac = match[3].padEnd(3, '0').slice(0, 3);
          ms = parseInt(frac, 10) || 0;
        }
        const adjusted = Math.max(0, mins * 60 + secs + ms / 1000 + offsetSec);
        timestamps.push(Number(adjusted.toFixed(3)));
      }
      const text = rawLine.replace(/\[[^\]]*\]/g, '').trim();
      if (timestamps.length > 0 && text && !/^(by|offset|al|ar|ti|length):/i.test(text)) {
        timestamps.forEach(t => parsed.push({ time: t, text }));
      }
    }

    parsed.sort((a, b) => a.time - b.time);
    return parsed;
  }

  function formatSecondsLabel(sec) {
    const safe = Math.max(0, Number(sec) || 0);
    const mins = Math.floor(safe / 60);
    const rem = (safe % 60).toFixed(1).padStart(4, '0');
    return mins > 0 ? `${mins}:${rem}` : `${safe.toFixed(1)}s`;
  }

  // Distribute plain text lines evenly across clip duration
  function buildEvenTimelineFromRawText(rawText, clipDurationSec, offsetStartSec) {
    const cleanLines = String(rawText || '')
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);

    if (cleanLines.length === 0) return [];
    const startBase = Number(offsetStartSec) || 0;
    const usableDur = Math.max(6, (Number(clipDurationSec) || 28) - 2.2);
    const step = cleanLines.length > 1 ? usableDur / cleanLines.length : usableDur * 0.5;

    return cleanLines.map((text, idx) => ({
      time: Number((startBase + 0.4 + idx * step).toFixed(2)),
      text
    }));
  }

  function getEffectiveAudioRange() {
    const state = CLS.state || {};
    const d = CLS.dom || {};
    const songDur = (d.songAudio && d.songAudio.duration && isFinite(d.songAudio.duration))
      ? d.songAudio.duration
      : 0;
    const fullDur = songDur > 0
      ? songDur
      : (state.audioDurationSec && isFinite(state.audioDurationSec) && state.audioDurationSec > 0
        ? state.audioDurationSec
        : (state.isFullLocalTrack ? 210 : (state.audioUrl ? 29.5 : 28)));
    const startSec = Math.max(0, Math.min(Math.max(0, fullDur - 0.5), Number(state.audioStartSec) || 0));
    const rawEnd = Number(state.audioEndSec) || 0;
    const endSec = (rawEnd > startSec + 0.5) ? Math.min(fullDur, rawEnd) : fullDur;
    return {
      durationSec: Number(fullDur.toFixed(2)),
      startSec: Number(startSec.toFixed(2)),
      endSec: Number(endSec.toFixed(2)),
      spanSec: Number(Math.max(1, endSec - startSec).toFixed(2))
    };
  }

  // Extract best chorus/snippet from full LRC to fit a 30s Reel preview or full/ranged track
  function adaptLrcVersesForAudio(lrcEntries, isPreview30s, audioDurationSec, startSec, endSec) {
    if (!Array.isArray(lrcEntries) || lrcEntries.length === 0) return [];

    if (!isPreview30s) {
      const state = CLS.state || {};
      const maxDur = (audioDurationSec && isFinite(audioDurationSec) && audioDurationSec > 0)
        ? audioDurationSec
        : (state.audioDurationSec && isFinite(state.audioDurationSec) && state.audioDurationSec > 0
          ? state.audioDurationSec
          : 240);
      const rangeStart = Math.max(0, Number(startSec !== undefined ? startSec : state.audioStartSec) || 0);
      const explicitEnd = endSec !== undefined ? Number(endSec) : Number(state.audioEndSec);
      const rangeEnd = (explicitEnd > rangeStart + 1) ? Math.min(maxDur, explicitEnd) : maxDur;

      const filtered = lrcEntries
        .filter(v => v.time >= Math.max(0, rangeStart - 0.5) && v.time <= rangeEnd + 0.5)
        .slice(0, 200)
        .map(v => ({ time: Number(v.time.toFixed(2)), text: v.text }));

      if (filtered.length > 0) return filtered;

      const fallbackSlice = lrcEntries.slice(0, 12);
      const span = Math.max(4, rangeEnd - rangeStart - 1.2);
      const step = fallbackSlice.length > 1 ? span / fallbackSlice.length : span * 0.5;
      return fallbackSlice.map((v, idx) => ({
        time: Number((rangeStart + 0.4 + idx * step).toFixed(2)),
        text: v.text
      }));
    }

    // For a 30s iTunes preview, previews usually capture a vibrant 30s window (often first verse/chorus ~0-30s or ~30-60s).
    // Take a punchy 8-12 verse block and normalize timestamps to 0.4s..27.5s so every verse animates cleanly inside the 30s clip!
    const slice = lrcEntries.slice(0, 10);
    if (slice.length === 0) return [];

    const firstT = slice[0].time;
    const lastT = slice[slice.length - 1].time;
    const span = Math.max(1, lastT - firstT);
    const targetSpan = Math.min(24.5, Math.max(14, span));

    return slice.map((item, idx) => {
      const rel = span > 0.5 ? ((item.time - firstT) / span) * targetSpan : idx * 2.4;
      return {
        time: Number((0.5 + rel).toFixed(2)),
        text: item.text
      };
    });
  }

  // Extract the character range `[prefixLen, lyricEndIdx)` of the actual sung lyric inside a code line
  function extractLyricSpan(codeLine) {
    const line = String(codeLine || '');
    if (!line) return { prefixLen: 0, lyricEndIdx: 0 };

    // 1. Double-quoted string literal (Python, JS/TS, Java, C++, Rust, Go)
    let bestDq = null;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"' && (i === 0 || line[i - 1] !== '\\')) {
        let j = i + 1;
        while (j < line.length) {
          if (line[j] === '\\') { j += 2; continue; }
          if (line[j] === '"') break;
          j++;
        }
        if (j < line.length && j > i + 1) {
          const cand = { prefixLen: i + 1, lyricEndIdx: j };
          if (!bestDq || (cand.lyricEndIdx - cand.prefixLen) > (bestDq.lyricEndIdx - bestDq.prefixLen)) {
            bestDq = cand;
          }
          i = j;
        }
      }
    }
    if (bestDq) return bestDq;

    // 2. Single-quoted string literal (SQL e.g. WHERE momento = '...')
    let bestSq = null;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === "'" && (i === 0 || (line[i - 1] !== '\\' && line[i - 1] !== '&'))) {
        let j = i + 1;
        while (j < line.length) {
          if (line[j] === '\\') { j += 2; continue; }
          if (line[j] === "'" && line[j + 1] === "'") { j += 2; continue; }
          if (line[j] === "'") break;
          j++;
        }
        if (j < line.length && j > i + 1) {
          const cand = { prefixLen: i + 1, lyricEndIdx: j };
          if (!bestSq || (cand.lyricEndIdx - cand.prefixLen) > (bestSq.lyricEndIdx - bestSq.prefixLen)) {
            bestSq = cand;
          }
          i = j;
        }
      }
    }
    if (bestSq) return bestSq;

    // 2.5 HTML element inner text (`<p class="lyric">Text...</p>`)
    const htmlInner = line.match(/>([^<>]+)<\//);
    if (htmlInner && htmlInner[1].trim().length > 0) {
      const startIdx = htmlInner.index + 1;
      return { prefixLen: startIdx, lyricEndIdx: startIdx + htmlInner[1].length };
    }

    // 3. Comment-embedded lyric (`# ...`, `// ...`, `-- ...`)
    const commentMatch = line.match(/(?:\/\/|#|--)\s*/);
    if (commentMatch) {
      const startIdx = commentMatch.index + commentMatch[0].length;
      if (startIdx > 0 && startIdx < line.length) {
        return { prefixLen: startIdx, lyricEndIdx: line.length };
      }
    }

    return { prefixLen: 0, lyricEndIdx: line.length };
  }

  // Detect unmapped control-flow lead-in lines (`if sentir:`, `for ...`, etc.) that introduce the following verse
  function isControlFlowLeadIn(codeLine) {
    const trimmed = String(codeLine || '').trim();
    if (!trimmed) return false;
    if (/^[\}\]\);]+$/.test(trimmed)) return false;
    return /^(if\b|elif\b|else\b|for\b|while\b|switch\b|case\b|try\b|catch\b|finally\b|match\b|with\b|when\b|loop\b|do\b)/i.test(trimmed);
  }

  const SONG_SYNC_PROFILES = {
    balada: {
      label: '🌹 Balada / Lenta',
      fillRatio: 0.80,
      maxVerseSec: 7.8,
      minVocalSecPerChar: 0.055,
      controlLeadSec: 0.40,
      prefixLeadMin: 0.24,
      prefixLeadMax: 0.42,
      prefixSecPerChar: 0.016,
      suffixMaxSec: 0.14,
      closingDurSec: 0.28
    },
    pop: {
      label: '🎵 Pop / Rock / Cumbia',
      fillRatio: 0.85,
      maxVerseSec: 5.8,
      minVocalSecPerChar: 0.042,
      controlLeadSec: 0.30,
      prefixLeadMin: 0.20,
      prefixLeadMax: 0.34,
      prefixSecPerChar: 0.013,
      suffixMaxSec: 0.11,
      closingDurSec: 0.22
    },
    urbano: {
      label: '🔥 Reggaetón / Rítmica',
      fillRatio: 0.89,
      maxVerseSec: 4.4,
      minVocalSecPerChar: 0.032,
      controlLeadSec: 0.24,
      prefixLeadMin: 0.15,
      prefixLeadMax: 0.26,
      prefixSecPerChar: 0.010,
      suffixMaxSec: 0.09,
      closingDurSec: 0.18
    },
    rap: {
      label: '⚡ Rap / Trap / Rápida',
      fillRatio: 0.93,
      maxVerseSec: 3.4,
      minVocalSecPerChar: 0.022,
      controlLeadSec: 0.18,
      prefixLeadMin: 0.12,
      prefixLeadMax: 0.20,
      prefixSecPerChar: 0.008,
      suffixMaxSec: 0.07,
      closingDurSec: 0.14
    }
  };

  const INTRO_PACE_PRESETS = {
    suave: { msPerChar: 74, linePauseSec: 0.24, maxIntroSec: 6.8 },
    normal: { msPerChar: 54, linePauseSec: 0.16, maxIntroSec: 4.8 },
    rapida: { msPerChar: 36, linePauseSec: 0.09, maxIntroSec: 2.8 }
  };

  function medianValue(nums) {
    if (!nums || nums.length === 0) return 0;
    const sorted = nums.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function detectSongPaceProfile(verses) {
    if (!Array.isArray(verses) || verses.length < 2) return 'pop';
    const gaps = [];
    const cpsList = [];
    for (let i = 0; i < verses.length - 1; i++) {
      const t0 = Number(verses[i].time) || 0;
      const t1 = Number(verses[i + 1].time) || 0;
      const gap = t1 - t0;
      if (gap >= 0.4 && gap <= 14) {
        gaps.push(gap);
        const chars = Math.max(4, String(verses[i].text || '').trim().length);
        cpsList.push(chars / gap);
      }
    }
    if (gaps.length === 0) return 'pop';
    const medGap = medianValue(gaps);
    const medCps = medianValue(cpsList);

    if (medGap <= 2.1 || medCps >= 18.5) return 'rap';
    if (medGap <= 3.0 || medCps >= 13.5) return 'urbano';
    if (medGap >= 4.5 || medCps <= 9.2) return 'balada';
    return 'pop';
  }

  function getActiveSongPaceProfile(verses) {
    const state = CLS.state || {};
    const d = CLS.dom || {};
    const selected = (d.songPaceSelect && d.songPaceSelect.value) || state.songPace || 'auto';
    const detectedKey = detectSongPaceProfile(verses || state.syncedVerses || []);
    const activeKey = (selected !== 'auto' && SONG_SYNC_PROFILES[selected]) ? selected : detectedKey;
    const profile = SONG_SYNC_PROFILES[activeKey] || SONG_SYNC_PROFILES.pop;
    return Object.assign({ key: activeKey, detectedKey, isAuto: selected === 'auto' }, profile);
  }

  function getEffectiveVerseTime(rawTime, overrideOffsetSec) {
    const state = CLS.state || {};
    const offset = overrideOffsetSec !== undefined
      ? (Number(overrideOffsetSec) || 0)
      : (Number(state.audioSyncOffsetSec) || 0);
    return Number(Math.max(0, (Number(rawTime) || 0) + offset).toFixed(3));
  }

  // Build per-code-line schedule `{ startSec, lyricStartSec, lyricEndSec, endSec, prefixLen, lyricEndIdx, prefixLeadSec, msPerChar, verseIdx }`
  function computeCodeSchedule() {
    const state = CLS.state;
    const verses = state.syncedVerses || [];
    const lines = state.lines || [];
    const mapping = state.lineToLyricIdx || [];
    const syncOffsetSec = Number(state.audioSyncOffsetSec) || 0;

    if (!state.audioTimelineEnabled || verses.length === 0 || lines.length === 0) {
      state.codeSchedule = [];
      state.codeScheduleOffsetSec = syncOffsetSec;
      return;
    }

    const range = getEffectiveAudioRange();
    const rangeStart = range.startSec;
    const hasExplicitEnd = Boolean(
      state.audioEndSec && isFinite(state.audioEndSec) && Number(state.audioEndSec) > rangeStart + 0.5
    );

    const effectiveVerseTimes = verses.map(v => Math.max(0, (Number(v.time) || 0) + syncOffsetSec));
    const maxVerseTime = effectiveVerseTimes.reduce((acc, t) => Math.max(acc, t), rangeStart);
    const rangeEnd = hasExplicitEnd
      ? range.endSec
      : Math.max(range.endSec, maxVerseTime + 4.0);

    const schedule = new Array(lines.length);

    // Group code lines by verseIdx
    const verseGroups = new Map();
    let firstMappedLineIdx = -1;
    for (let i = 0; i < lines.length; i++) {
      const vIdx = mapping[i];
      if (typeof vIdx === 'number' && verses[vIdx]) {
        if (firstMappedLineIdx === -1) firstMappedLineIdx = i;
        if (!verseGroups.has(vIdx)) verseGroups.set(vIdx, []);
        verseGroups.get(vIdx).push(i);
      }
    }

    const paceProfile = getActiveSongPaceProfile(verses);
    const introKey = (CLS.dom && CLS.dom.introPaceSelect && CLS.dom.introPaceSelect.value) || state.introPace || 'suave';
    const introCfg = INTRO_PACE_PRESETS[introKey] || INTRO_PACE_PRESETS.suave;
    state.activeSongPaceKey = paceProfile.key;
    if (CLS.dom && CLS.dom.songPaceBadge) {
      CLS.dom.songPaceBadge.textContent = (paceProfile.isAuto ? 'Auto: ' : '') + paceProfile.label;
    }

    const CONTROL_LEAD_SEC = paceProfile.controlLeadSec;
    const calcPrefixLead = (prefixLen) => {
      if (prefixLen <= 0) return 0;
      return Number(
        Math.min(paceProfile.prefixLeadMax, Math.max(paceProfile.prefixLeadMin, prefixLen * paceProfile.prefixSecPerChar)).toFixed(3)
      );
    };

    // Estimate how much lead-in time each verse needs before its vocal start
    const verseLeadNeed = new Array(verses.length).fill(0);
    for (let vIdx = 0; vIdx < verses.length; vIdx++) {
      const group = verseGroups.get(vIdx);
      if (!group || group.length === 0) continue;
      const firstLineIdx = group[0];
      const spanInfo = extractLyricSpan(lines[firstLineIdx]);
      const pLead = calcPrefixLead(spanInfo.prefixLen);
      const hasCtrlBefore = firstLineIdx > 0 && mapping[firstLineIdx - 1] == null && isControlFlowLeadIn(lines[firstLineIdx - 1]);
      verseLeadNeed[vIdx] = pLead + (hasCtrlBefore ? CONTROL_LEAD_SEC : 0);
    }

    // 1. Verse-mapped lines with lyric-anchored timing adapted to song pace
    for (let vIdx = 0; vIdx < verses.length; vIdx++) {
      const group = verseGroups.get(vIdx);
      if (!group || group.length === 0) continue;

      const rawVStart = effectiveVerseTimes[vIdx];
      const vStart = hasExplicitEnd
        ? Math.min(rawVStart, Math.max(rangeStart, rangeEnd - 0.4))
        : rawVStart;

      const nextVerseExists = vIdx + 1 < verses.length;
      const nextRawStart = nextVerseExists
        ? Math.max(vStart + 0.45, effectiveVerseTimes[vIdx + 1])
        : Math.max(vStart + 1.8, rangeEnd - 0.4);
      const nextStartClamped = hasExplicitEnd ? Math.min(rangeEnd, nextRawStart) : nextRawStart;

      const nextLeadReserve = nextVerseExists ? Math.min(0.68, (verseLeadNeed[vIdx + 1] || 0) + 0.05) : 0.08;
      const maxGapForVerse = Math.max(0.32, (nextStartClamped - vStart) - nextLeadReserve);
      const maxAvail = Math.max(0.35, rangeEnd - vStart - 0.1);
      const naturalFill = (nextStartClamped - vStart) * paceProfile.fillRatio;
      const totalLyricChars = Math.max(1, group.reduce((acc, li) => {
        const sp = extractLyricSpan(lines[li] || '');
        return acc + Math.max(1, sp.lyricEndIdx - sp.prefixLen);
      }, 0));
      const readableFloor = Math.min(maxGapForVerse, totalLyricChars * paceProfile.minVocalSecPerChar);
      const totalBudget = Math.max(
        0.32,
        Math.min(paceProfile.maxVerseSec, maxAvail, maxGapForVerse, Math.max(naturalFill, readableFloor))
      );
      const totalGroupChars = Math.max(1, group.reduce((acc, li) => acc + Math.max(1, lines[li].length), 0));

      let cursorSec = vStart;
      group.forEach((lineIdx, k) => {
        const lineText = lines[lineIdx] || '';
        const lineLen = Math.max(1, lineText.length);
        const spanInfo = extractLyricSpan(lineText);
        const prefixLen = spanInfo.prefixLen;
        const lyricEndIdx = spanInfo.lyricEndIdx;
        const suffixLen = Math.max(0, lineLen - lyricEndIdx);

        const charWeight = lineLen / totalGroupChars;
        const lyricBudget = Math.max(0.20, totalBudget * charWeight);
        const suffixDur = suffixLen > 0 ? Math.min(paceProfile.suffixMaxSec, Math.max(0.04, suffixLen * 0.014)) : 0;

        const desiredPrefixLead = calcPrefixLead(prefixLen);
        const lyricStart = cursorSec;
        const rawStart = k === 0 ? Math.max(0, lyricStart - desiredPrefixLead) : lyricStart;
        const actualPrefixLead = Math.max(0, lyricStart - rawStart);

        const lyricEnd = lyricStart + lyricBudget;
        const lineEnd = lyricEnd + suffixDur;
        cursorSec = lineEnd + 0.05;

        const lyricCharCount = Math.max(1, lyricEndIdx - prefixLen);
        schedule[lineIdx] = {
          startSec: Number(rawStart.toFixed(3)),
          lyricStartSec: Number(lyricStart.toFixed(3)),
          lyricEndSec: Number(lyricEnd.toFixed(3)),
          endSec: Number(lineEnd.toFixed(3)),
          prefixLen,
          lyricEndIdx,
          prefixLeadSec: Number(actualPrefixLead.toFixed(3)),
          msPerChar: Math.max(16, Math.min(135, Math.round((lyricBudget * 1000) / lyricCharCount))),
          verseIdx: vIdx,
          isIntro: false
        };
      });
    }

    // 2. Pre-header lines (smooth, cinematic code entrance — never rushed into 1.2s!)
    if (firstMappedLineIdx > 0) {
      const hasLeadingCtrl = isControlFlowLeadIn(lines[firstMappedLineIdx - 1]);
      const preEndIdx = hasLeadingCtrl ? firstMappedLineIdx - 1 : firstMappedLineIdx;
      const firstMappedStart = schedule[firstMappedLineIdx] ? schedule[firstMappedLineIdx].startSec : rangeStart;
      const preFinishTarget = hasLeadingCtrl
        ? Math.max(rangeStart, firstMappedStart - CONTROL_LEAD_SEC - 0.06)
        : Math.max(rangeStart, firstMappedStart - 0.08);

      if (preEndIdx > 0) {
        const availPre = preFinishTarget - rangeStart;
        if (availPre <= 0.04) {
          for (let k = 0; k < preEndIdx; k++) {
            schedule[k] = {
              startSec: Number(rangeStart.toFixed(3)),
              lyricStartSec: Number(rangeStart.toFixed(3)),
              lyricEndSec: Number(rangeStart.toFixed(3)),
              endSec: Number(rangeStart.toFixed(3)),
              prefixLen: 0,
              lyricEndIdx: lines[k].length,
              prefixLeadSec: 0,
              msPerChar: 40,
              verseIdx: null,
              isIntro: true
            };
          }
        } else {
          const preLengths = [];
          let totalPreChars = 0;
          for (let k = 0; k < preEndIdx; k++) {
            const len = Math.max(4, (lines[k] || '').trim().length);
            preLengths.push(len);
            totalPreChars += len;
          }

          // Natural readable intro duration proportional to total header characters + breathing pauses
          const desiredPreDur = Math.min(
            introCfg.maxIntroSec,
            Math.max(1.25, (totalPreChars * introCfg.msPerChar) / 1000 + preEndIdx * introCfg.linePauseSec)
          );
          const preWindow = Math.min(availPre, desiredPreDur);
          // Start gently after rangeStart if intro fits comfortably, otherwise anchor cleanly before verse 1
          const preStart = (availPre > preWindow + 0.35)
            ? Math.max(rangeStart + 0.25, preFinishTarget - preWindow)
            : rangeStart;

          const pauseRatio = preEndIdx > 1 ? Math.min(0.24, (preEndIdx * introCfg.linePauseSec) / Math.max(0.4, preWindow)) : 0.06;
          const typingBudget = preWindow * (1 - pauseRatio);
          const pauseEach = preEndIdx > 1 ? (preWindow * pauseRatio) / preEndIdx : 0;

          let curIntro = preStart;
          for (let k = 0; k < preEndIdx; k++) {
            const weight = preLengths[k] / Math.max(1, totalPreChars);
            const dur = Math.max(0.14, typingBudget * weight);
            const s = curIntro;
            const e = Math.min(preFinishTarget, s + dur);
            curIntro = Math.min(preFinishTarget, e + pauseEach);
            const len = Math.max(1, lines[k].length);
            schedule[k] = {
              startSec: Number(s.toFixed(3)),
              lyricStartSec: Number(s.toFixed(3)),
              lyricEndSec: Number(e.toFixed(3)),
              endSec: Number(e.toFixed(3)),
              prefixLen: 0,
              lyricEndIdx: lines[k].length,
              prefixLeadSec: 0,
              msPerChar: Math.max(26, Math.min(120, Math.round(((e - s) * 1000) / len))),
              verseIdx: null,
              isIntro: true
            };
          }
        }
      }
    }

    // 3. Fill unmapped lines: anchor control-flow lead-ins right BEFORE their following verse,
    //    and place blank / closing-brace lines smoothly after their preceding line
    let lastEnd = rangeStart;
    for (let i = 0; i < lines.length; i++) {
      if (schedule[i]) {
        if (i > 0 && schedule[i - 1] && schedule[i].startSec < schedule[i - 1].endSec) {
          const clampedStart = Math.min(schedule[i].lyricStartSec, schedule[i - 1].endSec);
          schedule[i].startSec = Number(clampedStart.toFixed(3));
          schedule[i].prefixLeadSec = Number(Math.max(0, schedule[i].lyricStartSec - schedule[i].startSec).toFixed(3));
        }
        lastEnd = Math.max(lastEnd, schedule[i].endSec);
        continue;
      }

      const lineText = lines[i] || '';
      const trimmed = lineText.trim();
      const nextItem = (i + 1 < lines.length) ? schedule[i + 1] : null;
      const precedesVerse = Boolean(nextItem && typeof nextItem.verseIdx === 'number');

      if (precedesVerse && isControlFlowLeadIn(lineText)) {
        const anchorEnd = Math.max(lastEnd, nextItem.startSec - 0.01);
        const anchorStart = Math.max(lastEnd, nextItem.startSec - CONTROL_LEAD_SEC);
        const s = Math.min(anchorStart, anchorEnd);
        const e = Math.max(s + 0.04, Math.min(nextItem.startSec, anchorEnd));
        const len = Math.max(1, lineText.length);
        schedule[i] = {
          startSec: Number(s.toFixed(3)),
          lyricStartSec: Number(s.toFixed(3)),
          lyricEndSec: Number(e.toFixed(3)),
          endSec: Number(e.toFixed(3)),
          prefixLen: 0,
          lyricEndIdx: lineText.length,
          prefixLeadSec: 0,
          msPerChar: Math.max(10, Math.min(60, Math.round(((e - s) * 1000) / len))),
          verseIdx: null
        };
        lastEnd = schedule[i].endSec;
      } else {
        const baseDur = trimmed === '' ? 0.06 : 0.18;
        let nextSchedStart = Infinity;
        for (let j = i + 1; j < lines.length; j++) {
          if (schedule[j]) {
            nextSchedStart = schedule[j].startSec;
            break;
          }
        }
        const s = lastEnd;
        const maxE = isFinite(nextSchedStart) ? Math.max(s + 0.02, nextSchedStart - 0.01) : s + baseDur;
        const e = Math.min(s + baseDur, maxE);
        schedule[i] = {
          startSec: Number(s.toFixed(3)),
          lyricStartSec: Number(s.toFixed(3)),
          lyricEndSec: Number(e.toFixed(3)),
          endSec: Number(e.toFixed(3)),
          prefixLen: 0,
          lyricEndIdx: lineText.length,
          prefixLeadSec: 0,
          msPerChar: 18,
          verseIdx: null
        };
        lastEnd = schedule[i].endSec;
      }
    }

    state.codeSchedule = schedule;
    state.codeScheduleOffsetSec = syncOffsetSec;
  }

  CLS.SONG_SYNC_PROFILES = SONG_SYNC_PROFILES;
  CLS.INTRO_PACE_PRESETS = INTRO_PACE_PRESETS;
  CLS.detectSongPaceProfile = detectSongPaceProfile;
  CLS.getActiveSongPaceProfile = getActiveSongPaceProfile;
  CLS.parseLrcLyrics = parseLrcLyrics;
  CLS.formatSecondsLabel = formatSecondsLabel;
  CLS.getEffectiveAudioRange = getEffectiveAudioRange;
  CLS.getEffectiveVerseTime = getEffectiveVerseTime;
  CLS.extractLyricSpan = extractLyricSpan;
  CLS.buildEvenTimelineFromRawText = buildEvenTimelineFromRawText;
  CLS.adaptLrcVersesForAudio = adaptLrcVersesForAudio;
  CLS.computeCodeSchedule = computeCodeSchedule;
  CLS.buildScheduleFromSyncedVerses = computeCodeSchedule;
})();
