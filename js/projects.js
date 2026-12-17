(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  const PROJECTS_STORAGE_KEY = 'code_lyrics_studio_projects_v1';
  const MAX_SAVED_PROJECTS = 50;

  let activeProjectId = null;
  let initialized = false;

  function getDom() {
    return CLS.dom || {};
  }

  function getState() {
    return CLS.state || {};
  }

  function getEl(domKey, htmlId) {
    const d = getDom();
    if (d[domKey]) return d[domKey];
    if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      return document.getElementById(htmlId || domKey);
    }
    return null;
  }

  function notify(msg) {
    if (typeof CLS.showToast === 'function') {
      CLS.showToast(msg);
    }
  }

  function safeSlug(text) {
    const raw = String(text || '').trim();
    if (!raw) return 'mi_proyecto';
    if (typeof CLS.slugifyIdentifier === 'function') {
      const slug = CLS.slugifyIdentifier(raw, 'snake');
      if (slug) return slug;
    }
    const cleaned = raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    return cleaned || 'mi_proyecto';
  }

  function generateProjectId() {
    return 'proj_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function cloneVerses(verses) {
    if (!Array.isArray(verses)) return [];
    return verses
      .filter((v) => v && typeof v === 'object')
      .map((v) => ({
        time: Math.max(0, Number(v.time) || 0),
        text: String(v.text || '').trim()
      }))
      .filter((v) => v.text.length > 0);
  }

  function triggerTextDownload(content, filename, mimeType) {
    if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
      return false;
    }
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch (e) {
        // Ignore cleanup errors
      }
    }, 1000);
    return true;
  }

  function readFileAsText(file) {
    if (!file) return Promise.reject(new Error('No file provided'));
    if (typeof file === 'string') return Promise.resolve(file);
    if (typeof file.text === 'function') {
      return file.text();
    }
    return new Promise((resolve, reject) => {
      if (typeof FileReader === 'undefined') {
        reject(new Error('FileReader not available'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
      reader.readAsText(file, 'utf-8');
    });
  }

  // --- PURE SUBTITLE / LYRIC FORMATTERS (unit-testable) ---

  function formatLrcTimestamp(sec) {
    const safeSec = Math.max(0, Number(sec) || 0);
    const totalCs = Math.round(safeSec * 100);
    const mins = Math.floor(totalCs / 6000);
    const secs = Math.floor((totalCs % 6000) / 100);
    const cs = totalCs % 100;
    return (
      String(mins).padStart(2, '0') +
      ':' +
      String(secs).padStart(2, '0') +
      '.' +
      String(cs).padStart(2, '0')
    );
  }

  function formatSrtTimestamp(sec) {
    const safeSec = Math.max(0, Number(sec) || 0);
    const totalMs = Math.round(safeSec * 1000);
    const hrs = Math.floor(totalMs / 3600000);
    const mins = Math.floor((totalMs % 3600000) / 60000);
    const secs = Math.floor((totalMs % 60000) / 1000);
    const ms = totalMs % 1000;
    return (
      String(hrs).padStart(2, '0') +
      ':' +
      String(mins).padStart(2, '0') +
      ':' +
      String(secs).padStart(2, '0') +
      ',' +
      String(ms).padStart(3, '0')
    );
  }

  // Pure helper: build standard .lrc content from verses array and optional metadata { title, artist, album, by }
  function buildLrcText(verses, meta) {
    const normalized = cloneVerses(verses)
      .map((v, idx) => ({ time: v.time, text: v.text.replace(/\s*\r?\n\s*/g, ' ').trim(), idx }))
      .filter((v) => v.text.length > 0)
      .sort((a, b) => (a.time - b.time) || (a.idx - b.idx));

    const lines = [];
    if (meta && typeof meta === 'object') {
      const title = String(meta.title || '').trim();
      const artist = String(meta.artist || '').trim();
      const album = String(meta.album || '').trim();
      const by = String(meta.by || '').trim();
      if (title) lines.push('[ti:' + title + ']');
      if (artist) lines.push('[ar:' + artist + ']');
      if (album) lines.push('[al:' + album + ']');
      if (by) lines.push('[by:' + by + ']');
    }

    normalized.forEach((v) => {
      lines.push('[' + formatLrcTimestamp(v.time) + '] ' + v.text);
    });

    return lines.join('\n');
  }

  // Pure helper: build standard .srt content from verses array and optional endSec
  function buildSrtText(verses, endSec) {
    const normalized = cloneVerses(verses)
      .map((v, idx) => ({ time: v.time, text: v.text.replace(/\r\n/g, '\n').trim(), idx }))
      .filter((v) => v.text.length > 0)
      .sort((a, b) => (a.time - b.time) || (a.idx - b.idx));

    if (normalized.length === 0) return '';

    const explicitEnd = Number(endSec);
    const hasExplicitEnd = isFinite(explicitEnd) && explicitEnd > 0;
    const blocks = [];

    for (let i = 0; i < normalized.length; i++) {
      const start = normalized[i].time;
      let end;

      if (i + 1 < normalized.length) {
        const nextStart = normalized[i + 1].time;
        if (nextStart > start + 0.05) {
          end = (nextStart - start > 10) ? (start + 6.0) : nextStart;
        } else {
          end = start + 2.0;
        }
      } else if (hasExplicitEnd && explicitEnd > start + 0.1) {
        end = (explicitEnd - start > 10) ? (start + 6.0) : explicitEnd;
      } else {
        end = start + 3.0;
      }

      if (end <= start) {
        end = start + 1.0;
      }

      blocks.push(
        String(i + 1) +
        '\n' +
        formatSrtTimestamp(start) + ' --> ' + formatSrtTimestamp(end) +
        '\n' +
        normalized[i].text
      );
    }

    return blocks.join('\n\n');
  }

  // --- LOCALSTORAGE LIBRARY PERSISTENCE ---

  function readLibraryRaw() {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((item) => item && typeof item === 'object' && item.id);
    } catch (e) {
      return [];
    }
  }

  function writeLibraryRaw(items) {
    try {
      if (typeof localStorage === 'undefined') return false;
      const trimmed = Array.isArray(items) ? items.slice(0, MAX_SAVED_PROJECTS) : [];
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(trimmed));
      return true;
    } catch (e) {
      notify('No se pudo guardar en localStorage (memoria llena o bloqueada)');
      return false;
    }
  }

  function list() {
    const items = readLibraryRaw();
    items.sort((a, b) => {
      const ta = new Date(a.updatedAt || 0).getTime() || 0;
      const tb = new Date(b.updatedAt || 0).getTime() || 0;
      return tb - ta;
    });
    return items;
  }

  function captureSnapshot(customName, overrideId) {
    const d = getDom();
    const state = getState();

    const nameInput = getEl('projectNameInput', 'projectNameInput');
    const titleVal = d.songTitleInput ? d.songTitleInput.value : '';
    const artistVal = d.artistInput ? d.artistInput.value : '';
    const resolvedName = String(
      customName !== undefined && customName !== null && String(customName).trim()
        ? customName
        : (nameInput && nameInput.value.trim()) || titleVal.trim() || 'Proyecto sin título'
    ).trim();

    const codeFontSizeVal = d.codeFontSizeRange
      ? Number(d.codeFontSizeRange.value)
      : Number(state.codeFontSize);

    return {
      id: overrideId || generateProjectId(),
      name: resolvedName,
      updatedAt: new Date().toISOString(),
      title: titleVal,
      artist: artistVal,
      filename: d.filenameInput ? d.filenameInput.value : '',
      lang: d.langSelect ? d.langSelect.value : 'python',
      displayMode: state.displayMode || 'frameless',
      rawLyrics: d.rawLyricsInput ? d.rawLyricsInput.value : '',
      syncedVerses: cloneVerses(state.syncedVerses),
      audioSyncOffsetSec: Number(state.audioSyncOffsetSec) || 0,
      songPace: (d.songPaceSelect && d.songPaceSelect.value) || state.songPace || 'auto',
      introPace: (d.introPaceSelect && d.introPaceSelect.value) || state.introPace || 'suave',
      code: d.codeInput ? d.codeInput.value : '',
      bg: d.bgSelect ? d.bgSelect.value : 'setup-bedroom',
      bgMotion: (d.bgMotionSelect && d.bgMotionSelect.value) || 'breathe',
      syntaxTheme: (d.syntaxThemeSelect && d.syntaxThemeSelect.value) || 'vscode',
      accent: d.accentSelect ? d.accentSelect.value : 'red',
      cursor: d.cursorStyleSelect ? d.cursorStyleSelect.value : 'bar',
      particleStyle: (d.particleStyleSelect && d.particleStyleSelect.value) || 'bokeh',
      particles: d.particlesToggle ? Boolean(d.particlesToggle.checked) : true,
      audioReactive: d.audioReactiveToggle ? Boolean(d.audioReactiveToggle.checked) : true,
      watermark: d.watermarkInput ? d.watermarkInput.value : '',
      exportQuality: (d.exportQualitySelect && d.exportQualitySelect.value) || 'fhd60',
      aspectRatio: (d.aspectRatioSelect && d.aspectRatioSelect.value) || state.aspectRatio || '9:16',
      codeFont: (d.codeFontSelect && d.codeFontSelect.value) || state.codeFont || 'jetbrains',
      codeFontSize: isFinite(codeFontSizeVal) && codeFontSizeVal > 0 ? codeFontSizeVal : 12,
      introHookEnabled: d.introHookToggle
        ? Boolean(d.introHookToggle.checked)
        : (typeof state.introHookEnabled === 'boolean' ? state.introHookEnabled : true),
      bassPulse: Boolean(state.bassPulse),
      decoderMode: Boolean(state.decoderMode),
      cinemaHud: Boolean(state.cinemaHud),
      speed: d.speedRange ? String(d.speedRange.value) : '55',
      linePause: d.linePauseRange ? String(d.linePauseRange.value) : '280',
      tilt: d.tiltRange ? String(d.tiltRange.value) : '8',
      zoom: d.zoomRange ? String(d.zoomRange.value) : '100',
      blur: d.bgBlurRange ? String(d.bgBlurRange.value) : '2',
      cameraStyle: d.cameraStyleSelect ? d.cameraStyleSelect.value : 'cinematico',
      echo: d.echoToggle ? Boolean(d.echoToggle.checked) : true
    };
  }

  function applyProjectData(proj, toastMessage) {
    if (!proj || typeof proj !== 'object') return false;
    const d = getDom();
    const state = getState();

    if (state.isPlaying && typeof CLS.pausePlayback === 'function') {
      CLS.pausePlayback();
    }

    if (proj.title !== undefined && d.songTitleInput) d.songTitleInput.value = String(proj.title);
    if (proj.artist !== undefined && d.artistInput) d.artistInput.value = String(proj.artist);
    if (proj.filename !== undefined && d.filenameInput) d.filenameInput.value = String(proj.filename);

    if (proj.lang && d.langSelect) {
      if (!CLS.LANG_EXT || CLS.LANG_EXT[proj.lang]) {
        d.langSelect.value = proj.lang;
      }
    }

    if (proj.displayMode) {
      state.displayMode = proj.displayMode;
    }

    if (proj.rawLyrics !== undefined && d.rawLyricsInput) {
      d.rawLyricsInput.value = String(proj.rawLyrics);
    }

    if (Array.isArray(proj.syncedVerses)) {
      const cleanVerses = cloneVerses(proj.syncedVerses);
      state.syncedVerses = cleanVerses;
      state.rawSyncedVerses = cleanVerses.map((v) => ({ time: v.time, text: v.text }));
    }

    if (typeof proj.audioSyncOffsetSec === 'number' && isFinite(proj.audioSyncOffsetSec)) {
      const clamped = Math.max(-5, Math.min(5, Number(proj.audioSyncOffsetSec.toFixed(2)))) || 0;
      state.audioSyncOffsetSec = clamped;
      if (d.syncOffsetRange) d.syncOffsetRange.value = String(clamped);
      if (d.syncOffsetVal) {
        d.syncOffsetVal.textContent = (clamped >= 0 ? '+' : '') + clamped.toFixed(2) + 's';
      }
    }

    if (proj.songPace) {
      state.songPace = proj.songPace;
      if (d.songPaceSelect) d.songPaceSelect.value = proj.songPace;
    }
    if (proj.introPace) {
      state.introPace = proj.introPace;
      if (d.introPaceSelect) d.introPaceSelect.value = proj.introPace;
    }

    if (proj.code !== undefined && d.codeInput) {
      d.codeInput.value = String(proj.code);
    }

    if (proj.bg && d.bgSelect) {
      d.bgSelect.value = proj.bg;
    }
    if (proj.bgMotion && d.bgMotionSelect) {
      d.bgMotionSelect.value = proj.bgMotion;
    }
    if (proj.syntaxTheme && d.syntaxThemeSelect) {
      if (!CLS.SYNTAX_THEMES || CLS.SYNTAX_THEMES[proj.syntaxTheme]) {
        d.syntaxThemeSelect.value = proj.syntaxTheme;
      }
    }
    if (proj.accent && d.accentSelect) {
      if (!CLS.ACCENTS || CLS.ACCENTS[proj.accent]) {
        d.accentSelect.value = proj.accent;
      }
    }
    if (proj.cursor && d.cursorStyleSelect) {
      d.cursorStyleSelect.value = proj.cursor;
    }
    if (proj.particleStyle && d.particleStyleSelect) {
      d.particleStyleSelect.value = proj.particleStyle;
    }
    if (typeof proj.particles === 'boolean' && d.particlesToggle) {
      d.particlesToggle.checked = proj.particles;
    }
    if (typeof proj.audioReactive === 'boolean' && d.audioReactiveToggle) {
      d.audioReactiveToggle.checked = proj.audioReactive;
    }
    if (proj.watermark !== undefined && d.watermarkInput) {
      d.watermarkInput.value = String(proj.watermark);
    }
    if (proj.exportQuality && d.exportQualitySelect) {
      if (!CLS.EXPORT_QUALITIES || CLS.EXPORT_QUALITIES[proj.exportQuality]) {
        d.exportQualitySelect.value = proj.exportQuality;
      }
    }

    if (proj.aspectRatio) {
      state.aspectRatio = proj.aspectRatio;
      if (d.aspectRatioSelect) d.aspectRatioSelect.value = proj.aspectRatio;
    }
    if (proj.codeFont) {
      state.codeFont = proj.codeFont;
      if (d.codeFontSelect) d.codeFontSelect.value = proj.codeFont;
    }
    if (proj.codeFontSize !== undefined && isFinite(Number(proj.codeFontSize))) {
      const fontSize = Number(proj.codeFontSize);
      state.codeFontSize = fontSize;
      if (d.codeFontSizeRange) d.codeFontSizeRange.value = String(fontSize);
      if (d.codeFontSizeVal) d.codeFontSizeVal.textContent = fontSize + ' px';
    }
    if (typeof proj.introHookEnabled === 'boolean') {
      state.introHookEnabled = proj.introHookEnabled;
      if (d.introHookToggle) d.introHookToggle.checked = proj.introHookEnabled;
    }

    if (typeof proj.bassPulse === 'boolean') state.bassPulse = proj.bassPulse;
    if (typeof proj.decoderMode === 'boolean') state.decoderMode = proj.decoderMode;
    if (typeof proj.cinemaHud === 'boolean') state.cinemaHud = proj.cinemaHud;

    if (proj.speed !== undefined && d.speedRange) {
      d.speedRange.value = String(proj.speed);
      if (d.speedVal) d.speedVal.textContent = proj.speed + ' ms/letra';
    }
    if (proj.linePause !== undefined && d.linePauseRange) {
      d.linePauseRange.value = String(proj.linePause);
      if (d.linePauseVal) d.linePauseVal.textContent = proj.linePause + ' ms';
    }
    if (proj.tilt !== undefined && d.tiltRange) d.tiltRange.value = String(proj.tilt);
    if (proj.zoom !== undefined && d.zoomRange) d.zoomRange.value = String(proj.zoom);
    if (proj.blur !== undefined && d.bgBlurRange) d.bgBlurRange.value = String(proj.blur);
    if (proj.cameraStyle && d.cameraStyleSelect) d.cameraStyleSelect.value = proj.cameraStyle;
    if (typeof proj.echo === 'boolean' && d.echoToggle) d.echoToggle.checked = proj.echo;

    const nameInput = getEl('projectNameInput', 'projectNameInput');
    if (nameInput && proj.name) {
      nameInput.value = String(proj.name);
    }

    // Recompute lyric-to-line mapping if restored code matches generated lyrics code
    state.lineToLyricIdx = [];
    if (
      typeof CLS.convertLyricsToCodeDetailed === 'function' &&
      d.rawLyricsInput &&
      d.rawLyricsInput.value.trim() &&
      d.codeInput
    ) {
      const lang = (d.langSelect && d.langSelect.value) || 'python';
      const title = (d.songTitleInput && d.songTitleInput.value.trim()) || 'mi_cancion';
      const artist = (d.artistInput && d.artistInput.value.trim()) || '';
      const detailed = CLS.convertLyricsToCodeDetailed(d.rawLyricsInput.value, lang, title, artist);
      if (detailed && detailed.code === d.codeInput.value) {
        state.lineToLyricIdx = detailed.lineToLyricIdx;
      }
    }

    // Reset playback position cleanly before rendering
    state.currentLine = 0;
    state.currentChar = 0;
    state.typedChars = 0;
    state.isFinished = false;
    state.playbackElapsedSec = 0;
    state.lastAudioSyncedCharKey = '';

    if (typeof CLS.parseSource === 'function') CLS.parseSource();
    if (typeof CLS.setDisplayMode === 'function') {
      CLS.setDisplayMode(proj.displayMode || state.displayMode || 'frameless');
    }
    if (typeof CLS.applyBackground === 'function') {
      CLS.applyBackground(proj.bg || (d.bgSelect && d.bgSelect.value));
    }
    if (typeof CLS.applyLocalLoopMotion === 'function') {
      CLS.applyLocalLoopMotion();
    }
    if (typeof CLS.applyVisualSettings === 'function') {
      CLS.applyVisualSettings();
    }
    if (typeof CLS.updateToggleChips === 'function') {
      CLS.updateToggleChips();
    }
    if (typeof CLS.renderVerseSyncEditor === 'function') {
      CLS.renderVerseSyncEditor();
    }
    if (typeof CLS.computeCodeSchedule === 'function') {
      CLS.computeCodeSchedule();
    }
    if (typeof CLS.renderCodeFrame === 'function') {
      CLS.renderCodeFrame(true);
    }
    if (CLS.waveform && typeof CLS.waveform.draw === 'function') {
      CLS.waveform.draw();
    }
    if (typeof CLS.savePreferences === 'function') {
      CLS.savePreferences();
    }

    notify(toastMessage || ('📂 Proyecto "' + (proj.name || proj.title || 'Sin título') + '" cargado'));
    return true;
  }

  function saveCurrent(customName) {
    const items = list();
    const draft = captureSnapshot(customName);

    const existingIdx = items.findIndex(
      (p) =>
        (activeProjectId && p.id === activeProjectId && p.name.toLowerCase() === draft.name.toLowerCase()) ||
        p.name.toLowerCase() === draft.name.toLowerCase()
    );

    let saved;
    if (existingIdx >= 0) {
      draft.id = items[existingIdx].id;
      items.splice(existingIdx, 1);
      items.unshift(draft);
      saved = draft;
    } else {
      items.unshift(draft);
      saved = draft;
    }

    activeProjectId = saved.id;
    writeLibraryRaw(items);
    renderUI();
    notify('💾 Proyecto "' + saved.name + '" guardado');
    return saved;
  }

  function load(id) {
    const items = list();
    const found = items.find((p) => p.id === id);
    if (!found) {
      notify('Proyecto no encontrado');
      return false;
    }
    activeProjectId = found.id;
    const ok = applyProjectData(found, '📂 Proyecto "' + found.name + '" cargado');
    renderUI();
    return ok;
  }

  function duplicate(id) {
    const items = list();
    const found = items.find((p) => p.id === id);
    if (!found) return null;

    const copy = Object.assign({}, found, {
      id: generateProjectId(),
      name: (found.name || 'Proyecto') + ' (copia)',
      updatedAt: new Date().toISOString(),
      syncedVerses: cloneVerses(found.syncedVerses)
    });

    items.unshift(copy);
    writeLibraryRaw(items);
    renderUI();
    notify('📋 Proyecto duplicado: "' + copy.name + '"');
    return copy;
  }

  function remove(id) {
    const items = list();
    const next = items.filter((p) => p.id !== id);
    if (next.length === items.length) return false;

    if (activeProjectId === id) {
      activeProjectId = null;
    }
    writeLibraryRaw(next);
    renderUI();
    notify('🗑️ Proyecto eliminado');
    return true;
  }

  // --- JSON & SUBTITLE IMPORT / EXPORT ---

  function exportJson() {
    const snapshot = captureSnapshot();
    const payload = Object.assign({ schemaVersion: 1, app: 'Code Lyrics Studio' }, snapshot);
    const slug = safeSlug(snapshot.name || snapshot.title || 'proyecto');
    const filename = slug + '_project.json';
    const jsonText = JSON.stringify(payload, null, 2);
    triggerTextDownload(jsonText, filename, 'application/json;charset=utf-8');
    notify('📦 Proyecto exportado: ' + filename);
    return payload;
  }

  async function importJsonFile(file, saveToLibrary) {
    if (!file) return null;
    try {
      const text = await readFileAsText(file);
      const raw = JSON.parse(text);
      const proj = (raw && raw.project && typeof raw.project === 'object') ? raw.project : raw;
      if (!proj || typeof proj !== 'object') {
        throw new Error('JSON inválido');
      }

      const fallbackName = (file && file.name)
        ? String(file.name).replace(/\.json$/i, '').replace(/_project$/i, '')
        : 'Proyecto importado';
      const normalized = Object.assign({}, proj, {
        id: generateProjectId(),
        name: String(proj.name || proj.title || fallbackName).trim() || 'Proyecto importado',
        updatedAt: new Date().toISOString(),
        syncedVerses: cloneVerses(proj.syncedVerses)
      });

      const shouldSave = saveToLibrary !== false;
      if (shouldSave) {
        const items = list();
        items.unshift(normalized);
        activeProjectId = normalized.id;
        writeLibraryRaw(items);
      }

      applyProjectData(normalized, '📂 Proyecto JSON "' + normalized.name + '" importado');
      renderUI();
      return normalized;
    } catch (err) {
      notify('Error al importar JSON: archivo inválido o corrupto');
      return null;
    }
  }

  async function importLrcFile(file) {
    if (!file) return [];
    const d = getDom();
    const state = getState();

    try {
      const text = await readFileAsText(file);
      const parsed = typeof CLS.parseLrcLyrics === 'function' ? CLS.parseLrcLyrics(text) : [];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        notify('No se encontraron versos con tiempo [mm:ss.xx] en el archivo .lrc');
        return [];
      }

      state.rawSyncedVerses = parsed.map((v) => ({ time: v.time, text: v.text }));
      state.syncedVerses = parsed.map((v) => ({ time: v.time, text: v.text }));
      state.audioTimelineEnabled = true;

      if (d.syncAudioTimelineToggle) {
        d.syncAudioTimelineToggle.checked = true;
      }
      if (d.rawLyricsInput) {
        d.rawLyricsInput.value = parsed.map((v) => v.text).join('\n');
      }

      if (typeof CLS.syncVersesBackToCodeAndSchedule === 'function') {
        CLS.syncVersesBackToCodeAndSchedule(true);
      } else if (typeof CLS.runLyricsConversion === 'function') {
        CLS.runLyricsConversion((d.langSelect && d.langSelect.value) || 'python', true);
      } else {
        if (typeof CLS.parseSource === 'function') CLS.parseSource();
        if (typeof CLS.computeCodeSchedule === 'function') CLS.computeCodeSchedule();
      }

      if (typeof CLS.renderVerseSyncEditor === 'function') {
        CLS.renderVerseSyncEditor();
      }
      if (CLS.waveform && typeof CLS.waveform.draw === 'function') {
        CLS.waveform.draw();
      }

      notify('📄 LRC importado: ' + parsed.length + ' versos sincronizados');
      return parsed;
    } catch (err) {
      notify('Error al leer el archivo .lrc');
      return [];
    }
  }

  function getEffectiveVersesForExport() {
    const d = getDom();
    const state = getState();
    const offset = Number(state.audioSyncOffsetSec) || 0;
    let source = cloneVerses(state.syncedVerses);

    if (source.length === 0 && d.rawLyricsInput && d.rawLyricsInput.value.trim()) {
      if (typeof CLS.buildEvenTimelineFromRawText === 'function') {
        const range = typeof CLS.getEffectiveAudioRange === 'function'
          ? CLS.getEffectiveAudioRange()
          : { startSec: state.audioStartSec || 0, spanSec: 28 };
        source = CLS.buildEvenTimelineFromRawText(d.rawLyricsInput.value, range.spanSec, range.startSec);
      }
    }

    return source.map((v) => ({
      time: Math.max(0, Number((v.time + offset).toFixed(3))),
      text: v.text
    }));
  }

  function exportLrc() {
    const d = getDom();
    const verses = getEffectiveVersesForExport();
    if (verses.length === 0) {
      notify('No hay versos sincronizados para exportar a .lrc');
      return '';
    }

    const title = (d.songTitleInput && d.songTitleInput.value.trim()) || '';
    const artist = (d.artistInput && d.artistInput.value.trim()) || '';
    const lrcText = buildLrcText(verses, {
      title: title,
      artist: artist,
      by: 'Code Lyrics Studio'
    });

    const slug = safeSlug(title || 'letra_sincronizada');
    const filename = slug + '.lrc';
    triggerTextDownload(lrcText, filename, 'text/plain;charset=utf-8');
    notify('🎵 Subtítulos .lrc descargados: ' + filename);
    return lrcText;
  }

  function exportSrt() {
    const d = getDom();
    const state = getState();
    const verses = getEffectiveVersesForExport();
    if (verses.length === 0) {
      notify('No hay versos sincronizados para exportar a .srt');
      return '';
    }

    const range = typeof CLS.getEffectiveAudioRange === 'function'
      ? CLS.getEffectiveAudioRange()
      : null;
    const endSec = (range && range.endSec > 0)
      ? range.endSec
      : (state.audioEndSec > 0 ? state.audioEndSec : (state.audioDurationSec || undefined));

    const srtText = buildSrtText(verses, endSec);
    const title = (d.songTitleInput && d.songTitleInput.value.trim()) || '';
    const slug = safeSlug(title || 'subtitulos');
    const filename = slug + '.srt';
    triggerTextDownload(srtText, filename, 'application/x-subrip;charset=utf-8');
    notify('🎬 Subtítulos .srt descargados: ' + filename);
    return srtText;
  }

  // --- UI RENDERER & BINDINGS ---

  function formatShortDate(isoOrMs) {
    if (!isoOrMs) return '';
    try {
      const dt = new Date(isoOrMs);
      if (isNaN(dt.getTime())) return '';
      return dt.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  function renderUI() {
    const container = getEl('projectsList', 'projectsList');
    if (!container) return;

    const items = list();
    container.innerHTML = '';

    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'text-[11px] text-zinc-400 py-2.5 px-3 rounded-xl bg-[#0a0b10]/70 border border-white/5 text-center';
      empty.textContent = 'Aún no hay proyectos guardados. Pon un nombre y pulsa Guardar para crear tu biblioteca.';
      container.appendChild(empty);
      return;
    }

    items.forEach((proj) => {
      const isActive = activeProjectId && proj.id === activeProjectId;
      const card = document.createElement('div');
      card.setAttribute('data-project-id', String(proj.id));
      card.className =
        'flex items-center justify-between gap-2 p-2 rounded-xl border transition ' +
        (isActive
          ? 'bg-rose-500/12 border-rose-500/45'
          : 'bg-[#0a0b10] border-white/10 hover:border-white/20');

      const info = document.createElement('div');
      info.className = 'min-w-0 flex-1';

      const titleRow = document.createElement('div');
      titleRow.className = 'text-xs font-semibold text-zinc-100 truncate';
      titleRow.textContent = proj.name || proj.title || 'Proyecto sin título';

      const metaParts = [];
      if (proj.artist) metaParts.push(proj.artist);
      if (proj.lang) metaParts.push(String(proj.lang).toUpperCase());
      if (proj.aspectRatio) metaParts.push(proj.aspectRatio);
      const verseCount = Array.isArray(proj.syncedVerses) ? proj.syncedVerses.length : 0;
      if (verseCount > 0) metaParts.push(verseCount + ' versos');
      const dateLabel = formatShortDate(proj.updatedAt);
      if (dateLabel) metaParts.push(dateLabel);

      const metaRow = document.createElement('div');
      metaRow.className = 'text-[10px] text-zinc-400 truncate';
      metaRow.textContent = metaParts.join(' • ');

      info.appendChild(titleRow);
      info.appendChild(metaRow);

      const actions = document.createElement('div');
      actions.className = 'flex items-center gap-1 shrink-0';

      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.setAttribute('data-project-action', 'load');
      loadBtn.title = 'Cargar este proyecto';
      loadBtn.className = 'px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-emerald-200 text-[10.5px] font-semibold transition';
      loadBtn.textContent = 'Cargar';
      loadBtn.addEventListener('click', () => load(proj.id));

      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.setAttribute('data-project-action', 'duplicate');
      dupBtn.title = 'Duplicar proyecto';
      dupBtn.className = 'px-2 py-1 rounded-lg bg-white/5 hover:bg-indigo-500/25 border border-white/10 text-zinc-300 hover:text-indigo-200 text-[10.5px] font-medium transition';
      dupBtn.textContent = 'Duplicar';
      dupBtn.addEventListener('click', () => duplicate(proj.id));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.setAttribute('data-project-action', 'delete');
      delBtn.title = 'Eliminar proyecto';
      delBtn.className = 'px-2 py-1 rounded-lg bg-white/5 hover:bg-rose-600/30 border border-white/10 text-zinc-400 hover:text-rose-200 text-[10.5px] font-medium transition';
      delBtn.textContent = 'Eliminar';
      delBtn.addEventListener('click', () => remove(proj.id));

      actions.appendChild(loadBtn);
      actions.appendChild(dupBtn);
      actions.appendChild(delBtn);

      card.appendChild(info);
      card.appendChild(actions);
      container.appendChild(card);
    });
  }

  function init() {
    if (initialized) {
      renderUI();
      return;
    }
    initialized = true;

    const saveBtn = getEl('saveProjectBtn', 'saveProjectBtn');
    const nameInput = getEl('projectNameInput', 'projectNameInput');
    const exportJsonBtn = getEl('exportProjectJsonBtn', 'exportProjectJsonBtn');
    const importJsonInput = getEl('importProjectJsonInput', 'importProjectJsonInput');
    const importLrcInput = getEl('importLrcInput', 'importLrcInput');
    const exportLrcBtn = getEl('exportLrcBtn', 'exportLrcBtn');
    const exportSrtBtn = getEl('exportSrtBtn', 'exportSrtBtn');

    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        saveCurrent(nameInput ? nameInput.value : undefined);
      });
    }

    if (nameInput) {
      nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          saveCurrent(nameInput.value);
        }
      });
    }

    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', () => {
        exportJson();
      });
    }

    if (importJsonInput) {
      importJsonInput.addEventListener('change', (e) => {
        const file = e.target && e.target.files && e.target.files[0];
        if (file) {
          importJsonFile(file);
        }
        if (e.target) e.target.value = '';
      });
    }

    if (importLrcInput) {
      importLrcInput.addEventListener('change', (e) => {
        const file = e.target && e.target.files && e.target.files[0];
        if (file) {
          importLrcFile(file);
        }
        if (e.target) e.target.value = '';
      });
    }

    if (exportLrcBtn) {
      exportLrcBtn.addEventListener('click', () => {
        exportLrc();
      });
    }

    if (exportSrtBtn) {
      exportSrtBtn.addEventListener('click', () => {
        exportSrt();
      });
    }

    renderUI();
  }

  CLS.projects = {
    STORAGE_KEY: PROJECTS_STORAGE_KEY,
    list: list,
    saveCurrent: saveCurrent,
    load: load,
    duplicate: duplicate,
    remove: remove,
    renderUI: renderUI,
    init: init,
    exportJson: exportJson,
    importJsonFile: importJsonFile,
    importLrcFile: importLrcFile,
    exportLrc: exportLrc,
    exportSrt: exportSrt,
    buildLrcText: buildLrcText,
    buildSrtText: buildSrtText
  };
})();
