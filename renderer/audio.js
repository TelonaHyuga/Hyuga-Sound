import { t } from './i18n.js';
import { showToast } from './toast.js';
import { getUserMediaWithPreferredDevice } from './audio-input.js';
import { palette } from './theme.js';

const recBtn = document.getElementById('rec');
const playBtn = document.getElementById('play');
const recLabel = document.getElementById('recLabel');
const canvas = document.getElementById('wave');
const waveCtx = canvas.getContext('2d', { alpha: false });
const timerEl = document.getElementById('timer');
const durationEl = document.getElementById('duration');
const hintEl = document.getElementById('waveHint');
const recMeter = document.getElementById('recMeter');

let blob = null, url = null;
let audioCtx = null, analyser = null, source = null, gainNode = null, audioEl = null;
let mediaRecorder = null;
let recStream = null;
let chunks = [];
let recStart = 0, lastTick = 0;
let playSession = 0;          // защита от «осиротевших» колбэков
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function hint(key) {
  if (!hintEl) return;
  if (!key) { hintEl.hidden = true; return; }
  hintEl.textContent = t(key);
  hintEl.hidden = false;
}

// -------- размеры canvas с учётом DPR --------
let cssW = 500, cssH = 80, dpr = 1;
function syncSize() {
  const r = canvas.getBoundingClientRect();
  cssW = Math.max(120, Math.round(r.width || 500));
  cssH = Math.max(60, Math.round(r.height || 80));
  dpr = Math.min(window.devicePixelRatio || 1, 2);   // >2 при 4K смысла нет — только дороже
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  waveCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  quietDrawn = false;
  drawCenterLine();
}

let ro = null;
if (typeof ResizeObserver !== 'undefined') {
  ro = new ResizeObserver(() => syncSize());
  ro.observe(canvas);
} else {
  window.addEventListener('resize', syncSize);
}

function fmt(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
}

// -------- visualization --------
let waveData = null;   // переиспользуется, не аллоцируется на каждый кадр
let quietDrawn = false;
let rafId = 0;

let lastFrame = 0;

// Полотно осциллограммы рисуется в canvas, а там CSS-переменные не работают —
// читаем палитру активной темы в момент смены темы.
let waveColors = { fill: '#0e1428', grid: 'rgba(42, 58, 94, 0.9)', line: '#7cc4ff' };
function hexToRgba(hex, a) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
function readWaveColors() {
  const p = palette();
  if (p['canvas-fill']) waveColors.fill = p['canvas-fill'];
  if (p['canvas-grid']) waveColors.grid = hexToRgba(p['canvas-grid'], 0.9);
  if (p.cyan) waveColors.line = p.cyan;
}
readWaveColors();
window.addEventListener('theme:changed', () => {
  readWaveColors();
  quietDrawn = false;
  if (!rafId) drawCenterLine();
});

function drawBase() {
  waveCtx.fillStyle = waveColors.fill;
  waveCtx.fillRect(0, 0, cssW, cssH);
  waveCtx.strokeStyle = waveColors.grid;
  waveCtx.lineWidth = 1;
  waveCtx.beginPath();
  waveCtx.moveTo(0, cssH / 2);
  waveCtx.lineTo(cssW, cssH / 2);
  waveCtx.stroke();
}

function drawCenterLine() {
  drawBase();
}

