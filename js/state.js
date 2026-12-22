(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  // DOM References Registry
  CLS.dom = {
    exportCanvas: document.getElementById('exportCanvas'),
    exportCtx: document.getElementById('exportCanvas').getContext('2d'),
    autoExportBtn: document.getElementById('autoExportBtn'),
    autoExportSecondaryBtn: document.getElementById('autoExportSecondaryBtn'),
    autoExportIcon: document.getElementById('autoExportIcon'),
    autoExportLabel: document.getElementById('autoExportLabel'),
    exportBadge: document.getElementById('exportBadge'),
    exportBadgeText: document.getElementById('exportBadgeText'),

    // Step 1 Unified Smart Song Search + Sync Editor
    smartSongSearchInput: document.getElementById('smartSongSearchInput'),
    smartSongSearchBtn: document.getElementById('smartSongSearchBtn'),
    smartSongResultsList: document.getElementById('smartSongResultsList'),
    quickAudioBadge: document.getElementById('quickAudioBadge'),

    tabSyncEditorBtn: document.getElementById('tabSyncEditorBtn'),
    syncEditorPanel: document.getElementById('syncEditorPanel'),
    syncVersesList: document.getElementById('syncVersesList'),
    addSyncVerseBtn: document.getElementById('addSyncVerseBtn'),
    autoDistributeTimesBtn: document.getElementById('autoDistributeTimesBtn'),
    tapCurrentVerseBtn: document.getElementById('tapCurrentVerseBtn'),
    syncAudioTimelineToggle: document.getElementById('syncAudioTimelineToggle'),
    audioClockLabel: document.getElementById('audioClockLabel'),
    syncOffsetMinusBigBtn: document.getElementById('syncOffsetMinusBigBtn'),
    syncOffsetMinusBtn: document.getElementById('syncOffsetMinusBtn'),
    syncOffsetResetBtn: document.getElementById('syncOffsetResetBtn'),
    syncOffsetPlusBtn: document.getElementById('syncOffsetPlusBtn'),
    syncOffsetPlusBigBtn: document.getElementById('syncOffsetPlusBigBtn'),
    syncOffsetRange: document.getElementById('syncOffsetRange'),
    syncOffsetVal: document.getElementById('syncOffsetVal'),
    songPaceSelect: document.getElementById('songPaceSelect'),
    introPaceSelect: document.getElementById('introPaceSelect'),
    songPaceBadge: document.getElementById('songPaceBadge'),
    musicDetectBadge: document.getElementById('musicDetectBadge'),
    lyricStartMinInput: document.getElementById('lyricStartMinInput'),
    lyricEndMinInput: document.getElementById('lyricEndMinInput'),
    rangeSummaryBadge: document.getElementById('rangeSummaryBadge'),
    applyMinuteRangeBtn: document.getElementById('applyMinuteRangeBtn'),
    setStartNowBtn: document.getElementById('setStartNowBtn'),
    jumpToChorusBtn: document.getElementById('jumpToChorusBtn'),
    dur30Btn: document.getElementById('dur30Btn'),
    dur45Btn: document.getElementById('dur45Btn'),
    dur60Btn: document.getElementById('dur60Btn'),
    durFullBtn: document.getElementById('durFullBtn'),

    musicSearchInput: document.getElementById('musicSearchInput'),
    musicSearchBtn: document.getElementById('musicSearchBtn'),
    musicResultsList: document.getElementById('musicResultsList'),
    audioSyncBox: document.getElementById('audioSyncBox'),
    audioStartRange: document.getElementById('audioStartRange'),
    audioStartVal: document.getElementById('audioStartVal'),
    audioEndRange: document.getElementById('audioEndRange'),
    audioEndVal: document.getElementById('audioEndVal'),
    rangePresetFullBtn: document.getElementById('rangePresetFullBtn'),
    rangePreset30Btn: document.getElementById('rangePreset30Btn'),
    rangePreset60Btn: document.getElementById('rangePreset60Btn'),
    autoSyncSpeedBtn: document.getElementById('autoSyncSpeedBtn'),

    ytUrlInput: document.getElementById('ytUrlInput'),
    loadYtBtn: document.getElementById('loadYtBtn'),
    ytStatusBadge: document.getElementById('ytStatusBadge'),
    ytDurationBadge: document.getElementById('ytDurationBadge'),
    ytLoadProgressWrap: document.getElementById('ytLoadProgressWrap'),
    ytLoadProgressBar: document.getElementById('ytLoadProgressBar'),
    ytLoadProgressText: document.getElementById('ytLoadProgressText'),
    ytLoadProgressPct: document.getElementById('ytLoadProgressPct'),
    audioLoadMeta: document.getElementById('audioLoadMeta'),
    lyricsSourceBadge: document.getElementById('lyricsSourceBadge'),
    ytPlayerWrap: document.getElementById('ytPlayerWrap'),
    ytIframe: document.getElementById('ytIframe'),
    clearYtBtn: document.getElementById('clearYtBtn'),
    fetchLyricsApiBtn: document.getElementById('fetchLyricsApiBtn'),

    stepTabLyrics: document.getElementById('stepTabLyrics'),
    stepTabStyle: document.getElementById('stepTabStyle'),
    stepTabCamera: document.getElementById('stepTabCamera'),
    stepTabFestive: document.getElementById('stepTabFestive'),
    stepTabViral: document.getElementById('stepTabViral'),
    panelStepLyrics: document.getElementById('panelStepLyrics'),
    panelStepStyle: document.getElementById('panelStepStyle'),
    panelStepCamera: document.getElementById('panelStepCamera'),
    panelStepFestive: document.getElementById('panelStepFestive'),
    panelStepViral: document.getElementById('panelStepViral'),
    viralRetentionBar: document.getElementById('viralRetentionBar'),
    viralRetentionFill: document.getElementById('viralRetentionFill'),
    viralHookOverlay: document.getElementById('viralHookOverlay'),
    viralHookOverlayText: document.getElementById('viralHookOverlayText'),
    viralCtaOverlay: document.getElementById('viralCtaOverlay'),
    viralCtaOverlayText: document.getElementById('viralCtaOverlayText'),
    safeZoneOverlay: document.getElementById('safeZoneOverlay'),
    viralScoreVal: document.getElementById('viralScoreVal'),
    viralScoreLabel: document.getElementById('viralScoreLabel'),
    viralScoreBar: document.getElementById('viralScoreBar'),
    viralChecklist: document.getElementById('viralChecklist'),
    viralClip15Btn: document.getElementById('viralClip15Btn'),
    viralClip22Btn: document.getElementById('viralClip22Btn'),
    safeZoneToggle: document.getElementById('safeZoneToggle'),
    viralRetentionBarToggle: document.getElementById('viralRetentionBarToggle'),
    viralHookToggle: document.getElementById('viralHookToggle'),
    viralHookTextInput: document.getElementById('viralHookTextInput'),
    viralHookDurationSelect: document.getElementById('viralHookDurationSelect'),
    viralCtaToggle: document.getElementById('viralCtaToggle'),
    viralCtaTextInput: document.getElementById('viralCtaTextInput'),
    viralVibeSelect: document.getElementById('viralVibeSelect'),
    viralRegenCopyBtn: document.getElementById('viralRegenCopyBtn'),
    viralCaptionOutput: document.getElementById('viralCaptionOutput'),
    viralCopyCaptionBtn: document.getElementById('viralCopyCaptionBtn'),
    viralPinnedCommentOutput: document.getElementById('viralPinnedCommentOutput'),
    viralCopyCommentBtn: document.getElementById('viralCopyCommentBtn'),
    festiveStageTop: document.getElementById('festiveStageTop'),
    festiveCanvas: document.getElementById('festiveCanvas'),
    festiveSceneSelect: document.getElementById('festiveSceneSelect'),
    festiveHeaderInput: document.getElementById('festiveHeaderInput'),
    festiveGreetingInput: document.getElementById('festiveGreetingInput'),
    festiveSplitRange: document.getElementById('festiveSplitRange'),
    festiveSplitVal: document.getElementById('festiveSplitVal'),
    festiveBuildSecRange: document.getElementById('festiveBuildSecRange'),
    festiveBuildSecVal: document.getElementById('festiveBuildSecVal'),
    festiveSnowRange: document.getElementById('festiveSnowRange'),
    festiveSnowVal: document.getElementById('festiveSnowVal'),
    festiveCompactFooterToggle: document.getElementById('festiveCompactFooterToggle'),
    festiveReplayAnimBtn: document.getElementById('festiveReplayAnimBtn'),
    goRecQuickBtn: document.getElementById('goRecQuickBtn'),

    modeWindowBtn: document.getElementById('modeWindowBtn'),
    modeFramelessBtn: document.getElementById('modeFramelessBtn'),
    echoToggle: document.getElementById('echoToggle'),

    codeBody: document.getElementById('codeBody'),
    codeTrack: document.getElementById('codeTrack'),
    stickyScopeBar: document.getElementById('stickyScopeBar'),
    codeInput: document.getElementById('codeInput'),
    rawLyricsInput: document.getElementById('rawLyricsInput'),
    clearLyricsBtn: document.getElementById('clearLyricsBtn'),
    copyCodeBtn: document.getElementById('copyCodeBtn'),
    songTitleInput: document.getElementById('songTitleInput'),
    artistInput: document.getElementById('artistInput'),
    tabLyricsBtn: document.getElementById('tabLyricsBtn'),
    tabCodeBtn: document.getElementById('tabCodeBtn'),
    lyricsConverterPanel: document.getElementById('lyricsConverterPanel'),
    directCodePanel: document.getElementById('directCodePanel'),
    convertLyricsBtn: document.getElementById('convertLyricsBtn'),
    quickLangBtns: document.querySelectorAll('.quick-lang-btn'),
    bgThumbBtns: document.querySelectorAll('.bg-thumb-btn'),
    themePackBtns: document.querySelectorAll('.theme-pack-btn'),
    speedPresetBtns: document.querySelectorAll('.speed-preset-btn'),

    filenameInput: document.getElementById('filenameInput'),
    tabFilename: document.getElementById('tabFilename'),
    titlebarLang: document.getElementById('titlebarLang'),
    langSelect: document.getElementById('langSelect'),
    speedRange: document.getElementById('speedRange'),
    speedVal: document.getElementById('speedVal'),
    linePauseRange: document.getElementById('linePauseRange'),
    linePauseVal: document.getElementById('linePauseVal'),
    manualBeatToggle: document.getElementById('manualBeatToggle'),
    nextLineBtn: document.getElementById('nextLineBtn'),
    tiltRange: document.getElementById('tiltRange'),
    tiltVal: document.getElementById('tiltVal'),
    zoomRange: document.getElementById('zoomRange'),
    zoomVal: document.getElementById('zoomVal'),
    driftToggle: document.getElementById('driftToggle'),
    cameraStyleSelect: document.getElementById('cameraStyleSelect'),
    centerLockBtn: document.getElementById('centerLockBtn'),
    followCursorBtn: document.getElementById('followCursorBtn'),
    focusModeBtn: document.getElementById('focusModeBtn'),
    bassPulseBtn: document.getElementById('bassPulseBtn'),
    decoderModeBtn: document.getElementById('decoderModeBtn'),
    cinemaHudBtn: document.getElementById('cinemaHudBtn'),
    cinemaOverlay: document.getElementById('cinemaOverlay'),
    cinemaTimecode: document.getElementById('cinemaTimecode'),
    karaokeRest: document.getElementById('karaokeRest'),
    countdownToggle: document.getElementById('countdownToggle'),
    countdownOverlay: document.getElementById('countdownOverlay'),
    countdownNum: document.getElementById('countdownNum'),

    windowFooter: document.getElementById('windowFooter'),
    footerToggle: document.getElementById('footerToggle'),
    vinylIcon: document.getElementById('vinylIcon'),
    footerTrackTitle: document.getElementById('footerTrackTitle'),
    footerTrackArtist: document.getElementById('footerTrackArtist'),
    footerProgressFill: document.getElementById('footerProgressFill'),
    liveStatusText: document.getElementById('liveStatusText'),
    footerCoords: document.getElementById('footerCoords'),
    footerLangLabel: document.getElementById('footerLangLabel'),
    eqBars: document.querySelectorAll('#eqBars .eq-bar'),

    cursorStyleSelect: document.getElementById('cursorStyleSelect'),
    accentSelect: document.getElementById('accentSelect'),
    bgSelect: document.getElementById('bgSelect'),
    bgLayer: document.getElementById('bgLayer'),
    bgBlurRange: document.getElementById('bgBlurRange'),
    bgBlurVal: document.getElementById('bgBlurVal'),
    bgUpload: document.getElementById('bgUpload'),
    bgImage: document.getElementById('bgImage'),
    bgVideo: document.getElementById('bgVideo'),
    fxCanvas: document.getElementById('fxCanvas'),
    stageWatermark: document.getElementById('stageWatermark'),
    clearBgBtn: document.getElementById('clearBgBtn'),
    bgMotionSelect: document.getElementById('bgMotionSelect'),
    syntaxThemeSelect: document.getElementById('syntaxThemeSelect'),
    particlesToggle: document.getElementById('particlesToggle'),
    particleStyleSelect: document.getElementById('particleStyleSelect'),
    audioReactiveToggle: document.getElementById('audioReactiveToggle'),
    watermarkInput: document.getElementById('watermarkInput'),
    exportQualitySelect: document.getElementById('exportQualitySelect'),
    geminiApiKeyInput: document.getElementById('geminiApiKeyInput'),
    toggleGeminiKeyBtn: document.getElementById('toggleGeminiKeyBtn'),
    aiVeoModelSelect: document.getElementById('aiVeoModelSelect'),
    aiBgPromptInput: document.getElementById('aiBgPromptInput'),
    aiAnimatePhotoBtn: document.getElementById('aiAnimatePhotoBtn'),
    aiGenerateLoopBtn: document.getElementById('aiGenerateLoopBtn'),
    aiCancelGenBtn: document.getElementById('aiCancelGenBtn'),
    aiDownloadBgBtn: document.getElementById('aiDownloadBgBtn'),
    aiBgStatusText: document.getElementById('aiBgStatusText'),
    aiPromptChips: document.querySelectorAll('.ai-prompt-chip'),
    editorWindow: document.getElementById('editorWindow'),
    stageWrapper: document.getElementById('stageWrapper'),
    aspectRatioSelect: document.getElementById('aspectRatioSelect'),
    codeFontSelect: document.getElementById('codeFontSelect'),
    codeFontSizeRange: document.getElementById('codeFontSizeRange'),
    codeFontSizeVal: document.getElementById('codeFontSizeVal'),
    introHookToggle: document.getElementById('introHookToggle'),
    introHookOverlay: document.getElementById('introHookOverlay'),
    introHookTitle: document.getElementById('introHookTitle'),
    introHookArtist: document.getElementById('introHookArtist'),
    introHookLang: document.getElementById('introHookLang'),
    introHookArt: document.getElementById('introHookArt'),
    capturePngBtn: document.getElementById('capturePngBtn'),
    waveformWrap: document.getElementById('waveformWrap'),
    audioWaveformCanvas: document.getElementById('audioWaveformCanvas'),
    projectNameInput: document.getElementById('projectNameInput'),
    saveProjectBtn: document.getElementById('saveProjectBtn'),
    projectsList: document.getElementById('projectsList'),
    exportProjectJsonBtn: document.getElementById('exportProjectJsonBtn'),
    importProjectJsonInput: document.getElementById('importProjectJsonInput'),
    importLrcInput: document.getElementById('importLrcInput'),
    exportLrcBtn: document.getElementById('exportLrcBtn'),
    exportSrtBtn: document.getElementById('exportSrtBtn'),
    playPauseBtn: document.getElementById('playPauseBtn'),
    playPauseLabel: document.getElementById('playPauseLabel'),
    restartBtn: document.getElementById('restartBtn'),
    showAllBtn: document.getElementById('showAllBtn'),
    progressText: document.getElementById('progressText'),
    progressBar: document.getElementById('progressBar'),
    lineCounter: document.getElementById('lineCounter'),
    presetPrimeraBtn: document.getElementById('presetPrimeraBtn'),
    presetBillieBtn: document.getElementById('presetBillieBtn'),
    recModeBtn: document.getElementById('recModeBtn'),
    exitRecBtn: document.getElementById('exitRecBtn'),
    keySoundToggle: document.getElementById('keySoundToggle'),
    audioUpload: document.getElementById('audioUpload'),
    quickAudioUpload: document.getElementById('quickAudioUpload'),
    audioName: document.getElementById('audioName'),
    clearAudioBtn: document.getElementById('clearAudioBtn'),
    songAudio: document.getElementById('songAudio'),
    toastEl: document.getElementById('toast')
  };

  // Central App State
  CLS.state = {
    displayMode: 'frameless',
    lines: [],
    tokenizedLines: [],
    lineToLyricIdx: [],
    syncedVerses: [],         // Array<{ time: number, text: string }>
    rawSyncedVerses: [],      // Unadapted LRC verses for re-adapting on range changes
    codeSchedule: [],         // Array<{ startSec, endSec, msPerChar, verseIdx }>
    audioTimelineEnabled: true,
    tapCursorIdx: 0,
    lastAudioSyncedCharKey: '',
    currentLine: 0,
    currentChar: 0,
    isPlaying: false,
    isFinished: false,
    waitingForBeat: false,
    activeLineIsComment: false,
    timerId: null,
    countdownTimerId: null,
    exportFinishTimer: null,
    totalChars: 0,
    typedChars: 0,
    audioUrl: null,
    audioBlobOwned: false,
    audioCanMixInExport: false,
    isFullLocalTrack: false,
    audioStartSec: 0,
    audioEndSec: 0,
    audioDurationSec: 0,
    audioSyncOffsetSec: 0,
    ytSyncActive: false,
    ytCurrentTimeSec: 0,
    coverArtUrl: null,
    coverArtImg: null,
    customBgUrl: null,
    aiGeneratedVideoUrl: null,
    audioCtx: null,
    audioAnalyser: null,
    audioSourceNode: null,
    audioDestNode: null,
    liveAudioBass: 0,
    liveEqBars: new Array(12).fill(0.2),
    mediaRecorder: null,
    recordedChunks: [],
    isExportingVideo: false,
    centerLock: true,
    followCursor: true,
    focusMode: true,
    bassPulse: false,
    decoderMode: false,
    cinemaHud: false,
    songPace: 'auto',
    introPace: 'suave',
    audioAnalysis: null,
    detectedGenreHint: '',
    aspectRatio: '9:16',
    codeFont: 'jetbrains',
    codeFontSize: 12,
    introHookEnabled: true,
    playbackElapsedSec: 0,
    festiveScene: 'off',
    festiveHeaderText: 'Feliz Navidad ✨',
    festiveGreetingText: '2027',
    festiveSplitPct: 58,
    festiveBuildSec: 7,
    festiveSnowIntensity: 70,
    festiveCompactFooter: true,
    festiveAnimStartSec: 0,
    viralHookEnabled: false,
    viralHookText: '',
    viralHookDuration: 3.5,
    viralCtaEnabled: false,
    viralCtaText: '',
    viralRetentionBar: false,
    safeZoneVisible: false,
    viralVibe: 'dedicatoria',
    cursorNormX: 0,
    cursorNormY: 0,
    targetScrollTop: 0,
    currentScrollTop: 0,
    cam: {
      tx: 0,
      ty: 0,
      scale: 1,
      rotX: 0,
      rotY: 0,
      rotZ: 0
    },
    rafId: null
  };

  CLS.showToast = function showToast(msg) {
    const toastEl = CLS.dom.toastEl;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove('show'), 3000);
  };

  CLS.savePreferences = function savePreferences() {
    const d = CLS.dom;
    try {
      const payload = {
        displayMode: CLS.state.displayMode,
        title: d.songTitleInput.value,
        artist: d.artistInput.value,
        rawLyrics: d.rawLyricsInput.value,
        syncedVerses: CLS.state.syncedVerses,
        audioSyncOffsetSec: CLS.state.audioSyncOffsetSec || 0,
        songPace: CLS.state.songPace || 'auto',
        introPace: CLS.state.introPace || 'suave',
        code: d.codeInput.value,
        filename: d.filenameInput.value,
        lang: d.langSelect.value,
        bg: d.bgSelect.value,
        bgMotion: d.bgMotionSelect ? d.bgMotionSelect.value : 'breathe',
        syntaxTheme: d.syntaxThemeSelect ? d.syntaxThemeSelect.value : 'vscode',
        particles: d.particlesToggle ? d.particlesToggle.checked : true,
        particleStyle: d.particleStyleSelect ? d.particleStyleSelect.value : 'bokeh',
        audioReactive: d.audioReactiveToggle ? d.audioReactiveToggle.checked : true,
        watermark: d.watermarkInput ? d.watermarkInput.value : '',
        exportQuality: d.exportQualitySelect ? d.exportQualitySelect.value : 'fhd60',
        aspectRatio: CLS.state.aspectRatio || (d.aspectRatioSelect ? d.aspectRatioSelect.value : '9:16'),
        codeFont: CLS.state.codeFont || (d.codeFontSelect ? d.codeFontSelect.value : 'jetbrains'),
        codeFontSize: Number(CLS.state.codeFontSize) || (d.codeFontSizeRange ? Number(d.codeFontSizeRange.value) : 12),
        introHookEnabled: typeof CLS.state.introHookEnabled === 'boolean'
          ? CLS.state.introHookEnabled
          : (d.introHookToggle ? d.introHookToggle.checked : true),
        accent: d.accentSelect.value,
        cursor: d.cursorStyleSelect.value,
        speed: d.speedRange.value,
        linePause: d.linePauseRange.value,
        tilt: d.tiltRange.value,
        zoom: d.zoomRange.value,
        blur: d.bgBlurRange.value,
        cameraStyle: d.cameraStyleSelect.value,
        echo: d.echoToggle.checked,
        bassPulse: Boolean(CLS.state.bassPulse),
        decoderMode: Boolean(CLS.state.decoderMode),
        cinemaHud: Boolean(CLS.state.cinemaHud),
        festiveScene: CLS.state.festiveScene || 'off',
        festiveHeaderText: CLS.state.festiveHeaderText !== undefined ? CLS.state.festiveHeaderText : 'Feliz Navidad ✨',
        festiveGreetingText: CLS.state.festiveGreetingText || '2027',
        festiveSplitPct: Number(CLS.state.festiveSplitPct) || 58,
        festiveBuildSec: Number(CLS.state.festiveBuildSec) || 7,
        festiveSnowIntensity: CLS.state.festiveSnowIntensity !== undefined ? Number(CLS.state.festiveSnowIntensity) : 70,
        festiveCompactFooter: typeof CLS.state.festiveCompactFooter === 'boolean' ? CLS.state.festiveCompactFooter : true,
        viralHookEnabled: Boolean(CLS.state.viralHookEnabled),
        viralHookText: CLS.state.viralHookText || '',
        viralHookDuration: CLS.state.viralHookDuration !== undefined ? Number(CLS.state.viralHookDuration) : 3.5,
        viralCtaEnabled: Boolean(CLS.state.viralCtaEnabled),
        viralCtaText: CLS.state.viralCtaText || '',
        viralRetentionBar: Boolean(CLS.state.viralRetentionBar),
        viralVibe: CLS.state.viralVibe || 'dedicatoria'
      };
      localStorage.setItem(CLS.STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      // Ignore storage errors
    }
  };

  CLS.restorePreferences = function restorePreferences() {
    const d = CLS.dom;
    try {
      const raw = localStorage.getItem(CLS.STORAGE_KEY);
      if (!raw) return false;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return false;

      if (p.title !== undefined) d.songTitleInput.value = p.title;
      if (p.artist !== undefined) d.artistInput.value = p.artist;
      if (p.rawLyrics !== undefined) d.rawLyricsInput.value = p.rawLyrics;
      if (Array.isArray(p.syncedVerses)) CLS.state.syncedVerses = p.syncedVerses;
      if (typeof p.audioSyncOffsetSec === 'number' && isFinite(p.audioSyncOffsetSec)) {
        CLS.state.audioSyncOffsetSec = Math.max(-5, Math.min(5, Number(p.audioSyncOffsetSec.toFixed(2)))) || 0;
      }
      if (p.songPace) {
        CLS.state.songPace = p.songPace;
        if (d.songPaceSelect) d.songPaceSelect.value = p.songPace;
      }
      if (p.introPace) {
        CLS.state.introPace = p.introPace;
        if (d.introPaceSelect) d.introPaceSelect.value = p.introPace;
      }
      if (typeof p.bassPulse === 'boolean') CLS.state.bassPulse = p.bassPulse;
      if (typeof p.decoderMode === 'boolean') CLS.state.decoderMode = p.decoderMode;
      if (typeof p.cinemaHud === 'boolean') CLS.state.cinemaHud = p.cinemaHud;
      if (p.filename) d.filenameInput.value = p.filename;
      if (p.lang && CLS.LANG_EXT[p.lang]) d.langSelect.value = p.lang;
      if (p.bg) d.bgSelect.value = p.bg;
      if (p.bgMotion && d.bgMotionSelect) d.bgMotionSelect.value = p.bgMotion;
      if (p.syntaxTheme && d.syntaxThemeSelect && CLS.SYNTAX_THEMES[p.syntaxTheme]) d.syntaxThemeSelect.value = p.syntaxTheme;
      if (typeof p.particles === 'boolean' && d.particlesToggle) d.particlesToggle.checked = p.particles;
      if (p.particleStyle && d.particleStyleSelect) d.particleStyleSelect.value = p.particleStyle;
      if (typeof p.audioReactive === 'boolean' && d.audioReactiveToggle) d.audioReactiveToggle.checked = p.audioReactive;
      if (p.watermark !== undefined && d.watermarkInput) d.watermarkInput.value = p.watermark;
      if (p.exportQuality && d.exportQualitySelect && CLS.EXPORT_QUALITIES[p.exportQuality]) d.exportQualitySelect.value = p.exportQuality;
      if (p.aspectRatio && (!CLS.ASPECT_RATIOS || CLS.ASPECT_RATIOS[p.aspectRatio])) {
        CLS.state.aspectRatio = p.aspectRatio;
        if (d.aspectRatioSelect) d.aspectRatioSelect.value = p.aspectRatio;
      }
      if (p.codeFont && (!CLS.CODE_FONTS || CLS.CODE_FONTS[p.codeFont])) {
        CLS.state.codeFont = p.codeFont;
        if (d.codeFontSelect) d.codeFontSelect.value = p.codeFont;
      }
      if (p.codeFontSize !== undefined && p.codeFontSize !== null) {
        const parsedSize = Number(p.codeFontSize);
        if (isFinite(parsedSize) && parsedSize > 0) {
          const clampedSize = Math.max(10, Math.min(16, parsedSize));
          CLS.state.codeFontSize = clampedSize;
          if (d.codeFontSizeRange) d.codeFontSizeRange.value = String(clampedSize);
          if (d.codeFontSizeVal) d.codeFontSizeVal.textContent = (Number.isInteger(clampedSize) ? String(clampedSize) : clampedSize.toFixed(1)) + ' px';
        }
      }
      if (typeof p.introHookEnabled === 'boolean') {
        CLS.state.introHookEnabled = p.introHookEnabled;
        if (d.introHookToggle) d.introHookToggle.checked = p.introHookEnabled;
      }
      if (p.festiveScene) {
        CLS.state.festiveScene = p.festiveScene;
        if (d.festiveSceneSelect) d.festiveSceneSelect.value = p.festiveScene;
      }
      if (p.festiveHeaderText !== undefined) {
        CLS.state.festiveHeaderText = String(p.festiveHeaderText);
        if (d.festiveHeaderInput) d.festiveHeaderInput.value = CLS.state.festiveHeaderText;
      }
      if (p.festiveGreetingText !== undefined) {
        CLS.state.festiveGreetingText = String(p.festiveGreetingText);
        if (d.festiveGreetingInput) d.festiveGreetingInput.value = CLS.state.festiveGreetingText;
      }
      if (typeof p.festiveSplitPct === 'number' && isFinite(p.festiveSplitPct)) {
        CLS.state.festiveSplitPct = Math.max(48, Math.min(68, Math.round(p.festiveSplitPct)));
        if (d.festiveSplitRange) d.festiveSplitRange.value = String(CLS.state.festiveSplitPct);
      }
      if (typeof p.festiveBuildSec === 'number' && isFinite(p.festiveBuildSec)) {
        CLS.state.festiveBuildSec = Math.max(3, Math.min(14, Math.round(p.festiveBuildSec)));
        if (d.festiveBuildSecRange) d.festiveBuildSecRange.value = String(CLS.state.festiveBuildSec);
      }
      if (typeof p.festiveSnowIntensity === 'number' && isFinite(p.festiveSnowIntensity)) {
        CLS.state.festiveSnowIntensity = Math.max(0, Math.min(100, Math.round(p.festiveSnowIntensity)));
        if (d.festiveSnowRange) d.festiveSnowRange.value = String(CLS.state.festiveSnowIntensity);
      }
      if (typeof p.festiveCompactFooter === 'boolean') {
        CLS.state.festiveCompactFooter = p.festiveCompactFooter;
        if (d.festiveCompactFooterToggle) d.festiveCompactFooterToggle.checked = p.festiveCompactFooter;
      }
      if (typeof p.viralHookEnabled === 'boolean') CLS.state.viralHookEnabled = p.viralHookEnabled;
      if (p.viralHookText !== undefined) CLS.state.viralHookText = String(p.viralHookText);
      if (typeof p.viralHookDuration === 'number' && isFinite(p.viralHookDuration)) CLS.state.viralHookDuration = p.viralHookDuration;
      if (typeof p.viralCtaEnabled === 'boolean') CLS.state.viralCtaEnabled = p.viralCtaEnabled;
      if (p.viralCtaText !== undefined) CLS.state.viralCtaText = String(p.viralCtaText);
      if (typeof p.viralRetentionBar === 'boolean') CLS.state.viralRetentionBar = p.viralRetentionBar;
      if (p.viralVibe) CLS.state.viralVibe = String(p.viralVibe);
      if (p.accent && CLS.ACCENTS[p.accent]) d.accentSelect.value = p.accent;
      if (p.cursor) d.cursorStyleSelect.value = p.cursor;
      if (p.speed) { d.speedRange.value = p.speed; d.speedVal.textContent = p.speed + ' ms/letra'; }
      if (p.linePause) { d.linePauseRange.value = p.linePause; d.linePauseVal.textContent = p.linePause + ' ms'; }
      if (p.tilt) d.tiltRange.value = p.tilt;
      if (p.zoom) d.zoomRange.value = p.zoom;
      if (p.blur) d.bgBlurRange.value = p.blur;
      if (p.cameraStyle) d.cameraStyleSelect.value = p.cameraStyle;
      if (typeof p.echo === 'boolean') d.echoToggle.checked = p.echo;
      if (p.displayMode) CLS.state.displayMode = p.displayMode;
      if (p.code) d.codeInput.value = p.code;
      return true;
    } catch (e) {
      return false;
    }
  };
})();
