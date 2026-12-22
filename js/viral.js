(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  const HOOK_TEMPLATES = {
    dedicatoria: 'POV: le dedicas {song} programada en {lang} ❤️💻',
    desamor: 'Cuando no puedes debuggear lo que sientes… {song} 💔',
    curiosidad: 'Así suena {song} escrita en código {lang}… espera el coro 🔥',
    adivina: '¿Adivinas esta canción en código antes del seg 5? 👇🎵',
    peticion: 'Respondiendo a tu comentario: {song} en {lang} ⚡👇',
    navidad: 'Árbol navideño en código con {song} 🎄✨'
  };

  const CTA_TEMPLATES = {
    share: '💌 Envíale este código a esa persona especial',
    comment: '👇 Comenta la siguiente canción que quieres en código',
    save: '🔖 Guarda este video para dedicarlo después',
    crush: '✨ Comenta la inicial de tu crush y te hago uno'
  };

  let copyVariantIdx = 0;

  function getLangDisplayName() {
    const d = CLS.dom || {};
    const key = (d.langSelect && d.langSelect.value) || 'python';
    const meta = CLS.LANG_META && CLS.LANG_META[key];
    return meta ? meta.label.split(' ')[0] : 'Python';
  }

  function getLangTag() {
    const d = CLS.dom || {};
    const key = (d.langSelect && d.langSelect.value) || 'python';
    const map = {
      python: 'python',
      typescript: 'typescript',
      javascript: 'javascript',
      html: 'html',
      java: 'java',
      cpp: 'cplusplus',
      rust: 'rust',
      go: 'golang',
      sql: 'sql'
    };
    return map[key] || 'codigo';
  }

  function formatTemplateText(rawTpl) {
    const d = CLS.dom || {};
    const song = (d.songTitleInput && d.songTitleInput.value.trim()) || 'esta canción';
    const artist = (d.artistInput && d.artistInput.value.trim()) || 'este artista';
    const lang = getLangDisplayName();
    return String(rawTpl || '')
      .replace(/\{song\}/gi, song)
      .replace(/\{artist\}/gi, artist)
      .replace(/\{lang\}/gi, lang);
  }

  function sanitizeHashtagWord(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 22);
  }

  function generateViralCopyPack(vibeKey, variantOffset) {
    const d = CLS.dom || {};
    const vibe = vibeKey || (CLS.state && CLS.state.viralVibe) || 'dedicatoria';
    const song = (d.songTitleInput && d.songTitleInput.value.trim()) || 'esta canción';
    const artist = (d.artistInput && d.artistInput.value.trim()) || '';
    const lang = getLangDisplayName();
    const langTag = getLangTag();
    const songTag = sanitizeHashtagWord(song);
    const artistTag = sanitizeHashtagWord(artist);
    const v = Math.abs(Number(variantOffset) || 0) % 3;

    const captionsByVibe = {
      dedicatoria: [
        `Si no te dedican "${song}" en código ${lang}, ahí no es 💻❤️ ¿A quién le enviarías esto?`,
        `Programé "${song}"${artist ? ' de ' + artist : ''} en ${lang} para dedicarla sin decir una palabra 🥀✨ Guárdalo para esa persona.`,
        `POV: te declaras con "${song}" en ${lang} ❤️‍🔥 Comenta qué canción programo para tu dedicatoria 👇`
      ],
      desamor: [
        `Intentando hacer debug a mis sentimientos escuchando "${song}" en ${lang} 💔💻`,
        `Error 404: no pude olvidarte… "${song}"${artist ? ' - ' + artist : ''} en código ${lang} 🖤`,
        `Cuando el código compila pero el corazón no 🥲 "${song}" en ${lang}. ¿Te sentiste identificado?`
      ],
      curiosidad: [
        `Convertí "${song}" en un script real de ${lang} y el coro quedó así 🔥🎧 ¿Qué canción sigue?`,
        `Así se ve "${song}"${artist ? ' (' + artist + ')' : ''} si fuera código ${lang} ⚡ Quédate hasta el final 👀`,
        `¿Música + programación? Probando "${song}" sincronizada en ${lang} 💻🎵 Puntúa del 1 al 10 👇`
      ],
      adivina: [
        `Solo el 5% adivina esta canción en código ${lang} antes del segundo 5 👀🎵 Comenta el nombre 👇`,
        `Reto para programadores y melómanos: ¿reconoces "${song}" solo leyendo el código? 💻🔥`,
        `Si conoces esta canción antes de que llegue al coro, comenta "⚡" 👇🎧`
      ],
      peticion: [
        `¡Pedido cumplido! "${song}"${artist ? ' - ' + artist : ''} en ${lang} ⚡💻 Deja tu canción en los comentarios para el próximo video 👇`,
        `Programando las canciones que ustedes piden 🎵 Hoy tocó "${song}" en ${lang}. ¿Cuál hago mañana?`,
        `Me pidieron "${song}" en código y aquí está el resultado ✨👇 Etiqueta a quien le gustaría verla.`
      ],
      navidad: [
        `Árbol navideño 3D hecho con las letras de "${song}" en ${lang} 🎄✨ Guárdalo para dedicar esta Navidad ❤️`,
        `Especial Navidad en código: mira cómo suben las letras de "${song}" a formar el pino 3D 🎄💻`,
        `Feliz Navidad programadores 🎄✨ "${song}" en código ${lang}. Comenta qué canción navideña sigue 👇`
      ]
    };

    const pinnedByVibe = {
      dedicatoria: [
        `👇 Comenta la canción y el lenguaje (Python, JS, HTML…) y la programo para tu dedicatoria ❤️`,
        `💌 Si quieres que le ponga un nombre en el código para dedicarla, déjalo aquí abajo 👇`,
        `❤️ Comenta la inicial de esa persona especial y guarda el video 🔖`
      ],
      desamor: [
        `💔 ¿Qué canción dolida programo para el siguiente video? Los leo abajo 👇`,
        `🥲 Comenta el verso que más te pegó y cuál canción sigue en ${lang} 👇`,
        `🖤 Si el código te recordó a alguien, deja un "💔" en los comentarios.`
      ],
      curiosidad: [
        `🔥 ¿Qué canción y lenguaje de programación quieres en el próximo video? El comentario con más likes sale hoy 👇`,
        `💻 ¿Te gustaría aprender cómo sincronizo el código con la música? Comenta "CODIGO" 👇`,
        `⚡ Puntúa del 1 al 10 y dime qué canción programo ahora 👇`
      ],
      adivina: [
        `👀 ¿En qué segundo la adivinaste? Pon tu tiempo y pide la siguiente canción 👇🎵`,
        `🏆 Si la reconociste antes del coro comenta "✅" + tu canción favorita 👇`,
        `🎵 Pista: ${artist ? 'es de ' + artist : 'es un temazo'}. ¡Deja tu respuesta y pide otra!`
      ],
      peticion: [
        `🎵 ¡Turno abierto! Escribe: NOMBRE DE LA CANCIÓN + ARTISTA y la subo pronto 👇⚡`,
        `👇 El comentario más apoyado será la próxima canción en código ${lang} 💻🔥`,
        `✨ Gracias por pedir "${song}" — deja aquí la siguiente que quieres ver 👇`
      ],
      navidad: [
        `🎄 ¿Qué canción navideña o de Año Nuevo programo en el pino 3D? Coméntala abajo 👇✨`,
        `🎅 Comenta el nombre de alguien a quien le dedicas este pino navideño en código ❤️👇`,
        `✨ Feliz Navidad a todos! Pide tu canción para el especial de Año Nuevo 👇🎆`
      ]
    };

    const tags = new Set([
      '#cancionesencodigo',
      '#codelyrics',
      '#' + langTag,
      '#programacion',
      '#parati',
      '#fyp',
      '#musica'
    ]);
    if (vibe === 'dedicatoria') { tags.add('#dedicatoria'); tags.add('#paradedicar'); tags.add('#amor'); }
    else if (vibe === 'desamor') { tags.add('#desamor'); tags.add('#sad'); tags.add('#indirectas'); }
    else if (vibe === 'navidad') { tags.add('#navidad'); tags.add('#navidad2026'); tags.add('#feliznavidad'); }
    else if (vibe === 'adivina') { tags.add('#adivinalacancion'); tags.add('#reto'); }
    else { tags.add('#coding'); tags.add('#dev'); tags.add('#viral'); }
    if (songTag && songTag.length >= 3) tags.add('#' + songTag);
    if (artistTag && artistTag.length >= 3) tags.add('#' + artistTag);

    const capArr = captionsByVibe[vibe] || captionsByVibe.dedicatoria;
    const pinArr = pinnedByVibe[vibe] || pinnedByVibe.dedicatoria;

    return {
      caption: capArr[v] + '\n\n' + Array.from(tags).slice(0, 10).join(' '),
      pinnedComment: pinArr[v],
      hashtags: Array.from(tags).slice(0, 10)
    };
  }

  function computeClipProgressRatio() {
    const state = CLS.state || {};
    const d = CLS.dom || {};
    if (state.isFinished) return 1;
    const hasAudioClock = Boolean((state.audioUrl || state.ytSyncActive) && state.audioTimelineEnabled);
    if (hasAudioClock && typeof CLS.getEffectiveAudioRange === 'function') {
      const range = CLS.getEffectiveAudioRange();
      const curT = state.ytSyncActive
        ? (Number(state.ytCurrentTimeSec) || 0)
        : (d.songAudio ? (Number(d.songAudio.currentTime) || 0) : 0);
      if (range.spanSec > 0.5 && curT >= range.startSec - 0.5) {
        return Math.max(0, Math.min(1, (curT - range.startSec) / range.spanSec));
      }
    }
    const tot = Math.max(1, Number(state.totalChars) || 1);
    return Math.max(0, Math.min(1, (Number(state.typedChars) || 0) / tot));
  }

  function getViralOverlayState() {
    const state = CLS.state || {};
    const d = CLS.dom || {};
    const progress = computeClipProgressRatio();
    const elapsed = Math.max(0, Number(state.playbackElapsedSec) || 0);

    // 1. Hook visibility (0..durSec, or always when dur === 0, or previewed when paused at start)
    const hookEnabled = Boolean(state.viralHookEnabled);
    const hookText = formatTemplateText(
      (d.viralHookTextInput && d.viralHookTextInput.value.trim()) || state.viralHookText || ''
    );
    const hookDur = Number(state.viralHookDuration !== undefined ? state.viralHookDuration : 4);
    let hookAlpha = 0;
    if (hookEnabled && hookText) {
      if (hookDur <= 0) {
        hookAlpha = 1;
      } else if (!state.isPlaying && !state.isFinished && elapsed < 0.1) {
        hookAlpha = 1; // Show live preview while configuring before hitting play
      } else if (elapsed <= hookDur) {
        const fadeIn = Math.min(1, elapsed / 0.28);
        const fadeOut = elapsed > hookDur - 0.45 ? Math.max(0, (hookDur - elapsed) / 0.45) : 1;
        hookAlpha = Math.max(0, Math.min(1, fadeIn * fadeOut));
      }
    }

    // 2. Closing CTA visibility (final 24% of clip or when finished)
    const ctaEnabled = Boolean(state.viralCtaEnabled);
    const ctaText = formatTemplateText(
      (d.viralCtaTextInput && d.viralCtaTextInput.value.trim()) || state.viralCtaText || ''
    );
    let ctaAlpha = 0;
    if (ctaEnabled && ctaText) {
      if (state.isFinished) {
        ctaAlpha = 1;
      } else if (progress >= 0.76) {
        ctaAlpha = Math.min(1, (progress - 0.76) / 0.08);
      }
    }

    return {
      progress,
      retentionBarEnabled: Boolean(state.viralRetentionBar),
      hookEnabled,
      hookText,
      hookAlpha,
      ctaEnabled,
      ctaText,
      ctaAlpha,
      safeZoneVisible: Boolean(state.safeZoneVisible)
    };
  }

  function computeViralScore() {
    const state = CLS.state || {};
    const d = CLS.dom || {};
    const ratio = (d.aspectRatioSelect && d.aspectRatioSelect.value) || state.aspectRatio || '9:16';
    const range = typeof CLS.getEffectiveAudioRange === 'function'
      ? CLS.getEffectiveAudioRange()
      : { spanSec: 28, durationSec: 28 };
    const spanSec = Number(range.spanSec) || 28;
    const hasHook = Boolean(state.viralHookEnabled && ((d.viralHookTextInput && d.viralHookTextInput.value.trim()) || state.viralHookText));
    const hasCta = Boolean(state.viralCtaEnabled && ((d.viralCtaTextInput && d.viralCtaTextInput.value.trim()) || state.viralCtaText));
    const hasAudio = Boolean(state.audioUrl || state.ytSyncActive);
    const hasBrandOrBar = Boolean((d.watermarkInput && d.watermarkInput.value.trim()) || state.viralRetentionBar);

    const checks = [
      { ok: ratio === '9:16', pts: ratio === '9:16' ? 15 : 0, label: 'Vertical 9:16' },
      { ok: spanSec >= 10 && spanSec <= 32, pts: (spanSec >= 10 && spanSec <= 32) ? 20 : 10, label: 'Duración viral (12–30s)' },
      { ok: hasHook, pts: hasHook ? 20 : 0, label: 'Gancho 0–3s' },
      { ok: hasCta, pts: hasCta ? 15 : 0, label: 'CTA Comentarios/Shares' },
      { ok: hasAudio, pts: hasAudio ? 15 : 0, label: 'Música lista' },
      { ok: hasBrandOrBar, pts: hasBrandOrBar ? 15 : 0, label: '@Marca o Barra Retención' }
    ];
    const score = Math.min(100, checks.reduce((sum, c) => sum + c.pts, 0));
    const tierLabel = score >= 85
      ? '🔥 Listo para viralizar'
      : score >= 65
        ? '⚡ Buen potencial (sube tu gancho/CTA)'
        : '🛠️ Activa gancho + tramo coro 15–22s';

    return { score, tierLabel, checks, spanSec };
  }

  function refreshScoreUI() {
    const d = CLS.dom || {};
    const info = computeViralScore();
    if (d.viralScoreVal) d.viralScoreVal.textContent = info.score + '/100';
    if (d.viralScoreLabel) d.viralScoreLabel.textContent = info.tierLabel;
    if (d.viralScoreBar) {
      d.viralScoreBar.style.width = info.score + '%';
    }
    if (d.viralChecklist) {
      d.viralChecklist.innerHTML = info.checks.map((c) => {
        const cls = c.ok
          ? 'px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[10px] font-medium'
          : 'px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-zinc-400 text-[10px]';
        return '<span class="' + cls + '">' + (c.ok ? '✅ ' : '○ ') + c.label + '</span>';
      }).join('');
    }
    return info;
  }

  function refreshCopyUI() {
    const d = CLS.dom || {};
    const vibe = (d.viralVibeSelect && d.viralVibeSelect.value) || (CLS.state && CLS.state.viralVibe) || 'dedicatoria';
    const pack = generateViralCopyPack(vibe, copyVariantIdx);
    if (d.viralCaptionOutput) d.viralCaptionOutput.value = pack.caption;
    if (d.viralPinnedCommentOutput) d.viralPinnedCommentOutput.value = pack.pinnedComment;
    return pack;
  }

  function updateLiveOverlays() {
    const d = CLS.dom || {};
    const vs = getViralOverlayState();

    // 1. Top Retention Progress Bar
    if (d.viralRetentionBar) {
      d.viralRetentionBar.classList.toggle('hidden', !vs.retentionBarEnabled);
      if (vs.retentionBarEnabled && d.viralRetentionFill) {
        d.viralRetentionFill.style.width = (vs.progress * 100).toFixed(1) + '%';
      }
    }

    // 2. Opening Viral Hook Pill
    if (d.viralHookOverlay) {
      const showHook = vs.hookAlpha > 0.02 && Boolean(vs.hookText);
      d.viralHookOverlay.classList.toggle('hidden', !showHook);
      if (showHook) {
        d.viralHookOverlay.style.opacity = vs.hookAlpha.toFixed(3);
        if (d.viralHookOverlayText && d.viralHookOverlayText.textContent !== vs.hookText) {
          d.viralHookOverlayText.textContent = vs.hookText;
        }
      }
    }

    // 3. Closing CTA Pill
    if (d.viralCtaOverlay) {
      const showCta = vs.ctaAlpha > 0.02 && Boolean(vs.ctaText);
      d.viralCtaOverlay.classList.toggle('hidden', !showCta);
      if (showCta) {
        d.viralCtaOverlay.style.opacity = vs.ctaAlpha.toFixed(3);
        if (d.viralCtaOverlayText && d.viralCtaOverlayText.textContent !== vs.ctaText) {
          d.viralCtaOverlayText.textContent = vs.ctaText;
        }
      }
    }

    // 4. Preview-Only TikTok Safe Zone Guide (NEVER baked into video!)
    if (d.safeZoneOverlay) {
      const hideForExport = Boolean(CLS.state && CLS.state.isExportingVideo);
      d.safeZoneOverlay.classList.toggle('hidden', !vs.safeZoneVisible || hideForExport);
    }
  }

  function drawRoundedPill(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function wrapCanvasLines(ctx, text, maxW, maxLines) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    const lines = [];
    let cur = words[0];
    for (let i = 1; i < words.length; i++) {
      const next = cur + ' ' + words[i];
      if (ctx.measureText(next).width <= maxW) {
        cur = next;
      } else {
        lines.push(cur);
        cur = words[i];
        if (lines.length >= maxLines - 1) {
          const rest = words.slice(i + 1).join(' ');
          cur = rest ? (cur + ' ' + rest) : cur;
          break;
        }
      }
    }
    lines.push(cur);
    return lines.slice(0, maxLines);
  }

  // Draws Viral Hook Sticker, Closing CTA Pill, and Top Retention Bar directly into 1080p60 exported video!
  // Safe Zone guide is intentionally NEVER drawn into exported video.
  function drawExportOverlays(ctx, W, H, nowSec, accent, fontFamily) {
    if (!ctx) return;
    const vs = getViralOverlayState();
    const isLandscape = W > H;
    const safeAccent = accent || { hex: '#ff1e38', glow: 'rgba(255, 30, 56, 0.8)' };

    // 1. Top Retention Progress Bar
    if (vs.retentionBarEnabled) {
      ctx.save();
      const barH = Math.max(3, Math.round(H * 0.0055));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(0, 0, W, barH);

      const fillW = Math.max(2, W * vs.progress);
      const grad = ctx.createLinearGradient(0, 0, Math.max(10, fillW), 0);
      grad.addColorStop(0, safeAccent.hex);
      grad.addColorStop(0.65, '#facc15');
      grad.addColorStop(1, '#34d399');
      ctx.fillStyle = grad;
      ctx.shadowColor = safeAccent.glow || safeAccent.hex;
      ctx.shadowBlur = 10;
      ctx.fillRect(0, 0, fillW, barH);
      ctx.restore();
    }

    // 2. Viral Hook Sticker (Centered inside upper TikTok Safe Zone!)
    if (vs.hookAlpha > 0.02 && vs.hookText) {
      ctx.save();
      ctx.globalAlpha = vs.hookAlpha;
      const fontSize = isLandscape ? 14.5 : 13.5;
      ctx.font = '700 ' + fontSize + 'px Inter, sans-serif';
      const maxBoxW = isLandscape ? Math.min(W * 0.72, 420) : Math.min(W * 0.80, 312);
      const padX = 16;
      const padY = 9;
      const lines = wrapCanvasLines(ctx, vs.hookText, maxBoxW - padX * 2, 2);
      const lineH = fontSize * 1.32;
      const maxLineW = lines.reduce((acc, l) => Math.max(acc, ctx.measureText(l).width), 60);
      const boxW = Math.min(maxBoxW, maxLineW + padX * 2);
      const boxH = lines.length * lineH + padY * 2;
      const bx = (W - boxW) / 2;
      const by = isLandscape ? H * 0.075 : H * 0.125;

      drawRoundedPill(ctx, bx, by, boxW, boxH, 14);
      ctx.fillStyle = 'rgba(10, 12, 20, 0.86)';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 18;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = safeAccent.hex;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < lines.length; i++) {
        const ly = by + padY + lineH * (i + 0.5);
        ctx.fillText(lines[i], W / 2, ly, boxW - padX * 1.6);
      }
      ctx.restore();
    }

    // 3. Closing CTA Pill (Positioned above TikTok bottom 20% caption zone!)
    if (vs.ctaAlpha > 0.02 && vs.ctaText) {
      ctx.save();
      ctx.globalAlpha = vs.ctaAlpha;
      const fontSize = isLandscape ? 13.5 : 12.5;
      ctx.font = '700 ' + fontSize + 'px Inter, sans-serif';
      const maxBoxW = isLandscape ? Math.min(W * 0.72, 400) : Math.min(W * 0.78, 304);
      const padX = 15;
      const padY = 8;
      const lines = wrapCanvasLines(ctx, vs.ctaText, maxBoxW - padX * 2, 2);
      const lineH = fontSize * 1.3;
      const maxLineW = lines.reduce((acc, l) => Math.max(acc, ctx.measureText(l).width), 60);
      const boxW = Math.min(maxBoxW, maxLineW + padX * 2);
      const boxH = lines.length * lineH + padY * 2;
      const bx = (W - boxW) / 2;
      const by = (isLandscape ? H * 0.81 : H * 0.745) - boxH * 0.5;

      drawRoundedPill(ctx, bx, by, boxW, boxH, 999);
      const pillGrad = ctx.createLinearGradient(bx, by, bx + boxW, by + boxH);
      pillGrad.addColorStop(0, 'rgba(15, 23, 42, 0.90)');
      pillGrad.addColorStop(1, 'rgba(30, 14, 34, 0.90)');
      ctx.fillStyle = pillGrad;
      ctx.shadowColor = safeAccent.glow || 'rgba(255, 30, 56, 0.55)';
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = '#fef9c3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < lines.length; i++) {
        const ly = by + padY + lineH * (i + 0.5);
        ctx.fillText(lines[i], W / 2, ly, boxW - padX * 1.6);
      }
      ctx.restore();
    }
  }

  function applyViralChorusSlice(targetSec) {
    const state = CLS.state || {};
    const d = CLS.dom || {};
    const sourceVerses = (Array.isArray(state.rawSyncedVerses) && state.rawSyncedVerses.length > 0)
      ? state.rawSyncedVerses
      : (Array.isArray(state.syncedVerses) ? state.syncedVerses : []);

    let win = null;
    if (typeof CLS.findBestChorusWindow === 'function') {
      win = CLS.findBestChorusWindow(sourceVerses, state.audioAnalysis, targetSec);
    }
    const range = typeof CLS.getEffectiveAudioRange === 'function'
      ? CLS.getEffectiveAudioRange()
      : { durationSec: 180 };
    const dur = Math.max(10, range.durationSec || 180);

    let startSec = 0;
    let endSec = Math.min(dur, targetSec);
    if (win && isFinite(Number(win.startSec)) && isFinite(Number(win.endSec)) && win.endSec > win.startSec + 3) {
      startSec = Math.max(0, Number(win.startSec));
      endSec = Math.min(dur, startSec + targetSec);
    } else if (dur > targetSec + 10) {
      startSec = Math.round(dur * 0.25);
      endSec = Math.min(dur, startSec + targetSec);
    }

    // Force 9:16 vertical + fast intro pace for maximum TikTok retention!
    if (d.aspectRatioSelect && d.aspectRatioSelect.value !== '9:16') {
      d.aspectRatioSelect.value = '9:16';
      state.aspectRatio = '9:16';
    }
    if (d.introPaceSelect) {
      d.introPaceSelect.value = 'rapida';
      state.introPace = 'rapida';
    }
    if (typeof CLS.applyAudioRangeChange === 'function') {
      CLS.applyAudioRangeChange(startSec, endSec, false);
    }
    if (typeof CLS.applyVisualSettings === 'function') CLS.applyVisualSettings();
    if (typeof CLS.startPlayback === 'function') CLS.startPlayback(true);
    refreshScoreUI();

    const sTxt = CLS.formatMinuteInput ? CLS.formatMinuteInput(startSec) : (Math.round(startSec) + 's');
    const eTxt = CLS.formatMinuteInput ? CLS.formatMinuteInput(endSec) : (Math.round(endSec) + 's');
    if (CLS.showToast) {
      CLS.showToast(`🚀 Clip viral ${targetSec}s listo (${sTxt} → ${eTxt} • 9:16 + intro rápida)`);
    }
  }

  function copyToClipboard(text, okMsg) {
    if (!text) return;
    if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => CLS.showToast && CLS.showToast(okMsg))
        .catch(() => fallbackCopy(text, okMsg));
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      if (CLS.showToast) CLS.showToast(okMsg);
    } catch (e) {
      // Ignore clipboard failure
    }
  }

  function syncControlsFromState() {
    const d = CLS.dom || {};
    const state = CLS.state || {};
    if (d.viralHookToggle) d.viralHookToggle.checked = Boolean(state.viralHookEnabled);
    if (d.viralHookTextInput && state.viralHookText !== undefined) d.viralHookTextInput.value = state.viralHookText;
    if (d.viralHookDurationSelect && state.viralHookDuration !== undefined) d.viralHookDurationSelect.value = String(state.viralHookDuration);
    if (d.viralCtaToggle) d.viralCtaToggle.checked = Boolean(state.viralCtaEnabled);
    if (d.viralCtaTextInput && state.viralCtaText !== undefined) d.viralCtaTextInput.value = state.viralCtaText;
    if (d.viralRetentionBarToggle) d.viralRetentionBarToggle.checked = Boolean(state.viralRetentionBar);
    if (d.safeZoneToggle) d.safeZoneToggle.checked = Boolean(state.safeZoneVisible);
    if (d.viralVibeSelect && state.viralVibe) d.viralVibeSelect.value = state.viralVibe;
  }

  function init() {
    const d = CLS.dom || {};
    const state = CLS.state || {};

    syncControlsFromState();
    refreshCopyUI();
    refreshScoreUI();
    updateLiveOverlays();

    if (d.viralHookToggle) {
      d.viralHookToggle.addEventListener('change', () => {
        state.viralHookEnabled = d.viralHookToggle.checked;
        if (state.viralHookEnabled && d.viralHookTextInput && !d.viralHookTextInput.value.trim()) {
          d.viralHookTextInput.value = formatTemplateText(HOOK_TEMPLATES[state.viralVibe || 'dedicatoria']);
          state.viralHookText = d.viralHookTextInput.value;
        }
        updateLiveOverlays();
        refreshScoreUI();
        if (CLS.savePreferences) CLS.savePreferences();
      });
    }

    if (d.viralHookTextInput) {
      d.viralHookTextInput.addEventListener('input', () => {
        state.viralHookText = d.viralHookTextInput.value;
        if (state.viralHookText.trim() && !state.viralHookEnabled && d.viralHookToggle) {
          state.viralHookEnabled = true;
          d.viralHookToggle.checked = true;
        }
        updateLiveOverlays();
        refreshScoreUI();
        if (CLS.savePreferences) CLS.savePreferences();
      });
    }

    if (d.viralHookDurationSelect) {
      d.viralHookDurationSelect.addEventListener('change', () => {
        state.viralHookDuration = Number(d.viralHookDurationSelect.value);
        updateLiveOverlays();
        if (CLS.savePreferences) CLS.savePreferences();
      });
    }

    document.querySelectorAll('.viral-hook-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-hook-tpl') || 'dedicatoria';
        const txt = formatTemplateText(HOOK_TEMPLATES[key] || HOOK_TEMPLATES.dedicatoria);
        state.viralHookText = txt;
        state.viralHookEnabled = true;
        if (d.viralHookTextInput) d.viralHookTextInput.value = txt;
        if (d.viralHookToggle) d.viralHookToggle.checked = true;
        updateLiveOverlays();
        refreshScoreUI();
        if (CLS.savePreferences) CLS.savePreferences();
        if (CLS.showToast) CLS.showToast('🪝 Gancho inicial aplicado en pantalla');
      });
    });

    if (d.viralCtaToggle) {
      d.viralCtaToggle.addEventListener('change', () => {
        state.viralCtaEnabled = d.viralCtaToggle.checked;
        if (state.viralCtaEnabled && d.viralCtaTextInput && !d.viralCtaTextInput.value.trim()) {
          d.viralCtaTextInput.value = CTA_TEMPLATES.share;
          state.viralCtaText = d.viralCtaTextInput.value;
        }
        updateLiveOverlays();
        refreshScoreUI();
        if (CLS.savePreferences) CLS.savePreferences();
      });
    }

    if (d.viralCtaTextInput) {
      d.viralCtaTextInput.addEventListener('input', () => {
        state.viralCtaText = d.viralCtaTextInput.value;
        if (state.viralCtaText.trim() && !state.viralCtaEnabled && d.viralCtaToggle) {
          state.viralCtaEnabled = true;
          d.viralCtaToggle.checked = true;
        }
        updateLiveOverlays();
        refreshScoreUI();
        if (CLS.savePreferences) CLS.savePreferences();
      });
    }

    document.querySelectorAll('.viral-cta-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-cta-tpl') || 'share';
        const txt = CTA_TEMPLATES[key] || CTA_TEMPLATES.share;
        state.viralCtaText = txt;
        state.viralCtaEnabled = true;
        if (d.viralCtaTextInput) d.viralCtaTextInput.value = txt;
        if (d.viralCtaToggle) d.viralCtaToggle.checked = true;
        updateLiveOverlays();
        refreshScoreUI();
        if (CLS.savePreferences) CLS.savePreferences();
        if (CLS.showToast) CLS.showToast('💬 CTA final activado para el cierre del video');
      });
    });

    if (d.viralRetentionBarToggle) {
      d.viralRetentionBarToggle.addEventListener('change', () => {
        state.viralRetentionBar = d.viralRetentionBarToggle.checked;
        updateLiveOverlays();
        refreshScoreUI();
        if (CLS.savePreferences) CLS.savePreferences();
      });
    }

    if (d.safeZoneToggle) {
      d.safeZoneToggle.addEventListener('change', () => {
        state.safeZoneVisible = d.safeZoneToggle.checked;
        updateLiveOverlays();
        if (CLS.showToast) {
          CLS.showToast(
            state.safeZoneVisible
              ? '🛡️ Guía Safe Zone TikTok visible (solo vista previa — no sale al exportar)'
              : 'Guía Safe Zone oculta'
          );
        }
      });
    }

    if (d.viralClip15Btn) d.viralClip15Btn.addEventListener('click', () => applyViralChorusSlice(15));
    if (d.viralClip22Btn) d.viralClip22Btn.addEventListener('click', () => applyViralChorusSlice(22));

    if (d.viralVibeSelect) {
      d.viralVibeSelect.addEventListener('change', () => {
        state.viralVibe = d.viralVibeSelect.value || 'dedicatoria';
        refreshCopyUI();
        if (CLS.savePreferences) CLS.savePreferences();
      });
    }

    if (d.viralRegenCopyBtn) {
      d.viralRegenCopyBtn.addEventListener('click', () => {
        copyVariantIdx = (copyVariantIdx + 1) % 3;
        refreshCopyUI();
        if (CLS.showToast) CLS.showToast('🔄 Nueva variante de copy y comentario generada');
      });
    }

    if (d.viralCopyCaptionBtn) {
      d.viralCopyCaptionBtn.addEventListener('click', () => {
        const txt = (d.viralCaptionOutput && d.viralCaptionOutput.value) || '';
        copyToClipboard(txt, '📋 Descripción + Hashtags copiados para TikTok');
      });
    }

    if (d.viralCopyCommentBtn) {
      d.viralCopyCommentBtn.addEventListener('click', () => {
        const txt = (d.viralPinnedCommentOutput && d.viralPinnedCommentOutput.value) || '';
        copyToClipboard(txt, '📋 1er Comentario Fijado copiado');
      });
    }
  }

  CLS.viral = {
    HOOK_TEMPLATES,
    CTA_TEMPLATES,
    init,
    formatTemplateText,
    generateViralCopyPack,
    computeViralScore,
    getViralOverlayState,
    refreshScoreUI,
    refreshCopyUI,
    updateLiveOverlays,
    drawExportOverlays,
    applyViralChorusSlice
  };
})();