function drawWave(ts) {
  rafId = requestAnimationFrame(drawWave);
  // 60 fps для осциллограммы не нужен: 30 fps выглядит так же, вдвое дешевле
  if (ts - lastFrame < 30) return;
  lastFrame = ts;

  const n = waveData.length;
  analyser.getByteTimeDomainData(waveData);

  // Децимация: не более ~2 бакетов на CSS-пиксель, иначе 2048 lineTo на кадр
  const step = n > cssW * 2 ? Math.ceil(n / (cssW * 2)) : 1;
  const buckets = Math.ceil(n / step);
  const mid = cssH / 2;

  let energy = 0;
  for (let i = 0; i < n; i += step) {
    let mx = 0, mn = 255;
    const end = Math.min(n, i + step);
    for (let j = i; j < end; j++) {
      const d = waveData[j];
      if (d > mx) mx = d;
      if (d < mn) mn = d;
    }
    energy += (mx - 128) > (128 - mn) ? (mx - 128) : (128 - mn);
  }
  energy /= buckets || 1;

  // Тишина: перерисовываем один раз, дальше — не тратим кадры
  if (energy < 2) {
    if (quietDrawn) return;
    quietDrawn = true;
    drawBase();
    return;
  }
  quietDrawn = false;

  drawBase();
  waveCtx.strokeStyle = waveColors.line;
  waveCtx.lineWidth = 2;
  waveCtx.lineJoin = 'round';
  waveCtx.beginPath();
  for (let i = 0, b = 0; i < n; i += step, b++) {
    let mx = 0, mn = 255;
    const end = Math.min(n, i + step);
    for (let j = i; j < end; j++) {
      const d = waveData[j];
      if (d > mx) mx = d;
      if (d < mn) mn = d;
    }
    const x = (b / (buckets - 1 || 1)) * cssW;
    // min/max по бакету — линия остаётся «плотной» при децимации
    waveCtx.moveTo(x, mid + ((mn - 128) / 128) * mid);
    waveCtx.lineTo(x, mid + ((mx - 128) / 128) * mid);
  }
  waveCtx.stroke();
}

function startVisuals(fftSize) {
  analyser.fftSize = fftSize;
  analyser.smoothingTimeConstant = 0.6;
  // буфер создаём один раз на настройку анали́зера, не в кадре
  waveData = new Uint8Array(analyser.fftSize);
  quietDrawn = false;
  lastFrame = 0;
  if (!rafId) rafId = requestAnimationFrame(drawWave);
}

function stopAudioGraph() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  if (audioEl) { audioEl.pause(); audioEl.src = ''; audioEl = null; }
  if (source) { try { source.disconnect(); } catch (e) {} source = null; }
  if (gainNode) { try { gainNode.disconnect(); } catch (e) {} gainNode = null; }
  if (audioCtx && audioCtx.state !== 'closed') { audioCtx.close().catch(() => {}); }
  audioCtx = null;
  analyser = null;
  waveData = null;
  drawCenterLine();
}

// -------- record --------
function setRecordingUI(on) {
  if (recMeter) recMeter.classList.toggle('live', on);
  recBtn.classList.toggle('btn-recording', on);
  recBtn.classList.toggle('btn-red', !on);
  recBtn.classList.toggle('btn-gray', on);
  recLabel.textContent = on ? t('audio.stop') : t('audio.record');
  recBtn.title = on ? t('audio.stop') : t('audio.record');
}

recBtn.addEventListener('click', async () => {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
    return;
  }

  stopAudioGraph();
  if (url) { URL.revokeObjectURL(url); url = null; blob = null; playBtn.disabled = true; }
  chunks = [];
  durationEl.textContent = '—';

  try {
    // освобождаем микрофон, если его держит тюнер
    window.dispatchEvent(new CustomEvent('audiodevice:request'));
    const stream = await getUserMediaWithPreferredDevice();
    window.dispatchEvent(new CustomEvent('audioinput:refresh'));
    recStream = stream;
    audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    analyser = audioCtx.createAnalyser();
    analyser.smoothingTimeConstant = 0.6;
    source = audioCtx.createMediaStreamSource(stream);
    source.connect(analyser);          // в destination не подключаем — фидбэка нет
    startVisuals(2048);

    mediaRecorder = new MediaRecorder(stream);
    mediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    mediaRecorder.onstop = () => {
      blob = new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/webm' });
      url = URL.createObjectURL(blob);
      stream.getTracks().forEach(tr => tr.stop());
      recStream = null;
      setRecordingUI(false);
      stopAudioGraph();
      const secs = (Date.now() - recStart) / 1000;
      durationEl.textContent = fmt(secs);
      timerEl.textContent = fmt(secs);
      playBtn.disabled = false;
      canvas.classList.remove('no-mic');
      hint(null);
      showToast(t('audio.recorded', { time: fmt(secs) }), 'success');
    };
    mediaRecorder.onerror = () => {
      setRecordingUI(false);
      stopAudioGraph();
      showToast(t('audio.error') + ' MediaRecorder', 'error');
    };

    mediaRecorder.start();
    canvas.classList.remove('no-mic');
    hint('audio.recordingHint');
    setRecordingUI(true);
    recStart = Date.now();
    lastTick = 0;
    timerEl.textContent = '00:00';
  } catch (err) {
    console.error('Ошибка записи:', err);
    stopAudioGraph();
    setRecordingUI(false);
    showToast(t('audio.micBlocked') + ' ' + err.message, 'error');
  }
});

