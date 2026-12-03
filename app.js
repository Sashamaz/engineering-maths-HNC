/**
 * app.js - Main Application Controller
 * Features:
 *  - Clean Light Theme (Default) & Classic Dark Theme (Switchable with live DOM sync & migration from legacy 'module' theme)
 *  - Dedicated Interactive Mathematical Answer Input System (MathLive <math-field> + Multi-Tab Virtual Keyboard + Fallback)
 *  - Safe Recursive-Descent Numeric Expression Evaluator (fractions, powers, sci-notation, % = ÷100, roots; no eval)
 *  - Four Open Answer Shapes: Single Numeric, Multi-Part Numeric, Polar/Complex, Formula/Text
 *  - Dynamic Mastery Bars, Spaced Learning, Timed HNC Mock Exam Mode & SVG Visualiser Integration
 */
const App = (function () {
  function normalizeThemeState(rawState) {
    const s = rawState || {};
    if (!s.theme || s.theme === 'module' || (s.theme !== 'light' && s.theme !== 'classic')) {
      s.theme = 'light';
      try {
        StorageModule.saveState(s);
      } catch (_) {}
    }
    return s;
  }

  let state = normalizeThemeState(StorageModule.loadState());
  let quizQuestions = [];
  let currentQuizIndex = 0;
  let roundScore = 0;
  let quizMode = 'topic'; // 'topic' | 'spaced'
  let currentQuestionAnswered = false;
  let progressStatusNotice = null; // { type: 'success' | 'error', text: string }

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
  // CENTRALIZED THEME SYSTEM: LIGHT (DEFAULT) & CLASSIC DARK
  // =========================================================================
  function isLightTheme() {
    return (state.theme || 'light') === 'light';
  }

  function getThemeTokens() {
    if (isLightTheme()) {
      return {
        card: 'bg-white border border-slate-200 shadow-sm',
        cardSub: 'bg-slate-50 border border-slate-200',
        cardSubAlt: 'bg-slate-100/80 border border-slate-200',
        moduleNormalCard: 'bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm transition-colors',
        moduleLastCard: 'bg-indigo-50/85 border-2 border-indigo-500 rounded-2xl p-5 space-y-4 shadow-md transition-colors',
        lastWorkedBadge: 'text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-indigo-600 text-white inline-flex items-center gap-1 shadow-xs',
        topicCard: 'bg-slate-50 hover:bg-white border border-slate-200 hover:border-indigo-500 p-4 rounded-xl cursor-pointer transition flex flex-col justify-between group space-y-3 shadow-2xs',
        topicActiveRing: 'ring-2 ring-indigo-500/50 bg-indigo-50/40',
        textHeading: 'text-slate-900',
        textBody: 'text-slate-800',
        textMuted: 'text-slate-600',
        textSubtle: 'text-slate-500',
        textAccent: 'text-indigo-600',
        divider: 'border-slate-200',
        btnSecondary: 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300',
        btnSubtle: 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200',
        selectClass: 'bg-slate-50 border border-slate-300 text-xs text-indigo-700 font-semibold rounded-lg px-3 py-2 w-full',
        prefixSelectClass: 'bg-white border border-slate-300 focus:border-indigo-500 focus:outline-none rounded-xl px-3 py-2.5 text-xs sm:text-sm font-mono font-bold text-indigo-700 shrink-0',
        fallbackInputClass: 'w-full bg-white border border-slate-300 focus:border-indigo-500 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm sm:text-base font-mono text-slate-900',
        openInputBox: 'bg-slate-50 p-4 sm:p-5 rounded-xl border border-indigo-200 space-y-3.5',
        openSubBox: 'bg-white border border-slate-200 rounded-xl p-3 space-y-2',
        step1: 'bg-indigo-50/60 p-5 rounded-xl border-l-4 border-indigo-600 border border-indigo-200 space-y-2',
        step2: 'bg-sky-50/60 p-5 rounded-xl border-l-4 border-sky-600 border border-sky-200 space-y-2',
        step3: 'chalkboard p-5 rounded-xl border-l-4 border-amber-500 space-y-3',
        step4: 'bg-emerald-50/60 p-5 rounded-xl border-l-4 border-emerald-600 border border-emerald-200 space-y-2',
        stepText: 'text-sm text-slate-800 leading-relaxed pt-1',
        unitBanner: 'bg-amber-50 border border-amber-300 p-3.5 rounded-xl text-amber-950 text-xs flex items-start gap-2.5',
        explanationBox: 'p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3',
        explanationBody: 'text-xs sm:text-sm text-slate-800 space-y-2 leading-relaxed pt-1',
        metricBox: 'bg-slate-50 p-3 rounded-xl border border-slate-200',
        examHud: 'bg-white border border-rose-300 rounded-2xl p-3.5 sm:p-4 shadow-md sticky top-[68px] z-30 space-y-3',
        examTimerNormal: 'bg-amber-50 border border-amber-300 px-3 py-1.5 rounded-lg font-mono text-sm sm:text-base font-black text-amber-800 flex items-center gap-1.5',
        examTimerWarn: 'bg-amber-100 border border-amber-400 px-3 py-1.5 rounded-lg font-mono text-sm sm:text-base font-black text-amber-900 flex items-center gap-1.5',
        examTimerCrit: 'bg-red-100 border border-red-400 px-3 py-1.5 rounded-lg font-mono text-sm sm:text-base font-black text-red-800 flex items-center gap-1.5 animate-pulse',
        examNavIdle: 'bg-slate-100 text-slate-600 border border-slate-300 hover:border-indigo-400',
        examNavAnswered: 'bg-indigo-100 text-indigo-800 border border-indigo-300 hover:bg-indigo-200',
        examNavCurrent: 'bg-slate-800 text-white ring-2 ring-indigo-500',
        examNavCurrentAnswered: 'bg-indigo-600 text-white ring-2 ring-indigo-300 shadow',
        examOptSelected: 'border-2 border-indigo-600 bg-indigo-50 transition space-y-1.5 shadow-sm',
        examOptUnselected: 'border border-slate-200 bg-slate-50 hover:border-indigo-300 transition space-y-1.5',
        summaryCard: 'bg-slate-50 p-6 rounded-xl border border-indigo-200 text-center space-y-4',
        summaryCardSpaced: 'bg-slate-50 p-6 rounded-xl border border-emerald-300 text-center space-y-4',
        reviewCardCorrect: 'bg-slate-50 border border-emerald-300 rounded-xl p-4 sm:p-5 space-y-3',
        reviewCardWrong: 'bg-slate-50 border border-rose-300 rounded-xl p-4 sm:p-5 space-y-3',
        reviewUserCorrect: 'p-3 rounded-lg border bg-emerald-50 border-emerald-300 text-emerald-900',
        reviewUserWrong: 'p-3 rounded-lg border bg-rose-50 border-rose-300 text-rose-900',
        reviewUserBlank: 'p-3 rounded-lg border bg-white border-slate-200 text-slate-500',
        reviewAnswerBox: 'p-3 rounded-lg border bg-emerald-50/80 border-emerald-300 text-emerald-900',
        reviewSolutionBox: 'bg-white border border-slate-200 rounded-lg p-3.5 text-xs sm:text-sm text-slate-800 space-y-1.5 leading-relaxed',
        masteryTrack: 'w-full h-1.5 bg-slate-200 rounded-full overflow-hidden border border-slate-300/70',
        masteryPctText: 'font-mono text-slate-700',
        masteryDueBadge: 'ml-1.5 text-[9px] bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.2 rounded font-bold uppercase'
      };
    }

    // Classic Dark Theme
    return {
      card: 'bg-[#1b2637] border border-slate-700 shadow-lg',
      cardSub: 'bg-slate-900/90 border border-slate-700/80',
      cardSubAlt: 'bg-slate-950 border border-slate-800',
      moduleNormalCard: 'bg-[#1b2637] border border-slate-700 rounded-2xl p-5 space-y-4 shadow-md transition-colors',
      moduleLastCard: 'bg-[#283852] border-2 border-indigo-400/80 rounded-2xl p-5 space-y-4 shadow-xl transition-colors',
      lastWorkedBadge: 'text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-white/15 text-white border border-white/25 inline-flex items-center gap-1 shadow-sm',
      topicCard: 'bg-slate-900/90 hover:bg-slate-900 border border-slate-700/80 hover:border-indigo-500 p-4 rounded-xl cursor-pointer transition flex flex-col justify-between group space-y-3',
      topicActiveRing: 'ring-1 ring-white/30',
      textHeading: 'text-white',
      textBody: 'text-slate-100',
      textMuted: 'text-slate-300',
      textSubtle: 'text-slate-400',
      textAccent: 'text-indigo-400',
      divider: 'border-slate-700/80',
      btnSecondary: 'bg-slate-900 hover:bg-slate-700 text-slate-300 border border-slate-700',
      btnSubtle: 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700',
      selectClass: 'bg-slate-900 border border-slate-700 text-xs text-indigo-300 font-semibold rounded-lg px-3 py-2 w-full',
      prefixSelectClass: 'bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-xl px-3 py-2.5 text-xs sm:text-sm font-mono font-bold text-indigo-300 shrink-0',
      fallbackInputClass: 'w-full bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm sm:text-base font-mono text-white',
      openInputBox: 'bg-slate-900/95 p-4 sm:p-5 rounded-xl border border-indigo-500/40 space-y-3.5',
      openSubBox: 'bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2',
      step1: 'bg-slate-900/90 p-5 rounded-xl border-l-4 border-indigo-500 border border-slate-700/80 space-y-2',
      step2: 'bg-slate-900/90 p-5 rounded-xl border-l-4 border-sky-500 border border-slate-700/80 space-y-2',
      step3: 'chalkboard p-5 rounded-xl border-l-4 border-amber-400 space-y-3',
      step4: 'bg-emerald-950/30 p-5 rounded-xl border-l-4 border-emerald-500 border border-emerald-700/40 space-y-2',
      stepText: 'text-sm text-slate-200 leading-relaxed pt-1',
      unitBanner: 'bg-amber-950/50 border border-amber-500/40 p-3.5 rounded-xl text-amber-200 text-xs flex items-start gap-2.5',
      explanationBox: 'p-4 sm:p-5 rounded-xl bg-slate-900 border border-slate-700 space-y-3',
      explanationBody: 'text-xs sm:text-sm text-slate-200 space-y-2 leading-relaxed pt-1',
      metricBox: 'bg-slate-900/90 p-3 rounded-xl border border-slate-800',
      examHud: 'bg-[#1b2637] border border-rose-500/40 rounded-2xl p-3.5 sm:p-4 shadow-xl sticky top-[68px] z-30 space-y-3',
      examTimerNormal: 'bg-slate-950 border border-slate-700 px-3 py-1.5 rounded-lg font-mono text-sm sm:text-base font-black text-amber-300 flex items-center gap-1.5',
      examTimerWarn: 'bg-amber-950/80 border border-amber-500/60 px-3 py-1.5 rounded-lg font-mono text-sm sm:text-base font-black text-amber-300 flex items-center gap-1.5',
      examTimerCrit: 'bg-red-950 border border-red-500 px-3 py-1.5 rounded-lg font-mono text-sm sm:text-base font-black text-red-300 flex items-center gap-1.5 animate-pulse',
      examNavIdle: 'bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-600',
      examNavAnswered: 'bg-indigo-950/90 text-indigo-200 border border-indigo-500/60 hover:bg-indigo-900',
      examNavCurrent: 'bg-slate-800 text-white ring-2 ring-indigo-400',
      examNavCurrentAnswered: 'bg-indigo-600 text-white ring-2 ring-white shadow',
      examOptSelected: 'border-2 border-indigo-400 bg-indigo-950/40 transition space-y-1.5 shadow-md',
      examOptUnselected: 'border border-slate-700 bg-slate-900/90 hover:border-slate-500 transition space-y-1.5',
      summaryCard: 'bg-slate-900 p-6 rounded-xl border border-indigo-500/50 text-center space-y-4',
      summaryCardSpaced: 'bg-slate-900 p-6 rounded-xl border border-emerald-500/50 text-center space-y-4',
      reviewCardCorrect: 'bg-slate-900/95 border border-emerald-500/30 rounded-xl p-4 sm:p-5 space-y-3',
      reviewCardWrong: 'bg-slate-900/95 border border-rose-500/40 rounded-xl p-4 sm:p-5 space-y-3',
      reviewUserCorrect: 'p-3 rounded-lg border bg-emerald-950/40 border-emerald-500/40 text-emerald-200',
      reviewUserWrong: 'p-3 rounded-lg border bg-rose-950/40 border-rose-500/40 text-rose-200',
      reviewUserBlank: 'p-3 rounded-lg border bg-slate-950 border-slate-800 text-slate-400',
      reviewAnswerBox: 'p-3 rounded-lg border bg-emerald-950/30 border-emerald-500/40 text-emerald-200',
      reviewSolutionBox: 'bg-slate-950/90 border border-slate-800 rounded-lg p-3.5 text-xs sm:text-sm text-slate-200 space-y-1.5 leading-relaxed',
      masteryTrack: 'w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800',
      masteryPctText: 'font-mono text-slate-300',
      masteryDueBadge: 'ml-1.5 text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.2 rounded font-bold uppercase'
    };
  }

  function applyStaticShellTheme() {
    const light = isLightTheme();
    document.documentElement.dataset.theme = light ? 'light' : 'classic';

    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) {
      metaTheme.setAttribute('content', light ? '#f1f5f9' : '#0f172a');
    }

    // Header
    const header = document.getElementById('app-header');
    if (header) {
      header.className = light
        ? 'bg-white/95 backdrop-blur border-b border-slate-200 p-3 sm:p-4 sticky top-0 z-50 shadow-sm transition-colors'
        : 'bg-slate-900 border-b border-slate-800 p-3 sm:p-4 sticky top-0 z-50 shadow-lg transition-colors';
    }

    const hTitle = document.getElementById('header-title');
    if (hTitle) {
      hTitle.className = light
        ? 'font-bold text-sm sm:text-lg leading-tight text-slate-900'
        : 'font-bold text-sm sm:text-lg leading-tight text-slate-100';
    }

    const hSub = document.getElementById('header-subtitle');
    if (hSub) {
      hSub.className = light
        ? 'text-[11px] sm:text-xs text-indigo-600 font-medium'
        : 'text-[11px] sm:text-xs text-indigo-400 font-medium';
    }

    const spacedNav = document.getElementById('btn-spaced-nav');
    if (spacedNav) {
      const isLocked = examState.active;
      spacedNav.className = light
        ? `bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition relative${isLocked ? ' opacity-50' : ''}`
        : `bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition relative${isLocked ? ' opacity-50' : ''}`;
    }

    const progressNav = document.getElementById('btn-progress-nav');
    if (progressNav) {
      const isLocked = examState.active;
      progressNav.className = light
        ? `bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition${isLocked ? ' opacity-50' : ''}`
        : `bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/30 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition${isLocked ? ' opacity-50' : ''}`;
    }

    if (!examState.active) {
      const examNav = document.getElementById('btn-mock-exam');
      if (examNav) {
        examNav.className = light
          ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition'
          : 'bg-slate-800 hover:bg-slate-700 text-rose-300 border border-rose-500/30 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition';
      }
    }

    const formNav = document.getElementById('btn-formulas-nav');
    if (formNav) {
      formNav.className = light
        ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1 transition'
        : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1 transition';
    }

    const unitsNav = document.getElementById('btn-units-nav');
    if (unitsNav) {
      unitsNav.className = light
        ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1 transition'
        : 'bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-indigo-500/30 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1 transition';
    }

    const scorePill = document.getElementById('header-score-pill');
    if (scorePill) {
      scorePill.className = light
        ? 'bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs flex items-center space-x-1'
        : 'bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs flex items-center space-x-1';
    }

    const scoreDisp = document.getElementById('score-display');
    if (scoreDisp) {
      scoreDisp.className = light ? 'text-emerald-600 font-bold' : 'text-emerald-400 font-bold';
    }

    // Directory Hero Card
    const dirCard = document.getElementById('directory-hero-card');
    if (dirCard) {
      dirCard.className = light
        ? 'bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 transition-colors'
        : 'bg-slate-800/70 p-5 sm:p-6 rounded-2xl border border-slate-700 space-y-4 transition-colors';
    }

    const dirTitle = document.getElementById('directory-hero-title');
    if (dirTitle) {
      dirTitle.className = light
        ? 'text-xl sm:text-2xl font-extrabold text-slate-900'
        : 'text-xl sm:text-2xl font-extrabold text-white';
    }

    const dirDesc = document.getElementById('directory-hero-desc');
    if (dirDesc) {
      dirDesc.className = light
        ? 'text-slate-600 text-xs sm:text-sm mt-1'
        : 'text-slate-300 text-xs sm:text-sm mt-1';
    }

    const dirBtnExam = document.getElementById('dir-btn-exam');
    if (dirBtnExam) {
      dirBtnExam.className = light
        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold px-3.5 py-2.5 rounded-xl transition'
        : 'bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 text-xs font-bold px-3.5 py-2.5 rounded-xl transition';
    }

    const dirBtnSpaced = document.getElementById('dir-btn-spaced');
    if (dirBtnSpaced) {
      dirBtnSpaced.className = light
        ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold px-3.5 py-2.5 rounded-xl transition'
        : 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-bold px-3.5 py-2.5 rounded-xl transition';
    }

    const dirFilterBar = document.getElementById('directory-filter-bar');
    if (dirFilterBar) {
      dirFilterBar.className = light
        ? 'flex flex-wrap gap-2 pt-3 border-t border-slate-200'
        : 'flex flex-wrap gap-2 pt-2 border-t border-slate-700/80';
    }

    // Lesson Top Bar Controls
    const backBtn = document.getElementById('btn-back-modules');
    if (backBtn) {
      backBtn.className = light
        ? 'shrink-0 text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold transition'
        : 'shrink-0 text-slate-300 hover:text-white bg-slate-900 px-3 py-2 rounded-lg border border-slate-700 text-xs font-semibold transition';
    }

    const quickSelect = document.getElementById('quick-topic-select');
    if (quickSelect) {
      quickSelect.className = light
        ? 'bg-slate-50 border border-slate-300 text-xs text-indigo-700 font-semibold rounded-lg px-3 py-2 w-full'
        : 'bg-slate-900 border border-slate-700 text-xs text-indigo-300 font-semibold rounded-lg px-3 py-2 w-full';
    }

    // Practice Card Static Chrome
    const quizHeaderDiv = document.getElementById('quiz-header-divider');
    if (quizHeaderDiv) {
      quizHeaderDiv.className = light
        ? 'flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3'
        : 'flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-700 pb-3';
    }

    const quizStep = document.getElementById('quiz-step-indicator');
    if (quizStep) {
      quizStep.className = light
        ? 'text-xs font-bold text-indigo-600 uppercase tracking-wider'
        : 'text-xs font-bold text-indigo-400 uppercase tracking-wider';
    }

    const quizTopicTitle = document.getElementById('quiz-topic-title');
    if (quizTopicTitle) {
      quizTopicTitle.className = light
        ? 'text-xs text-slate-600 font-medium'
        : 'text-xs text-slate-300 font-medium';
    }

    const quizLiveMastery = document.getElementById('quiz-live-mastery');
    if (quizLiveMastery) {
      quizLiveMastery.className = light
        ? 'w-full sm:w-48 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200 shrink-0'
        : 'w-full sm:w-48 bg-slate-900/90 px-3 py-2 rounded-lg border border-slate-700/80 shrink-0';
    }

    const unitBanner = document.getElementById('quiz-unit-banner');
    if (unitBanner) {
      unitBanner.className = getThemeTokens().unitBanner;
    }

    const promptHeader = document.getElementById('quiz-prompt-header');
    if (promptHeader) {
      promptHeader.className = light
        ? 'flex items-center justify-between gap-2 border-b border-slate-200 pb-2'
        : 'flex items-center justify-between gap-2 border-b border-slate-800 pb-2';
    }

    const promptLabel = document.getElementById('quiz-prompt-label');
    if (promptLabel) {
      promptLabel.className = light
        ? 'text-[11px] font-bold uppercase tracking-wider text-slate-500'
        : 'text-[11px] font-bold uppercase tracking-wider text-slate-400';
    }

    const shapeTag = document.getElementById('quiz-answer-shape-tag');
    if (shapeTag) {
      shapeTag.className = light
        ? 'text-[10px] font-mono text-indigo-700 bg-white px-2 py-0.5 rounded border border-slate-200'
        : 'text-[10px] font-mono text-indigo-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800';
    }

    const quizQ = document.getElementById('quiz-question');
    if (quizQ) {
      quizQ.className = light
        ? 'text-base sm:text-lg font-semibold text-slate-900 leading-relaxed flex-grow'
        : 'text-base sm:text-lg font-semibold text-slate-100 leading-relaxed flex-grow';
    }

    const openBox = document.getElementById('quiz-open-answer-container');
    if (openBox) {
      const wasHidden = openBox.classList.contains('hidden');
      openBox.className = `${getThemeTokens().openInputBox}${wasHidden ? ' hidden' : ''}`;
    }

    const expBox = document.getElementById('quiz-explanation');
    if (expBox) {
      const wasHidden = expBox.classList.contains('hidden');
      expBox.className = `${getThemeTokens().explanationBox}${wasHidden ? ' hidden' : ''}`;
    }
  }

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
      const light = isLightTheme();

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
        </div>
      `;
    }

    function createFieldMarkup(opts) {
      const { id, ariaLabel, placeholder, initialLatex = '', onChangeAttr = '', onEnterAttr = '' } = opts;
      const t = getThemeTokens();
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

      const prevTextClass = isLightTheme() ? 'text-indigo-700' : 'text-amber-200';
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

  function latexToMathJson(latex) {
    const clean = String(latex || '').trim();
    if (!clean) return null;
    const num = evaluateNumericExpression(clean);
    if (!isNaN(num) && isFinite(num)) {
      return { num: String(num), latex: clean };
    }
    return ['Latex', clean];
  }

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

    let prevFrac = '';
    while (prevFrac !== src) {
      prevFrac = src;
      src = src.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))');
    }
    if (/\\frac/.test(src)) return NaN;

    let prevRoot = '';
    while (prevRoot !== src) {
      prevRoot = src;
      src = src.replace(/\\sqrt\s*\[([^\]]+)\]\s*\{([^{}]+)\}/g, 'nthroot(($1),($2))');
      src = src.replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)');
    }
    if (/\\sqrt/.test(src)) return NaN;

    src = src.replace(/\\%/g, '%');
    if (options.treatPercentAsUnit) {
      src = src.replace(/%\s*$/, '').trim();
    }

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
      .replace(/(\d|\))\s*[xX]\s*(?=\d|\(|sqrt|nthroot|abs|√|pi)/g, '$1*')
      .trim();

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

  function isWithinTolerance(actualVal, expectedVal) {
    if (!isFinite(actualVal) || isNaN(actualVal)) return false;
    const tol = Math.max(Math.abs(expectedVal) * 0.02, 1e-12);
    return Math.abs(actualVal - expectedVal) <= tol;
  }

  function isAngleWithinTolerance(actualDeg, expectedDeg) {
    if (!isFinite(actualDeg) || isNaN(actualDeg)) return false;
    const tol = Math.max(Math.abs(expectedDeg) * 0.02, 0.5);
    return Math.abs(actualDeg - expectedDeg) <= tol;
  }

  function getCurrentAnswerSpec() {
    if (examState.active && examState.questions[examState.currentIndex]) {
      return examState.questions[examState.currentIndex].answerSpec || null;
    }
    if (quizQuestions[currentQuizIndex]) {
      if (!quizQuestions[currentQuizIndex].answerSpec) {
        quizQuestions[currentQuizIndex].answerSpec = classifyQuestionAnswer(quizQuestions[currentQuizIndex]);
      }
      return quizQuestions[currentQuizIndex].answerSpec;
    }
    return null;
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
    const t = getThemeTokens();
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
    const t = getThemeTokens();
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
            <span class="block text-xs font-bold uppercase tracking-wider ${t.textAccent}">
              Multi-Part Numeric Answer (${spec.parts.length} Values • ±2% each)
            </span>
            <span class="block text-[11px] font-mono ${t.textSubtle}">Enter each value in its labelled unit</span>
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
              <div class="${t.openSubBox}">
                <label for="${partFieldId}" class="block text-xs font-bold ${t.textBody}">${partLabelText}</label>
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
            <span class="block text-xs font-bold uppercase tracking-wider ${t.textAccent}">
              Polar Vector Answer (Magnitude & Angle • ±2% tolerance)
            </span>
            <span class="block text-[11px] font-mono ${t.textSubtle}">${spec.magUnit ? `Magnitude unit: ${spec.magUnit}` : ''}</span>
          </div>
          ${MathInputComponent.renderControlBarHTML(prefixId, defaultFieldId, isMockExam)}
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <!-- Magnitude Field -->
          <div class="${t.openSubBox}">
            <label for="${prefixId}-mag" class="block text-xs font-bold ${t.textBody}">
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
          <div class="${t.openSubBox}">
            <label for="${prefixId}-ang" class="block text-xs font-bold ${t.textBody}">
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
      const angOk = isAngleWithinTolerance(angVal, spec.expectedAngleDeg);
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
  // THEME TOGGLE & LIVE VIEW STYLING (LIGHT vs CLASSIC DARK)
  // =========================================================================
  function toggleTheme() {
    state.theme = isLightTheme() ? 'classic' : 'light';
    StorageModule.saveState(state);
    applyStaticShellTheme();
    updateThemeButtonUI();
    refreshCurrentViewTheme();
  }

  function updateThemeButtonUI() {
    const btn = document.getElementById('btn-theme-toggle');
    if (!btn) return;

    if (isLightTheme()) {
      btn.innerHTML = `<span>☀️</span> <span class="hidden lg:inline">Light</span>`;
      btn.className = 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition shadow-2xs';
      btn.title = 'Active: Light Theme (Click to switch to Classic Dark)';
    } else {
      btn.innerHTML = `<span>🌙</span> <span class="hidden lg:inline">Dark</span>`;
      btn.className = 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition';
      btn.title = 'Active: Classic Dark Theme (Click to switch to Light Theme)';
    }
  }

  function refreshCurrentViewTheme() {
    applyStaticShellTheme();

    // Preserve the scratchpad drawing: re-rendering the lesson below calls
    // renderQuizQuestion(), which clears the board for a new question — but
    // a theme change is the same question, so the user's working must
    // survive it. (The mock exam keeps its own per-question strokes, so it
    // is left out of this.)
    const savedStrokes = (!examState.active && window.Scratchpad && typeof Scratchpad.getStrokes === 'function')
      ? Scratchpad.getStrokes() : null;

    const isTopicListVisible = !document.getElementById('view-topic-list')?.classList.contains('hidden');
    const isSpacedVisible = !document.getElementById('view-spaced')?.classList.contains('hidden');
    const isProgressVisible = !document.getElementById('view-progress')?.classList.contains('hidden');
    const isExamVisible = !document.getElementById('view-exam')?.classList.contains('hidden');
    const isLessonViewVisible = !document.getElementById('view-lesson')?.classList.contains('hidden');

    if (isTopicListVisible) {
      filterCurriculum(state.currentFilter);
    } else if (isSpacedVisible) {
      showSpacedLearning();
    } else if (isProgressVisible) {
      showProgressDashboard();
    } else if (isExamVisible) {
      if (examState.active) {
        captureCurrentExamDraft(false);
        const hud = document.querySelector('#view-exam > div > div:first-child');
        if (hud) hud.className = getThemeTokens().examHud;
        updateTimerDisplay();
        renderExamQuestion();
      } else {
        showMockExamSetup();
      }
    } else if (isLessonViewVisible) {
      const currentQ = quizQuestions[currentQuizIndex];
      const activeTopicId = (quizMode === 'spaced' && currentQ && currentQ.topicId)
        ? currentQ.topicId
        : state.currentTopicId;
      const topic = CurriculumModule.getTopicById(activeTopicId);
      applyLessonAndQuizTheme(topic);

      // Re-render open answer box in place if currently answering a question
      const openBox = document.getElementById('quiz-open-answer-container');
      if (openBox && !openBox.classList.contains('hidden') && currentQ && !currentQuestionAnswered) {
        const spec = currentQ.answerSpec || classifyQuestionAnswer(currentQ);
        const defaultFieldId = getDefaultFieldIdForSpec('quiz-ans', spec);
        openBox.innerHTML = buildOpenInputHTML(spec, 'quiz-ans', currentQ.userDraft, false);
        MathInputComponent.bindFields(openBox, 'quiz-ans', defaultFieldId, false);
      }

      // Refresh lesson card classes if lesson tab is visible
      const lessonContent = document.getElementById('lesson-content');
      if (lessonContent && !lessonContent.classList.contains('hidden')) {
        selectTopicById(state.currentTopicId, false);
      }
    }

    // Put the drawing back before re-theming the canvases, so applyTheme()
    // re-maps the primary ink of the restored strokes to the new theme.
    if (savedStrokes && savedStrokes.length && window.Scratchpad && typeof Scratchpad.setStrokes === 'function') {
      Scratchpad.setStrokes(savedStrokes);
    }

    // Canvases are not re-created by the view re-render above, so re-theme
    // them in place: the scratchpad re-maps its primary ink and the
    // handwriting canvas re-draws with the theme ink. Nothing is lost.
    if (window.Scratchpad && typeof Scratchpad.applyTheme === 'function') Scratchpad.applyTheme();
    if (window.HandwritingModule && typeof HandwritingModule.applyTheme === 'function') HandwritingModule.applyTheme();
  }

  function applyLessonAndQuizTheme(topic) {
    const t = getThemeTokens();
    const hiddenSuffix = quizMode === 'spaced' ? ' hidden' : '';

    const topBar = document.getElementById('lesson-top-bar');
    if (topBar) {
      topBar.className = isLightTheme()
        ? `bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 transition-colors${hiddenSuffix}`
        : `bg-[#1b2637] p-3 rounded-xl border border-slate-700 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 transition-colors${hiddenSuffix}`;
    }

    const lessonCard = document.getElementById('lesson-main-card');
    if (lessonCard) {
      lessonCard.className = `${t.card} p-5 sm:p-7 rounded-2xl space-y-6 transition-colors`;
    }

    const lessonModLabel = document.getElementById('lesson-module-label');
    if (lessonModLabel) {
      lessonModLabel.className = `text-xs ${t.textAccent} font-semibold`;
    }

    const quizCard = document.getElementById('quiz-card-container');
    if (quizCard) {
      quizCard.className = `${t.card} p-4 sm:p-6 rounded-2xl space-y-5 transition-colors`;
    }

    const quizModPill = document.getElementById('quiz-module-pill');
    if (quizModPill) {
      quizModPill.classList.add('hidden');
    }

    // Update active/inactive tab buttons
    const btnLesson = document.getElementById('btn-tab-lesson');
    const btnPractice = document.getElementById('btn-tab-practice');
    if (btnLesson && btnPractice) {
      if (state.currentTab === 'practice') {
        btnPractice.className = 'px-3.5 py-2 rounded-lg font-bold bg-indigo-600 text-white text-xs transition';
        btnLesson.className = `px-3.5 py-2 rounded-lg font-bold ${t.btnSecondary} text-xs transition`;
      } else {
        btnLesson.className = 'px-3.5 py-2 rounded-lg font-bold bg-indigo-600 text-white text-xs transition';
        btnPractice.className = `px-3.5 py-2 rounded-lg font-bold ${t.btnSecondary} text-xs transition`;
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
    const light = isLightTheme();

    if (!isLearned) {
      return {
        pct: 0,
        label: 'Not Started',
        textClass: light ? 'text-slate-500' : 'text-slate-400',
        barClass: light ? 'bg-slate-300' : 'bg-slate-700',
        isDue: false
      };
    }
    if (m < 50) {
      return {
        pct: m,
        label: 'Needs Practice',
        textClass: light ? 'text-rose-600' : 'text-rose-400',
        barClass: 'bg-rose-500',
        isDue
      };
    }
    if (m < 80) {
      return {
        pct: m,
        label: 'Developing',
        textClass: light ? 'text-amber-600' : 'text-amber-300',
        barClass: light ? 'bg-amber-500' : 'bg-amber-400',
        isDue
      };
    }
    return {
      pct: m,
      label: 'Mastered',
      textClass: light ? 'text-emerald-600' : 'text-emerald-400',
      barClass: light ? 'bg-emerald-500' : 'bg-emerald-400',
      isDue
    };
  }

  function renderMasteryBar(topicId, showDueTag = true) {
    const t = getThemeTokens();
    const stats = getTopicStats(topicId);
    const meta = getMasteryMeta(stats);
    const dueBadge = (showDueTag && meta.isDue)
      ? `<span class="${t.masteryDueBadge}">Due</span>`
      : '';

    return `
      <div class="w-full space-y-1">
        <div class="flex justify-between items-center text-[10px] font-bold">
          <span class="${meta.textClass} flex items-center">${meta.label}${dueBadge}</span>
          <span class="${t.masteryPctText}">${meta.pct}%</span>
        </div>
        <div class="${t.masteryTrack}">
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
    document.getElementById('view-progress')?.classList.add('hidden');
    document.getElementById('view-exam')?.classList.add('hidden');
  }

  function setExamHeaderLockUI(locked) {
    const examBtn = document.getElementById('btn-mock-exam');
    const spacedBtn = document.getElementById('btn-spaced-nav');
    const progressBtn = document.getElementById('btn-progress-nav');
    const light = isLightTheme();

    if (examBtn) {
      if (locked) {
        examBtn.innerHTML = `<span>⏱️</span> <span class="hidden sm:inline">Exam Active</span>`;
        examBtn.className = 'bg-rose-600 text-white border border-rose-400 text-xs px-2.5 py-2 rounded-lg font-bold flex items-center gap-1.5 shadow animate-pulse';
      } else {
        examBtn.innerHTML = `<span>📝</span> <span class="hidden sm:inline">Mock Exam</span>`;
        examBtn.className = light
          ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition'
          : 'bg-slate-800 hover:bg-slate-700 text-rose-300 border border-rose-500/30 text-xs px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition';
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
    const t = getThemeTokens();
    const light = isLightTheme();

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

    const lastTopic = state.currentTopicId ? CurriculumModule.getTopicById(state.currentTopicId) : null;
    const lastModuleId = lastTopic ? lastTopic.moduleId : null;

    const filteredMods = CurriculumModule.modules.filter(m => level === 'all' || m.levelCode === level);

    container.innerHTML = filteredMods.map(mod => {
      const isLastModule = (mod.moduleId === lastModuleId);
      const modContainerClass = isLastModule ? t.moduleLastCard : t.moduleNormalCard;
      const lastWorkedBadge = isLastModule
        ? `<span class="${t.lastWorkedBadge}">📍 Last Worked On</span>`
        : '';

      return `
        <div class="${modContainerClass}">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b ${t.divider} pb-3">
            <div>
              <div class="flex flex-wrap items-center gap-2 mb-1">
                <span class="text-[10px] px-2.5 py-0.5 rounded font-bold uppercase tracking-wider ${mod.badgeClass}">${mod.levelLabel}</span>
                ${lastWorkedBadge}
                <span class="text-xs ${t.textSubtle} font-mono">${mod.topics.length} Individual Lessons</span>
              </div>
              <h3 class="text-lg font-extrabold ${t.textHeading}">${mod.moduleTitle}</h3>
              <p class="text-xs ${t.textMuted} mt-0.5">${mod.moduleDesc}</p>
            </div>
          </div>

          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            ${mod.topics.map(topic => {
              const isLastTopic = (topic.id === state.currentTopicId);
              return `
                <div onclick="App.selectTopicById('${topic.id}', true)" class="${t.topicCard} ${isLastTopic ? t.topicActiveRing : ''}">
                  <div>
                    <div class="flex justify-between items-center gap-1 mb-1.5">
                      <span class="text-xs font-mono font-bold ${t.textAccent}">Topic ${topic.id}</span>
                      <span class="text-[10px] ${t.textSubtle} font-mono">${isLastTopic ? '◀ Active' : `${getTopicStats(topic.id).attempts} Qs`}</span>
                    </div>
                    <h4 class="font-bold text-sm ${t.textBody} leading-snug">${topic.title.replace(/^[0-9.]+\s*/, '')}</h4>
                  </div>

                  <div class="space-y-2.5 pt-2 border-t ${t.divider}">
                    ${renderMasteryBar(topic.id, true)}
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
    const t = getThemeTokens();
    const light = isLightTheme();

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
              ${renderMasteryBar(topic.id, true)}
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

    const t = getThemeTokens();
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
  // SPACED LEARNING DASHBOARD & ADAPTIVE REVIEW QUEUE
  // =========================================================================
  function showSpacedLearning() {
    if (!confirmAbandonExam()) return;
    localStorage.setItem('eng_math_v4_view', 'spaced');
    hideAllViews();

    const t = getThemeTokens();
    const light = isLightTheme();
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
        <div class="${t.card} rounded-2xl p-8 text-center space-y-4 max-w-2xl mx-auto">
          <div class="text-4xl">🧠</div>
          <h2 class="text-xl sm:text-2xl font-extrabold ${t.textHeading}">Spaced Learning Queue is Empty</h2>
          <p class="text-sm ${t.textMuted} leading-relaxed">
            Spaced Learning builds adaptive review sessions from topics you have already studied—automatically bringing back formulas right before you forget them, and prioritizing any topic where you miss questions.
          </p>
          <div class="pt-2 flex flex-wrap justify-center gap-3">
            <button onclick="App.selectTopicById('0.1', true); App.switchTab('practice');" class="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow transition">
              ▶ Start with Topic 0.1 Practice
            </button>
            <button onclick="App.showTopicList()" class="px-5 py-3 ${t.btnSecondary} font-bold text-xs sm:text-sm rounded-xl transition">
              📚 Browse Curriculum
            </button>
          </div>
        </div>
      `;
      return;
    }

    const dueColor = dueCount > 0
      ? (light ? 'text-amber-600' : 'text-amber-400')
      : (light ? 'text-emerald-600' : 'text-emerald-400');

    container.innerHTML = `
      <div class="space-y-6">
        <div class="${t.card} rounded-2xl p-5 sm:p-6 space-y-5">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold uppercase tracking-wider ${t.textAccent}">Adaptive Retention Engine</span>
              </div>
              <h2 class="text-xl sm:text-2xl font-extrabold ${t.textHeading} mt-0.5">🧠 Spaced Learning & Memory Retention</h2>
              <p class="text-xs sm:text-sm ${t.textMuted} mt-1">
                Prioritizes your weakest and overdue topics first. Failing a question lowers that topic's mastery bar and schedules it for immediate re-testing.
              </p>
            </div>
            <button onclick="App.startSpacedSession()" class="shrink-0 px-6 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition flex items-center justify-center gap-2">
              <span>▶ Start Adaptive Review (10 Qs)</span>
            </button>
          </div>

          <div class="grid grid-cols-3 gap-3 pt-3 border-t ${t.divider} text-center">
            <div class="${t.metricBox}">
              <div class="text-lg sm:text-2xl font-black ${t.textHeading}">${learnedList.length}</div>
              <div class="text-[11px] ${t.textSubtle}">Topics Learned</div>
            </div>
            <div class="${t.metricBox}">
              <div class="text-lg sm:text-2xl font-black ${dueColor}">${dueCount}</div>
              <div class="text-[11px] ${t.textSubtle}">Due for Review</div>
            </div>
            <div class="${t.metricBox}">
              <div class="text-lg sm:text-2xl font-black ${t.textAccent}">${avgMastery}%</div>
              <div class="text-[11px] ${t.textSubtle}">Avg. Knowledge</div>
            </div>
          </div>
        </div>

        <div class="${t.card} rounded-2xl p-5 space-y-4">
          <div class="flex justify-between items-center">
            <h3 class="text-sm font-extrabold uppercase tracking-wider ${t.textMuted}">Spaced Repetition Priority Queue</h3>
            <span class="text-xs ${t.textSubtle}">Sorted by urgency & retention decay</span>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            ${learnedList.map((item) => {
              const { topic, stats, isDue } = item;
              const cardBorder = isDue
                ? (light ? 'border-amber-400' : 'border-amber-500/40')
                : (light ? 'border-slate-200' : 'border-slate-700/80');

              const nextText = isDue
                ? `<span class="${light ? 'text-amber-700' : 'text-amber-300'} font-bold">⏰ Due for Review Now</span>`
                : `<span class="${t.textSubtle}">Next review in ${stats.intervalDays}d</span>`;

              return `
                <div class="${t.cardSub} border ${cardBorder} rounded-xl p-4 flex flex-col justify-between space-y-3">
                  <div class="space-y-1">
                    <div class="flex justify-between items-center gap-2">
                      <span class="text-[10px] px-2 py-0.5 rounded font-bold uppercase ${topic.badgeClass}">${topic.levelCode} • Topic ${topic.id}</span>
                      <span class="text-[11px] font-mono ${t.textSubtle}">Streak: ${stats.streak}</span>
                    </div>
                    <h4 class="font-bold text-sm ${t.textBody}">${topic.title.replace(/^[0-9.]+\s*/, '')}</h4>
                  </div>

                  <div class="space-y-2.5">
                    ${renderMasteryBar(topic.id, true)}
                    <div class="flex justify-between items-center text-[11px] pt-1 border-t ${t.divider}">
                      ${nextText}
                      <div class="flex gap-2">
                        <button onclick="App.selectTopicById('${topic.id}', true); App.switchTab('lesson');" class="${t.textSubtle} hover:${t.textHeading} font-semibold">Lesson</button>
                        <button onclick="App.selectTopicById('${topic.id}', true); App.switchTab('practice');" class="${t.textAccent} hover:underline font-bold">Drill →</button>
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
  // PROGRESS DASHBOARD & OFFLINE JSON EXPORT / IMPORT BACKUP
  // =========================================================================
  function dismissProgressNotice() {
    progressStatusNotice = null;
    const banner = document.getElementById('progress-status-banner');
    if (banner) banner.remove();
  }

  function exportProgressBackup() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const filename = `eng-maths-progress-${yyyy}-${mm}-${dd}.json`;

    const backupPayload = {
      app: 'engineering-maths-masterclass',
      formatVersion: 1,
      exportedAt: now.toISOString(),
      totalCorrect: state.totalCorrect || 0,
      totalAttempted: state.totalAttempted || 0,
      currentTopicId: state.currentTopicId || '0.1',
      completedTopics: { ...(state.completedTopics || {}) },
      bestScores: { ...(state.completedTopics || {}) },
      topicStats: { ...(state.topicStats || {}) }
    };

    try {
      const jsonStr = JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);

      progressStatusNotice = {
        type: 'success',
        text: `Progress backup saved as "${filename}". Keep this file safe so you can restore your progress anytime.`
      };
    } catch (err) {
      console.error('Progress export error:', err);
      progressStatusNotice = {
        type: 'error',
        text: 'Could not create the backup file on this browser. Please try again.'
      };
    }

    showProgressDashboard(true);
  }

  function triggerImportProgress() {
    const fileInput = document.getElementById('progress-import-file');
    if (fileInput) {
      fileInput.value = '';
      fileInput.click();
    }
  }

  function validateProgressBackup(rawObj) {
    if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
      return { valid: false, error: 'The selected file is not a valid backup object.' };
    }
    if (rawObj.app !== 'engineering-maths-masterclass') {
      return { valid: false, error: 'This file was not exported from Engineering Maths Masterclass.' };
    }
    if (typeof rawObj.formatVersion !== 'number' || rawObj.formatVersion !== 1) {
      return { valid: false, error: `Unsupported backup format version (${String(rawObj.formatVersion)}).` };
    }
    if (!rawObj.topicStats || typeof rawObj.topicStats !== 'object' || Array.isArray(rawObj.topicStats)) {
      return { valid: false, error: 'Backup file is missing valid topic progress data (topicStats).' };
    }

    const rawCompleted = rawObj.completedTopics || rawObj.bestScores;
    if (!rawCompleted || typeof rawCompleted !== 'object' || Array.isArray(rawCompleted)) {
      return { valid: false, error: 'Backup file is missing completed topic scores.' };
    }

    if (typeof rawObj.totalCorrect !== 'number' || !isFinite(rawObj.totalCorrect) || rawObj.totalCorrect < 0) {
      return { valid: false, error: 'Backup file has an invalid total correct answers count.' };
    }

    const cleanCompleted = {};
    for (const [topicId, scoreVal] of Object.entries(rawCompleted)) {
      if (typeof scoreVal !== 'number' || !isFinite(scoreVal) || scoreVal < 0) {
        return { valid: false, error: `Invalid score entry found for topic "${topicId}".` };
      }
      cleanCompleted[String(topicId)] = Math.min(10, Math.max(0, Math.round(scoreVal)));
    }

    const cleanTopicStats = {};
    let sumStatsAttempts = 0;
    let sumStatsCorrect = 0;

    for (const [topicId, entry] of Object.entries(rawObj.topicStats)) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        return { valid: false, error: `Corrupted progress record found for topic "${topicId}".` };
      }
      const mastery = Number(entry.mastery);
      const streak = Number(entry.streak || 0);
      const intervalDays = Number(entry.intervalDays || 0);
      const nextReview = Number(entry.nextReview || 0);
      const lastReviewed = Number(entry.lastReviewed || 0);
      const attempts = Number(entry.attempts || 0);
      const correct = Number(entry.correct || 0);

      if (![mastery, streak, intervalDays, nextReview, lastReviewed, attempts, correct].every(n => isFinite(n) && n >= 0)) {
        return { valid: false, error: `Invalid numeric values found in progress record for topic "${topicId}".` };
      }

      const normEntry = {
        mastery: Math.min(100, Math.max(0, Math.round(mastery))),
        streak: Math.max(0, Math.floor(streak)),
        intervalDays: Math.max(0, Math.round(intervalDays)),
        nextReview: Math.max(0, Math.floor(nextReview)),
        lastReviewed: Math.max(0, Math.floor(lastReviewed)),
        attempts: Math.max(0, Math.floor(attempts)),
        correct: Math.max(0, Math.floor(correct))
      };

      cleanTopicStats[String(topicId)] = normEntry;
      sumStatsAttempts += normEntry.attempts;
      sumStatsCorrect += normEntry.correct;
    }

    const normalizedStats = (typeof StorageModule.normalizeTopicStats === 'function')
      ? StorageModule.normalizeTopicStats(cleanCompleted, cleanTopicStats)
      : cleanTopicStats;

    // Reconcile completedTopics with normalised mastery so both stay consistent
    Object.keys(normalizedStats).forEach(id => {
      if (cleanCompleted[id] === undefined) {
        cleanCompleted[id] = Math.round((normalizedStats[id].mastery || 0) / 10);
      }
    });

    const totalCorrect = Math.max(Math.floor(rawObj.totalCorrect), sumStatsCorrect);
    const rawAttempted = (typeof rawObj.totalAttempted === 'number' && isFinite(rawObj.totalAttempted) && rawObj.totalAttempted >= 0)
      ? Math.floor(rawObj.totalAttempted)
      : 0;
    const totalAttempted = Math.max(totalCorrect, rawAttempted, sumStatsAttempts);

    const allTopics = CurriculumModule.getAllTopics();
    const candidateTopicId = typeof rawObj.currentTopicId === 'string' ? rawObj.currentTopicId : state.currentTopicId;
    const validTopicId = allTopics.some(t => t.id === candidateTopicId) ? candidateTopicId : state.currentTopicId;

    return {
      valid: true,
      restored: {
        topicStats: normalizedStats,
        completedTopics: cleanCompleted,
        totalCorrect,
        totalAttempted,
        currentTopicId: validTopicId
      }
    };
  }

  function handleImportProgressFile(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (evt) {
      let parsed = null;
      try {
        parsed = JSON.parse(String(evt.target.result || ''));
      } catch (_) {
        progressStatusNotice = {
          type: 'error',
          text: 'Could not read that file — please choose a valid .json progress backup exported from this app.'
        };
        showProgressDashboard(true);
        return;
      }

      const check = validateProgressBackup(parsed);
      if (!check.valid) {
        progressStatusNotice = {
          type: 'error',
          text: `Import cancelled: ${check.error}`
        };
        showProgressDashboard(true);
        return;
      }

      const topicCount = Object.keys(check.restored.topicStats).length;
      const exportDateText = parsed.exportedAt
        ? new Date(parsed.exportedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
        : 'an earlier session';

      const confirmed = window.confirm(
        `Restore progress backup from ${exportDateText}?\n\n` +
        `• Studied topics in backup: ${topicCount}\n` +
        `• Total correct answers: ${check.restored.totalCorrect}\n\n` +
        `This will replace your current progress on this device (and sync to your signed-in account). Continue?`
      );

      if (!confirmed) {
        inputEl.value = '';
        return;
      }

      state.topicStats = check.restored.topicStats;
      state.completedTopics = check.restored.completedTopics;
      state.totalCorrect = check.restored.totalCorrect;
      state.totalAttempted = check.restored.totalAttempted;
      state.currentTopicId = check.restored.currentTopicId;

      // Save through standard storage path (writes localStorage + syncs to Firestore)
      StorageModule.saveState(state, true);

      updateScoreDisplay();
      updateSpacedBadge();
      updateResumeButton();

      progressStatusNotice = {
        type: 'success',
        text: `Progress restored successfully (${topicCount} studied topic${topicCount === 1 ? '' : 's'}, ${state.totalCorrect} correct answers).`
      };
      showProgressDashboard(true);
    };

    reader.onerror = function () {
      progressStatusNotice = {
        type: 'error',
        text: 'Unable to read the selected file from your device. Please try again.'
      };
      showProgressDashboard(true);
    };

    reader.readAsText(file);
  }

  function showProgressDashboard(preserveNotice = false) {
    if (!confirmAbandonExam()) return;
    if (!preserveNotice) {
      progressStatusNotice = null;
    }

    hideAllViews();

    const t = getThemeTokens();
    const light = isLightTheme();
    const container = document.getElementById('view-progress');
    if (!container) return;
    container.classList.remove('hidden');

    const allTopics = CurriculumModule.getAllTopics();
    const totalTopicsCount = allTopics.length;
    const now = Date.now();

    let sumMasteryAll = 0;
    let startedTopicsCount = 0;
    let masteredTopicsCount = 0;
    let dueCount = 0;
    let sumTopicAttempts = 0;
    let sumTopicCorrect = 0;
    const activeStreaks = [];

    allTopics.forEach(topic => {
      const stats = getTopicStats(topic.id);
      const m = stats.mastery || 0;
      const attempts = stats.attempts || 0;
      const correct = stats.correct || 0;
      const streak = stats.streak || 0;
      const isStarted = attempts > 0 || m > 0;

      sumMasteryAll += m;
      sumTopicAttempts += attempts;
      sumTopicCorrect += correct;

      if (isStarted) {
        startedTopicsCount += 1;
        if (m >= 80) masteredTopicsCount += 1;
        if (now >= (stats.nextReview || 0)) dueCount += 1;
      }

      if (streak > 0) {
        activeStreaks.push({ topic, streak });
      }
    });

    activeStreaks.sort((a, b) => b.streak - a.streak);
    const bestStreak = activeStreaks.length > 0 ? activeStreaks[0].streak : 0;

    const overallMasteryPct = totalTopicsCount > 0
      ? Math.round(sumMasteryAll / totalTopicsCount)
      : 0;

    const totalAnswered = Math.max(state.totalAttempted || 0, sumTopicAttempts);
    const totalRight = Math.max(state.totalCorrect || 0, sumTopicCorrect);
    const accuracyPct = totalAnswered > 0
      ? Math.round((totalRight / totalAnswered) * 100)
      : 0;

    // Build per-module summaries across all 12 modules
    const moduleSummaries = CurriculumModule.modules.map(mod => {
      const modTopicCount = mod.topics.length;
      let modMasterySum = 0;
      let modStarted = 0;
      let modMastered = 0;
      let modDue = 0;
      let modAttempts = 0;
      let modCorrect = 0;
      let weakestTopic = mod.topics[0] || null;
      let lowestTopicMastery = Infinity;

      mod.topics.forEach(topic => {
        const st = getTopicStats(topic.id);
        const m = st.mastery || 0;
        const att = st.attempts || 0;
        const cor = st.correct || 0;
        const started = att > 0 || m > 0;

        modMasterySum += m;
        modAttempts += att;
        modCorrect += cor;

        if (started) {
          modStarted += 1;
          if (m >= 80) modMastered += 1;
          if (now >= (st.nextReview || 0)) modDue += 1;
        }

        if (m < lowestTopicMastery) {
          lowestTopicMastery = m;
          weakestTopic = topic;
        }
      });

      const avgMastery = modTopicCount > 0 ? Math.round(modMasterySum / modTopicCount) : 0;
      return {
        mod,
        avgMastery,
        modTopicCount,
        modStarted,
        modMastered,
        modDue,
        modAttempts,
        modCorrect,
        weakestTopic
      };
    });

    // Identify weakest modules to highlight (only once the student has started answering questions)
    const weakModuleIds = new Set();
    if (totalAnswered > 0) {
      const sortedByWeakest = [...moduleSummaries].sort((a, b) => a.avgMastery - b.avgMastery);
      const lowestScore = sortedByWeakest[0] ? sortedByWeakest[0].avgMastery : 0;

      sortedByWeakest.forEach((item, idx) => {
        if (item.avgMastery < 50 && weakModuleIds.size < 4) {
          weakModuleIds.add(item.mod.moduleId);
        } else if (idx < 3 && item.avgMastery < 80 && item.avgMastery <= lowestScore + 15) {
          weakModuleIds.add(item.mod.moduleId);
        }
      });
    }

    const weakestList = moduleSummaries
      .filter(m => weakModuleIds.has(m.mod.moduleId))
      .sort((a, b) => a.avgMastery - b.avgMastery);

    // Status banner (Export / Import feedback)
    let statusBannerHtml = '';
    if (progressStatusNotice) {
      const isOk = progressStatusNotice.type === 'success';
      const bannerClass = isOk
        ? (light
            ? 'bg-emerald-50 border border-emerald-300 text-emerald-900'
            : 'bg-emerald-950/50 border border-emerald-500/50 text-emerald-200')
        : (light
            ? 'bg-rose-50 border border-rose-300 text-rose-900'
            : 'bg-rose-950/50 border border-rose-500/50 text-rose-200');
      statusBannerHtml = `
        <div id="progress-status-banner" class="${bannerClass} rounded-xl p-3.5 text-xs sm:text-sm flex items-center justify-between gap-3">
          <div class="flex items-center gap-2 font-semibold">
            <span>${isOk ? '✅' : '⚠️'}</span>
            <span>${escapeHtmlContent(progressStatusNotice.text)}</span>
          </div>
          <button type="button" onclick="App.dismissProgressNotice()" class="text-xs font-bold opacity-75 hover:opacity-100 px-2 py-1" aria-label="Dismiss message">✕</button>
        </div>
      `;
    }

    const weakCardClass = light
      ? 'bg-rose-50/75 border-2 border-rose-400 rounded-xl p-4 space-y-3 shadow-xs transition-colors'
      : 'bg-rose-950/25 border-2 border-rose-500/60 rounded-xl p-4 space-y-3 shadow-md transition-colors';

    const normalModCardClass = `${t.cardSub} rounded-xl p-4 space-y-3 transition-colors`;

    const weakBadgeClass = light
      ? 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-rose-100 text-rose-800 border border-rose-300'
      : 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40';

    const dueColor = dueCount > 0
      ? (light ? 'text-amber-600' : 'text-amber-400')
      : (light ? 'text-emerald-600' : 'text-emerald-400');

    const accuracyColor = totalAnswered === 0
      ? t.textSubtle
      : (accuracyPct >= 75
          ? (light ? 'text-emerald-600' : 'text-emerald-400')
          : (accuracyPct >= 50
              ? (light ? 'text-amber-600' : 'text-amber-300')
              : (light ? 'text-rose-600' : 'text-rose-400')));

    container.innerHTML = `
      <div class="space-y-6">
        ${statusBannerHtml}

        <!-- TOP SUMMARY & BACKUP CONTROLS -->
        <div class="${t.card} rounded-2xl p-5 sm:p-6 space-y-5">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b ${t.divider} pb-4">
            <div class="space-y-1">
              <span class="text-xs font-bold uppercase tracking-wider ${t.textAccent}">Your Study Overview</span>
              <h2 class="text-xl sm:text-2xl font-extrabold ${t.textHeading}">📊 Progress Dashboard</h2>
              <p class="text-xs sm:text-sm ${t.textMuted}">
                Track how much of the course you have mastered, see which topics need another look, and back up your progress.
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" onclick="App.exportProgressBackup()" class="px-3.5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow transition flex items-center gap-1.5">
                <span>⬇️</span> <span>Export Progress</span>
              </button>
              <button type="button" onclick="App.triggerImportProgress()" class="px-3.5 py-2.5 ${t.btnSecondary} font-bold text-xs rounded-xl transition flex items-center gap-1.5">
                <span>⬆️</span> <span>Import / Restore</span>
              </button>
              <input type="file" id="progress-import-file" accept=".json,application/json" class="hidden" onchange="App.handleImportProgressFile(this)" />
              <button type="button" onclick="App.showTopicList()" class="px-3.5 py-2.5 ${t.btnSubtle} font-bold text-xs rounded-xl transition">
                ← All Modules
              </button>
            </div>
          </div>

          <!-- OVERALL COURSE MASTERY BAR -->
          <div class="${t.cardSub} rounded-xl p-4 space-y-2">
            <div class="flex flex-wrap justify-between items-center gap-2">
              <div>
                <div class="text-xs sm:text-sm font-extrabold ${t.textHeading}">Overall Course Mastery (All ${totalTopicsCount} Topics)</div>
                <div class="text-[11px] ${t.textSubtle}">
                  ${startedTopicsCount} of ${totalTopicsCount} topics started • ${masteredTopicsCount} mastered (80% or higher)
                </div>
              </div>
              <div class="text-xl sm:text-2xl font-black font-mono ${t.textAccent}">${overallMasteryPct}%</div>
            </div>
            <div class="w-full h-2.5 ${light ? 'bg-slate-200 border border-slate-300/70' : 'bg-slate-950 border border-slate-800'} rounded-full overflow-hidden">
              <div class="h-full bg-indigo-600 transition-all duration-500 rounded-full" style="width: ${overallMasteryPct}%"></div>
            </div>
          </div>

          <!-- 5 KEY PLAIN-ENGLISH METRICS -->
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div class="${t.metricBox} space-y-1">
              <div class="text-[11px] font-semibold ${t.textSubtle}">Questions Answered</div>
              <div class="text-xl sm:text-2xl font-black ${t.textHeading}">${totalAnswered}</div>
              <div class="text-[10px] ${t.textSubtle}">Total attempts</div>
            </div>

            <div class="${t.metricBox} space-y-1">
              <div class="text-[11px] font-semibold ${t.textSubtle}">Total Correct</div>
              <div class="text-xl sm:text-2xl font-black ${light ? 'text-emerald-600' : 'text-emerald-400'}">${totalRight}</div>
              <div class="text-[10px] ${t.textSubtle}">Right answers</div>
            </div>

            <div class="${t.metricBox} space-y-1">
              <div class="text-[11px] font-semibold ${t.textSubtle}">Overall Accuracy</div>
              <div class="text-xl sm:text-2xl font-black ${accuracyColor}">${totalAnswered > 0 ? `${accuracyPct}%` : '—'}</div>
              <div class="text-[10px] ${t.textSubtle}">${totalAnswered > 0 ? `${totalRight} of ${totalAnswered} right` : 'Answer a question to start'}</div>
            </div>

            <div class="${t.metricBox} space-y-1">
              <div class="text-[11px] font-semibold ${t.textSubtle}">Due for Review</div>
              <div class="text-xl sm:text-2xl font-black ${dueColor}">${dueCount}</div>
              <div class="text-[10px] ${t.textSubtle}">
                ${dueCount > 0
                  ? `<button type="button" onclick="App.startSpacedSession()" class="${t.textAccent} font-bold hover:underline">Review now →</button>`
                  : 'All caught up'}
              </div>
            </div>

            <div class="${t.metricBox} space-y-1 col-span-2 sm:col-span-1">
              <div class="text-[11px] font-semibold ${t.textSubtle}">Current Streaks</div>
              <div class="text-xl sm:text-2xl font-black ${light ? 'text-amber-600' : 'text-amber-400'}">${bestStreak > 0 ? `${bestStreak} 🔥` : '0'}</div>
              <div class="text-[10px] ${t.textSubtle}">
                ${activeStreaks.length > 0
                  ? `Best streak across ${activeStreaks.length} topic${activeStreaks.length === 1 ? '' : 's'}`
                  : 'Get answers right in a row'}
              </div>
            </div>
          </div>

          <!-- ACTIVE TOPIC STREAKS STRIP (If any topic has streak > 0) -->
          ${activeStreaks.length > 0 ? `
            <div class="${t.cardSub} rounded-xl p-3.5 space-y-2">
              <div class="text-xs font-bold ${t.textBody}">🔥 Active Topic Streaks (Consecutive Right Answers)</div>
              <div class="flex flex-wrap gap-2">
                ${activeStreaks.slice(0, 8).map(item => `
                  <button type="button" onclick="App.selectTopicById('${item.topic.id}', true)" class="${t.btnSubtle} px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition">
                    <span class="font-mono font-bold ${t.textAccent}">${item.topic.id}</span>
                    <span class="truncate max-w-[160px]">${item.topic.title.replace(/^[0-9.]+\s*/, '')}</span>
                    <span class="font-mono font-black ${light ? 'text-amber-700' : 'text-amber-300'}">×${item.streak}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- WEAKEST MODULES HIGHLIGHT CALLOUT (Shown once student has started) -->
        ${weakestList.length > 0 ? `
          <div class="${light ? 'bg-rose-50 border border-rose-200' : 'bg-rose-950/30 border border-rose-500/40'} rounded-2xl p-5 space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-extrabold uppercase tracking-wider ${light ? 'text-rose-800' : 'text-rose-300'} flex items-center gap-1.5">
                  <span>⚠️</span>
                  <span>Weakest Modules — Best Place to Focus Next</span>
                </h3>
                <p class="text-xs ${t.textMuted} mt-0.5">
                  These modules currently have your lowest mastery scores. Practicing them will lift your overall score fastest.
                </p>
              </div>
            </div>
            <div class="flex flex-wrap gap-2">
              ${weakestList.map(item => `
                <button type="button" onclick="App.selectTopicById('${item.weakestTopic ? item.weakestTopic.id : '0.1'}', true); App.switchTab('practice');" class="${t.cardSub} hover:border-rose-400 rounded-xl px-3.5 py-2 text-xs text-left transition flex items-center gap-2">
                  <span class="font-bold ${t.textHeading}">${item.mod.moduleTitle.replace(/^Module \d+:\s*/, '')}</span>
                  <span class="font-mono font-bold ${light ? 'text-rose-700' : 'text-rose-400'}">(${item.avgMastery}%)</span>
                  <span class="${t.textAccent} font-bold">Practice →</span>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- ALL 12 MODULES MASTERY BREAKDOWN -->
        <div class="${t.card} rounded-2xl p-5 sm:p-6 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b ${t.divider} pb-3">
            <div>
              <h3 class="text-base sm:text-lg font-extrabold ${t.textHeading}">All 12 Course Modules — Mastery Breakdown</h3>
              <p class="text-xs ${t.textSubtle}">
                Each bar shows your average mastery across all lessons inside that module.
              </p>
            </div>
            <span class="text-xs font-mono ${t.textSubtle}">${moduleSummaries.length} Modules • ${totalTopicsCount} Topics</span>
          </div>

          <div class="grid gap-3.5 sm:grid-cols-2">
            ${moduleSummaries.map(item => {
              const { mod, avgMastery, modTopicCount, modStarted, modMastered, modDue, modAttempts, modCorrect, weakestTopic } = item;
              const isWeak = weakModuleIds.has(mod.moduleId);
              const barColor = avgMastery >= 80
                ? 'bg-emerald-500'
                : (avgMastery >= 50
                    ? 'bg-amber-500'
                    : (modStarted > 0 ? 'bg-rose-500' : (light ? 'bg-slate-300' : 'bg-slate-700')));

              const statusText = modStarted === 0
                ? 'Not started yet'
                : (avgMastery >= 80
                    ? 'Strong mastery'
                    : (avgMastery >= 50 ? 'Building confidence' : 'Needs more practice'));

              return `
                <div class="${isWeak ? weakCardClass : normalModCardClass}">
                  <div class="space-y-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="text-[10px] px-2 py-0.5 rounded font-bold uppercase ${mod.badgeClass}">${mod.levelCode}</span>
                        ${isWeak ? `<span class="${weakBadgeClass}">⚠️ Weakest Area</span>` : ''}
                        ${modDue > 0 ? `<span class="${t.masteryDueBadge}">${modDue} Due</span>` : ''}
                      </div>
                      <span class="text-sm font-black font-mono ${t.textHeading}">${avgMastery}%</span>
                    </div>

                    <h4 class="font-bold text-sm ${t.textBody} leading-snug">${mod.moduleTitle}</h4>
                  </div>

                  <!-- Module Mastery Progress Bar -->
                  <div class="space-y-1.5">
                    <div class="${t.masteryTrack}">
                      <div class="h-full ${barColor} transition-all duration-500 rounded-full" style="width: ${avgMastery}%"></div>
                    </div>
                    <div class="flex flex-wrap justify-between items-center text-[11px] ${t.textSubtle}">
                      <span>${statusText} (${modStarted}/${modTopicCount} topics started${modMastered > 0 ? `, ${modMastered} mastered` : ''})</span>
                      <span>${modAttempts > 0 ? `${modCorrect}/${modAttempts} right` : '0 questions'}</span>
                    </div>
                  </div>

                  <!-- Quick Action Links -->
                  <div class="flex justify-between items-center text-[11px] pt-2 border-t ${t.divider}">
                    <button type="button" onclick="App.selectTopicById('${mod.topics[0].id}', true); App.switchTab('lesson');" class="${t.textSubtle} hover:${t.textHeading} font-semibold">
                      Open Module Lessons
                    </button>
                    ${weakestTopic ? `
                      <button type="button" onclick="App.selectTopicById('${weakestTopic.id}', true); App.switchTab('practice');" class="${t.textAccent} hover:underline font-bold">
                        Practice Topic ${weakestTopic.id} →
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // TIMED HNC MOCK EXAM MODE (20 Qs • 60 Minutes • Open Equation Inputs)
  // =========================================================================
  function showMockExamSetup() {
    if (!confirmAbandonExam()) return;
    hideAllViews();

    const t = getThemeTokens();
    const light = isLightTheme();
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

    selectExamLevel(examState.level || 'L4');
  }

  function selectExamLevel(level) {
    examState.level = level;
    const t = getThemeTokens();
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

    const t = getThemeTokens();
    const container = document.getElementById('view-exam');
    if (!container) return;
    container.classList.remove('hidden');

    const levelBadgeText = examState.level === 'L3'
      ? 'L3 Bridging Mock Exam'
      : (examState.level === 'L4' ? 'L4 HNC Mock Exam' : 'Mixed L3 + L4 Mock Exam');

    container.innerHTML = `
      <div class="space-y-4">
        <!-- ALWAYS-VISIBLE EXAM HUD & TIMER BAR -->
        <div class="${t.examHud}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-[10px] px-2.5 py-1 rounded font-black uppercase tracking-wider bg-rose-600 text-white">${levelBadgeText}</span>
              <span id="exam-answered-count" class="text-xs font-bold ${t.textMuted} font-mono">Answered: 0 / ${EXAM_QUESTION_COUNT}</span>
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
              <span id="exam-step-indicator" class="text-xs font-bold ${t.textAccent} uppercase tracking-wider">Question 1 of ${EXAM_QUESTION_COUNT}</span>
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

    const t = getThemeTokens();
    display.innerText = formatTimer(examState.remainingSeconds);

    if (box) {
      if (examState.remainingSeconds <= 120) {
        box.className = t.examTimerCrit;
      } else if (examState.remainingSeconds <= 600) {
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

    const t = getThemeTokens();
    const answeredCount = examState.questions.filter(q => q.isAnswered).length;
    if (countEl) {
      countEl.innerText = `Answered: ${answeredCount} / ${EXAM_QUESTION_COUNT}`;
    }

    navGrid.innerHTML = examState.questions.map((q, idx) => {
      const isCurrent = idx === examState.currentIndex;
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

    const t = getThemeTokens();
    mountScratchpad('exam-scratchpad-slot');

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
      stepEl.innerText = `Question ${idx + 1} of ${EXAM_QUESTION_COUNT}`;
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
      openAnsBox.innerHTML = buildOpenInputHTML(q.answerSpec, 'exam-ans', q.userDraft, true);
      MathInputComponent.bindFields(openAnsBox, 'exam-ans', defaultFieldId, true);
    }

    if (window.Scratchpad && typeof Scratchpad.setStrokes === 'function') {
      Scratchpad.setStrokes(examState.scratchpadStrokes[idx] || []);
    }

    const prevBtn = document.getElementById('exam-prev-btn');
    const nextBtn = document.getElementById('exam-next-btn');
    const finishBtn = document.getElementById('exam-finish-btn');

    if (prevBtn) {
      prevBtn.className = `px-4 py-2.5 ${t.btnSecondary} disabled:opacity-40 font-bold text-xs rounded-xl transition`;
      prevBtn.disabled = idx === 0;
    }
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

    const t = getThemeTokens();
    const light = isLightTheme();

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
              <div class="text-xl sm:text-3xl font-black ${t.textHeading}">${totalCorrect} / ${EXAM_QUESTION_COUNT}</div>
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
              <button type="button" onclick="App.filterExamReview('all')" id="rev-filter-all" class="px-2.5 py-1 rounded-lg font-bold bg-indigo-600 text-white">All (${EXAM_QUESTION_COUNT})</button>
              <button type="button" onclick="App.filterExamReview('wrong')" id="rev-filter-wrong" class="px-2.5 py-1 rounded-lg font-bold ${t.btnSecondary}">Missed / Blank (${EXAM_QUESTION_COUNT - totalCorrect})</button>
              <button type="button" onclick="App.filterExamReview('correct')" id="rev-filter-correct" class="px-2.5 py-1 rounded-lg font-bold ${t.btnSecondary}">Correct (${totalCorrect})</button>
            </div>
          </div>

          <div id="exam-review-list" class="space-y-4">
            ${examState.questions.map((q, idx) => {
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

    renderMath(container);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function filterExamReview(filterType) {
    const t = getThemeTokens();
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

    const t = getThemeTokens();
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
      liveBarEl.innerHTML = renderMasteryBar(topic.id, true);
    }

    const bannerEl = document.getElementById('quiz-unit-banner-text');
    if (bannerEl) {
      const reasonTag = (quizMode === 'spaced' && q.spacedReason)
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
      const defaultFieldId = getDefaultFieldIdForSpec('quiz-ans', spec);
      openBox.className = t.openInputBox;
      openBox.innerHTML = buildOpenInputHTML(spec, 'quiz-ans', null, false);
      MathInputComponent.bindFields(openBox, 'quiz-ans', defaultFieldId, false);
    }

    document.getElementById('quiz-explanation')?.classList.add('hidden');
    document.getElementById('quiz-next-btn')?.classList.add('hidden');

    applyStaticShellTheme();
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
    const t = getThemeTokens();
    const light = isLightTheme();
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
        <div class="${t.explanationBody}">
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
      const t = getThemeTokens();
      const light = isLightTheme();
      const openBox = document.getElementById('quiz-open-answer-container');
      const summaryBox = document.getElementById('quiz-round-summary');
      if (openBox) openBox.classList.add('hidden');

      if (summaryBox) {
        summaryBox.classList.remove('hidden');
        if (quizMode === 'spaced') {
          summaryBox.innerHTML = `
            <div class="${t.summaryCardSpaced}">
              <h3 class="text-xl font-extrabold ${t.textHeading}">🧠 Spaced Learning Session Complete!</h3>
              <p class="text-sm ${t.textMuted}">You scored <strong class="${light ? 'text-emerald-600' : 'text-emerald-400'}">${roundScore} / 10</strong>. Your topic mastery bars and review intervals have been updated.</p>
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
          const currentIdx = allTopics.findIndex(item => item.id === state.currentTopicId);
          const nextTopic = currentIdx < allTopics.length - 1 ? allTopics[currentIdx + 1] : null;
          const currentStats = getTopicStats(state.currentTopicId);

          summaryBox.innerHTML = `
            <div class="${t.summaryCard}">
              <h3 class="text-xl font-extrabold ${t.textHeading}">🎉 Topic ${state.currentTopicId} Round Complete!</h3>
              <p class="text-sm ${t.textMuted}">Round Score: <strong class="${light ? 'text-emerald-600' : 'text-emerald-400'}">${roundScore} / 10</strong> • Current Topic Knowledge: <strong class="${t.textAccent}">${currentStats.mastery}%</strong></p>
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
    state = normalizeThemeState(state);
    MathInputComponent.configureGlobal();
    applyStaticShellTheme();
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
        state = normalizeThemeState(restoredState);
        applyStaticShellTheme();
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
    getCurrentAnswerSpec,
    nextQuestion,
    showSpacedLearning,
    startSpacedSession,
    showProgressDashboard,
    dismissProgressNotice,
    exportProgressBackup,
    triggerImportProgress,
    handleImportProgressFile,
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
