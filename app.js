/**
 * app.js - Main Application Controller
 * Dedicated Interactive Mathematical Answer Input System (MathLive + Virtual Keyboard):
 *  - Structured visual equation editor (<math-field>) across Practice, Spaced Learning & Mock Exam
 *  - Graceful fallback to plain text inputs if MathLive CDN is unavailable on first load
 *  - Custom multi-tab Virtual Keyboard (fractions, roots, powers/subscripts, brackets, operators,
 *    relations, π, negative numbers, variables x/y/a/b, |x|, %, ∞) with toggle & dismiss
 *  - Native structure editing + Undo / Redo / Clear buttons + Handwriting insertion
 *  - Structured draft storage (LaTeX + MathJSON) fed into existing grading pipeline
 *  - Mathematical equivalence: 1/2, 2/4, 0.5, and 50% all evaluate to 0.5 (±2% tolerance)
 */
const App = (function () {
  let state = StorageModule.loadState();
  let quizQuestions = [];
  let currentQuizIndex = 0;
  let roundScore = 0;
  let quizMode = 'topic'; // 'topic' | 'spaced'
  let currentQuestionAnswered = false;

  const DAY_MS = 24 * 60 * 60 * 1000;

  // =========================================================================
  // TIMED MOCK EXAM STATE
  // =========================================================================
  const EXAM_DURATION_SEC = 60 * 60; // 60 minutes
  const EXAM_QUESTION_COUNT = 20;

  let examState = {
    active: false,
    level: 'L4', // 'L3' | 'L4' | 'mixed'
    questions: [],
    currentIndex: 0,
    remainingSeconds: EXAM_DURATION_SEC,
    timerId: null,
    scratchpadStrokes: []
  };

  // =========================================================================
  // 12-MODULE COLOUR PALETTE (Used when Theme = 'module')
  // =========================================================================
  const MODULE_PALETTES = {
    M0: {
      name: 'Sky',
      border: 'border-sky-500/60',
      activeBorder: 'border-sky-400',
      topStripe: 'border-t-4 border-t-sky-500',
      topicHover: 'hover:border-sky-400',
      pill: 'bg-sky-500/20 text-sky-300 border border-sky-500/40',
      accentText: 'text-sky-400'
    },
    M1: {
      name: 'Blue',
      border: 'border-blue-500/60',
      activeBorder: 'border-blue-400',
      topStripe: 'border-t-4 border-t-blue-500',
      topicHover: 'hover:border-blue-400',
      pill: 'bg-blue-500/20 text-blue-300 border border-blue-500/40',
      accentText: 'text-blue-400'
    },
    M2: {
      name: 'Cyan',
      border: 'border-cyan-500/60',
      activeBorder: 'border-cyan-400',
      topStripe: 'border-t-4 border-t-cyan-500',
      topicHover: 'hover:border-cyan-400',
      pill: 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40',
      accentText: 'text-cyan-400'
    },
    M3: {
      name: 'Teal',
      border: 'border-teal-500/60',
      activeBorder: 'border-teal-400',
      topStripe: 'border-t-4 border-t-teal-500',
      topicHover: 'hover:border-teal-400',
      pill: 'bg-teal-500/20 text-teal-300 border border-teal-500/40',
      accentText: 'text-teal-400'
    },
    M4: {
      name: 'Indigo',
      border: 'border-indigo-500/60',
      activeBorder: 'border-indigo-400',
      topStripe: 'border-t-4 border-t-indigo-500',
      topicHover: 'hover:border-indigo-400',
      pill: 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40',
      accentText: 'text-indigo-400'
    },
    M5: {
      name: 'Purple',
      border: 'border-purple-500/60',
      activeBorder: 'border-purple-400',
      topStripe: 'border-t-4 border-t-purple-500',
      topicHover: 'hover:border-purple-400',
      pill: 'bg-purple-500/20 text-purple-300 border border-purple-500/40',
      accentText: 'text-purple-400'
    },
    M6: {
      name: 'Fuchsia',
      border: 'border-fuchsia-500/60',
      activeBorder: 'border-fuchsia-400',
      topStripe: 'border-t-4 border-t-fuchsia-500',
      topicHover: 'hover:border-fuchsia-400',
      pill: 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/40',
      accentText: 'text-fuchsia-400'
    },
    M7: {
      name: 'Emerald',
      border: 'border-emerald-500/60',
      activeBorder: 'border-emerald-400',
      topStripe: 'border-t-4 border-t-emerald-500',
      topicHover: 'hover:border-emerald-400',
      pill: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40',
      accentText: 'text-emerald-400'
    },
    M8: {
      name: 'Lime',
      border: 'border-lime-500/60',
      activeBorder: 'border-lime-400',
      topStripe: 'border-t-4 border-t-lime-500',
      topicHover: 'hover:border-lime-400',
      pill: 'bg-lime-500/20 text-lime-300 border border-lime-500/40',
      accentText: 'text-lime-400'
    },
    M9: {
      name: 'Amber',
      border: 'border-amber-500/60',
      activeBorder: 'border-amber-400',
      topStripe: 'border-t-4 border-t-amber-500',
      topicHover: 'hover:border-amber-400',
      pill: 'bg-amber-500/20 text-amber-300 border border-amber-500/40',
      accentText: 'text-amber-400'
    },
    M10: {
      name: 'Orange',
      border: 'border-orange-500/60',
      activeBorder: 'border-orange-400',
      topStripe: 'border-t-4 border-t-orange-500',
      topicHover: 'hover:border-orange-400',
      pill: 'bg-orange-500/20 text-orange-300 border border-orange-500/40',
      accentText: 'text-orange-400'
    },
    M11: {
      name: 'Rose',
      border: 'border-rose-500/60',
      activeBorder: 'border-rose-400',
      topStripe: 'border-t-4 border-t-rose-500',
      topicHover: 'hover:border-rose-400',
      pill: 'bg-rose-500/20 text-rose-300 border border-rose-500/40',
      accentText: 'text-rose-400'
    }
  };

  const CLASSIC_PALETTE = {
    name: 'Classic',
    border: 'border-slate-700',
    activeBorder: 'border-indigo-400/80',
    topStripe: '',
    topicHover: 'hover:border-indigo-500',
    pill: 'bg-slate-900 text-indigo-300 border border-slate-700',
    accentText: 'text-indigo-400'
  };

  function isModuleTheme() {
    return (state.theme || 'module') === 'module';
  }

  function getModulePalette(moduleId) {
    if (!isModuleTheme()) return CLASSIC_PALETTE;
    return MODULE_PALETTES[moduleId] || MODULE_PALETTES.M0;
  }

  // Guard accidental browser tab close/refresh during an active Mock Exam
  window.addEventListener('beforeunload', (e) => {
    if (examState.active) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // =========================================================================
  // MODULAR MATHLIVE EQUATION EDITOR & VIRTUAL KEYBOARD COMPONENT
  // Shared across Practice Quizzes, Spaced Learning, and Mock Exam
  // =========================================================================
  const MathInputComponent = (function () {
    let keyboardConfigured = false;
    const activeFieldByPrefix = {};

    function isAvailable() {
      return Boolean(
        window.MathfieldElement ||
        (window.customElements && window.customElements.get('math-field'))
      );
    }

    function configureGlobal() {
      if (!isAvailable()) return;

      try {
        if (window.MathfieldElement) {
          window.MathfieldElement.fontsDirectory = 'https://cdn.jsdelivr.net/npm/mathlive/dist/fonts';
        }
      } catch (_) {}

      if (keyboardConfigured) return;

      try {
        if (window.mathVirtualKeyboard) {
          window.mathVirtualKeyboard.layouts = [
            {
              label: '123 & Ops',
              tooltip: 'Numbers, Fractions, Roots, Powers & Basic Operators',
              rows: [
                [
                  { label: '7', key: '7' },
                  { label: '8', key: '8' },
                  { label: '9', key: '9' },
                  { label: 'a/b', latex: '\\frac{#@}{#?}', tooltip: 'Fraction (numerator / denominator)' },
                  { label: '√', latex: '\\sqrt{#@}', tooltip: 'Square Root' },
                  { label: 'ⁿ√', latex: '\\sqrt[#?]{#@}', tooltip: 'nth Root' },
                  '[left]',
                  '[right]'
                ],
                [
                  { label: '4', key: '4' },
                  { label: '5', key: '5' },
                  { label: '6', key: '6' },
                  { label: '×', latex: '\\times', tooltip: 'Multiply' },
                  { label: '÷', latex: '\\div', tooltip: 'Divide' },
                  { label: 'xⁿ', latex: '#@^{#?}', tooltip: 'Power / Superscript' },
                  { label: 'xₙ', latex: '#@_{#?}', tooltip: 'Subscript / Index' },
                  '[backspace]'
                ],
                [
                  { label: '1', key: '1' },
                  { label: '2', key: '2' },
                  { label: '3', key: '3' },
                  { label: '+', key: '+' },
                  { label: '−', insert: '-', tooltip: 'Subtract / Negative' },
                  { label: '( )', latex: '\\left(#@\\right)', tooltip: 'Parentheses' },
                  { label: '[ ]', latex: '\\left[#@\\right]', tooltip: 'Square Brackets' },
                  { label: '|x|', latex: '\\left|#@\\right|', tooltip: 'Absolute Value' }
                ],
                [
                  { label: '0', key: '0' },
                  { label: '.', key: '.' },
                  { label: '(−)', insert: '-', tooltip: 'Negative Sign' },
                  { label: '%', latex: '\\%', tooltip: 'Percentage (÷100)' },
                  { label: 'π', latex: '\\pi', tooltip: 'Pi (π)' },
                  { label: '∞', latex: '\\infty', tooltip: 'Infinity (∞)' },
                  { label: '=', key: '=' },
                  { class: 'action hide-keyboard', label: '⌨ Hide', command: ['hideVirtualKeyboard'] }
                ]
              ]
            },
            {
              label: 'xⁿ & Algebra',
              tooltip: 'Variables, Powers, Roots, Brackets & Relations',
              rows: [
                [
                  { label: 'x', key: 'x' },
                  { label: 'y', key: 'y' },
                  { label: 'a', key: 'a' },
                  { label: 'b', key: 'b' },
                  { label: 'π', latex: '\\pi' },
                  { label: '∞', latex: '\\infty' },
                  { label: 'θ', latex: '\\theta' },
                  { label: 'Ω', latex: '\\Omega' }
                ],
                [
                  { label: 'x²', latex: '#@^{2}' },
                  { label: 'x³', latex: '#@^{3}' },
                  { label: 'xⁿ', latex: '#@^{#?}' },
                  { label: 'x⁻¹', latex: '#@^{-1}' },
                  { label: 'xₙ', latex: '#@_{#?}' },
                  { label: '√', latex: '\\sqrt{#@}' },
                  { label: '³√', latex: '\\sqrt[3]{#@}' },
                  { label: 'ⁿ√', latex: '\\sqrt[#?]{#@}' }
                ],
                [
                  { label: 'a/b', latex: '\\frac{#@}{#?}' },
                  { label: '( )', latex: '\\left(#@\\right)' },
                  { label: '[ ]', latex: '\\left[#@\\right]' },
                  { label: '|x|', latex: '\\left|#@\\right|' },
                  { label: '10ⁿ', latex: '10^{#@}' },
                  { label: 'eⁿ', latex: 'e^{#@}' },
                  '[left]',
                  '[backspace]'
                ],
                [
                  { label: '=', key: '=' },
                  { label: '≠', latex: '\\neq' },
                  { label: '>', key: '>' },
                  { label: '<', key: '<' },
                  { label: '%', latex: '\\%' },
                  { label: '×', latex: '\\times' },
                  { label: '÷', latex: '\\div' },
                  { class: 'action hide-keyboard', label: '⌨ Hide', command: ['hideVirtualKeyboard'] }
                ]
              ]
            },
            {
              label: '= ≠ > <',
              tooltip: 'Relations, Functions & Engineering Symbols',
              rows: [
                [
                  { label: '=', key: '=' },
                  { label: '≠', latex: '\\neq' },
                  { label: '>', key: '>' },
                  { label: '<', key: '<' },
                  { label: '≥', latex: '\\geq' },
                  { label: '≤', latex: '\\leq' },
                  { label: '±', latex: '\\pm' },
                  { label: '∠', latex: '\\angle' }
                ],
                [
                  { label: '×', latex: '\\times' },
                  { label: '÷', latex: '\\div' },
                  { label: '+', key: '+' },
                  { label: '−', insert: '-' },
                  { label: '%', latex: '\\%' },
                  { label: '∞', latex: '\\infty' },
                  { label: 'π', latex: '\\pi' },
                  { label: '°', latex: '^{\\circ}' }
                ],
                [
                  { label: 'sin', latex: '\\sin\\left(#@\\right)' },
                  { label: 'cos', latex: '\\cos\\left(#@\\right)' },
                  { label: 'tan', latex: '\\tan\\left(#@\\right)' },
                  { label: 'log₁₀', latex: '\\log_{10}\\left(#@\\right)' },
                  { label: 'ln', latex: '\\ln\\left(#@\\right)' },
                  { label: 'j', key: 'j' },
                  '[left]',
                  '[right]'
                ],
                [
                  '[undo]',
                  '[redo]',
                  '[backspace]',
                  { class: 'action hide-keyboard', label: '⌨ Hide Keyboard', command: ['hideVirtualKeyboard'] }
                ]
              ]
            }
          ];
          keyboardConfigured = true;
        }
      } catch (err) {
        console.warn('MathLive virtual keyboard configuration skipped:', err);
      }
    }

    function renderControlBarHTML(prefixId, defaultFieldId, isMockExam) {
      const hasML = isAvailable();
      const kbButtonHtml = hasML
        ? `<button type="button" id="${prefixId}-kb-btn" onclick="App.toggleMathKeyboard('${prefixId}', '${defaultFieldId}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 border border-indigo-500/40 flex items-center gap-1 transition" title="Show or hide on-screen maths keyboard">
             <span>⌨️</span> <span>Keyboard</span>
           </button>`
        : '';

      return `
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" onclick="App.mathFieldAction('${prefixId}', '${defaultFieldId}', 'undo', ${isMockExam})" class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition" title="Undo (Ctrl+Z)">
            ↶ Undo
          </button>
          <button type="button" onclick="App.mathFieldAction('${prefixId}', '${defaultFieldId}', 'redo', ${isMockExam})" class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition" title="Redo (Ctrl+Shift+Z)">
            ↷ Redo
          </button>
          <button type="button" onclick="App.mathFieldAction('${prefixId}', '${defaultFieldId}', 'clear', ${isMockExam})" class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-red-950/60 hover:bg-red-900/80 text-red-200 border border-red-800/50 transition" title="Clear answer">
            ✕ Clear
          </button>
          ${kbButtonHtml}
          <button type="button" onclick="App.openHandwritingForField('${prefixId}', '${defaultFieldId}', ${isMockExam})" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 flex items-center gap-1 transition" title="Draw equation by hand">
            <span>✍️</span> <span>Write by hand</span>
          </button>
        </div>
      `;
    }

    function createFieldMarkup(opts) {
      const { id, ariaLabel, placeholder, initialLatex = '', onChangeAttr = '', onEnterAttr = '' } = opts;
      if (isAvailable()) {
        return `
          <math-field
            id="${id}"
            class="eng-mathfield"
            aria-label="${escapeAttr(ariaLabel || 'Mathematical answer input')}"
            placeholder="${escapeAttr(placeholder || '')}"
            math-virtual-keyboard-policy="manual"
            smart-fence="true"
            smart-superscript="true"
          >${escapeHtmlContent(initialLatex)}</math-field>
        `;
      }

      // Graceful fallback when MathLive CDN failed to load
      return `
        <div class="space-y-1.5 w-full">
          <input
            type="text"
            inputmode="text"
            autocomplete="off"
            id="${id}"
            aria-label="${escapeAttr(ariaLabel || 'Mathematical answer input')}"
            value="${escapeAttr(initialLatex)}"
            placeholder="${escapeAttr(placeholder || '')}"
            oninput="${onChangeAttr}"
            onkeydown="${onEnterAttr}"
            class="w-full bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm sm:text-base font-mono text-white"
          />
          <div id="${id}-fallback-preview" class="text-xs text-amber-200 min-h-[20px] px-1 overflow-x-auto"></div>
        </div>
      `;
    }

    function bindFields(containerEl, prefixId, defaultFieldId, isMockExam) {
      activeFieldByPrefix[prefixId] = defaultFieldId;
      if (!containerEl) return;

      configureGlobal();

      const fields = containerEl.querySelectorAll('math-field.eng-mathfield, input[id^="' + prefixId + '"]');
      fields.forEach((el) => {
        if (el.tagName && el.tagName.toLowerCase() === 'math-field') {
          el.mathVirtualKeyboardPolicy = 'manual';

          el.addEventListener('focus', () => {
            activeFieldByPrefix[prefixId] = el.id;
          });

          el.addEventListener('input', () => {
            activeFieldByPrefix[prefixId] = el.id;
            onOpenInputChanged(prefixId, isMockExam);
          });

          el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (isMockExam) {
                saveExamOpenAnswer();
              } else {
                submitOpenAnswer();
              }
            }
          });
        } else {
          // Fallback text input listeners
          el.addEventListener('focus', () => {
            activeFieldByPrefix[prefixId] = el.id;
          });
          const fbPrev = document.getElementById(`${el.id}-fallback-preview`);
          if (fbPrev) {
            renderLiveFormulaPreview(el.value, fbPrev);
          }
        }
      });
    }

    function getTargetField(prefixId, fallbackFieldId) {
      const candidateId = activeFieldByPrefix[prefixId] || fallbackFieldId;
      return document.getElementById(candidateId) || document.getElementById(fallbackFieldId);
    }

    function getLatex(fieldEl) {
      if (!fieldEl) return '';
      if (fieldEl.tagName && fieldEl.tagName.toLowerCase() === 'math-field' && typeof fieldEl.getValue === 'function') {
        try {
          return String(fieldEl.getValue('latex') || '').trim();
        } catch (_) {
          return String(fieldEl.value || '').trim();
        }
      }
      return String(fieldEl.value || '').trim();
    }

    function getMathJson(fieldEl, latexFallback) {
      if (fieldEl && fieldEl.tagName && fieldEl.tagName.toLowerCase() === 'math-field' && typeof fieldEl.getValue === 'function') {
        try {
          const mj = fieldEl.getValue('math-json');
          if (mj !== undefined && mj !== null) {
            if (typeof mj === 'string') {
              try {
                const parsed = JSON.parse(mj);
                if (!Array.isArray(parsed) || parsed[0] !== 'Error') return parsed;
              } catch (_) {}
            } else if (!Array.isArray(mj) || mj[0] !== 'Error') {
              return mj;
            }
          }
        } catch (_) {}
      }
      return latexToMathJson(latexFallback);
    }

    function setLatex(fieldEl, latexStr) {
      if (!fieldEl) return;
      const cleanVal = String(latexStr || '').trim();
      if (fieldEl.tagName && fieldEl.tagName.toLowerCase() === 'math-field') {
        try {
          if (typeof fieldEl.setValue === 'function') {
            fieldEl.setValue(cleanVal, { silenceNotifications: false });
          } else {
            fieldEl.value = cleanVal;
          }
          if (typeof fieldEl.focus === 'function') fieldEl.focus();
        } catch (_) {
          fieldEl.value = cleanVal;
        }
      } else {
        fieldEl.value = cleanVal;
        const fbPrev = document.getElementById(`${fieldEl.id}-fallback-preview`);
        if (fbPrev) renderLiveFormulaPreview(cleanVal, fbPrev);
      }
    }

    function executeAction(prefixId, fallbackFieldId, action, isMockExam) {
      const field = getTargetField(prefixId, fallbackFieldId);
      if (!field || field.disabled || field.readOnly || field.classList.contains('is-disabled')) return;

      const isMF = field.tagName && field.tagName.toLowerCase() === 'math-field';

      if (action === 'clear') {
        setLatex(field, '');
        onOpenInputChanged(prefixId, isMockExam);
        return;
      }

      if (isMF && typeof field.executeCommand === 'function') {
        try {
          if (typeof field.focus === 'function') field.focus();
          if (action === 'undo') {
            field.executeCommand('undo');
          } else if (action === 'redo') {
            field.executeCommand('redo');
          }
          onOpenInputChanged(prefixId, isMockExam);
        } catch (_) {}
      } else {
        try {
          field.focus();
          document.execCommand(action);
          onOpenInputChanged(prefixId, isMockExam);
        } catch (_) {}
      }
    }

    function toggleKeyboard(prefixId, fallbackFieldId) {
      if (!isAvailable() || !window.mathVirtualKeyboard) return;
      configureGlobal();

      const field = getTargetField(prefixId, fallbackFieldId);
      try {
        if (window.mathVirtualKeyboard.visible) {
          window.mathVirtualKeyboard.hide();
        } else {
          if (field && typeof field.focus === 'function') field.focus();
          window.mathVirtualKeyboard.show();
        }
      } catch (err) {
        console.warn('Virtual keyboard toggle error:', err);
      }
    }

    function hideKeyboardIfOpen() {
      try {
        if (window.mathVirtualKeyboard && window.mathVirtualKeyboard.visible) {
          window.mathVirtualKeyboard.hide();
        }
      } catch (_) {}
    }

    function disableAll(containerEl) {
      if (!containerEl) return;
      containerEl.querySelectorAll('math-field.eng-mathfield').forEach((mf) => {
        mf.readOnly = true;
        mf.classList.add('is-disabled');
      });
      containerEl.querySelectorAll('input, select, button').forEach((el) => {
        el.disabled = true;
      });
      hideKeyboardIfOpen();
    }

    return {
      isAvailable,
      configureGlobal,
      renderControlBarHTML,
      createFieldMarkup,
      bindFields,
      getTargetField,
      getLatex,
      getMathJson,
      setLatex,
      executeAction,
      toggleKeyboard,
      hideKeyboardIfOpen,
      disableAll
    };
  })();

  // Lightweight structured MathJSON serializer for draft persistence
  function latexToMathJson(latex) {
    const clean = String(latex || '').trim();
    if (!clean) return null;
    const num = evaluateNumericExpression(clean);
    if (!isNaN(num) && isFinite(num)) {
      return { num: String(num), latex: clean };
    }
    return ['Latex', clean];
  }

  // Re-upgrade active open-answer container if MathLive custom element finishes defining asynchronously
  if (window.customElements && typeof window.customElements.whenDefined === 'function') {
    window.customElements.whenDefined('math-field').then(() => {
      MathInputComponent.configureGlobal();
      if (examState.active) {
        renderExamQuestion();
      } else if (quizQuestions.length > 0 && !currentQuestionAnswered) {
        const practiceEl = document.getElementById('practice-content');
        if (practiceEl && !practiceEl.classList.contains('hidden')) {
          renderQuizQuestion();
        }
      }
    }).catch(() => {});
  }

  // =========================================================================
  // SAFE RECURSIVE-DESCENT NUMERIC EXPRESSION EVALUATOR (NO eval / NO Function)
  // Supports:
  //  - Fractions: 1/2, 3/4, 7/8, 1.5/2, -3/4, nested \frac{1}{2}, \dfrac, \tfrac
  //  - Powers & sci-notation: 10^3, 2^-3, 10^-6, 1.5×10^6, 1.5x10^-3, 1.5e-3, 1.5E3, 2^3, 5^2
  //  - Percentages: 50% and 50\% evaluate to 0.5 (÷100), matching 1/2, 2/4, and 0.5
  //  - Roots, abs & constants: √2, \sqrt{2}, \sqrt[3]{8}, sqrt(2), \left|-5\right|, π, pi
  // =========================================================================
  function isExpressionIncomplete(rawInput) {
    if (rawInput === null || rawInput === undefined) return true;
    const s = String(rawInput).trim();
    if (!s) return true;
    if (/\\placeholder/.test(s)) return true;
    if (/\\d?t?frac\s*\{\s*\}/.test(s) || /\\d?t?frac\s*\{[^{}]*\}\s*\{\s*\}/.test(s)) return true;
    if (/\\sqrt(?:\s*\[[^\]]*\])?\s*\{\s*\}/.test(s)) return true;
    if (/[\^_]\s*\{\s*\}/.test(s)) return true;
    if (/[+\-*/^=]$/.test(s.replace(/\\\)|\\\]|\$/g, '').trim())) return true;
    return false;
  }

  function evaluateNumericExpression(rawInput, options = {}) {
    if (rawInput === null || rawInput === undefined) return NaN;
    if (isExpressionIncomplete(rawInput)) return NaN;

    let src = String(rawInput).trim();
    if (!src) return NaN;

    // Strip outer math delimiters & sizing commands
    src = src
      .replace(/\\\(|\\\)|\\\[|\\\]|\$\$/g, ' ')
      .replace(/\$/g, ' ')
      .replace(/\\left\s*\|/g, 'abs(')
      .replace(/\\right\s*\|/g, ')')
      .replace(/\\left\s*\(/g, '(')
      .replace(/\\right\s*\)/g, ')')
      .replace(/\\left\s*\[/g, '(')
      .replace(/\\right\s*\]/g, ')')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\d?t?frac/g, '\\frac')
      .trim();

    // Iteratively unwrap nested \frac{num}{den} -> ((num)/(den))
    let prevFrac = '';
    while (prevFrac !== src) {
      prevFrac = src;
      src = src.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))');
    }
    if (/\\frac/.test(src)) return NaN; // Unclosed \frac

    // Iteratively unwrap \sqrt[n]{x} -> nthroot(n, x) and \sqrt{x} -> sqrt(x)
    let prevRoot = '';
    while (prevRoot !== src) {
      prevRoot = src;
      src = src.replace(/\\sqrt\s*\[([^\]]+)\]\s*\{([^{}]+)\}/g, 'nthroot(($1),($2))');
      src = src.replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)');
    }
    if (/\\sqrt/.test(src)) return NaN;

    // Normalize percentage sign: \% -> %
    src = src.replace(/\\%/g, '%');
    if (options.treatPercentAsUnit) {
      src = src.replace(/%\s*$/, '').trim();
    }

    // Normalize operators, constants & braces
    src = src
      .replace(/\\times|\\cdot|×|·/g, '*')
      .replace(/\\div|÷/g, '/')
      .replace(/\\pi/g, 'pi')
      .replace(/π/g, 'pi')
      .replace(/−|–/g, '-')
      .replace(/\[/g, '(')
      .replace(/\]/g, ')')
      .replace(/\{/g, '(')
      .replace(/\}/g, ')')
      .replace(/\|([^|]+)\|/g, 'abs($1)')
      // Treat 'x' or 'X' as multiplication between numbers/10^n
      .replace(/(\d|\))\s*[xX]\s*(?=\d|\(|sqrt|nthroot|abs|√|pi)/g, '$1*')
      .trim();

    // Tokenize
    const tokens = [];
    let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      if (/\d/.test(ch) || (ch === '.' && i + 1 < src.length && /\d/.test(src[i + 1]))) {
        const rest = src.slice(i);
        const numMatch = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
        if (!numMatch) return NaN;
        const val = parseFloat(numMatch[0]);
        if (!isFinite(val)) return NaN;
        tokens.push({ type: 'num', value: val });
        i += numMatch[0].length;
        continue;
      }

      if (ch === '√') {
        tokens.push({ type: 'sqrt' });
        i++;
        continue;
      }

      if (ch === '%') {
        tokens.push({ type: 'percent' });
        i++;
        continue;
      }

      if (ch === ',') {
        tokens.push({ type: 'comma' });
        i++;
        continue;
      }

      if (/[a-zA-Z]/.test(ch)) {
        const idMatch = src.slice(i).match(/^[a-zA-Z]+/);
        const word = idMatch[0].toLowerCase();
        if (word === 'sqrt') {
          tokens.push({ type: 'sqrt' });
        } else if (word === 'nthroot') {
          tokens.push({ type: 'nthroot' });
        } else if (word === 'abs') {
          tokens.push({ type: 'abs' });
        } else if (word === 'pi') {
          tokens.push({ type: 'num', value: Math.PI });
        } else {
          return NaN;
        }
        i += idMatch[0].length;
        continue;
      }

      if ('+-*/^()'.includes(ch)) {
        tokens.push({ type: 'op', value: ch });
        i++;
        continue;
      }

      return NaN;
    }

    if (tokens.length === 0) return NaN;

    // Insert implicit multiplication tokens (e.g. 2 pi -> 2 * pi, 2(3+4) -> 2*(3+4), 50% 2 -> 50% * 2)
    const expanded = [];
    for (let k = 0; k < tokens.length; k++) {
      const cur = tokens[k];
      if (k > 0) {
        const prev = tokens[k - 1];
        const prevEndsValue =
          prev.type === 'num' ||
          prev.type === 'percent' ||
          (prev.type === 'op' && prev.value === ')');
        const curStartsValue =
          cur.type === 'num' ||
          cur.type === 'sqrt' ||
          cur.type === 'nthroot' ||
          cur.type === 'abs' ||
          (cur.type === 'op' && cur.value === '(');
        if (prevEndsValue && curStartsValue) {
          expanded.push({ type: 'op', value: '*' });
        }
      }
      expanded.push(cur);
    }

    let pos = 0;
    const peek = () => expanded[pos] || null;
    const consume = () => expanded[pos++] || null;

    function parseExpr() {
      let left = parseTerm();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parseUnary();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const right = parseUnary();
        if (op === '/') {
          if (Math.abs(right) < 1e-18) return NaN;
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const val = parseUnary();
        return op === '-' ? -val : val;
      }
      return parsePower();
    }

    function parsePower() {
      let base = parsePostfix();
      if (peek() && peek().type === 'op' && peek().value === '^') {
        consume();
        const exp = parseUnary();
        base = Math.pow(base, exp);
      }
      return base;
    }

    function parsePostfix() {
      let val = parsePrimary();
      while (peek() && peek().type === 'percent') {
        consume();
        val = val / 100;
      }
      return val;
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) return NaN;

      if (tok.type === 'num') {
        consume();
        return tok.value;
      }

      if (tok.type === 'sqrt') {
        consume();
        const arg = parseUnary();
        if (arg < 0 || isNaN(arg)) return NaN;
        return Math.sqrt(arg);
      }

      if (tok.type === 'abs') {
        consume();
        const arg = parseUnary();
        return Math.abs(arg);
      }

      if (tok.type === 'nthroot') {
        consume();
        if (!peek() || peek().type !== 'op' || peek().value !== '(') return NaN;
        consume();
        const degree = parseExpr();
        if (!peek() || peek().type !== 'comma') return NaN;
        consume();
        const radicand = parseExpr();
        if (!peek() || peek().type !== 'op' || peek().value !== ')') return NaN;
        consume();
        if (Math.abs(degree) < 1e-12 || isNaN(degree) || isNaN(radicand)) return NaN;
        if (radicand < 0 && Math.abs(degree % 2) !== 1) return NaN;
        return radicand < 0 ? -Math.pow(-radicand, 1 / degree) : Math.pow(radicand, 1 / degree);
      }

      if (tok.type === 'op' && tok.value === '(') {
        consume();
        const inner = parseExpr();
        if (!peek() || peek().type !== 'op' || peek().value !== ')') return NaN;
        consume();
        return inner;
      }

      return NaN;
    }

    const result = parseExpr();
    if (pos !== expanded.length || !isFinite(result)) return NaN;
    return result;
  }

  // =========================================================================
  // TYPED-TO-LATEX CONVERTER (Used by Handwriting Preview & Fallback Inputs)
  // =========================================================================
  function typedToLatex(rawInput) {
    if (rawInput === null || rawInput === undefined) return '';
    let src = String(rawInput).trim();
    if (!src) return '';

    src = src.replace(/^\\\(|\\\)$/g, '').replace(/^\\\[|\\\]$/g, '').trim();

    let norm = src
      .replace(/\\d?t?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))')
      .replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)')
      .replace(/\\left\s*\(/g, '(')
      .replace(/\\right\s*\)/g, ')')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\times|×/g, '*')
      .replace(/\\div|÷/g, '/')
      .replace(/\\cdot|·/g, '·')
      .replace(/−|–/g, '-')
      .replace(/\\pi|π/g, 'pi')
      .replace(/\\theta|θ/g, 'theta')
      .replace(/\\phi|φ/g, 'phi')
      .replace(/\\omega|ω/g, 'omega')
      .replace(/\\Omega|Ω/g, 'Omega')
      .replace(/\\tau|τ/g, 'tau')
      .replace(/\\angle|∠/g, '∠')
      .replace(/°/g, '^\\circ');

    const GREEK_MAP = {
      pi: '\\pi',
      theta: '\\theta',
      phi: '\\phi',
      omega: '\\omega',
      Omega: '\\Omega',
      ohm: '\\Omega',
      ohms: '\\Omega',
      tau: '\\tau',
      Delta: '\\Delta',
      delta: '\\Delta'
    };

    function formatIdentifier(ident) {
      if (Object.prototype.hasOwnProperty.call(GREEK_MAP, ident)) {
        return GREEK_MAP[ident];
      }
      if (ident.includes('_')) {
        const idx = ident.indexOf('_');
        const base = ident.slice(0, idx);
        const sub = ident.slice(idx + 1).replace(/^\{|\}$/g, '');
        const baseTex = Object.prototype.hasOwnProperty.call(GREEK_MAP, base) ? GREEK_MAP[base] : base;
        return `${baseTex}_{${sub}}`;
      }
      const subMatch = ident.match(/^([A-Za-z])(\d+|[LCs]|[a-z]{2,4})$/);
      if (subMatch && !['sin', 'cos', 'tan', 'log', 'ln', 'exp'].includes(ident.toLowerCase())) {
        const base = subMatch[1];
        const sub = subMatch[2];
        const subTex = sub.length >= 2 && /[a-z]/.test(sub) ? `\\text{${sub}}` : sub;
        return `${base}_{${subTex}}`;
      }
      if (['sin', 'cos', 'tan', 'log', 'ln'].includes(ident.toLowerCase())) {
        return `\\${ident.toLowerCase()}`;
      }
      return ident;
    }

    try {
      const tokens = [];
      let i = 0;
      while (i < norm.length) {
        const ch = norm[i];
        if (/\s/.test(ch)) {
          i++;
          continue;
        }
        if (/\d/.test(ch) || (ch === '.' && i + 1 < norm.length && /\d/.test(norm[i + 1]))) {
          const m = norm.slice(i).match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
          tokens.push({ type: 'num', value: m[0] });
          i += m[0].length;
          continue;
        }
        if (ch === '√') {
          tokens.push({ type: 'sqrt' });
          i++;
          continue;
        }
        if (/[a-zA-Z]/.test(ch)) {
          if ((ch === 'x' || ch === 'X') && i > 0 && /\d|\)/.test(norm[i - 1]) && /^10\b/.test(norm.slice(i + 1).trim())) {
            tokens.push({ type: 'op', value: '*' });
            i++;
            continue;
          }
          const m = norm.slice(i).match(/^[a-zA-Z]+(?:_(?:\{[^{}]+\}|[a-zA-Z0-9]+))?/);
          const rawIdent = m[0];
          if (rawIdent.toLowerCase() === 'sqrt') {
            tokens.push({ type: 'sqrt' });
          } else {
            tokens.push({ type: 'id', value: rawIdent });
          }
          i += rawIdent.length;
          continue;
        }
        if (ch === '{') {
          tokens.push({ type: 'op', value: '(' });
          i++;
          continue;
        }
        if (ch === '}') {
          tokens.push({ type: 'op', value: ')' });
          i++;
          continue;
        }
        if ('+-*/^()=·∠'.includes(ch)) {
          tokens.push({ type: 'op', value: ch });
          i++;
          continue;
        }
        throw new Error('Fallback to regex formatter');
      }

      if (tokens.length === 0) return '';

      const stream = [];
      for (let k = 0; k < tokens.length; k++) {
        const cur = tokens[k];
        if (k > 0) {
          const prev = tokens[k - 1];
          const prevIsFunc = prev.type === 'id' && ['sin', 'cos', 'tan', 'log', 'ln'].includes(prev.value.toLowerCase());
          const prevEnds = prev.type === 'num' || prev.type === 'id' || (prev.type === 'op' && prev.value === ')');
          const curStarts = cur.type === 'num' || cur.type === 'id' || cur.type === 'sqrt' || (cur.type === 'op' && cur.value === '(');
          if (prevEnds && curStarts && !prevIsFunc) {
            stream.push({ type: 'implicit_mul' });
          }
        }
        stream.push(cur);
      }

      let pos = 0;
      const peek = () => stream[pos] || null;
      const next = () => stream[pos++] || null;

      function parseEquation() {
        const lhs = parseAddSub();
        if (peek() && peek().type === 'op' && peek().value === '=') {
          next();
          const rhs = parseEquation();
          return { kind: 'eq', lhs, rhs };
        }
        return lhs;
      }

      function parseAddSub() {
        let node = parseMulDiv();
        while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
          const op = next().value;
          const right = parseMulDiv();
          node = { kind: 'bin', op, left: node, right };
        }
        return node;
      }

      function parseMulDiv() {
        let node = parseUnaryNode();
        while (
          peek() &&
          (peek().type === 'implicit_mul' ||
            (peek().type === 'op' && (peek().value === '*' || peek().value === '/' || peek().value === '·' || peek().value === '∠')))
        ) {
          const tok = next();
          const op = tok.type === 'implicit_mul' ? 'implicit' : tok.value;
          const right = parseUnaryNode();
          node = { kind: 'bin', op, left: node, right };
        }
        return node;
      }

      function parseUnaryNode() {
        if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
          const op = next().value;
          return { kind: 'unary', op, expr: parseUnaryNode() };
        }
        return parsePowNode();
      }

      function parsePowNode() {
        const base = parseAtomNode();
        if (peek() && peek().type === 'op' && peek().value === '^') {
          next();
          const exp = parseUnaryNode();
          return { kind: 'pow', base, exp };
        }
        return base;
      }

      function parseAtomNode() {
        const tok = peek();
        if (!tok) throw new Error('Unexpected end');
        if (tok.type === 'num') {
          next();
          return { kind: 'num', value: tok.value };
        }
        if (tok.type === 'id') {
          next();
          const lower = tok.value.toLowerCase();
          if (['sin', 'cos', 'tan', 'log', 'ln'].includes(lower) && peek() && peek().type === 'op' && peek().value === '(') {
            next();
            const arg = parseAddSub();
            if (!peek() || peek().value !== ')') throw new Error('Unclosed func');
            next();
            return { kind: 'func', name: `\\${lower}`, arg };
          }
          return { kind: 'id', value: tok.value };
        }
        if (tok.type === 'sqrt') {
          next();
          const arg = parseAtomNode();
          return { kind: 'sqrt', arg };
        }
        if (tok.type === 'op' && tok.value === '(') {
          next();
          const inner = parseAddSub();
          if (!peek() || peek().type !== 'op' || peek().value !== ')') throw new Error('Unclosed paren');
          next();
          return { kind: 'paren', inner };
        }
        throw new Error('Unexpected token');
      }

      function unwrapParen(node) {
        while (node && node.kind === 'paren') node = node.inner;
        return node;
      }

      function astToTex(node) {
        if (!node) return '';
        switch (node.kind) {
          case 'num': {
            const sci = node.value.match(/^([+-]?(?:\d+\.?\d*|\.\d+))[eE]([+-]?\d+)$/);
            if (sci) {
              return `${sci[1]} \\times 10^{${parseInt(sci[2], 10)}}`;
            }
            return node.value;
          }
          case 'id':
            return formatIdentifier(node.value);
          case 'unary':
            return `${node.op === '-' ? '-' : '+'}${astToTex(node.expr)}`;
          case 'paren':
            return `\\left(${astToTex(node.inner)}\\right)`;
          case 'sqrt': {
            const inner = unwrapParen(node.arg);
            return `\\sqrt{${astToTex(inner)}}`;
          }
          case 'func': {
            const inner = unwrapParen(node.arg);
            return `${node.name}\\left(${astToTex(inner)}\\right)`;
          }
          case 'pow': {
            const expInner = unwrapParen(node.exp);
            return `${astToTex(node.base)}^{${astToTex(expInner)}}`;
          }
          case 'eq':
            return `${astToTex(node.lhs)} = ${astToTex(node.rhs)}`;
          case 'bin': {
            if (node.op === '/') {
              const numTex = astToTex(unwrapParen(node.left));
              const denTex = astToTex(unwrapParen(node.right));
              return `\\frac{${numTex}}{${denTex}}`;
            }
            if (node.op === '*') {
              return `${astToTex(node.left)} \\times ${astToTex(node.right)}`;
            }
            if (node.op === '·') {
              return `${astToTex(node.left)} \\cdot ${astToTex(node.right)}`;
            }
            if (node.op === '∠') {
              return `${astToTex(node.left)} \\angle ${astToTex(node.right)}`;
            }
            if (node.op === 'implicit') {
              const lTex = astToTex(node.left);
              const rTex = astToTex(node.right);
              const needSpace = /\\[a-zA-Z]+$/.test(lTex) && /^[a-zA-Z]/.test(rTex);
              return `${lTex}${needSpace ? ' ' : ''}${rTex}`;
            }
            return `${astToTex(node.left)} ${node.op} ${astToTex(node.right)}`;
          }
          default:
            return '';
        }
      }

      const ast = parseEquation();
      if (pos === stream.length) {
        return astToTex(ast);
      }
    } catch (_) {}

    return norm
      .replace(/sqrt\(([^()]*)\)/g, '\\sqrt{$1}')
      .replace(/√([a-zA-Z0-9_.]+)/g, '\\sqrt{$1}')
      .replace(/\^\{([^}]*)\}/g, '^{$1}')
      .replace(/\^([+-]?[a-zA-Z0-9.]+)/g, '^{$1}')
      .replace(/\*/g, ' \\times ')
      .replace(/\bpi\b/g, '\\pi ')
      .replace(/\btheta\b/g, '\\theta ')
      .replace(/\bphi\b/g, '\\phi ')
      .replace(/\bomega\b/g, '\\omega ')
      .replace(/\bOmega\b/g, '\\Omega ')
      .replace(/\btau\b/g, '\\tau ')
      .replace(/([A-Za-z])_([a-zA-Z0-9]+)/g, '$1_{$2}');
  }

  function renderLiveFormulaPreview(rawText, previewEl) {
    if (!previewEl) return;
    const trimmed = (rawText || '').trim();
    if (!trimmed) {
      previewEl.innerHTML = `<span class="text-xs text-slate-500">Live maths preview appears as you type</span>`;
      return;
    }

    const latex = typedToLatex(trimmed);
    if (window.katex && typeof window.katex.render === 'function') {
      try {
        window.katex.render(latex, previewEl, {
          throwOnError: false,
          displayMode: false
        });
        return;
      } catch (_) {}
    }

    previewEl.textContent = trimmed;
  }

  // =========================================================================
  // GENEROUS FORMULA & TEXT NORMALISATION FOR GRADING
  // =========================================================================
  function canonicalizeFormulaString(raw) {
    if (raw === null || raw === undefined) return '';
    let s = String(raw).trim();

    s = s.replace(/<[^>]*>/g, ' ');
    s = s.replace(/\\\(|\\\)|\\\[|\\\]|\$\$/g, ' ').replace(/\$/g, ' ');

    // Remove trailing unit annotations like \text{ A}, \text{ V}, \text{ W}, \Omega on equations
    s = s.replace(/\\text\{\s*(?:A|V|W|Hz|F|H|s|rad\/s|dB|VA|VAR)\s*\}\s*$/i, '');
    s = s.replace(/\\left|\\right|\\,|\\;|\\:|\\!|\\quad|\\qquad|\\\s+/g, '');
    s = s.replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\mathrm\{([^}]*)\}/g, '$1');
    s = s.replace(/\\d?t?frac/g, '\\frac');

    s = s
      .replace(/\\times|×|·|\\cdot/g, '*')
      .replace(/\\div|÷/g, '/')
      .replace(/−|–/g, '-')
      .replace(/\\pi|π/g, 'pi')
      .replace(/\\theta|θ/g, 'theta')
      .replace(/\\phi|φ/g, 'phi')
      .replace(/\\omega|ω/g, 'omega')
      .replace(/\\Omega|Ω|ohms?|Ohms?/g, 'ohm')
      .replace(/\\tau|τ/g, 'tau')
      .replace(/\\degree|\^\{\\circ\}|\^\\circ|°/g, 'deg')
      .replace(/\\angle|∠/g, '<')
      .replace(/√\s*\(([^)]+)\)/g, 'sqrt($1)')
      .replace(/\\sqrt\s*\{([^}]+)\}/g, 'sqrt($1)')
      .replace(/√([a-zA-Z0-9_.]+)/g, 'sqrt($1)');

    let prev = '';
    while (prev !== s) {
      prev = s;
      s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, num, den) => {
        const nClean = num.trim();
        const dClean = den.trim();
        const nPart = /^[a-zA-Z0-9_.]+$/.test(nClean) ? nClean : `(${nClean})`;
        const dPart = /^[a-zA-Z0-9_.]+$/.test(dClean) ? dClean : `(${dClean})`;
        return `${nPart}/${dPart}`;
      });
    }

    s = s
      .replace(/\^\{([+-]?[a-zA-Z0-9.]+)\}/g, '^$1')
      .replace(/\^\{([^{}]+)\}/g, '^($1)')
      .replace(/_\{([^{}]+)\}/g, '$1')
      .replace(/_([a-zA-Z0-9]+)/g, '$1');

    s = s.replace(/\s+/g, '').toLowerCase();
    s = s.replace(/\*/g, '');

    let pPrev = '';
    while (pPrev !== s) {
      pPrev = s;
      s = s.replace(/\(([a-z0-9.]+)\)/g, '$1');
    }

    if (s.startsWith('(') && s.endsWith(')')) {
      s = s.slice(1, -1);
    }
    const eqIdx = s.indexOf('=');
    if (eqIdx > 0) {
      const lhs = s.slice(0, eqIdx);
      let rhs = s.slice(eqIdx + 1);
      if (rhs.startsWith('(') && rhs.endsWith(')')) {
        rhs = rhs.slice(1, -1);
      }
      s = `${lhs}=${rhs}`;
    }

    return s;
  }

  function compareFormulaOrText(userRaw, expectedRaw) {
    const uNorm = canonicalizeFormulaString(userRaw);
    const eNorm = canonicalizeFormulaString(expectedRaw);
    if (!uNorm || !eNorm) return false;
    if (uNorm === eNorm) return true;

    const eqIdx = eNorm.indexOf('=');
    if (eqIdx > 0 && !uNorm.includes('=')) {
      const rhs = eNorm.slice(eqIdx + 1);
      if (rhs && uNorm === rhs) return true;
    }

    return false;
  }

  // =========================================================================
  // OPEN ANSWER SHAPE CLASSIFIER (Surveys every generated question)
  // =========================================================================
  const BASE_UNIT_SET = new Set([
    '', 'Hz', 'H', 'F', 'A', 'V', 'W', 'Ω', 'Ohm', 'Ohms', 'ohm', 'ohms',
    'VA', 'VAR', 'VAr', 's', 'sec', 'm', 'rad/s', 'rad', 'dB', '%', 'deg',
    'C', 'J', 'N', 'm²', 'm^2', 'A/s', 'V/s', 'Wb', 'T', 'H/m', 'F/m', 'Ω·m', 'Ωm'
  ]);

  const SI_PREFIX_MULTIPLIERS = {
    'p': 1e-12,
    'n': 1e-9,
    'μ': 1e-6,
    'µ': 1e-6,
    'u': 1e-6,
    'm': 1e-3,
    'k': 1e3,
    'K': 1e3,
    'M': 1e6,
    'G': 1e9
  };

  function cleanLatexToPlain(rawText) {
    if (rawText === null || rawText === undefined) return '';
    return String(rawText)
      .replace(/<[^>]*>/g, ' ')
      .replace(/\\\(|\\\)|\\\[|\\\]|\$\$/g, ' ')
      .replace(/\$/g, ' ')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\operatorname\{([^}]*)\}/g, '$1')
      .replace(/\\Omega/g, 'Ω')
      .replace(/\\omega/g, 'ω')
      .replace(/\\mu/g, 'μ')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\tau/g, 'τ')
      .replace(/\\theta/g, 'θ')
      .replace(/\\phi/g, 'φ')
      .replace(/\\pi/g, 'π')
      .replace(/\\angle/g, '∠')
      .replace(/\\degree|\^\{\\circ\}|\^\\circ|°/g, 'deg')
      .replace(/\\,|\\;|\\:|\\!|\\quad|\\qquad/g, ' ')
      .replace(/−|–/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseSingleQuantityToken(segment) {
    let s = cleanLatexToPlain(segment);
    if (!s) return null;

    let label = '';
    const eqMatch = s.match(/^([A-Za-zΔωτθφ][A-Za-z0-9_{}]*)\s*=\s*(.+)$/);
    if (eqMatch) {
      label = eqMatch[1].replace(/[{}]/g, '');
      s = eqMatch[2].trim();
    }

    if (/\b(?:sin|cos|tan|log|ln)\b/i.test(s) || /\\frac/.test(s)) {
      return null;
    }

    let numVal = NaN;
    let unitPart = '';

    const purePowMatch = s.match(/^10\^\{?([+-]?\d+)\}?\s*(.*)$/);
    const sciMatch = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+))\s*(?:\\times|times|×|\*)\s*10\^\{?([+-]?\d+)\}?\s*(.*)$/);
    const numMatch = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/);

    if (sciMatch) {
      const mantissa = parseFloat(sciMatch[1]);
      const exp = parseInt(sciMatch[2], 10);
      if (!isNaN(mantissa) && !isNaN(exp)) {
        numVal = mantissa * Math.pow(10, exp);
        unitPart = sciMatch[3] || '';
      }
    } else if (purePowMatch) {
      const exp = parseInt(purePowMatch[1], 10);
      if (!isNaN(exp)) {
        numVal = Math.pow(10, exp);
        unitPart = purePowMatch[2] || '';
      }
    } else if (numMatch) {
      numVal = parseFloat(numMatch[1]);
      unitPart = numMatch[2] || '';
    }

    if (isNaN(numVal) || !isFinite(numVal)) return null;

    const u = unitPart.replace(/\s+/g, '');

    if (BASE_UNIT_SET.has(u)) {
      return {
        label,
        baseValue: numVal,
        baseUnit: u
      };
    }

    if (u.length >= 2 && Object.prototype.hasOwnProperty.call(SI_PREFIX_MULTIPLIERS, u[0])) {
      const remUnit = u.slice(1);
      if (remUnit && BASE_UNIT_SET.has(remUnit)) {
        return {
          label,
          baseValue: numVal * SI_PREFIX_MULTIPLIERS[u[0]],
          baseUnit: remUnit
        };
      }
    }

    if (u === 'k' || u === 'M') {
      return {
        label,
        baseValue: numVal * SI_PREFIX_MULTIPLIERS[u],
        baseUnit: ''
      };
    }

    return null;
  }

  function classifyQuestionAnswer(questionObj) {
    const correctOpt = questionObj && Array.isArray(questionObj.options)
      ? questionObj.options.find(o => o.isCorrect)
      : null;
    const correctText = correctOpt ? correctOpt.text : (questionObj.correctAnswer || '');
    const plain = cleanLatexToPlain(correctText);

    // 1. Polar / Complex form: e.g. "50.00 ∠ 36.9deg Ω" or "50.00 Ω ∠ 36.9deg"
    if (plain.includes('∠')) {
      const polarParts = plain.split('∠');
      if (polarParts.length === 2) {
        const leftPart = polarParts[0].trim();
        const rightPart = polarParts[1].trim();

        const magParsed = parseSingleQuantityToken(leftPart);
        const angMatch = rightPart.match(/^([+-]?(?:\d+\.?\d*|\.\d+))\s*deg\s*(.*)$/i);
        if (magParsed && angMatch) {
          const angleDeg = parseFloat(angMatch[1]);
          const trailingUnit = (angMatch[2] || '').trim();
          const finalUnit = magParsed.baseUnit || trailingUnit || '';
          if (!isNaN(angleDeg)) {
            return {
              type: 'polar_complex',
              magUnit: finalUnit,
              expectedMagBase: magParsed.baseValue,
              expectedAngleDeg: angleDeg,
              correctDisplay: correctText
            };
          }
        }
      }
    }

    // 2. Multi-Part Numeric answers separated by ',' or ' and '
    const hasMultiSep = plain.includes(',') || /\band\b/i.test(plain);
    if (hasMultiSep) {
      const rawSegments = plain.includes(',')
        ? plain.split(',')
        : plain.split(/\band\b/i);

      if (rawSegments.length >= 2) {
        const parsedParts = rawSegments.map(seg => parseSingleQuantityToken(seg.trim()));
        if (parsedParts.every(p => p !== null)) {
          const labels = parsedParts.map(p => p.label);
          const orderIndependent = !plain.includes(',') && labels[0] !== '' && labels.every(l => l === labels[0]);

          const formattedParts = parsedParts.map((p, idx) => ({
            label: p.label || (p.baseUnit ? `Value (${p.baseUnit})` : `Part ${idx + 1}`),
            baseUnit: p.baseUnit,
            expectedBaseValue: p.baseValue
          }));

          return {
            type: 'multi_numeric',
            parts: formattedParts,
            orderIndependent,
            correctDisplay: correctText
          };
        }
      }
    }

    // 3. Single Numeric Value
    const singleParsed = parseSingleQuantityToken(plain);
    if (singleParsed) {
      return {
        type: 'single_numeric',
        label: singleParsed.label,
        baseUnit: singleParsed.baseUnit,
        expectedBaseValue: singleParsed.baseValue,
        correctDisplay: correctText
      };
    }

    // 4. Word, concept, true/false, or formula / rearranged equation answer
    const isFormula = /[=^/\\]|sin|cos|tan|sqrt|pi|theta|omega|tau/.test(correctText);
    return {
      type: 'formula_text',
      isFormula,
      correctDisplay: correctText
    };
  }

  function isWithinTolerance(actualVal, expectedVal, absFloor = 1e-12) {
    if (!isFinite(actualVal) || isNaN(actualVal)) return false;
    const tol = Math.max(Math.abs(expectedVal) * 0.02, absFloor);
    return Math.abs(actualVal - expectedVal) <= tol;
  }

  // =========================================================================
  // OPEN ANSWER INPUT RENDERER & HANDWRITING LAUNCHER
  // Uses MathInputComponent (MathLive <math-field> + Virtual Keyboard)
  // =========================================================================
  const PREFIX_OPTIONS_HTML = `
    <option value="1e-12">p (pico, ×10⁻¹²)</option>
    <option value="1e-9">n (nano, ×10⁻⁹)</option>
    <option value="1e-6">μ (micro, ×10⁻⁶)</option>
    <option value="1e-3">m (milli, ×10⁻³)</option>
    <option value="1" selected>none (base, ×1)</option>
    <option value="1e3">k (kilo, ×10³)</option>
    <option value="1e6">M (Mega, ×10⁶)</option>
  `;

  function buildPrefixSelectHTML(id, ariaLabel, selectedVal, changeHandler) {
    const cleaned = PREFIX_OPTIONS_HTML
      .replace('value="1" selected', 'value="1"')
      .replace(`value="${selectedVal}"`, `value="${selectedVal}" selected`);
    return `
      <select
        id="${id}"
        aria-label="${escapeAttr(ariaLabel)}"
        onchange="${changeHandler}"
        class="bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-xl px-3 py-2.5 text-xs sm:text-sm font-mono font-bold text-indigo-300 shrink-0"
      >
        ${cleaned}
      </select>
    `;
  }

  function buildOpenInputHTML(spec, prefixId, savedDraft = null, isMockExam = false) {
    const enterHandler = isMockExam
      ? `if (event.key === 'Enter') { event.preventDefault(); App.saveExamOpenAnswer(); }`
      : `if (event.key === 'Enter') { event.preventDefault(); App.submitOpenAnswer(); }`;

    const changeHandler = isMockExam
      ? `App.onOpenInputChanged('${prefixId}', true)`
      : `App.onOpenInputChanged('${prefixId}', false)`;

    const submitActionBtn = isMockExam
      ? `<button type="button" id="${prefixId}-submit" onclick="App.saveExamOpenAnswer()" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow transition shrink-0">Save Answer</button>`
      : `<button type="button" id="${prefixId}-submit" onclick="App.submitOpenAnswer()" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow transition shrink-0">Submit Answer</button>`;

    const formatHint = `<p class="text-[11px] text-slate-400">Type or use the equation pad: fractions <span class="font-mono text-slate-300">1/2</span>, powers <span class="font-mono text-slate-300">10^-3</span>, <span class="font-mono text-slate-300">1.5×10^6</span>, <span class="font-mono text-slate-300">50%</span>, or <span class="font-mono text-slate-300">√2</span>.</p>`;

    if (spec.type === 'single_numeric') {
      const defaultFieldId = `${prefixId}-val`;
      const unitHint = spec.baseUnit
        ? `Expected base unit: ${spec.baseUnit}${spec.label ? ` (${spec.label})` : ''}`
        : `Dimensionless value${spec.label ? ` (${spec.label})` : ''}`;
      const val0 = savedDraft && savedDraft.latex !== undefined
        ? savedDraft.latex
        : (savedDraft && savedDraft.rawText !== undefined ? savedDraft.rawText : '');
      const pref0 = savedDraft && savedDraft.prefixVal ? savedDraft.prefixVal : '1';

      return `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="space-y-0.5">
            <label for="${defaultFieldId}" class="block text-xs font-bold uppercase tracking-wider text-indigo-300">
              Numeric Answer (±2% tolerance)
            </label>
            <span class="block text-[11px] font-mono text-slate-400">${unitHint}</span>
          </div>
          ${MathInputComponent.renderControlBarHTML(prefixId, defaultFieldId, isMockExam)}
        </div>

        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div class="flex-grow min-w-0">
            ${MathInputComponent.createFieldMarkup({
              id: defaultFieldId,
              ariaLabel: 'Numeric answer equation input',
              placeholder: 'e.g. 42.5, 1/2, 1.5\\times 10^{-3}',
              initialLatex: val0,
              onChangeAttr: changeHandler,
              onEnterAttr: enterHandler
            })}
          </div>
          ${buildPrefixSelectHTML(`${prefixId}-prefix`, 'SI Prefix', pref0, changeHandler)}
          ${submitActionBtn}
        </div>

        <div class="pt-0.5">${formatHint}</div>
      `;
    }

    if (spec.type === 'multi_numeric') {
      const defaultFieldId = `${prefixId}-part-0`;
      const partDrafts = (savedDraft && Array.isArray(savedDraft.parts)) ? savedDraft.parts : [];
      return `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="space-y-0.5">
            <span class="block text-xs font-bold uppercase tracking-wider text-indigo-300">
              Multi-Part Numeric Answer (${spec.parts.length} Values • ±2% each)
            </span>
            <span class="block text-[11px] font-mono text-slate-400">Enter each value in its labelled unit</span>
          </div>
          ${MathInputComponent.renderControlBarHTML(prefixId, defaultFieldId, isMockExam)}
        </div>

        <div class="grid gap-3 sm:grid-cols-${Math.min(spec.parts.length, 3)}">
          ${spec.parts.map((part, idx) => {
            const pDraft = partDrafts[idx] || {};
            const vStr = pDraft.latex !== undefined
              ? pDraft.latex
              : (pDraft.rawText !== undefined ? pDraft.rawText : '');
            const pSel = pDraft.prefixVal || '1';
            const partLabelText = part.baseUnit
              ? `${part.label} (${part.baseUnit})`
              : `${part.label}`;
            const partFieldId = `${prefixId}-part-${idx}`;
            return `
              <div class="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2">
                <label for="${partFieldId}" class="block text-xs font-bold text-slate-200">${partLabelText}</label>
                <div class="flex flex-col gap-2">
                  ${MathInputComponent.createFieldMarkup({
                    id: partFieldId,
                    ariaLabel: partLabelText,
                    placeholder: 'Enter value...',
                    initialLatex: vStr,
                    onChangeAttr: changeHandler,
                    onEnterAttr: enterHandler
                  })}
                  ${buildPrefixSelectHTML(`${prefixId}-part-prefix-${idx}`, `SI Prefix for ${partLabelText}`, pSel, changeHandler)}
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          ${formatHint}
          ${submitActionBtn}
        </div>
      `;
    }

    if (spec.type === 'polar_complex') {
      const defaultFieldId = `${prefixId}-mag`;
      const magStr = savedDraft && savedDraft.magLatex !== undefined
        ? savedDraft.magLatex
        : (savedDraft && savedDraft.magText !== undefined ? savedDraft.magText : '');
      const magPref = savedDraft && savedDraft.magPrefix ? savedDraft.magPrefix : '1';
      const angStr = savedDraft && savedDraft.angleLatex !== undefined
        ? savedDraft.angleLatex
        : (savedDraft && savedDraft.angleText !== undefined ? savedDraft.angleText : '');

      return `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="space-y-0.5">
            <span class="block text-xs font-bold uppercase tracking-wider text-indigo-300">
              Polar Vector Answer (Magnitude & Angle • ±2% tolerance)
            </span>
            <span class="block text-[11px] font-mono text-slate-400">${spec.magUnit ? `Magnitude unit: ${spec.magUnit}` : ''}</span>
          </div>
          ${MathInputComponent.renderControlBarHTML(prefixId, defaultFieldId, isMockExam)}
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <!-- Magnitude Field -->
          <div class="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2">
            <label for="${prefixId}-mag" class="block text-xs font-bold text-slate-200">
              Magnitude |Z| ${spec.magUnit ? `(${spec.magUnit})` : ''}
            </label>
            <div class="flex flex-col gap-2">
              ${MathInputComponent.createFieldMarkup({
                id: `${prefixId}-mag`,
                ariaLabel: 'Polar magnitude',
                placeholder: 'e.g. 50 or \\sqrt{2500}',
                initialLatex: magStr,
                onChangeAttr: changeHandler,
                onEnterAttr: enterHandler
              })}
              ${buildPrefixSelectHTML(`${prefixId}-mag-prefix`, 'Magnitude SI Prefix', magPref, changeHandler)}
            </div>
          </div>

          <!-- Angle Field (Degrees) -->
          <div class="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2">
            <label for="${prefixId}-ang" class="block text-xs font-bold text-slate-200">
              Phase Angle θ (degrees °)
            </label>
            ${MathInputComponent.createFieldMarkup({
              id: `${prefixId}-ang`,
              ariaLabel: 'Phase angle in degrees',
              placeholder: 'e.g. 36.87 or -53.1',
              initialLatex: angStr,
              onChangeAttr: changeHandler,
              onEnterAttr: enterHandler
            })}
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          ${formatHint}
          ${submitActionBtn}
        </div>
      `;
    }

    // Default: formula_text (Formula, rearranged equation, word, concept, true/false)
    const defaultFieldId = `${prefixId}-text`;
    const textVal = savedDraft && savedDraft.latex !== undefined
      ? savedDraft.latex
      : (savedDraft && savedDraft.rawText !== undefined ? savedDraft.rawText : '');
    return `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <label for="${defaultFieldId}" class="text-xs font-bold uppercase tracking-wider text-indigo-300">
          ${spec.isFormula ? 'Formula / Algebraic Answer' : 'Concept / Text Answer'}
        </label>
        ${MathInputComponent.renderControlBarHTML(prefixId, defaultFieldId, isMockExam)}
      </div>

      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div class="flex-grow min-w-0">
          ${MathInputComponent.createFieldMarkup({
            id: defaultFieldId,
            ariaLabel: spec.isFormula ? 'Formula answer input' : 'Concept or text answer input',
            placeholder: spec.isFormula ? 'Write formula or rearranged equation...' : 'Type your answer...',
            initialLatex: textVal,
            onChangeAttr: changeHandler,
            onEnterAttr: enterHandler
          })}
        </div>
        ${submitActionBtn}
      </div>

      <p class="text-[11px] text-slate-400">
        ${spec.isFormula
          ? 'Use the visual equation pad or keyboard for stacked fractions, powers, subscripts, roots, and Greek symbols.'
          : 'Case-insensitive and whitespace-insensitive comparison.'}
      </p>
    `;
  }

  function escapeAttr(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function escapeHtmlContent(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function onOpenInputChanged(prefixId, isMockExam) {
    // Update fallback preview if MathLive failed to load
    if (!MathInputComponent.isAvailable()) {
      const container = document.getElementById(isMockExam ? 'exam-open-answer-container' : 'quiz-open-answer-container');
      if (container) {
        container.querySelectorAll('input[id^="' + prefixId + '"]').forEach((inp) => {
          const fbPrev = document.getElementById(`${inp.id}-fallback-preview`);
          if (fbPrev) renderLiveFormulaPreview(inp.value, fbPrev);
        });
      }
    }

    if (isMockExam && examState.active) {
      captureCurrentExamDraft(false);
    }
  }

  function mathFieldAction(prefixId, fallbackFieldId, action, isMockExam) {
    MathInputComponent.executeAction(prefixId, fallbackFieldId, action, isMockExam);
  }

  function toggleMathKeyboard(prefixId, fallbackFieldId) {
    MathInputComponent.toggleKeyboard(prefixId, fallbackFieldId);
  }

  function openHandwritingForField(prefixId, fallbackFieldId, isMockExam) {
    const targetField = MathInputComponent.getTargetField(prefixId, fallbackFieldId);
    if (!targetField || targetField.disabled || targetField.readOnly || targetField.classList.contains('is-disabled')) return;
    if (!window.HandwritingModule || typeof HandwritingModule.open !== 'function') return;

    MathInputComponent.hideKeyboardIfOpen();
    const currentLatex = MathInputComponent.getLatex(targetField);

    HandwritingModule.open(currentLatex, (recognizedText) => {
      MathInputComponent.setLatex(targetField, recognizedText);
      onOpenInputChanged(prefixId, isMockExam);
    });
  }

  function evaluateOpenSubmission(spec, prefixId) {
    const prefixLabelMap = {
      '1e-12': 'p',
      '1e-9': 'n',
      '1e-6': 'μ',
      '1e-3': 'm',
      '1': '',
      '1e3': 'k',
      '1e6': 'M'
    };

    if (spec.type === 'single_numeric') {
      const inp = document.getElementById(`${prefixId}-val`);
      const pref = document.getElementById(`${prefixId}-prefix`);
      if (!inp || !pref) return { valid: false, focusEl: inp };

      const latexStr = MathInputComponent.getLatex(inp);
      const mathJson = MathInputComponent.getMathJson(inp, latexStr);
      const parsedVal = evaluateNumericExpression(latexStr, { treatPercentAsUnit: spec.baseUnit === '%' });
      if (isNaN(parsedVal)) return { valid: false, focusEl: inp };

      const mult = parseFloat(pref.value) || 1;
      const userBase = parsedVal * mult;
      const isCorrect = isWithinTolerance(userBase, spec.expectedBaseValue);
      const sym = prefixLabelMap[pref.value] ?? '';
      const displayStr = `\\(${latexStr}\\) ${sym}${spec.baseUnit}`.trim();

      return {
        valid: true,
        isCorrect,
        userAnswerDisplay: displayStr,
        draft: { latex: latexStr, mathJson, rawText: latexStr, prefixVal: pref.value }
      };
    }

    if (spec.type === 'multi_numeric') {
      const userBaseValues = [];
      const displayParts = [];
      const draftParts = [];

      for (let i = 0; i < spec.parts.length; i++) {
        const part = spec.parts[i];
        const inp = document.getElementById(`${prefixId}-part-${i}`);
        const pref = document.getElementById(`${prefixId}-part-prefix-${i}`);
        if (!inp || !pref) return { valid: false, focusEl: inp };

        const latexStr = MathInputComponent.getLatex(inp);
        const mathJson = MathInputComponent.getMathJson(inp, latexStr);
        const parsedVal = evaluateNumericExpression(latexStr, { treatPercentAsUnit: part.baseUnit === '%' });
        if (isNaN(parsedVal)) return { valid: false, focusEl: inp };

        const mult = parseFloat(pref.value) || 1;
        userBaseValues.push(parsedVal * mult);
        const sym = prefixLabelMap[pref.value] ?? '';
        const lbl = part.label ? `${part.label} = ` : '';
        displayParts.push(`${lbl}\\(${latexStr}\\) ${sym}${part.baseUnit}`.trim());
        draftParts.push({ latex: latexStr, mathJson, rawText: latexStr, prefixVal: pref.value });
      }

      let isCorrect = false;
      if (spec.orderIndependent && spec.parts.length === 2) {
        const directMatch =
          isWithinTolerance(userBaseValues[0], spec.parts[0].expectedBaseValue) &&
          isWithinTolerance(userBaseValues[1], spec.parts[1].expectedBaseValue);
        const swappedMatch =
          isWithinTolerance(userBaseValues[0], spec.parts[1].expectedBaseValue) &&
          isWithinTolerance(userBaseValues[1], spec.parts[0].expectedBaseValue);
        isCorrect = directMatch || swappedMatch;
      } else {
        isCorrect = spec.parts.every((part, idx) =>
          isWithinTolerance(userBaseValues[idx], part.expectedBaseValue)
        );
      }

      return {
        valid: true,
        isCorrect,
        userAnswerDisplay: displayParts.join(', '),
        draft: { parts: draftParts }
      };
    }

    if (spec.type === 'polar_complex') {
      const magInp = document.getElementById(`${prefixId}-mag`);
      const magPref = document.getElementById(`${prefixId}-mag-prefix`);
      const angInp = document.getElementById(`${prefixId}-ang`);
      if (!magInp || !magPref || !angInp) return { valid: false, focusEl: magInp };

      const magLatex = MathInputComponent.getLatex(magInp);
      const magMathJson = MathInputComponent.getMathJson(magInp, magLatex);
      const magVal = evaluateNumericExpression(magLatex);
      if (isNaN(magVal)) return { valid: false, focusEl: magInp };

      const angLatex = MathInputComponent.getLatex(angInp);
      const angMathJson = MathInputComponent.getMathJson(angInp, angLatex);
      const angVal = evaluateNumericExpression(angLatex);
      if (isNaN(angVal)) return { valid: false, focusEl: angInp };

      const mult = parseFloat(magPref.value) || 1;
      const userMagBase = magVal * mult;
      const magOk = isWithinTolerance(userMagBase, spec.expectedMagBase);
      const angOk = isWithinTolerance(angVal, spec.expectedAngleDeg, 0.5);
      const isCorrect = magOk && angOk;

      const sym = prefixLabelMap[magPref.value] ?? '';
      const displayStr = `\\(${magLatex}\\) ${sym}${spec.magUnit} \\(\\angle\\) \\(${angLatex}^\\circ\\)`.replace(/\s+/g, ' ').trim();

      return {
        valid: true,
        isCorrect,
        userAnswerDisplay: displayStr,
        draft: {
          magLatex,
          magMathJson,
          magText: magLatex,
          magPrefix: magPref.value,
          angleLatex: angLatex,
          angleMathJson: angMathJson,
          angleText: angLatex
        }
      };
    }

    // formula_text
    const txtInp = document.getElementById(`${prefixId}-text`);
    if (!txtInp) return { valid: false, focusEl: txtInp };
    const latexStr = MathInputComponent.getLatex(txtInp);
    if (isExpressionIncomplete(latexStr)) return { valid: false, focusEl: txtInp };

    const mathJson = MathInputComponent.getMathJson(txtInp, latexStr);
    const isCorrect = compareFormulaOrText(latexStr, spec.correctDisplay);
    const displayStr = spec.isFormula ? `\\(${latexStr}\\)` : latexStr;

    return {
      valid: true,
      isCorrect,
      userAnswerDisplay: displayStr,
      draft: { latex: latexStr, mathJson, rawText: latexStr }
    };
  }

  function disableOpenInputs(containerId) {
    const container = document.getElementById(containerId);
    MathInputComponent.disableAll(container);
  }

  // =========================================================================
  // SCRATCHPAD SLOT MOUNTING & CURRENT TOPIC LABEL HELPER
  // =========================================================================
  function mountScratchpad(targetSlotId) {
    const box = document.getElementById('scratchpad-box');
    const slot = document.getElementById(targetSlotId);
    if (box && slot && box.parentElement !== slot) {
      slot.appendChild(box);
    }
  }

  function getCurrentTopicLabel() {
    if (examState.active && examState.questions[examState.currentIndex]) {
      const eq = examState.questions[examState.currentIndex];
      return `mock-exam-q${examState.currentIndex + 1}-topic-${eq.topicId}`;
    }
    const q = quizQuestions[currentQuizIndex];
    const activeId = (q && q.topicId) ? q.topicId : state.currentTopicId;
    if (activeId) {
      const t = CurriculumModule.getTopicById(activeId);
      return t ? t.title : `topic-${activeId}`;
    }
    return 'scratchpad';
  }

  // =========================================================================
  // THEME TOGGLE & LIVE VIEW STYLING
  // =========================================================================
  function toggleTheme() {
    state.theme = isModuleTheme() ? 'classic' : 'module';
    StorageModule.saveState(state);
    updateThemeButtonUI();
    refreshCurrentViewTheme();
  }

  function updateThemeButtonUI() {
    const btn = document.getElementById('btn-theme-toggle');
    if (!btn) return;

    if (isModuleTheme()) {
      btn.innerHTML = `<span>🎨</span> <span class="hidden lg:inline">Module Colours</span>`;
      btn.className = "bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 border border-indigo-500/50 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition shadow-sm";
      btn.title = "Active: Module Colour-Coded Theme (Click to switch to Classic Dark)";
    } else {
      btn.innerHTML = `<span>🌑</span> <span class="hidden lg:inline">Classic Dark</span>`;
      btn.className = "bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition";
      btn.title = "Active: Classic Dark Theme (Click to switch to Module Colours)";
    }
  }

  function refreshCurrentViewTheme() {
    const isTopicListVisible = !document.getElementById('view-topic-list')?.classList.contains('hidden');
    const isSpacedVisible = !document.getElementById('view-spaced')?.classList.contains('hidden');
    const isExamVisible = !document.getElementById('view-exam')?.classList.contains('hidden');
    const isLessonViewVisible = !document.getElementById('view-lesson')?.classList.contains('hidden');

    if (isTopicListVisible) {
      filterCurriculum(state.currentFilter);
    } else if (isSpacedVisible) {
      showSpacedLearning();
    } else if (isExamVisible && examState.active) {
      renderExamQuestion();
    } else if (isLessonViewVisible) {
      const currentQ = quizQuestions[currentQuizIndex];
      const activeTopicId = (quizMode === 'spaced' && currentQ && currentQ.topicId)
        ? currentQ.topicId
        : state.currentTopicId;
      const topic = CurriculumModule.getTopicById(activeTopicId);
      applyLessonAndQuizTheme(topic);
    }
  }

  function applyLessonAndQuizTheme(topic) {
    const pal = getModulePalette(topic.moduleId);
    const hiddenSuffix = quizMode === 'spaced' ? ' hidden' : '';

    const topBar = document.getElementById('lesson-top-bar');
    if (topBar) {
      topBar.className = isModuleTheme()
        ? `bg-[#1b2637] p-3 rounded-xl border ${pal.border} ${pal.topStripe} flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 shadow-md transition-colors${hiddenSuffix}`
        : `bg-[#1b2637] p-3 rounded-xl border border-slate-700 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3${hiddenSuffix}`;
    }

    const lessonCard = document.getElementById('lesson-main-card');
    if (lessonCard) {
      lessonCard.className = isModuleTheme()
        ? `bg-[#1b2637] p-5 sm:p-7 rounded-2xl border ${pal.border} ${pal.topStripe} space-y-6 shadow-lg transition-colors`
        : `bg-[#1b2637] p-5 sm:p-7 rounded-2xl border border-slate-700 space-y-6 shadow-lg`;
    }

    const lessonModLabel = document.getElementById('lesson-module-label');
    if (lessonModLabel) {
      lessonModLabel.className = isModuleTheme()
        ? `text-xs font-bold px-2.5 py-0.5 rounded-md ${pal.pill}`
        : `text-xs text-indigo-400 font-semibold`;
    }

    const quizCard = document.getElementById('quiz-card-container');
    if (quizCard) {
      quizCard.className = isModuleTheme()
        ? `bg-[#1b2637] p-4 sm:p-6 rounded-2xl border ${pal.border} ${pal.topStripe} space-y-5 shadow-lg transition-colors`
        : `bg-[#1b2637] p-4 sm:p-6 rounded-2xl border border-slate-700 space-y-5`;
    }

    const quizModPill = document.getElementById('quiz-module-pill');
    if (quizModPill) {
      if (isModuleTheme()) {
        quizModPill.innerText = `${topic.moduleId} • ${topic.moduleTitle.replace(/^Module \d+:\s*/, '')}`;
        quizModPill.className = `text-[10px] px-2.5 py-0.5 rounded font-bold ${pal.pill}`;
        quizModPill.classList.remove('hidden');
      } else {
        quizModPill.classList.add('hidden');
      }
    }
  }

  function updateResumeButton() {
    if (!state.currentTopicId) return;
    const resumeBtn = document.getElementById('resume-btn');
    if (resumeBtn) {
      const lastT = CurriculumModule.getTopicById(state.currentTopicId);
      resumeBtn.innerText = `▶ Resume ${lastT.id}: ${lastT.title.replace(/^[0-9.]+\s*/, '')}`;
      resumeBtn.classList.remove('hidden');
    }
  }

  function updateScoreDisplay() {
    const el = document.getElementById('score-display');
    if (el) el.innerText = `${state.totalCorrect}/${state.totalAttempted}`;
  }

  // =========================================================================
  // DYNAMIC MASTERY & SPACED REPETITION ENGINE
  // =========================================================================
  function getTopicStats(topicId) {
    if (!state.topicStats) state.topicStats = {};
    return state.topicStats[topicId] || {
      mastery: 0,
      streak: 0,
      intervalDays: 0,
      nextReview: 0,
      lastReviewed: 0,
      attempts: 0,
      correct: 0
    };
  }

  function recordTopicAttempt(topicId, isCorrect) {
    const prev = getTopicStats(topicId);
    const now = Date.now();
    let { mastery, streak, intervalDays, attempts, correct } = prev;

    attempts += 1;

    if (isCorrect) {
      correct += 1;
      streak += 1;
      mastery = mastery === 0 ? 22 : Math.min(100, mastery + 15);

      if (streak === 1) {
        intervalDays = 1;
      } else if (streak === 2) {
        intervalDays = 3;
      } else {
        intervalDays = Math.min(60, Math.round(intervalDays * 2.1));
      }
    } else {
      streak = 0;
      mastery = Math.max(5, Math.round(mastery * 0.72) - 8);
      intervalDays = 0;
    }

    const nextReview = isCorrect ? now + intervalDays * DAY_MS : now;

    state.topicStats[topicId] = {
      mastery,
      streak,
      intervalDays,
      nextReview,
      lastReviewed: now,
      attempts,
      correct
    };

    state.completedTopics[topicId] = Math.round(mastery / 10);

    StorageModule.saveState(state);
    updateSpacedBadge();
  }

  function getMasteryMeta(stats) {
    const m = stats.mastery || 0;
    const isLearned = stats.attempts > 0 || m > 0;
    const isDue = isLearned && Date.now() >= (stats.nextReview || 0);

    if (!isLearned) {
      return {
        pct: 0,
        label: 'Not Started',
        textClass: 'text-slate-400',
        barClass: 'bg-slate-700',
        isDue: false
      };
    }
    if (m < 50) {
      return {
        pct: m,
        label: 'Needs Practice',
        textClass: 'text-rose-400',
        barClass: 'bg-rose-500',
        isDue
      };
    }
    if (m < 80) {
      return {
        pct: m,
        label: 'Developing',
        textClass: 'text-amber-300',
        barClass: 'bg-amber-400',
        isDue
      };
    }
    return {
      pct: m,
      label: 'Mastered',
      textClass: 'text-emerald-400',
      barClass: 'bg-emerald-400',
      isDue
    };
  }

  function renderMasteryBar(topicId, showDueTag = true) {
    const stats = getTopicStats(topicId);
    const meta = getMasteryMeta(stats);
    const dueBadge = (showDueTag && meta.isDue)
      ? `<span class="ml-1.5 text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.2 rounded font-bold uppercase">Due</span>`
      : '';

    return `
      <div class="w-full space-y-1">
        <div class="flex justify-between items-center text-[10px] font-bold">
          <span class="${meta.textClass} flex items-center">${meta.label}${dueBadge}</span>
          <span class="font-mono text-slate-300">${meta.pct}%</span>
        </div>
        <div class="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
          <div class="h-full ${meta.barClass} transition-all duration-500 rounded-full" style="width: ${meta.pct}%"></div>
        </div>
      </div>
    `;
  }

  function getLearnedTopicsWithPriority() {
    const all = CurriculumModule.getAllTopics();
    const now = Date.now();

    return all
      .map(topic => {
        const stats = getTopicStats(topic.id);
        const isLearned = stats.attempts > 0 || stats.mastery > 0;
        if (!isLearned) return null;

        const overdueDays = Math.max(0, (now - (stats.nextReview || 0)) / DAY_MS);
        const isDue = now >= (stats.nextReview || 0);
        const weakness = 100 - (stats.mastery || 0);
        const brokenStreakBonus = stats.streak === 0 ? 25 : 0;

        const priority = (isDue ? 50 : 0) + (overdueDays * 15) + (weakness * 1.2) + brokenStreakBonus;

        return {
          topic,
          stats,
          meta: getMasteryMeta(stats),
          isDue,
          priority
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.priority - a.priority);
  }

  function updateSpacedBadge() {
    const badge = document.getElementById('spaced-due-badge');
    if (!badge) return;
    const learned = getLearnedTopicsWithPriority();
    const dueCount = learned.filter(item => item.isDue).length;

    if (dueCount > 0) {
      badge.innerText = dueCount;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  // =========================================================================
  // NAVIGATION VIEWS & EXAM LOCK GUARD
  // =========================================================================
  function hideAllViews() {
    MathInputComponent.hideKeyboardIfOpen();
    document.getElementById('view-topic-list')?.classList.add('hidden');
    document.getElementById('view-lesson')?.classList.add('hidden');
    document.getElementById('view-spaced')?.classList.add('hidden');
    document.getElementById('view-exam')?.classList.add('hidden');
  }

  function setExamHeaderLockUI(locked) {
    const examBtn = document.getElementById('btn-mock-exam');
    const spacedBtn = document.getElementById('btn-spaced-nav');

    if (examBtn) {
      if (locked) {
        examBtn.innerHTML = `<span>⏱️</span> <span class="hidden sm:inline">Exam Active</span>`;
        examBtn.className = "bg-rose-600 text-white border border-rose-400 text-xs px-2.5 py-2 rounded-lg font-bold flex items-center gap-1.5 shadow animate-pulse";
      } else {
        examBtn.innerHTML = `<span>📝</span> <span class="hidden sm:inline">Mock Exam</span>`;
        examBtn.className = "bg-slate-800 hover:bg-slate-700 text-rose-300 border border-rose-500/30 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition";
      }
    }

    if (spacedBtn) {
      if (locked) {
        spacedBtn.classList.add('opacity-50');
        spacedBtn.title = "Locked during active Mock Exam";
      } else {
        spacedBtn.classList.remove('opacity-50');
        spacedBtn.title = "";
      }
    }
  }

  function confirmAbandonExam() {
    if (!examState.active) return true;
    const ok = window.confirm(
      "A Mock Exam is currently in progress. Leaving now will abandon your attempt and discard all unsubmitted answers.\n\nAre you sure you want to abandon the exam?"
    );
    if (ok) {
      stopExamTimer();
      examState.active = false;
      setExamHeaderLockUI(false);
      if (window.Scratchpad && typeof Scratchpad.exitFullScreenIfActive === 'function') {
        Scratchpad.exitFullScreenIfActive();
      }
      mountScratchpad('practice-scratchpad-slot');
    }
    return ok;
  }

  function showTopicList() {
    if (!confirmAbandonExam()) return;
    quizMode = 'topic';
    localStorage.setItem('eng_math_v4_view', 'list');
    hideAllViews();
    document.getElementById('view-topic-list')?.classList.remove('hidden');
    filterCurriculum(state.currentFilter);
  }

  function filterCurriculum(level) {
    state.currentFilter = level;
    StorageModule.saveState(state);

    ['all', 'L3', 'L4'].forEach(code => {
      const btn = document.getElementById(`filter-${code}`);
      if (!btn) return;
      if (code === level) {
        btn.className = "px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 text-white shadow";
      } else {
        btn.className = "px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-700";
      }
    });

    const container = document.getElementById('modules-container');
    if (!container) return;

    const lastTopic = state.currentTopicId ? CurriculumModule.getTopicById(state.currentTopicId) : null;
    const lastModuleId = lastTopic ? lastTopic.moduleId : null;

    const filteredMods = CurriculumModule.modules.filter(m => level === 'all' || m.levelCode === level);

    container.innerHTML = filteredMods.map(mod => {
      const pal = getModulePalette(mod.moduleId);
      const isLastModule = (mod.moduleId === lastModuleId);

      // Standard module background: #1b2637 | Last worked-on module background: lighter #283852
      const boxBg = isLastModule ? 'bg-[#283852]' : 'bg-[#1b2637]';
      const boxBorder = isLastModule
        ? `border-2 ${pal.activeBorder} shadow-xl`
        : `border ${pal.border} shadow-md`;

      const modContainerClass = isModuleTheme()
        ? `${boxBg} ${boxBorder} ${pal.topStripe} rounded-2xl p-5 space-y-4 transition-colors`
        : `${boxBg} ${boxBorder} rounded-2xl p-5 space-y-4 transition-colors`;

      const topicCardClass = isModuleTheme()
        ? `bg-slate-900/95 hover:bg-slate-900 border border-slate-700/90 ${pal.topicHover} p-4 rounded-xl cursor-pointer transition flex flex-col justify-between group space-y-3`
        : `bg-slate-900/90 hover:bg-slate-900 border border-slate-700/80 hover:border-indigo-500 p-4 rounded-xl cursor-pointer transition flex flex-col justify-between group space-y-3`;

      const modPillHtml = isModuleTheme()
        ? `<span class="text-[10px] px-2 py-0.5 rounded font-mono font-bold ${pal.pill}">${mod.moduleId}</span>`
        : '';

      const lastWorkedBadge = isLastModule
        ? `<span class="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-white/15 text-white border border-white/25 inline-flex items-center gap-1 shadow-sm">📍 Last Worked On</span>`
        : '';

      return `
        <div class="${modContainerClass}">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-700/80 pb-3">
            <div>
              <div class="flex flex-wrap items-center gap-2 mb-1">
                ${modPillHtml}
                <span class="text-[10px] px-2.5 py-0.5 rounded font-bold uppercase tracking-wider ${mod.badgeClass}">${mod.levelLabel}</span>
                ${lastWorkedBadge}
                <span class="text-xs text-slate-400 font-mono">${mod.topics.length} Individual Lessons</span>
              </div>
              <h3 class="text-lg font-extrabold text-white">${mod.moduleTitle}</h3>
              <p class="text-xs text-slate-300/90 mt-0.5">${mod.moduleDesc}</p>
            </div>
          </div>

          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            ${mod.topics.map(t => {
              const isLastTopic = (t.id === state.currentTopicId);
              return `
                <div onclick="App.selectTopicById('${t.id}', true)" class="${topicCardClass} ${isLastTopic ? 'ring-1 ring-white/30' : ''}">
                  <div>
                    <div class="flex justify-between items-center gap-1 mb-1.5">
                      <span class="text-xs font-mono font-bold ${pal.accentText}">Topic ${t.id}</span>
                      <span class="text-[10px] text-slate-400 font-mono">${isLastTopic ? '◀ Active' : `${getTopicStats(t.id).attempts} Qs`}</span>
                    </div>
                    <h4 class="font-bold text-sm text-slate-100 group-hover:text-white leading-snug">${t.title.replace(/^[0-9.]+\s*/, '')}</h4>
                  </div>

                  <div class="space-y-2.5 pt-2 border-t border-slate-800/80">
                    ${renderMasteryBar(t.id, true)}
                    <div class="flex justify-between items-center text-[11px] font-semibold ${pal.accentText} pt-0.5">
                      <span>Open Lesson & Practice</span>
                      <span class="group-hover:translate-x-1 transition-transform">→</span>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');

    renderMath(container);
  }

  function populateQuickTopicDropdown() {
    const select = document.getElementById('quick-topic-select');
    if (!select) return;
    select.innerHTML = CurriculumModule.modules.map(mod => `
      <optgroup label="[${mod.levelCode}] ${mod.moduleTitle}">
        ${mod.topics.map(t => `<option value="${t.id}">${t.title}</option>`).join('')}
      </optgroup>
    `).join('');
  }

  function resumeSavedTopic() {
    if (!confirmAbandonExam()) return;
    selectTopicById(state.currentTopicId, true);
  }

  function selectTopicById(topicId, resetQuiz = true) {
    if (!confirmAbandonExam()) return;
    quizMode = 'topic';
    const topic = CurriculumModule.getTopicById(topicId);

    state.currentTopicId = topic.id;
    localStorage.setItem('eng_math_v4_view', 'lesson');
    StorageModule.saveState(state);
    updateResumeButton();

    hideAllViews();
    document.getElementById('view-lesson')?.classList.remove('hidden');

    const topBar = document.getElementById('lesson-top-bar');
    if (topBar) topBar.classList.remove('hidden');

    const select = document.getElementById('quick-topic-select');
    if (select) select.value = topic.id;

    const allTopics = CurriculumModule.getAllTopics();
    const currentIdx = allTopics.findIndex(t => t.id === topic.id);
    const prevTopic = currentIdx > 0 ? allTopics[currentIdx - 1] : null;
    const nextTopic = currentIdx < allTopics.length - 1 ? allTopics[currentIdx + 1] : null;

    const lessonContainer = document.getElementById('lesson-content');
    if (lessonContainer) {
      lessonContainer.innerHTML = `
        <div id="lesson-main-card" class="bg-[#1b2637] p-5 sm:p-7 rounded-2xl border border-slate-700 space-y-6 shadow-lg">
          <div class="border-b border-slate-700 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[10px] px-2.5 py-0.5 rounded font-bold uppercase tracking-wider ${topic.badgeClass}">${topic.levelLabel}</span>
                <span id="lesson-module-label" class="text-xs text-indigo-400 font-semibold">${topic.moduleTitle}</span>
              </div>
              <h2 class="text-xl sm:text-2xl font-black text-white">${topic.title}</h2>
            </div>
            <div class="w-full md:w-56 bg-slate-900/90 p-3 rounded-xl border border-slate-700/80 shrink-0">
              ${renderMasteryBar(topic.id, true)}
            </div>
          </div>

          <!-- STEP 1 -->
          <div class="bg-slate-900/90 p-5 rounded-xl border-l-4 border-indigo-500 border border-slate-700/80 space-y-2">
            <div class="flex items-center gap-2 text-indigo-400 font-extrabold text-sm uppercase tracking-wider">
              <span class="bg-indigo-600 text-white w-6 h-6 rounded-full inline-flex items-center justify-center text-xs">1</span>
              <span>Step 1: The Basic Idea (Layman's Terms & Physical Analogy)</span>
            </div>
            <div class="text-sm text-slate-200 leading-relaxed pt-1">${topic.step1}</div>
          </div>

          <!-- STEP 2 -->
          <div class="bg-slate-900/90 p-5 rounded-xl border-l-4 border-sky-500 border border-slate-700/80 space-y-2">
            <div class="flex items-center gap-2 text-sky-400 font-extrabold text-sm uppercase tracking-wider">
              <span class="bg-sky-600 text-white w-6 h-6 rounded-full inline-flex items-center justify-center text-xs">2</span>
              <span>Step 2: How Engineers Use It in Real Circuits</span>
            </div>
            <div class="text-sm text-slate-200 leading-relaxed pt-1">${topic.step2}</div>
          </div>

          <!-- STEP 3 -->
          <div class="chalkboard p-5 rounded-xl border-l-4 border-amber-400 space-y-3">
            <div class="flex items-center gap-2 text-amber-400 font-extrabold text-sm uppercase tracking-wider">
              <span class="bg-amber-500 text-slate-950 w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-black">3</span>
              <span>Step 3: Formula, Variable Units & Transpositions</span>
            </div>
            <div class="text-sm text-slate-100 leading-relaxed pt-1">${topic.step3}</div>
          </div>

          <!-- STEP 4 -->
          <div class="bg-emerald-950/30 p-5 rounded-xl border-l-4 border-emerald-500 border border-emerald-700/40 space-y-2">
            <div class="flex items-center gap-2 text-emerald-400 font-extrabold text-sm uppercase tracking-wider">
              <span class="bg-emerald-600 text-white w-6 h-6 rounded-full inline-flex items-center justify-center text-xs">4</span>
              <span>Step 4: Step-by-Step Worked Example (with Unit Conversions)</span>
            </div>
            <div class="text-sm text-slate-200 leading-relaxed space-y-1.5 pt-1">${topic.step4}</div>
          </div>

          <!-- DYNAMIC CIRCUIT / WAVEFORM DIAGRAM (Auto-hides if non-circuit topic) -->
          <div id="lesson-visualiser-slot" class="hidden"></div>

          <!-- Bottom Action Bar -->
          <div class="pt-4 border-t border-slate-700 flex flex-col sm:flex-row justify-between items-center gap-3">
            <div class="flex gap-2 w-full sm:w-auto">
              ${prevTopic ? `<button onclick="App.selectTopicById('${prevTopic.id}', true)" class="px-3 py-2 bg-slate-900 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg border border-slate-700">◀ Prev: ${prevTopic.id}</button>` : ''}
              ${nextTopic ? `<button onclick="App.selectTopicById('${nextTopic.id}', true)" class="px-3 py-2 bg-slate-900 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg border border-slate-700">Next: ${nextTopic.id} ▶</button>` : ''}
            </div>
            <button onclick="App.switchTab('practice')" class="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition">
              ✏️ Start 10-Question Practice for Topic ${topic.id} →
            </button>
          </div>
        </div>
      `;

      const lessonVisSlot = document.getElementById('lesson-visualiser-slot');
      if (lessonVisSlot && window.VisualsModule && typeof VisualsModule.renderForLesson === 'function') {
        VisualsModule.renderForLesson(topic, lessonVisSlot);
      }

      renderMath(lessonContainer);
    }

    if (resetQuiz || quizQuestions.length === 0) {
      quizQuestions = [];
      for (let i = 0; i < 10; i++) {
        const q = topic.generateQuestion(i);
        q.topicId = topic.id;
        q.answerSpec = classifyQuestionAnswer(q);
        quizQuestions.push(q);
      }
      currentQuizIndex = 0;
      roundScore = 0;
    }

    renderQuizQuestion();
    applyLessonAndQuizTheme(topic);
  }

  function switchTab(tab, persist = true) {
    if (!confirmAbandonExam()) return;
    MathInputComponent.hideKeyboardIfOpen();
    state.currentTab = tab;
    if (persist) StorageModule.saveState(state);

    const lessonContent = document.getElementById('lesson-content');
    const practiceContent = document.getElementById('practice-content');
    const btnLesson = document.getElementById('btn-tab-lesson');
    const btnPractice = document.getElementById('btn-tab-practice');

    if (tab === 'lesson') {
      lessonContent?.classList.remove('hidden');
      practiceContent?.classList.add('hidden');
      if (btnLesson) btnLesson.className = "px-3.5 py-2 rounded-lg font-bold bg-indigo-600 text-white text-xs transition";
      if (btnPractice) btnPractice.className = "px-3.5 py-2 rounded-lg font-bold bg-slate-900 text-slate-300 hover:bg-slate-700 border border-slate-700 text-xs transition";
      if (lessonContent) renderMath(lessonContent);
    } else {
      mountScratchpad('practice-scratchpad-slot');
      lessonContent?.classList.add('hidden');
      practiceContent?.classList.remove('hidden');
      if (btnPractice) btnPractice.className = "px-3.5 py-2 rounded-lg font-bold bg-indigo-600 text-white text-xs transition";
      if (btnLesson) btnLesson.className = "px-3.5 py-2 rounded-lg font-bold bg-slate-900 text-slate-300 hover:bg-slate-700 border border-slate-700 text-xs transition";
      setTimeout(() => {
        if (window.Scratchpad) Scratchpad.init(true);
        if (practiceContent) renderMath(practiceContent);
      }, 40);
    }
  }

  // =========================================================================
  // SPACED LEARNING DASHBOARD & ADAPTIVE REVIEW QUEUE
  // =========================================================================
  function showSpacedLearning() {
    if (!confirmAbandonExam()) return;
    localStorage.setItem('eng_math_v4_view', 'spaced');
    hideAllViews();

    const container = document.getElementById('view-spaced');
    if (!container) return;
    container.classList.remove('hidden');

    const learnedList = getLearnedTopicsWithPriority();
    const dueCount = learnedList.filter(i => i.isDue).length;
    const avgMastery = learnedList.length > 0
      ? Math.round(learnedList.reduce((acc, item) => acc + item.stats.mastery, 0) / learnedList.length)
      : 0;

    if (learnedList.length === 0) {
      container.innerHTML = `
        <div class="bg-[#1b2637] border border-slate-700 rounded-2xl p-8 text-center space-y-4 max-w-2xl mx-auto">
          <div class="text-4xl">🧠</div>
          <h2 class="text-xl sm:text-2xl font-extrabold text-white">Spaced Learning Queue is Empty</h2>
          <p class="text-sm text-slate-300 leading-relaxed">
            Spaced Learning builds adaptive review sessions from topics you have already studied—automatically bringing back formulas right before you forget them, and prioritizing any topic where you miss questions.
          </p>
          <div class="pt-2 flex flex-wrap justify-center gap-3">
            <button onclick="App.selectTopicById('0.1', true); App.switchTab('practice');" class="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow transition">
              ▶ Start with Topic 0.1 Practice
            </button>
            <button onclick="App.showTopicList()" class="px-5 py-3 bg-slate-900 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm rounded-xl border border-slate-700 transition">
              📚 Browse Curriculum
            </button>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-[#1b2637] border border-slate-700 rounded-2xl p-5 sm:p-6 space-y-5">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold uppercase tracking-wider text-indigo-400">Adaptive Retention Engine</span>
              </div>
              <h2 class="text-xl sm:text-2xl font-extrabold text-white mt-0.5">🧠 Spaced Learning & Memory Retention</h2>
              <p class="text-xs sm:text-sm text-slate-300 mt-1">
                Prioritizes your weakest and overdue topics first. Failing a question lowers that topic's mastery bar and schedules it for immediate re-testing.
              </p>
            </div>
            <button onclick="App.startSpacedSession()" class="shrink-0 px-6 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition flex items-center justify-center gap-2">
              <span>▶ Start Adaptive Review (10 Qs)</span>
            </button>
          </div>

          <div class="grid grid-cols-3 gap-3 pt-3 border-t border-slate-700/80 text-center">
            <div class="bg-slate-900/90 p-3 rounded-xl border border-slate-800">
              <div class="text-lg sm:text-2xl font-black text-white">${learnedList.length}</div>
              <div class="text-[11px] text-slate-400">Topics Learned</div>
            </div>
            <div class="bg-slate-900/90 p-3 rounded-xl border border-slate-800">
              <div class="text-lg sm:text-2xl font-black ${dueCount > 0 ? 'text-amber-400' : 'text-emerald-400'}">${dueCount}</div>
              <div class="text-[11px] text-slate-400">Due for Review</div>
            </div>
            <div class="bg-slate-900/90 p-3 rounded-xl border border-slate-800">
              <div class="text-lg sm:text-2xl font-black text-indigo-400">${avgMastery}%</div>
              <div class="text-[11px] text-slate-400">Avg. Knowledge</div>
            </div>
          </div>
        </div>

        <div class="bg-[#1b2637] border border-slate-700 rounded-2xl p-5 space-y-4">
          <div class="flex justify-between items-center">
            <h3 class="text-sm font-extrabold uppercase tracking-wider text-slate-300">Spaced Repetition Priority Queue</h3>
            <span class="text-xs text-slate-400">Sorted by urgency & retention decay</span>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            ${learnedList.map((item) => {
              const { topic, stats, isDue } = item;
              const pal = getModulePalette(topic.moduleId);
              const cardBorder = isModuleTheme()
                ? `${pal.border} ${pal.topStripe}`
                : (isDue ? 'border-amber-500/40' : 'border-slate-700/80');

              const nextText = isDue
                ? `<span class="text-amber-300 font-bold">⏰ Due for Review Now</span>`
                : `<span class="text-slate-400">Next review in ${stats.intervalDays}d</span>`;

              return `
                <div class="bg-slate-900/95 border ${cardBorder} rounded-xl p-4 flex flex-col justify-between space-y-3">
                  <div class="space-y-1">
                    <div class="flex justify-between items-center gap-2">
                      <div class="flex items-center gap-1.5">
                        ${isModuleTheme() ? `<span class="text-[10px] px-2 py-0.5 rounded font-mono font-bold ${pal.pill}">${topic.moduleId}</span>` : ''}
                        <span class="text-[10px] px-2 py-0.5 rounded font-bold uppercase ${topic.badgeClass}">${topic.levelCode} • Topic ${topic.id}</span>
                      </div>
                      <span class="text-[11px] font-mono text-slate-400">Streak: ${stats.streak}</span>
                    </div>
                    <h4 class="font-bold text-sm text-slate-100">${topic.title.replace(/^[0-9.]+\s*/, '')}</h4>
                  </div>

                  <div class="space-y-2.5">
                    ${renderMasteryBar(topic.id, true)}
                    <div class="flex justify-between items-center text-[11px] pt-1 border-t border-slate-800">
                      ${nextText}
                      <div class="flex gap-2">
                        <button onclick="App.selectTopicById('${topic.id}', true); App.switchTab('lesson');" class="text-slate-400 hover:text-white font-semibold">Lesson</button>
                        <button onclick="App.selectTopicById('${topic.id}', true); App.switchTab('practice');" class="${pal.accentText} hover:underline font-bold">Drill →</button>
                      </div>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function startSpacedSession() {
    if (!confirmAbandonExam()) return;
    const learnedList = getLearnedTopicsWithPriority();
    if (learnedList.length === 0) {
      showSpacedLearning();
      return;
    }

    quizMode = 'spaced';
    quizQuestions = [];
    currentQuizIndex = 0;
    roundScore = 0;

    const weightedPool = [];
    learnedList.forEach((item, rankIdx) => {
      const weight = Math.max(1, Math.ceil((110 - item.stats.mastery) / 20) + (item.isDue ? 3 : 0) + (rankIdx < 3 ? 2 : 0));
      for (let w = 0; w < weight; w++) {
        weightedPool.push(item);
      }
    });

    for (let i = 0; i < 10; i++) {
      const picked = weightedPool[Math.floor(Math.random() * weightedPool.length)];
      const q = picked.topic.generateQuestion(i + Math.floor(Math.random() * 10));
      q.topicId = picked.topic.id;
      q.answerSpec = classifyQuestionAnswer(q);
      q.spacedReason = picked.stats.mastery < 50
        ? `⚠️ Weak Mastery (${picked.stats.mastery}%) — Priority Review`
        : (picked.isDue ? `⏰ Scheduled Spaced Review` : `🔄 Active Recall Check`);
      quizQuestions.push(q);
    }

    hideAllViews();
    mountScratchpad('practice-scratchpad-slot');
    document.getElementById('view-lesson')?.classList.remove('hidden');

    const topBar = document.getElementById('lesson-top-bar');
    if (topBar) topBar.classList.add('hidden');

    document.getElementById('lesson-content')?.classList.add('hidden');
    const practiceContent = document.getElementById('practice-content');
    practiceContent?.classList.remove('hidden');

    renderQuizQuestion();
    setTimeout(() => {
      if (window.Scratchpad) Scratchpad.init(true);
      if (practiceContent) renderMath(practiceContent);
    }, 40);
  }

  // =========================================================================
  // TIMED HNC MOCK EXAM MODE (20 Qs • 60 Minutes • Open Equation Inputs)
  // =========================================================================
  function showMockExamSetup() {
    if (!confirmAbandonExam()) return;
    hideAllViews();

    const container = document.getElementById('view-exam');
    if (!container) return;
    container.classList.remove('hidden');

    const l3Mods = CurriculumModule.modules.filter(m => m.levelCode === 'L3');
    const l4Mods = CurriculumModule.modules.filter(m => m.levelCode === 'L4');

    container.innerHTML = `
      <div class="max-w-3xl mx-auto space-y-6">
        <div class="bg-[#1b2637] border border-slate-700 rounded-2xl p-5 sm:p-7 space-y-6 shadow-xl">
          <div class="border-b border-slate-700 pb-4 space-y-1.5">
            <div class="flex items-center gap-2">
              <span class="text-[10px] px-2.5 py-0.5 rounded font-bold uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/40">Exam Simulation</span>
              <span class="text-xs text-slate-400 font-mono">20 Open-Answer Questions • 60 Minutes</span>
            </div>
            <h2 class="text-xl sm:text-2xl font-black text-white">📝 Timed Engineering Maths Mock Exam</h2>
            <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Work out every answer and enter it using the structured mathematical equation editor—no multiple-choice hints. Solutions are withheld until final submission, navigation outside the exam is locked, and attempted questions automatically update your Mastery & Spaced Learning profile.
            </p>
          </div>

          <!-- Level Selection -->
          <div class="space-y-3">
            <label class="block text-xs font-extrabold uppercase tracking-wider text-slate-300">1. Choose Exam Paper Level:</label>
            <div class="grid gap-3 sm:grid-cols-3">
              <button type="button" id="exam-opt-L3" onclick="App.selectExamLevel('L3')" class="text-left p-4 rounded-xl border border-slate-700 bg-slate-900/90 hover:border-blue-400 transition space-y-1.5">
                <div class="text-xs font-black text-blue-400 uppercase">🔵 Level 3 Bridging</div>
                <div class="text-sm font-bold text-white">L3E-B1 Paper</div>
                <div class="text-[11px] text-slate-400">${l3Mods.length} Modules • Algebra, Trig, Logs & AC Basics</div>
              </button>

              <button type="button" id="exam-opt-L4" onclick="App.selectExamLevel('L4')" class="text-left p-4 rounded-xl border-2 border-purple-500 bg-purple-950/25 transition space-y-1.5 shadow-md">
                <div class="text-xs font-black text-purple-400 uppercase">🟣 Level 4 HNC</div>
                <div class="text-sm font-bold text-white">HNC Electrical Paper</div>
                <div class="text-[11px] text-slate-400">${l4Mods.length} Modules • Complex AC, Calculus, Laplace & Fourier</div>
              </button>

              <button type="button" id="exam-opt-mixed" onclick="App.selectExamLevel('mixed')" class="text-left p-4 rounded-xl border border-slate-700 bg-slate-900/90 hover:border-amber-400 transition space-y-1.5">
                <div class="text-xs font-black text-amber-400 uppercase">⚡ Mixed Paper</div>
                <div class="text-sm font-bold text-white">Full L3 + L4 Syllabus</div>
                <div class="text-[11px] text-slate-400">All ${CurriculumModule.modules.length} Modules Combined</div>
              </button>
            </div>
          </div>

          <!-- Exam Rules Summary -->
          <div class="bg-slate-900/90 border border-slate-800 rounded-xl p-4 grid gap-2.5 sm:grid-cols-2 text-xs text-slate-300">
            <div class="flex items-start gap-2">
              <span class="text-amber-400 font-bold">⏱️</span>
              <span><strong>60:00 Countdown:</strong> Always visible at the top; auto-submits at 0:00.</span>
            </div>
            <div class="flex items-start gap-2">
              <span class="text-indigo-400 font-bold">✏️</span>
              <span><strong>Visual Equation Editor:</strong> Build stacked fractions, roots, powers, or write by hand.</span>
            </div>
            <div class="flex items-start gap-2">
              <span class="text-rose-400 font-bold">🔒</span>
              <span><strong>App Lock:</strong> Lessons & topic switching are locked until you submit or abandon.</span>
            </div>
            <div class="flex items-start gap-2">
              <span class="text-emerald-400 font-bold">🧠</span>
              <span><strong>Spaced Sync:</strong> Weak topics from your exam feed straight into Spaced Learning.</span>
            </div>
          </div>

          <!-- Start / Cancel Actions -->
          <div class="pt-2 flex flex-col sm:flex-row justify-between items-center gap-3">
            <button type="button" onclick="App.showTopicList()" class="w-full sm:w-auto px-4 py-2.5 bg-slate-900 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 transition">
              ← Back to Curriculum
            </button>
            <button type="button" onclick="App.startMockExam()" class="w-full sm:w-auto px-7 py-3.5 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition">
              ▶ Start 60-Minute Mock Exam (20 Qs) →
            </button>
          </div>
        </div>
      </div>
    `;

    selectExamLevel(examState.level || 'L4');
  }

  function selectExamLevel(level) {
    examState.level = level;
    const styles = {
      L3: 'text-left p-4 rounded-xl border-2 border-blue-500 bg-blue-950/25 transition space-y-1.5 shadow-md',
      L4: 'text-left p-4 rounded-xl border-2 border-purple-500 bg-purple-950/25 transition space-y-1.5 shadow-md',
      mixed: 'text-left p-4 rounded-xl border-2 border-amber-500 bg-amber-950/25 transition space-y-1.5 shadow-md'
    };
    const unselected = 'text-left p-4 rounded-xl border border-slate-700 bg-slate-900/90 hover:border-slate-500 transition space-y-1.5';

    ['L3', 'L4', 'mixed'].forEach(code => {
      const el = document.getElementById(`exam-opt-${code}`);
      if (el) el.className = (code === level) ? styles[code] : unselected;
    });
  }

  function buildExamQuestions(level) {
    // Always sample via CurriculumModule.getAllTopics() (raw m.topics do not have generateQuestion)
    const allEnrichedTopics = CurriculumModule.getAllTopics().filter(
      t => level === 'mixed' || t.levelCode === level
    );

    const byModule = {};
    allEnrichedTopics.forEach(t => {
      if (!byModule[t.moduleId]) byModule[t.moduleId] = [];
      byModule[t.moduleId].push(t);
    });

    const modQueues = shuffleArray(Object.values(byModule)).map(list => shuffleArray(list));
    const pickedTopics = [];
    let modCursor = 0;

    while (pickedTopics.length < EXAM_QUESTION_COUNT && modQueues.length > 0) {
      const queue = modQueues[modCursor % modQueues.length];
      if (queue.length === 0) {
        const sampleModId = pickedTopics[modCursor % pickedTopics.length].moduleId;
        queue.push(...shuffleArray(byModule[sampleModId]));
      }
      pickedTopics.push(queue.pop());
      modCursor += 1;
    }

    const finalTopics = shuffleArray(pickedTopics);
    return finalTopics.map((topic, idx) => {
      const rawQ = topic.generateQuestion(idx + Math.floor(Math.random() * 25));
      const answerSpec = classifyQuestionAnswer(rawQ);
      return {
        index: idx,
        topicId: topic.id,
        topicTitle: topic.title,
        moduleId: topic.moduleId,
        moduleTitle: topic.moduleTitle,
        levelCode: topic.levelCode,
        levelLabel: topic.levelLabel,
        badgeClass: topic.badgeClass,
        question: rawQ.question,
        unitBanner: rawQ.unitBanner,
        explanation: rawQ.explanation,
        answerSpec,
        userDraft: null,
        userAnswerDisplay: null,
        isCorrect: false,
        isAnswered: false
      };
    });
  }

  function startMockExam() {
    stopExamTimer();
    const questions = buildExamQuestions(examState.level);

    examState = {
      active: true,
      level: examState.level,
      questions,
      currentIndex: 0,
      remainingSeconds: EXAM_DURATION_SEC,
      timerId: null,
      scratchpadStrokes: new Array(EXAM_QUESTION_COUNT).fill(null)
    };

    setExamHeaderLockUI(true);
    hideAllViews();

    const container = document.getElementById('view-exam');
    if (!container) return;
    container.classList.remove('hidden');

    const levelBadgeText = examState.level === 'L3'
      ? 'L3 Bridging Mock Exam'
      : (examState.level === 'L4' ? 'L4 HNC Mock Exam' : 'Mixed L3 + L4 Mock Exam');

    container.innerHTML = `
      <div class="space-y-4">
        <!-- ALWAYS-VISIBLE EXAM HUD & TIMER BAR -->
        <div class="bg-[#1b2637] border border-rose-500/40 rounded-2xl p-3.5 sm:p-4 shadow-xl sticky top-[68px] z-30 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-[10px] px-2.5 py-1 rounded font-black uppercase tracking-wider bg-rose-600 text-white">${levelBadgeText}</span>
              <span id="exam-answered-count" class="text-xs font-bold text-slate-300 font-mono">Answered: 0 / ${EXAM_QUESTION_COUNT}</span>
            </div>

            <div class="flex items-center gap-2">
              <div id="exam-timer-box" class="bg-slate-950 border border-slate-700 px-3 py-1.5 rounded-lg font-mono text-sm sm:text-base font-black text-amber-300 flex items-center gap-1.5">
                <span>⏱️</span>
                <span id="exam-timer-display">60:00</span>
              </div>
              <button type="button" onclick="App.confirmSubmitExam()" class="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-3.5 py-2 rounded-lg shadow transition">
                Submit Exam
              </button>
              <button type="button" onclick="App.abandonExamToDirectory()" class="bg-slate-900 hover:bg-red-950 text-slate-400 hover:text-red-300 text-xs font-semibold px-2.5 py-2 rounded-lg border border-slate-700 transition" title="Abandon Exam">
                ✕
              </button>
            </div>
          </div>

          <!-- 20-QUESTION NAVIGATOR STRIP -->
          <div id="exam-nav-grid" class="grid grid-cols-10 sm:grid-cols-20 gap-1 pt-2 border-t border-slate-800"></div>
        </div>

        <!-- ACTIVE EXAM QUESTION CARD -->
        <div id="exam-question-card" class="bg-[#1b2637] p-4 sm:p-6 rounded-2xl border border-slate-700 space-y-5 shadow-lg">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 pb-3">
            <div class="flex flex-wrap items-center gap-2">
              <span id="exam-module-pill" class="hidden"></span>
              <span id="exam-level-badge" class="text-[10px] px-2 py-0.5 rounded font-bold uppercase"></span>
              <span id="exam-step-indicator" class="text-xs font-bold text-indigo-400 uppercase tracking-wider">Question 1 of ${EXAM_QUESTION_COUNT}</span>
            </div>
            <span id="exam-topic-title" class="text-xs text-slate-300 font-medium"></span>
          </div>

          <!-- Question Prompt + Dynamic Visualiser -->
          <div id="exam-prompt-row" class="grid grid-cols-1 gap-4 items-stretch">
            <div id="exam-prompt-box" class="bg-slate-900/60 p-4 rounded-xl border border-slate-700/80 flex items-center">
              <div id="exam-question" class="text-base sm:text-lg font-semibold text-slate-100 leading-relaxed w-full"></div>
            </div>
            <div id="exam-visualiser-slot" class="hidden"></div>
          </div>

          <!-- SCRATCHPAD SLOT (Shared whiteboard with PNG export & fullscreen) -->
          <div id="exam-scratchpad-slot"></div>

          <!-- STRUCTURED MATHLIVE EQUATION EDITOR CONTAINER (No correctness feedback during exam) -->
          <div id="exam-open-answer-container" class="bg-slate-900/95 p-4 sm:p-5 rounded-xl border border-indigo-500/40 space-y-3.5"></div>

          <!-- Previous / Next / Submit Footer -->
          <div class="flex flex-wrap justify-between items-center gap-3 pt-3 border-t border-slate-800">
            <button type="button" id="exam-prev-btn" onclick="App.goToExamQuestion(App.getExamIndex() - 1)" class="px-4 py-2.5 bg-slate-900 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition">
              ← Previous Question
            </button>
            <div class="flex items-center gap-2">
              <button type="button" id="exam-next-btn" onclick="App.goToExamQuestion(App.getExamIndex() + 1)" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow transition">
                Next Question →
              </button>
              <button type="button" id="exam-finish-btn" onclick="App.confirmSubmitExam()" class="hidden px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow transition">
                ✓ Submit Mock Exam
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    mountScratchpad('exam-scratchpad-slot');
    if (window.Scratchpad) {
      Scratchpad.init(true);
      Scratchpad.clear();
    }

    renderExamQuestion();
    startExamTimer();
  }

  function getExamIndex() {
    return examState.currentIndex;
  }

  function formatTimer(totalSec) {
    const mins = Math.floor(Math.max(0, totalSec) / 60);
    const secs = Math.max(0, totalSec) % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function startExamTimer() {
    stopExamTimer();
    updateTimerDisplay();

    examState.timerId = setInterval(() => {
      if (!examState.active) {
        stopExamTimer();
        return;
      }
      examState.remainingSeconds -= 1;
      updateTimerDisplay();

      if (examState.remainingSeconds <= 0) {
        stopExamTimer();
        submitMockExam(true);
      }
    }, 1000);
  }

  function stopExamTimer() {
    if (examState.timerId) {
      clearInterval(examState.timerId);
      examState.timerId = null;
    }
  }

  function updateTimerDisplay() {
    const display = document.getElementById('exam-timer-display');
    const box = document.getElementById('exam-timer-box');
    if (!display) return;

    display.innerText = formatTimer(examState.remainingSeconds);

    if (box) {
      if (examState.remainingSeconds <= 120) {
        box.className = "bg-red-950 border border-red-500 px-3 py-1.5 rounded-lg font-mono text-sm sm:text-base font-black text-red-300 flex items-center gap-1.5 animate-pulse";
      } else if (examState.remainingSeconds <= 600) {
        box.className = "bg-amber-950/80 border border-amber-500/60 px-3 py-1.5 rounded-lg font-mono text-sm sm:text-base font-black text-amber-300 flex items-center gap-1.5";
      } else {
        box.className = "bg-slate-950 border border-slate-700 px-3 py-1.5 rounded-lg font-mono text-sm sm:text-base font-black text-amber-300 flex items-center gap-1.5";
      }
    }
  }

  function renderExamNavGrid() {
    const navGrid = document.getElementById('exam-nav-grid');
    const countEl = document.getElementById('exam-answered-count');
    if (!navGrid) return;

    const answeredCount = examState.questions.filter(q => q.isAnswered).length;
    if (countEl) {
      countEl.innerText = `Answered: ${answeredCount} / ${EXAM_QUESTION_COUNT}`;
    }

    navGrid.innerHTML = examState.questions.map((q, idx) => {
      const isCurrent = idx === examState.currentIndex;
      const isAnswered = q.isAnswered;

      let btnClass = 'h-7 rounded text-[11px] font-mono font-bold transition flex items-center justify-center ';
      if (isCurrent && isAnswered) {
        btnClass += 'bg-indigo-600 text-white ring-2 ring-white shadow';
      } else if (isCurrent) {
        btnClass += 'bg-slate-800 text-white ring-2 ring-indigo-400';
      } else if (isAnswered) {
        btnClass += 'bg-indigo-950/90 text-indigo-200 border border-indigo-500/60 hover:bg-indigo-900';
      } else {
        btnClass += 'bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-600';
      }

      return `<button type="button" onclick="App.goToExamQuestion(${idx})" class="${btnClass}">${idx + 1}</button>`;
    }).join('');
  }

  function captureCurrentExamDraft(showSavedToast = false) {
    if (!examState.active) return;
    const idx = examState.currentIndex;
    const q = examState.questions[idx];
    if (!q || !q.answerSpec) return;

    const spec = q.answerSpec;
    if (spec.type === 'single_numeric') {
      const inp = document.getElementById('exam-ans-val');
      const pref = document.getElementById('exam-ans-prefix');
      if (inp && pref) {
        const latex = MathInputComponent.getLatex(inp);
        const mathJson = MathInputComponent.getMathJson(inp, latex);
        q.userDraft = { latex, mathJson, rawText: latex, prefixVal: pref.value };
      }
    } else if (spec.type === 'multi_numeric') {
      const parts = spec.parts.map((_, pIdx) => {
        const inp = document.getElementById(`exam-ans-part-${pIdx}`);
        const pref = document.getElementById(`exam-ans-part-prefix-${pIdx}`);
        const latex = inp ? MathInputComponent.getLatex(inp) : '';
        const mathJson = inp ? MathInputComponent.getMathJson(inp, latex) : null;
        return { latex, mathJson, rawText: latex, prefixVal: pref ? pref.value : '1' };
      });
      q.userDraft = { parts };
    } else if (spec.type === 'polar_complex') {
      const magInp = document.getElementById('exam-ans-mag');
      const magPref = document.getElementById('exam-ans-mag-prefix');
      const angInp = document.getElementById('exam-ans-ang');
      const magLatex = magInp ? MathInputComponent.getLatex(magInp) : '';
      const magMathJson = magInp ? MathInputComponent.getMathJson(magInp, magLatex) : null;
      const angleLatex = angInp ? MathInputComponent.getLatex(angInp) : '';
      const angleMathJson = angInp ? MathInputComponent.getMathJson(angInp, angleLatex) : null;
      q.userDraft = {
        magLatex,
        magMathJson,
        magText: magLatex,
        magPrefix: magPref ? magPref.value : '1',
        angleLatex,
        angleMathJson,
        angleText: angleLatex
      };
    } else {
      const txtInp = document.getElementById('exam-ans-text');
      if (txtInp) {
        const latex = MathInputComponent.getLatex(txtInp);
        const mathJson = MathInputComponent.getMathJson(txtInp, latex);
        q.userDraft = { latex, mathJson, rawText: latex };
      }
    }

    const evalRes = evaluateOpenSubmission(spec, 'exam-ans');
    if (evalRes.valid) {
      q.isAnswered = true;
      q.isCorrect = evalRes.isCorrect;
      q.userAnswerDisplay = evalRes.userAnswerDisplay;
      if (showSavedToast) {
        const saveBtn = document.getElementById('exam-ans-submit');
        if (saveBtn) {
          const orig = saveBtn.innerText;
          saveBtn.innerText = '✓ Saved';
          setTimeout(() => { saveBtn.innerText = orig; }, 1000);
        }
      }
    } else {
      q.isAnswered = false;
      q.isCorrect = false;
      q.userAnswerDisplay = null;
    }

    renderExamNavGrid();
  }

  function saveExamOpenAnswer() {
    captureCurrentExamDraft(true);
  }

  function goToExamQuestion(targetIdx) {
    if (!examState.active) return;
    if (targetIdx < 0 || targetIdx >= examState.questions.length) return;

    captureCurrentExamDraft(false);
    MathInputComponent.hideKeyboardIfOpen();

    if (window.Scratchpad && typeof Scratchpad.getStrokes === 'function') {
      examState.scratchpadStrokes[examState.currentIndex] = Scratchpad.getStrokes();
    }

    examState.currentIndex = targetIdx;
    renderExamQuestion();
  }

  function renderExamQuestion() {
    const idx = examState.currentIndex;
    const q = examState.questions[idx];
    if (!q) return;

    mountScratchpad('exam-scratchpad-slot');

    const pal = getModulePalette(q.moduleId);
    const card = document.getElementById('exam-question-card');
    if (card) {
      card.className = isModuleTheme()
        ? `bg-[#1b2637] p-4 sm:p-6 rounded-2xl border ${pal.border} ${pal.topStripe} space-y-5 shadow-lg transition-colors`
        : `bg-[#1b2637] p-4 sm:p-6 rounded-2xl border border-slate-700 space-y-5 shadow-lg`;
    }

    const modPill = document.getElementById('exam-module-pill');
    if (modPill) {
      if (isModuleTheme()) {
        modPill.innerText = `${q.moduleId} • ${q.moduleTitle.replace(/^Module \d+:\s*/, '')}`;
        modPill.className = `text-[10px] px-2.5 py-0.5 rounded font-bold ${pal.pill}`;
        modPill.classList.remove('hidden');
      } else {
        modPill.classList.add('hidden');
      }
    }

    const levelBadge = document.getElementById('exam-level-badge');
    if (levelBadge) {
      levelBadge.className = `text-[10px] px-2 py-0.5 rounded font-bold uppercase ${q.badgeClass}`;
      levelBadge.innerText = q.levelLabel;
    }

    const stepEl = document.getElementById('exam-step-indicator');
    if (stepEl) stepEl.innerText = `Question ${idx + 1} of ${EXAM_QUESTION_COUNT}`;

    const topicEl = document.getElementById('exam-topic-title');
    if (topicEl) topicEl.innerText = q.topicTitle;

    const qEl = document.getElementById('exam-question');
    if (qEl) qEl.innerHTML = q.question;

    // Render SVG diagram alongside question if applicable
    const examPromptRow = document.getElementById('exam-prompt-row');
    const examPromptBox = document.getElementById('exam-prompt-box');
    const examVisSlot = document.getElementById('exam-visualiser-slot');
    const topicObj = CurriculumModule.getTopicById(q.topicId);
    const hasExamDiagram = (examVisSlot && window.VisualsModule && typeof VisualsModule.renderForQuestion === 'function')
      ? VisualsModule.renderForQuestion(q, topicObj, examVisSlot)
      : false;

    if (examPromptRow && examPromptBox && examVisSlot) {
      if (hasExamDiagram) {
        examPromptRow.className = 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch';
        examPromptBox.className = 'lg:col-span-7 bg-slate-900/60 p-4 rounded-xl border border-slate-700/80 flex items-center';
        examVisSlot.className = 'lg:col-span-5';
      } else {
        examPromptRow.className = 'grid grid-cols-1 gap-4 items-stretch';
        examPromptBox.className = 'bg-slate-900/60 p-4 rounded-xl border border-slate-700/80 flex items-center';
        examVisSlot.className = 'hidden';
      }
    }

    // Render Open Answer MathLive Input (NO correctness feedback during exam)
    const openAnsBox = document.getElementById('exam-open-answer-container');
    if (openAnsBox) {
      const defaultFieldId = getDefaultFieldIdForSpec('exam-ans', q.answerSpec);
      openAnsBox.innerHTML = buildOpenInputHTML(q.answerSpec, 'exam-ans', q.userDraft, true);
      MathInputComponent.bindFields(openAnsBox, 'exam-ans', defaultFieldId, true);
    }

    if (window.Scratchpad && typeof Scratchpad.setStrokes === 'function') {
      Scratchpad.setStrokes(examState.scratchpadStrokes[idx] || []);
    }

    const prevBtn = document.getElementById('exam-prev-btn');
    const nextBtn = document.getElementById('exam-next-btn');
    const finishBtn = document.getElementById('exam-finish-btn');

    if (prevBtn) prevBtn.disabled = idx === 0;
    if (idx === EXAM_QUESTION_COUNT - 1) {
      nextBtn?.classList.add('hidden');
      finishBtn?.classList.remove('hidden');
    } else {
      nextBtn?.classList.remove('hidden');
      finishBtn?.classList.add('hidden');
    }

    renderExamNavGrid();

    const examContainer = document.getElementById('view-exam');
    if (examContainer) renderMath(examContainer);
  }

  function getDefaultFieldIdForSpec(prefixId, spec) {
    if (!spec) return `${prefixId}-val`;
    if (spec.type === 'single_numeric') return `${prefixId}-val`;
    if (spec.type === 'multi_numeric') return `${prefixId}-part-0`;
    if (spec.type === 'polar_complex') return `${prefixId}-mag`;
    return `${prefixId}-text`;
  }

  function confirmSubmitExam() {
    if (!examState.active) return;
    captureCurrentExamDraft(false);
    const unanswered = examState.questions.filter(q => !q.isAnswered).length;
    const msg = unanswered > 0
      ? `You still have ${unanswered} unanswered question${unanswered === 1 ? '' : 's'}.\n\nSubmit your Mock Exam now for grading?`
      : `All ${EXAM_QUESTION_COUNT} questions answered.\n\nSubmit your Mock Exam now for grading?`;

    if (window.confirm(msg)) {
      submitMockExam(false);
    }
  }

  function abandonExamToDirectory() {
    showTopicList();
  }

  function submitMockExam(isAutoSubmit = false) {
    if (examState.active) {
      captureCurrentExamDraft(false);
    }
    stopExamTimer();
    examState.active = false;
    setExamHeaderLockUI(false);
    MathInputComponent.hideKeyboardIfOpen();

    if (window.Scratchpad && typeof Scratchpad.exitFullScreenIfActive === 'function') {
      Scratchpad.exitFullScreenIfActive();
    }
    mountScratchpad('practice-scratchpad-slot');

    const timeTakenSec = Math.max(1, EXAM_DURATION_SEC - Math.max(0, examState.remainingSeconds));
    const minsTaken = Math.floor(timeTakenSec / 60);
    const secsTaken = timeTakenSec % 60;

    let totalCorrect = 0;
    let totalAttemptedInExam = 0;
    const moduleMap = {};

    examState.questions.forEach((q) => {
      const wasAnswered = Boolean(q.isAnswered);
      const isCorrect = wasAnswered && Boolean(q.isCorrect);

      if (isCorrect) totalCorrect += 1;

      if (!moduleMap[q.moduleId]) {
        moduleMap[q.moduleId] = {
          moduleId: q.moduleId,
          moduleTitle: q.moduleTitle,
          levelCode: q.levelCode,
          badgeClass: q.badgeClass,
          correct: 0,
          total: 0,
          sampleTopicId: q.topicId
        };
      }
      moduleMap[q.moduleId].total += 1;
      if (isCorrect) moduleMap[q.moduleId].correct += 1;

      if (wasAnswered) {
        totalAttemptedInExam += 1;
        state.totalAttempted += 1;
        if (isCorrect) state.totalCorrect += 1;
        recordTopicAttempt(q.topicId, isCorrect);
      }
    });

    updateScoreDisplay();

    const pct = Math.round((totalCorrect / EXAM_QUESTION_COUNT) * 100);
    let gradeLabel = 'Refer (<50%)';
    let gradeColor = 'text-rose-400 border-rose-500/40 bg-rose-950/40';
    if (pct >= 80) {
      gradeLabel = 'Distinction (≥80%)';
      gradeColor = 'text-emerald-400 border-emerald-500/40 bg-emerald-950/40';
    } else if (pct >= 65) {
      gradeLabel = 'Merit (65–79%)';
      gradeColor = 'text-sky-400 border-sky-500/40 bg-sky-950/40';
    } else if (pct >= 50) {
      gradeLabel = 'Pass (50–64%)';
      gradeColor = 'text-amber-300 border-amber-500/40 bg-amber-950/40';
    }

    const moduleBreakdown = Object.values(moduleMap)
      .map(m => ({ ...m, pct: Math.round((m.correct / m.total) * 100) }))
      .sort((a, b) => a.pct - b.pct);

    const weakestModules = moduleBreakdown.filter(m => m.pct < 70);

    const container = document.getElementById('view-exam');
    if (!container) return;
    container.classList.remove('hidden');

    container.innerHTML = `
      <div class="space-y-6">
        <!-- RESULTS SUMMARY HEADER -->
        <div class="bg-[#1b2637] border border-slate-700 rounded-2xl p-5 sm:p-7 space-y-5 shadow-xl">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700 pb-4">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[10px] px-2.5 py-0.5 rounded font-bold uppercase tracking-wider border ${gradeColor}">${gradeLabel}</span>
                ${isAutoSubmit ? `<span class="text-[10px] px-2 py-0.5 rounded font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">⏱️ Auto-Submitted at 00:00</span>` : ''}
              </div>
              <h2 class="text-xl sm:text-2xl font-black text-white">📊 Mock Exam Results & Diagnostic Breakdown</h2>
              <p class="text-xs text-slate-300">
                ${totalAttemptedInExam} attempted question${totalAttemptedInExam === 1 ? '' : 's'} synced to your Mastery & Spaced Learning queue.
              </p>
            </div>

            <div class="flex flex-wrap gap-2 shrink-0">
              <button type="button" onclick="App.showSpacedLearning()" class="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow transition">
                🧠 Review Weak Topics in Spaced Learning
              </button>
              <button type="button" onclick="App.showMockExamSetup()" class="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition">
                🔄 New Mock Exam
              </button>
              <button type="button" onclick="App.showTopicList()" class="px-4 py-2.5 bg-slate-900 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition">
                📚 Curriculum
              </button>
            </div>
          </div>

          <!-- TOP SCORE METRICS -->
          <div class="grid grid-cols-3 gap-3 text-center">
            <div class="bg-slate-900/90 p-3.5 rounded-xl border border-slate-800">
              <div class="text-xl sm:text-3xl font-black text-white">${totalCorrect} / ${EXAM_QUESTION_COUNT}</div>
              <div class="text-[11px] text-slate-400 mt-0.5">Total Score</div>
            </div>
            <div class="bg-slate-900/90 p-3.5 rounded-xl border border-slate-800">
              <div class="text-xl sm:text-3xl font-black ${pct >= 50 ? 'text-emerald-400' : 'text-rose-400'}">${pct}%</div>
              <div class="text-[11px] text-slate-400 mt-0.5">Percentage</div>
            </div>
            <div class="bg-slate-900/90 p-3.5 rounded-xl border border-slate-800">
              <div class="text-xl sm:text-3xl font-black text-indigo-400">${minsTaken}m ${String(secsTaken).padStart(2, '0')}s</div>
              <div class="text-[11px] text-slate-400 mt-0.5">Time Taken</div>
            </div>
          </div>

          <!-- WEAKEST MODULES CALLOUT -->
          ${weakestModules.length > 0 ? `
            <div class="bg-rose-950/30 border border-rose-500/40 rounded-xl p-4 space-y-2.5">
              <div class="text-xs font-extrabold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                <span>⚠️</span>
                <span>Weakest Modules (Priority Revision Areas)</span>
              </div>
              <div class="flex flex-wrap gap-2">
                ${weakestModules.map(wm => `
                  <button type="button" onclick="App.selectTopicById('${wm.sampleTopicId}', true)" class="text-left bg-slate-900/90 hover:bg-slate-800 border border-rose-500/40 rounded-lg px-3 py-2 text-xs transition">
                    <span class="font-bold text-white">${wm.moduleId}: ${wm.moduleTitle.replace(/^Module \d+:\s*/, '')}</span>
                    <span class="ml-1.5 font-mono font-bold text-rose-400">(${wm.correct}/${wm.total} • ${wm.pct}%)</span>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : `
            <div class="bg-emerald-950/30 border border-emerald-500/40 rounded-xl p-3.5 text-xs text-emerald-300 font-semibold">
              🎉 Strong performance across all tested modules (≥70% in every module).
            </div>
          `}

          <!-- PER-MODULE BREAKDOWN -->
          <div class="space-y-2.5">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-300">Per-Module Performance Breakdown</h3>
            <div class="grid gap-2.5 sm:grid-cols-2">
              ${moduleBreakdown.map(m => {
                const pal = getModulePalette(m.moduleId);
                const barColor = m.pct >= 80 ? 'bg-emerald-400' : (m.pct >= 50 ? 'bg-amber-400' : 'bg-rose-500');
                return `
                  <div class="bg-slate-900/90 border ${isModuleTheme() ? pal.border : 'border-slate-800'} rounded-xl p-3 space-y-2">
                    <div class="flex justify-between items-center gap-2 text-xs">
                      <span class="font-bold text-slate-100 truncate">${m.moduleId}: ${m.moduleTitle.replace(/^Module \d+:\s*/, '')}</span>
                      <span class="font-mono font-bold text-slate-300 shrink-0">${m.correct}/${m.total} (${m.pct}%)</span>
                    </div>
                    <div class="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                      <div class="h-full ${barColor} rounded-full" style="width: ${m.pct}%"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- PER-QUESTION FULL REVIEW -->
        <div class="bg-[#1b2637] border border-slate-700 rounded-2xl p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 pb-3">
            <h3 class="text-sm font-extrabold uppercase tracking-wider text-slate-200">Full Per-Question Review & Worked Explanations</h3>
            <div class="flex gap-1.5 text-xs">
              <button type="button" onclick="App.filterExamReview('all')" id="rev-filter-all" class="px-2.5 py-1 rounded-lg font-bold bg-indigo-600 text-white">All (${EXAM_QUESTION_COUNT})</button>
              <button type="button" onclick="App.filterExamReview('wrong')" id="rev-filter-wrong" class="px-2.5 py-1 rounded-lg font-bold bg-slate-900 text-rose-300 border border-slate-700">Missed / Blank (${EXAM_QUESTION_COUNT - totalCorrect})</button>
              <button type="button" onclick="App.filterExamReview('correct')" id="rev-filter-correct" class="px-2.5 py-1 rounded-lg font-bold bg-slate-900 text-emerald-300 border border-slate-700">Correct (${totalCorrect})</button>
            </div>
          </div>

          <div id="exam-review-list" class="space-y-4">
            ${examState.questions.map((q, idx) => {
              const wasAnswered = Boolean(q.isAnswered);
              const isCorrect = wasAnswered && Boolean(q.isCorrect);
              const correctDisplay = q.answerSpec ? q.answerSpec.correctDisplay : '';

              const statusTag = isCorrect
                ? `<span class="text-[10px] px-2.5 py-0.5 rounded font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">✓ Correct</span>`
                : (wasAnswered
                    ? `<span class="text-[10px] px-2.5 py-0.5 rounded font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">✗ Incorrect</span>`
                    : `<span class="text-[10px] px-2.5 py-0.5 rounded font-bold bg-slate-800 text-slate-300 border border-slate-600">— Unanswered</span>`);

              const reviewStatusAttr = isCorrect ? 'correct' : 'wrong';

              return `
                <div data-review-status="${reviewStatusAttr}" class="bg-slate-900/95 border ${isCorrect ? 'border-emerald-500/30' : 'border-rose-500/40'} rounded-xl p-4 sm:p-5 space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-mono text-xs font-black text-indigo-400">Q${idx + 1}</span>
                      <span class="text-[10px] px-2 py-0.5 rounded font-bold uppercase ${q.badgeClass}">${q.moduleId} • Topic ${q.topicId}</span>
                      <span class="text-xs text-slate-400">${q.topicTitle.replace(/^[0-9.]+\s*/, '')}</span>
                    </div>
                    ${statusTag}
                  </div>

                  <div class="text-sm font-semibold text-slate-100 leading-relaxed">${q.question}</div>

                  <div class="grid gap-2 sm:grid-cols-2 text-xs">
                    <div class="p-3 rounded-lg border ${isCorrect ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200' : (wasAnswered ? 'bg-rose-950/40 border-rose-500/40 text-rose-200' : 'bg-slate-950 border-slate-800 text-slate-400')}">
                      <div class="font-bold uppercase text-[10px] opacity-80 mb-1">Your Answer:</div>
                      <div>${wasAnswered ? q.userAnswerDisplay : 'No answer entered'}</div>
                    </div>
                    <div class="p-3 rounded-lg border bg-emerald-950/30 border-emerald-500/40 text-emerald-200">
                      <div class="font-bold uppercase text-[10px] opacity-80 mb-1">Correct Answer:</div>
                      <div>${correctDisplay}</div>
                    </div>
                  </div>

                  <div class="bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 text-xs sm:text-sm text-slate-200 space-y-1.5 leading-relaxed">
                    <div class="text-[10px] font-bold uppercase tracking-wider text-amber-400">Worked Solution:</div>
                    ${q.explanation}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    renderMath(container);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function filterExamReview(filterType) {
    ['all', 'wrong', 'correct'].forEach(code => {
      const btn = document.getElementById(`rev-filter-${code}`);
      if (!btn) return;
      btn.className = (code === filterType)
        ? 'px-2.5 py-1 rounded-lg font-bold bg-indigo-600 text-white'
        : 'px-2.5 py-1 rounded-lg font-bold bg-slate-900 text-slate-300 border border-slate-700';
    });

    const cards = document.querySelectorAll('#exam-review-list [data-review-status]');
    cards.forEach(card => {
      const status = card.getAttribute('data-review-status');
      if (filterType === 'all' || status === filterType) {
        card.classList.remove('hidden');
      } else {
        card.classList.add('hidden');
      }
    });
  }

  // =========================================================================
  // QUIZ RENDERING & OPEN ANSWER SUBMISSION (PRACTICE & SPACED LEARNING)
  // =========================================================================
  function shuffleArray(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function renderQuizQuestion() {
    mountScratchpad('practice-scratchpad-slot');
    currentQuestionAnswered = false;
    MathInputComponent.hideKeyboardIfOpen();

    const q = quizQuestions[currentQuizIndex];
    if (!q.answerSpec) {
      q.answerSpec = classifyQuestionAnswer(q);
    }
    const spec = q.answerSpec;
    const activeTopicId = q.topicId || state.currentTopicId;
    const topic = CurriculumModule.getTopicById(activeTopicId);

    const badge = document.getElementById('quiz-level-badge');
    if (badge) {
      badge.className = `text-[10px] px-2 py-0.5 rounded font-bold uppercase ${topic.badgeClass}`;
      badge.innerText = quizMode === 'spaced' ? `🧠 Spaced Review • ${topic.levelCode}` : topic.levelLabel;
    }

    const stepEl = document.getElementById('quiz-step-indicator');
    if (stepEl) stepEl.innerText = `Question ${currentQuizIndex + 1} of 10`;

    const titleEl = document.getElementById('quiz-topic-title');
    if (titleEl) {
      titleEl.innerHTML = quizMode === 'spaced'
        ? `${topic.title} <button onclick="App.selectTopicById('${topic.id}', true); App.switchTab('lesson');" class="ml-2 text-indigo-400 hover:text-indigo-300 underline font-semibold">(Open Lesson)</button>`
        : topic.title;
    }

    const shapeTag = document.getElementById('quiz-answer-shape-tag');
    if (shapeTag) {
      const shapeLabels = {
        single_numeric: 'Numeric Entry (±2%)',
        multi_numeric: `${spec.parts ? spec.parts.length : 2}-Part Numeric (±2%)`,
        polar_complex: 'Polar Vector (|Z| ∠ θ°)',
        formula_text: spec.isFormula ? 'Formula / Equation' : 'Concept / Text'
      };
      shapeTag.innerText = shapeLabels[spec.type] || 'Open Answer';
    }

    const liveBarEl = document.getElementById('quiz-live-mastery');
    if (liveBarEl) {
      liveBarEl.innerHTML = renderMasteryBar(topic.id, true);
    }

    const bannerEl = document.getElementById('quiz-unit-banner-text');
    if (bannerEl) {
      const reasonTag = (quizMode === 'spaced' && q.spacedReason)
        ? `<div class="text-[11px] font-bold text-indigo-300 mb-1">${q.spacedReason}</div>`
        : '';
      bannerEl.innerHTML = reasonTag + q.unitBanner;
    }

    const qEl = document.getElementById('quiz-question');
    if (qEl) qEl.innerHTML = q.question;

    // Render SVG diagram alongside question if applicable
    const promptRow = document.getElementById('quiz-prompt-row');
    const promptBox = document.getElementById('quiz-prompt-box');
    const visSlot = document.getElementById('quiz-visualiser-slot');
    const hasDiagram = (visSlot && window.VisualsModule && typeof VisualsModule.renderForQuestion === 'function')
      ? VisualsModule.renderForQuestion(q, topic, visSlot)
      : false;

    if (promptRow && promptBox && visSlot) {
      if (hasDiagram) {
        promptRow.className = 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch';
        promptBox.className = 'lg:col-span-7 bg-slate-900/60 p-4 rounded-xl border border-slate-700/80 space-y-3 flex flex-col justify-between';
        visSlot.className = 'lg:col-span-5';
      } else {
        promptRow.className = 'grid grid-cols-1 gap-4 items-stretch';
        promptBox.className = 'bg-slate-900/60 p-4 rounded-xl border border-slate-700/80 space-y-3 flex flex-col justify-between';
        visSlot.className = 'hidden';
      }
    }

    // Render Structured MathLive Equation Editor Input
    const openBox = document.getElementById('quiz-open-answer-container');
    const summaryBox = document.getElementById('quiz-round-summary');
    if (summaryBox) {
      summaryBox.classList.add('hidden');
      summaryBox.innerHTML = '';
    }
    if (openBox) {
      const defaultFieldId = getDefaultFieldIdForSpec('quiz-ans', spec);
      openBox.classList.remove('hidden');
      openBox.innerHTML = buildOpenInputHTML(spec, 'quiz-ans', null, false);
      MathInputComponent.bindFields(openBox, 'quiz-ans', defaultFieldId, false);
    }

    document.getElementById('quiz-explanation')?.classList.add('hidden');
    document.getElementById('quiz-next-btn')?.classList.add('hidden');

    applyLessonAndQuizTheme(topic);

    if (window.Scratchpad) Scratchpad.clear();
    const practiceEl = document.getElementById('practice-content');
    if (practiceEl) renderMath(practiceEl);
  }

  function submitOpenAnswer() {
    if (currentQuestionAnswered) return;

    const q = quizQuestions[currentQuizIndex];
    if (!q) return;
    const spec = q.answerSpec || classifyQuestionAnswer(q);

    const evalRes = evaluateOpenSubmission(spec, 'quiz-ans');
    if (!evalRes.valid) {
      if (evalRes.focusEl && typeof evalRes.focusEl.focus === 'function') {
        evalRes.focusEl.focus();
      }
      return;
    }

    q.userDraft = evalRes.draft;
    currentQuestionAnswered = true;
    disableOpenInputs('quiz-open-answer-container');

    finalizeQuizAnswer(evalRes.isCorrect, {
      userAnswerDisplay: evalRes.userAnswerDisplay,
      correctAnswerDisplay: spec.correctDisplay
    });
  }

  function finalizeQuizAnswer(isCorrect, answerSummary = null) {
    const q = quizQuestions[currentQuizIndex];
    const activeTopicId = q.topicId || state.currentTopicId;
    const prevStats = getTopicStats(activeTopicId);
    const prevMastery = prevStats.mastery;

    state.totalAttempted += 1;
    if (isCorrect) {
      state.totalCorrect += 1;
      roundScore += 1;
    }

    recordTopicAttempt(activeTopicId, isCorrect);
    const newStats = getTopicStats(activeTopicId);
    const delta = newStats.mastery - prevMastery;
    const deltaStr = delta >= 0 ? `+${delta}%` : `${delta}%`;

    const liveBarEl = document.getElementById('quiz-live-mastery');
    if (liveBarEl) {
      liveBarEl.innerHTML = renderMasteryBar(activeTopicId, true);
    }

    updateScoreDisplay();

    const comparisonHtml = answerSummary
      ? `
        <div class="grid gap-2 sm:grid-cols-2 text-xs pt-1">
          <div class="p-2.5 rounded-lg border ${isCorrect ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200' : 'bg-rose-950/40 border-rose-500/40 text-rose-200'}">
            <span class="font-bold uppercase text-[10px] opacity-80 block">Your Entry:</span>
            <span class="font-semibold">${answerSummary.userAnswerDisplay}</span>
          </div>
          <div class="p-2.5 rounded-lg border bg-emerald-950/30 border-emerald-500/40 text-emerald-200">
            <span class="font-bold uppercase text-[10px] opacity-80 block">Correct Answer:</span>
            <span class="font-semibold">${answerSummary.correctAnswerDisplay}</span>
          </div>
        </div>
      `
      : '';

    const expBox = document.getElementById('quiz-explanation');
    if (expBox) {
      expBox.innerHTML = `
        <div class="flex flex-wrap justify-between items-center gap-2">
          <div class="text-xs font-bold uppercase tracking-wider ${isCorrect ? 'text-emerald-400' : 'text-amber-400'}">
            ${isCorrect ? '✓ Correct! Full Worked Derivation:' : '✗ Incorrect — Knowledge Score Adjusted:'}
          </div>
          <span class="text-xs font-mono font-bold px-2 py-0.5 rounded ${isCorrect ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/40' : 'bg-rose-950 text-rose-300 border border-rose-600/40'}">
            Topic ${activeTopicId} Mastery: ${prevMastery}% → ${newStats.mastery}% (${deltaStr})
          </span>
        </div>
        ${comparisonHtml}
        <div class="text-xs sm:text-sm text-slate-200 space-y-2 leading-relaxed pt-1">
          ${q.explanation}
        </div>
      `;
      expBox.classList.remove('hidden');
      renderMath(expBox);
    }

    const nextBtn = document.getElementById('quiz-next-btn');
    if (nextBtn) {
      nextBtn.innerText = currentQuizIndex < 9 ? "Next Question →" : "Complete Round →";
      nextBtn.classList.remove('hidden');
    }
  }

  function nextQuestion() {
    if (currentQuizIndex < 9) {
      currentQuizIndex += 1;
      renderQuizQuestion();
    } else {
      MathInputComponent.hideKeyboardIfOpen();
      const openBox = document.getElementById('quiz-open-answer-container');
      const summaryBox = document.getElementById('quiz-round-summary');
      if (openBox) openBox.classList.add('hidden');

      if (summaryBox) {
        summaryBox.classList.remove('hidden');
        if (quizMode === 'spaced') {
          summaryBox.innerHTML = `
            <div class="bg-slate-900 p-6 rounded-xl border border-emerald-500/50 text-center space-y-4">
              <h3 class="text-xl font-extrabold text-white">🧠 Spaced Learning Session Complete!</h3>
              <p class="text-sm text-slate-300">You scored <strong class="text-emerald-400">${roundScore} / 10</strong>. Your topic mastery bars and review intervals have been updated.</p>
              <div class="flex flex-wrap justify-center gap-3 pt-2">
                <button onclick="App.startSpacedSession()" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl">
                  🔄 Run Another Spaced Session
                </button>
                <button onclick="App.showSpacedLearning()" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl">
                  📊 View Spaced Queue
                </button>
                <button onclick="App.showTopicList()" class="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700">
                  📚 Curriculum Directory
                </button>
              </div>
            </div>
          `;
        } else {
          const allTopics = CurriculumModule.getAllTopics();
          const currentIdx = allTopics.findIndex(t => t.id === state.currentTopicId);
          const nextTopic = currentIdx < allTopics.length - 1 ? allTopics[currentIdx + 1] : null;
          const currentStats = getTopicStats(state.currentTopicId);

          summaryBox.innerHTML = `
            <div class="bg-slate-900 p-6 rounded-xl border border-indigo-500/50 text-center space-y-4">
              <h3 class="text-xl font-extrabold text-white">🎉 Topic ${state.currentTopicId} Round Complete!</h3>
              <p class="text-sm text-slate-300">Round Score: <strong class="text-emerald-400">${roundScore} / 10</strong> • Current Topic Knowledge: <strong class="text-indigo-300">${currentStats.mastery}%</strong></p>
              <div class="flex flex-wrap justify-center gap-3 pt-2">
                <button onclick="App.selectTopicById('${state.currentTopicId}', true); App.switchTab('practice');" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl">
                  🔄 Practice 10 New Questions
                </button>
                <button onclick="App.showSpacedLearning()" class="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl">
                  🧠 Spaced Learning
                </button>
                ${nextTopic ? `
                  <button onclick="App.selectTopicById('${nextTopic.id}', true); App.switchTab('lesson');" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl">
                    ▶ Next Lesson (${nextTopic.id})
                  </button>
                ` : ''}
                <button onclick="App.showTopicList()" class="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700">
                  📚 All Modules
                </button>
              </div>
            </div>
          `;
        }
      }
      document.getElementById('quiz-next-btn')?.classList.add('hidden');
    }
  }

  function renderMath(targetEl = document.body) {
    if (window.renderMathInElement) {
      try {
        renderMathInElement(targetEl, {
          delimiters: [
            { left: '\\[', right: '\\]', display: true },
            { left: '\\(', right: '\\)', display: false }
          ],
          throwOnError: false
        });
      } catch (e) {
        console.error("KaTeX render error:", e);
      }
    }
  }

  // =========================================================================
  // INITIALISATION (Called at the end of the IIFE; always lands on home page)
  // =========================================================================
  function init() {
    MathInputComponent.configureGlobal();
    updateScoreDisplay();
    updateSpacedBadge();
    updateThemeButtonUI();
    populateQuickTopicDropdown();
    filterCurriculum(state.currentFilter);
    updateResumeButton();

    // Always land on the home directory page on load
    showTopicList();

    if (typeof StorageModule.initAuthWatcher === 'function') {
      StorageModule.initAuthWatcher((restoredState) => {
        state = restoredState;
        updateScoreDisplay();
        updateSpacedBadge();
        updateThemeButtonUI();
        updateResumeButton();
        refreshCurrentViewTheme();
      });
    }
  }

  // Initialize at the end of the IIFE once all functions are defined
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    showTopicList,
    filterCurriculum,
    selectTopicById,
    resumeSavedTopic,
    switchTab,
    submitOpenAnswer,
    onOpenInputChanged,
    mathFieldAction,
    toggleMathKeyboard,
    openHandwritingForField,
    renderLiveFormulaPreview,
    typedToLatex,
    evaluateNumericExpression,
    nextQuestion,
    getCurrentAnswerSpec: () => quizQuestions[currentQuizIndex]?.answerSpec || null,
    showSpacedLearning,
    startSpacedSession,
    showMockExamSetup,
    selectExamLevel,
    startMockExam,
    getExamIndex,
    goToExamQuestion,
    saveExamOpenAnswer,
    confirmSubmitExam,
    abandonExamToDirectory,
    filterExamReview,
    getCurrentTopicLabel,
    toggleTheme,
    renderMath
  };
})();

window.App = App;