// таймер — через rAF с троттлингом (лишних setInterval нет)
function tickTimer(ts) {
  requestAnimationFrame(tickTimer);
  if (!(mediaRecorder && mediaRecorder.state === 'recording')) return;
  if (ts - lastTick < 250) return;
  lastTick = ts;
  timerEl.textContent = fmt((Date.now() - recStart) / 1000);
}
requestAnimationFrame(tickTimer);

// -------- playback --------
playBtn.addEventListener('click', async () => {
  if (!url) { showToast(t('audio.noRecording'), 'info', 2000); return; }

  const session = ++playSession;
  stopAudioGraph();

  const ctx = new AudioContext();
  audioCtx = ctx;
  if (ctx.state === 'suspended') await ctx.resume();
  if (session !== playSession) { ctx.close().catch(() => {}); return; }

  analyser = ctx.createAnalyser();
  gainNode = ctx.createGain();
  gainNode.gain.value = 1;
  audioEl = new Audio(url);
  audioEl.preload = 'auto';

  source = ctx.createMediaElementSource(audioEl);
  source.connect(analyser);
  analyser.connect(gainNode);
  gainNode.connect(ctx.destination);

  audioEl.onloadedmetadata = () => {
    if (session === playSession && Number.isFinite(audioEl.duration)) {
      durationEl.textContent = fmt(audioEl.duration);
    }
  };
  audioEl.onended = () => {
    if (session !== playSession) return;
    stopAudioGraph();
    timerEl.textContent = fmt(audioEl ? audioEl.duration : 0);
  };
  audioEl.play().catch((err) => {
    if (session !== playSession) return;
    console.error('Playback error:', err);
    showToast(t('audio.playError') + ' ' + err.message, 'error');
    stopAudioGraph();
  });

  startVisuals(2048);
  if (recMeter) recMeter.classList.add('live');
  if (audioEl) audioEl.addEventListener('ended', () => recMeter && recMeter.classList.remove('live'), { once: true });
  // отсчёт playback-таймера
  const t0 = performance.now();
  const tick = () => {
    if (session !== playSession || !audioEl) return;
    timerEl.textContent = fmt(audioEl.currentTime || 0);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

// Остановить воспроизведение повторным кликом
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body && audioEl && !audioEl.paused) {
    e.preventDefault();
    stopAudioGraph();
  }
});

window.addEventListener('pagehide', () => {
  playSession++;
  stopAudioGraph();
  if (recStream) recStream.getTracks().forEach(tr => tr.stop());
});
window.addEventListener('langchange', () => {
  recLabel.textContent = (mediaRecorder && mediaRecorder.state === 'recording') ? t('audio.stop') : t('audio.record');
});

syncSize();
drawCenterLine();
if (!blob) hint('audio.waveHint');
window.addEventListener('langchange', () => {
  if (hintEl && !hintEl.hidden) {
    const key = canvas.classList.contains('no-mic') ? 'audio.micHint'
      : (mediaRecorder && mediaRecorder.state === 'recording') ? 'audio.recordingHint' : 'audio.waveHint';
    hint(key);
  }
});
