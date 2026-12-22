(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  let cachedGrainPattern = null;
  function getGrainPattern(ctx) {
    if (cachedGrainPattern) return cachedGrainPattern;
    const gCanvas = document.createElement('canvas');
    gCanvas.width = 96;
    gCanvas.height = 96;
    const gCtx = gCanvas.getContext('2d');
    const imgData = gCtx.createImageData(96, 96);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    gCtx.putImageData(imgData, 0, 0);
    cachedGrainPattern = ctx.createPattern(gCanvas, 'repeat');
    return cachedGrainPattern;
  }

  const typingSparks = [];
  let lastSparkTypedChars = -1;

  function spawnTypingSparks(x, y, color, isHeartMode) {
    const count = isHeartMode ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 22 + Math.random() * 44;
      typingSparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: isHeartMode ? (0.42 + Math.random() * 0.28) : (0.28 + Math.random() * 0.22),
        size: isHeartMode ? (6 + Math.random() * 4) : (1.3 + Math.random() * 1.5),
        color: isHeartMode ? (i % 2 === 0 ? '#ff4d88' : '#fde68a') : color,
        isHeart: Boolean(isHeartMode)
      });
    }
    if (typingSparks.length > 48) typingSparks.splice(0, typingSparks.length - 48);
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function getActiveAspectConfig() {
    const d = CLS.dom || {};
    const state = CLS.state || {};
    const requestedKey = state.aspectRatio || (d.aspectRatioSelect && d.aspectRatioSelect.value) || '9:16';
    const ratios = CLS.ASPECT_RATIOS || {};
    const key = ratios[requestedKey] ? requestedKey : '9:16';
    const cfg = ratios[key] || {
      label: '9:16 TikTok / Reels',
      baseW: 540,
      baseH: 960,
      fhdW: 1080,
      fhdH: 1920,
      hdW: 720,
      hdH: 1280,
      fastW: 540,
      fastH: 960
    };
    return { key, cfg };
  }

  function getExportDimensions(aspectKey, qualityKey) {
    const ratios = CLS.ASPECT_RATIOS || {};
    const key = ratios[aspectKey] ? aspectKey : '9:16';
    const cfg = ratios[key] || {
      baseW: 540,
      baseH: 960,
      fhdW: 1080,
      fhdH: 1920,
      hdW: 720,
      hdH: 1280,
      fastW: 540,
      fastH: 960
    };
    if (qualityKey === 'hd30') return { width: cfg.hdW, height: cfg.hdH, key, cfg };
    if (qualityKey === 'fast30') return { width: cfg.fastW, height: cfg.fastH, key, cfg };
    return { width: cfg.fhdW, height: cfg.fhdH, key, cfg };
  }

  function getActiveCodeFontCanvas() {
    const d = CLS.dom || {};
    const state = CLS.state || {};
    const fontKey = state.codeFont || (d.codeFontSelect && d.codeFontSelect.value) || 'jetbrains';
    const fonts = CLS.CODE_FONTS || {};
    const fontCfg = fonts[fontKey] || fonts.jetbrains;
    return (fontCfg && fontCfg.canvas) || '"JetBrains Mono", monospace';
  }

  function fitCanvasText(ctx, text, maxWidth) {
    const str = String(text || '');
    if (!str || ctx.measureText(str).width <= maxWidth) return str;
    let out = str;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
      out = out.slice(0, -1);
    }
    return out + '…';
  }

  function computeIntroHookFallback() {
    const d = CLS.dom || {};
    const state = CLS.state || {};
    const enabled = state.introHookEnabled !== undefined
      ? Boolean(state.introHookEnabled)
      : (d.introHookToggle ? Boolean(d.introHookToggle.checked) : true);
    if (!enabled || !state.isPlaying) return { active: false, opacity: 0, scale: 1, translateY: 0, elapsedSec: 0 };

    const startSec = Number(state.audioStartSec) || 0;
    let relSec;
    if (state.ytSyncActive) {
      relSec = (Number(state.ytCurrentTimeSec) || 0) - startSec;
    } else if (state.audioUrl && d.songAudio && !d.songAudio.paused && !d.songAudio.ended) {
      relSec = (Number(d.songAudio.currentTime) || 0) - startSec;
    } else {
      relSec = Number(state.playbackElapsedSec) || 0;
    }
    if (relSec < -0.05 || relSec >= 1.9) return { active: false, opacity: 0, scale: 1, translateY: 0, elapsedSec: Math.max(0, relSec) };

    const elapsedSec = Math.max(0, relSec);
    let opacity = 1;
    let scale = 1;
    let translateY = 0;
    if (elapsedSec < 0.3) {
      const p = elapsedSec / 0.3;
      const ease = 1 - Math.pow(1 - p, 3);
      opacity = ease;
      scale = 0.9 + 0.1 * ease;
      translateY = (1 - ease) * 14;
    } else if (elapsedSec > 1.45) {
      const p = (elapsedSec - 1.45) / 0.45;
      const ease = p * p * (3 - 2 * p);
      opacity = Math.max(0, 1 - ease);
      scale = 1 + 0.04 * ease;
      translateY = -10 * ease;
    }
    const langKey = (d.langSelect && d.langSelect.value) || 'python';
    const langMeta = (CLS.LANG_META && CLS.LANG_META[langKey]) || { badge: 'CODE', label: 'Code' };
    return {
      active: opacity > 0.004,
      opacity,
      scale,
      translateY,
      elapsedSec,
      title: (d.songTitleInput && d.songTitleInput.value.trim()) || (d.footerTrackTitle && d.footerTrackTitle.textContent.trim()) || 'Sin título',
      artist: (d.artistInput && d.artistInput.value.trim()) || (d.footerTrackArtist && d.footerTrackArtist.textContent.trim()) || 'Code Lyrics Studio',
      langBadge: langMeta.badge || 'CODE',
      langName: (langMeta.label || langMeta.badge || 'CODE').split('•')[0].trim()
    };
  }

  function drawIntroHookCanvas(ctx, W, H, nowSec, accent, fontFamily) {
    const state = CLS.state || {};
    const hook = typeof CLS.getIntroHookState === 'function' ? CLS.getIntroHookState() : computeIntroHookFallback();
    if (!hook || !hook.active || hook.opacity <= 0.004) return;

    const isLandscape = W > H;
    const cardW = Math.min(W - 56, isLandscape ? 430 : 374);
    const cardH = isLandscape ? 232 : 258;
    const cardX = -cardW / 2;
    const cardY = -cardH / 2;

    ctx.save();

    // Soft cinema dim scrim behind intro card
    const scrim = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * 0.65);
    scrim.addColorStop(0, 'rgba(4, 5, 10, 0.56)');
    scrim.addColorStop(1, 'rgba(4, 5, 10, 0.18)');
    ctx.globalAlpha = hook.opacity;
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);

    ctx.translate(W / 2, H / 2 + (hook.translateY || 0));
    ctx.scale(hook.scale || 1, hook.scale || 1);

    // Frosted Glass Card Container
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
    const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    cardGrad.addColorStop(0, 'rgba(18, 20, 32, 0.90)');
    cardGrad.addColorStop(0.55, 'rgba(11, 12, 20, 0.92)');
    cardGrad.addColorStop(1, 'rgba(8, 9, 15, 0.96)');
    ctx.fillStyle = cardGrad;
    ctx.shadowColor = accent.soft;
    ctx.shadowBlur = 38;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Clipped internal accent aura + progress rail
    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
    ctx.clip();

    const innerGlow = ctx.createRadialGradient(0, cardY + 30, 8, 0, cardY + 50, cardW * 0.6);
    innerGlow.addColorStop(0, accent.soft);
    innerGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = innerGlow;
    ctx.fillRect(cardX, cardY, cardW, cardH);

    // Bottom timed accent bar
    const progress = Math.max(0, Math.min(1, (hook.elapsedSec || 0) / 1.9));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(cardX, cardY + cardH - 4, cardW, 4);
    ctx.fillStyle = accent.hex;
    ctx.shadowColor = accent.glow;
    ctx.shadowBlur = 10;
    ctx.fillRect(cardX, cardY + cardH - 4, cardW * progress, 4);
    ctx.shadowBlur = 0;
    ctx.restore();

    // Specular card border
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Spinning Cover Art / Vinyl Disc
    const discR = isLandscape ? 34 : 38;
    const discY = cardY + (isLandscape ? 64 : 74);

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, discY, discR, 0, Math.PI * 2);
    if (state.coverArtImg) {
      ctx.clip();
      ctx.translate(0, discY);
      ctx.rotate(nowSec * 1.8);
      ctx.drawImage(state.coverArtImg, -discR, -discR, discR * 2, discR * 2);
    } else {
      const vGrad = ctx.createRadialGradient(-8, discY - 8, 4, 0, discY, discR);
      vGrad.addColorStop(0, '#272a3a');
      vGrad.addColorStop(0.55, '#12141f');
      vGrad.addColorStop(1, '#07080d');
      ctx.fillStyle = vGrad;
      ctx.fill();

      // Vinyl sheen grooves rotating smoothly
      ctx.translate(0, discY);
      ctx.rotate(nowSec * 1.8);
      [0.45, 0.65, 0.82].forEach((rf) => {
        ctx.beginPath();
        ctx.arc(0, 0, discR * rf, 0.15, Math.PI * 0.72);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, discR * rf, Math.PI + 0.15, Math.PI * 1.72);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(0, 0, discR * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = accent.soft;
      ctx.fill();
    }
    ctx.restore();

    // Glowing outer disc ring & spindle hole
    ctx.beginPath();
    ctx.arc(0, discY, discR, 0, Math.PI * 2);
    ctx.strokeStyle = accent.hex;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = accent.glow;
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.arc(0, discY, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#090a10';
    ctx.fill();
    ctx.strokeStyle = accent.hex;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Language Pill Badge
    const pillY = discY + discR + (isLandscape ? 16 : 20);
    const pillText = (hook.langName || hook.langBadge || 'CODE').toUpperCase();
    ctx.font = '700 10.5px ' + fontFamily;
    const pillTextW = ctx.measureText(pillText).width;
    const pillW = Math.min(cardW - 48, pillTextW + 34);
    const pillH = 22;
    drawRoundedRect(ctx, -pillW / 2, pillY, pillW, pillH, 11);
    ctx.fillStyle = accent.soft;
    ctx.fill();
    ctx.strokeStyle = accent.hex;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-pillW / 2 + 12, pillY + pillH / 2, 3, 0, Math.PI * 2);
    ctx.fillStyle = accent.hex;
    ctx.shadowColor = accent.glow;
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(pillText, 5, pillY + 14.5);

    // Glowing Song Title
    const titleY = pillY + (isLandscape ? 46 : 52);
    const maxTitleW = cardW - 44;
    let titleFontPx = isLandscape ? 20 : 22;
    ctx.font = '700 ' + titleFontPx + 'px Inter, sans-serif';
    if (ctx.measureText(hook.title || '').width > maxTitleW) {
      titleFontPx = 17.5;
      ctx.font = '700 ' + titleFontPx + 'px Inter, sans-serif';
    }
    const fittedTitle = fitCanvasText(ctx, hook.title || 'Sin título', maxTitleW);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = accent.glow;
    ctx.shadowBlur = 16;
    ctx.fillText(fittedTitle, 0, titleY);
    ctx.shadowBlur = 0;

    // Artist Subtitle
    const artistY = titleY + (isLandscape ? 24 : 26);
    ctx.font = '500 13.5px Inter, sans-serif';
    const fittedArtist = fitCanvasText(ctx, hook.artist || 'Code Lyrics Studio', maxTitleW);
    ctx.fillStyle = 'rgba(228, 228, 231, 0.86)';
    ctx.fillText(fittedArtist, 0, artistY);

    ctx.textAlign = 'left';
    ctx.restore();
  }

  function renderExportCanvasFrame(nowSec) {
    const d = CLS.dom;
    const state = CLS.state;
    const canvasW = d.exportCanvas.width;
    const canvasH = d.exportCanvas.height;
    const { cfg: ratioCfg } = getActiveAspectConfig();
    const W = ratioCfg.baseW;
    const H = ratioCfg.baseH;
    const isLandscape = W > H;
    const isSquare = W === H;
    const ctx = d.exportCtx;
    const accent = CLS.ACCENTS[d.accentSelect.value] || CLS.ACCENTS.red;
    const syntaxTheme = (d.syntaxThemeSelect && CLS.SYNTAX_THEMES[d.syntaxThemeSelect.value]) || CLS.TOKEN_COLORS;
    const displayMode = state.displayMode || 'window';
    const isFestiveFullscreen = Boolean(
      state.festiveScene === 'lyric-tree' && CLS.festive && CLS.festive.drawFestiveScene
    );
    const isFestiveSplit = Boolean(
      !isFestiveFullscreen && state.festiveScene && state.festiveScene !== 'off' && CLS.festive && CLS.festive.drawFestiveScene
    );
    const isFrameless = !isFestiveSplit && !isFestiveFullscreen && displayMode === 'frameless';
    const fontFamily = getActiveCodeFontCanvas();

    ctx.save();
    ctx.clearRect(0, 0, canvasW, canvasH);
    ctx.scale(canvasW / W, canvasH / H);

    // Fullscreen Floating 3D Lyric Pine Tree mode (single floating code line at bottom + rising 3D letters)
    if (isFestiveFullscreen) {
      const festElapsed = Math.max(0, nowSec - (state.festiveAnimStartSec || 0));
      CLS.festive.drawFestiveScene(ctx, W, H, nowSec, festElapsed, 'lyric-tree', {
        buildSec: state.festiveBuildSec || 7,
        snowIntensity: (state.festiveSnowIntensity !== undefined ? state.festiveSnowIntensity : 75) / 100,
        headerText: state.festiveHeaderText || '',
        greetingText: state.festiveGreetingText || '2026',
        bass: state.liveAudioBass || 0
      });

      // Intro Hook Card Overlay (0..1.9s of playback)
      drawIntroHookCanvas(ctx, W, H, nowSec, accent, fontFamily);

      // Viral TikTok Overlays (Retention Bar, Opening Hook Sticker, Closing CTA Pill — Safe Zone excluded!)
      if (CLS.viral && typeof CLS.viral.drawExportOverlays === 'function') {
        CLS.viral.drawExportOverlays(ctx, W, H, nowSec, accent, fontFamily);
      }

      // Optional Creator Watermark (@handle)
      const wm = d.watermarkInput ? d.watermarkInput.value.trim() : '';
      if (wm) {
        ctx.save();
        ctx.font = '500 13px ' + fontFamily;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 10;
        ctx.textAlign = 'center';
        ctx.fillText(wm, W / 2, H - (isLandscape ? 10 : 14));
        ctx.restore();
      }

      // Subtle Cinematic Film Grain Pass
      const grain = getGrainPattern(ctx);
      if (grain) {
        ctx.save();
        ctx.globalAlpha = 0.032;
        ctx.fillStyle = grain;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      ctx.restore();
      return;
    }

    const splitPct = Math.max(48, Math.min(68, Number(state.festiveSplitPct) || 58));
    const festiveSplitH = isFestiveSplit ? Math.round(H * (splitPct / 100)) : 0;

    if (isFestiveSplit) {
      // 1-F. Top 3D Festive Animation (Christmas / New Year)
      const festElapsed = Math.max(0, nowSec - (state.festiveAnimStartSec || 0));
      CLS.festive.drawFestiveScene(ctx, W, festiveSplitH, nowSec, festElapsed, state.festiveScene, {
        buildSec: state.festiveBuildSec || 7,
        snowIntensity: (state.festiveSnowIntensity !== undefined ? state.festiveSnowIntensity : 70) / 100,
        headerText: state.festiveHeaderText || '',
        greetingText: state.festiveGreetingText || '2027',
        bass: state.liveAudioBass || 0
      });
      // Solid crisp dark IDE backdrop underneath
      ctx.fillStyle = '#14161f';
      ctx.fillRect(0, festiveSplitH, W, H - festiveSplitH);
    } else {
    // 1. Background (Image / Video / Gradient) with optional local loop motion
    const blurPx = Math.max(0, Math.min(10, Number(d.bgBlurRange.value) || 0));
    const motionMode = (d.bgMotionSelect && d.bgMotionSelect.value) || 'static';
    let motionScale = Math.max(1.08, 1.06 + blurPx * 0.008);
    let motionOx = 0;
    let motionOy = 0;
    let motionBright = 0.60;
    let motionSat = 1.16;

    if (motionMode === 'breathe') {
      const wave = 0.5 - 0.5 * Math.cos((nowSec / 4.5) * Math.PI);
      motionScale = Math.max(motionScale, 1.08 + wave * 0.10);
    } else if (motionMode === 'pan') {
      const wave = 0.5 - 0.5 * Math.cos((nowSec / 6.5) * Math.PI);
      motionScale = Math.max(motionScale, 1.16 + wave * 0.04);
      motionOx = (-0.025 + wave * 0.05) * W;
      motionOy = (-0.015 + wave * 0.03) * H;
    } else if (motionMode === 'pulse') {
      const wave = 0.5 - 0.5 * Math.cos((nowSec / 2.25) * Math.PI);
      motionScale = Math.max(motionScale, 1.08 + wave * 0.06);
      motionBright = 0.54 + wave * 0.18;
      motionSat = 1.12 + wave * 0.28;
    } else if (motionMode === 'beat') {
      const bass = state.liveAudioBass || 0;
      motionScale = Math.max(motionScale, 1.08 + bass * 0.11);
      motionBright = 0.56 + bass * 0.24;
      motionSat = 1.16 + bass * 0.35;
    }

    const drawCoverMedia = (mediaEl, mw, mh) => {
      const scale = Math.max(W / mw, H / mh) * motionScale;
      const dw = mw * scale;
      const dh = mh * scale;
      const dx = (W - dw) / 2 + motionOx;
      const dy = (H - dh) / 2 + motionOy;
      ctx.save();
      const blurFilter = blurPx > 0 ? 'blur(' + blurPx + 'px) ' : '';
      ctx.filter = blurFilter + 'brightness(' + motionBright.toFixed(2) + ') contrast(1.04) saturate(' + motionSat.toFixed(2) + ')';
      ctx.drawImage(mediaEl, dx, dy, dw, dh);
      ctx.restore();
    };

    if (!d.bgVideo.classList.contains('hidden') && d.bgVideo.readyState >= 2 && d.bgVideo.videoWidth > 0) {
      drawCoverMedia(d.bgVideo, d.bgVideo.videoWidth, d.bgVideo.videoHeight);
    } else if (!d.bgImage.classList.contains('hidden') && d.bgImage.complete && d.bgImage.naturalWidth > 0) {
      drawCoverMedia(d.bgImage, d.bgImage.naturalWidth, d.bgImage.naturalHeight);
    } else if (CLS.isDynamicBg && CLS.isDynamicBg(d.bgSelect.value) && CLS.drawDynamicBackground) {
      CLS.drawDynamicBackground(ctx, W, H, d.bgSelect.value, nowSec, accent.hex, state.liveAudioBass || 0, state.liveEqBars);
    } else {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      if (d.bgSelect.value === 'midnight-blue') {
        grad.addColorStop(0, '#07122b');
        grad.addColorStop(1, '#04060d');
      } else if (d.bgSelect.value === 'cyber-purple') {
        grad.addColorStop(0, '#1e0836');
        grad.addColorStop(1, '#070712');
      } else if (d.bgSelect.value === 'pure-dark') {
        grad.addColorStop(0, '#14141d');
        grad.addColorStop(1, '#050508');
      } else {
        grad.addColorStop(0, '#26070d');
        grad.addColorStop(0.55, '#07070c');
        grad.addColorStop(1, '#1a0509');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Vignette overlay
    const minDim = Math.min(W, H);
    const maxDim = Math.max(W, H);
    const vig = ctx.createRadialGradient(W / 2, H / 2, minDim * 0.22, W / 2, H / 2, maxDim * 0.64);
    vig.addColorStop(0, 'rgba(0,0,0,0.08)');
    vig.addColorStop(1, 'rgba(0,0,0,0.74)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 1.4 Beat Drop Shockwave Rings
    if (CLS.drawShockwavesOnContext) {
      CLS.drawShockwavesOnContext(ctx, W, H, accent.hex);
    }

    // 1.45 Dedicated Romantic Love Atmosphere (Floating Hearts + Rose Aura)
    if (displayMode === 'love' && CLS.drawLoveAtmosphereOnContext) {
      CLS.drawLoveAtmosphereOnContext(ctx, W, H, nowSec, state.liveAudioBass || 0);
    }

    // 1.5 Ambient Cinematic Particles
    if ((!d.particlesToggle || d.particlesToggle.checked) && CLS.drawParticlesOnContext) {
      const pStyle = (d.particleStyleSelect && d.particleStyleSelect.value) || 'bokeh';
      CLS.drawParticlesOnContext(ctx, W, H, accent.hex, state.liveAudioBass || 0, nowSec, pStyle);
    }
    } // end !isFestiveSplit background block

    // 2. Apply Camera Transform (Scale + Z-Depth + Pan + 3D Tilt Foreshortening; flat & crisp in Festive Split Mode)
    ctx.save();
    if (!isFestiveSplit) {
      const depthScale = 1 + (state.cam.tz || 0) * 0.0011;
      const radY = (state.cam.rotY * Math.PI) / 180;
      const radX = (state.cam.rotX * Math.PI) / 180;
      const foreshortenX = Math.max(0.84, Math.cos(radY));
      const foreshortenY = Math.max(0.84, Math.cos(radX));
      const camPanX = isLandscape ? 1.15 : isSquare ? 1.24 : 1.38;
      const camPanY = isLandscape ? 0.92 : isSquare ? 1.16 : 1.38;
      ctx.translate(W / 2, H / 2);
      ctx.translate(state.cam.tx * camPanX, state.cam.ty * camPanY);
      ctx.scale(state.cam.scale * depthScale * foreshortenX, state.cam.scale * depthScale * foreshortenY);
      ctx.rotate((state.cam.rotZ * Math.PI) / 180);
      const skewY = state.cam.rotY * 0.0046;
      const skewX = -state.cam.rotX * 0.0028;
      ctx.transform(1, skewY, skewX, 1, 0, 0);
      ctx.translate(-W / 2, -H / 2);
    }

    const winX = isFestiveSplit
      ? 0
      : (isLandscape
        ? (isFrameless ? 64 : 88)
        : isSquare
          ? (isFrameless ? 44 : 58)
          : (isFrameless ? 24 : 34));
    const winY = isFestiveSplit
      ? festiveSplitH
      : (isLandscape
        ? (isFrameless ? 28 : 38)
        : isSquare
          ? (isFrameless ? 46 : 64)
          : (isFrameless ? 64 : 92));
    const winW = isFestiveSplit ? W : (W - winX * 2);
    const winH = isFestiveSplit ? (H - festiveSplitH) : (H - winY * 2);
    const hideFestiveFooter = isFestiveSplit && (state.festiveCompactFooter !== false);
    const footerH = (!isFrameless && !hideFestiveFooter && d.footerToggle.checked)
      ? (isLandscape ? 84 : isSquare ? 94 : 102)
      : 0;

    // 2.5 Bass-Reactive Ambient Halo behind the Window
    if (!isFrameless && !isFestiveSplit) {
      const bass = state.liveAudioBass || 0;
      const haloGrad = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, Math.max(winW, winH) * (0.48 + bass * 0.12));
      haloGrad.addColorStop(0, accent.soft);
      haloGrad.addColorStop(1, 'transparent');
      ctx.save();
      ctx.globalAlpha = 0.28 + bass * 0.32;
      ctx.fillStyle = haloGrad;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // 3. Window Frame (varies by displayMode; clean docked dark IDE panel in Festive Split Mode)
    if (isFestiveSplit) {
      ctx.save();
      ctx.fillStyle = '#14161f';
      ctx.fillRect(winX, winY, winW, winH);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(winX, winY);
      ctx.lineTo(winX + winW, winY);
      ctx.stroke();

      // macOS traffic lights + subtle filename
      ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, i) => {
        ctx.beginPath();
        ctx.arc(winX + 22 + i * 16, winY + 21, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
      });
      ctx.font = '500 12px ' + fontFamily;
      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.fillText(d.tabFilename.textContent || 'navidad.js', winX + 76, winY + 25);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.fillText(d.titlebarLang.textContent || 'JS', winX + winW - 16, winY + 25);
      ctx.textAlign = 'left';
      ctx.restore();
    } else if (!isFrameless) {
      ctx.save();
      const fname = d.tabFilename.textContent || 'cancion.py';

      if (displayMode === 'retro98') {
        drawRoundedRect(ctx, winX, winY, winW, winH, 2);
        ctx.fillStyle = '#c0c0c0';
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 28;
        ctx.fill();
        ctx.shadowBlur = 0;

        // Bevel highlights
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(winX, winY + winH);
        ctx.lineTo(winX, winY);
        ctx.lineTo(winX + winW, winY);
        ctx.stroke();

        // Classic Win98 gradient titlebar
        const grad = ctx.createLinearGradient(winX + 4, winY + 4, winX + winW - 4, winY + 4);
        grad.addColorStop(0, '#000080');
        grad.addColorStop(1, '#1084d0');
        ctx.fillStyle = grad;
        ctx.fillRect(winX + 4, winY + 4, winW - 8, 36);

        ctx.font = '700 13.5px ' + fontFamily;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(fname, winX + 14, winY + 27);

        // [ _ ] [ □ ] [ × ] buttons
        ['_', '□', '×'].forEach((sym, i) => {
          const bx = winX + winW - 76 + i * 23;
          const by = winY + 11;
          ctx.fillStyle = '#c0c0c0';
          ctx.fillRect(bx, by, 20, 20);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx, by, 20, 20);
          ctx.fillStyle = '#111111';
          ctx.font = '700 12px monospace';
          ctx.fillText(sym, bx + 5, by + 14);
        });

        // Inner dark CRT code well
        const wellH = winH - 46 - (d.footerToggle.checked ? (footerH + 2) : 6);
        ctx.fillStyle = '#0c0e14';
        ctx.fillRect(winX + 6, winY + 44, winW - 12, wellH);
        ctx.strokeStyle = '#404040';
        ctx.lineWidth = 2;
        ctx.strokeRect(winX + 6, winY + 44, winW - 12, wellH);
      } else if (displayMode === 'dynamic-island') {
        drawRoundedRect(ctx, winX, winY, winW, winH, 32);
        ctx.fillStyle = 'rgba(14, 16, 26, 0.85)';
        ctx.shadowColor = accent.soft;
        ctx.shadowBlur = 42;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Centered Dynamic Island Pill
        const pillW = Math.min(winW - 64, 240);
        const pillX = winX + (winW - pillW) / 2;
        const pillY = winY + 14;
        drawRoundedRect(ctx, pillX, pillY, pillW, 34, 17);
        ctx.fillStyle = '#050507';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Pulsing accent dot
        ctx.beginPath();
        ctx.arc(pillX + 18, pillY + 17, 5, 0, Math.PI * 2);
        ctx.fillStyle = accent.hex;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;

        // Track title inside pill
        ctx.font = '600 12px ' + fontFamily;
        ctx.fillStyle = '#f4f4f5';
        const diTitle = (d.footerTrackTitle.textContent || 'LIVE LYRICS').slice(0, 18);
        ctx.fillText(diTitle, pillX + 32, pillY + 21);

        // Mini waveform inside pill
        for (let b = 0; b < 4; b++) {
          const h = 5 + Math.abs(Math.sin(nowSec * (5 + b) + b)) * 10;
          ctx.fillStyle = accent.hex;
          ctx.fillRect(pillX + pillW - 28 + b * 4.5, pillY + 22 - h, 2.5, h);
        }
      } else if (displayMode === 'cyber-hud') {
        drawRoundedRect(ctx, winX, winY, winW, winH, 5);
        ctx.fillStyle = 'rgba(8, 12, 22, 0.90)';
        ctx.shadowColor = accent.soft;
        ctx.shadowBlur = 32;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = accent.soft;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Subtle grid
        ctx.strokeStyle = 'rgba(255,255,255,0.025)';
        ctx.lineWidth = 1;
        for (let gx = winX + 26; gx < winX + winW; gx += 26) {
          ctx.beginPath(); ctx.moveTo(gx, winY + 46); ctx.lineTo(gx, winY + winH); ctx.stroke();
        }
        for (let gy = winY + 46; gy < winY + winH; gy += 26) {
          ctx.beginPath(); ctx.moveTo(winX, gy); ctx.lineTo(winX + winW, gy); ctx.stroke();
        }

        // HUD Titlebar
        ctx.beginPath();
        ctx.moveTo(winX, winY + 46);
        ctx.lineTo(winX + winW, winY + 46);
        ctx.strokeStyle = accent.soft;
        ctx.stroke();

        ctx.font = '600 12.5px ' + fontFamily;
        const upperName = fname.toUpperCase();
        const boxW = Math.min(240, ctx.measureText(upperName).width + 28);
        drawRoundedRect(ctx, winX + 16, winY + 11, boxW, 24, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fill();
        ctx.strokeStyle = accent.soft;
        ctx.stroke();
        ctx.fillStyle = '#e5e7eb';
        ctx.fillText(upperName, winX + 26, winY + 27);

        ctx.textAlign = 'right';
        ctx.fillStyle = accent.hex;
        ctx.fillText(d.titlebarLang.textContent || 'PY', winX + winW - 18, winY + 27);
        ctx.textAlign = 'left';

        // 4 Glowing Corner Reticles
        const cl = 18;
        ctx.strokeStyle = accent.hex;
        ctx.lineWidth = 3;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(winX, winY + cl); ctx.lineTo(winX, winY); ctx.lineTo(winX + cl, winY);
        ctx.moveTo(winX + winW - cl, winY); ctx.lineTo(winX + winW, winY); ctx.lineTo(winX + winW, winY + cl);
        ctx.moveTo(winX, winY + winH - cl); ctx.lineTo(winX, winY + winH); ctx.lineTo(winX + cl, winY + winH);
        ctx.moveTo(winX + winW - cl, winY + winH); ctx.lineTo(winX + winW, winY + winH); ctx.lineTo(winX + winW, winY + winH - cl);
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (displayMode === 'love' || displayMode === 'vscode') {
        drawRoundedRect(ctx, winX, winY, winW, winH, 28);
        const loveGrad = ctx.createLinearGradient(winX, winY, winX + winW, winY + winH);
        loveGrad.addColorStop(0, 'rgba(54, 14, 34, 0.90)');
        loveGrad.addColorStop(0.5, 'rgba(26, 9, 20, 0.90)');
        loveGrad.addColorStop(1, 'rgba(15, 7, 14, 0.94)');
        ctx.fillStyle = loveGrad;
        ctx.shadowColor = 'rgba(255, 45, 117, 0.42)';
        ctx.shadowBlur = 40;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 117, 159, 0.48)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Romantic titlebar
        ctx.beginPath();
        ctx.moveTo(winX, winY + 48);
        ctx.lineTo(winX + winW, winY + 48);
        ctx.strokeStyle = 'rgba(255, 133, 173, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Beating Hearts replacing traffic lights
        const beat = 1 + Math.max(0, Math.sin(nowSec * 4.2)) * 0.16;
        const heartSyms = [
          { ch: '♥', col: '#ff4d88' },
          { ch: '♡', col: '#fbcfe8' },
          { ch: '♥', col: '#fb7185' }
        ];
        heartSyms.forEach((h, i) => {
          ctx.save();
          ctx.translate(winX + 24 + i * 18, winY + 25);
          ctx.scale(beat, beat);
          ctx.font = '700 14px Inter, sans-serif';
          ctx.fillStyle = h.col;
          ctx.shadowColor = 'rgba(255, 77, 136, 0.85)';
          ctx.shadowBlur = 8;
          ctx.textAlign = 'center';
          ctx.fillText(h.ch, 0, 5);
          ctx.restore();
        });

        // Rose filename pill
        ctx.font = '500 13.5px ' + fontFamily;
        const pillW = Math.min(220, ctx.measureText(fname).width + 36);
        drawRoundedRect(ctx, winX + 78, winY + 11, pillW, 26, 13);
        ctx.fillStyle = 'rgba(255, 77, 136, 0.18)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 153, 187, 0.34)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#ffe4e6';
        ctx.fillText(fname, winX + 92, winY + 29);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#fda4af';
        ctx.font = '700 11.5px ' + fontFamily;
        ctx.fillText(d.titlebarLang.textContent || 'PY', winX + winW - 18, winY + 29);
        ctx.textAlign = 'left';

        // Romantic ribbon strip with live animated ECG heartbeat wave
        ctx.fillStyle = 'rgba(255, 64, 129, 0.10)';
        ctx.fillRect(winX + 1, winY + 49, winW - 2, 24);
        ctx.font = '500 10.5px ' + fontFamily;
        ctx.fillStyle = 'rgba(253, 164, 175, 0.94)';
        ctx.textAlign = 'center';
        ctx.fillText('✦  ♥  para ti          ' + fname + '  ♥  ✦', winX + winW / 2, winY + 65);
        // Glowing animated ECG pulse line in center of ribbon
        const ecgX = winX + winW * 0.44;
        const ecgY = winY + 62;
        ctx.save();
        ctx.strokeStyle = '#ff4d88';
        ctx.lineWidth = 1.6;
        ctx.shadowColor = 'rgba(255, 77, 136, 0.9)';
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.moveTo(ecgX - 18, ecgY);
        ctx.lineTo(ecgX - 6, ecgY);
        ctx.lineTo(ecgX - 2, ecgY - 5 * beat);
        ctx.lineTo(ecgX + 2, ecgY + 5 * beat);
        ctx.lineTo(ecgX + 6, ecgY - 7 * beat);
        ctx.lineTo(ecgX + 10, ecgY + 2);
        ctx.lineTo(ecgX + 18, ecgY);
        ctx.stroke();
        ctx.restore();
        ctx.textAlign = 'left';
      } else {
        // Default macOS Window
        drawRoundedRect(ctx, winX, winY, winW, winH, 20);
        ctx.fillStyle = 'rgba(11, 13, 20, 0.88)';
        ctx.shadowColor = 'rgba(0,0,0,0.72)';
        ctx.shadowBlur = 35;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(winX, winY + 50);
        ctx.lineTo(winX + winW, winY + 50);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.stroke();

        ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, i) => {
          ctx.beginPath();
          ctx.arc(winX + 24 + i * 18, winY + 25, 6, 0, Math.PI * 2);
          ctx.fillStyle = c;
          ctx.fill();
        });

        ctx.font = '500 14px ' + fontFamily;
        const pillW = Math.min(230, ctx.measureText(fname).width + 38);
        drawRoundedRect(ctx, winX + 82, winY + 12, pillW, 26, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fill();
        ctx.fillStyle = '#e5e7eb';
        ctx.fillText(fname, winX + 94, winY + 30);

        ctx.beginPath();
        ctx.arc(winX + 82 + pillW - 14, winY + 25, 4, 0, Math.PI * 2);
        ctx.fillStyle = accent.hex;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 10;
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Code Clip Region & Center-Locked Multi-Line Wrapped Layout
    const headerH = isFestiveSplit
      ? 40
      : (isFrameless ? 0 : (displayMode === 'love' || displayMode === 'vscode' ? 74 : displayMode === 'dynamic-island' ? 58 : displayMode === 'retro98' ? 46 : 52));
    const codeTop = winY + headerH + 8;
    const codeHeight = winH - headerH - footerH - 16;
    const userFontSize = Math.max(9, Math.min(20, Number(state.codeFontSize || (d.codeFontSizeRange && d.codeFontSizeRange.value) || 12)));
    const fontScale = userFontSize / 12;
    const codeFontPx = Number(((isFrameless ? 16.5 : 15.2) * fontScale).toFixed(2));
    const rowH = Math.round((isFrameless ? 31 : 28) * fontScale);
    const codeFont = '500 ' + codeFontPx + 'px ' + fontFamily;
    const lineHighlightOffsetY = Math.round(codeFontPx * 1.28);
    const visibleCount = Math.min(state.currentLine + 1, state.lines.length);
    const textStartX = winX + 52;
    const maxTextW = Math.max(180, (winX + winW - 22) - textStartX);

    ctx.save();
    ctx.beginPath();
    ctx.rect(winX, codeTop, winW, codeHeight);
    ctx.clip();

    ctx.font = codeFont;

    const wrappedLines = [];
    let totalVisualRows = 0;
    let activeLastVisualRow = 0;

    for (let idx = 0; idx < visibleCount; idx++) {
      const isCurrent = idx === state.currentLine;
      const charLimit = isCurrent ? state.currentChar : state.lines[idx].length;
      const tokens = state.tokenizedLines[idx] || [];

      const pieces = [];
      let remaining = charLimit;
      for (let t = 0; t < tokens.length && remaining > 0; t++) {
        const tok = tokens[t];
        const slice = tok.text.slice(0, remaining);
        remaining -= slice.length;
        const parts = slice.split(/(\s+)/);
        for (let p = 0; p < parts.length; p++) {
          if (parts[p].length > 0) pieces.push({ text: parts[p], cls: tok.cls });
        }
      }

      const rows = [[]];
      let rowW = 0;
      for (let p = 0; p < pieces.length; p++) {
        const piece = pieces[p];
        const pw = ctx.measureText(piece.text).width;
        if (rowW > 0 && rowW + pw > maxTextW) {
          if (/^\s+$/.test(piece.text)) {
            continue;
          }
          rows.push([]);
          rowW = 0;
        }
        if (pw > maxTextW) {
          let chBuf = '';
          for (let c = 0; c < piece.text.length; c++) {
            const nextBuf = chBuf + piece.text[c];
            if (rowW + ctx.measureText(nextBuf).width > maxTextW && (chBuf.length > 0 || rowW > 0)) {
              if (chBuf.length > 0) rows[rows.length - 1].push({ text: chBuf, cls: piece.cls });
              rows.push([]);
              rowW = 0;
              chBuf = piece.text[c];
            } else {
              chBuf = nextBuf;
            }
          }
          if (chBuf.length > 0) {
            rows[rows.length - 1].push({ text: chBuf, cls: piece.cls });
            rowW += ctx.measureText(chBuf).width;
          }
        } else {
          rows[rows.length - 1].push(piece);
          rowW += pw;
        }
      }

      const startVisualRow = totalVisualRows;
      totalVisualRows += rows.length;
      if (isCurrent) {
        activeLastVisualRow = totalVisualRows - 1;
      }
      wrappedLines.push({ idx, isCurrent, charLimit, rows, startVisualRow });
    }

    const shouldCenterFullBlock = isFrameless && state.isFinished;
    let baseStartY;
    if (shouldCenterFullBlock) {
      baseStartY = codeTop + Math.max(24, (codeHeight - totalVisualRows * rowH) / 2 + 20);
    } else if (state.centerLock) {
      baseStartY = codeTop + codeHeight * 0.48 - activeLastVisualRow * rowH;
    } else {
      const overflow = Math.max(0, totalVisualRows * rowH - (codeHeight - 36));
      baseStartY = codeTop + 26 - overflow;
    }

    const cursorStyle = d.cursorStyleSelect.value;
    const activeLang = (d.langSelect && d.langSelect.value) || 'python';
    const indentUnit = CLS.getIndentUnit ? CLS.getIndentUnit(activeLang) : 4;
    ctx.font = codeFont;
    const spaceW = ctx.measureText(' ').width || 9;

    for (let i = 0; i < wrappedLines.length; i++) {
      const item = wrappedLines[i];
      const firstRowY = baseStartY + item.startVisualRow * rowH;
      const blockH = item.rows.length * rowH;
      if (firstRowY + blockH < codeTop - 60 || firstRowY > codeTop + codeHeight + 60) continue;

      const baseLineAlpha = (state.focusMode && state.isPlaying && !item.isCurrent)
        ? (isFrameless ? 0.48 : 0.58)
        : 1;

      // Smooth vertical edge fade so lines glide in/out without harsh clipping or fading the active line
      const centerRowY = firstRowY + (blockH - rowH) * 0.5;
      const fadeZone = Math.min(56, codeHeight * 0.10);
      const distTop = centerRowY - codeTop;
      const distBot = (codeTop + codeHeight) - centerRowY;
      const rawEdgeFade = Math.max(0, Math.min(1, Math.min(distTop, distBot) / Math.max(1, fadeZone)));
      const edgeFade = item.isCurrent ? Math.max(0.90, rawEdgeFade) : rawEdgeFade;
      const lineAlpha = baseLineAlpha * edgeFade;

      ctx.save();
      ctx.globalAlpha = lineAlpha;

      if (!isFrameless && item.isCurrent) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(winX, firstRowY - lineHighlightOffsetY, winW, blockH);
        ctx.fillStyle = accent.hex;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 14;
        ctx.fillRect(winX, firstRowY - lineHighlightOffsetY, 4, blockH);
        ctx.shadowBlur = 0;
      }

      const numStr = isFrameless ? String(item.idx + 1).padStart(2, '0') : String(item.idx + 1);
      ctx.font = '500 ' + Math.max(10, Math.round(12 * fontScale)) + 'px ' + fontFamily;
      ctx.fillStyle = item.isCurrent ? '#e5e7eb' : 'rgba(180,188,200,0.65)';
      ctx.textAlign = 'right';
      ctx.fillText(numStr, winX + 38, firstRowY);
      ctx.textAlign = 'left';

      ctx.font = codeFont;

      // VS Code-style vertical indent guides
      const leadSpaces = CLS.getLeadingSpaces ? CLS.getLeadingSpaces(state.lines[item.idx] || '') : 0;
      const guideCount = Math.floor(leadSpaces / indentUnit);
      for (let g = 0; g < guideCount; g++) {
        const gx = textStartX + g * indentUnit * spaceW + 1;
        const isInnermost = item.isCurrent && g === guideCount - 1;
        ctx.fillStyle = isInnermost ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.095)';
        ctx.fillRect(gx, firstRowY - lineHighlightOffsetY, 1, blockH);
      }

      for (let r = 0; r < item.rows.length; r++) {
        const ry = firstRowY + r * rowH;
        let curX = textStartX;
        const rowPieces = item.rows[r];

        if (item.isCurrent && state.activeLineIsComment && item.charLimit > 3 && r === item.rows.length - 1) {
          const rowText = rowPieces.map(p => p.text).join('');
          for (let g = 1; g <= 5; g++) {
            ctx.save();
            ctx.globalAlpha = Math.max(0.06, 0.46 - g * 0.08);
            ctx.fillStyle = '#82aaff';
            ctx.fillText(rowText, curX, ry - g * 20);
            ctx.restore();
          }
        }

        if (item.isCurrent) {
          ctx.shadowColor = accent.soft;
          ctx.shadowBlur = 4;
        }
        const rgbSplitActive = Boolean(item.isCurrent && state.bassPulse && state.isPlaying && (state.liveAudioBass || 0) > 0.36);
        for (let p = 0; p < rowPieces.length; p++) {
          const piece = rowPieces[p];
          if (rgbSplitActive) {
            ctx.save();
            ctx.globalAlpha = 0.72;
            ctx.fillStyle = '#00e5ff';
            ctx.fillText(piece.text, curX - 2.2, ry);
            ctx.fillStyle = '#ff1e38';
            ctx.fillText(piece.text, curX + 2.2, ry);
            ctx.restore();
          }
          ctx.fillStyle = syntaxTheme[piece.cls] || syntaxTheme[''] || '#e6edf3';
          ctx.fillText(piece.text, curX, ry);
          curX += ctx.measureText(piece.text).width;
        }
        ctx.shadowBlur = 0;

        if (item.isCurrent && r === item.rows.length - 1) {
          if (state.isPlaying && state.typedChars > lastSparkTypedChars && lastSparkTypedChars !== -1) {
            const sparkColor = cursorStyle === 'mariokart'
              ? ['#ffd700', '#38bdf8', '#ff3b30'][state.typedChars % 3]
              : accent.hex;
            spawnTypingSparks(curX + 2, ry - 7, sparkColor, displayMode === 'love');
          }
          lastSparkTypedChars = state.typedChars;

          const showCursor = state.isPlaying || Math.floor(nowSec * 2) % 2 === 0;
          if (showCursor) {
            if (cursorStyle === 'mariokart') {
              const kx = curX + 4;
              const bounce = state.isPlaying ? Math.sin(nowSec * 26) * 1.4 : 0;
              const ky = ry - 15 + bounce;
              ctx.save();
              if (state.isPlaying) {
                const flameGrad = ctx.createLinearGradient(kx - 10, ky + 10, kx + 2, ky + 10);
                flameGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
                flameGrad.addColorStop(0.5, '#facc15');
                flameGrad.addColorStop(1, '#ff4500');
                ctx.fillStyle = flameGrad;
                ctx.beginPath();
                ctx.ellipse(kx - 4, ky + 10.5, 6 + Math.sin(nowSec * 38) * 1.5, 2.5, 0, 0, Math.PI * 2);
                ctx.fill();
              }
              // Kart body
              ctx.fillStyle = '#ff1e38';
              ctx.fillRect(kx + 1, ky + 9, 17, 4.5);
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(kx + 5, ky + 6, 9, 3.5);
              // Driver head + Mario cap
              ctx.fillStyle = '#ffd0a6';
              ctx.beginPath();
              ctx.arc(kx + 11, ky + 4.5, 3, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#e11d48';
              ctx.beginPath();
              ctx.arc(kx + 11, ky + 3, 3.2, Math.PI, 0);
              ctx.fill();
              ctx.fillRect(kx + 12, ky + 2.2, 4, 1.3);
              // Wheels
              ctx.fillStyle = '#18181b';
              ctx.strokeStyle = '#e4e4e7';
              ctx.lineWidth = 1;
              [kx + 5, kx + 15].forEach((wx) => {
                ctx.beginPath();
                ctx.arc(wx, ky + 14.5, 2.8, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
              });
              ctx.restore();
            } else {
              ctx.fillStyle = accent.hex;
              ctx.shadowColor = accent.glow;
              ctx.shadowBlur = 18;
              const cw = cursorStyle === 'block' ? Math.max(8, Math.round(11 * fontScale)) : Math.max(2.6, Number((3.2 * fontScale).toFixed(1)));
              const chH = Math.max(14, Math.round(codeFontPx * 1.32));
              ctx.fillRect(curX + 2, ry - Math.round(codeFontPx * 1.02), cw, chH);
              ctx.shadowBlur = 0;
            }
          }
        }
      }

      ctx.restore();
    }

    // 4.5 Typing Sparks inside Code Clip
    for (let s = typingSparks.length - 1; s >= 0; s--) {
      const sp = typingSparks[s];
      sp.life += 1 / 60;
      if (sp.life >= sp.maxLife) {
        typingSparks.splice(s, 1);
        continue;
      }
      sp.x += sp.vx * (1 / 60);
      sp.y += sp.vy * (1 / 60);
      const alpha = 1 - sp.life / sp.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = sp.color;
      ctx.shadowColor = sp.color;
      ctx.shadowBlur = 8;
      if (sp.isHeart) {
        ctx.font = '700 ' + Math.max(6, Math.round(sp.size * (0.7 + alpha * 0.5))) + 'px Inter, sans-serif';
        ctx.fillText('♥', sp.x, sp.y);
      } else {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // 4.6 VS Code Sticky Scroll Parent Scope Bar (inside window code area)
    if (!isFrameless && state.currentLine >= 4 && CLS.computeStickyScopes) {
      const stickyScopes = CLS.computeStickyScopes(state.lines, state.currentLine, activeLang, 3);
      if (stickyScopes.length > 0) {
        const sRowH = 22;
        const sPadY = 5;
        const barH = stickyScopes.length * sRowH + sPadY * 2;
        ctx.save();
        ctx.fillStyle = displayMode === 'retro98' ? '#0c0e14' : ((displayMode === 'love' || displayMode === 'vscode') ? 'rgba(34, 11, 25, 0.96)' : 'rgba(16, 18, 26, 0.94)');
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        ctx.fillRect(winX + 1, codeTop - 8, winW - 2, barH);
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(winX + 1, codeTop - 8 + barH);
        ctx.lineTo(winX + winW - 1, codeTop - 8 + barH);
        ctx.stroke();

        stickyScopes.forEach((sc, idx) => {
          const sy = codeTop - 8 + sPadY + idx * sRowH + 15;
          ctx.font = '500 11px ' + fontFamily;
          ctx.fillStyle = '#6b7280';
          ctx.textAlign = 'right';
          ctx.fillText(String(sc.lineIdx + 1), winX + 38, sy);
          ctx.textAlign = 'left';

          ctx.font = '500 13.5px ' + fontFamily;
          const toks = state.tokenizedLines[sc.lineIdx] || [];
          let sx = textStartX;
          for (let t = 0; t < toks.length; t++) {
            const tok = toks[t];
            const tw = ctx.measureText(tok.text).width;
            if (sx + tw > winX + winW - 14) break;
            ctx.fillStyle = syntaxTheme[tok.cls] || syntaxTheme[''] || '#e6edf3';
            ctx.fillText(tok.text, sx, sy);
            sx += tw;
          }
        });
        ctx.restore();
      }
    }
    ctx.restore();

    // 5. Aesthetic Bottom Music & IDE Footer (Window Mode)
    if (!isFrameless && footerH > 0 && d.footerToggle.checked) {
      const fy = winY + winH - footerH;
      const compactFooter = footerH < 96;
      const vinylR = compactFooter ? 12.5 : 14;
      const vx = winX + 30;
      const vy = fy + (compactFooter ? 25 : 30);
      const maxMetaChars = Math.max(26, Math.floor((winW - 180) / 8));
      ctx.save();
      const isRetro = displayMode === 'retro98';
      ctx.fillStyle = isRetro ? '#c0c0c0' : ((displayMode === 'love' || displayMode === 'vscode') ? 'rgba(24, 8, 19, 0.94)' : 'rgba(8, 9, 14, 0.92)');
      ctx.fillRect(winX + 1, fy, winW - 2, footerH - 1);
      ctx.strokeStyle = isRetro ? '#808080' : 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.moveTo(winX, fy);
      ctx.lineTo(winX + winW, fy);
      ctx.stroke();

      // Vinyl circle (with spinning album artwork when available)
      ctx.save();
      ctx.beginPath();
      ctx.arc(vx, vy, vinylR, 0, Math.PI * 2);
      if (state.coverArtImg) {
        ctx.clip();
        ctx.translate(vx, vy);
        ctx.rotate(state.isPlaying ? nowSec * 1.6 : 0);
        ctx.drawImage(state.coverArtImg, -vinylR, -vinylR, vinylR * 2, vinylR * 2);
      } else {
        ctx.fillStyle = '#141620';
        ctx.fill();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(vx, vy, vinylR, 0, Math.PI * 2);
      ctx.strokeStyle = accent.hex;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(vx, vy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#0c0d14';
      ctx.fill();

      // Track title & artist
      ctx.fillStyle = isRetro ? '#111111' : '#f3f4f6';
      ctx.font = '600 14px Inter, sans-serif';
      ctx.fillText((d.footerTrackTitle.textContent || '').slice(0, maxMetaChars), winX + 54, fy + (compactFooter ? 22 : 26));
      ctx.fillStyle = isRetro ? '#333333' : '#9ca3af';
      ctx.font = '400 12px Inter, sans-serif';
      ctx.fillText((d.footerTrackArtist.textContent || '').slice(0, maxMetaChars + 2), winX + 54, fy + (compactFooter ? 37 : 43));

      // Equalizer bars (real audio spectrum when available)
      const eqArr = state.liveEqBars || [];
      const eqBaseY = fy + (compactFooter ? 37 : 42);
      const eqMaxH = compactFooter ? 18 : 22;
      for (let i = 0; i < 10; i++) {
        const wave = typeof eqArr[i] === 'number'
          ? eqArr[i]
          : (state.isPlaying ? Math.abs(Math.sin(nowSec * (4.2 + (i % 4) * 1.1) + i * 0.85)) : 0.25);
        const bh = 4 + wave * eqMaxH;
        ctx.fillStyle = accent.hex;
        ctx.fillRect(winX + winW - 76 + i * 6, eqBaseY - bh, 3.5, bh);
      }

      // Progress bar
      const pct = state.totalChars > 0 ? Math.min(1, state.typedChars / state.totalChars) : 1;
      const progY = fy + (compactFooter ? 50 : 60);
      ctx.fillStyle = isRetro ? '#808080' : 'rgba(255,255,255,0.1)';
      ctx.fillRect(winX + 18, progY, winW - 36, 3.5);
      ctx.fillStyle = accent.hex;
      ctx.fillRect(winX + 18, progY, (winW - 36) * pct, 3.5);

      // Status text
      const statusY = fy + (compactFooter ? 71 : 84);
      ctx.font = '500 11.5px ' + fontFamily;
      ctx.fillStyle = isRetro ? '#111111' : '#e5e7eb';
      ctx.fillText('● ' + (state.isPlaying ? 'RUNNING' : 'READY'), winX + 18, statusY);
      ctx.fillStyle = isRetro ? '#333333' : '#7e879b';
      ctx.fillText(d.footerCoords.textContent || 'Ln 1, Col 1', winX + winW * 0.44, statusY);
      ctx.textAlign = 'right';
      ctx.fillText(d.footerLangLabel.textContent || 'Python', winX + winW - 18, statusY);
      ctx.textAlign = 'left';
      ctx.restore();
    }

    // 5.5 Studio Specular Glass Sheen over Window
    if (!isFrameless && !isFestiveSplit && displayMode !== 'retro98') {
      const gx = winX + winW * Math.max(0.15, Math.min(0.85, 0.5 - state.cam.rotY * 0.02));
      const gy = winY + winH * Math.max(0.12, Math.min(0.85, 0.35 + state.cam.rotX * 0.022));
      const sheen = ctx.createRadialGradient(gx, gy, 10, gx, gy, winW * 0.65);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.09)');
      sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
      sheen.addColorStop(1, 'transparent');
      ctx.save();
      drawRoundedRect(ctx, winX, winY, winW, winH, displayMode === 'dynamic-island' ? 32 : 20);
      ctx.clip();
      ctx.fillStyle = sheen;
      ctx.fillRect(winX, winY, winW, winH);
      ctx.restore();
    }

    // 5.6 Holographic RGB Prisma Border Mode
    if (!isFrameless && !isFestiveSplit && state.decoderMode) {
      const hue = (nowSec * 72) % 360;
      const pGrad = ctx.createLinearGradient(winX, winY, winX + winW, winY + winH);
      pGrad.addColorStop(0, 'hsl(' + hue.toFixed(0) + ', 95%, 62%)');
      pGrad.addColorStop(0.5, 'hsl(' + ((hue + 110) % 360).toFixed(0) + ', 95%, 62%)');
      pGrad.addColorStop(1, 'hsl(' + ((hue + 220) % 360).toFixed(0) + ', 95%, 62%)');
      ctx.save();
      drawRoundedRect(ctx, winX, winY, winW, winH, displayMode === 'dynamic-island' ? 32 : displayMode === 'retro98' ? 2 : 20);
      ctx.strokeStyle = pGrad;
      ctx.lineWidth = 2.6;
      ctx.shadowColor = 'hsla(' + ((hue + 50) % 360).toFixed(0) + ', 95%, 60%, 0.72)';
      ctx.shadowBlur = 24;
      ctx.stroke();
      ctx.restore();
    }

    // 5.7 Beat-Reactive Bass Drop Neon Border Burst
    if (!isFrameless && !isFestiveSplit && state.bassPulse && state.isPlaying && (state.liveAudioBass || 0) > 0.36) {
      ctx.save();
      drawRoundedRect(ctx, winX, winY, winW, winH, displayMode === 'dynamic-island' ? 32 : displayMode === 'retro98' ? 2 : 20);
      ctx.strokeStyle = accent.hex;
      ctx.lineWidth = 2.8;
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 28;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // 5.8 Floating Kinetic Karaoke Lyric Banner Overlay
    if (state.cinemaHud && CLS.getActiveKaraokeState) {
      const ks = CLS.getActiveKaraokeState();
      if (ks && ks.full) {
        const bw = isLandscape ? Math.min(W - 140, 620) : isSquare ? (W - 88) : (W - 52);
        const bx = (W - bw) / 2;
        const by = isLandscape ? 10 : isSquare ? 12 : 22;
        const bh = isLandscape ? 54 : isSquare ? 60 : 68;
        ctx.save();
        drawRoundedRect(ctx, bx, by, bw, bh, isLandscape ? 16 : 20);
        ctx.fillStyle = 'rgba(8, 10, 18, 0.84)';
        ctx.shadowColor = accent.soft;
        ctx.shadowBlur = 24;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Top pill: dot + LIVE LYRICS
        ctx.font = '700 10px ' + fontFamily;
        ctx.fillStyle = 'rgba(228, 228, 231, 0.72)';
        ctx.textAlign = 'center';
        ctx.fillText('●  LIVE LYRICS', W / 2, by + (bh < 60 ? 16 : 20));

        // Centered glowing sung + translucent rest
        ctx.font = '700 ' + (bh < 60 ? 16.5 : 18.5) + 'px Inter, sans-serif';
        ctx.textAlign = 'left';
        const maxBannerW = bw - 32;
        const maxChars = isLandscape ? 58 : 44;
        const fullTxt = ks.full.length > maxChars ? ks.full.slice(0, maxChars - 1) + '…' : ks.full;
        const sungLen = Math.min(fullTxt.length, ks.sung.length);
        const sungPart = fullTxt.slice(0, sungLen);
        const restPart = fullTxt.slice(sungLen);
        const totalW = Math.min(maxBannerW, ctx.measureText(fullTxt).width);
        let kx = W / 2 - totalW / 2;
        const ky = by + (bh < 60 ? 40 : 48);

        ctx.save();
        ctx.beginPath();
        ctx.rect(bx + 14, by + 20, bw - 28, bh - 24);
        ctx.clip();
        if (sungPart) {
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = accent.glow;
          ctx.shadowBlur = 14;
          ctx.fillText(sungPart, kx, ky);
          ctx.shadowBlur = 0;
          kx += ctx.measureText(sungPart).width;
        }
        if (restPart) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
          ctx.fillText(restPart, kx, ky);
        }
        ctx.restore();
        ctx.restore();
      }
    }

    // 5.9 Intro Hook Card Overlay (0..1.9s of playback)
    drawIntroHookCanvas(ctx, W, H, nowSec, accent, fontFamily);

    // 5.95 Viral TikTok Overlays (Retention Bar, Opening Hook Sticker, Closing CTA Pill — Safe Zone excluded!)
    if (CLS.viral && typeof CLS.viral.drawExportOverlays === 'function') {
      CLS.viral.drawExportOverlays(ctx, W, H, nowSec, accent, fontFamily);
    }

    // 6. Optional Creator Watermark (@handle)
    const wm = d.watermarkInput ? d.watermarkInput.value.trim() : '';
    if (wm) {
      ctx.save();
      ctx.font = '500 13px ' + fontFamily;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 10;
      ctx.textAlign = 'center';
      ctx.fillText(wm, W / 2, H - (isLandscape ? 12 : 18));
      ctx.restore();
    }

    // 7. Subtle Cinematic Film Grain Pass
    const grain = getGrainPattern(ctx);
    if (grain) {
      ctx.save();
      ctx.globalAlpha = 0.032;
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    ctx.restore();
  }

  function setExportUI(recording) {
    const d = CLS.dom;
    CLS.state.isExportingVideo = recording;
    d.exportBadge.classList.toggle('active', recording);
    if (recording) {
      d.autoExportIcon.textContent = '⏹️';
      d.autoExportLabel.textContent = 'Detener y Descargar';
      d.autoExportBtn.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-500 text-white shadow-md shadow-red-950/50 transition flex items-center gap-1.5';
      d.autoExportSecondaryBtn.textContent = '⏹️ Detener y Descargar Ahora';
    } else {
      d.autoExportIcon.textContent = '⏺️';
      d.autoExportLabel.textContent = 'Grabar y Descargar Video';
      d.autoExportBtn.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950/50 transition flex items-center gap-1.5';
      d.autoExportSecondaryBtn.textContent = '⏺️ Grabar y Descargar Video Ahora';
    }
  }

  function stopAndDownloadVideo() {
    const state = CLS.state;
    if (state.exportFinishTimer) {
      clearTimeout(state.exportFinishTimer);
      state.exportFinishTimer = null;
    }
    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      try {
        state.mediaRecorder.stop();
      } catch (e) {
        setExportUI(false);
      }
    } else {
      setExportUI(false);
    }
  }

  function startAutoRecordAndDownload() {
    const d = CLS.dom;
    const state = CLS.state;
    if (state.isExportingVideo) {
      stopAndDownloadVideo();
      return;
    }
    if (typeof MediaRecorder === 'undefined' || !d.exportCanvas.captureStream) {
      CLS.showToast('Tu navegador no soporta grabación directa. Usa Pantalla Limpia + Win+Alt+R.');
      return;
    }

    try {
      const qKey = (d.exportQualitySelect && d.exportQualitySelect.value) || 'fhd60';
      const qCfg = CLS.EXPORT_QUALITIES[qKey] || CLS.EXPORT_QUALITIES.fhd60;
      const { key: ratioKey } = getActiveAspectConfig();
      const dims = getExportDimensions(ratioKey, qKey);
      d.exportCanvas.width = dims.width;
      d.exportCanvas.height = dims.height;

      const canvasStream = d.exportCanvas.captureStream(qCfg.fps);
      const tracks = [...canvasStream.getVideoTracks()];

      // Mix BOTH online songs (loaded as CORS Blob) AND local MP3/WAV files directly into the exported video!
      if (state.audioUrl && state.audioCanMixInExport) {
        if (CLS.ensureAudioGraph) CLS.ensureAudioGraph();
        if (state.audioDestNode && state.audioDestNode.stream) {
          state.audioDestNode.stream.getAudioTracks().forEach(t => tracks.push(t));
        }
      }

      const combinedStream = new MediaStream(tracks);
      const mimeCandidates = [
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm'
      ];
      const chosenMime = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = chosenMime
        ? new MediaRecorder(combinedStream, { mimeType: chosenMime, videoBitsPerSecond: qCfg.bitrate })
        : new MediaRecorder(combinedStream);

      state.recordedChunks = [];
      state.mediaRecorder = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) state.recordedChunks.push(ev.data);
      };

      recorder.onstop = () => {
        const isMp4 = (recorder.mimeType || chosenMime).includes('mp4');
        const blob = new Blob(state.recordedChunks, { type: isMp4 ? 'video/mp4' : 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const base = (d.filenameInput.value.trim() || 'code_lyrics').replace(/\.[^.]+$/, '');
        a.href = url;
        a.download = base + '_reel.' + (isMp4 ? 'mp4' : 'webm');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        setExportUI(false);
        CLS.showToast('¡Video con código' + (state.audioCanMixInExport ? ' y música' : '') + ' descargado! (' + (isMp4 ? 'MP4' : 'WebM') + ')');
      };

      setExportUI(true);
      d.exportBadgeText.textContent = state.audioCanMixInExport
        ? ('Grabando ' + ratioKey + ' + Audio...')
        : ('Grabando ' + ratioKey + '...');
      d.manualBeatToggle.checked = false;
      if (CLS.updateToggleChips) CLS.updateToggleChips();
      recorder.start(250);
      if (CLS.startPlayback) CLS.startPlayback(true);
      CLS.showToast('Grabando video sincronizado con el audio... se descargará al terminar');
    } catch (err) {
      setExportUI(false);
      CLS.showToast('No se pudo iniciar la grabación automática. Usa Pantalla Limpia.');
    }
  }

  function captureThumbnailPng() {
    const d = CLS.dom;
    const state = CLS.state;
    if (!d || !d.exportCanvas || !d.exportCtx) {
      if (CLS.showToast) CLS.showToast('No se encontró el lienzo de exportación.');
      return null;
    }

    const { key: ratioKey, cfg: ratioCfg } = getActiveAspectConfig();
    const targetW = ratioCfg.fhdW || 1080;
    const targetH = ratioCfg.fhdH || 1920;
    const prevW = d.exportCanvas.width;
    const prevH = d.exportCanvas.height;
    const shouldResize = !state.isExportingVideo;

    try {
      if (shouldResize) {
        d.exportCanvas.width = targetW;
        d.exportCanvas.height = targetH;
      }
      const nowSec = (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()) * 0.001;
      renderExportCanvasFrame(nowSec);
      const dataUrl = d.exportCanvas.toDataURL('image/png');

      const rawBase = (d.filenameInput && d.filenameInput.value.trim())
        || (d.songTitleInput && d.songTitleInput.value.trim())
        || 'code_lyrics';
      const base = rawBase.replace(/\.[^.]+$/, '') || 'code_lyrics';

      if (typeof document !== 'undefined' && document.createElement && document.body) {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = base + '_cover.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }

      const capW = d.exportCanvas.width;
      const capH = d.exportCanvas.height;
      if (CLS.showToast) {
        CLS.showToast('📸 Portada HD ' + ratioKey + ' (' + capW + '×' + capH + ') descargada: ' + base + '_cover.png');
      }
      return dataUrl;
    } catch (err) {
      if (CLS.showToast) {
        CLS.showToast('No se pudo capturar el PNG (verifica si el fondo remoto bloquea CORS).');
      }
      return null;
    } finally {
      if (shouldResize) {
        d.exportCanvas.width = prevW;
        d.exportCanvas.height = prevH;
      }
    }
  }

  CLS.getExportDimensions = getExportDimensions;
  CLS.renderExportCanvasFrame = renderExportCanvasFrame;
  CLS.captureThumbnailPng = captureThumbnailPng;
  CLS.setExportUI = setExportUI;
  CLS.stopAndDownloadVideo = stopAndDownloadVideo;
  CLS.startAutoRecordAndDownload = startAutoRecordAndDownload;
})();
