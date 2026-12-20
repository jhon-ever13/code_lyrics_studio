(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  const BAR_COUNT = 120;
  const HANDLE_HIT_PX = 12;
  const MIN_RANGE_GAP_SEC = 2;

  let peaks = [];
  let lastDecodedUrl = null;
  let decodeSeq = 0;
  let isScrubbing = false;
  let activeDragHandle = null; // 'start' | 'end' | null
  let hoverHandle = null; // 'start' | 'end' | null
  let lastAppliedRangeKey = '';
  let boundCanvasEl = null;

  function getDom() {
    return CLS.dom || {};
  }

  function getState() {
    return CLS.state || {};
  }

  function getCanvas() {
    const d = getDom();
    if (d.audioWaveformCanvas) return d.audioWaveformCanvas;
    if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      return document.getElementById('audioWaveformCanvas');
    }
    return null;
  }

  function getWrap() {
    const d = getDom();
    if (d.waveformWrap) return d.waveformWrap;
    if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      return document.getElementById('waveformWrap');
    }
    return null;
  }

  function getDurationSec() {
    const d = getDom();
    const state = getState();
    if (d.songAudio && isFinite(d.songAudio.duration) && d.songAudio.duration > 0) {
      return d.songAudio.duration;
    }
    if (isFinite(state.audioDurationSec) && state.audioDurationSec > 0) {
      return state.audioDurationSec;
    }
    if (typeof CLS.getEffectiveAudioRange === 'function') {
      const range = CLS.getEffectiveAudioRange();
      if (range && isFinite(range.durationSec) && range.durationSec > 0) {
        return range.durationSec;
      }
    }
    return 30;
  }

  function getActiveAccent() {
    const d = getDom();
    const key = (d.accentSelect && d.accentSelect.value) || 'red';
    if (CLS.ACCENTS && CLS.ACCENTS[key]) {
      return CLS.ACCENTS[key];
    }
    return {
      hex: '#ff1e38',
      glow: 'rgba(255, 30, 56, 0.82)',
      soft: 'rgba(255, 30, 56, 0.22)'
    };
  }

  function hexToRgba(hex, alpha) {
    const raw = String(hex || '').replace('#', '').trim();
    if (raw.length === 3) {
      const r = parseInt(raw[0] + raw[0], 16);
      const g = parseInt(raw[1] + raw[1], 16);
      const b = parseInt(raw[2] + raw[2], 16);
      return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
    }
    if (raw.length === 6) {
      const r = parseInt(raw.slice(0, 2), 16);
      const g = parseInt(raw.slice(2, 4), 16);
      const b = parseInt(raw.slice(4, 6), 16);
      if (isFinite(r) && isFinite(g) && isFinite(b)) {
        return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
      }
    }
    return 'rgba(255, 30, 56, ' + alpha + ')';
  }

  function hashSeed(str) {
    let h = 2166136261;
    const s = String(str || 'code_lyrics_studio');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 1337;
  }

  // Clean deterministic musical envelope fallback (120 normalized bars 0..1)
  function generateFallbackPeaks(seedStr, barCount) {
    const count = barCount || BAR_COUNT;
    const seed = hashSeed(seedStr);
    const phaseA = ((seed & 0xff) / 255) * Math.PI * 2;
    const phaseB = (((seed >>> 8) & 0xff) / 255) * Math.PI * 2;
    const phaseC = (((seed >>> 16) & 0xff) / 255) * Math.PI * 2;
    const out = new Array(count);

    for (let i = 0; i < count; i++) {
      const u = i / Math.max(1, count - 1);
      // Musical structure: gentle intro, verse/chorus swells, gentle outro
      const introOut = Math.sin(Math.min(1, u / 0.08) * (Math.PI / 2)) *
        Math.sin(Math.min(1, (1 - u) / 0.08) * (Math.PI / 2));
      const macro = 0.56 + 0.24 * Math.sin(u * Math.PI * 3.0 + phaseA) +
        0.14 * Math.cos(u * Math.PI * 7.0 + phaseB);
      const beatPulse = 0.14 * Math.abs(Math.sin(u * Math.PI * 24.0 + phaseC));
      const fine = 0.10 * Math.abs(Math.sin((i + 1) * 1.91 + phaseB * 2.3));
      const raw = (macro * 0.72 + beatPulse + fine) * (0.28 + 0.72 * introOut);
      out[i] = Number(Math.max(0.10, Math.min(0.96, raw)).toFixed(4));
    }
    return out;
  }

  function extractPeaksFromAudioBuffer(audioBuffer, barCount) {
    const count = barCount || BAR_COUNT;
    const totalSamples = audioBuffer && audioBuffer.length ? audioBuffer.length : 0;
    const numChannels = audioBuffer && audioBuffer.numberOfChannels ? audioBuffer.numberOfChannels : 0;
    if (totalSamples <= 0 || numChannels <= 0) {
      return generateFallbackPeaks('empty_buffer', count);
    }

    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = numChannels > 1 ? audioBuffer.getChannelData(1) : null;
    const samplesPerBar = Math.max(1, Math.floor(totalSamples / count));
    const stride = Math.max(1, Math.floor(samplesPerBar / 256));
    const rawBars = new Array(count);
    let maxVal = 0.0001;

    for (let b = 0; b < count; b++) {
      const start = Math.floor((b * totalSamples) / count);
      const end = Math.min(totalSamples, Math.floor(((b + 1) * totalSamples) / count));
      let sumSq = 0;
      let peakAbs = 0;
      let n = 0;

      for (let s = start; s < end; s += stride) {
        const sample = ch1 ? (ch0[s] + ch1[s]) * 0.5 : ch0[s];
        const abs = sample < 0 ? -sample : sample;
        if (abs > peakAbs) peakAbs = abs;
        sumSq += sample * sample;
        n++;
      }

      const rms = n > 0 ? Math.sqrt(sumSq / n) : 0;
      const blended = rms * 0.6 + peakAbs * 0.4;
      rawBars[b] = blended;
      if (blended > maxVal) maxVal = blended;
    }

    return rawBars.map((val) => {
      const norm = val / maxVal;
      const shaped = Math.pow(Math.max(0, Math.min(1, norm)), 0.85);
      return Number(Math.max(0.08, Math.min(0.98, shaped)).toFixed(4));
    });
  }

  function clamp01(val) {
    if (!isFinite(val)) return 0;
    return Math.max(0, Math.min(1, val));
  }

  function percentileValue(arr, p) {
    if (!arr || arr.length === 0) return 0;
    const copy = Array.from(arr);
    copy.sort((a, b) => a - b);
    const idx = Math.max(0, Math.min(copy.length - 1, Math.floor((copy.length - 1) * p)));
    return copy[idx] || 0;
  }

  function findLocalPeakNear(acNorm, centerLag, radius, minLag, maxLag) {
    let bestLag = Math.max(minLag, Math.min(maxLag, centerLag));
    let bestVal = acNorm[bestLag] !== undefined ? acNorm[bestLag] : -Infinity;
    const lo = Math.max(minLag, centerLag - radius);
    const hi = Math.min(maxLag, centerLag + radius);
    for (let lag = lo; lag <= hi; lag++) {
      const v = acNorm[lag];
      if (v !== undefined && v > bestVal) {
        bestVal = v;
        bestLag = lag;
      }
    }
    return { lag: bestLag, val: bestVal };
  }

  function buildFallbackAnalysis(durationSec) {
    const dur = Math.max(0, Number(durationSec) || 0);
    const peakStart = Number(Math.min(30, dur * 0.25).toFixed(2));
    const peakEnd = Number(Math.min(dur, peakStart + 35).toFixed(2));
    return {
      bpm: 0,
      energy: 0.5,
      beatStrength: 0.4,
      onsetDensity: 0.4,
      peakStartSec: peakStart,
      peakEndSec: peakEnd,
      introEndSec: 0,
      outroStartSec: Number(Math.max(0, dur - 2.0).toFixed(2)),
      durationSec: Number(dur.toFixed(2)),
      isEstimated: true
    };
  }

  function analyzeAudioBuffer(audioBuffer) {
    const ch0 = audioBuffer && typeof audioBuffer.getChannelData === 'function'
      ? audioBuffer.getChannelData(0)
      : null;
    const sampleRate = Math.max(1000, Number(audioBuffer && audioBuffer.sampleRate) || 44100);
    const totalSamples = (ch0 && ch0.length)
      ? ch0.length
      : (Number(audioBuffer && audioBuffer.length) || 0);
    const durationSec = (audioBuffer && isFinite(audioBuffer.duration) && audioBuffer.duration > 0)
      ? Number(audioBuffer.duration)
      : (totalSamples / sampleRate);

    if (!ch0 || totalSamples <= 0 || durationSec <= 0) {
      return buildFallbackAnalysis(durationSec || getDurationSec());
    }

    // 1. Extract ~100 Hz broadband RMS and high-pass transient RMS envelopes
    const hopSamples = Math.max(1, Math.round(sampleRate * 0.01));
    const frameRate = sampleRate / hopSamples;
    const numFrames = Math.max(1, Math.floor(totalSamples / hopSamples));
    const sampleStride = totalSamples > 20000000 ? Math.max(1, Math.floor(hopSamples / 64)) : 1;

    const frameRms = new Float32Array(numFrames);
    const frameHfRms = new Float32Array(numFrames);
    let maxRms = 0;
    let maxHfRms = 0;
    let totalSq = 0;

    for (let f = 0; f < numFrames; f++) {
      const start = f * hopSamples;
      const end = Math.min(totalSamples, start + hopSamples);
      let sumSq = 0;
      let diffSumSq = 0;
      let prev = start > 0 ? ch0[start - 1] : 0;
      let n = 0;

      for (let s = start; s < end; s += sampleStride) {
        const v = ch0[s] || 0;
        sumSq += v * v;
        const dv = v - prev;
        diffSumSq += dv * dv;
        prev = v;
        n++;
      }

      const rms = n > 0 ? Math.sqrt(sumSq / n) : 0;
      const hfRms = n > 0 ? Math.sqrt(diffSumSq / n) : 0;
      frameRms[f] = rms;
      frameHfRms[f] = hfRms;
      totalSq += rms * rms;
      if (rms > maxRms) maxRms = rms;
      if (hfRms > maxHfRms) maxHfRms = hfRms;
    }

    // Handle completely silent buffer safely
    if (maxRms <= 1e-7) {
      const winSec = Math.min(35, durationSec);
      return {
        bpm: 0,
        energy: 0,
        beatStrength: 0,
        onsetDensity: 0,
        peakStartSec: 0,
        peakEndSec: Number(winSec.toFixed(2)),
        introEndSec: 0,
        durationSec: Number(durationSec.toFixed(2)),
        isEstimated: false
      };
    }

    // 2. Energy metric (0..1), resistant to quiet intros/outros
    const activeThresh = maxRms * 0.08;
    let activeSqSum = 0;
    let activeFrames = 0;
    let firstActiveFrame = -1;
    let lastActiveFrame = -1;
    for (let f = 0; f < numFrames; f++) {
      if (frameRms[f] >= activeThresh) {
        activeSqSum += frameRms[f] * frameRms[f];
        activeFrames++;
        if (firstActiveFrame === -1) firstActiveFrame = f;
        lastActiveFrame = f;
      }
    }
    const activeRms = activeFrames > 0
      ? Math.sqrt(activeSqSum / activeFrames)
      : Math.sqrt(totalSq / numFrames);
    const p85Rms = percentileValue(frameRms, 0.85);
    const rawEnergy = 0.65 * activeRms + 0.35 * p85Rms;
    const energy = Number(clamp01(1 - Math.exp(-rawEnergy * 4.2)).toFixed(3));

    // 3. Peak 35s chorus/drop window (using sliding power + leading-edge tie-breaker)
    const windowSec = Math.min(35, durationSec);
    let peakStartSec = 0;
    let peakEndSec = windowSec;
    if (durationSec > 35.25) {
      const prefPow = new Float64Array(numFrames + 1);
      for (let f = 0; f < numFrames; f++) {
        prefPow[f + 1] = prefPow[f] + frameRms[f] * frameRms[f];
      }
      const winFrames = Math.max(1, Math.min(numFrames, Math.round(windowSec * frameRate)));
      const leadFrames = Math.max(1, Math.min(winFrames, Math.round(5 * frameRate)));
      const stepFrames = Math.max(1, Math.round(0.25 * frameRate));
      const maxStartFrame = Math.max(0, numFrames - winFrames);

      let bestScore = -1;
      let bestStartFrame = 0;
      for (let sf = 0; sf <= maxStartFrame; sf += stepFrames) {
        const winMean = (prefPow[sf + winFrames] - prefPow[sf]) / winFrames;
        const leadMean = (prefPow[sf + leadFrames] - prefPow[sf]) / leadFrames;
        const score = winMean + 0.05 * leadMean;
        if (score > bestScore) {
          bestScore = score;
          bestStartFrame = sf;
        }
      }
      // Also check exact end boundary
      if (maxStartFrame % stepFrames !== 0) {
        const sf = maxStartFrame;
        const winMean = (prefPow[sf + winFrames] - prefPow[sf]) / winFrames;
        const leadMean = (prefPow[sf + leadFrames] - prefPow[sf]) / leadFrames;
        const score = winMean + 0.05 * leadMean;
        if (score > bestScore) {
          bestStartFrame = sf;
        }
      }

      peakStartSec = Math.max(0, Math.min(durationSec - windowSec, bestStartFrame / frameRate));
      peakEndSec = Math.min(durationSec, peakStartSec + windowSec);
    }

    // 4. Intro end detection (where sustained energy rises above initial quiet intro)
    let introEndSec = 0;
    const smoothWin = Math.max(1, Math.round(0.5 * frameRate));
    const prefRms = new Float64Array(numFrames + 1);
    for (let f = 0; f < numFrames; f++) {
      prefRms[f + 1] = prefRms[f] + frameRms[f];
    }
    const smoothRms = new Float32Array(numFrames);
    for (let f = 0; f < numFrames; f++) {
      const a = Math.max(0, f - Math.floor(smoothWin * 0.5));
      const b = Math.min(numFrames, a + smoothWin);
      smoothRms[f] = (prefRms[b] - prefRms[a]) / Math.max(1, b - a);
    }

    const initFrames = Math.max(1, Math.min(numFrames, Math.round(1.5 * frameRate)));
    let initSum = 0;
    for (let f = 0; f < initFrames; f++) initSum += smoothRms[f];
    const initialRms = initSum / initFrames;
    const activeMedianRms = percentileValue(smoothRms, 0.6);

    if (activeMedianRms > 1e-6 && initialRms < activeMedianRms * 0.55) {
      const riseThresh = Math.max(activeMedianRms * 0.42, initialRms * 1.8);
      const sustainFrames = Math.max(1, Math.round(1.2 * frameRate));
      const maxSearchFrame = Math.min(
        numFrames - sustainFrames,
        Math.round(Math.min(durationSec * 0.45, 45) * frameRate)
      );
      let runLen = 0;
      for (let f = 0; f <= maxSearchFrame + sustainFrames && f < numFrames; f++) {
        if (smoothRms[f] >= riseThresh) {
          runLen++;
          if (runLen >= sustainFrames) {
            const riseStartFrame = Math.max(0, f - sustainFrames + 1);
            introEndSec = Math.max(0, Math.min(Math.max(0, durationSec - 2), riseStartFrame / frameRate));
            break;
          }
        } else {
          runLen = 0;
        }
      }
    }

    // 5. Amplitude-hierarchy-preserving onset flux envelope + adaptive local threshold + Gaussian smoothing
    const invMaxRms = maxRms > 1e-7 ? (1 / maxRms) : 0;
    const invMaxHf = maxHfRms > 1e-7 ? (1 / maxHfRms) : 0;
    const env = new Float32Array(numFrames);
    for (let f = 0; f < numFrames; f++) {
      env[f] = 0.90 * Math.pow(frameRms[f] * invMaxRms, 0.85) +
        0.10 * Math.pow(frameHfRms[f] * invMaxHf, 0.85);
    }

    const rawFlux = new Float32Array(numFrames);
    rawFlux[0] = 0;
    for (let f = 1; f < numFrames; f++) {
      const diff = env[f] - env[f - 1];
      rawFlux[f] = diff > 0 ? diff : 0;
    }

    const prefFlux = new Float64Array(numFrames + 1);
    for (let f = 0; f < numFrames; f++) {
      prefFlux[f + 1] = prefFlux[f] + rawFlux[f];
    }

    const localRad = Math.max(4, Math.round(0.15 * frameRate));
    const flux = new Float32Array(numFrames);
    for (let f = 0; f < numFrames; f++) {
      const a = Math.max(0, f - localRad);
      const b = Math.min(numFrames, f + localRad + 1);
      const localMean = (prefFlux[b] - prefFlux[a]) / Math.max(1, b - a);
      const val = rawFlux[f] - localMean * 0.85;
      flux[f] = val > 0 ? val : 0;
    }

    // 5-tap Gaussian smoothing (~±20ms) for fractional-frame tempo precision
    const smoothFlux = new Float32Array(numFrames);
    const k0 = 0.10, k1 = 0.233, k2 = 0.334;
    for (let f = 0; f < numFrames; f++) {
      const fm2 = f >= 2 ? flux[f - 2] : 0;
      const fm1 = f >= 1 ? flux[f - 1] : 0;
      const fp1 = f + 1 < numFrames ? flux[f + 1] : 0;
      const fp2 = f + 2 < numFrames ? flux[f + 2] : 0;
      smoothFlux[f] = k0 * (fm2 + fp2) + k1 * (fm1 + fp1) + k2 * flux[f];
    }

    // 6. Onset density (0..1) via peak picking on adaptive onset flux
    let fluxSum = 0;
    for (let f = 0; f < numFrames; f++) fluxSum += flux[f];
    const fluxMean = fluxSum / numFrames;
    let fluxVarSum = 0;
    for (let f = 0; f < numFrames; f++) {
      const d = flux[f] - fluxMean;
      fluxVarSum += d * d;
    }
    const fluxStd = Math.sqrt(fluxVarSum / numFrames);
    const onsetPeakThresh = fluxMean + 0.75 * fluxStd;
    const minPeakGap = Math.max(2, Math.round(0.06 * frameRate));
    let onsetCount = 0;
    let lastOnsetFrame = -minPeakGap;
    if (fluxStd > 1e-6) {
      for (let f = 1; f < numFrames - 1; f++) {
        if (
          f - lastOnsetFrame >= minPeakGap &&
          flux[f] > onsetPeakThresh &&
          flux[f] >= flux[f - 1] &&
          flux[f] > flux[f + 1]
        ) {
          onsetCount++;
          lastOnsetFrame = f;
        }
      }
    }
    const activeSpanFrames = (firstActiveFrame >= 0 && lastActiveFrame > firstActiveFrame)
      ? (lastActiveFrame - firstActiveFrame + 1)
      : numFrames;
    const activeDurSec = Math.max(0.5, activeSpanFrames / frameRate);
    const onsetsPerSec = onsetCount / activeDurSec;
    const onsetDensity = Number(clamp01(onsetsPerSec / 5.5).toFixed(3));

    // 7. Unbiased onset-flux autocorrelation across 62..178 BPM
    const maxAcFrames = Math.min(numFrames, Math.round(240 * frameRate));
    let acOffset = 0;
    if (numFrames > maxAcFrames) {
      const peakCenterFrame = Math.round(((peakStartSec + peakEndSec) * 0.5) * frameRate);
      acOffset = Math.max(0, Math.min(numFrames - maxAcFrames, peakCenterFrame - Math.floor(maxAcFrames * 0.5)));
    }

    const acN = maxAcFrames;
    let sfMean = 0;
    for (let i = 0; i < acN; i++) sfMean += smoothFlux[acOffset + i];
    sfMean /= Math.max(1, acN);

    const centered = new Float32Array(acN);
    let zeroLagPower = 0;
    for (let i = 0; i < acN; i++) {
      const v = smoothFlux[acOffset + i] - sfMean;
      centered[i] = v;
      zeroLagPower += v * v;
    }
    const variance = zeroLagPower / Math.max(1, acN);

    let bpm = 0;
    let beatStrength = 0;

    const minLag = Math.max(2, Math.floor((60 / 178) * frameRate));
    const maxLag = Math.min(Math.floor(acN / 2) - 1, Math.ceil((60 / 62) * frameRate));

    if (variance > 1e-8 && maxLag > minLag + 2) {
      const maxComputeLag = Math.min(acN - 2, maxLag * 2 + 2);
      const acNorm = new Float64Array(maxComputeLag + 1);

      for (let lag = Math.max(1, minLag - 1); lag <= maxComputeLag; lag++) {
        let sum = 0;
        const limit = acN - lag;
        for (let i = 0; i < limit; i++) {
          sum += centered[i] * centered[i + lag];
        }
        acNorm[lag] = (sum / Math.max(1, limit)) / variance;
      }

      // Score lags 62..178 BPM with gentle harmonic reinforcement + wide musical prior (~112 BPM)
      let bestLag = minLag;
      let bestWeightedScore = -Infinity;
      let bestRawCorr = 0;

      for (let lag = minLag; lag <= maxLag; lag++) {
        const raw = acNorm[lag];
        const dblLag = lag * 2;
        const harmonic = (dblLag <= maxComputeLag && acNorm[dblLag] > 0) ? acNorm[dblLag] : 0;
        const combined = 0.85 * raw + 0.15 * harmonic;

        const candBpm = (60 * frameRate) / lag;
        const octDist = Math.log2(candBpm / 112);
        const prior = Math.exp(-0.5 * (octDist / 0.85) * (octDist / 0.85));
        const weighted = combined * prior;

        if (weighted > bestWeightedScore) {
          bestWeightedScore = weighted;
          bestLag = lag;
          bestRawCorr = raw;
        }
      }

      // Fundamental-vs-subharmonic check: if half-lag (double tempo) has almost full beat correlation,
      // promote to the true faster fundamental (keeps <= 175 BPM, avoids half-time lock on fast tracks).
      const halfLagApprox = Math.round(bestLag / 2);
      if (halfLagApprox >= minLag && halfLagApprox <= maxLag && bestRawCorr > 0.15) {
        const halfPeak = findLocalPeakNear(acNorm, halfLagApprox, 1, minLag, maxLag);
        const halfBpm = (60 * frameRate) / halfPeak.lag;
        if (halfBpm <= 175.5 && halfPeak.val >= 0.86 * bestRawCorr && halfPeak.val >= 0.25) {
          bestLag = halfPeak.lag;
          bestRawCorr = halfPeak.val;
        }
      }

      if (bestRawCorr >= 0.06) {
        // Parabolic peak interpolation for sub-frame BPM precision
        let refinedLag = bestLag;
        if (bestLag > minLag && bestLag < maxLag) {
          const y0 = acNorm[bestLag - 1];
          const y1 = acNorm[bestLag];
          const y2 = acNorm[bestLag + 1];
          const denom = y0 - 2 * y1 + y2;
          if (Math.abs(denom) > 1e-9 && y1 >= y0 && y1 >= y2) {
            const delta = (0.5 * (y0 - y2)) / denom;
            if (isFinite(delta) && Math.abs(delta) <= 0.5) {
              refinedLag = bestLag + delta;
            }
          }
        }

        let estBpm = (60 * frameRate) / Math.max(1, refinedLag);
        while (estBpm > 0 && estBpm < 65) estBpm *= 2;
        while (estBpm > 175) estBpm /= 2;
        bpm = Math.round(Math.max(65, Math.min(175, estBpm)));
        beatStrength = Number(clamp01(Math.pow(clamp01(bestRawCorr), 0.72)).toFixed(3));
      }
    }

    // Detect vocal/active outro cutoff so plain lyrics finish cleanly before trailing fadeout silence
    let outroStartSec = Math.max(0, durationSec - 2.0);
    if (lastActiveFrame > 0) {
      const lastActiveSec = lastActiveFrame / frameRate;
      const tailFloor = activeMedianRms * 0.25;
      let sustEndFrame = lastActiveFrame;
      for (let f = lastActiveFrame; f >= Math.floor(numFrames * 0.55); f--) {
        if (smoothRms[f] >= tailFloor) {
          sustEndFrame = f;
          break;
        }
      }
      const sustEndSec = sustEndFrame / frameRate;
      outroStartSec = Math.min(durationSec - 0.8, Math.max(durationSec * 0.6, Math.min(lastActiveSec, sustEndSec + 0.8)));
    }

    return {
      bpm: bpm,
      energy: energy,
      beatStrength: beatStrength,
      onsetDensity: onsetDensity,
      peakStartSec: Number(peakStartSec.toFixed(2)),
      peakEndSec: Number(peakEndSec.toFixed(2)),
      introEndSec: Number(introEndSec.toFixed(2)),
      outroStartSec: Number(Math.max(0, outroStartSec).toFixed(2)),
      durationSec: Number(durationSec.toFixed(2)),
      isEstimated: false
    };
  }

  function notifyAudioAnalysis(analysis) {
    const state = getState();
    state.audioAnalysis = analysis;
    if (analysis && isFinite(analysis.durationSec) && analysis.durationSec > 0 && !(state.audioDurationSec > 0)) {
      state.audioDurationSec = analysis.durationSec;
    }
    if (typeof CLS.onAudioAnalysisReady === 'function') {
      try {
        CLS.onAudioAnalysisReady(analysis);
      } catch (e) {
        // Ignore callback errors so waveform stays responsive
      }
    }
  }

  function decodeBufferCompat(audioCtx, arrayBuffer) {
    return new Promise((resolve, reject) => {
      try {
        const result = audioCtx.decodeAudioData(
          arrayBuffer,
          (decoded) => resolve(decoded),
          (err) => reject(err || new Error('decodeAudioData failed'))
        );
        if (result && typeof result.then === 'function') {
          result.then(resolve, reject);
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  async function decodeAudioUrl(url) {
    if (!url) {
      clear();
      return [];
    }

    const wrap = getWrap();
    if (wrap && wrap.classList) {
      wrap.classList.remove('hidden');
    }

    if (url === lastDecodedUrl && peaks.length === BAR_COUNT) {
      draw();
      return peaks.slice();
    }

    const mySeq = ++decodeSeq;
    lastDecodedUrl = url;

    // Paint an immediate deterministic envelope while decoding so UI responds instantly
    peaks = generateFallbackPeaks(url, BAR_COUNT);
    draw();

    let tempCtx = null;
    try {
      if (typeof fetch !== 'function') {
        throw new Error('fetch unavailable');
      }
      const Ctx = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
      if (!Ctx) {
        throw new Error('AudioContext unavailable');
      }

      const response = await fetch(url);
      if (!response || !response.ok) {
        throw new Error('Audio fetch failed');
      }
      const arrayBuf = await response.arrayBuffer();
      if (mySeq !== decodeSeq) return [];

      tempCtx = new Ctx();
      const decodedBuffer = await decodeBufferCompat(tempCtx, arrayBuf);
      if (mySeq !== decodeSeq) return [];

      peaks = extractPeaksFromAudioBuffer(decodedBuffer, BAR_COUNT);
      const analysis = analyzeAudioBuffer(decodedBuffer);
      notifyAudioAnalysis(analysis);
      draw();
      return peaks.slice();
    } catch (err) {
      if (mySeq !== decodeSeq) return [];
      peaks = generateFallbackPeaks(url, BAR_COUNT);
      const dur = getDurationSec();
      const fallbackAnalysis = buildFallbackAnalysis(dur);
      notifyAudioAnalysis(fallbackAnalysis);
      draw();
      return peaks.slice();
    } finally {
      if (tempCtx && typeof tempCtx.close === 'function') {
        try {
          const p = tempCtx.close();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (e) {
          // Ignore close errors
        }
      }
    }
  }

  function seekToClientX(canvas, clientX) {
    if (!canvas || typeof canvas.getBoundingClientRect !== 'function') return;
    const rect = canvas.getBoundingClientRect();
    if (!rect || !rect.width) return;

    const d = getDom();
    const state = getState();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const duration = getDurationSec();
    const targetSec = Number((ratio * duration).toFixed(3));

    if (d.songAudio && state.audioUrl) {
      try {
        d.songAudio.currentTime = targetSec;
      } catch (e) {
        // Ignore seek errors while media is still loading
      }
    } else if (state.ytSyncActive) {
      state.ytCurrentTimeSec = targetSec;
    }

    if (d.audioClockLabel) {
      d.audioClockLabel.textContent = typeof CLS.formatSecondsLabel === 'function'
        ? CLS.formatSecondsLabel(targetSec)
        : targetSec.toFixed(1) + 's';
    }

    state.lastAudioSyncedCharKey = '';
    if (typeof CLS.stepAudioTimelineSync === 'function') {
      CLS.stepAudioTimelineSync(true);
    }

    draw(targetSec);
  }

  function formatCompactMmSs(sec) {
    const safe = Math.max(0, Math.round(Number(sec) || 0));
    const mins = Math.floor(safe / 60);
    const rem = String(safe % 60).padStart(2, '0');
    return String(mins).padStart(2, '0') + ':' + rem;
  }

  function getActiveRangeSec() {
    const state = getState();
    const duration = Math.max(0.1, getDurationSec());
    const startSec = Math.max(0, Math.min(duration, Number(state.audioStartSec) || 0));
    const rawEnd = Number(state.audioEndSec) || 0;
    const endSec = (rawEnd > startSec + 0.1) ? Math.min(duration, rawEnd) : duration;
    return { duration: duration, startSec: startSec, endSec: endSec };
  }

  function hitTestRangeHandle(canvas, clientX) {
    if (!canvas || typeof canvas.getBoundingClientRect !== 'function') return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect || !rect.width) return null;

    const range = getActiveRangeSec();
    const localX = clientX - rect.left;
    const startPx = (range.startSec / range.duration) * rect.width;
    const endPx = (range.endSec / range.duration) * rect.width;
    const distStart = Math.abs(localX - startPx);
    const distEnd = Math.abs(localX - endPx);

    if (distStart <= HANDLE_HIT_PX && distEnd <= HANDLE_HIT_PX) {
      if (Math.abs(distStart - distEnd) < 0.5) {
        return localX >= endPx ? 'end' : 'start';
      }
      return distStart <= distEnd ? 'start' : 'end';
    }
    if (distStart <= HANDLE_HIT_PX) return 'start';
    if (distEnd <= HANDLE_HIT_PX) return 'end';
    return null;
  }

  function applyRangeHandleDrag(canvas, clientX, handle, forceEmit) {
    if (!canvas || typeof canvas.getBoundingClientRect !== 'function' || !handle) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect || !rect.width) return;

    const state = getState();
    const range = getActiveRangeSec();
    const duration = range.duration;
    const minGap = Math.min(MIN_RANGE_GAP_SEC, Math.max(0.2, duration * 0.5));
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const targetSec = ratio * duration;

    let newStart = range.startSec;
    let newEnd = range.endSec;

    if (handle === 'start') {
      newStart = Math.max(0, Math.min(newEnd - minGap, targetSec));
    } else if (handle === 'end') {
      newEnd = Math.max(newStart + minGap, Math.min(duration, targetSec));
    }

    newStart = Number(newStart.toFixed(1));
    newEnd = Number(newEnd.toFixed(1));
    if (newEnd - newStart < minGap) {
      if (handle === 'start') newStart = Number(Math.max(0, newEnd - minGap).toFixed(1));
      else newEnd = Number(Math.min(duration, newStart + minGap).toFixed(1));
    }

    const rangeKey = newStart.toFixed(1) + ':' + newEnd.toFixed(1);
    if (!forceEmit && rangeKey === lastAppliedRangeKey) {
      draw();
      return;
    }
    lastAppliedRangeKey = rangeKey;

    state.audioStartSec = newStart;
    state.audioEndSec = newEnd;

    if (typeof CLS.applyAudioRangeChange === 'function') {
      CLS.applyAudioRangeChange(newStart, newEnd, true);
    }

    draw();
  }

  function bindCanvas() {
    const canvas = getCanvas();
    if (!canvas || boundCanvasEl === canvas) return false;
    boundCanvasEl = canvas;

    if (canvas.style) {
      canvas.style.touchAction = 'none';
    }

    canvas.addEventListener('pointerdown', (e) => {
      const clientX = e && typeof e.clientX === 'number' ? e.clientX : null;
      const hit = clientX !== null ? hitTestRangeHandle(canvas, clientX) : null;

      if (typeof canvas.setPointerCapture === 'function' && e && e.pointerId !== undefined) {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (err) {
          // Ignore capture errors
        }
      }

      if (hit) {
        activeDragHandle = hit;
        isScrubbing = false;
        lastAppliedRangeKey = '';
        if (canvas.style) canvas.style.cursor = 'ew-resize';
        draw();
        return;
      }

      activeDragHandle = null;
      isScrubbing = true;
      if (clientX !== null) {
        seekToClientX(canvas, clientX);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      const clientX = e && typeof e.clientX === 'number' ? e.clientX : null;
      if (activeDragHandle) {
        if (clientX !== null) {
          applyRangeHandleDrag(canvas, clientX, activeDragHandle, false);
        }
        return;
      }
      if (isScrubbing) {
        if (clientX !== null) {
          seekToClientX(canvas, clientX);
        }
        return;
      }
      if (clientX !== null && canvas.style) {
        const nextHover = hitTestRangeHandle(canvas, clientX);
        if (nextHover !== hoverHandle) {
          hoverHandle = nextHover;
          canvas.style.cursor = hoverHandle ? 'ew-resize' : 'pointer';
          draw();
        }
      }
    });

    const endPointer = (e, shouldCommit) => {
      const clientX = e && typeof e.clientX === 'number' ? e.clientX : null;
      if (typeof canvas.releasePointerCapture === 'function' && e && e.pointerId !== undefined) {
        try {
          canvas.releasePointerCapture(e.pointerId);
        } catch (err) {
          // Ignore release errors
        }
      }

      if (activeDragHandle) {
        const handle = activeDragHandle;
        activeDragHandle = null;
        if (shouldCommit && clientX !== null) {
          applyRangeHandleDrag(canvas, clientX, handle, true);
        } else {
          draw();
        }
        if (canvas.style) {
          hoverHandle = clientX !== null ? hitTestRangeHandle(canvas, clientX) : null;
          canvas.style.cursor = hoverHandle ? 'ew-resize' : 'pointer';
        }
        return;
      }

      if (!isScrubbing) return;
      isScrubbing = false;
      if (shouldCommit && clientX !== null) {
        seekToClientX(canvas, clientX);
      }
    };

    canvas.addEventListener('pointerup', (e) => endPointer(e, true));
    canvas.addEventListener('pointercancel', (e) => endPointer(e, false));
    canvas.addEventListener('pointerleave', () => {
      if (!activeDragHandle && hoverHandle) {
        hoverHandle = null;
        if (canvas.style) canvas.style.cursor = 'pointer';
        draw();
      }
    });
    return true;
  }

  function fillRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fill();
      return;
    }
    ctx.fillRect(x, y, w, h);
  }

  function draw(currentSec) {
    const canvas = getCanvas();
    if (!canvas || typeof canvas.getContext !== 'function') return false;

    const wrap = getWrap();
    if (wrap && wrap.classList && wrap.classList.contains('hidden')) {
      return false;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const d = getDom();
    const state = getState();
    const W = Number(canvas.width) || 520;
    const H = Number(canvas.height) || 68;
    const duration = Math.max(0.1, getDurationSec());

    let playSec = Number(currentSec);
    if (!isFinite(playSec)) {
      playSec = state.ytSyncActive
        ? (Number(state.ytCurrentTimeSec) || 0)
        : (d.songAudio ? (Number(d.songAudio.currentTime) || 0) : 0);
    }
    playSec = Math.max(0, Math.min(duration, playSec));

    const startSec = Math.max(0, Math.min(duration, Number(state.audioStartSec) || 0));
    const rawEnd = Number(state.audioEndSec) || 0;
    const endSec = (rawEnd > startSec + 0.1) ? Math.min(duration, rawEnd) : duration;

    const startX = (startSec / duration) * W;
    const endX = (endSec / duration) * W;
    const playX = Math.max(1.5, Math.min(W - 1.5, (playSec / duration) * W));

    const accent = getActiveAccent();
    const bars = peaks.length === BAR_COUNT ? peaks : generateFallbackPeaks(lastDecodedUrl || 'preview', BAR_COUNT);

    if (typeof ctx.save === 'function') ctx.save();
    ctx.clearRect(0, 0, W, H);

    // 1. Sleek dark glass background
    if (typeof ctx.createLinearGradient === 'function') {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, 'rgba(18, 20, 31, 0.96)');
      bgGrad.addColorStop(0.5, 'rgba(11, 13, 21, 0.98)');
      bgGrad.addColorStop(1, 'rgba(8, 9, 15, 0.98)');
      ctx.fillStyle = bgGrad;
    } else {
      ctx.fillStyle = '#0c0e16';
    }
    fillRoundedRect(ctx, 0, 0, W, H, 8);

    // Top glass highlight edge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(1, 1, Math.max(0, W - 2), 1);

    // 2. Illuminated [audioStartSec, audioEndSec] active range region
    const rangeW = Math.max(0, endX - startX);
    if (rangeW > 0) {
      if (typeof ctx.createLinearGradient === 'function') {
        const rangeGrad = ctx.createLinearGradient(startX, 0, endX, 0);
        rangeGrad.addColorStop(0, hexToRgba(accent.hex, 0.16));
        rangeGrad.addColorStop(0.5, hexToRgba(accent.hex, 0.11));
        rangeGrad.addColorStop(1, hexToRgba(accent.hex, 0.16));
        ctx.fillStyle = rangeGrad;
      } else {
        ctx.fillStyle = accent.soft || 'rgba(255, 30, 56, 0.14)';
      }
      ctx.fillRect(startX, 0, rangeW, H);
    }

    // 2.5 Subtle gold Chorus/Peak window band & dot when audioAnalysis is available
    const analysis = state.audioAnalysis;
    const hasPeakMarker = Boolean(
      analysis &&
      isFinite(analysis.peakStartSec) &&
      analysis.peakStartSec >= 0 &&
      analysis.peakStartSec <= duration + 0.05
    );
    if (hasPeakMarker) {
      const peakStartX = Math.max(4, Math.min(W - 4, (analysis.peakStartSec / duration) * W));
      const peakEndSecVal = isFinite(analysis.peakEndSec) && analysis.peakEndSec > analysis.peakStartSec
        ? Math.min(duration, analysis.peakEndSec)
        : Math.min(duration, analysis.peakStartSec + 35);
      const peakEndX = Math.max(peakStartX, Math.min(W - 2, (peakEndSecVal / duration) * W));

      // Subtle gold top bar over peak chorus energy window
      ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
      ctx.fillRect(peakStartX, 1, Math.max(2, peakEndX - peakStartX), 2.5);
    }

    // Center horizon hairline
    const centerY = Math.round(H * 0.56);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(0, centerY, W, 1);

    // 3. Waveform bars (dimmed outside active range, illuminated inside range)
    const padX = 6;
    const usableW = Math.max(10, W - padX * 2);
    const step = usableW / bars.length;
    const barW = Math.max(1.4, step * 0.62);
    const maxHalfH = Math.max(8, (H - 22) * 0.5);

    const outOfRangeColor = 'rgba(148, 163, 184, 0.22)';
    const inRangeIdleColor = hexToRgba(accent.hex, 0.52);
    const inRangePlayedColor = hexToRgba(accent.hex, 0.96);

    for (let i = 0; i < bars.length; i++) {
      const amp = Math.max(0.06, Math.min(1, Number(bars[i]) || 0.1));
      const barCenterX = padX + (i + 0.5) * step;
      const barSec = (barCenterX / W) * duration;
      const inRange = barSec >= startSec - 0.02 && barSec <= endSec + 0.02;
      const played = barSec <= playSec;

      if (!inRange) {
        ctx.fillStyle = outOfRangeColor;
      } else if (played) {
        ctx.fillStyle = inRangePlayedColor;
      } else {
        ctx.fillStyle = inRangeIdleColor;
      }

      const barH = Math.max(3, amp * maxHalfH * 2);
      const bx = barCenterX - barW * 0.5;
      const by = centerY - barH * 0.5;
      fillRoundedRect(ctx, bx, by, barW, barH, barW * 0.5);
    }

    // 4. Verse marker dots from state.syncedVerses
    const verses = Array.isArray(state.syncedVerses) ? state.syncedVerses : [];
    const syncOffset = Number(state.audioSyncOffsetSec) || 0;
    if (verses.length > 0) {
      for (let i = 0; i < verses.length; i++) {
        const v = verses[i];
        if (!v) continue;
        const vTime = Math.max(0, (Number(v.time) || 0) + syncOffset);
        if (vTime > duration + 0.05) continue;
        const vx = Math.max(4, Math.min(W - 4, (vTime / duration) * W));
        const isNear = Math.abs(vTime - playSec) <= 0.45;

        // Subtle marker stem
        ctx.fillStyle = isNear ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(vx - 0.5, 9, 1, 6);

        // Verse dot
        ctx.beginPath();
        ctx.arc(vx, 7, isNear ? 3.1 : 2.2, 0, Math.PI * 2);
        ctx.fillStyle = isNear ? '#ffffff' : hexToRgba(accent.hex, 0.92);
        ctx.fill();
      }
    }

    // 4.5 Gold chorus peak indicator dot + compact "Coro" label
    if (hasPeakMarker) {
      const peakX = Math.max(6, Math.min(W - 6, (analysis.peakStartSec / duration) * W));
      ctx.fillStyle = 'rgba(251, 191, 36, 0.36)';
      ctx.fillRect(peakX - 0.5, 11, 1, Math.max(8, H - 22));

      ctx.beginPath();
      ctx.arc(peakX, 9.5, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();

      if (typeof ctx.fillText === 'function') {
        ctx.font = '600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        const coroText = 'Coro';
        const labelW = typeof ctx.measureText === 'function' ? ctx.measureText(coroText).width : 24;
        const placeLeft = peakX + 6 + labelW > W - 6;
        const tx = placeLeft ? Math.max(4, peakX - 6 - labelW) : Math.min(W - labelW - 4, peakX + 5);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        fillRoundedRect(ctx, tx - 2.5, 3.5, labelW + 5, 11.5, 3);
        ctx.fillStyle = '#fde68a';
        ctx.textBaseline = 'middle';
        ctx.fillText(coroText, tx, 9.5);
      }
    }

    // 4.8 Draggable Start (emerald) & End (rose) range boundary handles with mm:ss badges
    const startHandleX = Math.max(3, Math.min(W - 8, startX));
    const endHandleX = Math.max(8, Math.min(W - 3, endX));
    const startActive = activeDragHandle === 'start' || hoverHandle === 'start';
    const endActive = activeDragHandle === 'end' || hoverHandle === 'end';

    const drawRangeHandle = (hx, isStart, isActive, labelText, labelOnTop) => {
      const lineColor = isStart
        ? (isActive ? '#34d399' : '#10b981')
        : (isActive ? '#fb7185' : '#f43f5e');
      const pillBg = isStart ? 'rgba(6, 78, 59, 0.90)' : 'rgba(136, 19, 55, 0.90)';
      const pillText = isStart ? '#a7f3d0' : '#fecdd3';

      // Vertical handle rail
      ctx.fillStyle = lineColor;
      ctx.fillRect(hx - 1.25, 2, 2.5, Math.max(0, H - 4));

      // Draggable center grip tab
      const gripW = isActive ? 8 : 7;
      const gripH = 18;
      const gx = Math.max(1, Math.min(W - gripW - 1, hx - gripW * 0.5));
      const gy = Math.round(centerY - gripH * 0.5);
      ctx.fillStyle = lineColor;
      fillRoundedRect(ctx, gx, gy, gripW, gripH, 3.5);

      // Subtle inner grip notch lines
      ctx.fillStyle = 'rgba(10, 11, 16, 0.65)';
      ctx.fillRect(gx + gripW * 0.5 - 1.5, gy + 5, 1, gripH - 10);
      ctx.fillRect(gx + gripW * 0.5 + 0.5, gy + 5, 1, gripH - 10);

      // Compact mm:ss badge
      if (typeof ctx.fillText === 'function') {
        ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
        const tw = typeof ctx.measureText === 'function' ? ctx.measureText(labelText).width : 30;
        const pad = 3.5;
        const bw = tw + pad * 2;
        const bh = 13;
        let bx = isStart ? (hx + 4) : (hx - bw - 4);
        if (bx + bw > W - 3) bx = W - bw - 3;
        if (bx < 3) bx = 3;
        const by = labelOnTop ? 3 : (H - bh - 3);

        ctx.fillStyle = pillBg;
        fillRoundedRect(ctx, bx, by, bw, bh, 3.5);
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 0.8;
        if (typeof ctx.strokeRect === 'function') {
          ctx.strokeRect(bx + 0.4, by + 0.4, Math.max(0, bw - 0.8), Math.max(0, bh - 0.8));
        }
        ctx.fillStyle = pillText;
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, bx + pad, by + bh * 0.5 + 0.3);
      }
    };

    const startLabel = formatCompactMmSs(startSec);
    const endLabel = formatCompactMmSs(endSec);
    const labelsTight = Math.abs(endHandleX - startHandleX) < 84;
    drawRangeHandle(startHandleX, true, startActive, startLabel, false);
    drawRangeHandle(endHandleX, false, endActive, endLabel, labelsTight);

    // 5. Glowing vertical playhead at currentSec
    ctx.shadowColor = accent.glow || 'rgba(255, 30, 56, 0.82)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(playX - 1, 2, 2, Math.max(0, H - 4));

    // Top playhead beacon dot
    ctx.beginPath();
    ctx.arc(playX, 4.5, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.shadowBlur = 0;

    // Subtle glass frame stroke
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 1;
    if (typeof ctx.strokeRect === 'function') {
      ctx.strokeRect(0.5, 0.5, Math.max(0, W - 1), Math.max(0, H - 1));
    }

    if (typeof ctx.restore === 'function') ctx.restore();
    return true;
  }

  function clear() {
    decodeSeq++;
    peaks = [];
    lastDecodedUrl = null;
    isScrubbing = false;
    activeDragHandle = null;
    hoverHandle = null;
    lastAppliedRangeKey = '';

    const state = getState();
    state.audioAnalysis = null;

    const canvas = getCanvas();
    if (canvas && typeof canvas.getContext === 'function') {
      const ctx = canvas.getContext('2d');
      if (ctx && typeof ctx.clearRect === 'function') {
        ctx.clearRect(0, 0, Number(canvas.width) || 520, Number(canvas.height) || 68);
      }
    }

    const wrap = getWrap();
    if (wrap && wrap.classList) {
      wrap.classList.add('hidden');
    }
  }

  CLS.waveform = {
    BAR_COUNT: BAR_COUNT,
    decodeAudioUrl: decodeAudioUrl,
    analyzeAudioBuffer: analyzeAudioBuffer,
    bindCanvas: bindCanvas,
    draw: draw,
    clear: clear,
    getPeaks: () => peaks.slice(),
    generateFallbackPeaks: generateFallbackPeaks
  };
})();
