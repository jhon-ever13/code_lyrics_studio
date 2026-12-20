(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  // --- DETERMINISTIC SEEDED RANDOM FOR CONSISTENT 3D TREE & SNOW GEOMETRY ---
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function easeOutCubic(x) {
    const t = Math.max(0, Math.min(1, x));
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutBack(x) {
    const t = Math.max(0, Math.min(1, x));
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  // --- PRE-BAKED PROCEDURAL PINE BOUGH & FRONT-FROND SPRITES (PHOTOREALISTIC SPIKY NEEDLES) ---
  let pineSideSprites = null;
  let pineFrontSprites = null;

  const PINE_PALETTES = [
    // 0: Deep interior shadow pine
    ['#04180e', '#072416', '#0b321e', '#114128'],
    // 1: Lush mid emerald spruce
    ['#082918', '#0e4026', '#165734', '#206e42'],
    // 2: Lit outer forest pine with crisp spruce tips
    ['#0d3b22', '#175a35', '#237345', '#348c59'],
    // 3: Warm golden fairy-light kissed pine bough
    ['#10381e', '#1e5730', '#33723b', '#6d8a3d']
  ];

  // Outward-sweeping side pine bough (always lit from top; flipped via scale(-1,1) for left flank)
  function buildSideBoughSprite(variant) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas');
    c.width = 120;
    c.height = 84;
    const g = c.getContext && c.getContext('2d');
    if (!g) return null;

    const rng = mulberry32(9001 + variant * 1337);
    const pal = PINE_PALETTES[variant] || PINE_PALETTES[1];

    // Soft organic shadow cushion behind needles so silhouette is lush & dense
    const backGrad = g.createRadialGradient(58, 44, 6, 58, 44, 46);
    backGrad.addColorStop(0, pal[0]);
    backGrad.addColorStop(0.72, 'rgba(6, 26, 16, 0.58)');
    backGrad.addColorStop(1, 'rgba(6, 26, 16, 0)');
    g.fillStyle = backGrad;
    g.beginPath();
    g.ellipse(58, 44, 46, 24, 0.08, 0, Math.PI * 2);
    g.fill();

    const stems = [
      { x0: 12, y0: 38, x1: 104, y1: 48, count: 56 },
      { x0: 24, y0: 39, x1: 86, y1: 22, count: 32 },
      { x0: 28, y0: 42, x1: 88, y1: 65, count: 30 }
    ];

    g.strokeStyle = '#2d1c10';
    g.lineWidth = 2.0;
    g.lineCap = 'round';
    for (let s = 0; s < stems.length; s++) {
      g.beginPath();
      g.moveTo(stems[s].x0, stems[s].y0);
      g.lineTo(stems[s].x1, stems[s].y1);
      g.stroke();
    }

    for (let s = 0; s < stems.length; s++) {
      const st = stems[s];
      const baseAng = Math.atan2(st.y1 - st.y0, st.x1 - st.x0);
      for (let i = 0; i < st.count; i++) {
        const u = 0.06 + (i / st.count) * 0.94;
        const bx = st.x0 + (st.x1 - st.x0) * u;
        const by = st.y0 + (st.y1 - st.y0) * u;
        const side = i % 2 === 0 ? 1 : -1;
        const spread = (0.34 + rng() * 0.72) * side;
        const nAng = baseAng + spread;
        const nLen = (11 + rng() * 14) * (1.14 - u * 0.34);

        // Top-facing needles slightly brighter than underside needles
        const topBoost = side < 0 ? 0.22 : 0;
        const colIdx = Math.min(pal.length - 1, Math.floor((u * 0.55 + rng() * 0.45 + topBoost) * pal.length));
        g.strokeStyle = pal[colIdx];
        g.lineWidth = 1.1 + rng() * 0.95;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx + Math.cos(nAng) * nLen, by + Math.sin(nAng) * nLen);
        g.stroke();

        if (variant >= 2 && side < 0 && u > 0.45 && rng() > 0.62) {
          g.strokeStyle = variant === 3 ? 'rgba(254, 240, 138, 0.36)' : 'rgba(167, 243, 208, 0.22)';
          g.lineWidth = 0.9;
          g.beginPath();
          g.moveTo(bx + Math.cos(nAng) * nLen * 0.55, by + Math.sin(nAng) * nLen * 0.55);
          g.lineTo(bx + Math.cos(nAng) * nLen, by + Math.sin(nAng) * nLen);
          g.stroke();
        }
      }
    }
    return c;
  }

  // Front-facing symmetric 3D spruce fan tuft (so center-front branches spread wide & lush, never hanging vertically)
  function buildFrontFrondSprite(variant) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas');
    c.width = 116;
    c.height = 76;
    const g = c.getContext && c.getContext('2d');
    if (!g) return null;

    const rng = mulberry32(4201 + variant * 997);
    const pal = PINE_PALETTES[variant] || PINE_PALETTES[1];

    const backGrad = g.createRadialGradient(58, 38, 6, 58, 38, 46);
    backGrad.addColorStop(0, pal[0]);
    backGrad.addColorStop(0.70, 'rgba(6, 26, 16, 0.55)');
    backGrad.addColorStop(1, 'rgba(6, 26, 16, 0)');
    g.fillStyle = backGrad;
    g.beginPath();
    g.ellipse(58, 38, 46, 26, 0, 0, Math.PI * 2);
    g.fill();

    // 5 radiating spruce fan shoots spraying left, down-left, down-center, down-right, right
    const shoots = [
      { x1: 14, y1: 36, count: 24 },
      { x1: 28, y1: 58, count: 24 },
      { x1: 58, y1: 64, count: 26 },
      { x1: 88, y1: 58, count: 24 },
      { x1: 102, y1: 36, count: 24 }
    ];
    g.lineCap = 'round';
    for (let s = 0; s < shoots.length; s++) {
      const sh = shoots[s];
      const baseAng = Math.atan2(sh.y1 - 24, sh.x1 - 58);
      for (let i = 0; i < sh.count; i++) {
        const u = 0.12 + (i / sh.count) * 0.88;
        const bx = 58 + (sh.x1 - 58) * u;
        const by = 24 + (sh.y1 - 24) * u;
        const side = i % 2 === 0 ? 1 : -1;
        const nAng = baseAng + (0.36 + rng() * 0.65) * side;
        const nLen = (9 + rng() * 12) * (1.1 - u * 0.25);
        const colIdx = Math.min(pal.length - 1, Math.floor((u * 0.6 + rng() * 0.55) * pal.length));
        g.strokeStyle = pal[colIdx];
        g.lineWidth = 1.05 + rng() * 0.9;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx + Math.cos(nAng) * nLen, by + Math.sin(nAng) * nLen);
        g.stroke();

        if (variant >= 2 && u > 0.52 && rng() > 0.66) {
          g.strokeStyle = variant === 3 ? 'rgba(254, 240, 138, 0.34)' : 'rgba(167, 243, 208, 0.20)';
          g.lineWidth = 0.85;
          g.beginPath();
          g.moveTo(bx + Math.cos(nAng) * nLen * 0.55, by + Math.sin(nAng) * nLen * 0.55);
          g.lineTo(bx + Math.cos(nAng) * nLen, by + Math.sin(nAng) * nLen);
          g.stroke();
        }
      }
    }
    return c;
  }

  function ensurePineSprites() {
    if (pineSideSprites && pineFrontSprites) return { side: pineSideSprites, front: pineFrontSprites };
    const sideArr = [];
    const frontArr = [];
    for (let v = 0; v < 4; v++) {
      const s = buildSideBoughSprite(v);
      const f = buildFrontFrondSprite(v);
      if (s) sideArr.push(s);
      if (f) frontArr.push(f);
    }
    if (sideArr.length === 4 && frontArr.length === 4) {
      pineSideSprites = sideArr;
      pineFrontSprites = frontArr;
      return { side: pineSideSprites, front: pineFrontSprites };
    }
    return null;
  }

  // --- PRECOMPUTED PHOTOREALISTIC 3D PINE TREE GEOMETRY ---
  const TREE_BOUGHS = [];
  const TREE_GARLAND = [];
  const TREE_ORNAMENTS = [];
  const WINTER_SNOW = [];
  const SKY_STARS = [];

  (function buildFestiveGeometry() {
    const rng = mulberry32(20261225);

    // 1. Dense 22-tier 3D radiating pine boughs (bottom h=0.01 .. apex h=0.985)
    const tierCount = 22;
    for (let tier = 0; tier < tierCount; tier++) {
      const hBase = 0.01 + (tier / (tierCount - 1)) * 0.97;
      // Full, lush natural spruce silhouette (slight flare at base, gentle convex taper)
      const coneProfile = Math.pow(1 - hBase * 0.95, 0.88) * (1 + (hBase < 0.14 ? (0.14 - hBase) * 0.6 : 0));
      const branchesInTier = Math.max(6, Math.round(22 * (1 - hBase * 0.68)));
      const tierPhase = tier * 0.73;

      for (let j = 0; j < branchesInTier; j++) {
        const h = Math.min(0.99, Math.max(0.01, hBase + (rng() - 0.5) * 0.038));
        const theta = (j / branchesInTier) * Math.PI * 2 + tierPhase + (rng() - 0.5) * 0.24;
        // Inner fill ring + outer silhouetted tips
        const radialScale = (j % 3 === 0 ? 0.58 : 0.92) + (rng() - 0.5) * 0.18;
        const r = Math.max(0.05, coneProfile * radialScale);
        TREE_BOUGHS.push({
          h,
          r,
          theta,
          scale: (0.28 + rng() * 0.14) * (1.06 - h * 0.55),
          droop: 0.14 + (1 - h) * 0.16 + (rng() - 0.5) * 0.08,
          shadeBias: rng()
        });
      }
    }

    // 2. Smooth 5.6-turn continuous golden fairy light spiral wrapping bottom -> top
    const lightCount = 196;
    const turns = 5.6;
    for (let i = 0; i < lightCount; i++) {
      const frac = i / (lightCount - 1);
      const h = 0.015 + frac * 0.915;
      // Slight gentle garland sag between branches
      const sag = Math.sin(frac * turns * Math.PI * 8) * 0.009;
      const coneProfile = Math.pow(1 - h * 0.95, 0.88) * (1 + (h < 0.14 ? (0.14 - h) * 0.55 : 0));
      const r = coneProfile * 1.035;
      const theta = frac * turns * Math.PI * 2;
      TREE_GARLAND.push({
        idx: i,
        frac,
        h: Math.max(0.01, Math.min(0.96, h + sag)),
        r,
        theta,
        phase: rng() * Math.PI * 2,
        warmth: rng()
      });
    }

    // 3. 48 Glossy Hanging Glass Baubles (Ruby Red, Metallic Gold, Cream Pearl)
    const ornamentCount = 48;
    for (let i = 0; i < ornamentCount; i++) {
      const frac = i / ornamentCount;
      const h = 0.03 + frac * 0.86;
      const coneProfile = Math.pow(1 - h * 0.95, 0.88) * (1 + (h < 0.14 ? (0.14 - h) * 0.55 : 0));
      const r = coneProfile * (0.94 + (rng() - 0.5) * 0.14);
      const theta = i * 2.39996 + (rng() - 0.5) * 0.22;
      const colorType = i % 6 === 0 ? 'pearl' : (i % 3 === 0 ? 'gold' : 'red');
      TREE_ORNAMENTS.push({
        h,
        r,
        theta,
        radius: (0.032 + rng() * 0.012) * (1.04 - h * 0.34),
        colorType
      });
    }

    // 4. Multi-depth gentle winter snowfall
    for (let i = 0; i < 82; i++) {
      WINTER_SNOW.push({
        x: rng(),
        y: rng(),
        z: 0.22 + rng() * 0.78,
        vy: 0.018 + rng() * 0.044,
        vx: (rng() - 0.5) * 0.014,
        phase: rng() * Math.PI * 2,
        r: 0.7 + rng() * 1.9
      });
    }

    // 5. Midnight twinkling sky stars
    for (let i = 0; i < 60; i++) {
      SKY_STARS.push({
        x: rng(),
        y: rng() * 0.72,
        r: 0.6 + rng() * 1.4,
        phase: rng() * Math.PI * 2,
        speed: 1.4 + rng() * 2.8
      });
    }
  })();

  // --- 3D FIREWORKS SIMULATION (FOR NEW YEAR & MIXED SCENES) ---
  const rockets = [];
  const fwParticles = [];
  let lastFwTime = 0;
  let lastAutoLaunch = -1;
  let lastBassBurst = -1;

  const FW_PALETTES = [
    ['#fef08a', '#facc15', '#fb923c', '#ffffff'],
    ['#fda4af', '#ff1e56', '#f472b6', '#ffe4e6'],
    ['#67e8f9', '#38bdf8', '#a78bfa', '#ffffff'],
    ['#6ee7b7', '#34d399', '#fde047', '#ffffff'],
    ['#fde68a', '#f59e0b', '#fb7185', '#e0f2fe']
  ];

  function spawnRocket(targetX, targetY) {
    const palette = FW_PALETTES[Math.floor(Math.random() * FW_PALETTES.length)];
    const sx = typeof targetX === 'number' ? targetX : (0.16 + Math.random() * 0.68);
    const ty = typeof targetY === 'number' ? targetY : (0.18 + Math.random() * 0.34);
    rockets.push({
      x: sx + (Math.random() - 0.5) * 0.08,
      y: 0.92,
      vx: (sx - (sx + (Math.random() - 0.5) * 0.04)) * 0.4,
      vy: -(0.72 + Math.random() * 0.25),
      targetY: ty,
      palette,
      trail: []
    });
    if (rockets.length > 8) rockets.shift();
  }

  function explodeRocket(rk) {
    const count = 42 + Math.floor(Math.random() * 18);
    const ringStyle = Math.random() > 0.45;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const spd = ringStyle
        ? (0.14 + Math.random() * 0.07)
        : (0.05 + Math.random() * 0.19);
      const col = rk.palette[i % rk.palette.length];
      fwParticles.push({
        x: rk.x,
        y: rk.y,
        px: rk.x,
        py: rk.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.85,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.65,
        color: col,
        size: 1.5 + Math.random() * 1.8,
        twinkle: Math.random() * Math.PI * 2
      });
    }
    if (fwParticles.length > 260) {
      fwParticles.splice(0, fwParticles.length - 260);
    }
  }

  function stepFireworks(tSec, bass) {
    const dt = lastFwTime > 0 ? Math.min(0.05, Math.max(0.008, tSec - lastFwTime)) : 0.016;
    lastFwTime = tSec;

    if (tSec - lastAutoLaunch > 0.95) {
      lastAutoLaunch = tSec;
      spawnRocket();
      if (Math.random() > 0.62) spawnRocket();
    }
    if ((bass || 0) > 0.44 && (tSec - lastBassBurst) > 0.55) {
      lastBassBurst = tSec;
      spawnRocket(0.22 + Math.random() * 0.56, 0.16 + Math.random() * 0.28);
    }

    for (let i = rockets.length - 1; i >= 0; i--) {
      const rk = rockets[i];
      rk.trail.push({ x: rk.x, y: rk.y });
      if (rk.trail.length > 9) rk.trail.shift();
      rk.x += rk.vx * dt;
      rk.y += rk.vy * dt;
      rk.vy += 0.18 * dt;
      if (rk.y <= rk.targetY || rk.vy >= -0.05) {
        explodeRocket(rk);
        rockets.splice(i, 1);
      }
    }

    for (let i = fwParticles.length - 1; i >= 0; i--) {
      const p = fwParticles[i];
      p.px = p.x;
      p.py = p.y;
      p.life += dt;
      if (p.life >= p.maxLife) {
        fwParticles.splice(i, 1);
        continue;
      }
      p.vx *= Math.pow(0.96, dt * 60);
      p.vy = p.vy * Math.pow(0.96, dt * 60) + 0.11 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function drawFireworksLayer(ctx, W, H, tSec) {
    const sf = Math.min(W, H) / 380;
    ctx.save();
    for (let i = 0; i < rockets.length; i++) {
      const rk = rockets[i];
      if (rk.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(rk.trail[0].x * W, rk.trail[0].y * H);
        for (let k = 1; k < rk.trail.length; k++) {
          ctx.lineTo(rk.trail[k].x * W, rk.trail[k].y * H);
        }
        ctx.strokeStyle = rk.palette[0];
        ctx.lineWidth = Math.max(1.2, 2.0 * sf);
        ctx.globalAlpha = 0.72;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(rk.x * W, rk.y * H, 2.5 * sf, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = rk.palette[0];
      ctx.shadowBlur = 10 * sf;
      ctx.globalAlpha = 1;
      ctx.fill();
    }

    for (let i = 0; i < fwParticles.length; i++) {
      const p = fwParticles[i];
      const rem = Math.max(0, 1 - p.life / p.maxLife);
      const flicker = 0.7 + 0.3 * Math.sin(tSec * 24 + p.twinkle);
      ctx.beginPath();
      ctx.moveTo(p.px * W, p.py * H);
      ctx.lineTo(p.x * W, p.y * H);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, p.size * rem * sf);
      ctx.globalAlpha = Math.min(1, rem * 1.1 * flicker);
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 9 * sf;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(p.x * W, p.y * H, Math.max(0.8, p.size * 0.75 * rem * sf), 0, Math.PI * 2);
      ctx.fillStyle = rem > 0.65 ? '#ffffff' : p.color;
      ctx.fill();
    }
    ctx.restore();
  }

  // --- PHOTOREALISTIC 10-FACET BEVELED 3D GOLDEN STAR ---
  function drawBeveledGoldenStar(ctx, cx, cy, outerR, innerR, yawRad, glowAlpha) {
    ctx.save();
    ctx.translate(cx, cy);

    // Warm apex radiance halo
    const halo = ctx.createRadialGradient(0, 0, outerR * 0.15, 0, 0, outerR * 3.1);
    halo.addColorStop(0, 'rgba(254, 240, 138, ' + (0.62 * glowAlpha).toFixed(3) + ')');
    halo.addColorStop(0.42, 'rgba(245, 158, 11, ' + (0.20 * glowAlpha).toFixed(3) + ')');
    halo.addColorStop(1, 'transparent');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 3.1, 0, Math.PI * 2);
    ctx.fill();

    // Gentle 3D Y-axis sway perspective
    const xScale = 0.84 + 0.16 * Math.cos(yawRad);
    ctx.scale(xScale, 1);

    // Compute 10 outer/inner star vertices
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }

    // Draw 10 alternating light/shadow beveled facets meeting at the 3D center peak
    for (let i = 0; i < 10; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % 10];
      const isLit = i % 2 === 0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, 0, (p1.x + p2.x) * 0.55, (p1.y + p2.y) * 0.55);
      if (isLit) {
        grad.addColorStop(0, '#fffbeb');
        grad.addColorStop(0.45, '#fde047');
        grad.addColorStop(1, '#eab308');
      } else {
        grad.addColorStop(0, '#f59e0b');
        grad.addColorStop(0.6, '#b45309');
        grad.addColorStop(1, '#78350f');
      }
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Subtle crisp bright gold outline rim
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 10; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(254, 249, 195, 0.55)';
    ctx.lineWidth = Math.max(0.8, outerR * 0.045);
    ctx.stroke();

    ctx.restore();
  }

  // --- DRAW PHOTOREALISTIC HANGING GLASS BAUBLE WITH METALLIC CROWN CAP ---
  function drawGlassBauble(ctx, sx, sy, rr, colorType, depthLight) {
    ctx.save();
    ctx.globalAlpha = 0.86 + depthLight * 0.14;

    // Tiny golden crown cap + hanging wire loop on top
    const capW = rr * 0.44;
    const capH = rr * 0.24;
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(sx - capW / 2, sy - rr - capH * 0.72, capW, capH);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = Math.max(0.7, rr * 0.08);
    ctx.beginPath();
    ctx.arc(sx, sy - rr - capH * 0.95, rr * 0.14, 0, Math.PI * 2);
    ctx.stroke();

    // Rich 3D shaded sphere body
    const grad = ctx.createRadialGradient(
      sx - rr * 0.34,
      sy - rr * 0.34,
      rr * 0.08,
      sx,
      sy,
      rr
    );
    if (colorType === 'gold') {
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.28, '#facc15');
      grad.addColorStop(0.72, '#b45309');
      grad.addColorStop(1, '#422006');
    } else if (colorType === 'pearl') {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, '#f5f5f4');
      grad.addColorStop(0.78, '#a8a29e');
      grad.addColorStop(1, '#44403c');
    } else {
      grad.addColorStop(0, '#fca5a5');
      grad.addColorStop(0.24, '#dc2626');
      grad.addColorStop(0.72, '#7f1d1d');
      grad.addColorStop(1, '#2a0404');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, rr, 0, Math.PI * 2);
    ctx.fill();

    // Crisp glossy upper-left window specular highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(sx - rr * 0.32, sy - rr * 0.33, rr * 0.24, rr * 0.14, -0.65, 0, Math.PI * 2);
    ctx.fill();

    // Soft warm bounce rim on lower-right from tree fairy lights
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
    ctx.lineWidth = Math.max(0.6, rr * 0.10);
    ctx.beginPath();
    ctx.arc(sx, sy, rr * 0.88, 0.2, 1.35);
    ctx.stroke();
    ctx.restore();
  }

  // --- DRAW PHOTOREALISTIC 3D GROWING PINE CHRISTMAS TREE ---
  function drawChristmasTree3D(ctx, cx, baseY, treeW, treeH, tSec, buildProg, bass, scaleBoost) {
    const sBoost = scaleBoost || 1;
    const angle = tSec * 0.56;
    const b = Math.max(0, Math.min(1, bass || 0));
    const sf = (treeH / 260) * sBoost;
    const sprites = ensurePineSprites();
    const growEase = easeOutCubic(buildProg);
    const maxVisibleH = Math.min(1.01, growEase * 1.03);

    // 1. Contact Ground Shadow + Warm Golden Ambient Floor Bounce
    ctx.save();
    const shadowW = treeW * (0.48 + 0.52 * growEase);
    const contactShadow = ctx.createRadialGradient(cx, baseY + 8 * sf, 4, cx, baseY + 8 * sf, Math.max(12, shadowW * 0.82));
    contactShadow.addColorStop(0, 'rgba(3, 14, 18, 0.82)');
    contactShadow.addColorStop(0.55, 'rgba(6, 22, 28, 0.42)');
    contactShadow.addColorStop(1, 'transparent');
    ctx.fillStyle = contactShadow;
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 8 * sf, Math.max(12, shadowW * 0.82), Math.max(5, shadowW * 0.17), 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden glow reflected onto the snow floor under the lower fairy lights
    const floorGlow = ctx.createRadialGradient(cx, baseY + 4 * sf, 6, cx, baseY + 4 * sf, Math.max(16, shadowW * 1.15));
    floorGlow.addColorStop(0, 'rgba(253, 224, 110, ' + (0.28 * growEase + b * 0.10).toFixed(3) + ')');
    floorGlow.addColorStop(0.55, 'rgba(251, 191, 36, ' + (0.09 * growEase).toFixed(3) + ')');
    floorGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 4 * sf, Math.max(16, shadowW * 1.15), Math.max(6, shadowW * 0.24), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const fov = 3.4;
    const project = (r, theta, h) => {
      const a = theta + angle;
      const x3 = Math.cos(a) * r;
      const z3 = Math.sin(a) * r;
      const persp = fov / (fov - z3 * 0.62);
      const sx = cx + x3 * (treeW * 0.5) * persp;
      const sy = baseY - h * treeH + z3 * (treeW * 0.088) * (1 - h * 0.62);
      return { sx, sy, x3, z: z3, persp };
    };

    // 2. Partition 3D elements into BACK half (behind dense pine core) and FRONT half
    const backItems = [];
    const frontItems = [];

    // 2a. Pine boughs (front-center uses symmetric 3D frond; left/right flanks use properly mirrored side bough)
    for (let i = 0; i < TREE_BOUGHS.length; i++) {
      const bg = TREE_BOUGHS[i];
      if (bg.h > maxVisibleH) continue;
      const localAge = Math.min(1, (maxVisibleH - bg.h) / 0.16);
      const sc = easeOutCubic(localAge);
      const pr = project(bg.r * (0.35 + 0.65 * sc), bg.theta, bg.h);
      const normX = Math.abs(pr.x3) / Math.max(0.08, bg.r);
      const isFrontCenter = pr.z > 0.15 && normX < 0.48;
      const item = {
        type: 'bough',
        z: pr.z,
        x3: pr.x3,
        sx: pr.sx,
        sy: pr.sy,
        h: bg.h,
        isFrontCenter,
        scale: bg.scale * (treeW / 205) * pr.persp * sc,
        tilt: bg.droop * (isFrontCenter ? 0.35 : 0.85),
        shadeBias: bg.shadeBias,
        depthLight: (pr.z + 1) * 0.5
      };
      if (pr.z < 0) backItems.push(item);
      else frontItems.push(item);
    }

    // 2b. Hanging glass baubles (occluded when deep behind the tree)
    for (let i = 0; i < TREE_ORNAMENTS.length; i++) {
      const orn = TREE_ORNAMENTS[i];
      if (orn.h > maxVisibleH - 0.015) continue;
      const localAge = Math.min(1, (maxVisibleH - orn.h) / 0.14);
      const sc = easeOutBack(localAge);
      const pr = project(orn.r, orn.theta, orn.h);
      if (pr.z < -0.32) continue; // Naturally hidden behind the dense evergreen interior
      const item = {
        type: 'ornament',
        z: pr.z + 0.08,
        sx: pr.sx,
        sy: pr.sy + orn.radius * treeW * 0.25,
        rad: Math.max(2.4, orn.radius * treeW * 0.54 * pr.persp * sc),
        colorType: orn.colorType,
        depthLight: (pr.z + 1) * 0.5
      };
      if (pr.z < 0) backItems.push(item);
      else frontItems.push(item);
    }

    backItems.sort((a, bItem) => a.z - bItem.z);
    frontItems.sort((a, bItem) => a.z - bItem.z);

    const drawBoughItem = (item) => {
      if (sprites && ctx.drawImage) {
        let vIdx = 0;
        if (item.depthLight > 0.60) {
          vIdx = item.shadeBias > 0.64 ? 3 : 2;
        } else if (item.depthLight > 0.34) {
          vIdx = 1;
        }
        const sp = item.isFrontCenter ? sprites.front[vIdx] : sprites.side[vIdx];
        const dw = sp.width * item.scale;
        const dh = sp.height * item.scale;
        ctx.save();
        ctx.translate(item.sx, item.sy);
        if (item.isFrontCenter) {
          ctx.rotate((item.x3 || 0) * 0.25);
          ctx.drawImage(sp, -dw * 0.5, -dh * 0.45, dw, dh);
        } else {
          // Mirror horizontally for left side so bright top-lit pine needles stay upright on both sides!
          const flipX = item.x3 < 0 ? -1 : 1;
          ctx.scale(flipX, 1);
          ctx.rotate(item.tilt);
          ctx.drawImage(sp, -dw * 0.52, -dh * 0.48, dw, dh);
        }
        ctx.restore();
      } else {
        const rad = Math.max(4, item.scale * 26);
        ctx.fillStyle = item.depthLight > 0.5 ? '#1b5e36' : '#0b301c';
        ctx.beginPath();
        ctx.ellipse(item.sx, item.sy, rad * 1.15, rad * 0.58, item.tilt || 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // 3. Draw BACK pine boughs & edge baubles
    for (let i = 0; i < backItems.length; i++) {
      const it = backItems[i];
      if (it.type === 'bough') drawBoughItem(it);
      else drawGlassBauble(ctx, it.sx, it.sy, it.rad, it.colorType, it.depthLight);
    }

    // 4. Draw SOLID VOLUMETRIC PINE CORE + WARM WOODEN TRUNK (completely concealed inside outer boughs)
    if (buildProg > 0.03) {
      const topH = Math.min(0.97, maxVisibleH);
      const coreTopY = baseY - topH * treeH;
      const coreBotW = treeW * 0.34 * Math.min(1, growEase * 1.35);
      const coreTopW = treeW * 0.34 * Math.pow(1 - topH * 0.94, 0.9);

      // Rich woody trunk visible right at the base center
      const trunkW = treeW * 0.105;
      const trunkH = treeH * 0.11;
      const trunkGrad = ctx.createLinearGradient(cx - trunkW / 2, baseY, cx + trunkW / 2, baseY);
      trunkGrad.addColorStop(0, '#271409');
      trunkGrad.addColorStop(0.5, '#5b3117');
      trunkGrad.addColorStop(1, '#211007');
      ctx.fillStyle = trunkGrad;
      ctx.fillRect(cx - trunkW / 2, baseY - trunkH * 0.72, trunkW, trunkH * 0.92);

      // Dense dark spruce interior silhouette
      const coreGrad = ctx.createLinearGradient(cx - coreBotW, coreTopY, cx + coreBotW, baseY);
      coreGrad.addColorStop(0, '#04160d');
      coreGrad.addColorStop(0.5, '#0a2d1b');
      coreGrad.addColorStop(1, '#04150c');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.moveTo(cx - coreTopW, coreTopY);
      ctx.lineTo(cx + coreTopW, coreTopY);
      ctx.lineTo(cx + coreBotW, baseY - treeH * 0.04);
      ctx.lineTo(cx - coreBotW, baseY - treeH * 0.04);
      ctx.closePath();
      ctx.fill();
    }

    // 5. Draw FRONT lush pine boughs + glossy hanging glass baubles
    for (let i = 0; i < frontItems.length; i++) {
      const it = frontItems[i];
      if (it.type === 'bough') drawBoughItem(it);
      else drawGlassBauble(ctx, it.sx, it.sy, it.rad, it.colorType, it.depthLight);
    }

    // 6. Draw CONTINUOUS SPIRALING GOLDEN FAIRY LIGHT GARLAND (front-facing arcs + crisp glowing LEDs)
    const visibleLights = [];
    let leadLight = null;
    for (let i = 0; i < TREE_GARLAND.length; i++) {
      const lt = TREE_GARLAND[i];
      if (lt.h > maxVisibleH) break;
      const localAge = Math.min(1, (maxVisibleH - lt.h) / 0.10);
      const sc = easeOutCubic(localAge);
      const pr = project(lt.r, lt.theta, lt.h);
      const pt = {
        sx: pr.sx,
        sy: pr.sy,
        z: pr.z,
        persp: pr.persp,
        sc,
        phase: lt.phase,
        warmth: lt.warmth,
        h: lt.h
      };
      visibleLights.push(pt);
      leadLight = pt;
    }

    if (visibleLights.length > 1) {
      // 6a. Soft continuous golden light ribbon connecting front-facing spiral arcs
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(253, 224, 110, ' + (0.34 + b * 0.14).toFixed(3) + ')';
      ctx.shadowColor = 'rgba(250, 204, 21, 0.90)';
      ctx.shadowBlur = 11 * sf;
      ctx.lineWidth = Math.max(1.4, 2.4 * sf);

      let drawingArc = false;
      ctx.beginPath();
      for (let i = 0; i < visibleLights.length; i++) {
        const pt = visibleLights[i];
        if (pt.z >= -0.06) {
          if (!drawingArc) {
            ctx.moveTo(pt.sx, pt.sy);
            drawingArc = true;
          } else {
            ctx.lineTo(pt.sx, pt.sy);
          }
        } else {
          drawingArc = false;
        }
      }
      ctx.stroke();
      ctx.restore();

      // 6b. Individual sparkling warm-white & golden fairy LED bulbs
      ctx.save();
      for (let i = 0; i < visibleLights.length; i++) {
        const pt = visibleLights[i];
        if (pt.z < -0.10) continue; // Occluded behind tree
        const depthFade = pt.z < 0.05 ? Math.max(0.2, (pt.z + 0.10) / 0.15) : 1;
        const twinkle = 0.68 + 0.32 * Math.sin(tSec * 4.2 + pt.phase);
        const rr = (1.7 + pt.warmth * 1.45) * sf * pt.persp * pt.sc * (1 + b * 0.25);

        const halo = ctx.createRadialGradient(pt.sx, pt.sy, 0, pt.sx, pt.sy, rr * 4.2);
        halo.addColorStop(0, '#ffffff');
        halo.addColorStop(0.24, '#fef08a');
        halo.addColorStop(0.55, pt.warmth > 0.35 ? 'rgba(250, 204, 21, 0.55)' : 'rgba(251, 146, 60, 0.48)');
        halo.addColorStop(1, 'transparent');

        ctx.globalAlpha = Math.min(1, twinkle * pt.sc * depthFade);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, rr * 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 6c. Ascending golden spiral comet flare while building (00:00 -> 00:06 viral look!)
      if (buildProg < 0.97 && leadLight) {
        ctx.save();
        const cometR = 24 * sf * (1 - buildProg * 0.3);
        const cg = ctx.createRadialGradient(leadLight.sx, leadLight.sy, 1, leadLight.sx, leadLight.sy, cometR);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.3, 'rgba(254, 240, 138, 0.92)');
        cg.addColorStop(0.65, 'rgba(251, 191, 36, 0.35)');
        cg.addColorStop(1, 'transparent');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(leadLight.sx, leadLight.sy, cometR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 7. Warm Golden Apex Tuft Glow + Beveled 3D Faceted Golden Star
    if (buildProg > 0.74) {
      const starAge = Math.min(1, (buildProg - 0.74) / 0.26);
      const starEase = easeOutCubic(starAge);
      const starPop = easeOutBack(starAge) * (1 + b * 0.12);
      const apexY = baseY - treeH;

      // Warm golden light illuminating the top pine crown directly beneath the star (as in reference photo)
      ctx.save();
      const crownGlow = ctx.createRadialGradient(cx, apexY + 8 * sf, 2, cx, apexY + 8 * sf, 28 * sf);
      crownGlow.addColorStop(0, 'rgba(251, 191, 36, ' + (0.62 * starEase).toFixed(3) + ')');
      crownGlow.addColorStop(0.55, 'rgba(217, 119, 6, ' + (0.24 * starEase).toFixed(3) + ')');
      crownGlow.addColorStop(1, 'transparent');
      ctx.fillStyle = crownGlow;
      ctx.beginPath();
      ctx.arc(cx, apexY + 8 * sf, 28 * sf, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const starY = apexY - 8 * sf;
      const starR = 22 * sf * starPop;
      const starYaw = Math.sin(tSec * 1.6) * 0.55;
      drawBeveledGoldenStar(ctx, cx, starY, starR, starR * 0.42, starYaw, starEase);
    }
  }

  // --- DRAW WINTER SNOWFALL ---
  function drawWinterSnow(ctx, W, H, tSec, snowIntensity) {
    const density = Math.max(0, Math.min(1, Number(snowIntensity) || 0.7));
    if (density <= 0.01) return;
    const count = Math.round(WINTER_SNOW.length * density);
    const sf = Math.min(W, H) / 380;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const s = WINTER_SNOW[i];
      const y = (s.y + tSec * s.vy) % 1;
      const x = (s.x + tSec * s.vx + Math.sin(tSec * 1.1 + s.phase) * 0.018 + 2) % 1;
      const alpha = (0.22 + s.z * 0.65) * (0.75 + 0.25 * Math.sin(tSec * 2 + s.phase));
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x * W, y * H, Math.max(0.7, s.r * s.z * sf), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- DRAW OPTIONAL TOP VIRAL HEADER STRIP ---
  function drawTopHeaderBar(ctx, W, H, headerText) {
    const text = String(headerText || '').trim();
    if (!text) return 0;
    const barH = Math.max(36, Math.round(H * 0.135));
    ctx.save();
    ctx.fillStyle = 'rgba(13, 15, 22, 0.94)';
    ctx.fillRect(0, 0, W, barH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, barH);
    ctx.lineTo(W, barH);
    ctx.stroke();

    const fontSize = Math.max(15, Math.min(28, Math.round(W * 0.062)));
    ctx.font = '600 ' + fontSize + 'px Inter, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.18)';
    ctx.shadowBlur = 10;
    ctx.fillText(text, W / 2, barH / 2 + 1, W - 24);
    ctx.restore();
    return barH;
  }

  // --- 3D LYRIC PINE TREE (PINE CONE BUILT ENTIRELY FROM RISING SONG LYRICS!) ---
  const LYRIC_SLOT_COUNT = 320;
  const LYRIC_TREE_SLOTS = [];

  (function buildLyricTreeSlots() {
    const rng = mulberry32(20261231);
    const turns = 10.2;
    for (let i = 0; i < LYRIC_SLOT_COUNT; i++) {
      const frac = i / (LYRIC_SLOT_COUNT - 1);
      // Slight bottom bias so the wider lower skirt has plenty of dense letters
      const h = 0.02 + Math.pow(frac, 0.86) * 0.94;
      const coneProfile = Math.pow(1 - h * 0.95, 0.88) * (1 + (h < 0.14 ? (0.14 - h) * 0.55 : 0));
      const r = Math.max(0.04, coneProfile * (0.94 + (rng() - 0.5) * 0.12));
      const theta = frac * turns * Math.PI * 2;
      // Assign Christmas color roles + original syntax/text color role
      let role = 'pine-mid';
      if (i % 13 === 2) role = 'text-color';
      else if (i % 9 === 0) role = 'red-ornament';
      else if (i % 5 === 0) role = 'gold-light';
      else if (i % 2 === 0) role = 'pine-bright';
      LYRIC_TREE_SLOTS.push({
        idx: i,
        h,
        r,
        theta,
        phase: rng() * Math.PI * 2,
        role
      });
    }
  })();

  const lyricTreeRuntime = {
    slotChars: new Array(LYRIC_SLOT_COUNT).fill(''),
    slotColors: new Array(LYRIC_SLOT_COUNT).fill(''),
    slotFilled: new Array(LYRIC_SLOT_COUNT).fill(false),
    slotPulse: new Array(LYRIC_SLOT_COUNT).fill(0),
    flying: [],
    nextSlotIdx: 0,
    lastTypedChars: -1,
    lastLine: -1,
    lastChar: -1,
    lastTimeSec: 0,
    lastPoolKey: ''
  };

  function resetLyricTreeRuntime() {
    lyricTreeRuntime.slotFilled.fill(false);
    lyricTreeRuntime.slotPulse.fill(0);
    lyricTreeRuntime.slotColors.fill('');
    lyricTreeRuntime.flying.length = 0;
    lyricTreeRuntime.nextSlotIdx = 0;
    lyricTreeRuntime.lastTypedChars = -1;
    lyricTreeRuntime.lastLine = -1;
    lyricTreeRuntime.lastChar = -1;
  }

  function extractCleanLyricsStream() {
    const state = CLS.state || {};
    const d = CLS.dom || {};
    const parts = [];
    if (Array.isArray(state.syncedVerses) && state.syncedVerses.length > 0) {
      for (let i = 0; i < state.syncedVerses.length; i++) {
        const txt = String(state.syncedVerses[i] && state.syncedVerses[i].text || '').trim();
        if (txt) parts.push(txt);
      }
    }
    if (parts.length === 0 && d.rawLyricsInput && d.rawLyricsInput.value && d.rawLyricsInput.value.trim()) {
      d.rawLyricsInput.value.replace(/\r\n/g, '\n').split('\n').forEach((l) => {
        const t = l.trim();
        if (t) parts.push(t);
      });
    }
    if (parts.length === 0 && Array.isArray(state.lines)) {
      state.lines.forEach((line) => {
        const s = String(line || '').trim();
        if (!s) return;
        if (CLS.extractLyricSpan) {
          const sp = CLS.extractLyricSpan(s);
          if (sp.prefixLen > 0 && sp.lyricEndIdx > sp.prefixLen) {
            const inner = s.slice(sp.prefixLen, sp.lyricEndIdx).trim();
            if (inner) parts.push(inner);
            return;
          }
        }
        parts.push(s);
      });
    }
    const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
    return joined || 'Feliz Navidad Prospero Año Nuevo';
  }

  // Multiplies short lyrics automatically so all 320 3D pine tree slots are always lush and full
  function buildMultipliedLyricSlots(cleanText, targetCount) {
    const count = Number(targetCount) || LYRIC_SLOT_COUNT;
    const base = String(cleanText || '').replace(/\s*·\s*/g, ' ').replace(/\s+/g, ' ').trim() || 'Feliz Navidad';
    const pool = (base + ' ').split('').filter(ch => ch !== '\n' && ch !== '\r');
    const out = new Array(count);
    for (let i = 0; i < count; i++) {
      const ch = pool[i % pool.length];
      out[i] = ch === ' ' ? (i % 7 === 0 ? '✦' : '·') : ch;
    }
    return out;
  }

  function getActiveSyntaxPalette() {
    const d = CLS.dom || {};
    const key = (d.syntaxThemeSelect && d.syntaxThemeSelect.value) || 'vscode';
    return (CLS.SYNTAX_THEMES && CLS.SYNTAX_THEMES[key]) || CLS.TOKEN_COLORS || { '': '#e6edf3' };
  }

  function getActiveFontCanvas() {
    const state = CLS.state || {};
    const d = CLS.dom || {};
    const key = (d.codeFontSelect && d.codeFontSelect.value) || state.codeFont || 'jetbrains';
    return (CLS.CODE_FONTS && CLS.CODE_FONTS[key] && CLS.CODE_FONTS[key].canvas) || '"JetBrains Mono", monospace';
  }

  // Draws the single floating syntax-highlighted code line at the bottom (no box/window!)
  function drawFloatingSingleCodeLine(ctx, W, H, tSec, bass) {
    const d = CLS.dom || {};
    const state = CLS.state || {};
    const lines = state.lines || [];
    const curLineIdx = Math.max(0, Math.min(lines.length - 1, state.currentLine || 0));
    const rawLine = String(lines[curLineIdx] || '').trimStart();
    const trimDelta = (lines[curLineIdx] || '').length - rawLine.length;
    const charLimit = Math.max(0, (state.currentChar || 0) - trimDelta);
    const fullTokens = (state.tokenizedLines && state.tokenizedLines[curLineIdx]) || [{ text: lines[curLineIdx] || '', cls: '' }];
    const syntaxTheme = getActiveSyntaxPalette();
    const fontFamily = getActiveFontCanvas();
    const accent = (CLS.ACCENTS && d.accentSelect && CLS.ACCENTS[d.accentSelect.value]) || { hex: '#ff1e38', glow: 'rgba(255,30,56,0.8)' };
    const cursorStyle = (d.cursorStyleSelect && d.cursorStyleSelect.value) || 'block';

    // Slice tokenized active line up to currentChar (skipping leading indentation for crisp single-line centering)
    const pieces = [];
    let skipped = 0;
    let remaining = charLimit;
    let lastVisibleChar = '';
    let lastVisibleColor = syntaxTheme['tok-str'] || '#fde047';

    for (let t = 0; t < fullTokens.length && remaining > 0; t++) {
      const tok = fullTokens[t];
      let text = tok.text || '';
      if (skipped < trimDelta) {
        const cut = Math.min(text.length, trimDelta - skipped);
        skipped += cut;
        text = text.slice(cut);
      }
      if (!text) continue;
      const slice = text.slice(0, remaining);
      remaining -= slice.length;
      if (slice.length > 0) {
        const col = syntaxTheme[tok.cls] || syntaxTheme[''] || '#e6edf3';
        pieces.push({ text: slice, color: col, cls: tok.cls });
        const nonSpace = slice.trim();
        if (nonSpace.length > 0) {
          lastVisibleChar = nonSpace[nonSpace.length - 1];
          lastVisibleColor = col;
        }
      }
    }

    const lineY = H * 0.905;
    const baseSize = Math.max(12.5, Math.min(18.5, Math.round(W * 0.031) * ((Number(state.codeFontSize) || 12) / 12)));
    const padX = 24;
    const maxVisibleW = W - padX * 2;

    ctx.save();
    ctx.font = '600 ' + baseSize.toFixed(1) + 'px ' + fontFamily;
    ctx.textBaseline = 'middle';

    // Measure total typed width to smoothly center short lines & scroll long lines cleanly
    let totalW = 0;
    for (let i = 0; i < pieces.length; i++) {
      totalW += ctx.measureText(pieces[i].text).width;
    }

    // Subtle glowing accent line number pill on far left when space allows
    let startX;
    if (totalW <= maxVisibleW - 22) {
      startX = (W - totalW) * 0.5;
    } else {
      // Anchor cursor comfortably near right-center (80% of visible width) so text glides smoothly left
      startX = padX + maxVisibleW * 0.82 - totalW;
    }

    // Soft floating bottom dark-mist scrim ONLY behind text (no box/borders!)
    const textScrim = ctx.createLinearGradient(0, lineY - 34, 0, H);
    textScrim.addColorStop(0, 'rgba(5, 16, 22, 0)');
    textScrim.addColorStop(0.5, 'rgba(4, 13, 18, 0.52)');
    textScrim.addColorStop(1, 'rgba(3, 10, 15, 0.78)');
    ctx.fillStyle = textScrim;
    ctx.fillRect(0, lineY - 34, W, H - (lineY - 34));

    // Clip horizontally inside padded margin
    ctx.save();
    ctx.beginPath();
    ctx.rect(padX - 4, lineY - 26, maxVisibleW + 8, 52);
    ctx.clip();

    let curX = startX;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      ctx.fillStyle = p.color;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 8;
      ctx.fillText(p.text, curX, lineY);
      curX += ctx.measureText(p.text).width;
    }

    // Active cursor right at the tip of the single floating code line
    const showCursor = state.isPlaying || Math.floor(tSec * 2) % 2 === 0;
    if (showCursor) {
      if (cursorStyle === 'mariokart') {
        const kx = curX + 4;
        const bounce = state.isPlaying ? Math.sin(tSec * 26) * 1.4 : 0;
        const ky = lineY - 9 + bounce;
        ctx.fillStyle = '#ff1e38';
        ctx.fillRect(kx + 1, ky + 7, 15, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(kx + 4, ky + 4, 8, 3);
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.arc(kx + 9, ky + 2.5, 2.8, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.arc(kx + 4.5, ky + 12, 2.4, 0, Math.PI * 2);
        ctx.arc(kx + 13.5, ky + 12, 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = accent.hex;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 14 + (bass || 0) * 10;
        const cw = cursorStyle === 'block' ? Math.max(8, baseSize * 0.56) : 2.8;
        ctx.fillRect(curX + 2, lineY - baseSize * 0.55, cw, baseSize * 1.12);
      }
    }
    ctx.restore();

    // Subtle rising golden glow right under the active typing point
    const launchX = Math.max(padX + 10, Math.min(W - padX - 10, curX));
    if (state.isPlaying) {
      const sparkHalo = ctx.createRadialGradient(launchX, lineY, 1, launchX, lineY, 26);
      sparkHalo.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
      sparkHalo.addColorStop(0.5, 'rgba(34, 197, 94, 0.14)');
      sparkHalo.addColorStop(1, 'transparent');
      ctx.fillStyle = sparkHalo;
      ctx.beginPath();
      ctx.arc(launchX, lineY, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return {
      cursorX: launchX,
      cursorY: lineY - 6,
      lastVisibleChar,
      lastVisibleColor
    };
  }

  function drawLyricPineTree3D(ctx, W, H, tSec, buildProg, snowIntensity, bass, headerText) {
    const state = CLS.state || {};
    const sf = Math.min(W, H) / 380;
    const b = Math.max(0, Math.min(1, bass || 0));
    const angle = tSec * 0.56;
    const fontFamily = getActiveFontCanvas();

    const ensureLyricPool = () => {
      const cleanLyrics = extractCleanLyricsStream();
      if (lyricTreeRuntime.lastPoolKey !== cleanLyrics) {
        lyricTreeRuntime.lastPoolKey = cleanLyrics;
        const mult = buildMultipliedLyricSlots(cleanLyrics, LYRIC_SLOT_COUNT);
        for (let i = 0; i < LYRIC_SLOT_COUNT; i++) {
          lyricTreeRuntime.slotChars[i] = mult[i];
        }
      }
    };

    // 1. Sync multiplied lyric character slots whenever lyrics change
    ensureLyricPool();

    // 2. Deep studio winter teal night sky + soft snowy floor spotlight
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#061a22');
    sky.addColorStop(0.46, '#0c2e38');
    sky.addColorStop(0.74, '#16404a');
    sky.addColorStop(0.88, '#1a3843');
    sky.addColorStop(1, '#08141b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const studioBackGlow = ctx.createRadialGradient(W / 2, H * 0.45, 16, W / 2, H * 0.45, W * 0.72);
    studioBackGlow.addColorStop(0, 'rgba(26, 98, 92, 0.34)');
    studioBackGlow.addColorStop(0.65, 'rgba(12, 46, 54, 0.12)');
    studioBackGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = studioBackGlow;
    ctx.fillRect(0, 0, W, H);

    const headerH = headerText ? Math.max(36, Math.round(H * 0.085)) : 0;
    const treeZoneTop = headerH + H * 0.065;
    const treeBaseY = H * 0.785;
    const treeH = Math.min((treeBaseY - treeZoneTop) * 0.88, W * 1.05);
    const treeW = treeH * 0.78;
    const cx = W / 2;

    // Snowy illuminated floor pool underneath the 3D lyric pine
    const floorPool = ctx.createRadialGradient(cx, treeBaseY + 14 * sf, W * 0.04, cx, treeBaseY + 14 * sf, W * 0.64);
    floorPool.addColorStop(0, 'rgba(176, 214, 224, 0.48)');
    floorPool.addColorStop(0.5, 'rgba(98, 146, 160, 0.22)');
    floorPool.addColorStop(1, 'rgba(8, 22, 30, 0)');
    ctx.fillStyle = floorPool;
    ctx.fillRect(0, treeBaseY - H * 0.08, W, H * 0.22);

    // Gentle drifting winter snow
    drawWinterSnow(ctx, W, H, tSec, snowIntensity);

    // 3. Draw the single floating syntax-highlighted code line at bottom FIRST to get exact launch coordinates!
    const cursorInfo = drawFloatingSingleCodeLine(ctx, W, H, tSec, b);

    // 4. Advance flying letters & slot locking synced with real typed lyrics!
    let dt = 0.016;
    if (lyricTreeRuntime.lastTimeSec > 0) {
      const rawDt = tSec - lyricTreeRuntime.lastTimeSec;
      dt = rawDt <= 0.0005 ? 0 : Math.min(0.05, rawDt);
    }
    lyricTreeRuntime.lastTimeSec = tSec;

    const totalChars = Math.max(1, Number(state.totalChars) || 120);
    const typedChars = Math.max(0, Number(state.typedChars) || 0);
    const curLine = state.currentLine || 0;
    const curChar = state.currentChar || 0;

    // Detect restart or backward seek
    if (typedChars === 0 && curLine === 0 && curChar === 0) {
      if (lyricTreeRuntime.lastTypedChars > 0) {
        resetLyricTreeRuntime();
        ensureLyricPool();
        lyricTreeRuntime.lastTimeSec = tSec;
      }
    } else if (lyricTreeRuntime.lastTypedChars !== -1 && typedChars < lyricTreeRuntime.lastTypedChars - 3) {
      // User scrubbed backward: sync filled slots cleanly to new ratio
      resetLyricTreeRuntime();
      ensureLyricPool();
      lyricTreeRuntime.lastTimeSec = tSec;
      const targetFilled = Math.min(LYRIC_SLOT_COUNT, Math.floor((typedChars / totalChars) * LYRIC_SLOT_COUNT));
      for (let i = 0; i < targetFilled; i++) lyricTreeRuntime.slotFilled[i] = true;
      lyricTreeRuntime.nextSlotIdx = targetFilled % LYRIC_SLOT_COUNT;
    }

    // If "Ver todo" / finished / paused mid-song with empty tree, sync filled slots immediately
    if (state.isFinished) {
      for (let i = 0; i < LYRIC_SLOT_COUNT; i++) lyricTreeRuntime.slotFilled[i] = true;
      lyricTreeRuntime.nextSlotIdx = LYRIC_SLOT_COUNT;
    } else if (!state.isPlaying && typedChars > 0 && lyricTreeRuntime.nextSlotIdx === 0) {
      const targetFilled = Math.min(LYRIC_SLOT_COUNT, Math.max(18, Math.floor((typedChars / totalChars) * LYRIC_SLOT_COUNT)));
      for (let i = 0; i < targetFilled; i++) lyricTreeRuntime.slotFilled[i] = true;
      lyricTreeRuntime.nextSlotIdx = targetFilled % LYRIC_SLOT_COUNT;
    } else if (state.isPlaying && (typedChars > lyricTreeRuntime.lastTypedChars || curLine !== lyricTreeRuntime.lastLine || curChar !== lyricTreeRuntime.lastChar)) {
      const charDelta = lyricTreeRuntime.lastTypedChars >= 0
        ? Math.max(1, Math.min(8, typedChars - lyricTreeRuntime.lastTypedChars))
        : 1;
      // Auto-multiply rising letters if song lyrics are shorter than the 320 tree slots!
      const multPerChar = Math.max(1, Math.min(5, Math.ceil(LYRIC_SLOT_COUNT / Math.max(24, totalChars * 0.72))));
      const toLaunch = Math.min(10, charDelta * multPerChar);

      for (let k = 0; k < toLaunch; k++) {
        const slotIdx = lyricTreeRuntime.nextSlotIdx % LYRIC_SLOT_COUNT;
        lyricTreeRuntime.nextSlotIdx = (lyricTreeRuntime.nextSlotIdx + 1) % LYRIC_SLOT_COUNT;
        // Prefer the actual character just typed for hero particle, and multiplied lyric pool for twin particles
        const chosenChar = (k === 0 && cursorInfo.lastVisibleChar && /[A-Za-z0-9áéíóúñÁÉÍÓÚÑ¡¿!?♥✦]/.test(cursorInfo.lastVisibleChar))
          ? cursorInfo.lastVisibleChar
          : (lyricTreeRuntime.slotChars[slotIdx] || '✦');

        lyricTreeRuntime.flying.push({
          ch: chosenChar,
          slotIdx,
          startX: cursorInfo.cursorX + (k === 0 ? 0 : (Math.random() - 0.5) * 26),
          startY: cursorInfo.cursorY,
          ctrlOffsetX: (Math.random() - 0.5) * W * 0.48,
          progress: 0,
          speed: 1.25 + Math.random() * 0.45,
          textColor: cursorInfo.lastVisibleColor || '#fde047',
          isHero: k === 0
        });
      }
      if (lyricTreeRuntime.flying.length > 72) {
        const dropped = lyricTreeRuntime.flying.splice(0, lyricTreeRuntime.flying.length - 72);
        dropped.forEach((f) => {
          lyricTreeRuntime.slotFilled[f.slotIdx] = true;
          lyricTreeRuntime.slotChars[f.slotIdx] = f.ch;
          lyricTreeRuntime.slotColors[f.slotIdx] = f.textColor;
        });
      }
    }

    lyricTreeRuntime.lastTypedChars = typedChars;
    lyricTreeRuntime.lastLine = curLine;
    lyricTreeRuntime.lastChar = curChar;

    // Step flying letters & decay landing flashes
    for (let i = 0; i < LYRIC_SLOT_COUNT; i++) {
      if (lyricTreeRuntime.slotPulse[i] > 0) {
        lyricTreeRuntime.slotPulse[i] = Math.max(0, lyricTreeRuntime.slotPulse[i] - dt * 1.8);
      }
    }
    for (let i = lyricTreeRuntime.flying.length - 1; i >= 0; i--) {
      const fl = lyricTreeRuntime.flying[i];
      fl.progress += fl.speed * dt;
      if (fl.progress >= 1) {
        lyricTreeRuntime.slotFilled[fl.slotIdx] = true;
        lyricTreeRuntime.slotChars[fl.slotIdx] = fl.ch;
        lyricTreeRuntime.slotColors[fl.slotIdx] = fl.textColor;
        lyricTreeRuntime.slotPulse[fl.slotIdx] = 1.0;
        lyricTreeRuntime.flying.splice(i, 1);
      }
    }

    // Count filled slots for ambient floor glow & star unlock
    let filledCount = 0;
    for (let i = 0; i < LYRIC_SLOT_COUNT; i++) {
      if (lyricTreeRuntime.slotFilled[i]) filledCount++;
    }
    const fillRatio = filledCount / LYRIC_SLOT_COUNT;

    // 5. Floor shadow + warm Christmas emerald/gold reflection under the 3D lyric pine
    ctx.save();
    const glowW = treeW * (0.45 + 0.55 * Math.max(0.25, fillRatio));
    const shadowG = ctx.createRadialGradient(cx, treeBaseY + 8 * sf, 4, cx, treeBaseY + 8 * sf, Math.max(14, glowW * 0.8));
    shadowG.addColorStop(0, 'rgba(2, 12, 16, 0.78)');
    shadowG.addColorStop(0.6, 'rgba(4, 20, 24, 0.34)');
    shadowG.addColorStop(1, 'transparent');
    ctx.fillStyle = shadowG;
    ctx.beginPath();
    ctx.ellipse(cx, treeBaseY + 8 * sf, Math.max(14, glowW * 0.8), Math.max(5, glowW * 0.16), 0, 0, Math.PI * 2);
    ctx.fill();

    const warmFloor = ctx.createRadialGradient(cx, treeBaseY + 4 * sf, 6, cx, treeBaseY + 4 * sf, Math.max(18, glowW * 1.1));
    warmFloor.addColorStop(0, 'rgba(74, 222, 128, ' + (0.18 * fillRatio + b * 0.08).toFixed(3) + ')');
    warmFloor.addColorStop(0.45, 'rgba(250, 204, 21, ' + (0.16 * fillRatio + b * 0.08).toFixed(3) + ')');
    warmFloor.addColorStop(1, 'transparent');
    ctx.fillStyle = warmFloor;
    ctx.beginPath();
    ctx.ellipse(cx, treeBaseY + 4 * sf, Math.max(18, glowW * 1.1), Math.max(6, glowW * 0.22), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6. 3D Cone Projection matching our festive pine motion!
    const fov = 3.4;
    const projectSlot = (slot) => {
      const a = slot.theta + angle;
      const x3 = Math.cos(a) * slot.r;
      const z3 = Math.sin(a) * slot.r;
      const persp = fov / (fov - z3 * 0.62);
      const sx = cx + x3 * (treeW * 0.5) * persp;
      const sy = treeBaseY - slot.h * treeH + z3 * (treeW * 0.09) * (1 - slot.h * 0.62);
      return { sx, sy, z: z3, persp };
    };

    // Subtle translucent evergreen core mist so the 3D letter pine silhouette reads vividly
    if (fillRatio > 0.05) {
      const topH = Math.min(0.96, 0.15 + fillRatio * 0.85);
      const coreGrad = ctx.createLinearGradient(cx, treeBaseY - topH * treeH, cx, treeBaseY);
      coreGrad.addColorStop(0, 'rgba(12, 74, 42, 0.10)');
      coreGrad.addColorStop(0.5, 'rgba(6, 48, 28, 0.28)');
      coreGrad.addColorStop(1, 'rgba(4, 28, 18, 0.36)');
      ctx.save();
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.moveTo(cx, treeBaseY - topH * treeH);
      ctx.lineTo(cx + treeW * 0.42, treeBaseY - treeH * 0.02);
      ctx.lineTo(cx - treeW * 0.42, treeBaseY - treeH * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 7. Project & depth-sort all landed 3D lyric letters back-to-front
    const projectedSlots = [];
    for (let i = 0; i < LYRIC_SLOT_COUNT; i++) {
      if (!lyricTreeRuntime.slotFilled[i]) continue;
      const sl = LYRIC_TREE_SLOTS[i];
      const pr = projectSlot(sl);
      projectedSlots.push({
        idx: i,
        slot: sl,
        sx: pr.sx,
        sy: pr.sy,
        z: pr.z,
        persp: pr.persp,
        ch: lyricTreeRuntime.slotChars[i] || '✦',
        textColor: lyricTreeRuntime.slotColors[i],
        pulse: lyricTreeRuntime.slotPulse[i]
      });
    }
    projectedSlots.sort((a, bItem) => a.z - bItem.z);

    // Draw subtle glowing golden spiral garland wire behind front letters
    if (projectedSlots.length > 6) {
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 110, ' + (0.16 + b * 0.10).toFixed(3) + ')';
      ctx.lineWidth = Math.max(0.8, 1.3 * sf);
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i < LYRIC_SLOT_COUNT; i++) {
        if (!lyricTreeRuntime.slotFilled[i]) { pen = false; continue; }
        const pr = projectSlot(LYRIC_TREE_SLOTS[i]);
        if (pr.z >= 0) {
          if (!pen) { ctx.moveTo(pr.sx, pr.sy); pen = true; }
          else ctx.lineTo(pr.sx, pr.sy);
        } else {
          pen = false;
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // Render each 3D lyric character with Christmas palette + real text/syntax colors!
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < projectedSlots.length; i++) {
      const it = projectedSlots[i];
      const depth = (it.z + 1) * 0.5; // 0 = far back, 1 = front
      const twinkle = 0.72 + 0.28 * Math.sin(tSec * 4.0 + it.slot.phase);
      const pulseBoost = 1 + it.pulse * 0.55;
      const role = it.slot.role;
      const baseFontPx = (9.5 + (1 - it.slot.h * 0.32) * 5.2) * sf * it.persp * pulseBoost * (1 + b * 0.08);
      const isSpecial = role === 'red-ornament' || role === 'gold-light';

      let fillCol;
      let glowCol = 'rgba(34, 197, 94, 0.75)';
      if (it.pulse > 0.35 && it.textColor) {
        fillCol = it.textColor;
        glowCol = '#fef08a';
      } else if (role === 'gold-light') {
        fillCol = depth > 0.45 ? '#fef08a' : '#ca8a04';
        glowCol = 'rgba(250, 204, 21, 0.92)';
      } else if (role === 'red-ornament') {
        fillCol = depth > 0.45 ? '#ff3b5c' : '#991b1b';
        glowCol = 'rgba(255, 59, 92, 0.88)';
      } else if (role === 'text-color' && it.textColor) {
        fillCol = it.textColor;
        glowCol = it.textColor;
      } else if (role === 'pine-bright') {
        fillCol = depth > 0.55 ? '#4ade80' : (depth > 0.3 ? '#22c55e' : '#14532d');
      } else {
        fillCol = depth > 0.55 ? '#22c55e' : (depth > 0.3 ? '#15803d' : '#0b3b20');
      }

      ctx.font = (isSpecial || it.pulse > 0.2 ? '700 ' : '600 ') + Math.max(7, Math.round(baseFontPx)) + 'px ' + fontFamily;
      ctx.globalAlpha = Math.min(1, (0.28 + depth * 0.72) * (role === 'gold-light' ? twinkle : 1));
      ctx.fillStyle = fillCol;
      if (depth > 0.52 || isSpecial || it.pulse > 0.15) {
        ctx.shadowColor = glowCol;
        ctx.shadowBlur = (isSpecial || it.pulse > 0.2 ? 12 : 6) * sf;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.fillText(it.ch, it.sx, it.sy);
    }
    ctx.restore();

    // 8. Draw ACTIVE RISING LETTERS flying from the bottom code line up into the 3D pine!
    if (lyricTreeRuntime.flying.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < lyricTreeRuntime.flying.length; i++) {
        const fl = lyricTreeRuntime.flying[i];
        const target = projectSlot(LYRIC_TREE_SLOTS[fl.slotIdx]);
        const u = easeOutCubic(fl.progress);
        const inv = 1 - u;

        // Quadratic Bézier + subtle swirling ascent
        const ctrlX = (fl.startX + target.sx) * 0.5 + fl.ctrlOffsetX * (1 - u * 0.5);
        const ctrlY = (fl.startY + target.sy) * 0.5 - H * 0.08;
        const fx = inv * inv * fl.startX + 2 * inv * u * ctrlX + u * u * target.sx;
        const fy = inv * inv * fl.startY + 2 * inv * u * ctrlY + u * u * target.sy;

        // Luminous rising trail dot slightly behind the flying letter
        const uPrev = Math.max(0, u - 0.10);
        const invP = 1 - uPrev;
        const px = invP * invP * fl.startX + 2 * invP * uPrev * ctrlX + uPrev * uPrev * target.sx;
        const py = invP * invP * fl.startY + 2 * invP * uPrev * ctrlY + uPrev * uPrev * target.sy;

        ctx.strokeStyle = fl.isHero ? (fl.textColor || '#fef08a') : 'rgba(74, 222, 128, 0.55)';
        ctx.lineWidth = Math.max(1.2, (fl.isHero ? 2.4 : 1.5) * sf);
        ctx.globalAlpha = (1 - u * 0.35) * 0.65;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(fx, fy);
        ctx.stroke();

        const fSize = Math.round((fl.isHero ? 16.5 : 13.0) * sf * (1.15 - u * 0.25));
        ctx.font = '700 ' + fSize + 'px ' + fontFamily;
        ctx.globalAlpha = Math.min(1, 0.85 + 0.15 * (1 - u));
        ctx.fillStyle = fl.isHero ? (fl.textColor || '#fef08a') : '#86efac';
        ctx.shadowColor = fl.isHero ? '#fef08a' : '#22c55e';
        ctx.shadowBlur = 14 * sf;
        ctx.fillText(fl.ch, fx, fy);
      }
      ctx.restore();
    }

    // 9. Crowning Beveled 3D Golden Star at the Apex once letters reach the upper tiers!
    const starGate = Math.max(fillRatio, buildProg * 0.5);
    if (starGate > 0.58) {
      const starAge = Math.min(1, (starGate - 0.58) / 0.32);
      const starEase = easeOutCubic(starAge);
      const starPop = easeOutBack(starAge) * (1 + b * 0.14);
      const apexY = treeBaseY - treeH;
      const starR = 22 * sf * starPop;
      const starYaw = Math.sin(tSec * 1.6) * 0.55;
      drawBeveledGoldenStar(ctx, cx, apexY - 10 * sf, starR, starR * 0.42, starYaw, starEase);
    }
  }

  // --- MAIN FESTIVE SCENE RENDERER (SHARED BETWEEN LIVE STAGE & 1080p60 EXPORTER!) ---
  function drawFestiveScene(ctx, W, H, tSec, elapsedSec, sceneType, opts) {
    if (!ctx || !sceneType || sceneType === 'off') return;
    const cfg = opts || {};
    const buildDur = Math.max(2.5, Number(cfg.buildSec) || 7);
    const snowIntensity = cfg.snowIntensity !== undefined ? Number(cfg.snowIntensity) : 0.7;
    const bass = Math.max(0, Math.min(1, Number(cfg.bass) || 0));
    const headerText = cfg.headerText !== undefined ? cfg.headerText : '';
    const greetingText = (cfg.greetingText || '2027').trim() || '2027';
    const buildProg = Math.max(0.05, Math.min(1, (Number(elapsedSec) || 0) / buildDur));
    const sf = Math.min(W, H) / 380;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();

    if (sceneType === 'lyric-tree') {
      drawLyricPineTree3D(ctx, W, H, tSec, buildProg, snowIntensity, bass, headerText);
    } else if (sceneType === 'new-year') {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#040615');
      sky.addColorStop(0.55, '#0c1130');
      sky.addColorStop(0.84, '#1f1238');
      sky.addColorStop(1, '#2b183a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      for (let i = 0; i < SKY_STARS.length; i++) {
        const st = SKY_STARS[i];
        ctx.fillStyle = '#fef9c3';
        ctx.globalAlpha = 0.25 + 0.65 * Math.abs(Math.sin(tSec * st.speed + st.phase));
        ctx.beginPath();
        ctx.arc(st.x * W, st.y * H, st.r * sf, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const mist = ctx.createRadialGradient(W / 2, H * 0.92, 10, W / 2, H * 0.92, W * 0.8);
      mist.addColorStop(0, 'rgba(250, 204, 21, ' + (0.28 + bass * 0.18).toFixed(3) + ')');
      mist.addColorStop(0.5, 'rgba(244, 114, 182, 0.10)');
      mist.addColorStop(1, 'transparent');
      ctx.fillStyle = mist;
      ctx.fillRect(0, H * 0.45, W, H * 0.55);

      stepFireworks(tSec, bass);
      drawFireworksLayer(ctx, W, H, tSec);

      const headerOff = headerText ? H * 0.08 : 0;
      const cy = H * 0.56 + headerOff * 0.5;
      const pop = easeOutBack(Math.min(1, buildProg * 1.45));
      const breathe = 1 + Math.sin(tSec * 2.2) * 0.025 + bass * 0.07;

      ctx.save();
      ctx.translate(W / 2, cy);
      ctx.scale(pop * breathe, pop * breathe);

      const yearSize = Math.round(Math.min(W * 0.25, H * 0.25));
      ctx.font = '800 ' + yearSize + 'px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const goldGrad = ctx.createLinearGradient(0, -yearSize * 0.55, 0, yearSize * 0.55);
      goldGrad.addColorStop(0, '#fef9c3');
      goldGrad.addColorStop(0.45, '#facc15');
      goldGrad.addColorStop(0.85, '#f59e0b');
      goldGrad.addColorStop(1, '#fef08a');
      ctx.fillStyle = goldGrad;
      ctx.shadowColor = 'rgba(250, 204, 21, 0.85)';
      ctx.shadowBlur = 24 * sf;
      ctx.fillText(greetingText, 0, 0, W * 0.88);

      ctx.shadowBlur = 12 * sf;
      ctx.font = '600 ' + Math.max(11, Math.round(yearSize * 0.19)) + 'px "JetBrains Mono", monospace';
      ctx.fillStyle = '#fde68a';
      ctx.fillText('✦  FELIZ AÑO NUEVO  ✦', 0, yearSize * 0.56);
      ctx.restore();

      drawWinterSnow(ctx, W, H, tSec, snowIntensity * 0.55);
    } else if (sceneType === 'snow-globe') {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#071722');
      sky.addColorStop(0.65, '#112c38');
      sky.addColorStop(1, '#1c3e4a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      drawWinterSnow(ctx, W, H, tSec, snowIntensity * 0.5);

      const headerH = headerText ? Math.max(36, H * 0.135) : 0;
      const availH = H - headerH;
      const globeR = Math.min(W * 0.38, availH * 0.37);
      const gcx = W / 2;
      const gcy = headerH + availH * 0.47;

      ctx.save();
      const baseTopY = gcy + globeR * 0.74;
      const pedW = globeR * 1.25;
      const pedH = globeR * 0.36;
      const pedGrad = ctx.createLinearGradient(gcx - pedW / 2, baseTopY, gcx + pedW / 2, baseTopY);
      pedGrad.addColorStop(0, '#451a03');
      pedGrad.addColorStop(0.35, '#92400e');
      pedGrad.addColorStop(0.5, '#b45309');
      pedGrad.addColorStop(1, '#451a03');
      ctx.fillStyle = pedGrad;
      ctx.beginPath();
      ctx.moveTo(gcx - pedW * 0.42, baseTopY);
      ctx.lineTo(gcx + pedW * 0.42, baseTopY);
      ctx.lineTo(gcx + pedW * 0.52, baseTopY + pedH);
      ctx.lineTo(gcx - pedW * 0.52, baseTopY + pedH);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fde68a';
      ctx.font = '700 ' + Math.max(9, Math.round(globeR * 0.115)) + 'px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(greetingText === '2027' ? 'FELIZ NAVIDAD' : greetingText.toUpperCase(), gcx, baseTopY + pedH * 0.62);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(gcx, gcy, globeR, 0, Math.PI * 2);
      ctx.clip();

      const innerSky = ctx.createRadialGradient(gcx, gcy - globeR * 0.2, 8, gcx, gcy, globeR);
      innerSky.addColorStop(0, '#123e4a');
      innerSky.addColorStop(1, '#061a24');
      ctx.fillStyle = innerSky;
      ctx.fillRect(gcx - globeR, gcy - globeR, globeR * 2, globeR * 2);

      ctx.fillStyle = '#dbeafe';
      ctx.beginPath();
      ctx.ellipse(gcx, gcy + globeR * 0.78, globeR * 0.96, globeR * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      drawChristmasTree3D(ctx, gcx, gcy + globeR * 0.58, globeR * 1.08, globeR * 1.15, tSec, buildProg, bass, 0.72);
      drawWinterSnow(ctx, W, H, tSec * 1.35, Math.min(1, snowIntensity + 0.2));
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(gcx, gcy, globeR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
      ctx.lineWidth = Math.max(1.5, 2.2 * sf);
      ctx.shadowColor = 'rgba(186, 230, 253, 0.45)';
      ctx.shadowBlur = 16 * sf;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(gcx, gcy, globeR * 0.88, Math.PI * 1.12, Math.PI * 1.42);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.lineWidth = Math.max(2, 4 * sf);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    } else {
      // 'christmas-tree' OR 'xmas-newyear-mix' — Photorealistic Studio Winter Pine Stage
      const isMix = sceneType === 'xmas-newyear-mix';
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      if (isMix) {
        sky.addColorStop(0, '#050b1c');
        sky.addColorStop(0.55, '#0b2236');
        sky.addColorStop(0.82, '#183747');
        sky.addColorStop(1, '#395764');
      } else {
        sky.addColorStop(0, '#071d26');
        sky.addColorStop(0.48, '#0e323c');
        sky.addColorStop(0.79, '#19454e');
        sky.addColorStop(1, '#3d6370');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Soft studio teal radial backdrop illumination behind tree (exact look of reference photo)
      const studioBackGlow = ctx.createRadialGradient(W / 2, H * 0.56, 12, W / 2, H * 0.56, W * 0.72);
      studioBackGlow.addColorStop(0, 'rgba(34, 96, 108, 0.34)');
      studioBackGlow.addColorStop(0.65, 'rgba(14, 48, 58, 0.12)');
      studioBackGlow.addColorStop(1, 'transparent');
      ctx.fillStyle = studioBackGlow;
      ctx.fillRect(0, 0, W, H);

      // Soft snowy spotlight floor plane at bottom of animation area
      const floorTopY = H * 0.79;
      const floorPool = ctx.createRadialGradient(W / 2, H * 0.94, W * 0.06, W / 2, H * 0.94, W * 0.68);
      floorPool.addColorStop(0, 'rgba(182, 212, 224, 0.56)');
      floorPool.addColorStop(0.55, 'rgba(124, 162, 176, 0.34)');
      floorPool.addColorStop(1, 'rgba(14, 42, 52, 0)');
      ctx.fillStyle = floorPool;
      ctx.fillRect(0, floorTopY - H * 0.08, W, H - (floorTopY - H * 0.08));

      if (isMix) {
        stepFireworks(tSec, bass);
        drawFireworksLayer(ctx, W, H * 0.80, tSec);
      }

      drawWinterSnow(ctx, W, H, tSec, snowIntensity);

      const headerH = headerText ? Math.max(36, H * 0.135) : 0;
      const usableH = H - headerH;
      const treeH = Math.min(usableH * 0.74, W * 0.88);
      const treeW = treeH * 0.82;
      const treeBaseY = headerH + usableH * 0.89;

      drawChristmasTree3D(ctx, W / 2, treeBaseY, treeW, treeH, tSec, buildProg, bass, 1);

      if (isMix && greetingText) {
        ctx.save();
        ctx.font = '700 ' + Math.max(12, Math.round(W * 0.044)) + 'px "JetBrains Mono", monospace';
        ctx.fillStyle = '#fde68a';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(250, 204, 21, 0.85)';
        ctx.shadowBlur = 12 * sf;
        ctx.fillText('✨ ' + greetingText + ' ✨', W / 2, H * 0.955);
        ctx.restore();
      }
    }

    drawTopHeaderBar(ctx, W, H, headerText);
    ctx.restore();
  }

  function renderLiveFestiveCanvas(tSec) {
    const d = CLS.dom;
    const state = CLS.state;
    if (!d.festiveCanvas || !state.festiveScene || state.festiveScene === 'off') return;

    const W = d.festiveCanvas.width;
    const H = d.festiveCanvas.height;
    const ctx = d.festiveCanvas.getContext('2d');
    if (!ctx) return;

    const elapsed = Math.max(0, tSec - (state.festiveAnimStartSec || 0));
    drawFestiveScene(ctx, W, H, tSec, elapsed, state.festiveScene, {
      buildSec: state.festiveBuildSec || 7,
      snowIntensity: (state.festiveSnowIntensity !== undefined ? state.festiveSnowIntensity : 70) / 100,
      headerText: state.festiveHeaderText || '',
      greetingText: state.festiveGreetingText || '2027',
      bass: state.liveAudioBass || 0
    });
  }

  function resetAnimationClock() {
    if (CLS.state) {
      CLS.state.festiveAnimStartSec = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
    }
    resetLyricTreeRuntime();
  }

  CLS.festive = {
    SCENES: {
      off: 'Normal (sin animación)',
      'lyric-tree': '✨ Pino de Letras 3D (Lyrics suben)',
      'christmas-tree': '🎄 Árbol de Navidad 3D',
      'new-year': '🎆 Año Nuevo 3D (Fuegos)',
      'xmas-newyear-mix': '🥂 Navidad + Año Nuevo Mix',
      'snow-globe': '❄️ Bola de Nieve 3D'
    },
    buildMultipliedLyricSlots,
    resetLyricTreeRuntime,
    drawFestiveScene,
    renderLiveFestiveCanvas,
    resetAnimationClock
  };
})();
