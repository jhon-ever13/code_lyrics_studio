(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  function getActiveKaraokeState() {
    const state = CLS.state || {};
    const lines = state.lines || [];
    const idx = Math.max(0, Math.min(lines.length - 1, state.currentLine || 0));
    const rawLine = lines[idx] || '';
    const charLimit = state.currentChar || 0;

    if (CLS.extractLyricSpan && rawLine.trim()) {
      const sp = CLS.extractLyricSpan(rawLine);
      if (sp.prefixLen > 0 && sp.lyricEndIdx > sp.prefixLen) {
        const fullText = rawLine.slice(sp.prefixLen, sp.lyricEndIdx);
        const revealedLen = Math.max(0, Math.min(fullText.length, charLimit - sp.prefixLen));
        return {
          sung: fullText.slice(0, revealedLen),
          rest: fullText.slice(revealedLen),
          full: fullText
        };
      }
    }

    const vIdx = state.lineToLyricIdx && state.lineToLyricIdx[idx];
    if (typeof vIdx === 'number' && state.syncedVerses && state.syncedVerses[vIdx]) {
      const fullText = state.syncedVerses[vIdx].text || '';
      const frac = rawLine.length > 0 ? Math.max(0, Math.min(1, charLimit / rawLine.length)) : 1;
      const cut = Math.round(fullText.length * frac);
      return { sung: fullText.slice(0, cut), rest: fullText.slice(cut), full: fullText };
    }

    const title = (CLS.dom && CLS.dom.footerTrackTitle && CLS.dom.footerTrackTitle.textContent) || 'Code Lyrics Studio';
    return { sung: title, rest: '', full: title };
  }

  function updateProgressUI() {
    const d = CLS.dom;
    const state = CLS.state;
    const pct = state.totalChars > 0 ? Math.min(100, Math.round((state.typedChars / state.totalChars) * 100)) : 100;
    d.progressText.textContent = pct + '%';
    d.progressBar.style.width = pct + '%';
    d.footerProgressFill.style.width = pct + '%';
    const ln = Math.min(state.currentLine + 1, state.lines.length);
    const col = state.currentChar + 1;
    d.lineCounter.textContent = 'Línea ' + ln;
    d.footerCoords.textContent = 'Ln ' + ln + ', Col ' + col;
  }

  function updateScrollAndCursorTargets(snapImmediate) {
    const d = CLS.dom;
    const state = CLS.state;
    const activeEl = d.codeTrack.querySelector('.code-line.active-line');
    const cursorEl = d.codeTrack.querySelector('.typing-cursor');
    const bodyW = d.codeBody.clientWidth || 340;
    const bodyH = d.codeBody.clientHeight || 420;
    const shouldCenterFullBlock = state.displayMode === 'frameless' && state.isFinished;

    if (state.centerLock && !shouldCenterFullBlock) {
      const pad = Math.max(95, Math.round(bodyH * 0.45));
      d.codeTrack.style.paddingTop = pad + 'px';
      d.codeTrack.style.paddingBottom = (pad + 20) + 'px';
    } else if (shouldCenterFullBlock) {
      const contentHeight = state.lines.length * 26;
      const pad = Math.max(36, Math.round((bodyH - contentHeight) * 0.48));
      d.codeTrack.style.paddingTop = pad + 'px';
      d.codeTrack.style.paddingBottom = pad + 'px';
    } else {
      d.codeTrack.style.paddingTop = '';
      d.codeTrack.style.paddingBottom = '';
    }

    if (shouldCenterFullBlock) {
      state.targetScrollTop = 0;
      if (snapImmediate) {
        state.currentScrollTop = 0;
        d.codeBody.scrollTop = 0;
      }
    } else if (activeEl) {
      if (state.centerLock) {
        const desiredTop = activeEl.offsetTop - (bodyH * 0.48) + (activeEl.offsetHeight / 2);
        state.targetScrollTop = Math.max(0, desiredTop);
      } else {
        state.targetScrollTop = Math.max(0, d.codeBody.scrollHeight - bodyH);
      }

      if (snapImmediate) {
        state.currentScrollTop = state.targetScrollTop;
        d.codeBody.scrollTop = state.currentScrollTop;
      }
    }

    if (cursorEl && !shouldCenterFullBlock) {
      const curX = cursorEl.offsetLeft;
      const curY = (activeEl ? activeEl.offsetTop : cursorEl.offsetTop) - state.targetScrollTop;
      state.cursorNormX = Math.max(-0.5, Math.min(0.5, (curX / bodyW) - 0.5));
      state.cursorNormY = state.centerLock ? 0 : Math.max(-0.5, Math.min(0.5, (curY / bodyH) - 0.5));
    } else {
      state.cursorNormX = 0;
      state.cursorNormY = 0;
    }
  }

  function renderCodeFrame(snapImmediate) {
    const d = CLS.dom;
    const state = CLS.state;
    const cVal = d.cursorStyleSelect.value;
    const cursorClass = cVal === 'block' ? 'cursor-block' : cVal === 'mariokart' ? 'cursor-mariokart' : 'cursor-bar';
    const typingClass = (state.isPlaying && !state.waitingForBeat) ? 'typing-now' : '';
    const visibleLinesCount = Math.min(state.currentLine + 1, state.lines.length);
    const isFrameless = state.displayMode === 'frameless';
    const currentRaw = (state.lines[state.currentLine] || '').trim();
    state.activeLineIsComment = state.isPlaying && d.echoToggle.checked && (currentRaw.startsWith('//') || currentRaw.startsWith('#') || currentRaw.startsWith('--'));

    d.codeBody.classList.toggle('is-typing', state.isPlaying);
    d.codeBody.classList.toggle('all-revealed', state.isFinished);
    if (snapImmediate && (state.currentLine || 0) === 0 && (state.currentChar || 0) === 0) {
      state.playbackElapsedSec = 0;
    }

    const lang = (d.langSelect && d.langSelect.value) || 'python';
    const indentUnit = CLS.getIndentUnit ? CLS.getIndentUnit(lang) : 4;

    let html = '';
    for (let idx = 0; idx < visibleLinesCount; idx++) {
      const isCurrent = idx === state.currentLine;
      const rawLine = state.lines[idx] || '';
      const lineLen = rawLine.length;
      const charLimit = isCurrent ? state.currentChar : lineLen;
      const renderedContent = CLS.renderTokensPartial(state.tokenizedLines[idx], charLimit);
      const cursorHtml = isCurrent
        ? '<span class="typing-cursor ' + cursorClass + ' ' + typingClass + '"></span>'
        : '';

      const numStr = isFrameless ? String(idx + 1).padStart(2, '0') : String(idx + 1);

      // VS Code-style vertical indent guides for indented blocks
      const leadSpaces = CLS.getLeadingSpaces ? CLS.getLeadingSpaces(rawLine) : 0;
      const guideCount = Math.floor(leadSpaces / indentUnit);
      let guidesHtml = '';
      for (let g = 0; g < guideCount; g++) {
        const isInnermost = isCurrent && g === guideCount - 1;
        guidesHtml += '<span class="indent-guide' + (isInnermost ? ' active-guide' : '') + '" style="left:' + (g * indentUnit) + 'ch;"></span>';
      }

      let finalContent = guidesHtml + renderedContent + cursorHtml;
      if (isCurrent && state.activeLineIsComment && charLimit > 3) {
        const partialText = CLS.escapeHtml(rawLine.slice(0, charLimit));
        let ghosts = '';
        for (let g = 1; g <= 5; g++) {
          const offsetY = -g * 16;
          const op = (0.48 - g * 0.08).toFixed(2);
          ghosts += '<span class="echo-ghost" style="transform:translateY(' + offsetY + 'px);opacity:' + op + ';">' + partialText + '</span>';
        }
        finalContent = guidesHtml + '<span class="echo-stack">' + ghosts + renderedContent + cursorHtml + '</span>';
      }

      html +=
        '<div class="code-line' + (isCurrent ? ' active-line' : '') + '">' +
          '<span class="line-num">' + numStr + '</span>' +
          '<span class="line-content">' + finalContent + '</span>' +
        '</div>';
    }

    d.codeTrack.innerHTML = html;

    // Update VS Code Sticky Scroll parent scope header bar
    if (d.stickyScopeBar) {
      const scopes = (!isFrameless && CLS.computeStickyScopes)
        ? CLS.computeStickyScopes(state.lines, state.currentLine, lang, 3)
        : [];
      if (scopes.length > 0 && state.currentLine >= 4) {
        let sHtml = '';
        scopes.forEach((sc) => {
          const toks = state.tokenizedLines[sc.lineIdx] || [];
          const rendered = CLS.renderTokensPartial(toks, sc.text.length);
          sHtml +=
            '<div class="sticky-scope-line">' +
              '<span class="line-num">' + (sc.lineIdx + 1) + '</span>' +
              '<span class="line-content">' + rendered + '</span>' +
            '</div>';
        });
        d.stickyScopeBar.innerHTML = sHtml;
        d.stickyScopeBar.classList.remove('hidden');
      } else {
        d.stickyScopeBar.innerHTML = '';
        d.stickyScopeBar.classList.add('hidden');
      }
    }
    updateScrollAndCursorTargets(Boolean(snapImmediate));
    updateProgressUI();

    const schedItem = state.codeSchedule && state.codeSchedule[state.currentLine];
    const activeVerseIdx = (schedItem && typeof schedItem.verseIdx === 'number')
      ? schedItem.verseIdx
      : (state.lineToLyricIdx && typeof state.lineToLyricIdx[state.currentLine] === 'number'
        ? state.lineToLyricIdx[state.currentLine]
        : null);
    highlightSyncVerseRows(activeVerseIdx);

    // Update Floating Karaoke Kinetic Lyric Banner
    if (state.cinemaHud && d.cinemaTimecode) {
      const ks = getActiveKaraokeState();
      d.cinemaTimecode.textContent = ks.sung;
      if (d.karaokeRest) d.karaokeRest.textContent = ks.rest;
    }

    if (CLS.highlightActiveSyncVerseRow) {
      CLS.highlightActiveSyncVerseRow();
    }
  }

  // Highlight active verse row in `#syncVersesList` using `data-verse-idx`
  function highlightSyncVerseRows(activeVerseIdx) {
    const listEl = (CLS.dom && CLS.dom.syncVersesList)
      || (typeof document !== 'undefined' && document.getElementById('syncVersesList'));
    if (!listEl) return;
    const rows = listEl.querySelectorAll('[data-verse-idx]');
    if (!rows || rows.length === 0) return;
    rows.forEach((row) => {
      const idx = Number(row.getAttribute('data-verse-idx'));
      const isActive = typeof activeVerseIdx === 'number' && idx === activeVerseIdx;
      row.classList.toggle('ring-1', isActive);
      row.classList.toggle('ring-rose-500/70', isActive);
      row.classList.toggle('bg-rose-500/15', isActive);
    });
  }

  function applyVocalEasing(r, curve) {
    const clamped = Math.max(0, Math.min(1, r));
    if (curve === 'smooth') {
      const smoothstep = clamped * clamped * (3 - 2 * clamped);
      return 0.78 * clamped + 0.22 * smoothstep;
    }
    if (curve === 'groove') {
      return Math.pow(clamped, 0.90);
    }
    if (curve === 'punch') {
      return Math.pow(clamped, 0.82);
    }
    return clamped;
  }

  // Weighted 3-phase character progress: rapid boilerplate prefix -> vocal-locked lyric -> rapid closing suffix
  function computeTargetCharForItem(item, lineLen, lookupT) {
    if (lineLen <= 0 || lookupT < item.startSec) return 0;
    if (lookupT >= item.endSec) return lineLen;

    const prefixLen = Math.max(0, Math.min(lineLen, Number(item.prefixLen) || 0));
    const lyricEndIdx = Math.max(
      prefixLen,
      Math.min(lineLen, typeof item.lyricEndIdx === 'number' ? item.lyricEndIdx : lineLen)
    );
    const lyricLen = Math.max(0, lyricEndIdx - prefixLen);
    const suffixLen = Math.max(0, lineLen - lyricEndIdx);

    if (prefixLen === 0 && suffixLen === 0) {
      const span = Math.max(0.05, item.endSec - item.startSec);
      const rawRatio = Math.max(0, Math.min(1, (lookupT - item.startSec) / span));
      const easedRatio = item.isIntro
        ? (rawRatio * 0.72 + (rawRatio * rawRatio * (3 - 2 * rawRatio)) * 0.28)
        : applyVocalEasing(rawRatio, item.easingCurve);
      return Math.min(lineLen, Math.floor(easedRatio * (lineLen + 1)));
    }

    const totalSpan = Math.max(0.05, item.endSec - item.startSec);
    let lyricStartSec = typeof item.lyricStartSec === 'number' ? item.lyricStartSec : item.startSec;
    let lyricEndSec = typeof item.lyricEndSec === 'number' ? item.lyricEndSec : item.endSec;

    if (prefixLen > 0 && lyricStartSec <= item.startSec + 0.005) {
      lyricStartSec = item.startSec + Math.min(0.14, totalSpan * 0.12);
    }
    if (suffixLen > 0 && lyricEndSec >= item.endSec - 0.005) {
      lyricEndSec = Math.max(lyricStartSec + 0.02, item.endSec - Math.min(0.08, totalSpan * 0.06));
    }
    lyricStartSec = Math.max(item.startSec, Math.min(item.endSec, lyricStartSec));
    lyricEndSec = Math.max(lyricStartSec, Math.min(item.endSec, lyricEndSec));

    if (prefixLen > 0 && lookupT < lyricStartSec) {
      const pSpan = Math.max(0.02, lyricStartSec - item.startSec);
      const pRatio = Math.max(0, Math.min(1, (lookupT - item.startSec) / pSpan));
      return Math.min(prefixLen, Math.floor(pRatio * prefixLen) + 1);
    }

    if (lyricLen > 0 && lookupT < lyricEndSec) {
      const lSpan = Math.max(0.04, lyricEndSec - lyricStartSec);
      const rawLRatio = Math.max(0, Math.min(1, (lookupT - lyricStartSec) / lSpan));
      const lRatio = applyVocalEasing(rawLRatio, item.easingCurve);
      return Math.min(lyricEndIdx, prefixLen + Math.floor(lRatio * lyricLen) + 1);
    }

    if (suffixLen > 0) {
      const sSpan = Math.max(0.02, item.endSec - lyricEndSec);
      const sRatio = Math.max(0, Math.min(1, (lookupT - lyricEndSec) / sSpan));
      return Math.min(lineLen, lyricEndIdx + Math.floor(sRatio * suffixLen) + 1);
    }

    return lineLen;
  }

  // Real-time Audio-Driven Typing Step (runs at 60 FPS inside animateLoop, or on-demand via forceSync=true)
  function stepAudioTimelineSync(forceSync) {
    const d = CLS.dom;
    const state = CLS.state;
    const hasClock = Boolean(state.audioUrl || state.ytSyncActive);
    if (!hasClock || !state.audioTimelineEnabled) return false;
    if (!forceSync && !state.isPlaying) return false;
    if (d.manualBeatToggle && d.manualBeatToggle.checked) return false;
    if (!state.codeSchedule || state.codeSchedule.length !== state.lines.length || state.lines.length === 0) return false;
    if (!forceSync && !state.ytSyncActive && d.songAudio && d.songAudio.paused && !d.songAudio.ended) return false;

    const startSec = Math.max(0, Number(state.audioStartSec) || 0);
    let curT = state.ytSyncActive
      ? (Number(state.ytCurrentTimeSec) || 0)
      : (d.songAudio ? (Number(d.songAudio.currentTime) || 0) : 0);

    // Mid-song minute selection guard: start cleanly at audioStartSec without stalling on pre-range timestamps
    if (startSec > 0) {
      if (!state.ytSyncActive && state.audioUrl && d.songAudio && state.isPlaying && !d.songAudio.ended && curT < startSec - 0.6) {
        const canSeek = (typeof d.songAudio.readyState !== 'number') || d.songAudio.readyState >= 1;
        if (canSeek) {
          try { d.songAudio.currentTime = startSec; } catch (e) {}
        }
        curT = startSec;
      } else if (forceSync && curT === 0) {
        curT = startSec;
      }
    }

    if (d.audioClockLabel) {
      d.audioClockLabel.textContent = CLS.formatSecondsLabel(curT);
    }

    // Apply global user offset cleanly without double-counting when already baked into codeSchedule
    const syncOffsetSec = Number(state.audioSyncOffsetSec) || 0;
    const bakedOffsetSec = typeof state.codeScheduleOffsetSec === 'number' ? state.codeScheduleOffsetSec : 0;
    const lookupT = curT - (syncOffsetSec - bakedOffsetSec);

    const sched = state.codeSchedule;
    const lastIdx = sched.length - 1;
    const endLimit = (state.audioEndSec && isFinite(state.audioEndSec) && state.audioEndSec > startSec + 0.5)
      ? Number(state.audioEndSec)
      : Infinity;

    // Check if entire code schedule, selected range end, or audio finished
    const audioEnded = !state.ytSyncActive && Boolean(d.songAudio && d.songAudio.ended);
    const reachedEndSec = isFinite(endLimit) && curT >= endLimit;
    const validScheduleForRange = !(startSec > 0 && sched[lastIdx].endSec < startSec - 1.0);
    const reachedScheduleEnd = validScheduleForRange && lookupT >= sched[lastIdx].endSec + 0.35;
    if (audioEnded || reachedEndSec || reachedScheduleEnd) {
      state.currentLine = lastIdx;
      state.currentChar = state.lines[lastIdx].length;
      state.typedChars = state.totalChars;
      state.lastAudioSyncedCharKey = lastIdx + ':' + state.currentChar + ':' + syncOffsetSec.toFixed(2);
      if (state.isPlaying) {
        if (!state.ytSyncActive && state.audioUrl && d.songAudio && !d.songAudio.paused) {
          try { d.songAudio.pause(); } catch (e) {}
        }
        if (CLS.onTypingFinished) CLS.onTypingFinished();
      } else {
        renderCodeFrame(false);
      }
      return true;
    }

    let targetLine = 0;
    let targetChar = 0;

    for (let i = 0; i < sched.length; i++) {
      const item = sched[i];
      const lineLen = state.lines[i].length;
      if (lookupT < item.startSec) {
        targetLine = i;
        targetChar = 0;
        break;
      } else if (lookupT >= item.endSec) {
        targetLine = i;
        targetChar = lineLen;
      } else {
        targetLine = i;
        targetChar = computeTargetCharForItem(item, lineLen, lookupT);
        break;
      }
    }

    const activeItem = sched[targetLine];
    const activeVerseIdx = (activeItem && typeof activeItem.verseIdx === 'number')
      ? activeItem.verseIdx
      : (state.lineToLyricIdx && typeof state.lineToLyricIdx[targetLine] === 'number'
        ? state.lineToLyricIdx[targetLine]
        : null);

    const key = targetLine + ':' + targetChar + ':' + syncOffsetSec.toFixed(2);
    const positionChanged = targetLine !== state.currentLine || targetChar !== state.currentChar;
    if (forceSync || key !== state.lastAudioSyncedCharKey || positionChanged) {
      const movedBackward = targetLine < state.currentLine
        || (targetLine === state.currentLine && targetChar < state.currentChar);
      const advancedForward = !movedBackward && (targetLine > state.currentLine || targetChar > state.currentChar);
      const isSmallStep = Math.abs(targetLine - state.currentLine) <= 1 && Math.abs(targetChar - state.currentChar) <= 6;

      if (movedBackward && state.isFinished) {
        state.isFinished = false;
      }

      state.currentLine = targetLine;
      state.currentChar = targetChar;

      let typed = 0;
      for (let i = 0; i < targetLine; i++) typed += state.lines[i].length;
      typed += targetChar;
      state.typedChars = typed;
      state.lastAudioSyncedCharKey = key;

      renderCodeFrame(false);
      highlightSyncVerseRows(activeVerseIdx);

      if (state.isPlaying && !forceSync && advancedForward && isSmallStep && CLS.playKeyClick) {
        const ch = (state.lines[targetLine] || '')[Math.max(0, targetChar - 1)];
        if (ch && ch !== ' ') CLS.playKeyClick();
      }
    } else {
      highlightSyncVerseRows(activeVerseIdx);
    }
    return true;
  }

  let lastFrameTimeSec = 0;
  let lastTrackedLine = -1;
  let wasPlayingLastFrame = false;
  let lastElapsedTypedChars = 0;
  let lastIntroHookArtUrl = '__unset__';
  let pointerHoverX = 0;
  let pointerHoverY = 0;
  let pointerListenerReady = false;
  const camVel = { tx: 0, ty: 0, tz: 0, scale: 0, rotX: 0, rotY: 0, rotZ: 0 };

  function getIntroHookState() {
    const d = CLS.dom || {};
    const state = CLS.state || {};
    const enabled = state.introHookEnabled !== undefined
      ? Boolean(state.introHookEnabled)
      : (d.introHookToggle ? Boolean(d.introHookToggle.checked) : true);

    const langKey = (d.langSelect && d.langSelect.value) || 'python';
    const langMeta = (CLS.LANG_META && CLS.LANG_META[langKey]) || { badge: 'CODE', label: 'Code' };
    const langBadge = langMeta.badge || (d.titlebarLang && d.titlebarLang.textContent.trim()) || 'CODE';
    const langName = (langMeta.label || langBadge).split('•')[0].trim();
    const title = (d.songTitleInput && d.songTitleInput.value.trim())
      || (d.footerTrackTitle && d.footerTrackTitle.textContent.trim())
      || 'Sin título';
    const artist = (d.artistInput && d.artistInput.value.trim())
      || (d.footerTrackArtist && d.footerTrackArtist.textContent.trim())
      || 'Code Lyrics Studio';
    const coverArtUrl = state.coverArtUrl || null;

    if (!enabled || !state.isPlaying) {
      return { active: false, opacity: 0, scale: 0.94, translateY: 12, elapsedSec: 0, title, artist, langBadge, langName, coverArtUrl };
    }

    const startSec = Number(state.audioStartSec) || 0;
    let relSec;
    if (state.ytSyncActive) {
      relSec = (Number(state.ytCurrentTimeSec) || 0) - startSec;
    } else if (state.audioUrl && d.songAudio && !d.songAudio.paused && !d.songAudio.ended) {
      relSec = (Number(d.songAudio.currentTime) || 0) - startSec;
    } else {
      relSec = Number(state.playbackElapsedSec) || 0;
    }

    if (relSec < -0.05 || relSec >= 1.9) {
      return { active: false, opacity: 0, scale: 1.04, translateY: -10, elapsedSec: Math.max(0, relSec), title, artist, langBadge, langName, coverArtUrl };
    }

    const elapsedSec = Math.max(0, relSec);
    const fadeInDur = 0.3;
    const fadeOutStart = 1.45;
    const totalDur = 1.9;
    let opacity = 1;
    let scale = 1;
    let translateY = 0;

    if (elapsedSec < fadeInDur) {
      const p = Math.max(0, Math.min(1, elapsedSec / fadeInDur));
      const ease = 1 - Math.pow(1 - p, 3);
      opacity = ease;
      scale = 0.9 + 0.1 * ease;
      translateY = (1 - ease) * 14;
    } else if (elapsedSec > fadeOutStart) {
      const p = Math.max(0, Math.min(1, (elapsedSec - fadeOutStart) / (totalDur - fadeOutStart)));
      const ease = p * p * (3 - 2 * p);
      opacity = Math.max(0, 1 - ease);
      scale = 1 + 0.04 * ease;
      translateY = -10 * ease;
    }

    return {
      active: opacity > 0.004,
      opacity,
      scale,
      translateY,
      elapsedSec,
      title,
      artist,
      langBadge,
      langName,
      coverArtUrl
    };
  }

  function updateIntroHookOverlay(hook) {
    const d = CLS.dom || {};
    const overlay = d.introHookOverlay;
    if (!overlay) return;

    if (hook && hook.active) {
      if (d.introHookTitle && d.introHookTitle.textContent !== hook.title) {
        d.introHookTitle.textContent = hook.title;
      }
      if (d.introHookArtist && d.introHookArtist.textContent !== hook.artist) {
        d.introHookArtist.textContent = hook.artist;
      }
      if (d.introHookLang && d.introHookLang.textContent !== hook.langName) {
        d.introHookLang.textContent = hook.langName;
      }
      if (d.introHookArt) {
        const nextUrl = hook.coverArtUrl || '';
        if (lastIntroHookArtUrl !== nextUrl) {
          lastIntroHookArtUrl = nextUrl;
          if (d.introHookArt.tagName === 'IMG') {
            if (nextUrl) {
              d.introHookArt.src = nextUrl;
              d.introHookArt.classList.remove('hidden');
            } else {
              d.introHookArt.removeAttribute('src');
            }
          } else {
            d.introHookArt.style.backgroundImage = nextUrl ? 'url("' + nextUrl + '")' : '';
            if (nextUrl) {
              d.introHookArt.style.backgroundSize = 'cover';
              d.introHookArt.style.backgroundPosition = 'center';
            }
            d.introHookArt.classList.toggle('has-cover', Boolean(nextUrl));
          }
        }
        d.introHookArt.classList.add('spinning');
      }

      overlay.classList.remove('hidden');
      overlay.classList.add('active');
      overlay.style.transition = 'none';
      overlay.style.opacity = hook.opacity.toFixed(3);
      const card = overlay.querySelector ? overlay.querySelector('.intro-hook-card') : null;
      const tf = 'translate3d(0, ' + hook.translateY.toFixed(2) + 'px, 0) scale(' + hook.scale.toFixed(4) + ')';
      if (card) {
        card.style.transition = 'none';
        card.style.transform = tf;
      } else {
        overlay.style.transform = tf;
      }
    } else {
      if (!overlay.classList.contains('hidden') || overlay.classList.contains('active') || overlay.style.opacity !== '0') {
        overlay.classList.add('hidden');
        overlay.classList.remove('active');
        overlay.style.opacity = '0';
        if (d.introHookArt) {
          d.introHookArt.classList.remove('spinning');
        }
      }
    }
  }

  function ensurePointerParallaxListener() {
    if (pointerListenerReady) return;
    pointerListenerReady = true;
    const rig = document.querySelector('.camera-rig');
    if (!rig) return;
    rig.addEventListener('pointermove', (e) => {
      const rect = rig.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerHoverX = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5));
      pointerHoverY = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5));
    });
    rig.addEventListener('pointerleave', () => {
      pointerHoverX = 0;
      pointerHoverY = 0;
    });
  }

  function stepSpring(key, current, target, stiffness, damping, dt) {
    const force = (target - current) * stiffness;
    const vel = (camVel[key] + force * dt) * Math.exp(-damping * dt);
    camVel[key] = vel;
    return current + vel * dt;
  }

  function animateLoop(now) {
    ensurePointerParallaxListener();
    const d = CLS.dom;
    const state = CLS.state;
    const t = now * 0.001;
    const rawDt = lastFrameTimeSec ? (t - lastFrameTimeSec) : 0.016;
    const dt = Math.min(0.04, Math.max(0.004, rawDt));
    lastFrameTimeSec = t;

    // Drive code typing directly from audio clock if timeline mode is active
    stepAudioTimelineSync();

    // Track elapsed playback duration smoothly for intro hook & timed overlays
    const atOrigin = (state.currentLine || 0) === 0 && (state.currentChar || 0) === 0;
    if (state.isPlaying) {
      if (atOrigin && (!wasPlayingLastFrame || lastElapsedTypedChars > 0)) {
        state.playbackElapsedSec = 0;
        if (state.festiveScene && state.festiveScene !== 'off') {
          state.festiveAnimStartSec = t;
        }
      }
      state.playbackElapsedSec = (Number(state.playbackElapsedSec) || 0) + dt;
    } else if (atOrigin || state.isFinished) {
      state.playbackElapsedSec = 0;
    }
    wasPlayingLastFrame = Boolean(state.isPlaying);
    lastElapsedTypedChars = state.typedChars || 0;

    // Render top 3D Festive Split-Screen animation (Christmas / New Year) at 60 FPS
    if (state.festiveScene && state.festiveScene !== 'off' && CLS.festive && CLS.festive.renderLiveFestiveCanvas) {
      if (!state.festiveAnimStartSec) state.festiveAnimStartSec = t;
      CLS.festive.renderLiveFestiveCanvas(t);
    }

    // Animate the Intro Hook Card overlay (0..1.9s)
    updateIntroHookOverlay(getIntroHookState());

    let audioClockSec = 0;
    if (state.ytSyncActive) {
      audioClockSec = Number(state.ytCurrentTimeSec) || 0;
    } else if (state.audioUrl && d.songAudio) {
      audioClockSec = Number(d.songAudio.currentTime) || 0;
    }

    if (d.audioClockLabel) {
      if (state.ytSyncActive) {
        d.audioClockLabel.textContent = CLS.formatSecondsLabel(audioClockSec);
      } else if (state.audioUrl && d.songAudio && !d.songAudio.paused) {
        d.audioClockLabel.textContent = CLS.formatSecondsLabel(audioClockSec);
      }
    }

    if (CLS.waveform && CLS.waveform.draw) {
      CLS.waveform.draw(audioClockSec);
    }

    // Sample real audio spectrum (or smooth fallback) + render live ambient particles
    const spectrum = CLS.sampleAudioSpectrum ? CLS.sampleAudioSpectrum(t) : { bass: 0, bars: [] };
    if (CLS.renderLiveFxCanvas) {
      CLS.renderLiveFxCanvas(t, dt);
    }

    const baseTilt = Number(d.tiltRange.value);
    const baseZoom = Number(d.zoomRange.value) / 100;
    const style = d.cameraStyleSelect.value;
    const isFrameless = state.displayMode === 'frameless';

    // Frame-rate independent smooth scroll follow
    const scrollDiff = state.targetScrollTop - state.currentScrollTop;
    if (Math.abs(scrollDiff) > 0.2) {
      const scrollAlpha = 1 - Math.exp(-10.5 * dt);
      state.currentScrollTop += scrollDiff * scrollAlpha;
      d.codeBody.scrollTop = state.currentScrollTop;
    }

    d.eqBars.forEach((bar, i) => {
      const level = typeof spectrum.bars[i] === 'number' ? spectrum.bars[i] : 0.2;
      const h = 3 + Math.round(level * 15);
      bar.style.height = h + 'px';
    });

    const amp = style === 'dramatico' ? 1.48 : style === 'cinematico' ? 1.0 : 0.52;
    const followBoost = style === 'dramatico' ? 1.32 : style === 'cinematico' ? 1.0 : 0.68;

    let targetTx = 0;
    let targetTy = 0;
    let targetTz = 0;
    let targetScale = baseZoom;
    let targetRotY = isFrameless ? 0 : -baseTilt;
    let targetRotX = isFrameless ? 0 : baseTilt * 0.44;
    let targetRotZ = isFrameless ? 0 : -baseTilt * 0.16;

    // Micro-impulse when advancing to a new lyric line while tracking
    if (state.isPlaying && state.followCursor && state.currentLine !== lastTrackedLine) {
      if (lastTrackedLine !== -1) {
        camVel.tz += 20 * followBoost;
        camVel.rotX -= 10 * followBoost;
        camVel.rotZ += (state.currentLine % 2 === 0 ? 1 : -1) * 5 * followBoost;
      }
      lastTrackedLine = state.currentLine;
    } else if (!state.isPlaying) {
      lastTrackedLine = state.currentLine;
    }

    if (isFrameless && state.isFinished) {
      targetScale = 0.96;
      targetTz = 0;
      targetTx = 0;
      targetTy = 0;
      targetRotX = Math.sin(t * 0.42) * 1.4;
      targetRotY = Math.cos(t * 0.36) * 1.8;
      targetRotZ = Math.sin(t * 0.28) * 0.6;
    } else {
      if (d.driftToggle.checked) {
        // Multi-harmonic organic handheld gimbal float
        targetRotY += (Math.sin(t * 0.68) * 3.4 + Math.cos(t * 0.34) * 1.9) * amp;
        targetRotX += (Math.cos(t * 0.57) * 2.4 + Math.sin(t * 0.27) * 1.4) * amp;
        targetRotZ += (Math.sin(t * 0.44) * 1.45) * amp;
        targetTx += (Math.sin(t * 0.51) * 6.5) * amp;
        targetTy += (Math.cos(t * 0.64) * 8.0) * amp;
        targetTz += (Math.sin(t * 0.41) * 8.0) * amp;
        targetScale += (Math.sin(t * 0.43) * 0.022) * amp;
      }

      if (state.followCursor && state.isPlaying) {
        // Smooth S-curve response on cursor normalized coordinates
        const cx = state.cursorNormX;
        const cy = state.cursorNormY;
        const bank = -cx * 3.8 * followBoost;

        if (isFrameless) {
          targetScale += 0.22 * followBoost;
          targetTz += 18 * followBoost;
          targetTx += -cx * 116 * followBoost;
          targetTy += -cy * 92 * followBoost;
          targetRotY += -cx * 13 * followBoost;
          targetRotX += cy * 8 * followBoost;
          targetRotZ += bank;
          if (state.activeLineIsComment) {
            targetRotZ -= 8;
            targetRotY += 7;
            targetScale -= 0.08;
            targetTz -= 12;
          }
        } else {
          targetScale += 0.11 * followBoost;
          targetTz += 12 * followBoost;
          targetTx += -cx * 76 * followBoost;
          targetTy += -cy * 90 * followBoost;
          targetRotY += -cx * 10.5 * followBoost;
          targetRotX += cy * 7.0 * followBoost;
          targetRotZ += bank * 0.72;
        }
      } else if (!state.isExportingVideo && (pointerHoverX !== 0 || pointerHoverY !== 0)) {
        // Subtle interactive 3D parallax when hovering over the stage
        targetRotY += pointerHoverX * 10;
        targetRotX += -pointerHoverY * 8;
        targetTx += pointerHoverX * 12;
        targetTy += pointerHoverY * 10;
        targetTz += 10;
      }
    }

    const bassVal = (state.isPlaying && (!d.audioReactiveToggle || d.audioReactiveToggle.checked))
      ? (spectrum.bass || 0)
      : 0;
    const bassHit = Boolean(state.bassPulse && state.isPlaying && bassVal > 0.36);
    if (d.editorWindow) {
      d.editorWindow.classList.toggle('bass-hit', bassHit);
      d.editorWindow.classList.toggle('prisma-mode', Boolean(state.decoderMode));
      if (state.decoderMode) {
        const hue = (t * 72) % 360;
        d.editorWindow.style.setProperty('--prisma-c1', 'hsl(' + hue.toFixed(0) + ', 95%, 62%)');
        d.editorWindow.style.setProperty('--prisma-glow', 'hsla(' + ((hue + 40) % 360).toFixed(0) + ', 95%, 60%, 0.62)');
        d.editorWindow.style.setProperty('--prisma-soft', 'hsla(' + ((hue + 140) % 360).toFixed(0) + ', 95%, 60%, 0.22)');
      }
    }
    if (state.bassPulse && state.isPlaying && bassVal > 0.32) {
      const punch = (bassVal - 0.32) * 2.1;
      targetTx += Math.sin(t * 52) * 6.5 * punch;
      targetTy += Math.cos(t * 46) * 5.2 * punch;
      targetRotZ += Math.sin(t * 38) * 1.8 * punch;
    }
    const bassKick = state.bassPulse ? (bassVal * 0.095) : (bassVal * 0.032);
    const bassDepth = state.bassPulse ? (bassVal * 30) : (bassVal * 16);

    const stiffness = style === 'dramatico' ? 68 : style === 'cinematico' ? 44 : 28;
    const damping = style === 'dramatico' ? 14.5 : style === 'cinematico' ? 13.0 : 10.8;

    state.cam.tx = stepSpring('tx', state.cam.tx, targetTx, stiffness, damping, dt);
    state.cam.ty = stepSpring('ty', state.cam.ty, targetTy, stiffness, damping, dt);
    state.cam.tz = Math.max(-36, Math.min(42, stepSpring('tz', state.cam.tz || 0, targetTz + bassDepth, stiffness, damping, dt)));
    const maxScale = isFrameless ? 1.32 : 1.24;
    state.cam.scale = Math.max(0.80, Math.min(maxScale, stepSpring('scale', state.cam.scale, targetScale + bassKick, stiffness, damping, dt)));
    state.cam.rotX = stepSpring('rotX', state.cam.rotX, targetRotX, stiffness, damping, dt);
    state.cam.rotY = stepSpring('rotY', state.cam.rotY, targetRotY, stiffness, damping, dt);
    state.cam.rotZ = stepSpring('rotZ', state.cam.rotZ, targetRotZ, stiffness, damping, dt);

    d.editorWindow.style.transform =
      'translate3d(' + state.cam.tx.toFixed(2) + 'px, ' + state.cam.ty.toFixed(2) + 'px, ' + state.cam.tz.toFixed(2) + 'px) ' +
      'scale(' + state.cam.scale.toFixed(4) + ') ' +
      'rotateY(' + state.cam.rotY.toFixed(2) + 'deg) ' +
      'rotateX(' + state.cam.rotX.toFixed(2) + 'deg) ' +
      'rotateZ(' + state.cam.rotZ.toFixed(2) + 'deg)';

    // Dynamic Studio Specular Glare tracking 3D tilt angle
    const glareX = Math.max(10, Math.min(90, 50 - state.cam.rotY * 2.2));
    const glareY = Math.max(10, Math.min(90, 35 + state.cam.rotX * 2.4));
    d.editorWindow.style.setProperty('--glare-x', glareX.toFixed(1) + '%');
    d.editorWindow.style.setProperty('--glare-y', glareY.toFixed(1) + '%');

    if (CLS.viral && typeof CLS.viral.updateLiveOverlays === 'function') {
      CLS.viral.updateLiveOverlays();
    }

    if (state.isExportingVideo) {
      CLS.renderExportCanvasFrame(t);
    }

    state.rafId = requestAnimationFrame(animateLoop);
  }

  CLS.getActiveKaraokeState = getActiveKaraokeState;
  CLS.getIntroHookState = getIntroHookState;
  CLS.updateIntroHookOverlay = updateIntroHookOverlay;
  CLS.updateProgressUI = updateProgressUI;
  CLS.updateScrollAndCursorTargets = updateScrollAndCursorTargets;
  CLS.renderCodeFrame = renderCodeFrame;
  CLS.highlightSyncVerseRows = highlightSyncVerseRows;
  CLS.computeTargetCharForItem = computeTargetCharForItem;
  CLS.stepAudioTimelineSync = stepAudioTimelineSync;
  CLS.animateLoop = animateLoop;
})();
