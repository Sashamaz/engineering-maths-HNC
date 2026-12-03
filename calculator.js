/**
 * calculator.js — Fullscreen calculator drawer for the Engineering Maths app.
 *
 * A calculator button in the header opens a fullscreen drawer (digits,
 * + − × ÷, brackets, powers, square root, %, π, decimal point, backspace,
 * clear). It evaluates with the same safe recursive-descent parser the
 * grading module uses (E.evaluateNumericExpression — no eval/Function), so
 * it works fully offline and understands the same shapes answers use
 * (fractions, powers, roots, π). "Insert result" puts the answer into the
 * answer box the user is currently on (MathLive mathfield, or the plain
 * fallback input when MathLive is unavailable) and saves the draft.
 * Opening or closing the drawer never touches the scratchpad, draft answers
 * or exam state — it only builds/removes its own overlay.
 *
 * Part of the Engineering Maths Masterclass app. Registers its public
 * functions on window.EngMaths (see core.js). Loaded after exam.js,
 * before app.js. Plain <script defer> file — not an ES module.
 */
(function (E) {
  const S = E.shared;

  const CalculatorModule = (function () {
    let drawerEl = null;
    let expr = '';
    let invalidHint = false;
    let keyHandler = null;

    // =========================================================================
    // PURE HELPERS (exported for tests)
    // =========================================================================
    // Evaluate an expression string with the grading parser. Returns a finite
    // number, or null when the expression is incomplete/invalid.
    function evaluate(exprStr) {
      const v = E.evaluateNumericExpression(exprStr);
      return (typeof v === 'number' && isFinite(v)) ? v : null;
    }

    // Format a result for display and for inserting into an answer field:
    // integers stay integers; other values are rounded to 10 significant
    // figures so 0.1 + 0.2 comes out as 0.3, not 0.30000000000000004.
    function formatResult(v) {
      if (v === null || v === undefined || !isFinite(v)) return null;
      if (v === 0) return '0';
      return String(Number(v.toPrecision(10)));
    }

    function liveResult() {
      if (!expr.trim()) return null;
      return evaluate(expr);
    }

    function getExpression() {
      return expr;
    }

    function setExpression(next) {
      expr = String(next || '');
      invalidHint = false;
    }

    // =========================================================================
    // KEY HANDLING
    // =========================================================================
    function openParenCount() {
      let open = 0;
      for (const ch of expr) {
        if (ch === '(') open += 1;
        if (ch === ')') open -= 1;
      }
      return open;
    }

    function lastChar() {
      return expr.length ? expr[expr.length - 1] : '';
    }

    function currentNumberHasDot() {
      const m = expr.match(/[\d.]+$/);
      return !!(m && m[0].includes('.'));
    }

    function endsWithValue() {
      const c = lastChar();
      return /\d/.test(c) || c === ')' || c === 'π' || c === '%';
    }

    function pressKey(kind, value) {
      invalidHint = false;
      if (kind === 'digit') {
        expr += value;
      } else if (kind === 'dot') {
        if (currentNumberHasDot()) return;
        const c = lastChar();
        if (expr === '' || '+-×÷^('.includes(c) || c === '√') expr += '0.';
        else if (/\d/.test(c)) expr += '.';
      } else if (kind === 'op') {
        const c = lastChar();
        if (expr === '') {
          if (value === '−') expr += '−';
        } else if ('+-×÷^'.includes(c)) {
          // Two operators in a row: a minus becomes a negative sign,
          // any other operator replaces the one before it.
          if (value === '−') expr += '−';
          else expr = expr.slice(0, -1) + value;
        } else if (c === '(' || c === '√') {
          if (value === '−') expr += '−';
        } else {
          expr += value;
        }
      } else if (kind === 'open') {
        expr += '(';
      } else if (kind === 'close') {
        if (openParenCount() > 0 && endsWithValue()) expr += ')';
      } else if (kind === 'sqrt') {
        expr += '√';
      } else if (kind === 'pi') {
        expr += 'π';
      } else if (kind === 'percent') {
        if (endsWithValue()) expr += '%';
      } else if (kind === 'power2') {
        if (endsWithValue()) expr += '^2';
      } else if (kind === 'backspace') {
        expr = expr.slice(0, -1);
      } else if (kind === 'clear') {
        expr = '';
      } else if (kind === 'equals') {
        const v = liveResult();
        if (v !== null) {
          expr = formatResult(v);
        } else {
          invalidHint = true;
        }
      }
      render();
    }

    // =========================================================================
    // ANSWER-FIELD TARGETING ("Insert result")
    // =========================================================================
    // Which answer box is currently open: the exam one during a mock exam,
    // otherwise the practice / Spaced Learning one.
    function currentAnswerContext() {
      const isExam = !!(S.examState && S.examState.active);
      const prefixId = isExam ? 'exam-ans' : 'quiz-ans';
      let spec = null;
      try {
        spec = E.getCurrentAnswerSpec ? E.getCurrentAnswerSpec() : null;
      } catch (_) {
        spec = null;
      }
      return { isExam, prefixId, spec };
    }

    // The field the result should go into: the one the user last focused
    // (tracked by MathInputComponent), falling back to the default field for
    // the current question shape. Returns null when no answer box is open.
    function findTargetField() {
      const { prefixId, spec } = currentAnswerContext();
      if (!spec) return null;
      let fallbackId;
      if (spec.type === 'single_numeric') fallbackId = `${prefixId}-val`;
      else if (spec.type === 'multi_numeric') fallbackId = `${prefixId}-part-0`;
      else if (spec.type === 'polar_complex') fallbackId = `${prefixId}-mag`;
      else fallbackId = `${prefixId}-text`;
      let field = null;
      try {
        field = E.MathInputComponent.getTargetField(prefixId, fallbackId);
      } catch (_) {
        field = null;
      }
      if (!field) field = document.getElementById(fallbackId);
      return field;
    }

    function fieldIsUsable(field) {
      if (!field) return false;
      if (field.disabled || field.readOnly) return false;
      if (field.classList && field.classList.contains('is-disabled')) return false;
      return true;
    }

    function canInsert() {
      if (liveResult() === null) return false;
      return fieldIsUsable(findTargetField());
    }

    // Put the live result into the open answer box and save the draft
    // (practice draft / exam draft, via the normal change handler). Returns
    // true when something was inserted, false when there is nothing to
    // insert into — never throws.
    function insertResult() {
      try {
        const v = liveResult();
        if (v === null) return false;
        const field = findTargetField();
        if (!fieldIsUsable(field)) return false;
        const text = formatResult(v);
        if (text === null) return false;
        const { isExam, prefixId } = currentAnswerContext();
        E.MathInputComponent.setLatex(field, text);
        E.onOpenInputChanged(prefixId, isExam);
        close();
        return true;
      } catch (_) {
        return false;
      }
    }

    // =========================================================================
    // DRAWER UI
    // =========================================================================
    // Keypad: 5 columns x 5 rows. Every key is a full literal class string
    // (Tailwind scans this file), using the same button styles as the
    // equation-pad control bar so no new CSS is needed.
    function keypadKeys(light, t) {
      const base = 'py-3 text-base sm:text-lg font-bold font-mono text-center rounded-xl transition';
      const digitCls = `${t.btnSubtle} ${base}`;
      const opCls = light
        ? `bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 ${base}`
        : `bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 border border-indigo-500/40 ${base}`;
      const utilCls = light
        ? `bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 ${base}`
        : `bg-red-950/60 hover:bg-red-900/80 text-red-200 border border-red-800/50 ${base}`;
      const eqCls = `bg-emerald-600 hover:bg-emerald-500 text-white ${base}`;
      const digit = (label, value) => ({ label, kind: 'digit', value, cls: digitCls });
      const op = (label, value) => ({ label, kind: 'op', value, cls: opCls });
      return [
        { label: 'C', kind: 'clear', cls: utilCls, title: 'Clear everything' },
        { label: '(', kind: 'open', cls: opCls, title: 'Open bracket' },
        { label: ')', kind: 'close', cls: opCls, title: 'Close bracket' },
        { label: '%', kind: 'percent', cls: opCls, title: 'Percent (divide by 100)' },
        { label: '⌫', kind: 'backspace', cls: utilCls, title: 'Delete last character' },
        digit('7', '7'), digit('8', '8'), digit('9', '9'),
        op('÷', '÷'),
        { label: '√', kind: 'sqrt', cls: opCls, title: 'Square root' },
        digit('4', '4'), digit('5', '5'), digit('6', '6'),
        op('×', '×'),
        { label: 'x²', kind: 'power2', cls: opCls, title: 'Squared' },
        digit('1', '1'), digit('2', '2'), digit('3', '3'),
        op('−', '−'),
        { label: '^', kind: 'op', value: '^', cls: opCls, title: 'To the power of' },
        digit('0', '0'),
        { label: '.', kind: 'dot', cls: digitCls, title: 'Decimal point' },
        { label: 'π', kind: 'pi', cls: opCls, title: 'Pi' },
        op('+', '+'),
        { label: '=', kind: 'equals', cls: eqCls, title: 'Work it out' }
      ];
    }

    function buildDrawer() {
      const t = E.getThemeTokens();
      const light = E.isLightTheme();
      const el = document.createElement('div');
      el.id = 'calculator-drawer';
      el.className = 'fixed inset-0 bg-slate-950/90 backdrop-blur-sm z-[10000] flex items-end sm:items-center justify-center p-0 sm:p-5';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', 'Calculator');

      const keys = keypadKeys(light, t);
      el.innerHTML = `
        <div class="${t.card} rounded-t-2xl sm:rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xl w-full max-w-md">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-base font-extrabold ${t.textHeading}">🧮 Calculator</h2>
            <button type="button" data-calc-close class="px-3 py-2 ${t.btnSecondary} font-bold text-xs rounded-xl">✕ Close</button>
          </div>
          <div class="${t.openSubBox} text-right">
            <div id="calc-expr" class="font-mono text-xl sm:text-2xl font-bold ${t.textHeading} break-words min-h-[32px]">0</div>
            <div id="calc-result" class="font-mono text-base sm:text-lg ${t.textAccent} min-h-[28px]"></div>
          </div>
          <div class="grid grid-cols-5 gap-2" data-calc-keys>
            ${keys.map((k, i) => `<button type="button" data-calc-key="${i}" class="${k.cls}"${k.title ? ` title="${k.title}"` : ''}>${k.label}</button>`).join('')}
          </div>
          <button type="button" id="calc-insert" class="w-full px-5 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-extrabold text-sm rounded-xl shadow transition">Insert result into answer box</button>
          <p id="calc-hint" class="text-[11px] ${t.textSubtle} text-center"></p>
        </div>
      `;

      el.addEventListener('click', (e) => {
        if (e.target === el) close();
        const closeBtn = e.target.closest('[data-calc-close]');
        if (closeBtn) { close(); return; }
        const keyBtn = e.target.closest('[data-calc-key]');
        if (keyBtn) {
          const k = keys[Number(keyBtn.getAttribute('data-calc-key'))];
          if (k) pressKey(k.kind, k.value);
        }
        if (e.target.closest('#calc-insert')) insertResult();
      });

      // Keep a reference to the key list on the element for the tests.
      el._calcKeys = keys;
      return el;
    }

    function render() {
      if (!drawerEl) return;
      const exprEl = drawerEl.querySelector('#calc-expr');
      const resultEl = drawerEl.querySelector('#calc-result');
      const insertBtn = drawerEl.querySelector('#calc-insert');
      const hintEl = drawerEl.querySelector('#calc-hint');
      if (exprEl) exprEl.textContent = expr === '' ? '0' : expr;
      const v = liveResult();
      if (resultEl) {
        resultEl.textContent = v !== null
          ? `= ${formatResult(v)}`
          : (invalidHint ? 'Not a complete sum yet — check brackets and operators' : '');
      }
      if (insertBtn) insertBtn.disabled = !canInsert();
      if (hintEl) {
        const field = findTargetField();
        hintEl.textContent = !field
          ? 'No answer box is open — start a practice question or an exam question to insert an answer.'
          : (v === null
            ? 'Work out a sum first — the answer goes into the question box you are on.'
            : 'Puts the answer into the question box you are on.');
      }
    }

    function open() {
      // Rebuild fresh each time so the drawer always matches the current theme.
      if (drawerEl) close();
      // Don't let a focused answer box eat physical-keyboard input meant
      // for the calculator (the box keeps its value; focus returns on insert).
      const active = document.activeElement;
      if (active && active.blur && /^(INPUT|TEXTAREA|MATH-FIELD)$/.test(active.tagName || '')) {
        try { active.blur(); } catch (_) {}
      }
      drawerEl = buildDrawer();
      document.body.appendChild(drawerEl);
      keyHandler = (e) => {
        const target = e.target;
        if (target && /^(INPUT|TEXTAREA|MATH-FIELD)$/.test(target.tagName || '')) return;
        const map = {
          '0': ['digit', '0'], '1': ['digit', '1'], '2': ['digit', '2'],
          '3': ['digit', '3'], '4': ['digit', '4'], '5': ['digit', '5'],
          '6': ['digit', '6'], '7': ['digit', '7'], '8': ['digit', '8'],
          '9': ['digit', '9'], '.': ['dot', null],
          '+': ['op', '+'], '-': ['op', '−'], '*': ['op', '×'], '/': ['op', '÷'],
          '^': ['op', '^'], '(': ['open', null], ')': ['close', null],
          '%': ['percent', null], Backspace: ['backspace', null],
          Enter: ['equals', null], '=': ['equals', null]
        };
        if (e.key === 'Escape') { close(); return; }
        const entry = map[e.key];
        if (!entry) return;
        e.preventDefault();
        pressKey(entry[0], entry[1]);
      };
      document.addEventListener('keydown', keyHandler);
      render();
    }

    function close() {
      if (keyHandler) {
        document.removeEventListener('keydown', keyHandler);
        keyHandler = null;
      }
      if (drawerEl) {
        drawerEl.remove();
        drawerEl = null;
      }
      // The expression is kept in module state, so reopening resumes
      // where the user left off. Nothing else is touched: no scratchpad,
      // draft or exam state is changed by opening or closing.
    }

    function toggle() {
      if (drawerEl) close();
      else open();
    }

    function isOpen() {
      return !!drawerEl;
    }

    // Re-theme the drawer in place when the app theme changes while it is
    // open. The expression is preserved (it lives in module state).
    function applyTheme() {
      if (!drawerEl) return;
      const savedExpr = expr;
      const savedHint = invalidHint;
      close();
      expr = savedExpr;
      invalidHint = savedHint;
      open();
      // open() rebuilds from the saved expression; render() refreshes state.
    }

    return {
      open, close, toggle, isOpen,
      pressKey, evaluate, formatResult, liveResult,
      getExpression, setExpression,
      canInsert, insertResult, findTargetField, applyTheme
    };
  })();

  // Register public functions on the shared namespace (app.js exposes the
  // open/close/toggle trio on the App API; calculator.js must load first).
  E.CalculatorModule = CalculatorModule;
  E.openCalculator = () => CalculatorModule.open();
  E.closeCalculator = () => CalculatorModule.close();
  E.toggleCalculator = () => CalculatorModule.toggle();
})(window.EngMaths);
