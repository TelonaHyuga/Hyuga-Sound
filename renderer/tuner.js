import { PitchDetector } from "./vendor/pitchy.js";
import { t } from './i18n.js';
import { getUserMediaWithPreferredDevice } from './audio-input.js';
import { showToast } from './toast.js';

const tunerPanel = document.getElementById('tuner-panel');
const tunerNoteEl = document.getElementById('tunerNote');
const tunerFreqEl = document.getElementById('tunerFreq');
const tunerCentsEl = document.getElementById('tunerCents');
const tunerNeedle = document.getElementById('tunerNeedle');
const tunerStartBtn = document.getElementById('tunerStart');
const tunerStopBtn = document.getElementById('tunerStop');
const tunerSvg = document.getElementById('tunerSvg');

let tunerStream = null;
let tunerAudioCtx = null;
let tunerAnalyser = null;
let tunerRafId = 0;
let tunerDetector = null;
let tunerBuffer = null;

let lastCents = null;
let tunerActive = false;    // микрофон захвачен и анализ идёт
let lastGoodPitch = 0;      // последняя уверенная частота
let goodPitchAt = 0;
let startedAt = 0;          // для подсказки «тихо — нет сигнала»
let noSignalHinted = false;
let peakClarity = 0;        // максимальная уверенность за сессию (для подсказки)

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const GAUGE_W = 760, GAUGE_H = 400;
const CX = GAUGE_W / 2, CY = GAUGE_H - 20;
const R_OUTER = 340, R_INNER_MAJOR = 290, R_INNER_MINOR = 310, R_LABEL = 250;
const MAX_ANGLE = 45;
// Детекцию питча (YIN) считаем не чаще ~33 Гц: стрелка успевает за ударом, CPU не забит.
const DETECT_INTERVAL_MS = 30;
// Порог как в исходной версии. Никакой «гистерезис-фильтрации» по соседней ноте:
// при смене струны она блокировала приём и индикатор навсегда оставался пустым.
const CLARITY_MIN = 0.85;
// Нота «держится» ещё столько же времени после пропадания сигнала (мс), чтобы
// индикатор не мигал «—» между колебаниями струны.
const HOLD_MS = 320;

