/**
 * exam.js — Timed HNC mock exam (20 open-answer questions, 60 minutes).
 * Setup, question building, timer, navigation, drafts, grading and review.
 * Part of the Engineering Maths Masterclass app. Registers its public
 * functions on window.EngMaths (see core.js). Loaded after core.js,
 * before app.js. Plain <script defer> file — not an ES module.
 */
(function (E) {
  const S = E.shared;

  // =========================================================================
  // TIMED HNC MOCK EXAM MODE (20 Qs • 60 Minutes • Open Equation Inputs)
  // =========================================================================
  function showMockExamSetup() {
    if (!E.confirmAbandonExam()) return;
    E.hideAllViews();

    const t = E.getThemeTokens();
    const light = E.isLightTheme();
    const container = document.getElementById('view-exam');
    if (!container) return;
    container.classList.remove('hidden');

    const l3Mods = CurriculumModule.modules.filter(m => m.levelCode === 'L3');
    const l4Mods = CurriculumModule.modules.filter(m => m.levelCode === 'L4');

    const simBadge = light
      ? 'text-[10px] px-2.5 py-0.5 rounded font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200'
      : 'text-[10px] px-2.5 py-0.5 rounded font-bold uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/40';

    container.innerHTML = `
      <div class="max-w-3xl mx-auto space-y-6">
        <div class="${t.card} rounded-2xl p-5 sm:p-7 space-y-6">
          <div class="border-b ${t.divider} pb-4 space-y-1.5">
            <div class="flex items-center gap-2">
              <span class="${simBadge}">Exam Simulation</span>
              <span class="text-xs ${t.textSubtle} font-mono">20 Open-Answer Questions • 60 Minutes</span>
            </div>
            <h2 class="text-xl sm:text-2xl font-black ${t.textHeading}">📝 Timed Engineering Maths Mock Exam</h2>
            <p class="text-xs sm:text-sm ${t.textMuted} leading-relaxed">
              Work out every answer and enter it using the structured mathematical equation editor—no multiple-choice hints. Solutions are withheld until final submission, navigation outside the exam is locked, and attempted questions automatically update your Mastery & Spaced Learning profile.
            </p>
          </div>

          <!-- Level Selection -->
          <div class="space-y-3">
            <label class="block text-xs font-extrabold uppercase tracking-wider ${t.textMuted}">1. Choose Exam Paper Level:</label>
            <div class="grid gap-3 sm:grid-cols-3">
              <button type="button" id="exam-opt-L3" onclick="App.selectExamLevel('L3')" class="text-left p-4 rounded-xl ${t.examOptUnselected}">
                <div class="text-xs font-black ${light ? 'text-blue-600' : 'text-blue-400'} uppercase">🔵 Level 3 Bridging</div>
                <div class="text-sm font-bold ${t.textHeading}">L3E-B1 Paper</div>
                <div class="text-[11px] ${t.textSubtle}">${l3Mods.length} Modules • Algebra, Trig, Logs & AC Basics</div>
              </button>

              <button type="button" id="exam-opt-L4" onclick="App.selectExamLevel('L4')" class="text-left p-4 rounded-xl ${t.examOptSelected}">
                <div class="text-xs font-black ${light ? 'text-purple-600' : 'text-purple-400'} uppercase">🟣 Level 4 HNC</div>
                <div class="text-sm font-bold ${t.textHeading}">HNC Electrical Paper</div>
                <div class="text-[11px] ${t.textSubtle}">${l4Mods.length} Modules • Complex AC, Calculus, Laplace & Fourier</div>
              </button>

              <button type="button" id="exam-opt-mixed" onclick="App.selectExamLevel('mixed')" class="text-left p-4 rounded-xl ${t.examOptUnselected}">
                <div class="text-xs font-black ${light ? 'text-amber-600' : 'text-amber-400'} uppercase">⚡ Mixed Paper</div>
                <div class="text-sm font-bold ${t.textHeading}">Full L3 + L4 Syllabus</div>
                <div class="text-[11px] ${t.textSubtle}">All ${CurriculumModule.modules.length} Modules Combined</div>
              </button>
            </div>
          </div>

          <!-- Exam Rules Summary -->
          <div class="${t.cardSub} rounded-xl p-4 grid gap-2.5 sm:grid-cols-2 text-xs ${t.textMuted}">
            <div class="flex items-start gap-2">
              <span class="${light ? 'text-amber-600' : 'text-amber-400'} font-bold">⏱️</span>
              <span><strong>60:00 Countdown:</strong> Always visible at the top; auto-submits at 0:00.</span>
            </div>
            <div class="flex items-start gap-2">
              <span class="${t.textAccent} font-bold">✏️</span>
              <span><strong>Visual Equation Editor:</strong> Build stacked fractions, roots, powers, or write by hand.</span>
            </div>
            <div class="flex items-start gap-2">
              <span class="${light ? 'text-rose-600' : 'text-rose-400'} font-bold">🔒</span>
              <span><strong>App Lock:</strong> Lessons & topic switching are locked until you submit or abandon.</span>
            </div>
            <div class="flex items-start gap-2">
              <span class="${light ? 'text-emerald-600' : 'text-emerald-400'} font-bold">🧠</span>
              <span><strong>Spaced Sync:</strong> Weak topics from your exam feed straight into Spaced Learning.</span>
            </div>
          </div>

          <!-- Start / Cancel Actions -->
          <div class="pt-2 flex flex-col sm:flex-row justify-between items-center gap-3">
            <button type="button" onclick="App.showTopicList()" class="w-full sm:w-auto px-4 py-2.5 ${t.btnSecondary} text-xs font-bold rounded-xl transition">
              ← Back to Curriculum
            </button>
            <button type="button" onclick="App.startMockExam()" class="w-full sm:w-auto px-7 py-3.5 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition">
              ▶ Start 60-Minute Mock Exam (20 Qs) →
            </button>
          </div>
        </div>
      </div>
    `;

    selectExamLevel(S.examState.level || 'L4');
  }

  function selectExamLevel(level) {
    S.examState.level = level;
    const t = E.getThemeTokens();
    const selected = `text-left p-4 rounded-xl ${t.examOptSelected}`;
    const unselected = `text-left p-4 rounded-xl ${t.examOptUnselected}`;

    ['L3', 'L4', 'mixed'].forEach(code => {
      const el = document.getElementById(`exam-opt-${code}`);
      if (el) el.className = (code === level) ? selected : unselected;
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

    const modQueues = E.shuffleArray(Object.values(byModule)).map(list => E.shuffleArray(list));
    const pickedTopics = [];
    let modCursor = 0;

    while (pickedTopics.length < E.EXAM_QUESTION_COUNT && modQueues.length > 0) {
      const queue = modQueues[modCursor % modQueues.length];
      if (queue.length === 0) {
        const sampleModId = pickedTopics[modCursor % pickedTopics.length].moduleId;
        queue.push(...shuffleArray(byModule[sampleModId]));
      }
      pickedTopics.push(queue.pop());
      modCursor += 1;
    }

    const finalTopics = E.shuffleArray(pickedTopics);
    return finalTopics.map((topic, idx) => {
      const rawQ = topic.generateQuestion(idx + Math.floor(Math.random() * 25));
      const answerSpec = E.classifyQuestionAnswer(rawQ);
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
    const questions = buildExamQuestions(S.examState.level);

    S.examState = {
      active: true,
      level: S.examState.level,
      questions,
      currentIndex: 0,
      remainingSeconds: E.EXAM_DURATION_SEC,
      timerId: null,
      scratchpadStrokes: new Array(E.EXAM_QUESTION_COUNT).fill(null)
    };

    E.setExamHeaderLockUI(true);
    E.hideAllViews();

    const t = E.getThemeTokens();
    const container = document.getElementById('view-exam');
    if (!container) return;
    container.classList.remove('hidden');

    const levelBadgeText = S.examState.level === 'L3'
      ? 'L3 Bridging Mock Exam'
      : (S.examState.level === 'L4' ? 'L4 HNC Mock Exam' : 'Mixed L3 + L4 Mock Exam');

    container.innerHTML = `
      <div class="space-y-4">
        <!-- ALWAYS-VISIBLE EXAM HUD & TIMER BAR -->
        <div class="${t.examHud}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-[10px] px-2.5 py-1 rounded font-black uppercase tracking-wider bg-rose-600 text-white">${levelBadgeText}</span>
              <span id="exam-answered-count" class="text-xs font-bold ${t.textMuted} font-mono">Answered: 0 / ${E.EXAM_QUESTION_COUNT}</span>
            </div>

            <div class="flex items-center gap-2">
              <div id="exam-timer-box" class="${t.examTimerNormal}">
                <span>⏱️</span>
                <span id="exam-timer-display">60:00</span>
              </div>
              <button type="button" onclick="App.confirmSubmitExam()" class="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-3.5 py-2 rounded-lg shadow transition">
                Submit Exam
              </button>
              <button type="button" onclick="App.abandonExamToDirectory()" class="${t.btnSecondary} text-xs font-semibold px-2.5 py-2 rounded-lg transition" title="Abandon Exam">
                ✕
              </button>
            </div>
          </div>

          <!-- 20-QUESTION NAVIGATOR STRIP -->
          <div id="exam-nav-grid" class="grid grid-cols-10 sm:grid-cols-20 gap-1 pt-2 border-t ${t.divider}"></div>
        </div>

        <!-- ACTIVE EXAM QUESTION CARD -->
        <div id="exam-question-card" class="${t.card} p-4 sm:p-6 rounded-2xl space-y-5 transition-colors">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b ${t.divider} pb-3">
            <div class="flex flex-wrap items-center gap-2">
              <span id="exam-level-badge" class="text-[10px] px-2 py-0.5 rounded font-bold uppercase"></span>
              <span id="exam-step-indicator" class="text-xs font-bold ${t.textAccent} uppercase tracking-wider">Question 1 of ${E.EXAM_QUESTION_COUNT}</span>
            </div>
            <span id="exam-topic-title" class="text-xs ${t.textMuted} font-medium"></span>
          </div>

          <!-- Question Prompt + Dynamic Visualiser -->
          <div id="exam-prompt-row" class="grid grid-cols-1 gap-4 items-stretch">
            <div id="exam-prompt-box" class="${t.cardSub} p-4 rounded-xl flex items-center">
              <div id="exam-question" class="text-base sm:text-lg font-semibold ${t.textBody} leading-relaxed w-full"></div>
            </div>
            <div id="exam-visualiser-slot" class="hidden"></div>
          </div>

          <!-- SCRATCHPAD SLOT (Shared whiteboard with PNG export & fullscreen) -->
          <div id="exam-scratchpad-slot"></div>

          <!-- STRUCTURED MATHLIVE EQUATION EDITOR CONTAINER (No correctness feedback during exam) -->
          <div id="exam-open-answer-container" class="${t.openInputBox}"></div>

          <!-- Previous / Next / Submit Footer -->
          <div class="flex flex-wrap justify-between items-center gap-3 pt-3 border-t ${t.divider}">
            <button type="button" id="exam-prev-btn" onclick="App.goToExamQuestion(App.getExamIndex() - 1)" class="px-4 py-2.5 ${t.btnSecondary} disabled:opacity-40 font-bold text-xs rounded-xl transition">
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

    E.mountScratchpad('exam-scratchpad-slot');
    if (window.Scratchpad) {
      Scratchpad.init(true);
      Scratchpad.clear();
    }

    renderExamQuestion();
    startExamTimer();
  }

  function getExamIndex() {
    return S.examState.currentIndex;
  }

  function formatTimer(totalSec) {
    const mins = Math.floor(Math.max(0, totalSec) / 60);
    const secs = Math.max(0, totalSec) % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function startExamTimer() {
    stopExamTimer();
    updateTimerDisplay();

    S.examState.timerId = setInterval(() => {
      if (!S.examState.active) {
        stopExamTimer();
        return;
      }
      S.examState.remainingSeconds -= 1;
      updateTimerDisplay();

      if (S.examState.remainingSeconds <= 0) {
        stopExamTimer();
        submitMockExam(true);
      }
    }, 1000);
  }

  function stopExamTimer() {
    if (S.examState.timerId) {
      clearInterval(S.examState.timerId);
      S.examState.timerId = null;
    }
  }

  function updateTimerDisplay() {
    const display = document.getElementById('exam-timer-display');
    const box = document.getElementById('exam-timer-box');
    if (!display) return;

    const t = E.getThemeTokens();
    display.innerText = formatTimer(S.examState.remainingSeconds);

    if (box) {
      if (S.examState.remainingSeconds <= 120) {
        box.className = t.examTimerCrit;
      } else if (S.examState.remainingSeconds <= 600) {
        box.className = t.examTimerWarn;
      } else {
        box.className = t.examTimerNormal;
      }
    }
  }

  function renderExamNavGrid() {
    const navGrid = document.getElementById('exam-nav-grid');
    const countEl = document.getElementById('exam-answered-count');
    if (!navGrid) return;

    const t = E.getThemeTokens();
    const answeredCount = S.examState.questions.filter(q => q.isAnswered).length;
    if (countEl) {
      countEl.innerText = `Answered: ${answeredCount} / ${E.EXAM_QUESTION_COUNT}`;
    }

    navGrid.innerHTML = S.examState.questions.map((q, idx) => {
      const isCurrent = idx === S.examState.currentIndex;
      const isAnswered = q.isAnswered;

      let btnClass = 'h-7 rounded text-[11px] font-mono font-bold transition flex items-center justify-center ';
      if (isCurrent && isAnswered) {
        btnClass += t.examNavCurrentAnswered;
      } else if (isCurrent) {
        btnClass += t.examNavCurrent;
      } else if (isAnswered) {
        btnClass += t.examNavAnswered;
      } else {
        btnClass += t.examNavIdle;
      }

      return `<button type="button" onclick="App.goToExamQuestion(${idx})" class="${btnClass}">${idx + 1}</button>`;
    }).join('');
  }

  function captureCurrentExamDraft(showSavedToast = false) {
    if (!S.examState.active) return;
    const idx = S.examState.currentIndex;
    const q = S.examState.questions[idx];
    if (!q || !q.answerSpec) return;

    const spec = q.answerSpec;
    if (spec.type === 'single_numeric') {
      const inp = document.getElementById('exam-ans-val');
      const pref = document.getElementById('exam-ans-prefix');
      if (inp && pref) {
        const latex = E.MathInputComponent.getLatex(inp);
        const mathJson = E.MathInputComponent.getMathJson(inp, latex);
        q.userDraft = { latex, mathJson, rawText: latex, prefixVal: pref.value };
      }
    } else if (spec.type === 'multi_numeric') {
      const parts = spec.parts.map((_, pIdx) => {
        const inp = document.getElementById(`exam-ans-part-${pIdx}`);
        const pref = document.getElementById(`exam-ans-part-prefix-${pIdx}`);
        const latex = inp ? E.MathInputComponent.getLatex(inp) : '';
        const mathJson = inp ? E.MathInputComponent.getMathJson(inp, latex) : null;
        return { latex, mathJson, rawText: latex, prefixVal: pref ? pref.value : '1' };
      });
      q.userDraft = { parts };
    } else if (spec.type === 'polar_complex') {
      const magInp = document.getElementById('exam-ans-mag');
      const magPref = document.getElementById('exam-ans-mag-prefix');
      const angInp = document.getElementById('exam-ans-ang');
      const magLatex = magInp ? E.MathInputComponent.getLatex(magInp) : '';
      const magMathJson = magInp ? E.MathInputComponent.getMathJson(magInp, magLatex) : null;
      const angleLatex = angInp ? E.MathInputComponent.getLatex(angInp) : '';
      const angleMathJson = angInp ? E.MathInputComponent.getMathJson(angInp, angleLatex) : null;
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
        const latex = E.MathInputComponent.getLatex(txtInp);
        const mathJson = E.MathInputComponent.getMathJson(txtInp, latex);
        q.userDraft = { latex, mathJson, rawText: latex };
      }
    }

    const evalRes = E.evaluateOpenSubmission(spec, 'exam-ans');
    if (evalRes.valid) {
      q.isAnswered = true;
      q.isCorrect = evalRes.isCorrect;
      q.userAnswerDisplay = evalRes.userAnswerDisplay;
      // Smart mistake diagnostics: computed now so the review can show it.
      q.diagnosis = evalRes.isCorrect ? null : E.diagnoseMistake(evalRes.diagnosisInput);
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
      q.diagnosis = null;
    }

    renderExamNavGrid();
  }

  function saveExamOpenAnswer() {
    captureCurrentExamDraft(true);
  }

  function goToExamQuestion(targetIdx) {
    if (!S.examState.active) return;
    if (targetIdx < 0 || targetIdx >= S.examState.questions.length) return;

    captureCurrentExamDraft(false);
    E.MathInputComponent.hideKeyboardIfOpen();

    if (window.Scratchpad && typeof Scratchpad.getStrokes === 'function') {
      S.examState.scratchpadStrokes[S.examState.currentIndex] = Scratchpad.getStrokes();
    }

    S.examState.currentIndex = targetIdx;
    renderExamQuestion();
  }

  function renderExamQuestion() {
    const idx = S.examState.currentIndex;
    const q = S.examState.questions[idx];
    if (!q) return;

    const t = E.getThemeTokens();
    E.mountScratchpad('exam-scratchpad-slot');

    const card = document.getElementById('exam-question-card');
    if (card) {
      card.className = `${t.card} p-4 sm:p-6 rounded-2xl space-y-5 transition-colors`;
    }

    const levelBadge = document.getElementById('exam-level-badge');
    if (levelBadge) {
      levelBadge.className = `text-[10px] px-2 py-0.5 rounded font-bold uppercase ${q.badgeClass}`;
      levelBadge.innerText = q.levelLabel;
    }

    const stepEl = document.getElementById('exam-step-indicator');
    if (stepEl) {
      stepEl.className = `text-xs font-bold ${t.textAccent} uppercase tracking-wider`;
      stepEl.innerText = `Question ${idx + 1} of ${E.EXAM_QUESTION_COUNT}`;
    }

    const topicEl = document.getElementById('exam-topic-title');
    if (topicEl) {
      topicEl.className = `text-xs ${t.textMuted} font-medium`;
      topicEl.innerText = q.topicTitle;
    }

    const qEl = document.getElementById('exam-question');
    if (qEl) {
      qEl.className = `text-base sm:text-lg font-semibold ${t.textBody} leading-relaxed w-full`;
      qEl.innerHTML = q.question;
    }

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
        examPromptBox.className = `lg:col-span-7 ${t.cardSub} p-4 rounded-xl flex items-center`;
        examVisSlot.className = 'lg:col-span-5';
      } else {
        examPromptRow.className = 'grid grid-cols-1 gap-4 items-stretch';
        examPromptBox.className = `${t.cardSub} p-4 rounded-xl flex items-center`;
        examVisSlot.className = 'hidden';
      }
    }

    // Render Open Answer MathLive Input (NO correctness feedback during exam)
    const openAnsBox = document.getElementById('exam-open-answer-container');
    if (openAnsBox) {
      openAnsBox.className = t.openInputBox;
      const defaultFieldId = getDefaultFieldIdForSpec('exam-ans', q.answerSpec);
      openAnsBox.innerHTML = E.buildOpenInputHTML(q.answerSpec, 'exam-ans', q.userDraft, true);
      E.MathInputComponent.bindFields(openAnsBox, 'exam-ans', defaultFieldId, true);
    }

    if (window.Scratchpad && typeof Scratchpad.setStrokes === 'function') {
      Scratchpad.setStrokes(S.examState.scratchpadStrokes[idx] || []);
    }

    const prevBtn = document.getElementById('exam-prev-btn');
    const nextBtn = document.getElementById('exam-next-btn');
    const finishBtn = document.getElementById('exam-finish-btn');

    if (prevBtn) {
      prevBtn.className = `px-4 py-2.5 ${t.btnSecondary} disabled:opacity-40 font-bold text-xs rounded-xl transition`;
      prevBtn.disabled = idx === 0;
    }
    if (idx === E.EXAM_QUESTION_COUNT - 1) {
      nextBtn?.classList.add('hidden');
      finishBtn?.classList.remove('hidden');
    } else {
      nextBtn?.classList.remove('hidden');
      finishBtn?.classList.add('hidden');
    }

    renderExamNavGrid();

    const examContainer = document.getElementById('view-exam');
    if (examContainer) E.renderMath(examContainer);
  }

  function getDefaultFieldIdForSpec(prefixId, spec) {
    if (!spec) return `${prefixId}-val`;
    if (spec.type === 'single_numeric') return `${prefixId}-val`;
    if (spec.type === 'multi_numeric') return `${prefixId}-part-0`;
    if (spec.type === 'polar_complex') return `${prefixId}-mag`;
    return `${prefixId}-text`;
  }

  function confirmSubmitExam() {
    if (!S.examState.active) return;
    captureCurrentExamDraft(false);
    const unanswered = S.examState.questions.filter(q => !q.isAnswered).length;
    const msg = unanswered > 0
      ? `You still have ${unanswered} unanswered question${unanswered === 1 ? '' : 's'}.\n\nSubmit your Mock Exam now for grading?`
      : `All ${E.EXAM_QUESTION_COUNT} questions answered.\n\nSubmit your Mock Exam now for grading?`;

    if (window.confirm(msg)) {
      submitMockExam(false);
    }
  }

  function abandonExamToDirectory() {
    E.showTopicList();
  }

  function submitMockExam(isAutoSubmit = false) {
    if (S.examState.active) {
      captureCurrentExamDraft(false);
    }
    stopExamTimer();
    S.examState.active = false;
    E.setExamHeaderLockUI(false);
    E.MathInputComponent.hideKeyboardIfOpen();

    if (window.Scratchpad && typeof Scratchpad.exitFullScreenIfActive === 'function') {
      Scratchpad.exitFullScreenIfActive();
    }
    E.mountScratchpad('practice-scratchpad-slot');

    const t = E.getThemeTokens();
    const light = E.isLightTheme();

    const timeTakenSec = Math.max(1, E.EXAM_DURATION_SEC - Math.max(0, S.examState.remainingSeconds));
    const minsTaken = Math.floor(timeTakenSec / 60);
    const secsTaken = timeTakenSec % 60;

    let totalCorrect = 0;
    let totalAttemptedInExam = 0;
    const moduleMap = {};

    S.examState.questions.forEach((q) => {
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
        S.state.totalAttempted += 1;
        if (isCorrect) S.state.totalCorrect += 1;
        E.recordTopicAttempt(q.topicId, isCorrect);
        if (!isCorrect && q.diagnosis && q.diagnosis.code && typeof E.recordMistakeDiagnosis === 'function') {
          E.recordMistakeDiagnosis(q.topicId, q.diagnosis.code);
        }
      }
    });

    E.updateScoreDisplay();

    const pct = Math.round((totalCorrect / E.EXAM_QUESTION_COUNT) * 100);
    let gradeLabel = 'Refer (<50%)';
    let gradeColor = light
      ? 'text-rose-700 border-rose-300 bg-rose-50'
      : 'text-rose-400 border-rose-500/40 bg-rose-950/40';
    if (pct >= 80) {
      gradeLabel = 'Distinction (≥80%)';
      gradeColor = light
        ? 'text-emerald-700 border-emerald-300 bg-emerald-50'
        : 'text-emerald-400 border-emerald-500/40 bg-emerald-950/40';
    } else if (pct >= 65) {
      gradeLabel = 'Merit (65–79%)';
      gradeColor = light
        ? 'text-sky-700 border-sky-300 bg-sky-50'
        : 'text-sky-400 border-sky-500/40 bg-sky-950/40';
    } else if (pct >= 50) {
      gradeLabel = 'Pass (50–64%)';
      gradeColor = light
        ? 'text-amber-800 border-amber-300 bg-amber-50'
        : 'text-amber-300 border-amber-500/40 bg-amber-950/40';
    }

    const moduleBreakdown = Object.values(moduleMap)
      .map(m => ({ ...m, pct: Math.round((m.correct / m.total) * 100) }))
      .sort((a, b) => a.pct - b.pct);

    const weakestModules = moduleBreakdown.filter(m => m.pct < 70);

    const container = document.getElementById('view-exam');
    if (!container) return;
    container.classList.remove('hidden');

    const weakCalloutBox = light
      ? 'bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-2.5'
      : 'bg-rose-950/30 border border-rose-500/40 rounded-xl p-4 space-y-2.5';

    const strongCalloutBox = light
      ? 'bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-800 font-semibold'
      : 'bg-emerald-950/30 border border-emerald-500/40 rounded-xl p-3.5 text-xs text-emerald-300 font-semibold';

    container.innerHTML = `
      <div class="space-y-6">
        <!-- RESULTS SUMMARY HEADER -->
        <div class="${t.card} rounded-2xl p-5 sm:p-7 space-y-5">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b ${t.divider} pb-4">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[10px] px-2.5 py-0.5 rounded font-bold uppercase tracking-wider border ${gradeColor}">${gradeLabel}</span>
                ${isAutoSubmit ? `<span class="text-[10px] px-2 py-0.5 rounded font-bold ${light ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'}">⏱️ Auto-Submitted at 00:00</span>` : ''}
              </div>
              <h2 class="text-xl sm:text-2xl font-black ${t.textHeading}">📊 Mock Exam Results & Diagnostic Breakdown</h2>
              <p class="text-xs ${t.textMuted}">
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
              <button type="button" onclick="App.showTopicList()" class="px-4 py-2.5 ${t.btnSecondary} font-bold text-xs rounded-xl transition">
                📚 Curriculum
              </button>
            </div>
          </div>

          <!-- TOP SCORE METRICS -->
          <div class="grid grid-cols-3 gap-3 text-center">
            <div class="${t.metricBox}">
              <div class="text-xl sm:text-3xl font-black ${t.textHeading}">${totalCorrect} / ${E.EXAM_QUESTION_COUNT}</div>
              <div class="text-[11px] ${t.textSubtle} mt-0.5">Total Score</div>
            </div>
            <div class="${t.metricBox}">
              <div class="text-xl sm:text-3xl font-black ${pct >= 50 ? (light ? 'text-emerald-600' : 'text-emerald-400') : (light ? 'text-rose-600' : 'text-rose-400')}">${pct}%</div>
              <div class="text-[11px] ${t.textSubtle} mt-0.5">Percentage</div>
            </div>
            <div class="${t.metricBox}">
              <div class="text-xl sm:text-3xl font-black ${t.textAccent}">${minsTaken}m ${String(secsTaken).padStart(2, '0')}s</div>
              <div class="text-[11px] ${t.textSubtle} mt-0.5">Time Taken</div>
            </div>
          </div>

          <!-- WEAKEST MODULES CALLOUT -->
          ${weakestModules.length > 0 ? `
            <div class="${weakCalloutBox}">
              <div class="text-xs font-extrabold uppercase tracking-wider ${light ? 'text-rose-700' : 'text-rose-300'} flex items-center gap-1.5">
                <span>⚠️</span>
                <span>Weakest Modules (Priority Revision Areas)</span>
              </div>
              <div class="flex flex-wrap gap-2">
                ${weakestModules.map(wm => `
                  <button type="button" onclick="App.selectTopicById('${wm.sampleTopicId}', true)" class="text-left ${t.cardSub} hover:border-rose-400 rounded-lg px-3 py-2 text-xs transition">
                    <span class="font-bold ${t.textHeading}">${wm.moduleId}: ${wm.moduleTitle.replace(/^Module \d+:\s*/, '')}</span>
                    <span class="ml-1.5 font-mono font-bold ${light ? 'text-rose-600' : 'text-rose-400'}">(${wm.correct}/${wm.total} • ${wm.pct}%)</span>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : `
            <div class="${strongCalloutBox}">
              🎉 Strong performance across all tested modules (≥70% in every module).
            </div>
          `}

          <!-- PER-MODULE BREAKDOWN -->
          <div class="space-y-2.5">
            <h3 class="text-xs font-extrabold uppercase tracking-wider ${t.textMuted}">Per-Module Performance Breakdown</h3>
            <div class="grid gap-2.5 sm:grid-cols-2">
              ${moduleBreakdown.map(m => {
                const barColor = m.pct >= 80 ? 'bg-emerald-500' : (m.pct >= 50 ? 'bg-amber-500' : 'bg-rose-500');
                return `
                  <div class="${t.cardSub} rounded-xl p-3 space-y-2">
                    <div class="flex justify-between items-center gap-2 text-xs">
                      <span class="font-bold ${t.textBody} truncate">${m.moduleId}: ${m.moduleTitle.replace(/^Module \d+:\s*/, '')}</span>
                      <span class="font-mono font-bold ${t.textMuted} shrink-0">${m.correct}/${m.total} (${m.pct}%)</span>
                    </div>
                    <div class="${t.masteryTrack}">
                      <div class="h-full ${barColor} rounded-full" style="width: ${m.pct}%"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- PER-QUESTION FULL REVIEW -->
        <div class="${t.card} rounded-2xl p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b ${t.divider} pb-3">
            <h3 class="text-sm font-extrabold uppercase tracking-wider ${t.textBody}">Full Per-Question Review & Worked Explanations</h3>
            <div class="flex gap-1.5 text-xs">
              <button type="button" onclick="App.filterExamReview('all')" id="rev-filter-all" class="px-2.5 py-1 rounded-lg font-bold bg-indigo-600 text-white">All (${E.EXAM_QUESTION_COUNT})</button>
              <button type="button" onclick="App.filterExamReview('wrong')" id="rev-filter-wrong" class="px-2.5 py-1 rounded-lg font-bold ${t.btnSecondary}">Missed / Blank (${E.EXAM_QUESTION_COUNT - totalCorrect})</button>
              <button type="button" onclick="App.filterExamReview('correct')" id="rev-filter-correct" class="px-2.5 py-1 rounded-lg font-bold ${t.btnSecondary}">Correct (${totalCorrect})</button>
            </div>
          </div>

          <div id="exam-review-list" class="space-y-4">
            ${S.examState.questions.map((q, idx) => {
              const wasAnswered = Boolean(q.isAnswered);
              const isCorrect = wasAnswered && Boolean(q.isCorrect);
              const correctDisplay = q.answerSpec ? q.answerSpec.correctDisplay : '';

              const statusTag = isCorrect
                ? `<span class="text-[10px] px-2.5 py-0.5 rounded font-bold ${light ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'}">✓ Correct</span>`
                : (wasAnswered
                    ? `<span class="text-[10px] px-2.5 py-0.5 rounded font-bold ${light ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'}">✗ Incorrect</span>`
                    : `<span class="text-[10px] px-2.5 py-0.5 rounded font-bold ${light ? 'bg-slate-200 text-slate-700 border border-slate-300' : 'bg-slate-800 text-slate-300 border border-slate-600'}">— Unanswered</span>`);

              const reviewStatusAttr = isCorrect ? 'correct' : 'wrong';
              const userBoxClass = isCorrect
                ? t.reviewUserCorrect
                : (wasAnswered ? t.reviewUserWrong : t.reviewUserBlank);

              return `
                <div data-review-status="${reviewStatusAttr}" class="${isCorrect ? t.reviewCardCorrect : t.reviewCardWrong}">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-mono text-xs font-black ${t.textAccent}">Q${idx + 1}</span>
                      <span class="text-[10px] px-2 py-0.5 rounded font-bold uppercase ${q.badgeClass}">${q.moduleId} • Topic ${q.topicId}</span>
                      <span class="text-xs ${t.textSubtle}">${q.topicTitle.replace(/^[0-9.]+\s*/, '')}</span>
                    </div>
                    ${statusTag}
                  </div>

                  <div class="text-sm font-semibold ${t.textBody} leading-relaxed">${q.question}</div>

                  <div class="grid gap-2 sm:grid-cols-2 text-xs">
                    <div class="${userBoxClass}">
                      <div class="font-bold uppercase text-[10px] opacity-80 mb-1">Your Answer:</div>
                      <div>${wasAnswered ? q.userAnswerDisplay : 'No answer entered'}</div>
                    </div>
                    <div class="${t.reviewAnswerBox}">
                      <div class="font-bold uppercase text-[10px] opacity-80 mb-1">Correct Answer:</div>
                      <div>${correctDisplay}</div>
                    </div>
                  </div>

                  ${(!isCorrect && wasAnswered && q.diagnosis && q.diagnosis.message) ? `
                  <div class="mt-2 p-3 rounded-lg border text-xs ${light ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-amber-950/40 border-amber-500/40 text-amber-200'}">
                    <span class="font-bold">💡 What might have gone wrong:</span> ${q.diagnosis.message}
                  </div>` : ''}

                  <div class="${t.reviewSolutionBox}">
                    <div class="text-[10px] font-bold uppercase tracking-wider ${light ? 'text-amber-700' : 'text-amber-400'}">Worked Solution:</div>
                    ${q.explanation}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    E.renderMath(container);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function filterExamReview(filterType) {
    const t = E.getThemeTokens();
    ['all', 'wrong', 'correct'].forEach(code => {
      const btn = document.getElementById(`rev-filter-${code}`);
      if (!btn) return;
      btn.className = (code === filterType)
        ? 'px-2.5 py-1 rounded-lg font-bold bg-indigo-600 text-white'
        : `px-2.5 py-1 rounded-lg font-bold ${t.btnSecondary}`;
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

  // Register public functions on the shared namespace.
  E.showMockExamSetup = showMockExamSetup;
  E.selectExamLevel = selectExamLevel;
  E.buildExamQuestions = buildExamQuestions;
  E.startMockExam = startMockExam;
  E.getExamIndex = getExamIndex;
  E.formatTimer = formatTimer;
  E.startExamTimer = startExamTimer;
  E.stopExamTimer = stopExamTimer;
  E.updateTimerDisplay = updateTimerDisplay;
  E.renderExamNavGrid = renderExamNavGrid;
  E.captureCurrentExamDraft = captureCurrentExamDraft;
  E.saveExamOpenAnswer = saveExamOpenAnswer;
  E.goToExamQuestion = goToExamQuestion;
  E.renderExamQuestion = renderExamQuestion;
  E.getDefaultFieldIdForSpec = getDefaultFieldIdForSpec;
  E.confirmSubmitExam = confirmSubmitExam;
  E.abandonExamToDirectory = abandonExamToDirectory;
  E.submitMockExam = submitMockExam;
  E.filterExamReview = filterExamReview;
})(window.EngMaths);
