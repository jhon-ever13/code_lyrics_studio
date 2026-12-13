(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  // --- REAL-TIME WEB AUDIO ANALYSER ---
  function ensureAudioGraph() {
    const d = CLS.dom;
    const state = CLS.state;
    if (!state.audioUrl || !state.audioCanMixInExport) return null;

    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!state.audioCtx) state.audioCtx = new Ctx();
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();

      if (!state.audioSourceNode) {
        state.audioSourceNode = state.audioCtx.createMediaElementSource(d.songAudio);
        state.audioAnalyser = state.audioCtx.createAnalyser();
        state.audioAnalyser.fftSize = 64;
        state.audioAnalyser.smoothingTimeConstant = 0.78;
        state.audioDestNode = state.audioCtx.createMediaStreamDestination();

        state.audioSourceNode.connect(state.audioAnalyser);
        state.audioAnalyser.connect(state.audioDestNode);
        state.audioAnalyser.connect(state.audioCtx.destination);
      }
      return state.audioAnalyser;
    } catch (e) {
      return null;
    }
  }

  function sampleAudioSpectrum(tSec) {
    const d = CLS.dom;
    const state = CLS.state;
    const bars = new Array(12).fill(0.18);
    let bass = 0;

    if (state.isPlaying && state.audioUrl && state.audioCanMixInExport && !d.songAudio.paused) {
      const analyser = ensureAudioGraph();
      if (analyser) {
        if (!state._freqBuf || state._freqBuf.length !== analyser.frequencyBinCount) {
          state._freqBuf = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(state._freqBuf);
        const buf = state._freqBuf;
        // Bass = average of lowest 4 bins
        bass = ((buf[0] + buf[1] + buf[2] + buf[3]) / (4 * 255));
        for (let i = 0; i < 12; i++) {
          const binIdx = Math.min(buf.length - 1, Math.floor(i * 1.6));
          bars[i] = Math.max(0.12, buf[binIdx] / 255);
        }
        state.liveAudioBass = bass;
        state.liveEqBars = bars;
        return { bass, bars };
      }
    }

    // Smooth fallback if playing without local/CORS audio
    if (state.isPlaying) {
      bass = 0.28 + 0.22 * Math.abs(Math.sin(tSec * 3.1));
      for (let i = 0; i < 12; i++) {
        const wave = Math.abs(Math.sin(tSec * (4.2 + (i % 4) * 1.15) + i * 0.85));
        const pulse = Math.abs(Math.cos(tSec * 2.6 + i * 1.4));
        bars[i] = Math.max(0.15, wave * 0.65 + pulse * 0.35);
      }
    } else {
      for (let i = 0; i < 12; i++) {
        bars[i] = 0.12 + 0.18 * Math.abs(Math.sin(tSec * 1.6 + i * 0.6));
      }
    }

    state.liveAudioBass = bass;
    state.liveEqBars = bars;
    return { bass, bars };
  }

  // --- LIVE DYNAMIC BACKGROUNDS ENGINE (Aurora, Synthwave 3D, Nebula, Liquid Equalizer) ---
  function isDynamicBg(key) {
    return key === 'dyn-aurora' || key === 'dyn-synthwave' || key === 'dyn-nebula' || key === 'dyn-equalizer';
  }

  function drawDynamicBackground(ctx, W, H, bgKey, tSec, accentHex, bass, eqBars) {
    if (!ctx) return;
    const b = Math.max(0, Math.min(1, bass || 0));
    const bars = Array.isArray(eqBars) && eqBars.length > 0 ? eqBars : new Array(12).fill(0.25);
    ctx.save();

    if (bgKey === 'dyn-aurora') {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#040b16');
      sky.addColorStop(0.55, '#071422');
      sky.addColorStop(1, '#04050c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      const ribbons = [
        { c1: 'rgba(16, 185, 129, 0.34)', c2: 'rgba(56, 189, 248, 0.0)', yBase: 0.24, amp: 0.09, speed: 0.55, phase: 0.0 },
        { c1: 'rgba(139, 92, 246, 0.32)', c2: 'rgba(236, 72, 153, 0.0)', yBase: 0.42, amp: 0.11, speed: 0.42, phase: 2.1 },
        { c1: 'rgba(56, 189, 248, 0.26)', c2: 'rgba(16, 185, 129, 0.0)', yBase: 0.62, amp: 0.08, speed: 0.65, phase: 4.0 }
      ];
      ctx.globalCompositeOperation = 'screen';
      ribbons.forEach((rb, idx) => {
        const yCenter = H * rb.yBase + Math.sin(tSec * rb.speed + rb.phase) * H * 0.04;
        const bandH = H * (0.28 + b * 0.10);
        const grad = ctx.createLinearGradient(0, yCenter - bandH * 0.5, 0, yCenter + bandH * 0.5);
        grad.addColorStop(0, rb.c2);
        grad.addColorStop(0.5, rb.c1);
        grad.addColorStop(1, rb.c2);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, yCenter + bandH);
        for (let x = 0; x <= W; x += W / 16) {
          const nx = x / W;
          const wy = yCenter + Math.sin(nx * 4.5 + tSec * rb.speed + rb.phase) * H * rb.amp * (1 + b * 0.45)
            + Math.cos(nx * 2.2 - tSec * (rb.speed * 0.7) + idx) * H * 0.035;
          ctx.lineTo(x, wy - bandH * 0.45);
        }
        ctx.lineTo(W, yCenter + bandH);
        ctx.closePath();
        ctx.fill();
      });

      // Accent nebula shimmer
      const aura = ctx.createRadialGradient(
        W * (0.5 + Math.sin(tSec * 0.32) * 0.22),
        H * (0.35 + Math.cos(tSec * 0.27) * 0.15),
        10,
        W * 0.5,
        H * 0.4,
        W * (0.72 + b * 0.2)
      );
      aura.addColorStop(0, accentHex);
      aura.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.16 + b * 0.16;
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, W, H);
    } else if (bgKey === 'dyn-synthwave') {
      const horizonY = H * 0.56;
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
      sky.addColorStop(0, '#090418');
      sky.addColorStop(0.55, '#1f083a');
      sky.addColorStop(1, '#4c1049');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, horizonY);

      const ground = ctx.createLinearGradient(0, horizonY, 0, H);
      ground.addColorStop(0, '#19062b');
      ground.addColorStop(1, '#06030d');
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizonY, W, H - horizonY);

      // Pulsing Retro Sun Orb
      const sunR = W * (0.24 + b * 0.035);
      const sunY = horizonY - sunR * 0.35;
      const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
      sunGrad.addColorStop(0, '#fde047');
      sunGrad.addColorStop(0.45, '#fb7185');
      sunGrad.addColorStop(1, accentHex);
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, sunY, sunR, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = sunGrad;
      ctx.fillRect(W / 2 - sunR, sunY - sunR, sunR * 2, sunR * 2);
      ctx.fillStyle = '#1f083a';
      for (let s = 0; s < 7; s++) {
        const sy = sunY + sunR * 0.05 + s * (sunR * 0.13);
        ctx.fillRect(W / 2 - sunR, sy, sunR * 2, 1.5 + s * 1.1);
      }
      ctx.restore();

      // Horizon glow
      const hGlow = ctx.createRadialGradient(W / 2, horizonY, 10, W / 2, horizonY, W * 0.68);
      hGlow.addColorStop(0, accentHex);
      hGlow.addColorStop(1, 'transparent');
      ctx.save();
      ctx.globalAlpha = 0.35 + b * 0.25;
      ctx.fillStyle = hGlow;
      ctx.fillRect(0, horizonY - H * 0.2, W, H * 0.4);
      ctx.restore();

      // Endless 3D Perspective Neon Grid
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, W, H - horizonY);
      ctx.clip();
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = Math.max(1, W / 420);
      ctx.globalAlpha = 0.48 + b * 0.28;

      const cols = 12;
      for (let c = -cols; c <= cols; c++) {
        ctx.beginPath();
        ctx.moveTo(W / 2 + c * (W * 0.05), horizonY);
        ctx.lineTo(W / 2 + c * (W * 0.42), H);
        ctx.stroke();
      }
      const scrollPhase = (tSec * 0.85) % 1;
      for (let r = 0; r < 14; r++) {
        const frac = (r + scrollPhase) / 14;
        const y = horizonY + Math.pow(frac, 2.15) * (H - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.restore();
    } else if (bgKey === 'dyn-nebula') {
      ctx.fillStyle = '#04060f';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'screen';

      const clouds = [
        { x: 0.32 + Math.sin(tSec * 0.34) * 0.18, y: 0.30 + Math.cos(tSec * 0.29) * 0.14, r: 0.56, color: 'rgba(0, 229, 255, 0.26)' },
        { x: 0.68 + Math.cos(tSec * 0.26) * 0.18, y: 0.64 + Math.sin(tSec * 0.31) * 0.15, r: 0.62, color: 'rgba(192, 132, 252, 0.26)' },
        { x: 0.50 + Math.sin(tSec * 0.45) * 0.12, y: 0.48 + Math.cos(tSec * 0.40) * 0.10, r: 0.46 + b * 0.14, color: accentHex }
      ];
      clouds.forEach((cl, i) => {
        const g = ctx.createRadialGradient(cl.x * W, cl.y * H, 8, cl.x * W, cl.y * H, cl.r * W);
        g.addColorStop(0, cl.color);
        g.addColorStop(1, 'transparent');
        ctx.globalAlpha = i === 2 ? (0.22 + b * 0.25) : 0.85;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      });

      // Orbiting Neon Reactor Rings
      ctx.globalAlpha = 0.24 + b * 0.26;
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = Math.max(1.2, W / 360);
      for (let k = 0; k < 3; k++) {
        ctx.save();
        ctx.translate(W / 2, H * 0.5);
        ctx.rotate(tSec * (0.22 + k * 0.12) * (k % 2 === 0 ? 1 : -1));
        ctx.scale(1, 0.42 + k * 0.12);
        ctx.beginPath();
        ctx.arc(0, 0, W * (0.26 + k * 0.12 + b * 0.04), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (bgKey === 'dyn-equalizer') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#090710');
      bg.addColorStop(0.5, '#130816');
      bg.addColorStop(1, '#05060b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Ambient Bass Orb
      const orb = ctx.createRadialGradient(W / 2, H / 2, 12, W / 2, H / 2, W * (0.62 + b * 0.26));
      orb.addColorStop(0, accentHex);
      orb.addColorStop(1, 'transparent');
      ctx.save();
      ctx.globalAlpha = 0.20 + b * 0.28;
      ctx.fillStyle = orb;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      // Mirrored Liquid Audio Spectrum Waveforms
      const midY = H * 0.52;
      const drawWave = (flip, alpha, ampScale) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(0, midY);
        const steps = 28;
        for (let i = 0; i <= steps; i++) {
          const frac = i / steps;
          const x = frac * W;
          const barIdx = Math.min(bars.length - 1, Math.floor(Math.abs(frac - 0.5) * 2 * bars.length));
          const level = bars[barIdx] || 0.2;
          const ripple = Math.sin(frac * 9 + tSec * 3.4 * flip) * 0.25 + 0.75;
          const dy = level * ripple * H * ampScale * (0.65 + b * 0.85) * flip;
          ctx.lineTo(x, midY + dy);
        }
        ctx.lineTo(W, midY);
        ctx.closePath();
        ctx.fillStyle = accentHex;
        ctx.fill();
        ctx.restore();
      };
      ctx.globalCompositeOperation = 'screen';
      drawWave(-1, 0.26, 0.22);
      drawWave(1, 0.22, 0.20);
      drawWave(-1, 0.14, 0.34);
      drawWave(1, 0.12, 0.30);
    }
    ctx.restore();
  }

  // --- CINEMATIC MULTI-STYLE PARTICLES ENGINE (Normalized 0..1 coords + depth Z for crisp 540p & 1080p) ---
  const PARTICLE_COUNT = 54;
  const CODE_GLYPHS = ['0', '1', '{', '}', '<', '>', ';', 'λ', 'fn', '=>', '[]', '::'];
  const particles = Array.from({ length: PARTICLE_COUNT }, (_, idx) => {
    const z = 0.25 + Math.random() * 0.75; // 0.25 = distant background, 1.0 = foreground bokeh
    return {
      x: Math.random(),
      y: Math.random(),
      z,
      r: (1.0 + Math.random() * 2.8) * (0.6 + z * 0.9),
      vy: (0.012 + Math.random() * 0.032) * (0.55 + z * 0.8),
      vx: (Math.random() - 0.5) * 0.016,
      alpha: (0.16 + Math.random() * 0.50) * (0.5 + z * 0.5),
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 1.4 + Math.random() * 3.2,
      glyph: CODE_GLYPHS[idx % CODE_GLYPHS.length],
      isBokeh: idx % 5 === 0
    };
  });

  function stepParticles(dt, bass, styleKey) {
    const style = styleKey || 'bokeh';
    const boost = 1 + (bass || 0) * (style === 'embers' ? 2.6 : 1.75);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (style === 'rain') {
        p.y += (0.28 + p.z * 0.42) * dt * (1 + (bass || 0) * 0.55);
        p.x -= (0.045 + p.z * 0.03) * dt;
        if (p.y > 1.08) {
          p.y = -0.06;
          p.x = Math.random() * 1.15;
        }
        if (p.x < -0.06) p.x = 1.06;
      } else if (style === 'snow') {
        p.y += (0.025 + p.z * 0.045) * dt * (1 + (bass || 0) * 0.4);
        p.x += (Math.sin(p.phase + p.y * 9) * 0.018 + p.vx * 0.4) * dt;
        if (p.y > 1.05) {
          p.y = -0.04;
          p.x = Math.random();
        }
        if (p.x < -0.04) p.x = 1.04;
        if (p.x > 1.04) p.x = -0.04;
      } else if (style === 'matrix') {
        p.y += (0.055 + p.z * 0.085) * dt * (1 + (bass || 0) * 0.8);
        if (p.y > 1.06) {
          p.y = -0.05;
          p.x = Math.random();
        }
      } else if (style === 'embers') {
        p.y -= (p.vy * 1.65) * dt * boost;
        p.x += (Math.sin(p.phase + p.y * 14) * 0.024 + p.vx * 1.2) * dt * boost;
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = Math.random();
        }
        if (p.x < -0.04) p.x = 1.04;
        if (p.x > 1.04) p.x = -0.04;
      } else if (style === 'hearts') {
        p.y -= (p.vy * 1.15) * dt * (1 + (bass || 0) * 1.45);
        p.x += Math.sin(p.phase + p.y * 8) * 0.015 * dt;
        if (p.y < -0.06) {
          p.y = 1.06;
          p.x = Math.random();
        }
        if (p.x < -0.04) p.x = 1.04;
        if (p.x > 1.04) p.x = -0.04;
      } else {
        // bokeh + starlight dust
        p.y -= p.vy * dt * boost;
        p.x += (p.vx + Math.sin(p.phase + p.y * 6) * 0.007) * dt;
        if (p.y < -0.06) {
          p.y = 1.06;
          p.x = Math.random();
        }
        if (p.x < -0.06) p.x = 1.06;
        if (p.x > 1.06) p.x = -0.06;
      }
    }
  }

  function drawParticlesOnContext(ctx, W, H, accentHex, bass, tSec, styleKey) {
    if (!ctx) return;
    const d = CLS.dom || {};
    const style = styleKey || (d.particleStyleSelect && d.particleStyleSelect.value) || 'bokeh';
    const now = typeof tSec === 'number' ? tSec : performance.now() * 0.001;
    const scaleFactor = W / 540;
    const b = Math.max(0, Math.min(1, bass || 0));
    const glowBoost = 1 + b * 0.65;

    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const px = p.x * W;
      const py = p.y * H;
      const twinkle = 0.62 + 0.38 * Math.sin(now * p.twinkleSpeed + p.phase);

      if (style === 'rain') {
        const len = (14 + p.z * 26) * scaleFactor * (1 + b * 0.35);
        ctx.strokeStyle = i % 3 === 0 ? accentHex : 'rgba(186, 230, 253, 0.85)';
        ctx.lineWidth = (0.7 + p.z * 0.9) * scaleFactor;
        ctx.globalAlpha = Math.min(0.8, p.alpha * 0.85 * glowBoost);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - len * 0.16, py + len);
        ctx.stroke();
      } else if (style === 'matrix') {
        ctx.font = '600 ' + Math.round((8.5 + p.z * 6.5) * scaleFactor) + 'px "JetBrains Mono", monospace';
        ctx.fillStyle = i % 4 === 0 ? accentHex : '#4ade80';
        ctx.globalAlpha = Math.min(0.68, p.alpha * 0.72 * twinkle * glowBoost);
        ctx.shadowColor = i % 4 === 0 ? accentHex : '#22c55e';
        ctx.shadowBlur = 7 * scaleFactor;
        ctx.fillText(p.glyph, px, py);
      } else if (style === 'embers') {
        const pr = p.r * 0.85 * scaleFactor * glowBoost;
        const emberCol = i % 3 === 0 ? '#facc15' : i % 3 === 1 ? '#fb923c' : accentHex;
        ctx.strokeStyle = emberCol;
        ctx.lineWidth = Math.max(1, pr * 0.7);
        ctx.globalAlpha = Math.min(0.92, p.alpha * twinkle * glowBoost);
        ctx.shadowColor = emberCol;
        ctx.shadowBlur = 10 * scaleFactor;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - p.vx * 180 * scaleFactor, py + (6 + p.z * 10) * scaleFactor);
        ctx.stroke();
        ctx.fillStyle = '#fff7ed';
        ctx.beginPath();
        ctx.arc(px, py, pr * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'hearts') {
        const size = (8 + p.z * 11) * scaleFactor * (0.92 + b * 0.28);
        const sym = i % 3 === 0 ? '♡' : (i % 5 === 0 ? '✦' : '♥');
        const col = i % 3 === 0 ? '#fbcfe8' : (i % 5 === 0 ? '#fde68a' : '#ff4d88');
        ctx.font = '700 ' + Math.round(size) + 'px Inter, sans-serif';
        ctx.fillStyle = col;
        ctx.globalAlpha = Math.min(0.86, p.alpha * twinkle * glowBoost);
        ctx.shadowColor = '#ff4d88';
        ctx.shadowBlur = 11 * scaleFactor;
        ctx.fillText(sym, px, py);
      } else if (style === 'snow') {
        const pr = p.r * 1.15 * scaleFactor * (0.9 + b * 0.2);
        const grad = ctx.createRadialGradient(px, py, 0, px, py, pr * 2.1);
        grad.addColorStop(0, 'rgba(255,255,255,0.95)');
        grad.addColorStop(0.5, i % 4 === 0 ? accentHex : 'rgba(224,242,254,0.45)');
        grad.addColorStop(1, 'transparent');
        ctx.globalAlpha = Math.min(0.88, p.alpha * twinkle);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, pr * 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // bokeh + twinkling starlight dust (default)
        if (p.isBokeh) {
          const orbR = (8 + p.z * 18) * scaleFactor * (1 + b * 0.32);
          const grad = ctx.createRadialGradient(px, py, 0, px, py, orbR);
          grad.addColorStop(0, i % 2 === 0 ? accentHex : '#ffffff');
          grad.addColorStop(0.45, i % 2 === 0 ? accentHex : 'rgba(255,255,255,0.28)');
          grad.addColorStop(1, 'transparent');
          ctx.globalAlpha = Math.min(0.32, p.alpha * 0.38 * twinkle * glowBoost);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, orbR, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const pr = p.r * 0.78 * scaleFactor * glowBoost;
          ctx.globalAlpha = Math.min(0.90, p.alpha * twinkle * glowBoost);
          ctx.fillStyle = i % 3 === 0 ? accentHex : '#ffffff';
          ctx.shadowColor = accentHex;
          ctx.shadowBlur = 9 * scaleFactor;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
          // Subtle 4-point star glint on bright foreground particles
          if (p.z > 0.78 && twinkle > 0.82) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 0.7 * scaleFactor;
            const arm = pr * 3.1;
            ctx.beginPath();
            ctx.moveTo(px - arm, py); ctx.lineTo(px + arm, py);
            ctx.moveTo(px, py - arm); ctx.lineTo(px, py + arm);
            ctx.stroke();
          }
        }
      }
    }
    ctx.restore();
  }

  // --- DEDICATED ROMANTIC LOVE MODE ATMOSPHERE (Floating Luminous Hearts + Rose Aura) ---
  const loveHearts = Array.from({ length: 18 }, (_, i) => ({
    x: (i / 18) + (Math.random() * 0.05),
    y: Math.random(),
    z: 0.35 + Math.random() * 0.65,
    vy: 0.018 + Math.random() * 0.026,
    phase: Math.random() * Math.PI * 2,
    sym: i % 4 === 0 ? '✦' : (i % 3 === 0 ? '♡' : '♥'),
    col: i % 4 === 0 ? '#fde68a' : (i % 3 === 0 ? '#fbcfe8' : '#ff4d88')
  }));

  function stepLoveAtmosphere(dt, bass) {
    const boost = 1 + (bass || 0) * 1.3;
    for (let i = 0; i < loveHearts.length; i++) {
      const h = loveHearts[i];
      h.y -= h.vy * dt * boost;
      h.x += Math.sin(h.phase + h.y * 7.5) * 0.014 * dt;
      if (h.y < -0.06) {
        h.y = 1.06;
        h.x = Math.random();
      }
      if (h.x < -0.04) h.x = 1.04;
      if (h.x > 1.04) h.x = -0.04;
    }
  }

  function drawLoveAtmosphereOnContext(ctx, W, H, tSec, bass) {
    if (!ctx) return;
    const b = Math.max(0, Math.min(1, bass || 0));
    const scaleFactor = W / 540;
    ctx.save();

    // Warm rose-velvet breathing glow behind the window
    const roseAura = ctx.createRadialGradient(W * 0.5, H * 0.48, 20, W * 0.5, H * 0.48, W * (0.68 + b * 0.16));
    roseAura.addColorStop(0, 'rgba(255, 77, 136, 0.24)');
    roseAura.addColorStop(0.55, 'rgba(244, 114, 182, 0.09)');
    roseAura.addColorStop(1, 'transparent');
    ctx.fillStyle = roseAura;
    ctx.fillRect(0, 0, W, H);

    // Soft floating luminous hearts & rose-gold sparkles
    for (let i = 0; i < loveHearts.length; i++) {
      const h = loveHearts[i];
      const hx = h.x * W;
      const hy = h.y * H;
      const pulse = 0.65 + 0.35 * Math.sin(tSec * 2.4 + h.phase);
      const sz = (9 + h.z * 11) * scaleFactor * (1 + b * 0.22);
      ctx.font = '700 ' + Math.round(sz) + 'px Inter, sans-serif';
      ctx.fillStyle = h.col;
      ctx.globalAlpha = (0.24 + h.z * 0.42) * pulse;
      ctx.shadowColor = '#ff4d88';
      ctx.shadowBlur = 12 * scaleFactor;
      ctx.fillText(h.sym, hx, hy);
    }
    ctx.restore();
  }

  // --- BEAT DROP SHOCKWAVE RINGS ENGINE ---
  const shockwaves = [];
  let lastShockTime = -1;

  function stepShockwaves(tSec, dt, bass, enabled, accentHex) {
    if (enabled && bass > 0.36 && (tSec - lastShockTime) > 0.32) {
      lastShockTime = tSec;
      shockwaves.push({
        progress: 0,
        speed: 1.35 + bass * 0.65,
        color: accentHex,
        intensity: Math.min(1, 0.55 + bass * 0.6)
      });
      if (shockwaves.length > 6) shockwaves.shift();
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      shockwaves[i].progress += shockwaves[i].speed * dt;
      if (shockwaves[i].progress >= 1) shockwaves.splice(i, 1);
    }
  }

  function drawShockwavesOnContext(ctx, W, H, accentHex) {
    if (!ctx || shockwaves.length === 0) return;
    const maxR = Math.max(W, H) * 0.62;
    const scaleFactor = W / 540;
    ctx.save();
    for (let i = 0; i < shockwaves.length; i++) {
      const sw = shockwaves[i];
      const eased = 1 - Math.pow(1 - sw.progress, 2.4);
      const r = 42 * scaleFactor + eased * maxR;
      const alpha = (1 - sw.progress) * 0.65 * sw.intensity;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color || accentHex;
      ctx.lineWidth = Math.max(1.5, (5.5 * (1 - sw.progress)) * scaleFactor);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.shadowColor = sw.color || accentHex;
      ctx.shadowBlur = 18 * scaleFactor;
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderLiveFxCanvas(tSec, dt) {
    const d = CLS.dom;
    const state = CLS.state;
    if (!d.fxCanvas) return;

    const particlesEnabled = !d.particlesToggle || d.particlesToggle.checked;
    const bgKey = (d.bgSelect && d.bgSelect.value) || '';
    const hasCustomMedia = Boolean(state.customBgUrl || state.aiGeneratedVideoUrl);
    const useDynBg = !hasCustomMedia && isDynamicBg(bgKey);
    const W = d.fxCanvas.width;
    const H = d.fxCanvas.height;
    const ctx = d.fxCanvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, W, H);

    const accent = (CLS.ACCENTS[d.accentSelect.value] || CLS.ACCENTS.red).hex;
    const bass = state.liveAudioBass || 0;
    const safeDt = Math.min(0.05, Math.max(0.008, dt));

    if (useDynBg) {
      drawDynamicBackground(ctx, W, H, bgKey, tSec, accent, bass, state.liveEqBars);
    }

    // Beat-reactive shockwave rings when 💥 Beat Drop is ON
    stepShockwaves(tSec, safeDt, bass, Boolean(state.bassPulse && state.isPlaying), accent);
    drawShockwavesOnContext(ctx, W, H, accent);

    // Romantic floating hearts atmosphere automatically active in 💘 Love mode
    if (state.displayMode === 'love') {
      stepLoveAtmosphere(safeDt, bass);
      drawLoveAtmosphereOnContext(ctx, W, H, tSec, bass);
    }

    // Beat-reactive pulse on static photo/setup backgrounds when "Pulso al Ritmo (Bass)" is chosen
    if (!useDynBg && d.bgMotionSelect && d.bgMotionSelect.value === 'beat' && d.bgImage && !d.bgImage.classList.contains('hidden')) {
      const s = 1.08 + bass * 0.11;
      const br = 0.56 + bass * 0.24;
      d.bgImage.style.transform = 'scale(' + s.toFixed(4) + ')';
      d.bgImage.style.filter = 'blur(var(--bg-blur)) brightness(' + br.toFixed(2) + ') saturate(' + (1.16 + bass * 0.35).toFixed(2) + ')';
    } else if (d.bgImage && d.bgImage.style.transform) {
      d.bgImage.style.transform = '';
      d.bgImage.style.filter = '';
    }

    if (!particlesEnabled) return;

    const styleKey = (d.particleStyleSelect && d.particleStyleSelect.value) || 'bokeh';
    stepParticles(safeDt, bass, styleKey);
    drawParticlesOnContext(ctx, W, H, accent, bass, tSec, styleKey);
  }

  CLS.ensureAudioGraph = ensureAudioGraph;
  CLS.sampleAudioSpectrum = sampleAudioSpectrum;
  CLS.isDynamicBg = isDynamicBg;
  CLS.drawDynamicBackground = drawDynamicBackground;
  CLS.drawLoveAtmosphereOnContext = drawLoveAtmosphereOnContext;
  CLS.drawShockwavesOnContext = drawShockwavesOnContext;
  CLS.drawParticlesOnContext = drawParticlesOnContext;
  CLS.renderLiveFxCanvas = renderLiveFxCanvas;
})();