function polar(cx, cy, r, angleDeg) {
  const rad = (angleDeg - 90) * Math.PI / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function buildTunerScale() {
  const parts = [];
  const startP = polar(CX, CY, R_OUTER, -MAX_ANGLE);
  const endP = polar(CX, CY, R_OUTER, MAX_ANGLE);
  parts.push(`<path d="M ${startP.x} ${startP.y} A ${R_OUTER} ${R_OUTER} 0 0 1 ${endP.x} ${endP.y}" fill="none" style="stroke:color-mix(in srgb, var(--t-haze) 12%, transparent)" stroke-width="3"/>`);
  for (let cents = -50; cents <= 50; cents += 5) {
    const angle = (cents / 50) * MAX_ANGLE;
    const isMajor = cents % 25 === 0;
    const isCenter = cents === 0;
    const rInner = isMajor ? R_INNER_MAJOR : R_INNER_MINOR;
    const p1 = polar(CX, CY, R_OUTER, angle);
    const p2 = polar(CX, CY, rInner, angle);
    let stroke = 'color-mix(in srgb, var(--t-haze) 35%, transparent)';
    let width = 2;
    if (isCenter) { stroke = 'var(--t-mint)'; width = 5; }
    else if (isMajor) { stroke = 'color-mix(in srgb, var(--t-accent) 85%, transparent)'; width = 3; }
    parts.push(`<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" style="stroke:${stroke}" stroke-width="${width}" stroke-linecap="round"/>`);
    if (isMajor) {
      const lp = polar(CX, CY, R_LABEL, angle);
      const label = cents === 0 ? '0' : (cents > 0 ? '+' + cents : '' + cents);
      const fill = isCenter ? 'var(--t-mint)' : 'color-mix(in srgb, var(--t-accent) 75%, transparent)';
      parts.push(`<text x="${lp.x}" y="${lp.y + 7}" text-anchor="middle" font-size="22" font-weight="700" style="fill:${fill}" font-family="ui-monospace, 'Cascadia Mono', 'Segoe UI Mono', Consolas, monospace">${label}</text>`);
    }
  }
  const topP = polar(CX, CY, R_OUTER + 10, 0);
  parts.push(`<polygon points="${topP.x},${topP.y + 4} ${topP.x - 9},${topP.y - 13} ${topP.x + 9},${topP.y - 13}" style="fill:var(--t-mint)" opacity="0.95"/>`);
  tunerSvg.innerHTML = parts.join('');
}
buildTunerScale();

function frequencyToNoteInfo(freq) {
  const midi = 69 + 12 * Math.log2(freq / 440);
  const roundedMidi = Math.round(midi);
  const cents = (midi - roundedMidi) * 100;
  const noteIndex = ((roundedMidi % 12) + 12) % 12;
  const octave = Math.floor(roundedMidi / 12) - 1;
  return { note: NOTE_NAMES[noteIndex] + octave, cents };
}

function centsLabel(cents) {
  if (cents === null) return t('tuner.listening');
  const absCents = Math.abs(cents);
  if (absCents < 5) return t('tuner.intune');
  if (cents < 0) return t('tuner.flat', { cents: absCents.toFixed(1) });
  return t('tuner.sharp', { cents: absCents.toFixed(1) });
}

// Пишем в DOM только когда значение реально изменилось
let uiState = { note: '', freq: '', cls: '', label: '', cents: 0 };

function setNeedle(cls, angle) {
  if (uiState.cls !== cls) {
    uiState.cls = cls;
    tunerNeedle.className = 'tuner-needle' + (cls ? ' ' + cls : '');
  }
  const rounded = Math.round(angle * 10) / 10;
  if (uiState.cents !== rounded) {
    uiState.cents = rounded;
    tunerNeedle.style.transform = `translateX(-50%) rotate(${rounded}deg)`;
  }
}

function setNoteState(on) {
  if (uiState.caught === on) return;
  uiState.caught = on;
  tunerPanel.classList.toggle('has-note', on);
}

function setTunerState(cls) {
  if (uiState.tstate === cls) return;
  uiState.tstate = cls;
  tunerPanel.classList.remove('st-intune', 'st-flat', 'st-sharp');
  if (cls) tunerPanel.classList.add('st-' + cls);
}

// «G#2» → «G» + <span class="tn-alt">#2</span>: альтерация и октава читаются отдельно,
// и их цвет показывает «ниже/выше/в строю» без dependence на GPU
let noteStyleChecked = false;
// Если среда (битый GPU-процесс, странный флаг) всё же обнулила заливку текста —
// включаем жёсткий солидный цвет, чтобы нота была видна在任何 условиях.
function ensureNotePainable() {
  if (noteStyleChecked) return;
  noteStyleChecked = true;
  try {
    const c = getComputedStyle(tunerNoteEl);
    const fill = c.webkitTextFill || c.webkitTextFillColor || c.color;
    const bg = c.backgroundImage;
    const transparent = /rgba\(0, 0, 0, 0\)|(^|\s)transparent($|\s)/.test(String(fill));
    if (transparent && (!bg || bg === 'none')) tunerNoteEl.classList.add('hard-color');
  } catch (e) { /* не критично */ }
}

function paintNote(note) {
  ensureNotePainable();
  const m = /^([A-G])([#b]?)(\d*)$/.exec(note);
  if (!m) { tunerNoteEl.textContent = note; return; }
  if (uiState.noteHTML === note) return;
  uiState.noteHTML = note;
  tunerNoteEl.innerHTML = '';
  tunerNoteEl.appendChild(document.createTextNode(m[1]));
  if (m[2] || m[3]) {
    const alt = document.createElement('span');
    alt.className = 'tn-alt';
    alt.textContent = m[2] + ('' + m[3] ? m[3] : '');
    tunerNoteEl.appendChild(alt);
  }
}

function updateTunerUI(freq, clarity) {
  if (!freq || freq <= 0) {
    // держим последнюю ноту короткое время — иначе индикатор «мигает» между колебаниями
    if (lastGoodPitch && Date.now() - goodPitchAt < HOLD_MS) return;
    lastGoodPitch = 0;
    lastCents = null;
    setNoteState(false); setTunerState('');
    if (uiState.note !== '—') {
      uiState.note = '—';
      tunerNoteEl.textContent = '—';
      uiState.noteHTML = '';
    }
    if (uiState.freq !== '') { uiState.freq = ''; tunerFreqEl.textContent = ''; }
    const label = t('tuner.listening');
    if (uiState.label !== label) { uiState.label = label; tunerCentsEl.textContent = label; }
    if (tunerCentsEl.classList.contains('intune')) {
      tunerCentsEl.classList.remove('intune');
      uiState.cls = '';
    }
    setNeedle('', 0);
    return;
  }
  const { note, cents } = frequencyToNoteInfo(freq);
  lastCents = cents;
  lastGoodPitch = freq; goodPitchAt = Date.now();
  setNoteState(true);

  if (uiState.note !== note) {
    uiState.note = note;
    paintNote(note);
    tunerNoteEl.classList.remove('locked');
    void tunerNoteEl.offsetWidth;              // перезапуск короткой анимации «поимки»
    tunerNoteEl.classList.add('locked');
  }
  const freqText = freq.toFixed(1) + ' Hz';
  if (uiState.freq !== freqText) { uiState.freq = freqText; tunerFreqEl.textContent = freqText; }
  // строка статуса при пойманной ноте не дублирует индикатор микрофона

  const absCents = Math.abs(cents);
  const inTune = absCents < 5;
  const cls = inTune ? 'intune' : (cents < 0 ? 'flat' : 'sharp');
  setTunerState(cls);
  const label = centsLabel(cents);
  if (uiState.label !== label) {
    uiState.label = label;
    tunerCentsEl.textContent = label;
    tunerCentsEl.classList.toggle('intune', inTune);
  }
  setNeedle(cls, (Math.max(-50, Math.min(50, cents)) / 50) * MAX_ANGLE);
}

let lastDetect = 0;

let loopErrors = 0;

function tunerLoop(ts) {
  if (!tunerActive) return;
  tunerRafId = requestAnimationFrame(tunerLoop);
  try {
    tunerTick(ts);
  } catch (err) {
    // никогда не оставляем индикатор «немым» из-за одной ошибки в кадре
    console.error('tuner loop:', err);
    if (++loopErrors > 20) { stopTuner(); showToast(t('tuner.error') + ' ' + err.message, 'error'); }
  }
}

function tunerTick(ts) {
  if (ts - lastDetect < DETECT_INTERVAL_MS) return;
  lastDetect = ts;
  if (!tunerAnalyser || !tunerDetector || !tunerBuffer) return;

  tunerAnalyser.getFloatTimeDomainData(tunerBuffer);
  let pitch = 0, clarity = 0;
  try {
    [pitch, clarity] = tunerDetector.findPitch(tunerBuffer, tunerAudioCtx.sampleRate);
  } catch (err) {
    // буфер не совпал с ожиданиями детектора — пересобираем под фактический размер
    console.warn('pitch detection reset:', err);
    try {
      tunerDetector = PitchDetector.forFloat32Array(tunerBuffer.length);
    } catch (e) {
      console.error('PitchDetector unavailable:', e);
      stopTuner();
      showToast(t('tuner.detectorError') + ' ' + e.message, 'error');
      return;
    }
    return;
  }

  // E2 (82 Гц) — самая низкая открытая струна; верх — последний лад первой струны
  window.__lastClarity = clarity;
  const accepted = pitch > 55 && pitch < 2100 && clarity >= CLARITY_MIN;
  if (clarity > peakClarity) peakClarity = clarity;
  updateTunerUI(accepted ? pitch : null, clarity);
  if (accepted) {
    noSignalHinted = true;                 // сигнал есть — подсказка больше не нужна
  } else if (!noSignalHinted && Date.now() - startedAt > 4500) {
    noSignalHinted = true;
    tunerCentsEl.textContent = t('tuner.noSignal');
    tunerCentsEl.classList.add('hint');
  }
}

function liveUI(on) {
  tunerPanel.classList.toggle('live', on);
  tunerStartBtn.disabled = on;
  tunerStopBtn.disabled = !on;
}

async function startTuner() {
  try {
    tunerStream = await getUserMediaWithPreferredDevice({
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false
    });
    tunerAudioCtx = new AudioContext();
    if (tunerAudioCtx.state === 'suspended') await tunerAudioCtx.resume();
    tunerAnalyser = tunerAudioCtx.createAnalyser();
    //Pitchy требует, чтобы размер буфера был БОЛЬШЕ maxPeriod (для 44.1 кГц это
    // ~2140 отсчётов на A1=82.4 Гц), поэтому 4096 — минимальная безопасная степень 2.
    // Экономия CPU достигается троттлингом детекции (DETECT_INTERVAL_MS), а не буфером.
    tunerAnalyser.fftSize = 4096;
    const src = tunerAudioCtx.createMediaStreamSource(tunerStream);
    src.connect(tunerAnalyser);
    tunerBuffer = new Float32Array(tunerAnalyser.fftSize);
    try {
      tunerDetector = PitchDetector.forFloat32Array(tunerAnalyser.fftSize);
    } catch (err) {
      // запасной вариант: библиотека просит буфер больше — уменьшаем до разрешённого
      tunerAnalyser.fftSize = 8192;
      tunerBuffer = new Float32Array(tunerAnalyser.fftSize);
      tunerDetector = PitchDetector.forFloat32Array(tunerAnalyser.fftSize);
    }

    liveUI(true);
    tunerActive = true;
    startedAt = Date.now();
    noSignalHinted = false;
    peakClarity = 0;
    loopErrors = 0;
    uiState = { note: '', freq: '', cls: '', label: '', cents: 0 };
    tunerCentsEl.textContent = t('tuner.listening');
    lastDetect = 0;
    tunerRafId = requestAnimationFrame(tunerLoop);
  } catch (err) {
    console.error('Tuner error:', err);
    tunerActive = false;
    liveUI(false);
    showToast(t('tuner.micError') + ' ' + err.message, 'error');
  }
}

function stopTuner() {
  tunerActive = false;
  if (tunerRafId) { cancelAnimationFrame(tunerRafId); tunerRafId = 0; }
  if (tunerStream) { tunerStream.getTracks().forEach(tr => tr.stop()); tunerStream = null; }
  if (tunerAudioCtx && tunerAudioCtx.state !== 'closed') { tunerAudioCtx.close().catch(() => {}); }
  tunerAudioCtx = null; tunerAnalyser = null; tunerDetector = null; tunerBuffer = null;
  liveUI(false);
  lastCents = null;
  uiState = { note: '', freq: '', cls: '', label: '', cents: 0, caught: null, tstate: '', noteHTML: '' };
  setTunerState('');
  tunerNoteEl.textContent = '—';
  tunerNoteEl.classList.remove('locked');
  tunerPanel.classList.remove('st-intune', 'st-flat', 'st-sharp');
  tunerFreqEl.textContent = '';
  tunerCentsEl.textContent = t('tuner.hint');
  tunerCentsEl.classList.remove('intune', 'hint');
  tunerNeedle.className = 'tuner-needle';
  tunerNeedle.style.transform = 'translateX(-50%) rotate(0deg)';
}

tunerStartBtn.addEventListener('click', startTuner);
tunerStopBtn.addEventListener('click', stopTuner);

// При смене языка — перерисовываем подпись статуса
// если 4.5 с полной уверенности нет — подсказка, а не вечное «Слушаю…»
window.addEventListener('langchange', () => {
  uiState.label = '';
  uiState.noteHTML = '';            // пересобрать подпись с новым языком не нужно, но сбросим кеш на всякий случай
  if (!tunerActive) {
    tunerCentsEl.textContent = t('tuner.hint');
    return;
  }
  tunerCentsEl.textContent = lastCents === null ? t('tuner.listening') : centsLabel(lastCents);
});

window.addEventListener('audioinput:changed', async () => {
  if (!tunerActive) return;
  stopTuner();
  await startTuner();
});

// Запись/тюнер делят один микрофон — освобождаем его по запросу
window.addEventListener('audiodevice:request', () => { if (tunerActive) stopTuner(); });

// Не держим микрофон включённым, когда окно скрыто
// Выход из окна — отпускаем микрофон. Специально НЕ реагируем на visibilitychange:
// в Electron (occlusion на Linux/Windows) событие 'visible' может не прийти, и тюнер
// «замирал» без нот. rAF в скрытом окне троттлится сам.
window.addEventListener('pagehide', () => { if (tunerActive) stopTuner(); });

// Диагностика для devtools: почему «нет нот» видно одним обращением
// (например: window.__tuner → { live, fps: 0, clarity: 0.12 } ⇒ тихий вход)
window.__tuner = {
  get state() {
    return {
      active: tunerActive,
      sampleRate: tunerAudioCtx ? tunerAudioCtx.sampleRate : 0,
      fftSize: tunerAnalyser ? tunerAnalyser.fftSize : 0,
      detector: !!tunerDetector,
      lastPitch: Math.round(lastGoodPitch * 10) / 10,
      lastClarity: Math.round((window.__lastClarity || 0) * 100) / 100,
      note: typeof tunerNoteEl !== 'undefined' && tunerNoteEl ? tunerNoteEl.textContent : '',
      threshold: CLARITY_MIN
    };
  }
};
