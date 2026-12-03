/**
 * math-input.js — MathLive equation editor, virtual keyboard & handwriting hookup.
 * MathInputComponent renders <math-field> inputs (with a plain-text KaTeX
 * fallback) wherever open answers are used.
 * Part of the Engineering Maths Masterclass app. Registers its public
 * functions on window.EngMaths (see core.js). Loaded after core.js,
 * before app.js. Plain <script defer> file — not an ES module.
 */
(function (E) {
  const S = E.shared;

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
      const light = E.isLightTheme();

      const actionBtnClass = light
        ? 'px-2 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition'
        : 'px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition';

      const clearBtnClass = light
        ? 'px-2 py-1 rounded-lg text-[11px] font-semibold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition'
        : 'px-2 py-1 rounded-lg text-[11px] font-semibold bg-red-950/60 hover:bg-red-900/80 text-red-200 border border-red-800/50 transition';

      const kbBtnClass = light
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 flex items-center gap-1 transition'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 border border-indigo-500/40 flex items-center gap-1 transition';

      const hwBtnClass = light
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1 transition'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 flex items-center gap-1 transition';

      const calcBtnClass = light
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 flex items-center gap-1 transition'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-teal-950/80 hover:bg-teal-900 text-teal-200 border border-teal-500/40 flex items-center gap-1 transition';

      const kbButtonHtml = hasML
        ? `<button type="button" id="${prefixId}-kb-btn" onclick="App.toggleMathKeyboard('${prefixId}', '${defaultFieldId}')" class="${kbBtnClass}" title="Show or hide on-screen maths keyboard">
             <span>⌨️</span> <span>Keyboard</span>
           </button>`
        : '';

      return `
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" onclick="App.mathFieldAction('${prefixId}', '${defaultFieldId}', 'undo', ${isMockExam})" class="${actionBtnClass}" title="Undo (Ctrl+Z)">
            ↶ Undo
          </button>
          <button type="button" onclick="App.mathFieldAction('${prefixId}', '${defaultFieldId}', 'redo', ${isMockExam})" class="${actionBtnClass}" title="Redo (Ctrl+Shift+Z)">
            ↷ Redo
          </button>
          <button type="button" onclick="App.mathFieldAction('${prefixId}', '${defaultFieldId}', 'clear', ${isMockExam})" class="${clearBtnClass}" title="Clear answer">
            ✕ Clear
          </button>
          ${kbButtonHtml}
          <button type="button" onclick="App.openHandwritingForField('${prefixId}', '${defaultFieldId}', ${isMockExam})" class="${hwBtnClass}" title="Draw equation by hand">
            <span>✍️</span> <span>Write by hand</span>
          </button>
          <button type="button" id="${prefixId}-calc-btn" onclick="App.openCalculator()" class="${calcBtnClass}" title="Open calculator">
            <span>🧮</span> <span>Calculator</span>
          </button>
        </div>
      `;
    }

    function createFieldMarkup(opts) {
      const { id, ariaLabel, placeholder, initialLatex = '', onChangeAttr = '', onEnterAttr = '' } = opts;
      const t = E.getThemeTokens();
      if (isAvailable()) {
        return `
          <math-field
            id="${id}"
            class="eng-mathfield"
            aria-label="${E.escapeAttr(ariaLabel || 'Mathematical answer input')}"
            placeholder="${E.escapeAttr(placeholder || '')}"
            math-virtual-keyboard-policy="manual"
            smart-fence="true"
            smart-superscript="true"
          >${E.escapeHtmlContent(initialLatex)}</math-field>
        `;
      }

      const prevTextClass = E.isLightTheme() ? 'text-indigo-700' : 'text-amber-200';
      return `
        <div class="space-y-1.5 w-full">
          <input
            type="text"
            inputmode="text"
            autocomplete="off"
            id="${id}"
            aria-label="${E.escapeAttr(ariaLabel || 'Mathematical answer input')}"
            value="${E.escapeAttr(initialLatex)}"
            placeholder="${E.escapeAttr(placeholder || '')}"
            oninput="${onChangeAttr}"
            onkeydown="${onEnterAttr}"
            class="${t.fallbackInputClass}"
          />
          <div id="${id}-fallback-preview" class="text-xs ${prevTextClass} min-h-[20px] px-1 overflow-x-auto"></div>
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
            E.onOpenInputChanged(prefixId, isMockExam);
          });

          el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (isMockExam) {
                E.saveExamOpenAnswer();
              } else {
                E.submitOpenAnswer();
              }
            }
          });
        } else {
          el.addEventListener('focus', () => {
            activeFieldByPrefix[prefixId] = el.id;
          });
          const fbPrev = document.getElementById(`${el.id}-fallback-preview`);
          if (fbPrev) {
            E.renderLiveFormulaPreview(el.value, fbPrev);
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
        if (fbPrev) E.renderLiveFormulaPreview(cleanVal, fbPrev);
      }
    }

    function executeAction(prefixId, fallbackFieldId, action, isMockExam) {
      const field = getTargetField(prefixId, fallbackFieldId);
      if (!field || field.disabled || field.readOnly || field.classList.contains('is-disabled')) return;

      const isMF = field.tagName && field.tagName.toLowerCase() === 'math-field';

      if (action === 'clear') {
        setLatex(field, '');
        E.onOpenInputChanged(prefixId, isMockExam);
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
          E.onOpenInputChanged(prefixId, isMockExam);
        } catch (_) {}
      } else {
        try {
          field.focus();
          document.execCommand(action);
          E.onOpenInputChanged(prefixId, isMockExam);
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

  function latexToMathJson(latex) {
    const clean = String(latex || '').trim();
    if (!clean) return null;
    const num = E.evaluateNumericExpression(clean);
    if (!isNaN(num) && isFinite(num)) {
      return { num: String(num), latex: clean };
    }
    return ['Latex', clean];
  }

  if (window.customElements && typeof window.customElements.whenDefined === 'function') {
    window.customElements.whenDefined('math-field').then(() => {
      MathInputComponent.configureGlobal();
      if (S.examState.active) {
        E.renderExamQuestion();
      } else if (S.quizQuestions.length > 0 && !S.currentQuestionAnswered) {
        const practiceEl = document.getElementById('practice-content');
        if (practiceEl && !practiceEl.classList.contains('hidden')) {
          E.renderQuizQuestion();
        }
      }
    }).catch(() => {});
  }

  // Register public functions on the shared namespace.
  E.MathInputComponent = MathInputComponent;
  E.latexToMathJson = latexToMathJson;
})(window.EngMaths);
