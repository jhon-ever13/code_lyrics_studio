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

  function parseMinuteInput(str) {
    if (typeof str === 'number') {
      return (isFinite(str) && str >= 0) ? Number(str.toFixed(3)) : null;
    }
    if (typeof str !== 'string') return null;
    const raw = str.trim().toLowerCase().replace(',', '.');
    if (!raw) return null;

    // Format: hh:mm:ss(.fff) or mm:ss(.fff)
    const colonMatch = raw.match(/^(?:(\d{1,2}):)?(\d{1,3}):(\d{1,2}(?:\.\d+)?)$/);
    if (colonMatch) {
      const hrs = colonMatch[1] !== undefined ? parseInt(colonMatch[1], 10) : 0;
      const mins = parseInt(colonMatch[2], 10);
      const secs = parseFloat(colonMatch[3]);
      if (!isFinite(hrs) || !isFinite(mins) || !isFinite(secs) || secs < 0 || secs >= 60) {
        return null;
      }
      if (colonMatch[1] !== undefined && mins >= 60) return null;
      return Number((hrs * 3600 + mins * 60 + secs).toFixed(3));
    }

    // Format: "1m30s", "1m 30.5s", "2m"
    const msMatch = raw.match(/^(\d+(?:\.\d+)?)\s*m(?:in)?(?:\s*(\d+(?:\.\d+)?)\s*s?)?$/);
    if (msMatch) {
      const mins = parseFloat(msMatch[1]);
      const secs = msMatch[2] !== undefined ? parseFloat(msMatch[2]) : 0;
      if (!isFinite(mins) || !isFinite(secs) || mins < 0 || secs < 0) return null;
      return Number((mins * 60 + secs).toFixed(3));
    }

    // Format: "90", "90.5", "90s", "90.5 sec"
    const secMatch = raw.match(/^(\d+(?:\.\d+)?)\s*(?:s|sec|seg)?$/);
    if (secMatch) {
      const val = parseFloat(secMatch[1]);
      if (!isFinite(val) || val < 0) return null;
      return Number(val.toFixed(3));
    }

    return null;
  }

  function formatMinuteInput(sec) {
    const safe = Number(sec);
    const totalSec = (isFinite(safe) && safe > 0) ? Math.round(safe) : 0;
    const mins = Math.floor(totalSec / 60);
    const rem = totalSec % 60;
    return String(mins).padStart(2, '0') + ':' + String(rem).padStart(2, '0');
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

  // Smart envelope- & word-weighted timeline for plain lyrics (respects real instrumental intro, outro & verse lengths!)
  function buildSmartTimelineFromPlainText(rawText, clipDurationSec, offsetStartSec, audioAnalysis) {
    const cleanLines = String(rawText || '')
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);

    if (cleanLines.length === 0) return [];
    const startBase = Math.max(0, Number(offsetStartSec) || 0);
    const rawClipDur = Math.max(6, Number(clipDurationSec) || 28);
    const analysis = audioAnalysis || (CLS.state && CLS.state.audioAnalysis) || null;

    // 1. Respect detected instrumental intro when starting from beginning of a real analyzed song
    let leadIn = 0.5;
    if (analysis && !analysis.isEstimated && isFinite(Number(analysis.introEndSec)) && Number(analysis.introEndSec) > 1.0) {
      const detectedIntro = Number(analysis.introEndSec);
      if (startBase <= 1.0 && detectedIntro < rawClipDur * 0.35) {
        leadIn = Math.max(0.5, Math.min(26, detectedIntro));
      } else if (startBase > 1.0 && detectedIntro > startBase && detectedIntro < startBase + rawClipDur * 0.28) {
        leadIn = Math.max(0.5, detectedIntro - startBase);
      }
    } else if (startBase === 0 && rawClipDur >= 90) {
      // Gentle default lead-in for full songs before DSP finishes
      leadIn = Math.min(6.0, rawClipDur * 0.035);
    }

    // 2. Respect detected outro cutoff so final lines finish before trailing silence
    let effectiveSpan = rawClipDur;
    if (analysis && !analysis.isEstimated && isFinite(Number(analysis.outroStartSec)) && Number(analysis.outroStartSec) > startBase + 6) {
      const outroRel = Number(analysis.outroStartSec) - startBase;
      if (outroRel > leadIn + 4 && outroRel < rawClipDur) {
        effectiveSpan = outroRel;
      }
    }

    const tailReserve = Math.min(3.0, Math.max(1.2, effectiveSpan * 0.04));
    const usableDur = Math.max(4, effectiveSpan - leadIn - tailReserve);

    // 3. Blend proportional word/character weight (55%) + even musical pulse weight (45%)
    const weights = cleanLines.map((line) => {
      const words = line.split(/\s+/).filter(Boolean).length;
      const chars = Math.max(6, line.length);
      return chars * 0.65 + words * 3.5;
    });
    const avgWeight = weights.reduce((a, b) => a + b, 0) / Math.max(1, weights.length);
    const blended = weights.map((w) => 0.55 * w + 0.45 * avgWeight);
    const totalWeight = blended.reduce((a, b) => a + b, 0) || 1;

    let cursor = startBase + leadIn;
    return cleanLines.map((text, idx) => {
      const t = Number(cursor.toFixed(2));
      const step = (blended[idx] / totalWeight) * usableDur;
      cursor += step;
      return { time: t, text };
    });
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

    const state = CLS.state || {};
    const parsedStart = (startSec !== undefined && startSec !== null) ? Number(startSec) : NaN;
    const parsedEnd = (endSec !== undefined && endSec !== null) ? Number(endSec) : NaN;
    const hasExplicitStart = isFinite(parsedStart) && parsedStart > 0;
    const safeExplicitStart = isFinite(parsedStart) && parsedStart >= 0 ? parsedStart : 0;
    const hasExplicitEnd = isFinite(parsedEnd) && parsedEnd > safeExplicitStart + 1;
    const hasExplicitWindow = hasExplicitStart || hasExplicitEnd;

    if (hasExplicitWindow || !isPreview30s) {
      const lastEntryTime = lrcEntries.reduce((acc, v) => Math.max(acc, Number(v && v.time) || 0), 0);
      const providedDur = (audioDurationSec && isFinite(audioDurationSec) && audioDurationSec > 0)
        ? Number(audioDurationSec)
        : 0;
      const stateDur = (state.audioDurationSec && isFinite(state.audioDurationSec) && state.audioDurationSec > 0)
        ? Number(state.audioDurationSec)
        : 0;
      const fallbackDur = Math.max(240, lastEntryTime + 10);
      const maxDur = providedDur || stateDur || fallbackDur;

      const rangeStart = hasExplicitWindow
        ? Math.max(0, safeExplicitStart)
        : Math.max(0, Number(isFinite(parsedStart) ? parsedStart : state.audioStartSec) || 0);

      let rangeEnd;
      if (hasExplicitEnd) {
        rangeEnd = (providedDur > rangeStart + 1) ? Math.min(providedDur, parsedEnd) : parsedEnd;
      } else if (!hasExplicitWindow && Number(state.audioEndSec) > rangeStart + 1) {
        rangeEnd = Math.min(maxDur, Number(state.audioEndSec));
      } else {
        rangeEnd = Math.max(rangeStart + 2, maxDur);
      }

      const minT = Math.max(0, rangeStart - 0.35);
      const maxT = rangeEnd + 0.35;

      const filtered = lrcEntries
        .filter(v => {
          const t = Number(v && v.time);
          return isFinite(t) && t >= minT && t <= maxT;
        })
        .slice(0, 200)
        .map(v => ({ time: Number(Number(v.time).toFixed(2)), text: v.text }));

      if (filtered.length > 0) return filtered;

      let nearestIdx = lrcEntries.findIndex(v => (Number(v && v.time) || 0) >= rangeStart);
      if (nearestIdx === -1) nearestIdx = Math.max(0, lrcEntries.length - 10);
      const sliceCount = Math.max(4, Math.min(12, Math.round((rangeEnd - rangeStart) / 3.2) || 8));
      const sliceStart = Math.max(0, Math.min(Math.max(0, lrcEntries.length - sliceCount), nearestIdx));
      const fallbackSlice = lrcEntries.slice(sliceStart, sliceStart + sliceCount);
      const span = Math.max(3, (rangeEnd - rangeStart) - 1.2);
      const step = fallbackSlice.length > 1 ? span / fallbackSlice.length : span * 0.5;
      return fallbackSlice.map((v, idx) => ({
        time: Number((rangeStart + 0.4 + idx * step).toFixed(2)),
        text: v.text
      }));
    }

    // For a 30s iTunes preview without an explicit minute window,
    // take a punchy 8-10 verse block and normalize timestamps to 0.5s..25s so every verse animates cleanly inside the 30s clip!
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
      label: '🌹 Balada / Acústica',
      easingCurve: 'smooth',
      breakThresholdSec: 9.0,
      fillRatio: 0.78,
      maxVerseSec: 7.8,
      minVocalSecPerChar: 0.058,
      controlLeadSec: 0.42,
      prefixLeadMin: 0.24,
      prefixLeadMax: 0.42,
      prefixSecPerChar: 0.016,
      suffixMaxSec: 0.14,
      closingDurSec: 0.28
    },
    tropical: {
      label: '🎺 Cumbia / Salsa / Tropical',
      easingCurve: 'groove',
      breakThresholdSec: 7.0,
      fillRatio: 0.83,
      maxVerseSec: 5.8,
      minVocalSecPerChar: 0.044,
      controlLeadSec: 0.30,
      prefixLeadMin: 0.18,
      prefixLeadMax: 0.32,
      prefixSecPerChar: 0.013,
      suffixMaxSec: 0.11,
      closingDurSec: 0.22
    },
    pop: {
      label: '🎵 Pop / Rock / Indie',
      easingCurve: 'linear',
      breakThresholdSec: 7.5,
      fillRatio: 0.85,
      maxVerseSec: 5.6,
      minVocalSecPerChar: 0.042,
      controlLeadSec: 0.28,
      prefixLeadMin: 0.18,
      prefixLeadMax: 0.32,
      prefixSecPerChar: 0.012,
      suffixMaxSec: 0.10,
      closingDurSec: 0.20
    },
    urbano: {
      label: '🔥 Reggaetón / Urbano',
      easingCurve: 'groove',
      breakThresholdSec: 6.2,
      fillRatio: 0.89,
      maxVerseSec: 4.5,
      minVocalSecPerChar: 0.032,
      controlLeadSec: 0.22,
      prefixLeadMin: 0.14,
      prefixLeadMax: 0.25,
      prefixSecPerChar: 0.010,
      suffixMaxSec: 0.09,
      closingDurSec: 0.18
    },
    electronica: {
      label: '🎧 Electrónica / EDM',
      easingCurve: 'punch',
      breakThresholdSec: 6.5,
      fillRatio: 0.86,
      maxVerseSec: 4.8,
      minVocalSecPerChar: 0.036,
      controlLeadSec: 0.22,
      prefixLeadMin: 0.14,
      prefixLeadMax: 0.24,
      prefixSecPerChar: 0.010,
      suffixMaxSec: 0.08,
      closingDurSec: 0.16
    },
    rap: {
      label: '⚡ Rap / Trap / Hip-Hop',
      easingCurve: 'punch',
      breakThresholdSec: 5.0,
      fillRatio: 0.94,
      maxVerseSec: 3.4,
      minVocalSecPerChar: 0.022,
      controlLeadSec: 0.16,
      prefixLeadMin: 0.10,
      prefixLeadMax: 0.18,
      prefixSecPerChar: 0.007,
      suffixMaxSec: 0.06,
      closingDurSec: 0.13
    }
  };

  const INTRO_PACE_PRESETS = {
    suave: { msPerChar: 74, linePauseSec: 0.24, maxIntroSec: 6.8 },
    normal: { msPerChar: 54, linePauseSec: 0.16, maxIntroSec: 4.8 },
    rapida: { msPerChar: 36, linePauseSec: 0.09, maxIntroSec: 2.8 }
  };

  const PROFILE_KEYS = ['balada', 'tropical', 'pop', 'urbano', 'electronica', 'rap'];

  const GENRE_HINT_RULES = [
    {
      key: 'rap',
      weight: 4.4,
      tag: 'rap/hip-hop',
      rx: /\b(rap|trap|hip[\s-]?hop|freestyle|bzrp|bizarrap|drill|boom[\s-]?bap|cypher|eminem|kendrick|drake|travis\s+scott|trueno|duki|ysy|residente|canserbero|2pac|tupac|snoop\s+dogg|nicki\s+minaj)\b/i
    },
    {
      key: 'urbano',
      weight: 4.3,
      tag: 'reggaetón/urbano',
      rx: /\b(reggaeton|regueton|dembow|urbano|urban\s+latino|latin\s+urban|perreo|bad\s+bunny|feid|karol\s+g|daddy\s+yankee|rauw|anuel|ozuna|maluma|j\s+balvin|myke\s+towers|quevedo|arcangel|wisin|yandel|don\s+omar|eladio\s+carrion|tainy)\b/i
    },
    {
      key: 'tropical',
      weight: 4.3,
      tag: 'cumbia/salsa/tropical',
      rx: /\b(cumbia|salsa|huayno|huaino|bachata|vallenato|tropical|folklore|folclore|merengue|chicha|marimba|son\s+cubano|timba|grupero|banda|nortena|corrido|regional\s+mexican|musica\s+mexicana|mariachi|ranchera|grupo\s+5|agua\s+marina|armonia\s+10|corazon\s+serrano|angeles\s+azules|marc\s+anthony|romeo\s+santos|aventura|juan\s+luis\s+guerra|carlos\s+vives|carin\s+leon|peso\s+pluma|christian\s+nodal|selena)\b/i
    },
    {
      key: 'electronica',
      weight: 4.3,
      tag: 'electrónica/EDM',
      rx: /\b(edm|electronic|electronica|house|techno|trance|dubstep|electro|dnb|drum\s+and\s+bass|synthwave|retrowave|dance|club\s+mix|rave|future\s+bass|hardstyle|progressive\s+house|deep\s+house|tech\s+house|avicii|david\s+guetta|calvin\s+harris|martin\s+garrix|daft\s+punk|skrillex|tiesto|marshmello|deadmau5|alan\s+walker|kygo)\b/i
    },
    {
      key: 'balada',
      weight: 4.1,
      tag: 'balada/acústica',
      rx: /\b(balada|ballad|bolero|acoustic|acustica|acustico|unplugged|romantica|romantico|piano\s+version|slowed|lenta|trova|cantautor|singer[\s-]?songwriter|serenata|vals|sin\s+bandera|reik|camila|luis\s+miguel|jose\s+jose|adele|billie\s+eilish|ed\s+sheeran|morat|jesse\s+y\s+joy|alejandro\s+sanz|ricardo\s+arjona|mon\s+laferte)\b/i
    },
    {
      key: 'pop',
      weight: 3.5,
      tag: 'pop/rock/indie',
      rx: /\b(pop|rock|indie|alternative|alternativo|punk|grunge|britpop|synth[\s-]?pop|k[\s-]?pop|j[\s-]?pop|dream\s+pop|rnb|r\s+b|soul|funk|disco|coldplay|taylor\s+swift|the\s+weeknd|dua\s+lipa|bruno\s+mars|harry\s+styles|arctic\s+monkeys|soda\s+stereo|mana|enanitos\s+verdes|shakira|sebastian\s+yatra)\b/i
    }
  ];

  function normalizeMusicText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function medianValue(nums) {
    if (!nums || nums.length === 0) return 0;
    const sorted = nums.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function percentileValue(nums, pct) {
    if (!nums || nums.length === 0) return 0;
    const sorted = nums.slice().sort((a, b) => a - b);
    const idx = Math.max(0, Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * pct)));
    return sorted[idx];
  }

  function applyMetadataHintScoring(normText, scores, reasons) {
    if (!normText) return false;
    let matchedStrong = false;
    const matchedTags = [];

    for (let i = 0; i < GENRE_HINT_RULES.length; i++) {
      const rule = GENRE_HINT_RULES[i];
      if (rule.rx.test(normText)) {
        scores[rule.key] += rule.weight;
        matchedStrong = true;
        matchedTags.push(rule.tag);
      }
    }

    if (/\b(remix|dj)\b/i.test(normText)) {
      scores.electronica += matchedStrong ? 1.8 : 3.2;
      if (!matchedStrong) matchedTags.push('remix/dj');
      matchedStrong = true;
    }

    if (/\b(latin|latino|latina)\b/i.test(normText)) {
      if (!matchedStrong) {
        scores.tropical += 1.8;
        scores.urbano += 0.9;
        matchedTags.push('latin');
        matchedStrong = true;
      } else if (scores.pop > 0 && scores.tropical === 0 && scores.urbano === 0) {
        scores.tropical += 0.6;
      }
    }

    if (matchedTags.length > 0) {
      reasons.push('género (' + matchedTags.slice(0, 2).join(', ') + ')');
    }
    return matchedStrong;
  }

  function detectSongMusicProfile(verses, audioAnalysis, metadataHint) {
    const state = CLS.state || {};
    const d = CLS.dom || {};
    const verseList = Array.isArray(verses)
      ? verses
      : (Array.isArray(state.syncedVerses) ? state.syncedVerses : []);
    const analysis = audioAnalysis !== undefined ? audioAnalysis : (state.audioAnalysis || null);

    const scores = {
      balada: 0,
      tropical: 0,
      pop: 0,
      urbano: 0,
      electronica: 0,
      rap: 0
    };
    const reasons = [];

    // 1. Metadata / genre hints
    let explicitHintRaw = '';
    let hasExplicitHintArg = false;
    if (metadataHint !== undefined) {
      hasExplicitHintArg = true;
      if (metadataHint && typeof metadataHint === 'object') {
        explicitHintRaw = [
          metadataHint.genre,
          metadataHint.primaryGenreName,
          metadataHint.title,
          metadataHint.artist,
          metadataHint.album
        ].filter(Boolean).join(' ');
      } else if (metadataHint !== null) {
        explicitHintRaw = String(metadataHint);
      }
    }

    let hasMetaMatch = false;
    if (hasExplicitHintArg) {
      const normExplicit = normalizeMusicText(explicitHintRaw);
      hasMetaMatch = applyMetadataHintScoring(normExplicit, scores, reasons);
      if (!hasMetaMatch && normExplicit && state.detectedGenreHint) {
        hasMetaMatch = applyMetadataHintScoring(normalizeMusicText(state.detectedGenreHint), scores, reasons);
      }
    } else {
      const titleVal = (d.songTitleInput && d.songTitleInput.value) || '';
      const artistVal = (d.artistInput && d.artistInput.value) || '';
      const combined = [state.detectedGenreHint || '', titleVal, artistVal].filter(Boolean).join(' ');
      hasMetaMatch = applyMetadataHintScoring(normalizeMusicText(combined), scores, reasons);
    }

    // 2. Audio DSP analysis (BPM, energy, beatStrength, onsetDensity)
    const bpmRaw = analysis ? Number(analysis.bpm) : 0;
    const bpm = (isFinite(bpmRaw) && bpmRaw >= 40 && bpmRaw <= 220) ? Math.round(bpmRaw) : 0;
    const energy = (analysis && isFinite(Number(analysis.energy)))
      ? Math.max(0, Math.min(1, Number(analysis.energy)))
      : 0.5;
    const beatStrength = (analysis && isFinite(Number(analysis.beatStrength)))
      ? Math.max(0, Math.min(1, Number(analysis.beatStrength)))
      : 0.45;
    const onsetDensity = (analysis && isFinite(Number(analysis.onsetDensity)))
      ? Math.max(0, Math.min(1, Number(analysis.onsetDensity)))
      : 0.45;
    const dspScale = (analysis && analysis.isEstimated) ? 0.55 : 1.0;

    if (bpm > 0) {
      if (bpm <= 82) {
        scores.balada += (3.3 + (energy <= 0.55 ? 0.8 : 0) + (beatStrength <= 0.55 ? 0.4 : 0)) * dspScale;
        if (onsetDensity >= 0.65 && energy >= 0.55) {
          scores.rap += 1.2 * dspScale;
        }
      } else if (bpm <= 89) {
        scores.balada += (1.7 + (energy < 0.48 ? 1.1 : 0)) * dspScale;
        scores.urbano += (1.5 + (beatStrength >= 0.55 ? 0.9 : 0)) * dspScale;
        scores.tropical += (1.3 + (energy >= 0.45 && energy <= 0.78 ? 0.5 : 0)) * dspScale;
        if (onsetDensity >= 0.68) scores.rap += 1.3 * dspScale;
      } else if (bpm <= 104) {
        scores.urbano += (1.8 + (beatStrength >= 0.56 ? 1.0 : 0) + (energy >= 0.58 ? 0.5 : 0)) * dspScale;
        scores.tropical += (1.8 + (beatStrength >= 0.36 && beatStrength < 0.66 ? 0.6 : 0)) * dspScale;
        scores.pop += 1.0 * dspScale;
        if (onsetDensity >= 0.68) scores.rap += 1.4 * dspScale;
      } else if (bpm <= 122) {
        scores.pop += (2.5 + (energy >= 0.40 && energy <= 0.80 ? 0.5 : 0)) * dspScale;
        scores.tropical += (1.1 + (bpm <= 112 ? 0.5 : 0)) * dspScale;
        scores.electronica += (bpm >= 118 && beatStrength >= 0.60 ? 1.3 : 0.4) * dspScale;
      } else if (bpm <= 144) {
        scores.electronica += (2.9 + (beatStrength >= 0.55 ? 0.9 : 0) + (energy >= 0.58 ? 0.6 : 0)) * dspScale;
        scores.pop += (bpm <= 129 && energy < 0.72 ? 1.3 : 0.6) * dspScale;
        if (onsetDensity >= 0.66) scores.rap += 1.5 * dspScale;
      } else {
        scores.rap += (2.1 + (onsetDensity >= 0.58 ? 1.0 : 0)) * dspScale;
        scores.electronica += (1.9 + (beatStrength >= 0.60 && energy >= 0.65 ? 0.9 : 0)) * dspScale;
        scores.tropical += 0.8 * dspScale;
      }
      reasons.push(bpm + ' BPM');
    }

    // 3. Lyric cadence (median gap, median chars/sec, peak chars/sec)
    const gaps = [];
    const cpsList = [];
    if (Array.isArray(verseList) && verseList.length >= 2) {
      for (let i = 0; i < verseList.length - 1; i++) {
        const t0 = Number(verseList[i] && verseList[i].time) || 0;
        const t1 = Number(verseList[i + 1] && verseList[i + 1].time) || 0;
        const gap = t1 - t0;
        if (gap >= 0.35 && gap <= 14) {
          gaps.push(gap);
          const chars = Math.max(4, String((verseList[i] && verseList[i].text) || '').trim().length);
          cpsList.push(chars / gap);
        }
      }
    }

    let hasCadence = false;
    if (gaps.length > 0) {
      hasCadence = true;
      const medGap = medianValue(gaps);
      const medCps = medianValue(cpsList);
      const peakCps = cpsList.length >= 4 ? percentileValue(cpsList, 0.85) : Math.max.apply(null, cpsList);

      if (medGap <= 2.1 || medCps >= 18.5 || peakCps >= 26) {
        scores.rap += (medGap <= 2.2 && medCps >= 18.0) ? 4.9 : 3.9;
        scores.urbano += 1.2;
        reasons.push('cadencia rápida (' + medCps.toFixed(1) + ' car/s)');
      } else if (medGap <= 3.0 || medCps >= 13.5 || peakCps >= 19.5) {
        scores.urbano += 2.9;
        scores.rap += (medCps >= 16.0 || medGap <= 2.4) ? 1.4 : 0.4;
        scores.electronica += 0.9;
        scores.tropical += 0.8;
        reasons.push('cadencia rítmica (' + medCps.toFixed(1) + ' car/s)');
      } else if (medGap >= 4.5 || (medCps <= 7.5 && medGap >= 3.8)) {
        const upbeatAudio = bpm >= 100 && energy >= 0.55;
        scores.balada += upbeatAudio ? 1.4 : 3.3;
        scores.pop += 0.5;
        if (upbeatAudio) {
          scores.electronica += bpm >= 120 ? 0.6 : 0;
          scores.tropical += (bpm >= 95 && bpm <= 115) ? 0.5 : 0;
        }
        reasons.push('cadencia pausada (' + medGap.toFixed(1) + 's/verso)');
      } else {
        scores.pop += 2.2;
        scores.tropical += 1.6;
        scores.electronica += 0.8;
        scores.urbano += 0.6;
        reasons.push('cadencia media (' + medCps.toFixed(1) + ' car/s)');
      }
    }

    const ranked = PROFILE_KEYS
      .map(key => ({ key, score: scores[key] }))
      .sort((a, b) => b.score - a.score);

    const best = ranked[0];
    const second = ranked[1] || { key: 'pop', score: 0 };

    if (!best || best.score <= 0) {
      return {
        key: 'pop',
        label: SONG_SYNC_PROFILES.pop.label,
        bpm,
        reason: 'perfil equilibrado por defecto',
        confidence: 0.4
      };
    }

    const signalCount = (hasMetaMatch ? 1 : 0) + (bpm > 0 ? 1 : 0) + (hasCadence ? 1 : 0);
    const margin = Math.max(0, best.score - second.score);
    const rawConf = 0.42
      + Math.min(0.32, (margin / Math.max(2.5, best.score)) * 0.36)
      + Math.min(0.24, signalCount * 0.08);
    const confidence = Number(Math.max(0.35, Math.min(0.98, rawConf)).toFixed(2));

    const profile = SONG_SYNC_PROFILES[best.key] || SONG_SYNC_PROFILES.pop;
    return {
      key: best.key,
      label: profile.label,
      bpm,
      reason: reasons.length > 0 ? reasons.join(' + ') : 'análisis musical',
      confidence
    };
  }

  function detectSongPaceProfile(verses, audioAnalysis, metadataHint) {
    return detectSongMusicProfile(verses, audioAnalysis, metadataHint).key;
  }

  function updateMusicDetectBadges(profile) {
    const d = CLS.dom || {};
    if (!profile) return;
    const bpmPart = (profile.bpm && profile.bpm > 0) ? (profile.bpm + ' BPM • ') : '';
    const compactText = (profile.isAuto ? 'Auto: ' : '') + bpmPart + profile.label;
    const detectText = (profile.isAuto ? '🎧 Auto: ' : '🎛️ Manual: ') + bpmPart + profile.label;
    if (d.songPaceBadge) {
      d.songPaceBadge.textContent = compactText;
    }
    if (d.musicDetectBadge) {
      d.musicDetectBadge.textContent = detectText;
    }
  }

  function getActiveSongPaceProfile(verses) {
    const state = CLS.state || {};
    const d = CLS.dom || {};
    const selected = (d.songPaceSelect && d.songPaceSelect.value) || state.songPace || 'auto';
    const detected = detectSongMusicProfile(verses || state.syncedVerses || []);
    const activeKey = (selected !== 'auto' && SONG_SYNC_PROFILES[selected]) ? selected : detected.key;
    const profile = SONG_SYNC_PROFILES[activeKey] || SONG_SYNC_PROFILES.pop;
    const result = Object.assign(
      {
        key: activeKey,
        detectedKey: detected.key,
        isAuto: selected === 'auto',
        bpm: detected.bpm,
        reason: detected.reason,
        confidence: detected.confidence,
        detection: detected
      },
      profile
    );
    updateMusicDetectBadges(result);
    return result;
  }

  function findBestChorusWindow(verses, audioAnalysis, windowSec) {
    const state = CLS.state || {};
    const analysis = audioAnalysis !== undefined ? audioAnalysis : (state.audioAnalysis || null);
    const cleanVerses = Array.isArray(verses)
      ? verses
        .filter(v => v && isFinite(Number(v.time)) && String(v.text || '').trim().length > 0)
        .map(v => ({ time: Math.max(0, Number(v.time)), text: String(v.text).trim() }))
        .sort((a, b) => a.time - b.time)
      : [];

    const lastVerseTime = cleanVerses.length > 0 ? cleanVerses[cleanVerses.length - 1].time : 0;
    const analysisDur = (analysis && isFinite(Number(analysis.durationSec)) && Number(analysis.durationSec) > 0)
      ? Number(analysis.durationSec)
      : 0;
    const stateDur = (state.audioDurationSec && isFinite(Number(state.audioDurationSec)) && Number(state.audioDurationSec) > 0)
      ? Number(state.audioDurationSec)
      : 0;
    const reqWin = Math.max(10, Number(windowSec) || 35);
    const trackDur = Math.max(reqWin, analysisDur || stateDur || (lastVerseTime > 0 ? lastVerseTime + 6 : 180));
    const winDur = Math.min(reqWin, trackDur);

    const hasPeak = Boolean(
      analysis &&
      isFinite(Number(analysis.peakStartSec)) &&
      Number(analysis.peakStartSec) >= 0
    );
    const peakStart = hasPeak ? Math.max(0, Number(analysis.peakStartSec)) : 0;
    const peakEnd = hasPeak
      ? ((isFinite(Number(analysis.peakEndSec)) && Number(analysis.peakEndSec) > peakStart + 2)
        ? Math.min(trackDur, Number(analysis.peakEndSec))
        : Math.min(trackDur, peakStart + winDur))
      : 0;
    const introEnd = (analysis && isFinite(Number(analysis.introEndSec)) && Number(analysis.introEndSec) > 0)
      ? Number(analysis.introEndSec)
      : 0;

    if (cleanVerses.length === 0) {
      if (hasPeak) {
        const s = Math.max(0, Math.min(Math.max(0, trackDur - winDur), peakStart));
        const e = Math.min(trackDur, Math.max(s + Math.min(10, winDur), Math.min(peakEnd || (s + winDur), s + winDur)));
        return {
          startSec: Number(s.toFixed(1)),
          endSec: Number(e.toFixed(1)),
          reason: 'pico de energía del audio'
        };
      }
      return {
        startSec: 0,
        endSec: Number(Math.min(trackDur, winDur).toFixed(1)),
        reason: 'inicio de la canción'
      };
    }

    // Count normalized repeated lyric lines across the full track
    const normLines = cleanVerses.map(v => {
      const n = normalizeMusicText(v.text);
      const words = n.split(' ').filter(Boolean);
      return {
        full: n,
        stem: words.slice(0, 4).join(' ')
      };
    });
    const fullCounts = Object.create(null);
    const stemCounts = Object.create(null);
    for (let i = 0; i < normLines.length; i++) {
      const f = normLines[i].full;
      const st = normLines[i].stem;
      if (f.length >= 6) fullCounts[f] = (fullCounts[f] || 0) + 1;
      if (st.length >= 10) stemCounts[st] = (stemCounts[st] || 0) + 1;
    }

    // Collect candidate start times (each verse boundary + audio peakStartSec)
    const candidateStarts = [];
    const seenStarts = new Set();
    const pushCandidate = (t) => {
      const clamped = Math.max(0, Math.min(Math.max(0, trackDur - winDur), t));
      const key = Math.round(clamped * 2); // 0.5s bucket
      if (!seenStarts.has(key)) {
        seenStarts.add(key);
        candidateStarts.push(clamped);
      }
    };

    for (let i = 0; i < cleanVerses.length; i++) {
      pushCandidate(Math.max(0, cleanVerses[i].time - 0.5));
    }
    if (hasPeak) {
      pushCandidate(peakStart);
    }

    let best = null;
    for (let c = 0; c < candidateStarts.length; c++) {
      const candStart = candidateStarts[c];
      const candEnd = Math.min(trackDur, candStart + winDur);
      const inIndices = [];
      for (let i = 0; i < cleanVerses.length; i++) {
        const vt = cleanVerses[i].time;
        if (vt >= candStart - 0.2 && vt <= candEnd - 0.4) {
          inIndices.push(i);
        }
      }
      if (inIndices.length === 0) continue;

      // A. Repeated chorus text score
      const uniqueRepeated = new Set();
      let repeatedHits = 0;
      let totalChars = 0;
      let longGapPenalty = 0;

      for (let k = 0; k < inIndices.length; k++) {
        const idx = inIndices[k];
        const v = cleanVerses[idx];
        const nl = normLines[idx];
        totalChars += v.text.length;

        const fc = nl.full.length >= 6 ? (fullCounts[nl.full] || 0) : 0;
        const sc = nl.stem.length >= 10 ? (stemCounts[nl.stem] || 0) : 0;
        if (fc >= 2) {
          repeatedHits += Math.min(2, fc - 1);
          uniqueRepeated.add(nl.full);
        } else if (sc >= 2) {
          repeatedHits += 0.7;
          uniqueRepeated.add(nl.stem);
        }

        if (k > 0) {
          const prevT = cleanVerses[inIndices[k - 1]].time;
          const gap = v.time - prevT;
          if (gap > 8.0) {
            longGapPenalty += Math.min(3.5, (gap - 8.0) * 0.45);
          }
        }
      }

      const repeatScore = Math.min(12, repeatedHits * 1.8) + Math.min(10, uniqueRepeated.size * 2.2);

      // B. Vocal density score
      const densityScore = Math.min(6.0, inIndices.length * 0.45)
        + Math.min(4.0, (totalChars / Math.max(10, candEnd - candStart)) * 0.28)
        - longGapPenalty;

      // C. Audio energy peak overlap
      let energyScore = 0;
      if (hasPeak && peakEnd > peakStart) {
        const overlapSec = Math.max(0, Math.min(candEnd, peakEnd) - Math.max(candStart, peakStart));
        const denom = Math.max(1, Math.min(candEnd - candStart, peakEnd - peakStart));
        const overlapRatio = overlapSec / denom;
        energyScore = overlapRatio * (analysis.isEstimated ? 2.4 : 6.8);
      }

      // D. Gentle structural position bonus (prefer avoiding quiet intros on full tracks)
      let posBonus = 0;
      if (introEnd > 0 && candStart < introEnd - 1.0) {
        posBonus -= 1.8;
      } else if (trackDur >= 75 && candStart >= 15 && candStart <= trackDur * 0.72) {
        posBonus += 0.8;
      }

      const totalScore = repeatScore + densityScore + energyScore + posBonus;
      if (!best || totalScore > best.score) {
        best = {
          startSec: candStart,
          endSec: candEnd,
          score: totalScore,
          repeatScore,
          energyScore,
          densityScore
        };
      }
    }

    if (!best) {
      return {
        startSec: 0,
        endSec: Number(Math.min(trackDur, winDur).toFixed(1)),
        reason: 'inicio de la canción'
      };
    }

    let reason = 'mayor densidad vocal';
    if (best.repeatScore >= 2.5 && best.energyScore >= 2.5) {
      reason = 'coro repetido + pico de energía';
    } else if (best.repeatScore >= 2.5) {
      reason = 'coro detectado por repetición';
    } else if (best.energyScore >= 2.5) {
      reason = 'pico de energía + densidad vocal';
    }

    return {
      startSec: Number(best.startSec.toFixed(1)),
      endSec: Number(best.endSec.toFixed(1)),
      reason
    };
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
    updateMusicDetectBadges(paceProfile);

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

    const startFloorSec = rangeStart > 0 ? rangeStart : 0;
    const breakThresholdSec = Number(paceProfile.breakThresholdSec) || 7.5;
    const curveName = paceProfile.easingCurve || 'linear';

    // 1. Verse-mapped lines with lyric-anchored timing, per-verse local adaptation & instrumental break protection
    for (let vIdx = 0; vIdx < verses.length; vIdx++) {
      const group = verseGroups.get(vIdx);
      if (!group || group.length === 0) continue;

      const rawVStart = rangeStart > 0
        ? Math.max(rangeStart, effectiveVerseTimes[vIdx])
        : effectiveVerseTimes[vIdx];
      const vStart = hasExplicitEnd
        ? Math.min(rawVStart, Math.max(rangeStart, rangeEnd - 0.4))
        : rawVStart;

      const nextVerseExists = vIdx + 1 < verses.length;
      const nextRawStart = nextVerseExists
        ? Math.max(vStart + 0.45, rangeStart > 0 ? Math.max(rangeStart, effectiveVerseTimes[vIdx + 1]) : effectiveVerseTimes[vIdx + 1])
        : Math.max(vStart + 1.8, rangeEnd - 0.4);
      const nextStartClamped = hasExplicitEnd ? Math.min(rangeEnd, nextRawStart) : nextRawStart;

      const rawGap = Math.max(0.45, nextStartClamped - vStart);
      const nextLeadReserve = nextVerseExists ? Math.min(0.68, (verseLeadNeed[vIdx + 1] || 0) + 0.05) : 0.08;
      const maxGapForVerse = Math.max(0.32, rawGap - nextLeadReserve);
      const maxAvail = Math.max(0.35, rangeEnd - vStart - 0.1);
      const totalLyricChars = Math.max(1, group.reduce((acc, li) => {
        const sp = extractLyricSpan(lines[li] || '');
        return acc + Math.max(1, sp.lyricEndIdx - sp.prefixLen);
      }, 0));

      // Per-verse local cadence adaptation + instrumental break protection
      const localCps = totalLyricChars / rawGap;
      const localFillRatio = localCps >= 16
        ? Math.min(0.95, paceProfile.fillRatio + 0.06)
        : (localCps <= 5 ? Math.max(0.68, paceProfile.fillRatio - 0.08) : paceProfile.fillRatio);
      const naturalFill = rawGap * localFillRatio;
      const isInstrumentalBreak = rawGap > breakThresholdSec;
      const breakCapSec = Math.min(
        paceProfile.maxVerseSec,
        Math.max(1.6, totalLyricChars * paceProfile.minVocalSecPerChar * 1.45)
      );
      const effectiveMaxVerseSec = isInstrumentalBreak
        ? breakCapSec
        : Math.min(paceProfile.maxVerseSec, Math.max(1.8, totalLyricChars * paceProfile.minVocalSecPerChar * 3.2));
      const readableFloor = Math.min(maxGapForVerse, totalLyricChars * paceProfile.minVocalSecPerChar);
      const totalBudget = Math.max(
        0.32,
        Math.min(effectiveMaxVerseSec, maxAvail, maxGapForVerse, Math.max(naturalFill, readableFloor))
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
        const rawStart = k === 0 ? Math.max(startFloorSec, lyricStart - desiredPrefixLead) : lyricStart;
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
          isIntro: false,
          easingCurve: curveName,
          isInstrumentalBreak
        };
      });
    }

    // 2. Pre-header lines (smooth, cinematic code entrance anchored cleanly at rangeStart for mid-song ranges!)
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
          // For mid-song ranges (rangeStart > 0), anchor immediately at rangeStart so playback never stalls on blank screen
          const preStart = rangeStart > 0
            ? rangeStart
            : ((availPre > preWindow + 0.35)
              ? Math.max(rangeStart + 0.25, preFinishTarget - preWindow)
              : rangeStart);

          const pauseRatio = preEndIdx > 1 ? Math.min(0.24, (preEndIdx * introCfg.linePauseSec) / Math.max(0.4, preWindow)) : 0.06;
          const typingBudget = preWindow * (1 - pauseRatio);
          const pauseEach = preEndIdx > 1 ? (preWindow * pauseRatio) / preEndIdx : 0;
          const minLineDur = Math.min(0.14, typingBudget / Math.max(1, preEndIdx));

          let curIntro = preStart;
          for (let k = 0; k < preEndIdx; k++) {
            const weight = preLengths[k] / Math.max(1, totalPreChars);
            const dur = Math.max(minLineDur, typingBudget * weight);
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
        const baseDur = trimmed === '' ? 0.06 : (paceProfile.closingDurSec || 0.18);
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
  CLS.detectSongMusicProfile = detectSongMusicProfile;
  CLS.detectSongPaceProfile = detectSongPaceProfile;
  CLS.getActiveSongPaceProfile = getActiveSongPaceProfile;
  CLS.parseMinuteInput = parseMinuteInput;
  CLS.formatMinuteInput = formatMinuteInput;
  CLS.findBestChorusWindow = findBestChorusWindow;
  CLS.parseLrcLyrics = parseLrcLyrics;
  CLS.formatSecondsLabel = formatSecondsLabel;
  CLS.getEffectiveAudioRange = getEffectiveAudioRange;
  CLS.getEffectiveVerseTime = getEffectiveVerseTime;
  CLS.extractLyricSpan = extractLyricSpan;
  CLS.buildEvenTimelineFromRawText = buildEvenTimelineFromRawText;
  CLS.buildSmartTimelineFromPlainText = buildSmartTimelineFromPlainText;
  CLS.adaptLrcVersesForAudio = adaptLrcVersesForAudio;
  CLS.computeCodeSchedule = computeCodeSchedule;
  CLS.buildScheduleFromSyncedVerses = computeCodeSchedule;
})();
