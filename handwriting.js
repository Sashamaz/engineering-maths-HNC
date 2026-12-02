/**
 * handwriting.js - Built-In Shape & 2D Spatial Math Handwriting Recogniser
 * Pure client-side stroke & template matching (no eval, no external APIs):
 *  - Recognises digits 0-9, +, -, ×, ÷, /, ^, =, ., √, π, θ, Ω
 *  - Detects 2D spatial fractions (numerator strokes above horizontal bar above denominator)
 *  - Detects superscript powers (raised smaller strokes after a base token)
 *  - Always shows editable recognised text + live KaTeX preview before inserting into answer
 */
const HandwritingModule = (function () {
  let modalEl = null;
  let canvas = null;
  // Theme-aware ink: amber on the dark theme, near-black on the light theme,
  // so what is drawn stays readable on the canvas background in both themes.
  function isLightTheme() {
    return document.documentElement && document.documentElement.dataset.theme === 'light';
  }
  function inkColor() {
    return isLightTheme() ? '#0f172a' : '#facc15';
  }
  function guideColor() {
    return isLightTheme() ? 'rgba(100, 116, 139, 0.45)' : 'rgba(71, 85, 105, 0.35)';
  }
  // Re-draw with the theme ink (called when the theme changes while the
  // modal is open). Strokes are stored as geometry, so nothing is lost.
  function applyTheme() {
    if (canvas && ctx) redraw();
  }
  let ctx = null;
  let isDrawing = false;
  let strokes = [];
  let currentStroke = null;
  let targetCallback = null;
  let autoTimer = null;

  function ensureModal() {
    if (modalEl) return modalEl;

    modalEl = document.createElement('div');
    modalEl.id = 'handwriting-modal';
    modalEl.className = 'fixed inset-0 bg-slate-950/90 backdrop-blur-sm z-[10000] hidden flex items-center justify-center p-3 sm:p-5';
    modalEl.innerHTML = `
      <div class="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-4 sm:p-6 space-y-4 shadow-2xl" onclick="event.stopPropagation()">
        <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 class="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <span>✍️</span>
              <span>Handwriting Math Input</span>
            </h3>
            <p class="text-[11px] text-slate-400">
              Draw digits, fractions (top / bar / bottom), powers (raised), roots (√), π, θ, Ω or operators.
            </p>
          </div>
          <button type="button" onclick="HandwritingModule.close()" class="text-slate-400 hover:text-white text-2xl font-bold leading-none px-2 py-1 transition" aria-label="Close">&times;</button>
        </div>

        <!-- Drawing Toolbar -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1">
            ${['+', '−', '×', '÷', '/', '^', '√', 'π', 'θ', 'Ω', '='].map(sym => `
              <button type="button" onclick="HandwritingModule.appendSymbol('${sym === '−' ? '-' : sym}')" class="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 rounded text-xs font-mono font-bold transition">${sym}</button>
            `).join('')}
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="HandwritingModule.undo()" class="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold transition">↩ Undo</button>
            <button type="button" onclick="HandwritingModule.clear()" class="px-2.5 py-1 bg-red-950/70 hover:bg-red-900 text-red-200 border border-red-800/60 rounded-lg text-xs font-semibold transition">Clear</button>
          </div>
        </div>

        <!-- Drawing Canvas -->
        <div class="rounded-xl overflow-hidden border-2 border-slate-700 bg-[#090d16] relative">
          <canvas id="hw-canvas" class="w-full h-52 sm:h-60 block cursor-crosshair" style="touch-action: none;"></canvas>
          <div id="hw-placeholder" class="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-500">
            Write your expression here with stylus, finger, or mouse...
          </div>
        </div>

        <!-- Recognised Text (Editable) + Live KaTeX Preview -->
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label for="hw-recognized-input" class="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                Recognised Text (Edit if needed)
              </label>
              <button type="button" onclick="HandwritingModule.recognize()" class="text-[11px] text-amber-300 hover:text-amber-200 font-semibold underline">
                Re-scan
              </button>
            </div>
            <input
              type="text"
              id="hw-recognized-input"
              oninput="HandwritingModule.updatePreview()"
              placeholder="Recognised expression..."
              class="w-full bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-xl px-3 py-2 text-sm font-mono text-white"
            />
          </div>

          <div class="space-y-1.5">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              Live Math Preview
            </span>
            <div id="hw-katex-preview" class="min-h-[40px] bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex items-center justify-center text-sm text-amber-200 overflow-x-auto">
              <span class="text-xs text-slate-500">Preview appears here</span>
            </div>
          </div>
        </div>

        <!-- Footer Actions -->
        <div class="flex flex-wrap justify-end items-center gap-2.5 pt-2 border-t border-slate-800">
          <button type="button" onclick="HandwritingModule.close()" class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 transition">
            Cancel
          </button>
          <button type="button" onclick="HandwritingModule.confirmInsert()" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold rounded-xl shadow transition">
            ✓ Use This Answer
          </button>
        </div>
      </div>
    `;

    modalEl.addEventListener('click', () => close());
    document.body.appendChild(modalEl);

    canvas = document.getElementById('hw-canvas');
    setupCanvasEvents();
    return modalEl;
  }

  function resizeCanvas() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(280, Math.floor(rect.width || 560));
    const h = Math.max(180, Math.floor(rect.height || 220));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }

  function redraw() {
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;

    ctx.clearRect(0, 0, w, h);

    // Subtle baseline guide
    ctx.save();
    ctx.strokeStyle = guideColor();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, h * 0.65);
    ctx.lineTo(w - 16, h * 0.65);
    ctx.stroke();
    ctx.restore();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = inkColor();
    ctx.lineWidth = 3;

    const all = currentStroke ? [...strokes, currentStroke] : strokes;
    for (let i = 0; i < all.length; i++) {
      const pts = all[i];
      if (!pts || pts.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      if (pts.length === 1) {
        ctx.lineTo(pts[0].x + 0.5, pts[0].y + 0.5);
      } else {
        for (let j = 1; j < pts.length; j++) {
          ctx.lineTo(pts[j].x, pts[j].y);
        }
      }
      ctx.stroke();
    }

    const ph = document.getElementById('hw-placeholder');
    if (ph) {
      if (all.length > 0) ph.classList.add('hidden');
      else ph.classList.remove('hidden');
    }
  }

  function getCanvasPos(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: clientX - r.left,
      y: clientY - r.top
    };
  }

  function setupCanvasEvents() {
    if (!canvas || canvas._hwBound) return;
    canvas._hwBound = true;

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (autoTimer) clearTimeout(autoTimer);
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      isDrawing = true;
      currentStroke = [getCanvasPos(e.clientX, e.clientY)];
      redraw();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!isDrawing || !currentStroke) return;
      e.preventDefault();
      currentStroke.push(getCanvasPos(e.clientX, e.clientY));
      redraw();
    });

    const finishStroke = (e) => {
      if (!isDrawing) return;
      isDrawing = false;
      if (e && e.pointerId !== undefined) {
        try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      }
      if (currentStroke && currentStroke.length > 0) {
        strokes.push(currentStroke);
        currentStroke = null;
        redraw();
        if (autoTimer) clearTimeout(autoTimer);
        autoTimer = setTimeout(() => {
          recognize();
        }, 450);
      }
    };

    canvas.addEventListener('pointerup', finishStroke);
    canvas.addEventListener('pointercancel', finishStroke);
    window.addEventListener('resize', () => {
      if (modalEl && !modalEl.classList.contains('hidden')) {
        resizeCanvas();
      }
    });
  }

  function open(initialText, onConfirm) {
    ensureModal();
    targetCallback = typeof onConfirm === 'function' ? onConfirm : null;
    strokes = [];
    currentStroke = null;
    isDrawing = false;

    const input = document.getElementById('hw-recognized-input');
    if (input) input.value = initialText || '';

    modalEl.classList.remove('hidden');
    requestAnimationFrame(() => {
      resizeCanvas();
      updatePreview();
    });
  }

  function close() {
    if (autoTimer) clearTimeout(autoTimer);
    if (modalEl) modalEl.classList.add('hidden');
    targetCallback = null;
  }

  function clear() {
    if (autoTimer) clearTimeout(autoTimer);
    strokes = [];
    currentStroke = null;
    redraw();
    const input = document.getElementById('hw-recognized-input');
    if (input) input.value = '';
    updatePreview();
  }

  function undo() {
    if (strokes.length > 0) {
      strokes.pop();
      redraw();
      recognize();
    }
  }

  function appendSymbol(sym) {
    const input = document.getElementById('hw-recognized-input');
    if (!input) return;
    input.value = (input.value || '') + sym;
    updatePreview();
    input.focus();
  }

  function updatePreview() {
    const input = document.getElementById('hw-recognized-input');
    const preview = document.getElementById('hw-katex-preview');
    if (!input || !preview) return;

    const val = input.value.trim();
    if (!val) {
      preview.innerHTML = `<span class="text-xs text-slate-500">Preview appears here</span>`;
      return;
    }

    if (window.App && typeof window.App.renderLiveFormulaPreview === 'function') {
      window.App.renderLiveFormulaPreview(val, preview);
    } else {
      preview.textContent = val;
    }
  }

  function confirmInsert() {
    const input = document.getElementById('hw-recognized-input');
    const text = input ? input.value.trim() : '';
    const cb = targetCallback;
    close();
    if (cb) cb(text);
  }

  // =========================================================================
  // GEOMETRIC STROKE & 2D SPATIAL MATH RECOGNISER
  // =========================================================================
  function getStrokeBox(pts) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let length = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
      if (i > 0) {
        length += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
      }
    }
    const w = Math.max(1, maxX - minX);
    const h = Math.max(1, maxY - minY);
    return {
      pts,
      minX,
      minY,
      maxX,
      maxY,
      w,
      h,
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      length
    };
  }

  function resamplePoints(pts, n = 32) {
    if (pts.length === 0) return [];
    if (pts.length === 1) return Array.from({ length: n }, () => ({ x: pts[0].x, y: pts[0].y }));

    let totalLen = 0;
    for (let i = 1; i < pts.length; i++) {
      totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    if (totalLen < 1e-6) {
      return Array.from({ length: n }, () => ({ x: pts[0].x, y: pts[0].y }));
    }

    const step = totalLen / (n - 1);
    const resampled = [{ x: pts[0].x, y: pts[0].y }];
    let distAcc = 0;
    let i = 1;
    const src = pts.map(p => ({ x: p.x, y: p.y }));

    while (i < src.length && resampled.length < n) {
      const d = Math.hypot(src[i].x - src[i - 1].x, src[i].y - src[i - 1].y);
      if (distAcc + d >= step) {
        const t = (step - distAcc) / d;
        const nx = src[i - 1].x + t * (src[i].x - src[i - 1].x);
        const ny = src[i - 1].y + t * (src[i].y - src[i - 1].y);
        resampled.push({ x: nx, y: ny });
        src.splice(i, 0, { x: nx, y: ny });
        distAcc = 0;
      } else {
        distAcc += d;
        i++;
      }
    }

    while (resampled.length < n) {
      resampled.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
    }
    return resampled;
  }

  function normalizeBoxPoints(pts) {
    const b = getStrokeBox(pts);
    const scale = Math.max(b.w, b.h, 1);
    return pts.map(p => ({
      x: (p.x - b.cx) / scale,
      y: (p.y - b.cy) / scale
    }));
  }

  // Canonical single-stroke template polylines in [-0.5, 0.5] normalized coordinates
  const TEMPLATES = [
    { ch: '0', pts: [
      {x:0,y:-0.5},{x:-0.35,y:-0.35},{x:-0.45,y:0},{x:-0.35,y:0.35},{x:0,y:0.5},{x:0.35,y:0.35},{x:0.45,y:0},{x:0.35,y:-0.35},{x:0,y:-0.5}
    ]},
    { ch: '1', pts: [
      {x:0,y:-0.5},{x:0,y:0.5}
    ]},
    { ch: '1', pts: [
      {x:-0.2,y:-0.3},{x:0,y:-0.5},{x:0,y:0.5}
    ]},
    { ch: '2', pts: [
      {x:-0.35,y:-0.3},{x:-0.1,y:-0.5},{x:0.25,y:-0.45},{x:0.35,y:-0.2},{x:0.1,y:0.1},{x:-0.4,y:0.5},{x:0.4,y:0.5}
    ]},
    { ch: '3', pts: [
      {x:-0.3,y:-0.45},{x:0.15,y:-0.5},{x:0.35,y:-0.25},{x:0,y:0},{x:0.38,y:0.25},{x:0.15,y:0.5},{x:-0.35,y:0.42}
    ]},
    { ch: '4', pts: [
      {x:0.15,y:-0.5},{x:-0.4,y:0.15},{x:0.4,y:0.15},{x:0.15,y:-0.2},{x:0.15,y:0.5}
    ]},
    { ch: '5', pts: [
      {x:0.35,y:-0.5},{x:-0.3,y:-0.5},{x:-0.35,y:-0.05},{x:0.15,y:-0.05},{x:0.38,y:0.2},{x:0.15,y:0.5},{x:-0.35,y:0.45}
    ]},
    { ch: '6', pts: [
      {x:0.25,y:-0.48},{x:-0.15,y:-0.35},{x:-0.4,y:0.05},{x:-0.3,y:0.42},{x:0.1,y:0.5},{x:0.35,y:0.25},{x:0.1,y:0.02},{x:-0.35,y:0.15}
    ]},
    { ch: '7', pts: [
      {x:-0.4,y:-0.5},{x:0.4,y:-0.5},{x:0.05,y:0},{x:-0.2,y:0.5}
    ]},
    { ch: '8', pts: [
      {x:0,y:0},{x:-0.3,y:-0.25},{x:0,y:-0.5},{x:0.3,y:-0.25},{x:0,y:0},{x:-0.35,y:0.25},{x:0,y:0.5},{x:0.35,y:0.25},{x:0,y:0}
    ]},
    { ch: '9', pts: [
      {x:0.35,y:-0.25},{x:0.05,y:-0.5},{x:-0.3,y:-0.3},{x:-0.15,y:0},{x:0.35,y:-0.1},{x:0.3,y:0.3},{x:0.1,y:0.5},{x:-0.25,y:0.45}
    ]},
    { ch: '^', pts: [
      {x:-0.4,y:0.3},{x:0,y:-0.4},{x:0.4,y:0.3}
    ]},
    { ch: '√', pts: [
      {x:-0.5,y:0.05},{x:-0.3,y:0.45},{x:-0.05,y:-0.45},{x:0.5,y:-0.45}
    ]},
    { ch: 'Ω', pts: [
      {x:-0.45,y:0.45},{x:-0.2,y:0.45},{x:-0.4,y:0.1},{x:-0.35,y:-0.3},{x:0,y:-0.5},{x:0.35,y:-0.3},{x:0.4,y:0.1},{x:0.2,y:0.45},{x:0.45,y:0.45}
    ]},
    { ch: 'θ', pts: [
      {x:0,y:-0.5},{x:-0.32,y:-0.3},{x:-0.38,y:0.1},{x:-0.2,y:0.45},{x:0.2,y:0.45},{x:0.38,y:0.1},{x:0.32,y:-0.3},{x:0,y:-0.5},{x:-0.35,y:0},{x:0.35,y:0}
    ]},
    { ch: 'π', pts: [
      {x:-0.45,y:-0.35},{x:0.45,y:-0.35},{x:-0.15,y:-0.35},{x:-0.2,y:0.45},{x:0.2,y:-0.35},{x:0.22,y:0.45}
    ]}
  ];

  const RESAMPLED_TEMPLATES = TEMPLATES.map(t => ({
    ch: t.ch,
    pts: resamplePoints(t.pts, 32)
  }));

  function pathDistance(ptsA, ptsB) {
    let sum = 0;
    const len = Math.min(ptsA.length, ptsB.length);
    for (let i = 0; i < len; i++) {
      sum += Math.hypot(ptsA[i].x - ptsB[i].x, ptsA[i].y - ptsB[i].y);
    }
    return sum / len;
  }

  function classifySingleStroke(sb) {
    const { pts, w, h, length } = sb;

    // Tiny dot -> decimal point '.'
    if (w < 12 && h < 12 && length < 22) {
      return { ch: '.', score: 0.05 };
    }

    // Flat horizontal bar -> '-'
    if (w > h * 2.6 && h < 24) {
      return { ch: '-', score: 0.08 };
    }

    // Straight vertical bar -> '1'
    if (h > w * 2.8 && length < h * 1.35) {
      return { ch: '1', score: 0.1 };
    }

    // Diagonal slash '/' (bottom-left to top-right or top-right to bottom-left)
    const pStart = pts[0];
    const pEnd = pts[pts.length - 1];
    const chord = Math.hypot(pEnd.x - pStart.x, pEnd.y - pStart.y);
    const straightness = chord / Math.max(length, 1);
    const dx = pEnd.x - pStart.x;
    const dy = pEnd.y - pStart.y;
    if (straightness > 0.9 && Math.abs(dx) > 10 && Math.abs(dy) > 14 && (dx * dy < 0)) {
      return { ch: '/', score: 0.12 };
    }

    // Template match against normalized 32-point shapes
    const normPts = resamplePoints(normalizeBoxPoints(pts), 32);
    let bestCh = '0';
    let bestDist = Infinity;

    for (let i = 0; i < RESAMPLED_TEMPLATES.length; i++) {
      const tpl = RESAMPLED_TEMPLATES[i];
      const d = pathDistance(normPts, tpl.pts);
      if (d < bestDist) {
        bestDist = d;
        bestCh = tpl.ch;
      }
    }

    // Disambiguate closed loops (0 vs 6 vs 8 vs 9 vs θ)
    const endGap = Math.hypot(normPts[0].x - normPts[31].x, normPts[0].y - normPts[31].y);
    if (endGap < 0.25 && (bestCh === '0' || bestCh === '6' || bestCh === '9')) {
      // Check if stroke crosses near center (8 or θ)
      const midDist = Math.hypot(normPts[16].x, normPts[16].y);
      if (midDist < 0.22 && bestCh !== '0') {
        bestCh = '8';
      }
    }

    return { ch: bestCh, score: bestDist };
  }

  function classifyMultiStrokeGroup(group) {
    if (group.length === 1) {
      return classifySingleStroke(group[0]).ch;
    }

    // 2 strokes: check '=', '+', '×', '4', 'π', 'θ', '√'
    if (group.length === 2) {
      const [s1, s2] = group;
      const horiz1 = s1.w > s1.h * 2.2;
      const horiz2 = s2.w > s2.h * 2.2;
      const vert1 = s1.h > s1.w * 2.0;
      const vert2 = s2.h > s2.w * 2.0;

      // Two stacked horizontal lines -> '='
      if (horiz1 && horiz2 && Math.abs(s1.cy - s2.cy) > 5) {
        return '=';
      }

      // One horizontal + one vertical crossing -> '+' (or '4' if L-shape + vertical)
      if ((horiz1 && vert2) || (vert1 && horiz2)) {
        const hStroke = horiz1 ? s1 : s2;
        const vStroke = vert1 ? s1 : s2;
        const crossX = Math.abs(hStroke.cx - vStroke.cx) < Math.max(hStroke.w, vStroke.w) * 0.35;
        const crossY = Math.abs(hStroke.cy - vStroke.cy) < Math.max(hStroke.h, vStroke.h) * 0.35;
        if (crossX && crossY) return '+';
        return '4';
      }

      // Two crossing diagonal strokes -> '×'
      const d1 = Math.hypot(s1.pts[s1.pts.length - 1].x - s1.pts[0].x, s1.pts[s1.pts.length - 1].y - s1.pts[0].y) / Math.max(s1.length, 1);
      const d2 = Math.hypot(s2.pts[s2.pts.length - 1].x - s2.pts[0].x, s2.pts[s2.pts.length - 1].y - s2.pts[0].y) / Math.max(s2.length, 1);
      if (d1 > 0.85 && d2 > 0.85 && !horiz1 && !horiz2 && !vert1 && !vert2) {
        return '×';
      }

      // Oval + horizontal crossbar -> 'θ'
      if ((horiz1 && !horiz2 && s2.h > s2.w * 0.9) || (horiz2 && !horiz1 && s1.h > s1.w * 0.9)) {
        return 'θ';
      }

      // Top bar + vertical/curved leg -> 'π' or '5'
      if (horiz1 || horiz2) {
        const topBar = horiz1 ? s1 : s2;
        const other = horiz1 ? s2 : s1;
        if (topBar.cy < other.cy && other.w > other.h * 0.5) {
          return 'π';
        }
      }
    }

    // 3 strokes: check '÷' (dot + horizontal bar + dot) or 'π' (top bar + 2 vertical legs)
    if (group.length === 3) {
      const sortedY = [...group].sort((a, b) => a.cy - b.cy);
      const [top, mid, bot] = sortedY;
      if (mid.w > mid.h * 2.2 && top.w < 16 && top.h < 16 && bot.w < 16 && bot.h < 16) {
        return '÷';
      }
      if (top.w > top.h * 2.0 && mid.h > mid.w * 1.4 && bot.h > bot.w * 1.4) {
        return 'π';
      }
    }

    // Fallback: merge points into a single polyline and match template
    const mergedPts = group.flatMap(g => g.pts);
    return classifySingleStroke(getStrokeBox(mergedPts)).ch;
  }

  function boxesOverlapForSymbol(a, b) {
    // Do NOT merge a horizontal bar with items strictly above/below it (those may be fraction numerator/denominator or '=')
    const horizA = a.w > a.h * 2.4;
    const horizB = b.w > b.h * 2.4;
    if (horizA && horizB) {
      // Allow '=' merge when vertically stacked and horizontally aligned
      const xOverlap = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
      const yGap = Math.abs(a.cy - b.cy);
      return xOverlap > Math.min(a.w, b.w) * 0.5 && yGap > 4 && yGap < 34;
    }

    const xOverlap = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
    const yOverlap = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
    const minW = Math.min(a.w, b.w);
    const minH = Math.min(a.h, b.h);

    return xOverlap > minW * 0.35 && yOverlap > minH * 0.25;
  }

  function recognizeSequence(strokeBoxes) {
    if (!strokeBoxes || strokeBoxes.length === 0) return '';

    // 1. Check for 2D Spatial Fraction Bar:
    // A wide horizontal bar with at least one stroke strictly above it and one strictly below it
    const sortedByWidth = [...strokeBoxes].sort((a, b) => b.w - a.w);
    for (let i = 0; i < sortedByWidth.length; i++) {
      const bar = sortedByWidth[i];
      if (bar.w > bar.h * 3.0 && bar.w >= 36) {
        const above = strokeBoxes.filter(s =>
          s !== bar &&
          s.maxY <= bar.cy + 4 &&
          s.cx >= bar.minX - 12 &&
          s.cx <= bar.maxX + 12
        );
        const below = strokeBoxes.filter(s =>
          s !== bar &&
          s.minY >= bar.cy - 4 &&
          s.cx >= bar.minX - 12 &&
          s.cx <= bar.maxX + 12
        );

        if (above.length > 0 && below.length > 0) {
          const usedSet = new Set([bar, ...above, ...below]);
          const left = strokeBoxes.filter(s => !usedSet.has(s) && s.maxX <= bar.minX + 6);
          const right = strokeBoxes.filter(s => !usedSet.has(s) && s.minX >= bar.maxX - 6);

          const leftStr = left.length > 0 ? recognizeSequence(left) : '';
          const numStr = recognizeSequence(above);
          const denStr = recognizeSequence(below);
          const rightStr = right.length > 0 ? recognizeSequence(right) : '';

          const numWrapped = numStr.length > 1 && !/^\d+(\.\d+)?$/.test(numStr) ? `(${numStr})` : numStr;
          const denWrapped = denStr.length > 1 && !/^\d+(\.\d+)?$/.test(denStr) ? `(${denStr})` : denStr;

          return `${leftStr}${numWrapped}/${denWrapped}${rightStr}`;
        }
      }
    }

    // 2. Group overlapping strokes into individual characters left-to-right
    const sortedX = [...strokeBoxes].sort((a, b) => a.minX - b.minX);
    const groups = [];
    const visited = new Set();

    for (let i = 0; i < sortedX.length; i++) {
      if (visited.has(i)) continue;
      const grp = [sortedX[i]];
      visited.add(i);

      let expanded = true;
      while (expanded) {
        expanded = false;
        for (let j = 0; j < sortedX.length; j++) {
          if (visited.has(j)) continue;
          if (grp.some(member => boxesOverlapForSymbol(member, sortedX[j]))) {
            grp.push(sortedX[j]);
            visited.add(j);
            expanded = true;
          }
        }
      }
      groups.push(grp);
    }

    // Sort character groups left-to-right
    const tokens = groups.map(grp => {
      const mergedBox = getStrokeBox(grp.flatMap(g => g.pts));
      return {
        ch: classifyMultiStrokeGroup(grp),
        box: mergedBox
      };
    }).sort((a, b) => a.box.minX - b.box.minX);

    // 3. Assemble tokens left-to-right, detecting superscript powers
    let output = '';
    let baseToken = null;
    let inSuperscript = false;
    let supBuffer = '';

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];

      if (!baseToken) {
        output += tok.ch;
        if (tok.ch !== '.' && tok.ch !== '-' && tok.ch !== '+' && tok.ch !== '=') {
          baseToken = tok;
        }
        continue;
      }

      // Check if token is raised above the upper region of baseToken (superscript power)
      const baseMidY = baseToken.box.cy;
      const baseHeight = Math.max(baseToken.box.h, 18);
      const isRaised =
        tok.box.cy < baseMidY - baseHeight * 0.28 &&
        tok.box.maxY <= baseToken.box.minY + baseHeight * 0.62 &&
        tok.ch !== '=' &&
        tok.ch !== '÷';

      if (isRaised) {
        if (!inSuperscript) {
          inSuperscript = true;
          supBuffer = tok.ch;
        } else {
          supBuffer += tok.ch;
        }
      } else {
        if (inSuperscript) {
          output += supBuffer.length > 1 ? `^{${supBuffer}}` : `^${supBuffer}`;
          inSuperscript = false;
          supBuffer = '';
        }
        output += tok.ch;
        if (tok.ch !== '.' && tok.ch !== '-' && tok.ch !== '+' && tok.ch !== '=') {
          baseToken = tok;
        }
      }
    }

    if (inSuperscript && supBuffer) {
      output += supBuffer.length > 1 ? `^{${supBuffer}}` : `^${supBuffer}`;
    }

    return output;
  }

  function recognize() {
    const input = document.getElementById('hw-recognized-input');
    if (!input) return '';

    if (strokes.length === 0) {
      updatePreview();
      return '';
    }

    const boxes = strokes.map(getStrokeBox);
    const recognizedText = recognizeSequence(boxes);
    input.value = recognizedText;
    updatePreview();
    return recognizedText;
  }

  return {
    open,
    close,
    clear,
    undo,
    appendSymbol,
    recognize,
    updatePreview,
    confirmInsert,
    applyTheme
  };
})();

window.HandwritingModule = HandwritingModule;
