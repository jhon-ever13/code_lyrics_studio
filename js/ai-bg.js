(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});
  const GEMINI_KEY_STORAGE = 'code_lyrics_studio_gemini_key';
  const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

  let abortGeneration = false;

  function loadSavedGeminiKey() {
    const d = CLS.dom;
    if (!d.geminiApiKeyInput) return;
    try {
      const saved = localStorage.getItem(GEMINI_KEY_STORAGE);
      if (saved) d.geminiApiKeyInput.value = saved;
    } catch (e) {}
  }

  function saveGeminiKey() {
    const d = CLS.dom;
    if (!d.geminiApiKeyInput) return;
    try {
      localStorage.setItem(GEMINI_KEY_STORAGE, d.geminiApiKeyInput.value.trim());
    } catch (e) {}
  }

  function setAiBgStatus(msg, isError) {
    const d = CLS.dom;
    if (!d.aiBgStatusText) return;
    if (!msg) {
      d.aiBgStatusText.classList.add('hidden');
      d.aiBgStatusText.textContent = '';
      return;
    }
    d.aiBgStatusText.classList.remove('hidden', 'text-rose-300', 'text-emerald-300', 'text-indigo-200');
    d.aiBgStatusText.classList.add(isError ? 'text-rose-300' : 'text-indigo-200');
    d.aiBgStatusText.textContent = msg;
  }

  function setAiGeneratingUI(busy) {
    const d = CLS.dom;
    if (d.aiAnimatePhotoBtn) d.aiAnimatePhotoBtn.disabled = busy;
    if (d.aiGenerateLoopBtn) d.aiGenerateLoopBtn.disabled = busy;
    if (d.aiCancelGenBtn) d.aiCancelGenBtn.classList.toggle('hidden', !busy);
  }

  // Convert current visible #bgImage to clean JPEG base64 (max 1280px)
  function extractCurrentBgImageBase64() {
    const d = CLS.dom;
    const img = d.bgImage;
    if (!img || img.classList.contains('hidden') || !img.complete || img.naturalWidth === 0) {
      return null;
    }
    const maxDim = 1280;
    const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * ratio));
    const h = Math.max(1, Math.round(img.naturalHeight * ratio));
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = off.toDataURL('image/jpeg', 0.9);
    const base64 = dataUrl.split(',')[1];
    return { base64, mimeType: 'image/jpeg' };
  }

  function applyVideoBlobAsBackground(blobUrl) {
    const d = CLS.dom;
    const state = CLS.state;
    if (state.customBgUrl) URL.revokeObjectURL(state.customBgUrl);
    state.customBgUrl = blobUrl;
    state.aiGeneratedVideoUrl = blobUrl;

    d.bgThumbBtns.forEach(btn => btn.classList.remove('active-bg'));
    d.bgImage.classList.add('hidden');
    d.bgVideo.src = blobUrl;
    d.bgVideo.loop = true;
    d.bgVideo.muted = true;
    d.bgVideo.classList.remove('hidden');
    d.bgVideo.play().catch(() => {});

    d.clearBgBtn.classList.remove('hidden');
    if (d.aiDownloadBgBtn) {
      d.aiDownloadBgBtn.classList.remove('hidden');
    }
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async function runVeoGeneration(mode) {
    const d = CLS.dom;
    const apiKey = (d.geminiApiKeyInput && d.geminiApiKeyInput.value.trim()) || '';
    if (!apiKey) {
      CLS.showToast('Pega primero tu API Key de Google AI Studio');
      if (d.geminiApiKeyInput) d.geminiApiKeyInput.focus();
      return;
    }
    saveGeminiKey();

    const userPrompt = (d.aiBgPromptInput && d.aiBgPromptInput.value.trim()) || '';
    let imagePayload = null;

    if (mode === 'image-to-video') {
      imagePayload = extractCurrentBgImageBase64();
      if (!imagePayload) {
        CLS.showToast('Sube o selecciona primero una foto de fondo para animarla');
        return;
      }
    } else if (!userPrompt) {
      CLS.showToast('Escribe una descripción para generar el fondo bucle');
      if (d.aiBgPromptInput) d.aiBgPromptInput.focus();
      return;
    }

    const finalPrompt = userPrompt || (
      mode === 'image-to-video'
        ? 'Seamless looping ambient animation, subtle glowing LED lights pulsing softly, gentle atmospheric dust particles, smooth slow cinematic camera breathing, 9:16 vertical aesthetic'
        : 'Seamless looping dark moody aesthetic background with soft neon LED lights, 9:16 vertical'
    );

    const model = (d.aiVeoModelSelect && d.aiVeoModelSelect.value) || 'veo-3.1-generate-preview';
    const instanceObj = { prompt: finalPrompt };
    if (imagePayload) {
      instanceObj.image = {
        bytesBase64Encoded: imagePayload.base64,
        mimeType: imagePayload.mimeType
      };
    }

    const body = {
      instances: [instanceObj],
      parameters: {
        aspectRatio: '9:16',
        sampleCount: 1
      }
    };

    abortGeneration = false;
    setAiGeneratingUI(true);
    setAiBgStatus('🚀 Enviando solicitud a Google AI Studio (' + model + ')...', false);

    try {
      const startRes = await fetch(`${BASE_URL}/models/${encodeURIComponent(model)}:predictLongRunning`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(body)
      });

      const startData = await startRes.json().catch(() => ({}));
      if (!startRes.ok || !startData.name) {
        const errMsg = (startData.error && startData.error.message) || `Error HTTP ${startRes.status}`;
        throw new Error(errMsg);
      }

      const opName = startData.name;
      let attempts = 0;
      let videoUri = null;

      while (!abortGeneration && attempts < 60) {
        attempts++;
        setAiBgStatus(`⏳ Generando video bucle con Veo IA... (${attempts * 5}s)`, false);
        await sleep(5000);
        if (abortGeneration) break;

        const pollRes = await fetch(`${BASE_URL}/${opName}`, {
          headers: { 'x-goog-api-key': apiKey }
        });
        const pollData = await pollRes.json().catch(() => ({}));

        if (!pollRes.ok) {
          const pollErr = (pollData.error && pollData.error.message) || `Error al consultar estado (${pollRes.status})`;
          throw new Error(pollErr);
        }

        if (pollData.error) {
          throw new Error(pollData.error.message || 'Error en generación de Veo');
        }

        if (pollData.done) {
          const genResp = pollData.response && (pollData.response.generateVideoResponse || pollData.response);
          const samples = genResp && genResp.generatedSamples;
          if (samples && samples[0] && samples[0].video && samples[0].video.uri) {
            videoUri = samples[0].video.uri;
          }
          break;
        }
      }

      if (abortGeneration) {
        setAiBgStatus('Generación cancelada.', false);
        return;
      }
      if (!videoUri) {
        throw new Error('La API terminó sin devolver URI de video. Verifica tu cuota/facturación de Veo en Google AI Studio.');
      }

      setAiBgStatus('⬇️ Descargando video bucle generado...', false);
      const vidRes = await fetch(videoUri, {
        headers: { 'x-goog-api-key': apiKey }
      });
      if (!vidRes.ok) {
        throw new Error(`No se pudo descargar el video (${vidRes.status})`);
      }

      const videoBlob = await vidRes.blob();
      const blobUrl = URL.createObjectURL(videoBlob);
      applyVideoBlobAsBackground(blobUrl);

      setAiBgStatus('✅ ¡Fondo bucle IA aplicado y reproduciéndose!', false);
      CLS.showToast('🎬 ¡Foto/fondo animado con Google AI Studio listo!');
    } catch (err) {
      setAiBgStatus('❌ ' + (err && err.message ? err.message : 'Error conectando con Google AI Studio'), true);
      CLS.showToast('Error en Google AI Studio: revisa la consola o el mensaje');
    } finally {
      setAiGeneratingUI(false);
    }
  }

  function cancelVeoGeneration() {
    abortGeneration = true;
    setAiGeneratingUI(false);
    setAiBgStatus('Cancelando...', false);
  }

  function applyLocalLoopMotion() {
    const d = CLS.dom;
    if (!d.bgMotionSelect) return;
    const mode = d.bgMotionSelect.value;
    [d.bgImage, d.bgVideo].forEach(el => {
      if (!el) return;
      el.classList.remove('bg-loop-breathe', 'bg-loop-pan', 'bg-loop-pulse');
      if (mode === 'breathe') el.classList.add('bg-loop-breathe');
      else if (mode === 'pan') el.classList.add('bg-loop-pan');
      else if (mode === 'pulse') el.classList.add('bg-loop-pulse');
    });
    CLS.savePreferences();
  }

  CLS.loadSavedGeminiKey = loadSavedGeminiKey;
  CLS.saveGeminiKey = saveGeminiKey;
  CLS.runVeoGeneration = runVeoGeneration;
  CLS.cancelVeoGeneration = cancelVeoGeneration;
  CLS.applyLocalLoopMotion = applyLocalLoopMotion;
})();
