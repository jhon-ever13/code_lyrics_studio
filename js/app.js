(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});
  const d = CLS.dom;
  const state = CLS.state;

  // --- UI & SOUND HELPERS ---
  const DISPLAY_MODE_LABELS = {
    window: 'Ventana macOS',
    frameless: 'Flotante Cinemático',
    love: 'Amor Romántico',
    'dynamic-island': 'Dynamic Island Glass',
    retro98: 'Retro 95/98',
    'cyber-hud': 'Cyber HUD',
  };

  function setDisplayMode(mode) {
    const normalized = mode === 'vscode' ? 'love' : mode;
    const validModes = ['window', 'frameless', 'love', 'dynamic-island', 'retro98', 'cyber-hud'];
    state.displayMode = validModes.includes(normalized) ? normalized : 'window';

    d.editorWindow.classList.toggle('frameless-mode', state.displayMode === 'frameless');
    d.editorWindow.classList.toggle('love-mode', state.displayMode === 'love');
    d.editorWindow.classList.toggle('dynamic-island-mode', state.displayMode === 'dynamic-island');
    d.editorWindow.classList.toggle('retro98-mode', state.displayMode === 'retro98');
    d.editorWindow.classList.toggle('cyber-hud-mode', state.displayMode === 'cyber-hud');

    const activeCls = 'display-mode-btn py-1.5 px-1.5 rounded-lg text-[10.5px] font-semibold transition bg-rose-600 text-white truncate';
    const idleCls = 'display-mode-btn py-1.5 px-1.5 rounded-lg text-[10.5px] font-medium transition text-zinc-400 hover:text-white truncate';
    document.querySelectorAll('.display-mode-btn').forEach((btn) => {
      btn.className = btn.dataset.displayMode === state.displayMode ? activeCls : idleCls;
    });

    CLS.renderCodeFrame(true);
    CLS.savePreferences();
  }

  function switchStepTab(step) {
    const activeBtn = 'py-2.5 px-2 rounded-xl text-[11.5px] font-semibold transition bg-rose-600 text-white shadow-sm';
    const idleBtn = 'py-2.5 px-2 rounded-xl text-[11.5px] font-medium transition text-zinc-400 hover:text-white hover:bg-white/5';
    const festiveIdleBtn = 'py-2.5 px-2 rounded-xl text-[11.5px] font-medium transition text-amber-200/90 hover:text-white hover:bg-emerald-600/20 border border-emerald-500/25';
    const festiveActiveBtn = 'py-2.5 px-2 rounded-xl text-[11.5px] font-semibold transition bg-emerald-600 text-white shadow-sm';
    const viralIdleBtn = 'py-2.5 px-2 rounded-xl text-[11.5px] font-medium transition text-fuchsia-200/95 hover:text-white hover:bg-fuchsia-600/20 border border-fuchsia-500/30';
    const viralActiveBtn = 'py-2.5 px-2 rounded-xl text-[11.5px] font-semibold transition bg-fuchsia-600 text-white shadow-sm';

    d.stepTabLyrics.className = step === 'lyrics' ? activeBtn : idleBtn;
    d.stepTabStyle.className = step === 'style' ? activeBtn : idleBtn;
    d.stepTabCamera.className = step === 'camera' ? activeBtn : idleBtn;
    if (d.stepTabFestive) {
      d.stepTabFestive.className = step === 'festive' ? festiveActiveBtn : festiveIdleBtn;
    }
    if (d.stepTabViral) {
      d.stepTabViral.className = step === 'viral' ? viralActiveBtn : viralIdleBtn;
    }

    d.panelStepLyrics.classList.toggle('hidden', step !== 'lyrics');
    d.panelStepLyrics.classList.toggle('flex', step === 'lyrics');

    d.panelStepStyle.classList.toggle('hidden', step !== 'style');
    d.panelStepStyle.classList.toggle('flex', step === 'style');

    d.panelStepCamera.classList.toggle('hidden', step !== 'camera');
    d.panelStepCamera.classList.toggle('grid', step === 'camera');

    if (d.panelStepFestive) {
      d.panelStepFestive.classList.toggle('hidden', step !== 'festive');
      d.panelStepFestive.classList.toggle('flex', step === 'festive');
    }
    if (d.panelStepViral) {
      d.panelStepViral.classList.toggle('hidden', step !== 'viral');
      d.panelStepViral.classList.toggle('flex', step === 'viral');
      if (step === 'viral' && CLS.viral) {
        if (CLS.viral.refreshScoreUI) CLS.viral.refreshScoreUI();
        if (CLS.viral.refreshCopyUI) CLS.viral.refreshCopyUI();
      }
    }
  }

  function applyFestiveSettings(resetClock) {
    const scene = state.festiveScene || 'off';
    const isActive = scene !== 'off';
    const splitPct = Math.max(48, Math.min(68, Number(state.festiveSplitPct) || 58));
    const buildSec = Math.max(3, Math.min(14, Number(state.festiveBuildSec) || 7));
    const snowPct = Math.max(0, Math.min(100, state.festiveSnowIntensity !== undefined ? Number(state.festiveSnowIntensity) : 70));
    const compactFooter = state.festiveCompactFooter !== false;

    if (d.festiveSceneSelect) d.festiveSceneSelect.value = scene;
    if (d.festiveHeaderInput && d.festiveHeaderInput.value !== (state.festiveHeaderText || '')) {
      d.festiveHeaderInput.value = state.festiveHeaderText || '';
    }
    if (d.festiveGreetingInput && d.festiveGreetingInput.value !== (state.festiveGreetingText || '2027')) {
      d.festiveGreetingInput.value = state.festiveGreetingText || '2027';
    }
    if (d.festiveSplitRange) d.festiveSplitRange.value = String(splitPct);
    if (d.festiveSplitVal) d.festiveSplitVal.textContent = splitPct + '%';
    if (d.festiveBuildSecRange) d.festiveBuildSecRange.value = String(buildSec);
    if (d.festiveBuildSecVal) d.festiveBuildSecVal.textContent = buildSec + ' s';
    if (d.festiveSnowRange) d.festiveSnowRange.value = String(snowPct);
    if (d.festiveSnowVal) d.festiveSnowVal.textContent = snowPct + '%';
    if (d.festiveCompactFooterToggle) d.festiveCompactFooterToggle.checked = compactFooter;

    const isFullscreenFestive = scene === 'lyric-tree';
    if (d.stageWrapper) {
      d.stageWrapper.style.setProperty('--festive-split', (isFullscreenFestive ? 100 : splitPct) + '%');
      d.stageWrapper.classList.toggle('festive-split-mode', isActive);
      d.stageWrapper.classList.toggle('festive-fullscreen-mode', isFullscreenFestive);
      d.stageWrapper.classList.toggle('festive-compact-footer', isActive && compactFooter);
    }
    if (d.festiveStageTop) {
      d.festiveStageTop.classList.toggle('hidden', !isActive);
    }
    if (d.festiveCanvas) {
      const ratioKey = state.aspectRatio || '9:16';
      const baseW = ratioKey === '16:9' ? 520 : ratioKey === '1:1' ? 440 : 390;
      const baseH = ratioKey === '16:9' ? 293 : ratioKey === '1:1' ? 440 : 693;
      const targetH = isFullscreenFestive ? baseH : Math.max(120, Math.round(baseH * (splitPct / 100)));
      if (d.festiveCanvas.width !== baseW || d.festiveCanvas.height !== targetH) {
        d.festiveCanvas.width = baseW;
        d.festiveCanvas.height = targetH;
      }
    }

    const activeSceneCls = 'festive-scene-btn py-2 px-2 rounded-lg text-[11px] font-semibold bg-emerald-600/30 border border-emerald-400/55 text-emerald-100 transition';
    const offActiveCls = 'festive-scene-btn py-2 px-2 rounded-lg text-[11px] font-semibold bg-rose-600/25 border border-rose-500/45 text-rose-200 transition';
    const idleSceneCls = 'festive-scene-btn py-2 px-2 rounded-lg text-[11px] font-medium bg-white/5 border border-white/10 text-zinc-300 hover:bg-white/10 transition';
    document.querySelectorAll('.festive-scene-btn').forEach((btn) => {
      const val = btn.getAttribute('data-festive-scene');
      btn.className = val === scene ? (scene === 'off' ? offActiveCls : activeSceneCls) : idleSceneCls;
    });

    if (resetClock && CLS.festive && CLS.festive.resetAnimationClock) {
      CLS.festive.resetAnimationClock();
    }
    if (CLS.renderCodeFrame) CLS.renderCodeFrame(true);
    CLS.savePreferences();
  }

  function applyFestiveTemplate(tpl) {
    if (tpl === 'lyric-tree-viral') {
      state.festiveScene = 'lyric-tree';
      state.festiveHeaderText = 'Feliz Navidad ✨';
      state.festiveGreetingText = '2026';
      state.festiveSplitPct = 58;
      state.festiveBuildSec = 7;
      state.festiveSnowIntensity = 75;
      state.festiveCompactFooter = true;
      if (d.syntaxThemeSelect) d.syntaxThemeSelect.value = 'vscode';
      d.accentSelect.value = 'red';
    } else if (tpl === 'xmas-classic') {
      state.festiveScene = 'christmas-tree';
      state.festiveHeaderText = 'Feliz Navidad ✨';
      state.festiveGreetingText = '2026';
      state.festiveSplitPct = 58;
      state.festiveBuildSec = 7;
      state.festiveSnowIntensity = 75;
      state.festiveCompactFooter = true;
      if (d.syntaxThemeSelect) d.syntaxThemeSelect.value = 'vscode';
      d.accentSelect.value = 'red';
    } else if (tpl === 'newyear-2027') {
      state.festiveScene = 'new-year';
      state.festiveHeaderText = 'Feliz Año Nuevo 🎆';
      state.festiveGreetingText = '2027';
      state.festiveSplitPct = 58;
      state.festiveBuildSec = 5;
      state.festiveSnowIntensity = 60;
      state.festiveCompactFooter = true;
      if (d.syntaxThemeSelect) d.syntaxThemeSelect.value = 'onedark';
      d.accentSelect.value = 'cyan';
    } else if (tpl === 'xmas-newyear') {
      state.festiveScene = 'xmas-newyear-mix';
      state.festiveHeaderText = 'Navidad y Año Nuevo ✨';
      state.festiveGreetingText = '2027';
      state.festiveSplitPct = 60;
      state.festiveBuildSec = 7;
      state.festiveSnowIntensity = 80;
      state.festiveCompactFooter = true;
      if (d.syntaxThemeSelect) d.syntaxThemeSelect.value = 'catppuccin';
      d.accentSelect.value = 'red';
    } else if (tpl === 'viral-js-tree') {
      state.festiveScene = 'christmas-tree';
      const langMeta = (CLS.LANG_META && CLS.LANG_META[d.langSelect.value]) || { label: 'JavaScript' };
      const langTitle = (langMeta.label || 'JavaScript').split(' ')[0];
      state.festiveHeaderText = langTitle + ' Animation';
      state.festiveGreetingText = '2027';
      state.festiveSplitPct = 60;
      state.festiveBuildSec = 7;
      state.festiveSnowIntensity = 70;
      state.festiveCompactFooter = true;
      if (d.syntaxThemeSelect) d.syntaxThemeSelect.value = 'vscode';
      d.accentSelect.value = 'red';
    }
    applyVisualSettings();
    applyFestiveSettings(true);
    startPlayback(true);
    CLS.showToast(
      tpl === 'lyric-tree-viral'
        ? '✨ Pino de Letras 3D activado (las letras de tu línea de código suben a formar el pino)'
        : '🎄 Plantilla festiva activada (animación arriba + lyrics abajo)'
    );
  }

  function playKeyClick() {
    if (!d.keySoundToggle.checked) return;
    try {
      if (!state.audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        state.audioCtx = new Ctx();
      }
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
      const ctx = state.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220 + Math.random() * 90, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.025);
      gain.gain.setValueAtTime(0.045, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.025);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.028);
    } catch (e) {
      // Ignore audio errors
    }
  }

  // --- INTERACTIVE VERSE + TIMESTAMP SYNC EDITOR ---
  function ensureSyncedVersesFromTextarea() {
    const cleanLines = d.rawLyricsInput.value
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);

    if (cleanLines.length === 0) {
      state.syncedVerses = [];
      return;
    }

    // Preserve existing timestamps when verse count matches, otherwise distribute smoothly
    if (state.syncedVerses && state.syncedVerses.length === cleanLines.length) {
      state.syncedVerses = state.syncedVerses.map((v, i) => ({
        time: Number(v.time) || 0,
        text: cleanLines[i]
      }));
    } else {
      const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { startSec: state.audioStartSec || 0, spanSec: 28 };
      state.syncedVerses = CLS.buildEvenTimelineFromRawText(cleanLines.join('\n'), range.spanSec, range.startSec);
    }
  }

  function syncVersesBackToCodeAndSchedule(restartAnim) {
    d.rawLyricsInput.value = state.syncedVerses.map(v => v.text).join('\n');
    const lang = d.langSelect.value;
    const title = d.songTitleInput.value.trim() || 'mi_cancion';
    const artist = d.artistInput.value.trim();
    const detailed = CLS.convertLyricsToCodeDetailed(d.rawLyricsInput.value, lang, title, artist);
    d.codeInput.value = detailed.code;
    state.lineToLyricIdx = detailed.lineToLyricIdx;
    CLS.parseSource();
    CLS.computeCodeSchedule();
    CLS.savePreferences();
    if (restartAnim) startPlayback(true);
    else CLS.renderCodeFrame(false);
  }

  function formatSyncOffsetLabel(sec) {
    const val = Number(sec) || 0;
    const sign = val >= 0 ? '+' : '';
    return sign + val.toFixed(2) + 's';
  }

  function updateSyncOffsetUI(sec) {
    const val = Number(sec) || 0;
    if (d.syncOffsetRange) d.syncOffsetRange.value = String(val);
    if (d.syncOffsetVal) {
      d.syncOffsetVal.textContent = formatSyncOffsetLabel(val);
      const isShifted = Math.abs(val) >= 0.005;
      d.syncOffsetVal.classList.toggle('text-amber-300', isShifted);
      d.syncOffsetVal.classList.toggle('border-amber-400/40', isShifted);
      d.syncOffsetVal.classList.toggle('bg-amber-500/15', isShifted);
      d.syncOffsetVal.classList.toggle('text-indigo-200', !isShifted);
      d.syncOffsetVal.classList.toggle('border-indigo-400/35', !isShifted);
      d.syncOffsetVal.classList.toggle('bg-indigo-500/15', !isShifted);
    }
  }

  function getVerseEffectiveTime(idx) {
    const verse = state.syncedVerses && state.syncedVerses[idx];
    const base = verse ? (Number(verse.time) || 0) : 0;
    const offset = Number(state.audioSyncOffsetSec) || 0;
    return Math.max(0, Number((base + offset).toFixed(2)));
  }

  function triggerLiveSyncResync() {
    state.lastAudioSyncedCharKey = '';
    if (typeof CLS.stepAudioTimelineSync === 'function') {
      const handled = CLS.stepAudioTimelineSync(true);
      if (handled) return;
    }

    const hasClock = Boolean(state.audioUrl || state.ytSyncActive);
    if (
      hasClock &&
      state.audioTimelineEnabled &&
      state.codeSchedule &&
      state.codeSchedule.length === state.lines.length &&
      state.lines.length > 0
    ) {
      const curT = state.ytSyncActive
        ? (Number(state.ytCurrentTimeSec) || 0)
        : (d.songAudio ? (Number(d.songAudio.currentTime) || 0) : 0);
      const sched = state.codeSchedule;
      let targetLine = 0;
      let targetChar = 0;
      for (let i = 0; i < sched.length; i++) {
        const item = sched[i];
        const lineLen = state.lines[i].length;
        if (curT < item.startSec) {
          targetLine = i;
          targetChar = 0;
          break;
        } else if (curT >= item.startSec && curT <= item.endSec) {
          targetLine = i;
          const span = Math.max(0.05, item.endSec - item.startSec);
          const ratio = Math.max(0, Math.min(1, (curT - item.startSec) / span));
          targetChar = Math.min(lineLen, Math.floor(ratio * (lineLen + 1)));
          break;
        } else {
          targetLine = i;
          targetChar = lineLen;
        }
      }
      state.currentLine = targetLine;
      state.currentChar = targetChar;
      let typed = 0;
      for (let i = 0; i < targetLine; i++) typed += state.lines[i].length;
      typed += targetChar;
      state.typedChars = typed;
      state.isFinished = false;
      if (CLS.renderCodeFrame) CLS.renderCodeFrame(false);
    } else {
      if (CLS.renderCodeFrame) CLS.renderCodeFrame(false);
    }
  }

  function setAudioSyncOffset(sec) {
    const raw = Number(sec);
    const clamped = Math.max(-5, Math.min(5, isFinite(raw) ? raw : 0));
    const rounded = Number(clamped.toFixed(2)) || 0;
    state.audioSyncOffsetSec = rounded;
    updateSyncOffsetUI(rounded);
    if (CLS.computeCodeSchedule) CLS.computeCodeSchedule();
    triggerLiveSyncResync();
    if (CLS.savePreferences) CLS.savePreferences();
    return rounded;
  }

  function applyVerseTimeChange() {
    if (!state.lineToLyricIdx || state.lineToLyricIdx.length !== state.lines.length) {
      syncVersesBackToCodeAndSchedule(false);
    } else {
      CLS.computeCodeSchedule();
      CLS.savePreferences();
    }
    triggerLiveSyncResync();
  }

  function highlightActiveSyncVerseRow() {
    if (!d.syncVersesList || d.syncEditorPanel.classList.contains('hidden')) return;
    const activeVerseIdx = state.lineToLyricIdx ? state.lineToLyricIdx[state.currentLine] : null;
    const rows = d.syncVersesList.querySelectorAll('[data-verse-idx]');
    rows.forEach(row => {
      const idx = Number(row.getAttribute('data-verse-idx'));
      const isActive = state.isPlaying && idx === activeVerseIdx;
      row.classList.toggle('ring-1', isActive);
      row.classList.toggle('ring-rose-500/70', isActive);
      row.classList.toggle('bg-rose-500/15', isActive);
      row.classList.toggle('border-white/10', !isActive);
    });
  }

  function renderVerseSyncEditor() {
    if (!d.syncVersesList) return;
    if (!state.syncedVerses || state.syncedVerses.length === 0) {
      ensureSyncedVersesFromTextarea();
    }

    d.syncVersesList.innerHTML = '';

    if (state.syncedVerses.length === 0) {
      d.syncVersesList.innerHTML = '<div class="text-xs text-zinc-400 py-3 text-center">No hay versos aún. Busca una canción arriba o pulsa "+ Añadir verso".</div>';
      return;
    }

    state.syncedVerses.forEach((verse, idx) => {
      const row = document.createElement('div');
      row.setAttribute('data-verse-idx', String(idx));
      row.setAttribute('data-verse-row', String(idx));
      row.className = 'flex items-center gap-1.5 p-1.5 rounded-xl bg-[#0a0b10] border border-white/10 transition';

      // Compact Seek / Preview button (jumps to verse effective time including global offset)
      const playAtBtn = document.createElement('button');
      playAtBtn.type = 'button';
      playAtBtn.title = 'Previsualizar desde el tiempo efectivo de este verso';
      playAtBtn.className = 'w-6 h-6 rounded-lg bg-white/5 hover:bg-emerald-600/30 text-zinc-300 hover:text-emerald-200 text-[10px] flex items-center justify-center shrink-0 transition';
      playAtBtn.textContent = '▶';
      playAtBtn.addEventListener('click', () => {
        state.tapCursorIdx = idx;
        const effectiveTime = getVerseEffectiveTime(idx);
        if (state.audioUrl) {
          CLS.computeCodeSchedule();
          try {
            d.songAudio.currentTime = effectiveTime;
          } catch (e) {}
          triggerLiveSyncResync();
          if (!state.isPlaying) {
            startPlayback(false);
            try {
              d.songAudio.currentTime = effectiveTime;
            } catch (e) {}
          }
        } else {
          startPlayback(true);
        }
      });

      // Per-verse micro-nudge -0.2s, timestamp input, and +0.2s
      const timeWrap = document.createElement('div');
      timeWrap.className = 'flex items-center gap-1 shrink-0';

      const nudgeMinusBtn = document.createElement('button');
      nudgeMinusBtn.type = 'button';
      nudgeMinusBtn.title = 'Adelantar este verso 0.2s';
      nudgeMinusBtn.className = 'px-1.5 py-1 rounded-md bg-white/5 hover:bg-rose-600/25 border border-white/10 text-zinc-300 hover:text-rose-200 font-code text-[10px] shrink-0 transition';
      nudgeMinusBtn.textContent = '-0.2s';

      const timeInput = document.createElement('input');
      timeInput.type = 'number';
      timeInput.step = '0.1';
      timeInput.min = '0';
      timeInput.max = '600';
      timeInput.value = Number(verse.time || 0).toFixed(2);
      timeInput.ariaLabel = 'Segundo de inicio del verso ' + (idx + 1);
      timeInput.className = 'w-16 font-code text-[11px] bg-[#12131b] border border-white/15 rounded-lg px-1.5 py-1 text-emerald-300 text-right focus:outline-none focus:border-emerald-400';

      const nudgePlusBtn = document.createElement('button');
      nudgePlusBtn.type = 'button';
      nudgePlusBtn.title = 'Atrasar este verso 0.2s';
      nudgePlusBtn.className = 'px-1.5 py-1 rounded-md bg-white/5 hover:bg-emerald-600/25 border border-white/10 text-zinc-300 hover:text-emerald-200 font-code text-[10px] shrink-0 transition';
      nudgePlusBtn.textContent = '+0.2s';

      const applyNudge = (delta) => {
        const cur = Number(state.syncedVerses[idx].time) || 0;
        const nextVal = Math.max(0, Number((cur + delta).toFixed(2)));
        state.syncedVerses[idx].time = nextVal;
        timeInput.value = nextVal.toFixed(2);
        applyVerseTimeChange();
      };

      nudgeMinusBtn.addEventListener('click', () => applyNudge(-0.2));
      nudgePlusBtn.addEventListener('click', () => applyNudge(0.2));

      timeInput.addEventListener('change', () => {
        const val = Math.max(0, parseFloat(timeInput.value) || 0);
        const rounded = Number(val.toFixed(2));
        state.syncedVerses[idx].time = rounded;
        timeInput.value = rounded.toFixed(2);
        applyVerseTimeChange();
      });

      const secUnit = document.createElement('span');
      secUnit.className = 'text-[10px] text-zinc-500 font-code';
      secUnit.textContent = 's';

      timeWrap.appendChild(nudgeMinusBtn);
      timeWrap.appendChild(timeInput);
      timeWrap.appendChild(secUnit);
      timeWrap.appendChild(nudgePlusBtn);

      // Stamp current audio time button (compensating for global offset)
      const stampBtn = document.createElement('button');
      stampBtn.type = 'button';
      stampBtn.title = 'Capturar segundo actual del audio aquí';
      stampBtn.className = 'px-1.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 text-[10px] font-medium shrink-0 transition';
      stampBtn.textContent = '⏱️';
      stampBtn.addEventListener('click', () => {
        const nowT = state.ytSyncActive
          ? (Number(state.ytCurrentTimeSec) || 0)
          : (state.audioUrl ? (d.songAudio.currentTime || 0) : (idx * 2.5));
        const offset = Number(state.audioSyncOffsetSec) || 0;
        const rawT = Math.max(0, Number((nowT - offset).toFixed(2)));
        state.syncedVerses[idx].time = rawT;
        timeInput.value = rawT.toFixed(2);
        state.tapCursorIdx = Math.min(state.syncedVerses.length - 1, idx + 1);
        applyVerseTimeChange();
        CLS.showToast(`Verso ${idx + 1} fijado en ${nowT.toFixed(1)}s`);
      });

      // Editable lyric text input
      const textInput = document.createElement('input');
      textInput.type = 'text';
      textInput.value = verse.text;
      textInput.placeholder = 'Escribe el verso aquí...';
      textInput.className = 'flex-1 min-w-0 text-xs bg-[#12131b] border border-white/10 rounded-lg px-2.5 py-1 text-zinc-100 focus:outline-none focus:border-rose-500';
      textInput.addEventListener('input', () => {
        state.syncedVerses[idx].text = textInput.value;
        syncVersesBackToCodeAndSchedule(false);
      });

      // Remove verse button
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.title = 'Eliminar verso';
      delBtn.className = 'w-6 h-6 rounded-lg hover:bg-rose-500/20 text-zinc-500 hover:text-rose-300 text-xs flex items-center justify-center shrink-0 transition';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => {
        state.syncedVerses.splice(idx, 1);
        renderVerseSyncEditor();
        syncVersesBackToCodeAndSchedule(false);
      });

      row.appendChild(playAtBtn);
      row.appendChild(timeWrap);
      row.appendChild(stampBtn);
      row.appendChild(textInput);
      row.appendChild(delBtn);
      d.syncVersesList.appendChild(row);
    });
    highlightActiveSyncVerseRow();
  }

  // --- PLAYBACK & TYPING ENGINE ---
  function stopTimer() {
    if (state.timerId !== null) {
      clearTimeout(state.timerId);
      state.timerId = null;
    }
    if (state.countdownTimerId !== null) {
      clearInterval(state.countdownTimerId);
      state.countdownTimerId = null;
      d.countdownOverlay.classList.remove('active');
    }
    state.waitingForBeat = false;
  }

  function setPlayingUI(playing) {
    state.isPlaying = playing;
    d.playPauseLabel.textContent = playing ? '⏸ Pausar' : '▶ Reproducir';
    d.liveStatusText.textContent = playing ? 'RUNNING' : 'READY';
    d.vinylIcon.classList.toggle('spinning', playing);
  }

  function onTypingFinished() {
    stopTimer();
    state.isFinished = true;
    setPlayingUI(false);
    CLS.renderCodeFrame(false);
    if (state.isExportingVideo) {
      d.exportBadgeText.textContent = 'Finalizando video...';
      state.exportFinishTimer = setTimeout(() => {
        if (state.audioUrl) d.songAudio.pause();
        CLS.stopAndDownloadVideo();
      }, 2100);
    }
  }

  function advanceToNextLineManual() {
    if (!state.isPlaying || !state.waitingForBeat) return;
    state.waitingForBeat = false;
    if (state.currentLine < state.lines.length - 1) {
      state.currentLine++;
      state.currentChar = 0;
      while (state.currentLine < state.lines.length - 1 && state.lines[state.currentLine].trim() === '') {
        state.currentLine++;
      }
      CLS.renderCodeFrame(false);
      stepTyping();
    } else {
      onTypingFinished();
    }
  }

  function isAudioClockDrivingPlayback() {
    return Boolean(
      (state.audioUrl || state.ytSyncActive) &&
      state.audioTimelineEnabled &&
      !d.manualBeatToggle.checked &&
      state.codeSchedule &&
      state.codeSchedule.length === state.lines.length &&
      state.lines.length > 0
    );
  }

  function stepTyping() {
    if (!state.isPlaying) return;
    if (isAudioClockDrivingPlayback() && (state.ytSyncActive || !d.songAudio.paused)) {
      // `animateLoop` drives typing at 60fps locked to `songAudio.currentTime` or `ytCurrentTimeSec`
      return;
    }

    const lineText = state.lines[state.currentLine] || '';
    if (state.currentChar < lineText.length) {
      const ch = lineText[state.currentChar];
      state.currentChar++;
      state.typedChars++;
      CLS.renderCodeFrame(false);
      if (ch && ch !== ' ') playKeyClick();

      const baseSpeed = Number(d.speedRange.value);
      const jitter = ch === ' ' ? baseSpeed * 0.55 : baseSpeed * (0.78 + Math.random() * 0.45);
      state.timerId = setTimeout(stepTyping, Math.max(12, jitter));
    } else {
      if (state.currentLine < state.lines.length - 1) {
        if (d.manualBeatToggle.checked) {
          state.waitingForBeat = true;
          CLS.renderCodeFrame(false);
          return;
        }
        state.currentLine++;
        state.currentChar = 0;
        CLS.renderCodeFrame(false);
        const isBlankLine = state.lines[state.currentLine].trim() === '';
        const pauseMs = isBlankLine ? Math.max(120, Number(d.linePauseRange.value) * 0.65) : Number(d.linePauseRange.value);
        state.timerId = setTimeout(stepTyping, pauseMs);
      } else {
        onTypingFinished();
      }
    }
  }

  function startPlayback(fromBeginning) {
    stopTimer();
    CLS.parseSource();
    CLS.computeCodeSchedule();
    state.isFinished = false;
    state.lastAudioSyncedCharKey = '';

    if (fromBeginning || (state.currentLine >= state.lines.length - 1 && state.currentChar >= (state.lines[state.lines.length - 1] || '').length)) {
      state.currentLine = 0;
      state.currentChar = 0;
      state.typedChars = 0;
      state.tapCursorIdx = 0;
      state.playbackElapsedSec = 0;
      if (CLS.festive && CLS.festive.resetAnimationClock) {
        CLS.festive.resetAnimationClock();
      }
      if (state.audioUrl) {
        try {
          d.songAudio.currentTime = state.audioStartSec || 0;
        } catch (e) {}
      }
    }

    setPlayingUI(true);
    CLS.renderCodeFrame(fromBeginning);

    if (state.audioUrl) {
      d.songAudio.play().then(() => {
        if (!isAudioClockDrivingPlayback()) stepTyping();
      }).catch(() => {
        // If browser blocked autoplay, fall back to timer-based typing so UI never freezes
        stepTyping();
      });
    } else {
      stepTyping();
    }
  }

  function startWithOptionalCountdown() {
    stopTimer();
    if (!d.countdownToggle.checked) {
      startPlayback(true);
      return;
    }
    let count = 3;
    d.countdownNum.textContent = String(count);
    d.countdownOverlay.classList.add('active');
    state.countdownTimerId = setInterval(() => {
      count--;
      if (count > 0) {
        d.countdownNum.textContent = String(count);
      } else {
        clearInterval(state.countdownTimerId);
        state.countdownTimerId = null;
        d.countdownOverlay.classList.remove('active');
        startPlayback(true);
      }
    }, 850);
  }

  function pausePlayback() {
    stopTimer();
    setPlayingUI(false);
    if (state.audioUrl) d.songAudio.pause();
    CLS.renderCodeFrame(false);
  }

  function showAllLines() {
    stopTimer();
    CLS.parseSource();
    state.isFinished = true;
    setPlayingUI(false);
    if (state.audioUrl) d.songAudio.pause();
    state.currentLine = Math.max(0, state.lines.length - 1);
    state.currentChar = (state.lines[state.currentLine] || '').length;
    state.typedChars = state.totalChars;
    CLS.renderCodeFrame(true);
  }

  // --- VISUAL & THEME CONTROLS ---
  function updateToggleChips() {
    const activeCls = 'px-2 py-1.5 rounded-lg text-[10.5px] font-medium border transition bg-rose-600/20 text-rose-200 border-rose-500/45 hover:bg-rose-600/30';
    const idleCls = 'px-2 py-1.5 rounded-lg text-[10.5px] font-medium border transition bg-white/5 text-zinc-400 border-white/10 hover:bg-white/10';

    d.centerLockBtn.textContent = state.centerLock ? '📍 Mitad: ON' : '📍 Mitad: OFF';
    d.centerLockBtn.className = state.centerLock ? activeCls : idleCls;
    d.codeBody.classList.toggle('classic-scroll', !state.centerLock);

    d.followCursorBtn.textContent = state.followCursor ? '🎯 Seguir: ON' : '🎯 Seguir: OFF';
    d.followCursorBtn.className = state.followCursor ? activeCls : idleCls;

    d.focusModeBtn.textContent = state.focusMode ? '✨ Enfoque: ON' : '✨ Enfoque: OFF';
    d.focusModeBtn.className = state.focusMode ? activeCls : idleCls;
    d.codeBody.classList.toggle('focus-mode', state.focusMode);

    if (d.bassPulseBtn) {
      d.bassPulseBtn.textContent = state.bassPulse ? '💥 Beat: ON' : '💥 Beat: OFF';
      d.bassPulseBtn.className = state.bassPulse ? activeCls : idleCls;
      if (!state.bassPulse && d.editorWindow) d.editorWindow.classList.remove('bass-hit');
    }
    if (d.decoderModeBtn) {
      d.decoderModeBtn.textContent = state.decoderMode ? '🌈 Prisma: ON' : '🌈 Prisma: OFF';
      d.decoderModeBtn.className = state.decoderMode ? activeCls : idleCls;
      if (d.editorWindow) d.editorWindow.classList.toggle('prisma-mode', Boolean(state.decoderMode));
    }
    if (d.cinemaHudBtn) {
      d.cinemaHudBtn.textContent = state.cinemaHud ? '🎤 Karaoke: ON' : '🎤 Karaoke: OFF';
      d.cinemaHudBtn.className = state.cinemaHud ? activeCls : idleCls;
    }
    if (d.cinemaOverlay) {
      d.cinemaOverlay.classList.toggle('hidden', !state.cinemaHud);
    }

    d.nextLineBtn.classList.toggle('hidden', !d.manualBeatToggle.checked);
  }

  function applyBackground(presetKey) {
    const key = presetKey || d.bgSelect.value;
    d.bgSelect.value = key;

    d.bgThumbBtns.forEach(btn => {
      btn.classList.toggle('active-bg', btn.getAttribute('data-bg-preset') === key);
    });

    if (state.customBgUrl && !presetKey) return;

    d.bgVideo.pause();
    d.bgVideo.classList.add('hidden');
    d.bgLayer.classList.remove('bg-studio-red', 'bg-midnight-blue', 'bg-cyber-purple', 'bg-pure-dark');

    if (CLS.SETUP_IMAGES && CLS.SETUP_IMAGES[key]) {
      d.bgImage.src = CLS.SETUP_IMAGES[key];
      d.bgImage.classList.remove('hidden');
    } else {
      d.bgImage.classList.add('hidden');
      if (CLS.isDynamicBg && CLS.isDynamicBg(key)) d.bgLayer.classList.add('bg-pure-dark');
      else if (key === 'midnight-blue') d.bgLayer.classList.add('bg-midnight-blue');
      else if (key === 'cyber-purple') d.bgLayer.classList.add('bg-cyber-purple');
      else if (key === 'pure-dark') d.bgLayer.classList.add('bg-pure-dark');
      else d.bgLayer.classList.add('bg-studio-red');
    }
    CLS.savePreferences();
  }

  function applyVisualSettings() {
    d.tiltVal.textContent = d.tiltRange.value + '°';
    d.zoomVal.textContent = d.zoomRange.value + '%';
    const blurPx = Math.max(0, Math.min(10, Number(d.bgBlurRange.value) || 0));
    d.bgBlurVal.textContent = blurPx + ' px';
    document.documentElement.style.setProperty('--bg-blur', blurPx + 'px');
    d.codeBody.classList.toggle('focus-mode', state.focusMode);

    const accent = CLS.ACCENTS[d.accentSelect.value] || CLS.ACCENTS.red;
    document.documentElement.style.setProperty('--accent', accent.hex);
    document.documentElement.style.setProperty('--accent-glow', accent.glow);
    document.documentElement.style.setProperty('--accent-soft', accent.soft);

    const sThemeKey = (d.syntaxThemeSelect && d.syntaxThemeSelect.value) || 'vscode';
    const sTheme = CLS.SYNTAX_THEMES[sThemeKey] || CLS.SYNTAX_THEMES.vscode;
    document.documentElement.style.setProperty('--tok-comment', sTheme['tok-comment']);
    document.documentElement.style.setProperty('--tok-kw', sTheme['tok-kw']);
    document.documentElement.style.setProperty('--tok-ctrl', sTheme['tok-ctrl']);
    document.documentElement.style.setProperty('--tok-fn', sTheme['tok-fn']);
    document.documentElement.style.setProperty('--tok-var', sTheme['tok-var']);
    document.documentElement.style.setProperty('--tok-str', sTheme['tok-str']);
    document.documentElement.style.setProperty('--tok-prop', sTheme['tok-prop']);
    document.documentElement.style.setProperty('--tok-type', sTheme['tok-type']);
    document.documentElement.style.setProperty('--tok-num', sTheme['tok-num']);
    document.documentElement.style.setProperty('--tok-bool', sTheme['tok-bool']);
    document.documentElement.style.setProperty('--tok-op', sTheme['tok-op']);
    document.documentElement.style.setProperty('--tok-bracket-1', sTheme['tok-bracket-1']);
    document.documentElement.style.setProperty('--tok-bracket-2', sTheme['tok-bracket-2']);
    document.documentElement.style.setProperty('--tok-bracket-3', sTheme['tok-bracket-3']);
    document.documentElement.style.setProperty('--tok-base', sTheme['']);

    if (d.stageWatermark && d.watermarkInput) {
      const wm = d.watermarkInput.value.trim();
      d.stageWatermark.textContent = wm;
      d.stageWatermark.classList.toggle('hidden', !wm);
    }

    // Multi-format stage aspect ratio & proportional FX canvas
    const ratioKey = (d.aspectRatioSelect && d.aspectRatioSelect.value) || state.aspectRatio || '9:16';
    state.aspectRatio = ratioKey;
    const stageEl = d.stageWrapper || document.getElementById('stageWrapper');
    if (stageEl) {
      stageEl.classList.toggle('aspect-1-1', ratioKey === '1:1');
      stageEl.classList.toggle('aspect-16-9', ratioKey === '16:9');
    }
    if (d.fxCanvas) {
      const fxDims = ratioKey === '1:1'
        ? { w: 440, h: 440 }
        : ratioKey === '16:9'
          ? { w: 520, h: 293 }
          : { w: 390, h: 693 };
      if (d.fxCanvas.width !== fxDims.w || d.fxCanvas.height !== fxDims.h) {
        d.fxCanvas.width = fxDims.w;
        d.fxCanvas.height = fxDims.h;
      }
    }

    // Code font family & size
    const fontKey = (d.codeFontSelect && d.codeFontSelect.value) || state.codeFont || 'jetbrains';
    state.codeFont = fontKey;
    const fallbackFonts = {
      jetbrains: "'JetBrains Mono', monospace",
      fira: "'Fira Code', monospace",
      space: "'Space Mono', monospace",
      ibm: "'IBM Plex Mono', monospace"
    };
    const fontEntry = CLS.CODE_FONTS && CLS.CODE_FONTS[fontKey];
    const fontCss = (fontEntry && fontEntry.css) || fallbackFonts[fontKey] || fallbackFonts.jetbrains;
    document.documentElement.style.setProperty('--code-font', fontCss);

    const rawFontSize = d.codeFontSizeRange ? Number(d.codeFontSizeRange.value) : Number(state.codeFontSize);
    const fontSizePx = Math.max(10, Math.min(16, isFinite(rawFontSize) && rawFontSize > 0 ? rawFontSize : 12));
    state.codeFontSize = fontSizePx;
    document.documentElement.style.setProperty('--code-size', fontSizePx + 'px');
    if (d.codeFontSizeVal) {
      d.codeFontSizeVal.textContent = (Number.isInteger(fontSizePx) ? String(fontSizePx) : fontSizePx.toFixed(1)) + ' px';
    }

    // Intro Hook Card enabled toggle
    if (d.introHookToggle) {
      state.introHookEnabled = Boolean(d.introHookToggle.checked);
    }

    const fname = d.filenameInput.value.trim() || 'cancion.py';
    d.tabFilename.textContent = fname;
    const bcFile = document.getElementById('vscodeBreadcrumbFile');
    if (bcFile) bcFile.textContent = fname;

    const meta = CLS.LANG_META[d.langSelect.value] || CLS.LANG_META.python;
    d.titlebarLang.textContent = meta.badge;
    d.footerLangLabel.textContent = meta.label;

    const trackTitle = d.songTitleInput.value.trim() || 'Sin título';
    const trackArtist = d.artistInput.value.trim() || 'Code Lyrics Studio';
    d.footerTrackTitle.textContent = trackTitle;
    const diLabel = document.getElementById('diTrackLabel');
    if (diLabel) diLabel.textContent = trackTitle;
    d.footerTrackArtist.textContent = trackArtist;
    if (d.introHookTitle) d.introHookTitle.textContent = trackTitle;
    if (d.introHookArtist) d.introHookArtist.textContent = trackArtist;
    if (d.introHookLang) d.introHookLang.textContent = meta.badge;
    d.windowFooter.classList.toggle('hidden', !d.footerToggle.checked);
    if (CLS.viral && CLS.viral.refreshScoreUI) CLS.viral.refreshScoreUI();
    CLS.savePreferences();
  }

  function applyThemePack(pack) {
    if (state.customBgUrl) {
      URL.revokeObjectURL(state.customBgUrl);
      state.customBgUrl = null;
      d.clearBgBtn.classList.add('hidden');
      d.bgUpload.value = '';
    }
    if (pack === 'madrugada') {
      d.accentSelect.value = 'red';
      d.cursorStyleSelect.value = 'block';
      d.cameraStyleSelect.value = 'dramatico';
      d.bgBlurRange.value = '2';
      d.echoToggle.checked = true;
      d.keySoundToggle.checked = false;
      state.centerLock = true;
      state.followCursor = true;
      state.focusMode = true;
      setDisplayMode('frameless');
      applyVisualSettings();
      applyBackground('setup-bedroom');
    } else if (pack === 'romantico') {
      d.accentSelect.value = 'red';
      d.cursorStyleSelect.value = 'bar';
      d.cameraStyleSelect.value = 'cinematico';
      d.tiltRange.value = '9';
      d.bgBlurRange.value = '2';
      d.keySoundToggle.checked = false;
      state.centerLock = true;
      state.followCursor = true;
      state.focusMode = true;
      setDisplayMode('window');
      applyVisualSettings();
      applyBackground('setup-red');
    } else if (pack === 'cyber') {
      d.accentSelect.value = 'cyan';
      d.cursorStyleSelect.value = 'block';
      d.cameraStyleSelect.value = 'dramatico';
      d.tiltRange.value = '11';
      d.bgBlurRange.value = '2';
      d.keySoundToggle.checked = false;
      state.centerLock = true;
      state.followCursor = true;
      state.focusMode = true;
      setDisplayMode('cyber-hud');
      applyVisualSettings();
      applyBackground('setup-cyber');
    } else if (pack === 'matrix') {
      d.accentSelect.value = 'green';
      d.cursorStyleSelect.value = 'block';
      d.cameraStyleSelect.value = 'cinematico';
      d.tiltRange.value = '8';
      d.bgBlurRange.value = '2';
      d.keySoundToggle.checked = true;
      state.centerLock = true;
      state.followCursor = true;
      state.focusMode = true;
      setDisplayMode('window');
      applyVisualSettings();
      applyBackground('setup-matrix');
    } else if (pack === 'minimal') {
      d.accentSelect.value = 'purple';
      d.cursorStyleSelect.value = 'bar';
      d.cameraStyleSelect.value = 'suave';
      d.tiltRange.value = '5';
      d.bgBlurRange.value = '3';
      d.keySoundToggle.checked = false;
      state.centerLock = true;
      state.followCursor = false;
      state.focusMode = true;
      setDisplayMode('window');
      applyVisualSettings();
      applyBackground('pure-dark');
    } else if (pack === 'amor-viral') {
      d.accentSelect.value = 'red';
      if (d.syntaxThemeSelect) d.syntaxThemeSelect.value = 'catppuccin';
      d.cursorStyleSelect.value = 'bar';
      d.cameraStyleSelect.value = 'cinematico';
      d.tiltRange.value = '8';
      d.bgBlurRange.value = '2';
      if (d.particlesToggle) d.particlesToggle.checked = true;
      if (d.particleStyleSelect) d.particleStyleSelect.value = 'hearts';
      d.echoToggle.checked = true;
      d.keySoundToggle.checked = false;
      state.centerLock = true;
      state.followCursor = true;
      state.focusMode = true;
      state.cinemaHud = true;
      state.bassPulse = false;
      state.decoderMode = false;
      setDisplayMode('love');
      applyVisualSettings();
      applyBackground('setup-bedroom');
    } else if (pack === 'aurora-lofi') {
      d.accentSelect.value = 'cyan';
      if (d.syntaxThemeSelect) d.syntaxThemeSelect.value = 'tokyo';
      d.cursorStyleSelect.value = 'bar';
      d.cameraStyleSelect.value = 'suave';
      d.tiltRange.value = '7';
      d.bgBlurRange.value = '2';
      if (d.particlesToggle) d.particlesToggle.checked = true;
      if (d.particleStyleSelect) d.particleStyleSelect.value = 'bokeh';
      d.echoToggle.checked = true;
      d.keySoundToggle.checked = false;
      state.centerLock = true;
      state.followCursor = true;
      state.focusMode = true;
      state.decoderMode = true;
      state.bassPulse = false;
      state.cinemaHud = false;
      setDisplayMode('dynamic-island');
      applyVisualSettings();
      applyBackground('dyn-aurora');
    } else if (pack === 'retro-98') {
      d.accentSelect.value = 'purple';
      if (d.syntaxThemeSelect) d.syntaxThemeSelect.value = 'monokai';
      d.cursorStyleSelect.value = 'block';
      d.cameraStyleSelect.value = 'dramatico';
      d.tiltRange.value = '10';
      d.bgBlurRange.value = '1';
      if (d.particlesToggle) d.particlesToggle.checked = true;
      if (d.particleStyleSelect) d.particleStyleSelect.value = 'matrix';
      d.echoToggle.checked = false;
      d.keySoundToggle.checked = true;
      state.centerLock = true;
      state.followCursor = true;
      state.focusMode = true;
      state.bassPulse = true;
      state.decoderMode = false;
      state.cinemaHud = false;
      setDisplayMode('retro98');
      applyVisualSettings();
      applyBackground('dyn-synthwave');
    }
    updateToggleChips();
    startPlayback(true);
    CLS.showToast('Estilo aplicado al instante');
  }

  function switchEditorTab(tab) {
    const activeCls = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition bg-rose-600 text-white';
    const idleCls = 'px-3 py-1.5 rounded-lg text-xs font-medium transition text-zinc-400 hover:text-zinc-200';

    d.lyricsConverterPanel.classList.toggle('hidden', tab !== 'lyrics');
    d.lyricsConverterPanel.classList.toggle('flex', tab === 'lyrics');

    d.syncEditorPanel.classList.toggle('hidden', tab !== 'sync');
    d.syncEditorPanel.classList.toggle('flex', tab === 'sync');

    d.directCodePanel.classList.toggle('hidden', tab !== 'code');
    d.directCodePanel.classList.toggle('flex', tab === 'code');

    d.tabLyricsBtn.className = tab === 'lyrics' ? activeCls : idleCls;
    d.tabSyncEditorBtn.className = tab === 'sync' ? activeCls : idleCls;
    d.tabCodeBtn.className = tab === 'code' ? activeCls : idleCls;

    if (tab === 'sync') {
      ensureSyncedVersesFromTextarea();
      renderVerseSyncEditor();
      updateMinuteRangeInputs();
      updateMusicDetectBadges();
      if (CLS.waveform && typeof CLS.waveform.draw === 'function') {
        CLS.waveform.draw();
      }
    }
  }

  function runLyricsConversion(targetLang, preserveSyncedTimestamps) {
    const lang = targetLang || d.langSelect.value;
    d.langSelect.value = lang;
    const title = d.songTitleInput.value.trim() || 'mi_cancion';
    const artist = d.artistInput.value.trim();
    const ext = CLS.LANG_EXT[lang] || '.py';
    const baseFile = CLS.slugifyIdentifier(title, lang === 'java' ? 'pascal' : 'snake');
    d.filenameInput.value = baseFile + ext;

    if (!preserveSyncedTimestamps) {
      ensureSyncedVersesFromTextarea();
    }

    const detailed = CLS.convertLyricsToCodeDetailed(d.rawLyricsInput.value, lang, title, artist);
    d.codeInput.value = detailed.code;
    state.lineToLyricIdx = detailed.lineToLyricIdx;

    applyVisualSettings();
    CLS.parseSource();
    CLS.computeCodeSchedule();
    startPlayback(true);
    if (!preserveSyncedTimestamps) {
      CLS.showToast('Letra adaptada automáticamente a ' + lang.toUpperCase());
    }
  }

  function loadPreset(key) {
    const p = CLS.PRESETS[key];
    if (!p) return;
    d.filenameInput.value = p.filename;
    d.songTitleInput.value = p.title;
    d.artistInput.value = p.artist;
    d.langSelect.value = p.lang;
    d.cursorStyleSelect.value = p.cursor;
    d.accentSelect.value = p.accent;
    d.cameraStyleSelect.value = p.cameraStyle || 'cinematico';
    d.codeInput.value = p.code;
    state.lineToLyricIdx = [];
    state.codeSchedule = [];
    state.audioSyncOffsetSec = 0;
    updateSyncOffsetUI(0);
    setDisplayMode(p.displayMode || 'window');
    applyVisualSettings();
    applyBackground(p.bg);
    switchStepTab('lyrics');
    switchEditorTab('code');
    startPlayback(true);
  }

  function toggleRecordingMode(enable) {
    document.body.classList.toggle('recording-mode', enable);
    if (enable) {
      CLS.showToast('Pantalla Limpia activa • Pulsa Espacio para iniciar (Esc para salir)');
    }
  }

  function hydrateGalleryThumbnails() {
    if (!CLS.SETUP_IMAGES) return;
    d.bgThumbBtns.forEach(btn => {
      const preset = btn.getAttribute('data-bg-preset');
      const img = btn.querySelector('img');
      if (img && CLS.SETUP_IMAGES[preset]) {
        img.src = CLS.SETUP_IMAGES[preset];
      }
    });
    if (CLS.SETUP_IMAGES['setup-bedroom'] && !d.bgImage.getAttribute('src')) {
      d.bgImage.src = CLS.SETUP_IMAGES['setup-bedroom'];
    }
  }

  let lastWaveformUrl = null;
  function decodeWaveformForCurrentAudio() {
    if (CLS.waveform && typeof CLS.waveform.decodeAudioUrl === 'function' && state.audioUrl) {
      if (lastWaveformUrl !== state.audioUrl) {
        lastWaveformUrl = state.audioUrl;
        CLS.waveform.decodeAudioUrl(state.audioUrl);
      }
    }
  }

  async function handleLocalAudioFileSelected(file) {
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    state.isFullLocalTrack = true;
    state.audioAnalysis = null;
    state.detectedGenreHint = String(file.name || '').toLowerCase();
    state.audioSyncOffsetSec = 0;
    updateSyncOffsetUI(0);

    // Parse artist & title from MP3 filename so we can auto-generate synced lyrics too
    const parsedFile = CLS.parseArtistAndTitle
      ? CLS.parseArtistAndTitle(file.name || '', '')
      : { title: String(file.name || '').replace(/\.[^.]+$/, '').trim(), artist: '', fullArtist: '' };
    if (parsedFile.title && d.songTitleInput) d.songTitleInput.value = parsedFile.title;
    if (parsedFile.fullArtist && d.artistInput) d.artistInput.value = parsedFile.fullArtist;

    await CLS.loadAudioUrlForPlaybackAndExport(blobUrl, '🎵 ' + file.name, true);
    if (CLS.setAudioLoadProgress) CLS.setAudioLoadProgress(100, '✅ MP3 completo cargado (' + (file.size ? (file.size / (1024 * 1024)).toFixed(1) + ' MB' : 'local') + ') • Buscando letra...', true);
    if (CLS.setYtStatus) CLS.setYtStatus('MP3 completo ✓', 'ok');
    decodeWaveformForCurrentAudio();

    d.songAudio.addEventListener('loadedmetadata', function onMeta() {
      d.songAudio.removeEventListener('loadedmetadata', onMeta);
      if (d.songAudio.duration && isFinite(d.songAudio.duration) && d.songAudio.duration > 0) {
        if (typeof CLS.applyAudioRangeBounds === 'function') {
          CLS.applyAudioRangeBounds(d.songAudio.duration, true);
        } else {
          const dur = d.songAudio.duration;
          state.audioDurationSec = dur;
          const almostFull = dur > 6 ? Number((dur - 0.5).toFixed(1)) : Number(dur.toFixed(1));
          state.audioStartSec = 0;
          state.audioEndSec = almostFull;
          if (d.audioStartRange) {
            d.audioStartRange.max = String(Math.max(0, Math.floor((dur - 5) * 2) / 2));
            d.audioStartRange.value = '0';
          }
          if (d.audioStartVal) d.audioStartVal.textContent = '0.0 s';
          if (d.audioEndRange) {
            d.audioEndRange.max = String(Math.max(5, Math.ceil(dur * 2) / 2));
            d.audioEndRange.value = String(almostFull);
          }
          if (d.audioEndVal) d.audioEndVal.textContent = almostFull.toFixed(1) + ' s';
        }
      }
      updateMinuteRangeInputs();
      decodeWaveformForCurrentAudio();
      if (Array.isArray(state.rawSyncedVerses) && state.rawSyncedVerses.length > 0 && CLS.adaptLrcVersesForAudio) {
        const dur = d.songAudio.duration || state.audioDurationSec || 180;
        const adapted = CLS.adaptLrcVersesForAudio(state.rawSyncedVerses, false, dur, state.audioStartSec, state.audioEndSec || dur);
        state.syncedVerses = adapted;
        d.rawLyricsInput.value = adapted.map(v => v.text).join('\n');
        runLyricsConversion(d.langSelect.value, true);
      } else {
        ensureSyncedVersesFromTextarea();
        CLS.computeCodeSchedule();
      }
      updateMusicDetectBadges();
      renderVerseSyncEditor();
    });

    state.audioTimelineEnabled = d.syncAudioTimelineToggle ? d.syncAudioTimelineToggle.checked : true;
    ensureSyncedVersesFromTextarea();
    CLS.computeCodeSchedule();
    updateMinuteRangeInputs();
    updateMusicDetectBadges();
    renderVerseSyncEditor();
    CLS.showToast('🎵 MP3 cargado • Buscando letra sincronizada automáticamente...');

    // Auto-fetch & generate lyrics in background from filename metadata
    if (CLS.fetchBestLyricsForTrack && (parsedFile.title || parsedFile.artist)) {
      const targetAudioUrl = state.audioUrl;
      const expectedDur = (d.songAudio && d.songAudio.duration && isFinite(d.songAudio.duration) && d.songAudio.duration > 35)
        ? d.songAudio.duration
        : (state.audioDurationSec > 35 ? state.audioDurationSec : 0);
      try {
        const lyricsResult = await CLS.fetchBestLyricsForTrack(parsedFile.artist, parsedFile.title, expectedDur);
        if (state.audioUrl !== targetAudioUrl) return; // User loaded a different track meanwhile
        const dur = (d.songAudio && d.songAudio.duration && isFinite(d.songAudio.duration) && d.songAudio.duration > 0)
          ? d.songAudio.duration
          : (state.audioDurationSec > 0 ? state.audioDurationSec : 180);
        if (lyricsResult && lyricsResult.syncedVerses && lyricsResult.syncedVerses.length > 0) {
          state.rawSyncedVerses = lyricsResult.syncedVerses.slice();
          const adapted = CLS.adaptLrcVersesForAudio(lyricsResult.syncedVerses, false, dur, state.audioStartSec, state.audioEndSec || dur);
          state.syncedVerses = adapted;
          d.rawLyricsInput.value = adapted.map(v => v.text).join('\n');
          runLyricsConversion(d.langSelect.value, true);
          renderVerseSyncEditor();
          updateMusicDetectBadges();
          if (CLS.setLyricsSourceBadge) CLS.setLyricsSourceBadge('✅ Letra LRC sincronizada', 'ok');
          if (CLS.setAudioLoadProgress) CLS.setAudioLoadProgress(100, '✅ MP3 completo + Letra sincronizada (LRC) listos', true);
          CLS.showToast('⚡ MP3 + Letra sincronizada (LRC) + Código generados automáticamente');
        } else if (lyricsResult && lyricsResult.plainLyrics) {
          state.rawSyncedVerses = [];
          const cleanLines = lyricsResult.plainLyrics
            .replace(/\r\n/g, '\n')
            .split('\n')
            .map(l => l.trim())
            .filter(l => l && !/^Paroles de la chanson/i.test(l))
            .slice(0, 48);
          const joined = cleanLines.join('\n');
          d.rawLyricsInput.value = joined;
          const builder = CLS.buildSmartTimelineFromPlainText || CLS.buildEvenTimelineFromRawText;
          state.syncedVerses = builder(joined, Math.max(8, (state.audioEndSec || dur) - state.audioStartSec), state.audioStartSec, state.audioAnalysis);
          runLyricsConversion(d.langSelect.value, true);
          renderVerseSyncEditor();
          updateMusicDetectBadges();
          if (CLS.setLyricsSourceBadge) CLS.setLyricsSourceBadge('📝 Letra auto-adaptada', 'info');
          if (CLS.setAudioLoadProgress) CLS.setAudioLoadProgress(100, '✅ MP3 completo + Letra adaptada listos', true);
          CLS.showToast('⚡ MP3 + Letra + Código generados automáticamente');
        } else {
          if (CLS.setLyricsSourceBadge) CLS.setLyricsSourceBadge('⚠️ Sin letra en catálogo', 'warn');
          if (CLS.setAudioLoadProgress) CLS.setAudioLoadProgress(100, '✅ MP3 completo listo (pega la letra o usa 🔍 Buscar letra)', true);
          CLS.showToast('🎵 MP3 listo (si el archivo no tiene nombre de canción, busca la letra con 🔍)');
        }
      } catch (e) {
        // Non-fatal: MP3 remains loaded and playable
      }
    }
  }

  function formatMinuteFallback(sec) {
    const safe = Math.max(0, Number(sec) || 0);
    const totalSec = Math.round(safe);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  function formatMinuteDisplay(sec) {
    if (typeof CLS.formatMinuteInput === 'function') {
      return CLS.formatMinuteInput(sec);
    }
    return formatMinuteFallback(sec);
  }

  function parseMinuteFallback(str) {
    if (str === null || str === undefined) return null;
    const raw = String(str).trim().replace(/s$/i, '');
    if (!raw) return null;
    if (/^\d+(?:\.\d+)?$/.test(raw)) {
      const val = parseFloat(raw);
      return isFinite(val) && val >= 0 ? val : null;
    }
    const m = raw.match(/^(\d{1,3}):(\d{1,2}(?:\.\d+)?)$/);
    if (!m) return null;
    const mins = parseInt(m[1], 10);
    const secs = parseFloat(m[2]);
    if (!isFinite(mins) || !isFinite(secs) || secs < 0 || secs >= 60) return null;
    return Number((mins * 60 + secs).toFixed(2));
  }

  function parseMinuteSafe(str) {
    if (typeof CLS.parseMinuteInput === 'function') {
      return CLS.parseMinuteInput(str);
    }
    return parseMinuteFallback(str);
  }

  function updateMinuteRangeInputs() {
    const range = typeof CLS.getEffectiveAudioRange === 'function'
      ? CLS.getEffectiveAudioRange()
      : {
          durationSec: Number(state.audioDurationSec) || 30,
          startSec: Number(state.audioStartSec) || 0,
          endSec: Number(state.audioEndSec) || Number(state.audioDurationSec) || 30
        };
    const fullDur = Math.max(2, Number(range.durationSec) || Number(state.audioDurationSec) || 30);
    const startSec = Math.max(0, Number(state.audioStartSec) || 0);
    const rawEnd = Number(state.audioEndSec) || 0;
    const endSec = rawEnd > startSec
      ? rawEnd
      : (Number(range.endSec) > startSec ? Number(range.endSec) : fullDur);

    if (d.lyricStartMinInput) {
      d.lyricStartMinInput.value = formatMinuteDisplay(startSec);
    }
    if (d.lyricEndMinInput) {
      d.lyricEndMinInput.value = formatMinuteDisplay(endSec);
    }
    if (d.rangeSummaryBadge) {
      const spanSec = Math.max(1, endSec - startSec);
      const isAlmostFull = startSec <= 0.6 && endSec >= fullDur - 1.2;
      d.rangeSummaryBadge.textContent = isAlmostFull
        ? `Tramo: ${formatMinuteDisplay(startSec)} → ${formatMinuteDisplay(endSec)} (Completa • ${formatMinuteDisplay(fullDur)})`
        : `Tramo: ${formatMinuteDisplay(startSec)} → ${formatMinuteDisplay(endSec)} (${formatMinuteDisplay(spanSec)} de ${formatMinuteDisplay(fullDur)})`;
    }
  }

  function updateMusicDetectBadges(analysisOverride) {
    const analysis = analysisOverride !== undefined ? analysisOverride : state.audioAnalysis;
    const prevAnalysis = state.audioAnalysis;
    if (analysisOverride !== undefined) {
      state.audioAnalysis = analysis;
    }
    const prof = typeof CLS.getActiveSongPaceProfile === 'function'
      ? CLS.getActiveSongPaceProfile(state.syncedVerses || [])
      : null;
    if (analysisOverride !== undefined) {
      state.audioAnalysis = prevAnalysis;
    }
    if (prof) {
      const bpmRaw = (isFinite(Number(prof.bpm)) && Number(prof.bpm) > 0)
        ? Math.round(Number(prof.bpm))
        : (analysis && isFinite(Number(analysis.bpm)) && Number(analysis.bpm) > 0
          ? Math.round(Number(analysis.bpm))
          : 0);
      const bpmPart = bpmRaw > 0 ? (bpmRaw + ' BPM • ') : '';
      const label = prof.label || 'Auto';
      const isAuto = prof.isAuto !== false;
      if (d.songPaceBadge) {
        d.songPaceBadge.textContent = (isAuto ? 'Auto: ' : '') + bpmPart + label;
      }
      if (d.musicDetectBadge) {
        d.musicDetectBadge.textContent = (isAuto ? '🎧 Auto: ' : '🎛️ Manual: ') + bpmPart + label;
      }
      return;
    }

    const bpmRaw = (analysis && isFinite(Number(analysis.bpm)) && Number(analysis.bpm) > 0)
      ? Math.round(Number(analysis.bpm))
      : 0;
    const isAuto = ((d.songPaceSelect && d.songPaceSelect.value) || state.songPace || 'auto') === 'auto';
    if (d.songPaceBadge) {
      d.songPaceBadge.textContent = bpmRaw > 0
        ? ((isAuto ? 'Auto: ' : '') + bpmRaw + ' BPM')
        : (isAuto ? 'Auto' : (state.songPace || 'Auto'));
    }
    if (d.musicDetectBadge) {
      d.musicDetectBadge.textContent = bpmRaw > 0
        ? ((isAuto ? '🎧 Auto: ' : '🎛️ Manual: ') + bpmRaw + ' BPM')
        : (isAuto ? '🎧 Auto' : '🎛️ Manual');
    }
  }

  function onAudioAnalysisReady(analysis) {
    state.audioAnalysis = analysis || null;
    if (analysis && isFinite(Number(analysis.durationSec)) && Number(analysis.durationSec) > 0) {
      const aDur = Number(analysis.durationSec);
      if (!state.audioDurationSec || state.audioDurationSec <= 0) {
        state.audioDurationSec = aDur;
      } else if (state.isFullLocalTrack && aDur > 35 && state.audioDurationSec <= 30 && state.audioEndSec <= 30) {
        if (typeof CLS.applyAudioRangeBounds === 'function') {
          CLS.applyAudioRangeBounds(aDur, true);
        } else {
          state.audioDurationSec = aDur;
          state.audioEndSec = Number((aDur - 0.5).toFixed(1));
        }
      }
      // Update full music status line with exact analyzed duration & BPM
      if (CLS.updateAudioFullStatus && CLS.formatDurationShort && state.audioUrl) {
        const durLabel = CLS.formatDurationShort(aDur);
        const bpmLabel = (analysis.bpm && analysis.bpm > 0) ? (' • ' + Math.round(analysis.bpm) + ' BPM') : '';
        const mixLabel = state.audioCanMixInExport ? ' • ✅ Mezcla en video' : '';
        CLS.updateAudioFullStatus(`Audio completo (${durLabel}${bpmLabel})${mixLabel}`);
      }
      if (d.ytDurationBadge && aDur > 0) {
        d.ytDurationBadge.textContent = CLS.formatDurationShort ? CLS.formatDurationShort(aDur) : (Math.round(aDur) + 's');
        d.ytDurationBadge.classList.remove('hidden');
      }
    }

    // If we are using plain lyrics (no LRC/YouTube timed verses) and DSP finished real audio analysis,
    // snap plain verses intelligently to the real intro/outro & weighted word cadence!
    if (
      analysis &&
      !analysis.isEstimated &&
      (!Array.isArray(state.rawSyncedVerses) || state.rawSyncedVerses.length === 0) &&
      typeof CLS.buildSmartTimelineFromPlainText === 'function' &&
      d.rawLyricsInput &&
      d.rawLyricsInput.value.trim()
    ) {
      const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { startSec: state.audioStartSec || 0, spanSec: analysis.durationSec || 28 };
      state.syncedVerses = CLS.buildSmartTimelineFromPlainText(
        d.rawLyricsInput.value,
        range.spanSec,
        range.startSec,
        analysis
      );
      if (typeof renderVerseSyncEditor === 'function') renderVerseSyncEditor();
    }

    if (typeof CLS.computeCodeSchedule === 'function') {
      CLS.computeCodeSchedule();
    }
    updateMusicDetectBadges(state.audioAnalysis);
    updateMinuteRangeInputs();
    if (CLS.waveform && typeof CLS.waveform.draw === 'function') {
      CLS.waveform.draw();
    }
  }

  function applyAudioRangeChange(newStart, newEnd, skipAudioSeek) {
    const hasRealAudioDur = Boolean(
      (d.songAudio && d.songAudio.duration && isFinite(d.songAudio.duration) && d.songAudio.duration > 0) ||
      (state.audioDurationSec && isFinite(state.audioDurationSec) && state.audioDurationSec > 0)
    );
    const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { durationSec: 210 };
    let maxVerseT = 0;
    const srcVerses = (Array.isArray(state.rawSyncedVerses) && state.rawSyncedVerses.length > 0)
      ? state.rawSyncedVerses
      : (Array.isArray(state.syncedVerses) ? state.syncedVerses : []);
    for (let i = 0; i < srcVerses.length; i++) {
      const vt = Number(srcVerses[i] && srcVerses[i].time) || 0;
      if (vt > maxVerseT) maxVerseT = vt;
    }
    const fullDur = hasRealAudioDur
      ? Math.max(2, range.durationSec || state.audioDurationSec || 30)
      : Math.max(2, range.durationSec || 28, maxVerseT > 0 ? maxVerseT + 8 : 0, Number(newEnd) || 0, (Number(newStart) || 0) + 10);

    const clampedStart = Math.max(0, Math.min(fullDur - 1, Number(newStart) || 0));
    const rawEnd = Number(newEnd) || 0;
    const clampedEnd = rawEnd > 0
      ? Math.max(Math.min(fullDur, clampedStart + 1), Math.min(fullDur, rawEnd))
      : 0;

    state.audioStartSec = Number(clampedStart.toFixed(1));
    state.audioEndSec = Number(clampedEnd.toFixed(1));
    const effectiveEnd = state.audioEndSec > state.audioStartSec
      ? state.audioEndSec
      : Number(fullDur.toFixed(1));

    if (d.audioStartRange) {
      d.audioStartRange.max = String(Math.max(1, Math.floor(fullDur - 1)));
      d.audioStartRange.value = String(state.audioStartSec);
    }
    if (d.audioStartVal) {
      d.audioStartVal.textContent = formatMinuteDisplay(state.audioStartSec) + ' (' + Math.round(state.audioStartSec) + 's)';
    }
    if (d.audioEndRange) {
      d.audioEndRange.max = String(Math.max(10, Math.ceil(fullDur)));
      d.audioEndRange.value = String(state.audioEndSec > 0 ? state.audioEndSec : Math.round(fullDur));
    }
    if (d.audioEndVal) {
      d.audioEndVal.textContent = state.audioEndSec > 0
        ? (formatMinuteDisplay(state.audioEndSec) + ' (' + Math.round(state.audioEndSec) + 's)')
        : ('Completa (' + formatMinuteDisplay(fullDur) + ')');
    }
    updateMinuteRangeInputs();

    if (Array.isArray(state.rawSyncedVerses) && state.rawSyncedVerses.length > 0) {
      const adapted = CLS.adaptLrcVersesForAudio(
        state.rawSyncedVerses,
        false,
        fullDur,
        state.audioStartSec,
        effectiveEnd
      );
      state.syncedVerses = adapted;
      if (d.rawLyricsInput) d.rawLyricsInput.value = adapted.map(v => v.text).join('\n');
      syncVersesBackToCodeAndSchedule(false);
      renderVerseSyncEditor();
    } else if (d.rawLyricsInput && d.rawLyricsInput.value.trim()) {
      const span = Math.max(4, effectiveEnd - state.audioStartSec);
      const builder = CLS.buildSmartTimelineFromPlainText || CLS.buildEvenTimelineFromRawText;
      state.syncedVerses = builder(
        d.rawLyricsInput.value,
        span,
        state.audioStartSec,
        state.audioAnalysis
      );
      syncVersesBackToCodeAndSchedule(false);
      renderVerseSyncEditor();
    } else {
      if (CLS.computeCodeSchedule) CLS.computeCodeSchedule();
      renderVerseSyncEditor();
    }
    updateMusicDetectBadges();

    if (!skipAudioSeek) {
      if (state.audioUrl && d.songAudio) {
        try {
          d.songAudio.currentTime = state.audioStartSec;
        } catch (e) {}
      } else if (state.ytSyncActive) {
        state.ytCurrentTimeSec = state.audioStartSec;
      }
      if (d.audioClockLabel) {
        d.audioClockLabel.textContent = typeof CLS.formatSecondsLabel === 'function'
          ? CLS.formatSecondsLabel(state.audioStartSec)
          : state.audioStartSec.toFixed(1) + 's';
      }
    }

    triggerLiveSyncResync();
    if (CLS.waveform && typeof CLS.waveform.draw === 'function') {
      CLS.waveform.draw();
    }
  }

  // Expose cross-module functions
  CLS.switchEditorTab = switchEditorTab;
  CLS.updateMinuteRangeInputs = updateMinuteRangeInputs;
  CLS.onAudioAnalysisReady = onAudioAnalysisReady;
  CLS.applyAudioRangeChange = applyAudioRangeChange;
  CLS.setAudioSyncOffset = setAudioSyncOffset;
  CLS.updateSyncOffsetUI = updateSyncOffsetUI;
  CLS.startPlayback = startPlayback;
  CLS.pausePlayback = pausePlayback;
  CLS.onTypingFinished = onTypingFinished;
  CLS.playKeyClick = playKeyClick;
  CLS.updateToggleChips = updateToggleChips;
  CLS.setDisplayMode = setDisplayMode;
  CLS.applyVisualSettings = applyVisualSettings;
  CLS.applyFestiveSettings = applyFestiveSettings;
  CLS.applyBackground = applyBackground;
  CLS.runLyricsConversion = runLyricsConversion;
  CLS.renderVerseSyncEditor = renderVerseSyncEditor;
  CLS.syncVersesBackToCodeAndSchedule = syncVersesBackToCodeAndSchedule;
  CLS.highlightActiveSyncVerseRow = highlightActiveSyncVerseRow;
  CLS.loadPreset = loadPreset;

  // --- EVENT LISTENERS ---
  d.autoExportBtn.addEventListener('click', CLS.startAutoRecordAndDownload);
  d.autoExportSecondaryBtn.addEventListener('click', CLS.startAutoRecordAndDownload);
  d.goRecQuickBtn.addEventListener('click', CLS.startAutoRecordAndDownload);

  if (d.capturePngBtn) {
    d.capturePngBtn.addEventListener('click', () => {
      if (typeof CLS.captureThumbnailPng === 'function') {
        CLS.captureThumbnailPng();
      } else {
        CLS.showToast('Captura PNG no disponible');
      }
    });
  }

  if (d.songAudio) {
    d.songAudio.addEventListener('loadedmetadata', () => {
      if (d.songAudio.duration && isFinite(d.songAudio.duration) && d.songAudio.duration > 0) {
        const realDur = d.songAudio.duration;
        const wasCapped = realDur > 35 && (state.audioEndSec <= 30.5 || state.audioDurationSec <= 30.5);
        state.audioDurationSec = realDur;
        if (typeof CLS.applyAudioRangeBounds === 'function') {
          CLS.applyAudioRangeBounds(realDur, wasCapped || state.audioEndSec <= 0);
        }
        if (d.ytDurationBadge) {
          d.ytDurationBadge.textContent = CLS.formatDurationShort ? CLS.formatDurationShort(realDur) : formatMinuteDisplay(realDur);
          d.ytDurationBadge.classList.remove('hidden');
        }
      }
      updateMinuteRangeInputs();
      decodeWaveformForCurrentAudio();
    });
  }

  // Unified Step 1 Smart Song Search
  d.smartSongSearchBtn.addEventListener('click', () => {
    CLS.searchSmartSongCatalog(d.smartSongSearchInput, d.smartSongSearchBtn, d.smartSongResultsList);
  });
  d.smartSongSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      CLS.searchSmartSongCatalog(d.smartSongSearchInput, d.smartSongSearchBtn, d.smartSongResultsList);
    }
  });

  if (d.quickAudioUpload) {
    d.quickAudioUpload.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      handleLocalAudioFileSelected(file);
    });
  }

  d.loadYtBtn.addEventListener('click', CLS.loadYouTubeLink);
  if (d.ytUrlInput) {
    d.ytUrlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        CLS.loadYouTubeLink();
      }
    });
  }
  d.clearYtBtn.addEventListener('click', () => {
    d.ytIframe.removeAttribute('src');
    d.ytUrlInput.value = '';
    d.ytPlayerWrap.classList.add('hidden');
    d.ytPlayerWrap.classList.remove('flex');
    state.ytSyncActive = false;
    state.ytCurrentTimeSec = 0;
    if (CLS.setYtStatus) CLS.setYtStatus('Listo', '');
    if (CLS.setAudioLoadProgress) CLS.setAudioLoadProgress(0, '', false);
    if (CLS.updateAudioFullStatus && !state.audioUrl) CLS.updateAudioFullStatus('Importa un link de YouTube, sube un MP3 o busca una canción');
    if (d.ytDurationBadge && !state.audioUrl) d.ytDurationBadge.classList.add('hidden');
  });
  d.fetchLyricsApiBtn.addEventListener('click', CLS.fetchLyricsFromApi);

  document.querySelectorAll('.display-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.displayMode;
      setDisplayMode(m);
      CLS.showToast('Modo ' + (DISPLAY_MODE_LABELS[m] || m) + ' activado');
    });
  });

  d.stepTabLyrics.addEventListener('click', () => switchStepTab('lyrics'));
  d.stepTabStyle.addEventListener('click', () => switchStepTab('style'));
  d.stepTabCamera.addEventListener('click', () => switchStepTab('camera'));
  if (d.stepTabFestive) {
    d.stepTabFestive.addEventListener('click', () => switchStepTab('festive'));
  }
  if (d.stepTabViral) {
    d.stepTabViral.addEventListener('click', () => switchStepTab('viral'));
  }

  // Step 4 Festive Split-Screen Controls (Christmas & New Year + Lyrics Below)
  if (d.festiveSceneSelect) {
    d.festiveSceneSelect.addEventListener('change', () => {
      state.festiveScene = d.festiveSceneSelect.value || 'off';
      applyFestiveSettings(true);
      if (state.festiveScene === 'lyric-tree') startPlayback(true);
      const label = (CLS.festive && CLS.festive.SCENES && CLS.festive.SCENES[state.festiveScene]) || state.festiveScene;
      CLS.showToast('Escena festiva: ' + label);
    });
  }
  document.querySelectorAll('.festive-scene-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.festiveScene = btn.getAttribute('data-festive-scene') || 'off';
      applyFestiveSettings(true);
      if (state.festiveScene === 'lyric-tree') startPlayback(true);
      const label = (CLS.festive && CLS.festive.SCENES && CLS.festive.SCENES[state.festiveScene]) || state.festiveScene;
      CLS.showToast('Escena festiva: ' + label);
    });
  });
  document.querySelectorAll('.festive-tpl-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyFestiveTemplate(btn.getAttribute('data-festive-template'));
    });
  });
  if (d.festiveHeaderInput) {
    d.festiveHeaderInput.addEventListener('input', () => {
      state.festiveHeaderText = d.festiveHeaderInput.value;
      CLS.savePreferences();
    });
  }
  if (d.festiveGreetingInput) {
    d.festiveGreetingInput.addEventListener('input', () => {
      state.festiveGreetingText = d.festiveGreetingInput.value;
      CLS.savePreferences();
    });
  }
  if (d.festiveSplitRange) {
    d.festiveSplitRange.addEventListener('input', () => {
      state.festiveSplitPct = Number(d.festiveSplitRange.value) || 58;
      applyFestiveSettings(false);
    });
  }
  if (d.festiveBuildSecRange) {
    d.festiveBuildSecRange.addEventListener('input', () => {
      state.festiveBuildSec = Number(d.festiveBuildSecRange.value) || 7;
      applyFestiveSettings(true);
    });
  }
  if (d.festiveSnowRange) {
    d.festiveSnowRange.addEventListener('input', () => {
      state.festiveSnowIntensity = Number(d.festiveSnowRange.value) || 0;
      applyFestiveSettings(false);
    });
  }
  if (d.festiveCompactFooterToggle) {
    d.festiveCompactFooterToggle.addEventListener('change', () => {
      state.festiveCompactFooter = d.festiveCompactFooterToggle.checked;
      applyFestiveSettings(false);
    });
  }
  if (d.festiveReplayAnimBtn) {
    d.festiveReplayAnimBtn.addEventListener('click', () => {
      if (state.festiveScene === 'off') {
        state.festiveScene = 'christmas-tree';
      }
      applyFestiveSettings(true);
      startPlayback(true);
      CLS.showToast('↺ Escena festiva y código reiniciados');
    });
  }

  d.tabLyricsBtn.addEventListener('click', () => switchEditorTab('lyrics'));
  d.tabSyncEditorBtn.addEventListener('click', () => switchEditorTab('sync'));
  d.tabCodeBtn.addEventListener('click', () => switchEditorTab('code'));
  d.convertLyricsBtn.addEventListener('click', () => runLyricsConversion(d.langSelect.value, false));

  // Sync Editor Toolbar Buttons
  d.addSyncVerseBtn.addEventListener('click', () => {
    const lastT = state.syncedVerses.length > 0 ? Number(state.syncedVerses[state.syncedVerses.length - 1].time) : 0;
    state.syncedVerses.push({ time: Number((lastT + 2.5).toFixed(2)), text: 'Nuevo verso...' });
    renderVerseSyncEditor();
    syncVersesBackToCodeAndSchedule(false);
  });

  d.autoDistributeTimesBtn.addEventListener('click', () => {
    const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { startSec: state.audioStartSec || 0, spanSec: 28 };
    const joined = state.syncedVerses.map(v => v.text).join('\n') || d.rawLyricsInput.value;
    const builder = CLS.buildSmartTimelineFromPlainText || CLS.buildEvenTimelineFromRawText;
    state.syncedVerses = builder(joined, range.spanSec, range.startSec, state.audioAnalysis);
    renderVerseSyncEditor();
    syncVersesBackToCodeAndSchedule(true);
    CLS.showToast('Tiempos repartidos inteligentemente al ritmo e intro del audio');
  });

  d.tapCurrentVerseBtn.addEventListener('click', () => {
    if (!state.syncedVerses || state.syncedVerses.length === 0) ensureSyncedVersesFromTextarea();
    if (state.syncedVerses.length === 0) return;
    if (!state.isPlaying) {
      state.tapCursorIdx = 0;
      startPlayback(true);
      CLS.showToast('Reproduciendo: vuelve a pulsar para marcar cada verso en vivo');
      return;
    }
    const idx = Math.min(state.tapCursorIdx, state.syncedVerses.length - 1);
    const nowT = state.ytSyncActive ? (Number(state.ytCurrentTimeSec) || 0) : (state.audioUrl ? (d.songAudio.currentTime || 0) : 0);
    const offset = Number(state.audioSyncOffsetSec) || 0;
    const rawTime = Math.max(0, Number((nowT - offset).toFixed(2)));
    state.syncedVerses[idx].time = rawTime;
    state.tapCursorIdx = (idx + 1) % state.syncedVerses.length;
    renderVerseSyncEditor();
    applyVerseTimeChange();
    CLS.showToast(
      Math.abs(offset) >= 0.005
        ? `🥁 Verso ${idx + 1} marcado en ${nowT.toFixed(1)}s (base ${rawTime.toFixed(2)}s)`
        : `🥁 Verso ${idx + 1} marcado en ${nowT.toFixed(1)}s`
    );
  });

  // Global Sync Offset Controls
  if (d.syncOffsetMinusBigBtn) {
    d.syncOffsetMinusBigBtn.addEventListener('click', () => {
      const next = setAudioSyncOffset((Number(state.audioSyncOffsetSec) || 0) - 0.5);
      CLS.showToast('Offset global: ' + formatSyncOffsetLabel(next));
    });
  }
  if (d.syncOffsetMinusBtn) {
    d.syncOffsetMinusBtn.addEventListener('click', () => {
      const next = setAudioSyncOffset((Number(state.audioSyncOffsetSec) || 0) - 0.1);
      CLS.showToast('Offset global: ' + formatSyncOffsetLabel(next));
    });
  }
  if (d.syncOffsetResetBtn) {
    d.syncOffsetResetBtn.addEventListener('click', () => {
      setAudioSyncOffset(0);
      CLS.showToast('Offset global restablecido a +0.00s');
    });
  }
  if (d.syncOffsetPlusBtn) {
    d.syncOffsetPlusBtn.addEventListener('click', () => {
      const next = setAudioSyncOffset((Number(state.audioSyncOffsetSec) || 0) + 0.1);
      CLS.showToast('Offset global: ' + formatSyncOffsetLabel(next));
    });
  }
  if (d.syncOffsetPlusBigBtn) {
    d.syncOffsetPlusBigBtn.addEventListener('click', () => {
      const next = setAudioSyncOffset((Number(state.audioSyncOffsetSec) || 0) + 0.5);
      CLS.showToast('Offset global: ' + formatSyncOffsetLabel(next));
    });
  }
  if (d.syncOffsetRange) {
    d.syncOffsetRange.addEventListener('input', () => {
      setAudioSyncOffset(parseFloat(d.syncOffsetRange.value) || 0);
    });
  }

  if (d.songPaceSelect) {
    d.songPaceSelect.addEventListener('change', () => {
      state.songPace = d.songPaceSelect.value || 'auto';
      CLS.computeCodeSchedule();
      updateMusicDetectBadges();
      triggerLiveSyncResync();
      CLS.savePreferences();
      const prof = CLS.getActiveSongPaceProfile ? CLS.getActiveSongPaceProfile() : null;
      CLS.showToast('Ritmo de sincronización: ' + (prof ? prof.label : state.songPace));
    });
  }

  // Minute / Second-to-Minute Fragment Controls
  function handleApplyMinuteRange() {
    const rawStart = d.lyricStartMinInput ? d.lyricStartMinInput.value : '';
    const rawEnd = d.lyricEndMinInput ? d.lyricEndMinInput.value : '';
    const startSec = parseMinuteSafe(rawStart);
    const endSec = parseMinuteSafe(rawEnd);
    if (startSec === null || endSec === null) {
      CLS.showToast('Formato inválido. Usa segundos (ej. 15) o mm:ss (ej. 00:15 → 02:10)');
      return;
    }
    if (startSec >= endSec) {
      CLS.showToast('El inicio debe ser menor al tiempo de fin');
      return;
    }
    applyAudioRangeChange(startSec, endSec, false);
    if (state.isPlaying) {
      startPlayback(true);
    }
    const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { endSec: state.audioEndSec || endSec };
    const appliedStart = formatMinuteDisplay(state.audioStartSec);
    const appliedEnd = formatMinuteDisplay(state.audioEndSec > state.audioStartSec ? state.audioEndSec : range.endSec);
    CLS.showToast(`✅ Tramo aplicado: ${appliedStart} → ${appliedEnd}`);
  }

  if (d.applyMinuteRangeBtn) {
    d.applyMinuteRangeBtn.addEventListener('click', handleApplyMinuteRange);
  }
  if (d.lyricStartMinInput) {
    d.lyricStartMinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleApplyMinuteRange();
      }
    });
  }
  if (d.lyricEndMinInput) {
    d.lyricEndMinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleApplyMinuteRange();
      }
    });
  }

  if (d.setStartNowBtn) {
    d.setStartNowBtn.addEventListener('click', () => {
      const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { durationSec: 210, startSec: 0, endSec: 35 };
      const dur = Math.max(2, range.durationSec || 210);
      const nowRaw = state.ytSyncActive
        ? (Number(state.ytCurrentTimeSec) || 0)
        : (d.songAudio ? (Number(d.songAudio.currentTime) || 0) : 0);
      const nowT = Math.max(0, Math.min(Math.max(0, dur - 2), Number(nowRaw.toFixed(1))));
      const curStart = Number(state.audioStartSec) || 0;
      const curEnd = Number(state.audioEndSec) || 0;
      const existingSpan = (curEnd > curStart + 2 && curEnd < dur - 1) ? (curEnd - curStart) : 35;
      const span = Math.max(4, existingSpan || 35);
      const nextEnd = Math.min(dur, Number((nowT + span).toFixed(1)));
      applyAudioRangeChange(nowT, nextEnd, true);
      CLS.showToast(`Fragmento desde ahora: ${formatMinuteDisplay(state.audioStartSec)} → ${formatMinuteDisplay(state.audioEndSec || nextEnd)}`);
    });
  }

  if (d.jumpToChorusBtn) {
    d.jumpToChorusBtn.addEventListener('click', () => {
      const sourceVerses = (Array.isArray(state.rawSyncedVerses) && state.rawSyncedVerses.length > 0)
        ? state.rawSyncedVerses
        : (Array.isArray(state.syncedVerses) ? state.syncedVerses : []);
      let win = null;
      if (typeof CLS.findBestChorusWindow === 'function') {
        win = CLS.findBestChorusWindow(sourceVerses, state.audioAnalysis, 35);
      }
      if (!win || !isFinite(Number(win.startSec)) || !isFinite(Number(win.endSec)) || win.endSec <= win.startSec) {
        const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { durationSec: 180 };
        const dur = Math.max(10, range.durationSec || 180);
        const a = state.audioAnalysis;
        if (a && isFinite(Number(a.peakStartSec)) && isFinite(Number(a.peakEndSec)) && a.peakEndSec > a.peakStartSec + 2) {
          win = { startSec: a.peakStartSec, endSec: a.peakEndSec, reason: 'pico de energía' };
        } else {
          const s = Math.max(0, Math.min(Math.max(0, dur - 35), Math.round(dur * 0.25)));
          win = { startSec: s, endSec: Math.min(dur, s + 35), reason: 'sección central' };
        }
      }
      applyAudioRangeChange(win.startSec, win.endSec, false);
      const sLabel = formatMinuteDisplay(state.audioStartSec);
      const eLabel = formatMinuteDisplay(state.audioEndSec > state.audioStartSec ? state.audioEndSec : win.endSec);
      const reasonText = win.reason ? ` (${win.reason})` : '';
      CLS.showToast(`🔥 Coro detectado: ${sLabel} → ${eLabel}${reasonText}`);
    });
  }

  function applyQuickMinuteDuration(deltaSec) {
    const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { durationSec: 210 };
    const dur = Math.max(2, range.durationSec || 210);
    const start = Math.max(0, Number(state.audioStartSec) || 0);
    const safeStart = (start + 2 >= dur) ? Math.max(0, Number((dur - deltaSec).toFixed(1))) : start;
    const targetEnd = Math.min(dur, Number((safeStart + deltaSec).toFixed(1)));
    applyAudioRangeChange(safeStart, targetEnd, false);
    CLS.showToast(`Fragmento aplicado: ${formatMinuteDisplay(state.audioStartSec)} → ${formatMinuteDisplay(state.audioEndSec || targetEnd)}`);
  }

  if (d.dur30Btn) d.dur30Btn.addEventListener('click', () => applyQuickMinuteDuration(30));
  if (d.dur45Btn) d.dur45Btn.addEventListener('click', () => applyQuickMinuteDuration(45));
  if (d.dur60Btn) d.dur60Btn.addEventListener('click', () => applyQuickMinuteDuration(60));
  if (d.durFullBtn) {
    d.durFullBtn.addEventListener('click', () => {
      const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { durationSec: 210 };
      const dur = Math.max(2, range.durationSec || 210);
      const targetEnd = dur > 6 ? Number((dur - 0.5).toFixed(1)) : Number(dur.toFixed(1));
      applyAudioRangeChange(0, targetEnd, false);
      CLS.showToast(`Fragmento completo: ${formatMinuteDisplay(0)} → ${formatMinuteDisplay(state.audioEndSec || targetEnd)}`);
    });
  }
  if (d.introPaceSelect) {
    d.introPaceSelect.addEventListener('change', () => {
      state.introPace = d.introPaceSelect.value || 'suave';
      CLS.computeCodeSchedule();
      triggerLiveSyncResync();
      CLS.savePreferences();
      CLS.showToast('Entrada del código: ' + d.introPaceSelect.options[d.introPaceSelect.selectedIndex].text);
    });
  }

  d.syncAudioTimelineToggle.addEventListener('change', () => {
    state.audioTimelineEnabled = d.syncAudioTimelineToggle.checked;
    CLS.computeCodeSchedule();
    CLS.showToast(state.audioTimelineEnabled ? 'Sincronización exacta con audio activada' : 'Velocidad fija manual activada');
  });

  d.clearLyricsBtn.addEventListener('click', () => {
    d.rawLyricsInput.value = '';
    state.syncedVerses = [];
    d.rawLyricsInput.focus();
  });

  d.copyCodeBtn.addEventListener('click', () => {
    const text = d.codeInput.value;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => CLS.showToast('Código copiado')).catch(() => {
        d.codeInput.select();
        document.execCommand('copy');
        CLS.showToast('Código copiado');
      });
    } else {
      d.codeInput.select();
      document.execCommand('copy');
      CLS.showToast('Código copiado');
    }
  });

  d.quickLangBtns.forEach(btn => {
    btn.addEventListener('click', () => runLyricsConversion(btn.getAttribute('data-quick-lang'), true));
  });

  d.themePackBtns.forEach(btn => {
    btn.addEventListener('click', () => applyThemePack(btn.getAttribute('data-theme-pack')));
  });

  d.speedPresetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = btn.getAttribute('data-speed-preset');
      if (preset === 'balada') { d.speedRange.value = '85'; d.linePauseRange.value = '650'; }
      else if (preset === 'rap') { d.speedRange.value = '30'; d.linePauseRange.value = '140'; }
      else { d.speedRange.value = '55'; d.linePauseRange.value = '280'; }
      d.speedVal.textContent = d.speedRange.value + ' ms/letra';
      d.linePauseVal.textContent = d.linePauseRange.value + ' ms';
      d.speedPresetBtns.forEach(b => {
        const active = b === btn;
        b.className = active
          ? 'speed-preset-btn px-2 py-1 rounded-md text-[10.5px] font-medium bg-rose-600/20 border border-rose-500/40 text-rose-200 transition'
          : 'speed-preset-btn px-2 py-1 rounded-md text-[10.5px] font-medium bg-white/5 hover:bg-rose-600/25 border border-white/10 text-zinc-200 transition';
      });
      CLS.savePreferences();
      CLS.showToast('Velocidad ajustada a ' + btn.textContent);
    });
  });

  d.bgThumbBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = btn.getAttribute('data-bg-preset');
      if (state.customBgUrl) {
        URL.revokeObjectURL(state.customBgUrl);
        state.customBgUrl = null;
        d.clearBgBtn.classList.add('hidden');
        d.bgUpload.value = '';
      }
      if (preset === 'setup-matrix') d.accentSelect.value = 'green';
      else if (preset === 'setup-cyber') d.accentSelect.value = 'cyan';
      else if (preset === 'setup-red' || preset === 'setup-bedroom') d.accentSelect.value = 'red';
      applyVisualSettings();
      applyBackground(preset);
    });
  });

  d.centerLockBtn.addEventListener('click', () => {
    state.centerLock = !state.centerLock;
    updateToggleChips();
    CLS.updateScrollAndCursorTargets(true);
    CLS.showToast(state.centerLock ? 'Escritura centrada en la mitad' : 'Modo desplazamiento clásico');
  });

  d.followCursorBtn.addEventListener('click', () => {
    state.followCursor = !state.followCursor;
    updateToggleChips();
    CLS.showToast(state.followCursor ? 'Seguimiento 3D activado' : 'Seguimiento 3D desactivado');
  });

  d.focusModeBtn.addEventListener('click', () => {
    state.focusMode = !state.focusMode;
    updateToggleChips();
  });

  if (d.bassPulseBtn) {
    d.bassPulseBtn.addEventListener('click', () => {
      state.bassPulse = !state.bassPulse;
      updateToggleChips();
      CLS.savePreferences();
      CLS.showToast(state.bassPulse ? '💥 Beat Drop activado (ondas de choque + RGB al bajo)' : 'Beat Drop desactivado');
    });
  }

  if (d.decoderModeBtn) {
    d.decoderModeBtn.addEventListener('click', () => {
      state.decoderMode = !state.decoderMode;
      updateToggleChips();
      CLS.renderCodeFrame(false);
      CLS.savePreferences();
      CLS.showToast(state.decoderMode ? '🌈 Borde holográfico Prisma RGB activado' : 'Modo Prisma RGB desactivado');
    });
  }

  if (d.cinemaHudBtn) {
    d.cinemaHudBtn.addEventListener('click', () => {
      state.cinemaHud = !state.cinemaHud;
      updateToggleChips();
      CLS.renderCodeFrame(false);
      CLS.savePreferences();
      CLS.showToast(state.cinemaHud ? '🎤 Subtítulo Karaoke flotante activado' : 'Subtítulo Karaoke desactivado');
    });
  }

  d.manualBeatToggle.addEventListener('change', () => {
    updateToggleChips();
    if (d.manualBeatToggle.checked) CLS.showToast('Modo Ritmo activo: pulsa Enter para lanzar cada línea');
    else if (state.waitingForBeat) advanceToNextLineManual();
  });

  d.nextLineBtn.addEventListener('click', advanceToNextLineManual);

  d.playPauseBtn.addEventListener('click', () => {
    if (state.isPlaying) pausePlayback();
    else startPlayback(false);
  });

  d.restartBtn.addEventListener('click', () => startPlayback(true));
  d.showAllBtn.addEventListener('click', showAllLines);

  d.codeInput.addEventListener('input', () => {
    state.lineToLyricIdx = [];
    state.codeSchedule = [];
    CLS.parseSource();
    CLS.savePreferences();
    if (!state.isPlaying) showAllLines();
  });

  d.rawLyricsInput.addEventListener('input', () => {
    ensureSyncedVersesFromTextarea();
    CLS.savePreferences();
  });

  d.filenameInput.addEventListener('input', applyVisualSettings);
  d.songTitleInput.addEventListener('input', applyVisualSettings);
  d.artistInput.addEventListener('input', applyVisualSettings);
  d.echoToggle.addEventListener('change', CLS.savePreferences);
  d.footerToggle.addEventListener('change', () => {
    applyVisualSettings();
    CLS.updateScrollAndCursorTargets(true);
  });

  d.langSelect.addEventListener('change', () => {
    applyVisualSettings();
    if (d.directCodePanel.classList.contains('hidden')) runLyricsConversion(d.langSelect.value, true);
    else { CLS.parseSource(); CLS.renderCodeFrame(false); }
  });

  d.speedRange.addEventListener('input', () => {
    d.speedVal.textContent = d.speedRange.value + ' ms/letra';
    CLS.savePreferences();
  });

  d.linePauseRange.addEventListener('input', () => {
    d.linePauseVal.textContent = d.linePauseRange.value + ' ms';
    CLS.savePreferences();
  });

  d.tiltRange.addEventListener('input', applyVisualSettings);
  d.zoomRange.addEventListener('input', applyVisualSettings);
  d.bgBlurRange.addEventListener('input', applyVisualSettings);
  d.accentSelect.addEventListener('change', applyVisualSettings);
  if (d.syntaxThemeSelect) d.syntaxThemeSelect.addEventListener('change', applyVisualSettings);
  if (d.aspectRatioSelect) {
    d.aspectRatioSelect.addEventListener('change', () => {
      state.aspectRatio = d.aspectRatioSelect.value || '9:16';
      applyVisualSettings();
      applyFestiveSettings(false);
      CLS.updateScrollAndCursorTargets(true);
      const label = (CLS.ASPECT_RATIOS && CLS.ASPECT_RATIOS[state.aspectRatio] && CLS.ASPECT_RATIOS[state.aspectRatio].label) || state.aspectRatio;
      CLS.showToast('Formato: ' + label);
    });
  }
  if (d.codeFontSelect) {
    d.codeFontSelect.addEventListener('change', () => {
      state.codeFont = d.codeFontSelect.value || 'jetbrains';
      applyVisualSettings();
      const label = (CLS.CODE_FONTS && CLS.CODE_FONTS[state.codeFont] && CLS.CODE_FONTS[state.codeFont].label) || state.codeFont;
      CLS.showToast('Tipografía: ' + label);
    });
  }
  if (d.codeFontSizeRange) {
    d.codeFontSizeRange.addEventListener('input', () => {
      state.codeFontSize = Number(d.codeFontSizeRange.value) || 12;
      applyVisualSettings();
      CLS.updateScrollAndCursorTargets(false);
    });
  }
  if (d.introHookToggle) {
    d.introHookToggle.addEventListener('change', () => {
      state.introHookEnabled = Boolean(d.introHookToggle.checked);
      if (!state.introHookEnabled && d.introHookOverlay) {
        d.introHookOverlay.classList.add('hidden');
      }
      CLS.savePreferences();
      CLS.showToast(state.introHookEnabled ? '🎬 Intro de gancho (2s) activada' : 'Intro de gancho desactivada');
    });
  }
  if (d.watermarkInput) d.watermarkInput.addEventListener('input', applyVisualSettings);
  if (d.particlesToggle) d.particlesToggle.addEventListener('change', CLS.savePreferences);
  if (d.particleStyleSelect) {
    d.particleStyleSelect.addEventListener('change', () => {
      CLS.savePreferences();
      CLS.showToast('Partículas: ' + d.particleStyleSelect.options[d.particleStyleSelect.selectedIndex].text);
    });
  }
  if (d.audioReactiveToggle) d.audioReactiveToggle.addEventListener('change', CLS.savePreferences);
  if (d.exportQualitySelect) d.exportQualitySelect.addEventListener('change', CLS.savePreferences);
  d.cameraStyleSelect.addEventListener('change', CLS.savePreferences);
  d.bgSelect.addEventListener('change', () => {
    if (state.customBgUrl) {
      URL.revokeObjectURL(state.customBgUrl);
      state.customBgUrl = null;
      d.clearBgBtn.classList.add('hidden');
      d.bgUpload.value = '';
    }
    applyBackground(d.bgSelect.value);
  });
  d.cursorStyleSelect.addEventListener('change', () => {
    CLS.savePreferences();
    CLS.renderCodeFrame(false);
  });

  d.presetPrimeraBtn.addEventListener('click', () => loadPreset('primera'));
  d.presetBillieBtn.addEventListener('click', () => loadPreset('billie'));
  d.recModeBtn.addEventListener('click', () => toggleRecordingMode(true));
  d.exitRecBtn.addEventListener('click', () => toggleRecordingMode(false));

  d.bgUpload.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (state.customBgUrl) URL.revokeObjectURL(state.customBgUrl);
    state.customBgUrl = URL.createObjectURL(file);
    d.bgThumbBtns.forEach(btn => btn.classList.remove('active-bg'));

    if (file.type.startsWith('video/')) {
      d.bgImage.classList.add('hidden');
      d.bgVideo.src = state.customBgUrl;
      d.bgVideo.classList.remove('hidden');
      d.bgVideo.play().catch(() => {});
    } else {
      d.bgVideo.pause();
      d.bgVideo.classList.add('hidden');
      d.bgImage.src = state.customBgUrl;
      d.bgImage.classList.remove('hidden');
    }
    d.clearBgBtn.classList.remove('hidden');
    CLS.showToast('Fondo personalizado aplicado');
  });

  d.clearBgBtn.addEventListener('click', () => {
    if (state.customBgUrl) {
      URL.revokeObjectURL(state.customBgUrl);
      state.customBgUrl = null;
    }
    state.aiGeneratedVideoUrl = null;
    if (d.aiDownloadBgBtn) d.aiDownloadBgBtn.classList.add('hidden');
    d.bgUpload.value = '';
    d.clearBgBtn.classList.add('hidden');
    applyBackground('setup-bedroom');
    CLS.showToast('Fondo restaurado');
  });

  if (d.bgMotionSelect) {
    d.bgMotionSelect.addEventListener('change', () => {
      if (CLS.applyLocalLoopMotion) CLS.applyLocalLoopMotion();
      CLS.showToast('Movimiento de fondo actualizado');
    });
  }

  if (d.toggleGeminiKeyBtn && d.geminiApiKeyInput) {
    d.toggleGeminiKeyBtn.addEventListener('click', () => {
      const isHidden = d.geminiApiKeyInput.type === 'password';
      d.geminiApiKeyInput.type = isHidden ? 'text' : 'password';
      d.toggleGeminiKeyBtn.textContent = isHidden ? '🙈' : '👁️';
    });
    d.geminiApiKeyInput.addEventListener('change', () => {
      if (CLS.saveGeminiKey) CLS.saveGeminiKey();
    });
  }

  if (d.aiAnimatePhotoBtn) {
    d.aiAnimatePhotoBtn.addEventListener('click', () => {
      if (CLS.runVeoGeneration) CLS.runVeoGeneration('image-to-video');
    });
  }

  if (d.aiGenerateLoopBtn) {
    d.aiGenerateLoopBtn.addEventListener('click', () => {
      if (CLS.runVeoGeneration) CLS.runVeoGeneration('text-to-video');
    });
  }

  if (d.aiCancelGenBtn) {
    d.aiCancelGenBtn.addEventListener('click', () => {
      if (CLS.cancelVeoGeneration) CLS.cancelVeoGeneration();
    });
  }

  if (d.aiDownloadBgBtn) {
    d.aiDownloadBgBtn.addEventListener('click', () => {
      if (!state.aiGeneratedVideoUrl) return;
      const a = document.createElement('a');
      a.href = state.aiGeneratedVideoUrl;
      a.download = 'fondo_ia_9_16.mp4';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });
  }

  if (d.aiPromptChips) {
    d.aiPromptChips.forEach(chip => {
      chip.addEventListener('click', () => {
        if (d.aiBgPromptInput) d.aiBgPromptInput.value = chip.getAttribute('data-ai-prompt') || '';
      });
    });
  }

  d.musicSearchBtn.addEventListener('click', CLS.searchOnlineMusic);
  d.musicSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      CLS.searchOnlineMusic();
    }
  });

  if (d.audioStartRange) {
    d.audioStartRange.addEventListener('input', () => {
      const nextStart = Number(d.audioStartRange.value) || 0;
      const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { durationSec: 210 };
      let nextEnd = Number(state.audioEndSec) || 0;
      if (nextEnd > 0 && nextStart >= nextEnd - 1) {
        nextEnd = Math.min(range.durationSec, nextStart + 5);
      }
      applyAudioRangeChange(nextStart, nextEnd, false);
    });
  }

  if (d.audioEndRange) {
    d.audioEndRange.addEventListener('input', () => {
      const nextEnd = Number(d.audioEndRange.value) || 0;
      applyAudioRangeChange(state.audioStartSec || 0, nextEnd, true);
    });
  }

  if (d.rangePresetFullBtn) {
    d.rangePresetFullBtn.addEventListener('click', () => {
      const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { durationSec: 210 };
      const targetEnd = Math.max(1, Number((range.durationSec - 0.5).toFixed(1)));
      applyAudioRangeChange(0, targetEnd, false);
      CLS.showToast('Rango: Casi completo (' + targetEnd.toFixed(0) + 's)');
    });
  }

  if (d.rangePreset30Btn) {
    d.rangePreset30Btn.addEventListener('click', () => {
      const start = Number(state.audioStartSec) || 0;
      const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { durationSec: 210 };
      const targetEnd = Math.min(range.durationSec, Number((start + 30).toFixed(1)));
      applyAudioRangeChange(start, targetEnd, false);
      CLS.showToast('Rango: 30s (' + start.toFixed(0) + 's - ' + targetEnd.toFixed(0) + 's)');
    });
  }

  if (d.rangePreset60Btn) {
    d.rangePreset60Btn.addEventListener('click', () => {
      const start = Number(state.audioStartSec) || 0;
      const range = CLS.getEffectiveAudioRange ? CLS.getEffectiveAudioRange() : { durationSec: 210 };
      const targetEnd = Math.min(range.durationSec, Number((start + 60).toFixed(1)));
      applyAudioRangeChange(start, targetEnd, false);
      CLS.showToast('Rango: 60s (' + start.toFixed(0) + 's - ' + targetEnd.toFixed(0) + 's)');
    });
  }

  d.autoSyncSpeedBtn.addEventListener('click', CLS.autoSyncTypingSpeedToAudio);

  d.audioUpload.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    handleLocalAudioFileSelected(file);
  });

  d.clearAudioBtn.addEventListener('click', () => {
    d.songAudio.pause();
    d.songAudio.removeAttribute('src');
    if (state.audioUrl && state.audioBlobOwned) {
      URL.revokeObjectURL(state.audioUrl);
    }
    state.audioUrl = null;
    state.audioBlobOwned = false;
    state.audioCanMixInExport = false;
    state.isFullLocalTrack = false;
    state.audioStartSec = 0;
    state.audioEndSec = 0;
    state.audioDurationSec = 0;
    state.audioAnalysis = null;
    state.detectedGenreHint = '';
    state.audioSyncOffsetSec = 0;
    updateSyncOffsetUI(0);
    state.ytSyncActive = false;
    state.ytCurrentTimeSec = 0;
    state.rawSyncedVerses = [];
    if (d.audioStartRange) d.audioStartRange.value = '0';
    if (d.audioStartVal) d.audioStartVal.textContent = '0.0 s';
    if (d.audioEndRange) d.audioEndRange.value = '0';
    if (d.audioEndVal) d.audioEndVal.textContent = 'Completo';
    updateMinuteRangeInputs();
    updateMusicDetectBadges(null);
    d.audioUpload.value = '';
    if (d.quickAudioUpload) d.quickAudioUpload.value = '';
    d.audioName.textContent = 'Sin audio cargado';
    if (CLS.updateAudioFullStatus) CLS.updateAudioFullStatus('Importa un link de YouTube, sube un MP3 o busca una canción');
    if (CLS.setAudioLoadProgress) CLS.setAudioLoadProgress(0, '', false);
    if (CLS.setYtStatus) CLS.setYtStatus('Listo', '');
    if (CLS.setLyricsSourceBadge) CLS.setLyricsSourceBadge('', '');
    if (d.ytDurationBadge) d.ytDurationBadge.classList.add('hidden');
    if (d.quickAudioBadge) d.quickAudioBadge.classList.add('hidden');
    if (d.audioClockLabel) d.audioClockLabel.textContent = '0.0s';
    d.clearAudioBtn.classList.add('hidden');
    d.audioSyncBox.classList.add('hidden');
    d.audioSyncBox.classList.remove('flex');
    lastWaveformUrl = null;
    if (CLS.waveform && typeof CLS.waveform.clear === 'function') CLS.waveform.clear();
  });

  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    const isTypingInField = tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT';

    if (e.key === 'Escape' && document.body.classList.contains('recording-mode')) {
      toggleRecordingMode(false);
      return;
    }
    if (e.key === 'Enter' && !isTypingInField && d.manualBeatToggle.checked && state.waitingForBeat) {
      e.preventDefault();
      advanceToNextLineManual();
      return;
    }
    if (e.code === 'Space' && !isTypingInField) {
      e.preventDefault();
      if (document.body.classList.contains('recording-mode')) startWithOptionalCountdown();
      else if (state.isPlaying) pausePlayback();
      else startPlayback(false);
    }
  });

  // Boot
  hydrateGalleryThumbnails();
  if (CLS.loadSavedGeminiKey) CLS.loadSavedGeminiKey();
  const hadSaved = CLS.restorePreferences ? CLS.restorePreferences() : false;
  if (CLS.applyLocalLoopMotion) CLS.applyLocalLoopMotion();
  updateToggleChips();
  updateSyncOffsetUI(state.audioSyncOffsetSec || 0);
  ensureSyncedVersesFromTextarea();
  if (hadSaved) {
    setDisplayMode(state.displayMode || 'frameless');
    applyVisualSettings();
    applyBackground(d.bgSelect.value);
    CLS.parseSource();
    CLS.computeCodeSchedule();
    switchStepTab('lyrics');
    switchEditorTab('lyrics');
    startPlayback(true);
  } else {
    loadPreset('billie');
    switchEditorTab('lyrics');
  }
  updateMinuteRangeInputs();
  updateMusicDetectBadges();
  applyFestiveSettings(true);
  if (CLS.projects && CLS.projects.init) CLS.projects.init();
  if (CLS.waveform && CLS.waveform.bindCanvas) CLS.waveform.bindCanvas();
  if (CLS.viral && CLS.viral.init) CLS.viral.init();
  state.rafId = requestAnimationFrame(CLS.animateLoop);
})();
