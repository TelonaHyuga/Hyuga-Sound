// Аппликатура аккорда одной SVG-строкой.
// Оптимизации: сетка струн/ладов — одним <path> (вместо 10 отдельных линий),
// крестики заглушённых струн — тоже одним <path>. Узлов на плитку ~8 вместо ~20,
// цвета берутся из токенов темы (var(--…)), поэтому SVG перекрашивается вместе с темой.
const cache = new Map();
const CACHE_MAX = 400;

export function drawChordSVG(frets, startFret, size = 126) {
  if (!Array.isArray(frets) || frets.length === 0) return '';
  const key = String(frets) + '|' + startFret + '|' + size;
  const hit = cache.get(key);
  if (hit) return hit;

  const w = size, h = size;
  const pad = 12;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  const stringGap = innerW / 5;
  const fretGap = innerH / 4;
  const parts = [`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">`];

  // гриф: лады
  let dFret = '';
  for (let f = 1; f <= 4; f++) {
    const y = pad + f * fretGap;
    dFret += `M${pad} ${y}H${pad + innerW}`;
  }
  parts.push(`<path d="${dFret}" style="stroke:var(--fret,#6b7686)" stroke-width="1.5" fill="none"/>`);
  // гриф: струны
  let dStr = '';
  for (let s = 0; s < 6; s++) {
    const x = pad + s * stringGap;
    dStr += `M${x} ${pad}V${pad + innerH}`;
  }
  parts.push(`<path d="${dStr}" class="chord-strings" style="stroke:var(--string,#c3cbd8)" stroke-width="1.5" fill="none"/>`);
  // верхний порожек
  parts.push(`<line x1="${pad}" y1="${pad}" x2="${pad + innerW}" y2="${pad}" style="stroke:${startFret === 1 ? 'var(--text,#eef2f7)' : 'var(--dim,#5c6675)'}" stroke-width="${startFret === 1 ? 4 : 2}"/>`);

  let dX = '';
  for (let s = 0; s < 6; s++) {
    const f = frets[s];
    const x = pad + s * stringGap;
    if (f === -1) {
      dX += `M${x - 3.4} ${pad - 8.4}L${x + 3.4} ${pad - 1.6}M${x + 3.4} ${pad - 8.4}L${x - 3.4} ${pad - 1.6}`;
    } else if (f === 0) {
      parts.push(`<circle cx="${x}" cy="${pad - 8}" r="4.6" fill="none" style="stroke:var(--mint,#45d67f)" stroke-width="1.8"/>`);
    } else {
      parts.push(`<circle cx="${x}" cy="${pad + f * fretGap}" r="6.4" style="fill:var(--dot, var(--brass,#e8b45c))"/>`);
    }
  }
  if (dX) parts.push(`<path d="${dX}" style="stroke:var(--ember,#ff6b52)" stroke-width="1.8" stroke-linecap="round" fill="none"/>`);
  if (startFret > 1) {
    parts.push(`<text x="2" y="${pad + 2 * fretGap + 6}" font-size="11" style="fill:var(--muted,#8d97a8);font-family:ui-monospace,Consolas,monospace">${startFret}</text>`);
  }
  parts.push(`</svg>`);

  const svg = parts.join('');
  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(key, svg);
  return svg;
}
