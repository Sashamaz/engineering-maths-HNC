/**
 * theme.js — Light (default) & Classic dark theme system.
 * Per-theme tokens, shell theming, theme toggle and live view re-theming.
 * Part of the Engineering Maths Masterclass app. Registers its public
 * functions on window.EngMaths (see core.js). Loaded after core.js,
 * before app.js. Plain <script defer> file — not an ES module.
 */
(function (E) {
  const S = E.shared;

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

  // =========================================================================
  // CENTRALIZED THEME SYSTEM: LIGHT (DEFAULT) & CLASSIC DARK
  // =========================================================================
  function isLightTheme() {
    return (S.state.theme || 'light') === 'light';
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
        ? 'bg-white/95 backdrop-blur border-b border-slate-200 p-2.5 sm:p-4 sticky top-0 z-50 shadow-sm transition-colors'
        : 'bg-slate-900 border-b border-slate-800 p-2.5 sm:p-4 sticky top-0 z-50 shadow-lg transition-colors';
    }

    const hTitle = document.getElementById('header-title');
    if (hTitle) {
      hTitle.className = light
        ? 'font-bold text-sm sm:text-lg leading-tight text-slate-900 truncate whitespace-nowrap'
        : 'font-bold text-sm sm:text-lg leading-tight text-slate-100 truncate whitespace-nowrap';
    }

    const hSub = document.getElementById('header-subtitle');
    if (hSub) {
      // Hidden on small screens so the phone top bar is a single short row;
      // the full subtitle returns from the sm breakpoint up (desktop unchanged).
      hSub.className = light
        ? 'text-[11px] sm:text-xs text-indigo-600 font-medium truncate whitespace-nowrap hidden sm:block'
        : 'text-[11px] sm:text-xs text-indigo-400 font-medium truncate whitespace-nowrap hidden sm:block';
    }

    const spacedNav = document.getElementById('btn-spaced-nav');
    if (spacedNav) {
      const isLocked = S.examState.active;
      spacedNav.className = light
        ? `w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-emerald-800 hover:bg-emerald-50 transition relative${isLocked ? ' opacity-50' : ''}`
        : `w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-emerald-300 hover:bg-slate-700/60 transition relative${isLocked ? ' opacity-50' : ''}`;
    }

    const progressNav = document.getElementById('btn-progress-nav');
    if (progressNav) {
      const isLocked = S.examState.active;
      progressNav.className = light
        ? `w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-sky-800 hover:bg-sky-50 transition${isLocked ? ' opacity-50' : ''}`
        : `w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-sky-300 hover:bg-slate-700/60 transition${isLocked ? ' opacity-50' : ''}`;
    }

    if (!S.examState.active) {
      const examNav = document.getElementById('btn-mock-exam');
      if (examNav) {
        examNav.className = light
          ? 'w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-rose-800 hover:bg-rose-50 transition'
          : 'w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-rose-300 hover:bg-slate-700/60 transition';
      }
    }

    const formNav = document.getElementById('btn-formulas-nav');
    if (formNav) {
      formNav.className = light
        ? 'w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-amber-800 hover:bg-amber-50 transition'
        : 'w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-amber-300 hover:bg-slate-700/60 transition';
    }

    const unitsNav = document.getElementById('btn-units-nav');
    if (unitsNav) {
      unitsNav.className = light
        ? 'w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-indigo-800 hover:bg-indigo-50 transition'
        : 'w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-indigo-300 hover:bg-slate-700/60 transition';
    }

    // Burger button and dropdown menu. The menu's hidden state is
    // preserved across theme applications, like the search clear button.
    const navMenuBtn = document.getElementById('btn-nav-menu');
    if (navMenuBtn) {
      navMenuBtn.className = light
        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-base leading-none px-2 sm:px-2.5 py-2 rounded-lg font-bold flex items-center justify-center transition whitespace-nowrap shrink-0'
        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-base leading-none px-2 sm:px-2.5 py-2 rounded-lg font-bold flex items-center justify-center transition whitespace-nowrap shrink-0';
    }

    const navMenu = document.getElementById('nav-menu');
    if (navMenu) {
      const menuHidden = navMenu.classList.contains('hidden');
      navMenu.className = light
        ? 'absolute right-0 top-full mt-2 w-60 rounded-xl border border-slate-200 bg-white shadow-lg z-50 overflow-hidden divide-y divide-slate-100'
        : 'absolute right-0 top-full mt-2 w-60 rounded-xl border border-slate-700 bg-slate-800 shadow-lg z-50 overflow-hidden divide-y divide-slate-700/60';
      if (menuHidden) navMenu.classList.add('hidden');
    }

    const scorePill = document.getElementById('header-score-pill');
    if (scorePill) {
      scorePill.className = light
        ? 'bg-slate-100 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-slate-200 text-xs flex items-center space-x-1 whitespace-nowrap shrink-0'
        : 'bg-slate-800 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-slate-700 text-xs flex items-center space-x-1 whitespace-nowrap shrink-0';
    }

    const scoreDisp = document.getElementById('score-display');
    if (scoreDisp) {
      scoreDisp.className = light ? 'text-emerald-600 font-bold' : 'text-emerald-400 font-bold';
    }

    // Log-out button: the avatar and the full "Log out" label sit side by
    // side and neither may shrink or wrap, in either theme, so the picture
    // can never cover part of the word.
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.className = light
        ? 'text-[11px] sm:text-xs text-slate-500 hover:text-red-600 transition whitespace-nowrap shrink-0'
        : 'text-[11px] sm:text-xs text-slate-400 hover:text-red-400 transition whitespace-nowrap shrink-0';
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

    const dirFilterBar = document.getElementById('directory-filter-bar');
    if (dirFilterBar) {
      dirFilterBar.className = light
        ? 'flex flex-wrap gap-2 pt-3 border-t border-slate-200'
        : 'flex flex-wrap gap-2 pt-2 border-t border-slate-700/80';
    }

    // Topic Search Bar (in the directory hero card)
    const dirSearchBar = document.getElementById('directory-search-bar');
    if (dirSearchBar) {
      dirSearchBar.className = light
        ? 'flex items-center gap-2 pt-3 border-t border-slate-200'
        : 'flex items-center gap-2 pt-2 border-t border-slate-700/80';
    }

    const searchInput = document.getElementById('topic-search-input');
    if (searchInput) {
      searchInput.className = light
        ? 'w-full bg-slate-50 border border-slate-300 text-sm text-slate-900 rounded-xl pl-9 pr-9 py-2.5 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500'
        : 'w-full bg-slate-900 border border-slate-700 text-sm text-white rounded-xl pl-9 pr-9 py-2.5 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-400';
    }

    const searchClear = document.getElementById('topic-search-clear');
    if (searchClear) {
      // Preserve the hidden state: the button only shows while a search is active.
      const clearHidden = searchClear.classList.contains('hidden');
      searchClear.className = light
        ? 'absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-sm px-1'
        : 'absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 text-sm px-1';
      if (clearHidden) searchClear.classList.add('hidden');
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
  // THEME TOGGLE & LIVE VIEW STYLING (LIGHT vs CLASSIC DARK)
  // =========================================================================
  function toggleTheme() {
    S.state.theme = isLightTheme() ? 'classic' : 'light';
    StorageModule.saveState(S.state);
    applyStaticShellTheme();
    updateThemeButtonUI();
    refreshCurrentViewTheme();
  }

  function updateThemeButtonUI() {
    const btn = document.getElementById('btn-theme-toggle');
    if (!btn) return;

    if (isLightTheme()) {
      btn.innerHTML = `<span>☀️</span> <span class="hidden lg:inline">Light</span>`;
      btn.className = 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs px-2 sm:px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition shadow-2xs whitespace-nowrap shrink-0';
      btn.title = 'Active: Light Theme (Click to switch to Classic Dark)';
    } else {
      btn.innerHTML = `<span>🌙</span> <span class="hidden lg:inline">Dark</span>`;
      btn.className = 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs px-2 sm:px-2.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0';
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
    const savedStrokes = (!S.examState.active && window.Scratchpad && typeof Scratchpad.getStrokes === 'function')
      ? Scratchpad.getStrokes() : null;

    const isTopicListVisible = !document.getElementById('view-topic-list')?.classList.contains('hidden');
    const isSpacedVisible = !document.getElementById('view-spaced')?.classList.contains('hidden');
    const isProgressVisible = !document.getElementById('view-progress')?.classList.contains('hidden');
    const isExamVisible = !document.getElementById('view-exam')?.classList.contains('hidden');
    const isLessonViewVisible = !document.getElementById('view-lesson')?.classList.contains('hidden');

    if (isTopicListVisible) {
      E.filterCurriculum(S.state.currentFilter);
    } else if (isSpacedVisible) {
      E.showSpacedLearning();
    } else if (isProgressVisible) {
      E.showProgressDashboard();
    } else if (isExamVisible) {
      if (S.examState.active) {
        E.captureCurrentExamDraft(false);
        const hud = document.querySelector('#view-exam > div > div:first-child');
        if (hud) hud.className = getThemeTokens().examHud;
        E.updateTimerDisplay();
        E.renderExamQuestion();
      } else {
        E.showMockExamSetup();
      }
    } else if (isLessonViewVisible) {
      const currentQ = S.quizQuestions[S.currentQuizIndex];
      const activeTopicId = (S.quizMode === 'spaced' && currentQ && currentQ.topicId)
        ? currentQ.topicId
        : S.state.currentTopicId;
      const topic = CurriculumModule.getTopicById(activeTopicId);
      applyLessonAndQuizTheme(topic);

      // Re-render open answer box in place if currently answering a question
      const openBox = document.getElementById('quiz-open-answer-container');
      if (openBox && !openBox.classList.contains('hidden') && currentQ && !S.currentQuestionAnswered) {
        const spec = currentQ.answerSpec || E.classifyQuestionAnswer(currentQ);
        const defaultFieldId = E.getDefaultFieldIdForSpec('quiz-ans', spec);
        openBox.innerHTML = E.buildOpenInputHTML(spec, 'quiz-ans', currentQ.userDraft, false);
        E.MathInputComponent.bindFields(openBox, 'quiz-ans', defaultFieldId, false);
      }

      // Refresh lesson card classes if lesson tab is visible
      const lessonContent = document.getElementById('lesson-content');
      if (lessonContent && !lessonContent.classList.contains('hidden')) {
        E.selectTopicById(S.state.currentTopicId, false);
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
    // Rebuild the calculator drawer in place if it is open, so it follows
    // the new theme. Its expression survives (it lives in module state).
    if (E.CalculatorModule && typeof E.CalculatorModule.applyTheme === 'function') E.CalculatorModule.applyTheme();
  }

  function applyLessonAndQuizTheme(topic) {
    const t = getThemeTokens();
    const hiddenSuffix = S.quizMode === 'spaced' ? ' hidden' : '';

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
      if (S.state.currentTab === 'practice') {
        btnPractice.className = 'px-3.5 py-2 rounded-lg font-bold bg-indigo-600 text-white text-xs transition';
        btnLesson.className = `px-3.5 py-2 rounded-lg font-bold ${t.btnSecondary} text-xs transition`;
      } else {
        btnLesson.className = 'px-3.5 py-2 rounded-lg font-bold bg-indigo-600 text-white text-xs transition';
        btnPractice.className = `px-3.5 py-2 rounded-lg font-bold ${t.btnSecondary} text-xs transition`;
      }
    }
  }

  function updateResumeButton() {
    if (!S.state.currentTopicId) return;
    const resumeBtn = document.getElementById('resume-btn');
    if (resumeBtn) {
      const lastT = CurriculumModule.getTopicById(S.state.currentTopicId);
      resumeBtn.innerText = `▶ Resume ${lastT.id}: ${lastT.title.replace(/^[0-9.]+\s*/, '')}`;
      resumeBtn.classList.remove('hidden');
    }
  }

  function updateScoreDisplay() {
    const el = document.getElementById('score-display');
    if (el) el.innerText = `${S.state.totalCorrect}/${S.state.totalAttempted}`;
  }

  // Register public functions on the shared namespace.
  E.normalizeThemeState = normalizeThemeState;
  E.isLightTheme = isLightTheme;
  E.getThemeTokens = getThemeTokens;
  E.applyStaticShellTheme = applyStaticShellTheme;
  E.toggleTheme = toggleTheme;
  E.updateThemeButtonUI = updateThemeButtonUI;
  E.refreshCurrentViewTheme = refreshCurrentViewTheme;
  E.applyLessonAndQuizTheme = applyLessonAndQuizTheme;
  E.updateResumeButton = updateResumeButton;
  E.updateScoreDisplay = updateScoreDisplay;
})(window.EngMaths);
