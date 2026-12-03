/**
 * app.js - Main Application Controller (slimmed — feature code split out)
 * Features:
 *  - Clean Light Theme (Default) & Classic Dark Theme (Switchable with live DOM sync & migration from legacy 'module' theme)
 *  - Dedicated Interactive Mathematical Answer Input System (MathLive <math-field> + Multi-Tab Virtual Keyboard + Fallback)
 *  - Safe Recursive-Descent Numeric Expression Evaluator (fractions, powers, sci-notation, % = ÷100, roots; no eval)
 *  - Four Open Answer Shapes: Single Numeric, Multi-Part Numeric, Polar/Complex, Formula/Text
 *  - Dynamic Mastery Bars, Spaced Learning, Timed HNC Mock Exam Mode & SVG Visualiser Integration
 *
 * Split into modules (all plain <script defer> files, loaded in order):
 *  core.js, theme.js, math-input.js, grading.js, mastery.js, dashboard.js,
 *  exam.js — see core.js. Shared mutable state lives in E.shared; cross-module
 *  calls go through the window.EngMaths namespace (E.*).
 */
const App = (function (E) {
  const S = E.shared;

  // Expose this module's functions on the shared namespace so the other
  // modules can call them (E.*). Function declarations hoist, so this runs
  // before any of them is called. (PREFIX_OPTIONS_HTML is a const used only
  // inside this file, so it is not registered.)
  E.buildPrefixSelectHTML = buildPrefixSelectHTML;
  E.buildOpenInputHTML = buildOpenInputHTML;
  E.escapeAttr = escapeAttr;
  E.escapeHtmlContent = escapeHtmlContent;
  E.onOpenInputChanged = onOpenInputChanged;
  E.mathFieldAction = mathFieldAction;
  E.toggleMathKeyboard = toggleMathKeyboard;
  E.openHandwritingForField = openHandwritingForField;
  E.evaluateOpenSubmission = evaluateOpenSubmission;
  E.disableOpenInputs = disableOpenInputs;
  E.mountScratchpad = mountScratchpad;
  E.getCurrentTopicLabel = getCurrentTopicLabel;
  E.hideAllViews = hideAllViews;
  E.setExamHeaderLockUI = setExamHeaderLockUI;
  E.confirmAbandonExam = confirmAbandonExam;
  E.showTopicList = showTopicList;
  E.filterCurriculum = filterCurriculum;
  E.toggleModule = toggleModule;
  E.toggleNavMenu = toggleNavMenu;
  E.closeNavMenu = closeNavMenu;
  E.populateQuickTopicDropdown = populateQuickTopicDropdown;
  E.resumeSavedTopic = resumeSavedTopic;
  E.selectTopicById = selectTopicById;
  E.switchTab = switchTab;
  E.shuffleArray = shuffleArray;
  E.renderQuizQuestion = renderQuizQuestion;
  E.submitOpenAnswer = submitOpenAnswer;
  E.finalizeQuizAnswer = finalizeQuizAnswer;
  E.nextQuestion = nextQuestion;
  E.renderMath = renderMath;
  E.init = init;

  // Shared session state lives in core.js; restore the saved state now.
  S.state = E.normalizeThemeState(StorageModule.loadState());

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
    const t = E.getThemeTokens();
    const cleaned = PREFIX_OPTIONS_HTML
      .replace('value="1" selected', 'value="1"')
      .replace(`value="${selectedVal}"`, `value="${selectedVal}" selected`);
    return `
      <select
        id="${id}"
        aria-label="${escapeAttr(ariaLabel)}"
        onchange="${changeHandler}"
        class="${t.prefixSelectClass}"
      >
        ${cleaned}
      </select>
    `;
  }

  function buildOpenInputHTML(spec, prefixId, savedDraft = null, isMockExam = false) {
    const t = E.getThemeTokens();
    const enterHandler = isMockExam
      ? `if (event.key === 'Enter') { event.preventDefault(); App.saveExamOpenAnswer(); }`
      : `if (event.key === 'Enter') { event.preventDefault(); App.submitOpenAnswer(); }`;

    const changeHandler = isMockExam
      ? `App.onOpenInputChanged('${prefixId}', true)`
      : `App.onOpenInputChanged('${prefixId}', false)`;

    const submitActionBtn = isMockExam
      ? `<button type="button" id="${prefixId}-submit" onclick="App.saveExamOpenAnswer()" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow transition shrink-0">Save Answer</button>`
      : `<button type="button" id="${prefixId}-submit" onclick="App.submitOpenAnswer()" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow transition shrink-0">Submit Answer</button>`;

    const formatHint = `<p class="text-[11px] ${t.textSubtle}">Type or use the equation pad: fractions <span class="font-mono ${t.textBody}">1/2</span>, powers <span class="font-mono ${t.textBody}">10^-3</span>, <span class="font-mono ${t.textBody}">1.5×10^6</span>, <span class="font-mono ${t.textBody}">50%</span>, or <span class="font-mono ${t.textBody}">√2</span>.</p>`;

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
            <label for="${defaultFieldId}" class="block text-xs font-bold uppercase tracking-wider ${t.textAccent}">
              Numeric Answer (±2% tolerance)
            </label>
            <span class="block text-[11px] font-mono ${t.textSubtle}">${unitHint}</span>
          </div>
          ${E.MathInputComponent.renderControlBarHTML(prefixId, defaultFieldId, isMockExam)}
        </div>

        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div class="flex-grow min-w-0">
            ${E.MathInputComponent.createFieldMarkup({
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
            <span class="block text-xs font-bold uppercase tracking-wider ${t.textAccent}">
              Multi-Part Numeric Answer (${spec.parts.length} Values • ±2% each)
            </span>
            <span class="block text-[11px] font-mono ${t.textSubtle}">Enter each value in its labelled unit</span>
          </div>
          ${E.MathInputComponent.renderControlBarHTML(prefixId, defaultFieldId, isMockExam)}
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
              <div class="${t.openSubBox}">
                <label for="${partFieldId}" class="block text-xs font-bold ${t.textBody}">${partLabelText}</label>
                <div class="flex flex-col gap-2">
                  ${E.MathInputComponent.createFieldMarkup({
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
            <span class="block text-xs font-bold uppercase tracking-wider ${t.textAccent}">
              Polar Vector Answer (Magnitude & Angle • ±2% tolerance)
            </span>
            <span class="block text-[11px] font-mono ${t.textSubtle}">${spec.magUnit ? `Magnitude unit: ${spec.magUnit}` : ''}</span>
          </div>
          ${E.MathInputComponent.renderControlBarHTML(prefixId, defaultFieldId, isMockExam)}
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <!-- Magnitude Field -->
          <div class="${t.openSubBox}">
            <label for="${prefixId}-mag" class="block text-xs font-bold ${t.textBody}">
              Magnitude |Z| ${spec.magUnit ? `(${spec.magUnit})` : ''}
            </label>
            <div class="flex flex-col gap-2">
              ${E.MathInputComponent.createFieldMarkup({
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
          <div class="${t.openSubBox}">
            <label for="${prefixId}-ang" class="block text-xs font-bold ${t.textBody}">
              Phase Angle θ (degrees °)
            </label>
            ${E.MathInputComponent.createFieldMarkup({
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

    // Default: formula_text
    const defaultFieldId = `${prefixId}-text`;
    const textVal = savedDraft && savedDraft.latex !== undefined
      ? savedDraft.latex
      : (savedDraft && savedDraft.rawText !== undefined ? savedDraft.rawText : '');
    return `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <label for="${defaultFieldId}" class="text-xs font-bold uppercase tracking-wider ${t.textAccent}">
          ${spec.isFormula ? 'Formula / Algebraic Answer' : 'Concept / Text Answer'}
        </label>
        ${E.MathInputComponent.renderControlBarHTML(prefixId, defaultFieldId, isMockExam)}
      </div>

      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div class="flex-grow min-w-0">
          ${E.MathInputComponent.createFieldMarkup({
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

      <p class="text-[11px] ${t.textSubtle}">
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
    if (!E.MathInputComponent.isAvailable()) {
      const container = document.getElementById(isMockExam ? 'exam-open-answer-container' : 'quiz-open-answer-container');
      if (container) {
        container.querySelectorAll('input[id^="' + prefixId + '"]').forEach((inp) => {
          const fbPrev = document.getElementById(`${inp.id}-fallback-preview`);
          if (fbPrev) E.renderLiveFormulaPreview(inp.value, fbPrev);
        });
      }
    }

    if (isMockExam && S.examState.active) {
      E.captureCurrentExamDraft(false);
    }
  }

  function mathFieldAction(prefixId, fallbackFieldId, action, isMockExam) {
    E.MathInputComponent.executeAction(prefixId, fallbackFieldId, action, isMockExam);
  }

  function toggleMathKeyboard(prefixId, fallbackFieldId) {
    E.MathInputComponent.toggleKeyboard(prefixId, fallbackFieldId);
  }

  function openHandwritingForField(prefixId, fallbackFieldId, isMockExam) {
    const targetField = E.MathInputComponent.getTargetField(prefixId, fallbackFieldId);
    if (!targetField || targetField.disabled || targetField.readOnly || targetField.classList.contains('is-disabled')) return;
    if (!window.HandwritingModule || typeof HandwritingModule.open !== 'function') return;

    E.MathInputComponent.hideKeyboardIfOpen();
    const currentLatex = E.MathInputComponent.getLatex(targetField);

    HandwritingModule.open(currentLatex, (recognizedText) => {
      E.MathInputComponent.setLatex(targetField, recognizedText);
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

      const latexStr = E.MathInputComponent.getLatex(inp);
      const mathJson = E.MathInputComponent.getMathJson(inp, latexStr);
      const parsedVal = E.evaluateNumericExpression(latexStr, { treatPercentAsUnit: spec.baseUnit === '%' });
      if (isNaN(parsedVal)) return { valid: false, focusEl: inp };

      const mult = parseFloat(pref.value) || 1;
      const userBase = parsedVal * mult;
      const isCorrect = E.isWithinTolerance(userBase, spec.expectedBaseValue);
      const sym = prefixLabelMap[pref.value] ?? '';
      const displayStr = `\\(${latexStr}\\) ${sym}${spec.baseUnit}`.trim();

      return {
        valid: true,
        isCorrect,
        userAnswerDisplay: displayStr,
        diagnosisInput: { kind: 'single', user: userBase, expected: spec.expectedBaseValue },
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

        const latexStr = E.MathInputComponent.getLatex(inp);
        const mathJson = E.MathInputComponent.getMathJson(inp, latexStr);
        const parsedVal = E.evaluateNumericExpression(latexStr, { treatPercentAsUnit: part.baseUnit === '%' });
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
          E.isWithinTolerance(userBaseValues[0], spec.parts[0].expectedBaseValue) &&
          E.isWithinTolerance(userBaseValues[1], spec.parts[1].expectedBaseValue);
        const swappedMatch =
          E.isWithinTolerance(userBaseValues[0], spec.parts[1].expectedBaseValue) &&
          E.isWithinTolerance(userBaseValues[1], spec.parts[0].expectedBaseValue);
        isCorrect = directMatch || swappedMatch;
      } else {
        isCorrect = spec.parts.every((part, idx) =>
          E.isWithinTolerance(userBaseValues[idx], part.expectedBaseValue)
        );
      }

      return {
        valid: true,
        isCorrect,
        userAnswerDisplay: displayParts.join(', '),
        diagnosisInput: {
          kind: 'multi',
          user: userBaseValues,
          expected: spec.parts.map(p => p.expectedBaseValue),
          orderIndependent: !!spec.orderIndependent
        },
        draft: { parts: draftParts }
      };
    }

    if (spec.type === 'polar_complex') {
      const magInp = document.getElementById(`${prefixId}-mag`);
      const magPref = document.getElementById(`${prefixId}-mag-prefix`);
      const angInp = document.getElementById(`${prefixId}-ang`);
      if (!magInp || !magPref || !angInp) return { valid: false, focusEl: magInp };

      const magLatex = E.MathInputComponent.getLatex(magInp);
      const magMathJson = E.MathInputComponent.getMathJson(magInp, magLatex);
      const magVal = E.evaluateNumericExpression(magLatex);
      if (isNaN(magVal)) return { valid: false, focusEl: magInp };

      const angLatex = E.MathInputComponent.getLatex(angInp);
      const angMathJson = E.MathInputComponent.getMathJson(angInp, angLatex);
      const angVal = E.evaluateNumericExpression(angLatex);
      if (isNaN(angVal)) return { valid: false, focusEl: angInp };

      const mult = parseFloat(magPref.value) || 1;
      const userMagBase = magVal * mult;
      const magOk = E.isWithinTolerance(userMagBase, spec.expectedMagBase);
      const angOk = E.isAngleWithinTolerance(angVal, spec.expectedAngleDeg);
      const isCorrect = magOk && angOk;

      const sym = prefixLabelMap[magPref.value] ?? '';
      const displayStr = `\\(${magLatex}\\) ${sym}${spec.magUnit} \\(\\angle\\) \\(${angLatex}^\\circ\\)`.replace(/\s+/g, ' ').trim();

      return {
        valid: true,
        isCorrect,
        userAnswerDisplay: displayStr,
        diagnosisInput: {
          kind: 'polar',
          userMag: userMagBase,
          expectedMag: spec.expectedMagBase,
          userAng: angVal,
          expectedAng: spec.expectedAngleDeg
        },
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
    const latexStr = E.MathInputComponent.getLatex(txtInp);
    if (E.isExpressionIncomplete(latexStr)) return { valid: false, focusEl: txtInp };

    const mathJson = E.MathInputComponent.getMathJson(txtInp, latexStr);
    const isCorrect = E.compareFormulaOrText(latexStr, spec.correctDisplay);
    const displayStr = spec.isFormula ? `\\(${latexStr}\\)` : latexStr;

    return {
      valid: true,
      isCorrect,
      userAnswerDisplay: displayStr,
      diagnosisInput: { kind: 'formula', userRaw: latexStr, expectedRaw: spec.correctDisplay },
      draft: { latex: latexStr, mathJson, rawText: latexStr }
    };
  }

  function disableOpenInputs(containerId) {
    const container = document.getElementById(containerId);
    E.MathInputComponent.disableAll(container);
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
    if (S.examState.active && S.examState.questions[S.examState.currentIndex]) {
      const eq = S.examState.questions[S.examState.currentIndex];
      return `mock-exam-q${S.examState.currentIndex + 1}-topic-${eq.topicId}`;
    }
    const q = S.quizQuestions[S.currentQuizIndex];
    const activeId = (q && q.topicId) ? q.topicId : S.state.currentTopicId;
    if (activeId) {
      const t = CurriculumModule.getTopicById(activeId);
      return t ? t.title : `topic-${activeId}`;
    }
    return 'scratchpad';
  }

  // =========================================================================
  // NAVIGATION VIEWS & EXAM LOCK GUARD
  // =========================================================================
  function hideAllViews() {
    E.MathInputComponent.hideKeyboardIfOpen();
    document.getElementById('view-topic-list')?.classList.add('hidden');
    document.getElementById('view-lesson')?.classList.add('hidden');
    document.getElementById('view-spaced')?.classList.add('hidden');
    document.getElementById('view-progress')?.classList.add('hidden');
    document.getElementById('view-exam')?.classList.add('hidden');
  }

  function setExamHeaderLockUI(locked) {
    const examBtn = document.getElementById('btn-mock-exam');
    const spacedBtn = document.getElementById('btn-spaced-nav');
    const progressBtn = document.getElementById('btn-progress-nav');
    const light = E.isLightTheme();

    if (examBtn) {
      if (locked) {
        examBtn.innerHTML = `<span>⏱️</span> <span>Exam Active</span>`;
        examBtn.className = 'w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold bg-rose-600 text-white shadow animate-pulse';
      } else {
        examBtn.innerHTML = `<span>📝</span> <span>Mock Exam</span>`;
        examBtn.className = light
          ? 'w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-rose-800 hover:bg-rose-50 transition'
          : 'w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-rose-300 hover:bg-slate-700/60 transition';
      }
    }

    if (spacedBtn) {
      if (locked) {
        spacedBtn.classList.add('opacity-50');
        spacedBtn.title = 'Locked during active Mock Exam';
      } else {
        spacedBtn.classList.remove('opacity-50');
        spacedBtn.title = '';
      }
    }

    if (progressBtn) {
      if (locked) {
        progressBtn.classList.add('opacity-50');
        progressBtn.title = 'Locked during active Mock Exam';
      } else {
        progressBtn.classList.remove('opacity-50');
        progressBtn.title = '';
      }
    }
  }

  function confirmAbandonExam() {
    if (!S.examState.active) return true;
    const ok = window.confirm(
      "A Mock Exam is currently in progress. Leaving now will abandon your attempt and discard all unsubmitted answers.\n\nAre you sure you want to abandon the exam?"
    );
    if (ok) {
      E.stopExamTimer();
      S.examState.active = false;
      setExamHeaderLockUI(false);
      if (window.Scratchpad && typeof Scratchpad.exitFullScreenIfActive === 'function') {
        Scratchpad.exitFullScreenIfActive();
      }
      mountScratchpad('practice-scratchpad-slot');
    }
    return ok;
  }

  // ---- Topic search (filters the directory list live as the user types) ----
  // Query lives in this module only; it is not persisted. It survives
  // navigating into a lesson and back, and is applied on top of the level
  // filter inside filterCurriculum().
  let searchQuery = '';

  function getSearchWords() {
    return searchQuery.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  }

  function topicMatchesSearch(topic, mod, words) {
    if (!words.length) return true;
    const title = (topic.title || '').toLowerCase();
    const modTitle = (mod.moduleTitle || '').toLowerCase();
    // Every typed word must appear (partial match) in the topic title or its module's name.
    return words.every(w => title.includes(w) || modTitle.includes(w));
  }

  function setSearchQuery(value) {
    searchQuery = String(value == null ? '' : value);
    const clearBtn = document.getElementById('topic-search-clear');
    if (clearBtn) clearBtn.classList.toggle('hidden', searchQuery.trim().length === 0);
    filterCurriculum(S.state.currentFilter);
  }

  function clearSearch() {
    const input = document.getElementById('topic-search-input');
    if (input) input.value = '';
    setSearchQuery('');
  }

  function showTopicList() {
    if (!confirmAbandonExam()) return;
    S.quizMode = 'topic';
    localStorage.setItem('eng_math_v4_view', 'list');
    hideAllViews();
    document.getElementById('view-topic-list')?.classList.remove('hidden');
    filterCurriculum(S.state.currentFilter);
  }

  function filterCurriculum(level) {
    S.state.currentFilter = level;
    StorageModule.saveState(S.state);
    const t = E.getThemeTokens();
    const light = E.isLightTheme();

    ['all', 'L3', 'L4'].forEach(code => {
      const btn = document.getElementById(`filter-${code}`);
      if (!btn) return;
      if (code === level) {
        btn.className = 'px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 text-white shadow-xs';
      } else {
        const levelText = code === 'L3'
          ? (light ? 'text-blue-700' : 'text-blue-400')
          : (code === 'L4' ? (light ? 'text-purple-700' : 'text-purple-400') : t.textBody);
        btn.className = light
          ? `px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 ${levelText} border border-slate-200 hover:bg-slate-200`
          : `px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 ${levelText} border border-slate-700 hover:bg-slate-700`;
      }
    });

    const container = document.getElementById('modules-container');
    if (!container) return;

    const lastTopic = S.state.currentTopicId ? CurriculumModule.getTopicById(S.state.currentTopicId) : null;
    const lastModuleId = lastTopic ? lastTopic.moduleId : null;

    const words = getSearchWords();
    const searching = words.length > 0;

    const filteredMods = CurriculumModule.modules
      .filter(m => level === 'all' || m.levelCode === level)
      .map(m => ({ mod: m, topics: m.topics.filter(t => topicMatchesSearch(t, m, words)) }))
      .filter(entry => !searching || entry.topics.length > 0);

    if (searching && filteredMods.length === 0) {
      const safeQuery = E.escapeHtmlContent(searchQuery.trim());
      container.innerHTML = `
        <div class="${t.moduleNormalCard} text-center space-y-2">
          <p class="font-bold text-base ${t.textHeading}">No lessons found for "${safeQuery}".</p>
          <p class="text-sm ${t.textMuted}">Try fewer words or a different spelling.</p>
          <button onclick="App.clearSearch()" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow transition">Show all lessons</button>
        </div>
      `;
      renderMath(container);
      return;
    }

    // Collapsible modules: only one module is open at a time. While a
    // search is active every module with matches shows its matching topics;
    // otherwise the open module is the Last Worked On module, or the first
    // visible module when there is no last-worked-on yet. Tapping a title
    // toggles the open module in the DOM only (toggleModule); each fresh
    // render derives it from last-worked-on again, so nothing is persisted.
    const openModuleId = searching
      ? null
      : (lastModuleId && filteredMods.some(({ mod }) => mod.moduleId === lastModuleId)
        ? lastModuleId
        : (filteredMods.length ? filteredMods[0].mod.moduleId : null));

    container.innerHTML = filteredMods.map(({ mod, topics }) => {
      const isLastModule = (mod.moduleId === lastModuleId);
      const modContainerClass = isLastModule ? t.moduleLastCard : t.moduleNormalCard;
      const lastWorkedBadge = isLastModule
        ? `<span class="${t.lastWorkedBadge}">📍 Last Worked On</span>`
        : '';
      const lessonCountLabel = searching
        ? `${topics.length} of ${mod.topics.length} lessons matching`
        : `${mod.topics.length} Individual Lessons`;
      const isOpen = searching || mod.moduleId === openModuleId;

      return `
        <div class="${modContainerClass}" data-module-id="${mod.moduleId}">
          <div data-module-header onclick="App.toggleModule('${mod.moduleId}')" onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); App.toggleModule('${mod.moduleId}'); }" role="button" tabindex="0" aria-expanded="${isOpen ? 'true' : 'false'}" class="flex items-center justify-between gap-2 border-b ${t.divider} pb-3 cursor-pointer">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2 mb-1">
                <span class="text-[10px] px-2.5 py-0.5 rounded font-bold uppercase tracking-wider ${mod.badgeClass}">${mod.levelLabel}</span>
                ${lastWorkedBadge}
                <span class="text-xs ${t.textSubtle} font-mono">${lessonCountLabel}</span>
              </div>
              <h3 class="text-lg font-extrabold ${t.textHeading} truncate">${mod.moduleTitle}</h3>
            </div>
            <span class="module-chevron shrink-0 text-lg ${t.textMuted}" aria-hidden="true">${isOpen ? '▼' : '▶'}</span>
          </div>

          <div class="module-topics ${isOpen ? '' : 'hidden'} pt-3">
            <p class="text-xs ${t.textMuted} mb-3">${mod.moduleDesc}</p>
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            ${topics.map(topic => {
              const isLastTopic = (topic.id === S.state.currentTopicId);
              return `
                <div onclick="App.selectTopicById('${topic.id}', true)" class="${t.topicCard} ${isLastTopic ? t.topicActiveRing : ''}">
                  <div>
                    <div class="flex justify-between items-center gap-1 mb-1.5">
                      <span class="text-xs font-mono font-bold ${t.textAccent}">Topic ${topic.id}</span>
                      <span class="text-[10px] ${t.textSubtle} font-mono">${isLastTopic ? '◀ Active' : `${E.getTopicStats(topic.id).attempts} Qs`}</span>
                    </div>
                    <h4 class="font-bold text-sm ${t.textBody} leading-snug">${topic.title.replace(/^[0-9.]+\s*/, '')}</h4>
                  </div>

                  <div class="space-y-2.5 pt-2 border-t ${t.divider}">
                    ${E.renderMasteryBar(topic.id, true)}
                    <div class="flex justify-between items-center text-[11px] font-semibold ${t.textAccent} pt-0.5">
                      <span>Open Lesson & Practice</span>
                      <span class="group-hover:translate-x-1 transition-transform">→</span>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
            </div>
          </div>
        </div>
      `;
    }).join('');

    renderMath(container);
  }

  // ---- Collapsible module cards (accordion, one open at a time) ----
  // Tapping a collapsed module title expands it and collapses the one
  // that was open. Tapping the open module leaves it open: there is
  // always exactly one open module. This only touches the DOM; the next
  // filterCurriculum render derives the open module from last-worked-on.
  function toggleModule(moduleId) {
    const container = document.getElementById('modules-container');
    if (!container) return;
    const cards = [...container.querySelectorAll('[data-module-id]')];
    const target = cards.find((c) => c.dataset.moduleId === moduleId);
    if (!target) return;
    const targetBody = target.querySelector('.module-topics');
    if (!targetBody || !targetBody.classList.contains('hidden')) return;
    cards.forEach((card) => {
      const body = card.querySelector('.module-topics');
      const chevron = card.querySelector('.module-chevron');
      const header = card.querySelector('[data-module-header]');
      const open = card === target;
      if (body) body.classList.toggle('hidden', !open);
      if (chevron) chevron.textContent = open ? '▼' : '▶';
      if (header) header.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // ---- Header burger menu ----
  // The five secondary nav actions live in a dropdown under the burger
  // button. The menu closes on outside tap, on Escape, and after an item
  // is chosen (each item calls closeNavMenu() first in its onclick).
  function toggleNavMenu() {
    const menu = document.getElementById('nav-menu');
    if (!menu) return;
    const willOpen = menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !willOpen);
    const btn = document.getElementById('btn-nav-menu');
    if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  }

  function closeNavMenu() {
    const menu = document.getElementById('nav-menu');
    if (menu) menu.classList.add('hidden');
    const btn = document.getElementById('btn-nav-menu');
    if (btn) btn.setAttribute('aria-expanded', 'false');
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
    selectTopicById(S.state.currentTopicId, true);
  }

  function selectTopicById(topicId, resetQuiz = true) {
    if (!confirmAbandonExam()) return;
    S.quizMode = 'topic';
    const topic = CurriculumModule.getTopicById(topicId);
    const t = E.getThemeTokens();
    const light = E.isLightTheme();

    S.state.currentTopicId = topic.id;
    localStorage.setItem('eng_math_v4_view', 'lesson');
    StorageModule.saveState(S.state);
    E.updateResumeButton();

    hideAllViews();
    document.getElementById('view-lesson')?.classList.remove('hidden');

    const topBar = document.getElementById('lesson-top-bar');
    if (topBar) topBar.classList.remove('hidden');

    const select = document.getElementById('quick-topic-select');
    if (select) select.value = topic.id;

    const allTopics = CurriculumModule.getAllTopics();
    const currentIdx = allTopics.findIndex(item => item.id === topic.id);
    const prevTopic = currentIdx > 0 ? allTopics[currentIdx - 1] : null;
    const nextTopic = currentIdx < allTopics.length - 1 ? allTopics[currentIdx + 1] : null;

    const step1Header = light ? 'text-indigo-700' : 'text-indigo-400';
    const step2Header = light ? 'text-sky-700' : 'text-sky-400';
    const step3Header = light ? 'text-amber-700' : 'text-amber-400';
    const step4Header = light ? 'text-emerald-700' : 'text-emerald-400';
    const step3Body = light ? 'text-sm text-slate-900 leading-relaxed pt-1' : 'text-sm text-slate-100 leading-relaxed pt-1';

    const lessonContainer = document.getElementById('lesson-content');
    if (lessonContainer) {
      lessonContainer.innerHTML = `
        <div id="lesson-main-card" class="${t.card} p-5 sm:p-7 rounded-2xl space-y-6 transition-colors">
          <div class="border-b ${t.divider} pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[10px] px-2.5 py-0.5 rounded font-bold uppercase tracking-wider ${topic.badgeClass}">${topic.levelLabel}</span>
                <span id="lesson-module-label" class="text-xs ${t.textAccent} font-semibold">${topic.moduleTitle}</span>
              </div>
              <h2 class="text-xl sm:text-2xl font-black ${t.textHeading}">${topic.title}</h2>
            </div>
            <div class="w-full md:w-56 ${t.cardSub} p-3 rounded-xl shrink-0">
              ${E.renderMasteryBar(topic.id, true)}
            </div>
          </div>

          <!-- STEP 1 -->
          <div class="${t.step1}">
            <div class="flex items-center gap-2 ${step1Header} font-extrabold text-sm uppercase tracking-wider">
              <span class="bg-indigo-600 text-white w-6 h-6 rounded-full inline-flex items-center justify-center text-xs">1</span>
              <span>Step 1: The Basic Idea (Layman's Terms & Physical Analogy)</span>
            </div>
            <div class="${t.stepText}">${topic.step1}</div>
          </div>

          <!-- STEP 2 -->
          <div class="${t.step2}">
            <div class="flex items-center gap-2 ${step2Header} font-extrabold text-sm uppercase tracking-wider">
              <span class="bg-sky-600 text-white w-6 h-6 rounded-full inline-flex items-center justify-center text-xs">2</span>
              <span>Step 2: How Engineers Use It in Real Circuits</span>
            </div>
            <div class="${t.stepText}">${topic.step2}</div>
          </div>

          <!-- STEP 3 -->
          <div class="${t.step3}">
            <div class="flex items-center gap-2 ${step3Header} font-extrabold text-sm uppercase tracking-wider">
              <span class="bg-amber-500 text-slate-950 w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-black">3</span>
              <span>Step 3: Formula, Variable Units & Transpositions</span>
            </div>
            <div class="${step3Body}">${topic.step3}</div>
          </div>

          <!-- STEP 4 -->
          <div class="${t.step4}">
            <div class="flex items-center gap-2 ${step4Header} font-extrabold text-sm uppercase tracking-wider">
              <span class="bg-emerald-600 text-white w-6 h-6 rounded-full inline-flex items-center justify-center text-xs">4</span>
              <span>Step 4: Step-by-Step Worked Example (with Unit Conversions)</span>
            </div>
            <div class="${t.stepText} space-y-1.5">${topic.step4}</div>
          </div>

          <!-- DYNAMIC CIRCUIT / WAVEFORM DIAGRAM (Auto-hides if non-circuit topic) -->
          <div id="lesson-visualiser-slot" class="hidden"></div>

          <!-- Bottom Action Bar -->
          <div class="pt-4 border-t ${t.divider} flex flex-col sm:flex-row justify-between items-center gap-3">
            <div class="flex gap-2 w-full sm:w-auto">
              ${prevTopic ? `<button onclick="App.selectTopicById('${prevTopic.id}', true)" class="px-3 py-2 ${t.btnSecondary} text-xs font-semibold rounded-lg transition">◀ Prev: ${prevTopic.id}</button>` : ''}
              ${nextTopic ? `<button onclick="App.selectTopicById('${nextTopic.id}', true)" class="px-3 py-2 ${t.btnSecondary} text-xs font-semibold rounded-lg transition">Next: ${nextTopic.id} ▶</button>` : ''}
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

    if (resetQuiz || S.quizQuestions.length === 0) {
      S.quizQuestions = [];
      for (let i = 0; i < 10; i++) {
        const q = topic.generateQuestion(i);
        q.topicId = topic.id;
        q.answerSpec = E.classifyQuestionAnswer(q);
        S.quizQuestions.push(q);
      }
      S.currentQuizIndex = 0;
      S.roundScore = 0;
    }

    renderQuizQuestion();
    E.applyLessonAndQuizTheme(topic);
  }

  function switchTab(tab, persist = true) {
    if (!confirmAbandonExam()) return;
    E.MathInputComponent.hideKeyboardIfOpen();
    S.state.currentTab = tab;
    if (persist) StorageModule.saveState(S.state);

    const t = E.getThemeTokens();
    const lessonContent = document.getElementById('lesson-content');
    const practiceContent = document.getElementById('practice-content');
    const btnLesson = document.getElementById('btn-tab-lesson');
    const btnPractice = document.getElementById('btn-tab-practice');

    if (tab === 'lesson') {
      lessonContent?.classList.remove('hidden');
      practiceContent?.classList.add('hidden');
      if (btnLesson) btnLesson.className = 'px-3.5 py-2 rounded-lg font-bold bg-indigo-600 text-white text-xs transition';
      if (btnPractice) btnPractice.className = `px-3.5 py-2 rounded-lg font-bold ${t.btnSecondary} text-xs transition`;
      if (lessonContent) renderMath(lessonContent);
    } else {
      mountScratchpad('practice-scratchpad-slot');
      lessonContent?.classList.add('hidden');
      practiceContent?.classList.remove('hidden');
      if (btnPractice) btnPractice.className = 'px-3.5 py-2 rounded-lg font-bold bg-indigo-600 text-white text-xs transition';
      if (btnLesson) btnLesson.className = `px-3.5 py-2 rounded-lg font-bold ${t.btnSecondary} text-xs transition`;
      setTimeout(() => {
        if (window.Scratchpad) Scratchpad.init(true);
        if (practiceContent) renderMath(practiceContent);
      }, 40);
    }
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
    S.currentQuestionAnswered = false;
    E.MathInputComponent.hideKeyboardIfOpen();

    const t = E.getThemeTokens();
    const q = S.quizQuestions[S.currentQuizIndex];
    if (!q.answerSpec) {
      q.answerSpec = E.classifyQuestionAnswer(q);
    }
    const spec = q.answerSpec;
    const activeTopicId = q.topicId || S.state.currentTopicId;
    const topic = CurriculumModule.getTopicById(activeTopicId);

    const badge = document.getElementById('quiz-level-badge');
    if (badge) {
      badge.className = `text-[10px] px-2 py-0.5 rounded font-bold uppercase ${topic.badgeClass}`;
      badge.innerText = S.quizMode === 'spaced' ? `🧠 Spaced Review • ${topic.levelCode}` : topic.levelLabel;
    }

    const stepEl = document.getElementById('quiz-step-indicator');
    if (stepEl) stepEl.innerText = `Question ${S.currentQuizIndex + 1} of 10`;

    const titleEl = document.getElementById('quiz-topic-title');
    if (titleEl) {
      titleEl.innerHTML = S.quizMode === 'spaced'
        ? `${topic.title} <button onclick="App.selectTopicById('${topic.id}', true); App.switchTab('lesson');" class="ml-2 ${t.textAccent} hover:underline font-semibold">(Open Lesson)</button>`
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
      liveBarEl.innerHTML = E.renderMasteryBar(topic.id, true);
    }

    const bannerEl = document.getElementById('quiz-unit-banner-text');
    if (bannerEl) {
      const reasonTag = (S.quizMode === 'spaced' && q.spacedReason)
        ? `<div class="text-[11px] font-bold ${t.textAccent} mb-1">${q.spacedReason}</div>`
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
        promptBox.className = `lg:col-span-7 ${t.cardSub} p-4 rounded-xl space-y-3 flex flex-col justify-between`;
        visSlot.className = 'lg:col-span-5';
      } else {
        promptRow.className = 'grid grid-cols-1 gap-4 items-stretch';
        promptBox.className = `${t.cardSub} p-4 rounded-xl space-y-3 flex flex-col justify-between`;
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
      const defaultFieldId = E.getDefaultFieldIdForSpec('quiz-ans', spec);
      openBox.className = t.openInputBox;
      openBox.innerHTML = buildOpenInputHTML(spec, 'quiz-ans', null, false);
      E.MathInputComponent.bindFields(openBox, 'quiz-ans', defaultFieldId, false);
    }

    document.getElementById('quiz-explanation')?.classList.add('hidden');
    document.getElementById('quiz-next-btn')?.classList.add('hidden');

    E.applyStaticShellTheme();
    E.applyLessonAndQuizTheme(topic);

    if (window.Scratchpad) Scratchpad.clear();
    const practiceEl = document.getElementById('practice-content');
    if (practiceEl) renderMath(practiceEl);
  }

  function submitOpenAnswer() {
    if (S.currentQuestionAnswered) return;

    const q = S.quizQuestions[S.currentQuizIndex];
    if (!q) return;
    const spec = q.answerSpec || E.classifyQuestionAnswer(q);

    const evalRes = evaluateOpenSubmission(spec, 'quiz-ans');
    if (!evalRes.valid) {
      if (evalRes.focusEl && typeof evalRes.focusEl.focus === 'function') {
        evalRes.focusEl.focus();
      }
      return;
    }

    q.userDraft = evalRes.draft;
    S.currentQuestionAnswered = true;
    disableOpenInputs('quiz-open-answer-container');

    // Smart mistake diagnostics: only for wrong answers, only when a
    // pattern matches confidently (diagnoseMistake returns null otherwise).
    const diagnosis = evalRes.isCorrect ? null : E.diagnoseMistake(evalRes.diagnosisInput);

    finalizeQuizAnswer(evalRes.isCorrect, {
      userAnswerDisplay: evalRes.userAnswerDisplay,
      correctAnswerDisplay: spec.correctDisplay
    }, diagnosis);
  }

  function finalizeQuizAnswer(isCorrect, answerSummary = null, diagnosis = null) {
    const t = E.getThemeTokens();
    const light = E.isLightTheme();
    const q = S.quizQuestions[S.currentQuizIndex];
    const activeTopicId = q.topicId || S.state.currentTopicId;
    const prevStats = E.getTopicStats(activeTopicId);
    const prevMastery = prevStats.mastery;

    S.state.totalAttempted += 1;
    if (isCorrect) {
      S.state.totalCorrect += 1;
      S.roundScore += 1;
    }

    E.recordTopicAttempt(activeTopicId, isCorrect);
    const newStats = E.getTopicStats(activeTopicId);
    const delta = newStats.mastery - prevMastery;
    const deltaStr = delta >= 0 ? `+${delta}%` : `${delta}%`;

    // Record the diagnosed mistake type (additive, per-topic counts).
    if (!isCorrect && diagnosis && diagnosis.code && typeof E.recordMistakeDiagnosis === 'function') {
      E.recordMistakeDiagnosis(activeTopicId, diagnosis.code);
    }

    const liveBarEl = document.getElementById('quiz-live-mastery');
    if (liveBarEl) {
      liveBarEl.innerHTML = E.renderMasteryBar(activeTopicId, true);
    }

    E.updateScoreDisplay();

    const comparisonHtml = answerSummary
      ? `
        <div class="grid gap-2 sm:grid-cols-2 text-xs pt-1">
          <div class="${isCorrect ? t.reviewUserCorrect : t.reviewUserWrong}">
            <span class="font-bold uppercase text-[10px] opacity-80 block">Your Entry:</span>
            <span class="font-semibold">${answerSummary.userAnswerDisplay}</span>
          </div>
          <div class="${t.reviewAnswerBox}">
            <span class="font-bold uppercase text-[10px] opacity-80 block">Correct Answer:</span>
            <span class="font-semibold">${answerSummary.correctAnswerDisplay}</span>
          </div>
        </div>
      `
      : '';

    const diagnosisHtml = (!isCorrect && diagnosis && diagnosis.message)
      ? `
        <div class="mt-2 p-3 rounded-lg border text-xs ${light ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-amber-950/40 border-amber-500/40 text-amber-200'}">
          <span class="font-bold">💡 What might have gone wrong:</span> ${diagnosis.message}
        </div>
      `
      : '';

    const statusHeaderClass = isCorrect
      ? (light ? 'text-emerald-700' : 'text-emerald-400')
      : (light ? 'text-amber-700' : 'text-amber-400');

    const deltaPillClass = isCorrect
      ? (light ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-emerald-950 text-emerald-300 border border-emerald-600/40')
      : (light ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-rose-950 text-rose-300 border border-rose-600/40');

    const expBox = document.getElementById('quiz-explanation');
    if (expBox) {
      expBox.className = t.explanationBox;
      expBox.innerHTML = `
        <div class="flex flex-wrap justify-between items-center gap-2">
          <div class="text-xs font-bold uppercase tracking-wider ${statusHeaderClass}">
            ${isCorrect ? '✓ Correct! Full Worked Derivation:' : '✗ Incorrect — Knowledge Score Adjusted:'}
          </div>
          <span class="text-xs font-mono font-bold px-2 py-0.5 rounded ${deltaPillClass}">
            Topic ${activeTopicId} Mastery: ${prevMastery}% → ${newStats.mastery}% (${deltaStr})
          </span>
        </div>
        ${comparisonHtml}
        ${diagnosisHtml}
        <div class="${t.explanationBody}">
          ${q.explanation}
        </div>
      `;
      expBox.classList.remove('hidden');
      renderMath(expBox);
    }

    const nextBtn = document.getElementById('quiz-next-btn');
    if (nextBtn) {
      nextBtn.innerText = S.currentQuizIndex < 9 ? "Next Question →" : "Complete Round →";
      nextBtn.classList.remove('hidden');
    }
  }

  function nextQuestion() {
    if (S.currentQuizIndex < 9) {
      S.currentQuizIndex += 1;
      renderQuizQuestion();
    } else {
      E.MathInputComponent.hideKeyboardIfOpen();
      const t = E.getThemeTokens();
      const light = E.isLightTheme();
      const openBox = document.getElementById('quiz-open-answer-container');
      const summaryBox = document.getElementById('quiz-round-summary');
      if (openBox) openBox.classList.add('hidden');

      if (summaryBox) {
        summaryBox.classList.remove('hidden');
        if (S.quizMode === 'spaced') {
          summaryBox.innerHTML = `
            <div class="${t.summaryCardSpaced}">
              <h3 class="text-xl font-extrabold ${t.textHeading}">🧠 Spaced Learning Session Complete!</h3>
              <p class="text-sm ${t.textMuted}">You scored <strong class="${light ? 'text-emerald-600' : 'text-emerald-400'}">${S.roundScore} / 10</strong>. Your topic mastery bars and review intervals have been updated.</p>
              <div class="flex flex-wrap justify-center gap-3 pt-2">
                <button onclick="App.startSpacedSession()" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl">
                  🔄 Run Another Spaced Session
                </button>
                <button onclick="App.showSpacedLearning()" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl">
                  📊 View Spaced Queue
                </button>
                <button onclick="App.showTopicList()" class="px-5 py-2.5 ${t.btnSecondary} font-bold text-xs rounded-xl">
                  📚 Curriculum Directory
                </button>
              </div>
            </div>
          `;
        } else {
          const allTopics = CurriculumModule.getAllTopics();
          const currentIdx = allTopics.findIndex(item => item.id === S.state.currentTopicId);
          const nextTopic = currentIdx < allTopics.length - 1 ? allTopics[currentIdx + 1] : null;
          const currentStats = E.getTopicStats(S.state.currentTopicId);

          summaryBox.innerHTML = `
            <div class="${t.summaryCard}">
              <h3 class="text-xl font-extrabold ${t.textHeading}">🎉 Topic ${S.state.currentTopicId} Round Complete!</h3>
              <p class="text-sm ${t.textMuted}">Round Score: <strong class="${light ? 'text-emerald-600' : 'text-emerald-400'}">${S.roundScore} / 10</strong> • Current Topic Knowledge: <strong class="${t.textAccent}">${currentStats.mastery}%</strong></p>
              <div class="flex flex-wrap justify-center gap-3 pt-2">
                <button onclick="App.selectTopicById('${S.state.currentTopicId}', true); App.switchTab('practice');" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl">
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
                <button onclick="App.showTopicList()" class="px-5 py-2.5 ${t.btnSecondary} font-bold text-xs rounded-xl">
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
    S.state = E.normalizeThemeState(S.state);
    E.MathInputComponent.configureGlobal();
    E.applyStaticShellTheme();
    E.updateScoreDisplay();
    E.updateSpacedBadge();
    E.updateThemeButtonUI();
    populateQuickTopicDropdown();
    filterCurriculum(S.state.currentFilter);
    E.updateResumeButton();

    // Burger menu: close on outside tap or Escape (registered once).
    document.addEventListener('click', (event) => {
      const menu = document.getElementById('nav-menu');
      if (!menu || menu.classList.contains('hidden')) return;
      if (!event.target || !event.target.closest || !event.target.closest('#nav-menu-wrap')) closeNavMenu();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeNavMenu();
    });

    // Always land on the home directory page on load
    showTopicList();

    if (typeof StorageModule.initAuthWatcher === 'function') {
      StorageModule.initAuthWatcher((restoredState) => {
        S.state = E.normalizeThemeState(restoredState);
        E.applyStaticShellTheme();
        E.updateScoreDisplay();
        E.updateSpacedBadge();
        E.updateThemeButtonUI();
        E.updateResumeButton();
        E.refreshCurrentViewTheme();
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
    toggleModule,
    toggleNavMenu,
    closeNavMenu,
    setSearchQuery,
    clearSearch,
    getSearchQuery: () => searchQuery,
    selectTopicById,
    resumeSavedTopic,
    switchTab,
    submitOpenAnswer,
    onOpenInputChanged,
    mathFieldAction,
    toggleMathKeyboard,
    openHandwritingForField,
    renderLiveFormulaPreview: E.renderLiveFormulaPreview,
    typedToLatex: E.typedToLatex,
    evaluateNumericExpression: E.evaluateNumericExpression,
    getCurrentAnswerSpec: E.getCurrentAnswerSpec,
    diagnoseMistake: E.diagnoseMistake,
    nextQuestion,
    showSpacedLearning: E.showSpacedLearning,
    startSpacedSession: E.startSpacedSession,
    showProgressDashboard: E.showProgressDashboard,
    dismissProgressNotice: E.dismissProgressNotice,
    exportProgressBackup: E.exportProgressBackup,
    triggerImportProgress: E.triggerImportProgress,
    handleImportProgressFile: E.handleImportProgressFile,
    showMockExamSetup: E.showMockExamSetup,
    selectExamLevel: E.selectExamLevel,
    startMockExam: E.startMockExam,
    getExamIndex: E.getExamIndex,
    goToExamQuestion: E.goToExamQuestion,
    saveExamOpenAnswer: E.saveExamOpenAnswer,
    confirmSubmitExam: E.confirmSubmitExam,
    abandonExamToDirectory: E.abandonExamToDirectory,
    filterExamReview: E.filterExamReview,
    getCurrentTopicLabel,
    toggleTheme: E.toggleTheme,
    openCalculator: E.openCalculator,
    closeCalculator: E.closeCalculator,
    toggleCalculator: E.toggleCalculator,
    CalculatorModule: E.CalculatorModule,
    renderMath
  };
})(window.EngMaths);

window.App = App;
