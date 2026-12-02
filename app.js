/**
 * app.js - Main Application Controller
 * Includes Dynamic Mastery Bars, Spaced Learning, Timed HNC Mock Exam Mode,
 * Free-Text Exam Input Mode, Dynamic Circuit & Waveform Visualisers,
 * Switchable Module Colours, and Lighter Highlighting (#283852 vs #1b2637) for Last Active Module
 */
const App = (function () {
  let state = StorageModule.loadState();
  let quizQuestions = [];
  let currentQuizIndex = 0;
  let roundScore = 0;
  let quizMode = 'topic'; // 'topic' | 'spaced'
  let examInputMode = false; // Resets per round; applies to lesson practice & spaced learning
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

  // (init() is called at the end of this IIFE, after every declaration below —
  // calling it here would crash on any const it reaches, e.g. BASE_UNIT_SET.)

  // Guard accidental browser tab close/refresh during an active Mock Exam
  window.addEventListener('beforeunload', (e) => {
    if (examState.active) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  function init() {
    updateScoreDisplay();
    updateSpacedBadge();
    updateThemeButtonUI();
    populateQuickTopicDropdown();
    filterCurriculum(state.currentFilter);
    updateResumeButton();

    // Always land on the home page (module directory) on load — resume is
    // via the Resume button, not an automatic jump into the last lesson.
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
      examInputMode = false;
      updateExamInputToggleUI();
      quizQuestions = [];
      for (let i = 0; i < 10; i++) {
        const q = topic.generateQuestion(i);
        q.topicId = topic.id;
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
    examInputMode = false;
    updateExamInputToggleUI();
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
  // TIMED HNC MOCK EXAM MODE (20 Qs • 60 Minutes • Full Review & Mastery Sync)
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
              <span class="text-xs text-slate-400 font-mono">20 Questions • 60 Minutes</span>
            </div>
            <h2 class="text-xl sm:text-2xl font-black text-white">📝 Timed Engineering Maths Mock Exam</h2>
            <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Test yourself under realistic exam conditions. Solutions are withheld until final submission, navigation outside the exam is locked, and your completed questions automatically update your Mastery & Spaced Learning profile.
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
              <span class="text-indigo-400 font-bold">🧭</span>
              <span><strong>Free Question Jump:</strong> Move back & forward freely and review answered status.</span>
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
        shuffledOptions: shuffleArray(rawQ.options),
        selectedOptionIndex: null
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

          <!-- Answer Options (Always multiple-choice during Mock Exam) -->
          <div id="exam-options" class="grid gap-3 sm:grid-cols-2"></div>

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

    const answeredCount = examState.questions.filter(q => q.selectedOptionIndex !== null).length;
    if (countEl) {
      countEl.innerText = `Answered: ${answeredCount} / ${EXAM_QUESTION_COUNT}`;
    }

    navGrid.innerHTML = examState.questions.map((q, idx) => {
      const isCurrent = idx === examState.currentIndex;
      const isAnswered = q.selectedOptionIndex !== null;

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

  function goToExamQuestion(targetIdx) {
    if (!examState.active) return;
    if (targetIdx < 0 || targetIdx >= examState.questions.length) return;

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

    const optionsEl = document.getElementById('exam-options');
    if (optionsEl) {
      optionsEl.innerHTML = q.shuffledOptions.map((opt, optIdx) => {
        const isSelected = q.selectedOptionIndex === optIdx;
        const btnStyle = isSelected
          ? 'bg-indigo-950/90 border-2 border-indigo-400 text-white shadow-md'
          : 'bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100';
        const badgeStyle = isSelected
          ? 'bg-indigo-600 text-white font-bold'
          : 'bg-slate-800 text-slate-400';

        return `
          <button type="button" onclick="App.selectExamOption(${optIdx})" class="text-left p-4 rounded-xl ${btnStyle} text-sm transition flex items-center justify-between gap-2">
            <span>${opt.text}</span>
            <span class="shrink-0 text-xs px-2 py-1 rounded font-mono ${badgeStyle}">
              ${isSelected ? '✓ ' : ''}${String.fromCharCode(65 + optIdx)}
            </span>
          </button>
        `;
      }).join('');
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

  function selectExamOption(optIdx) {
    if (!examState.active) return;
    const q = examState.questions[examState.currentIndex];
    if (!q) return;

    q.selectedOptionIndex = (q.selectedOptionIndex === optIdx) ? null : optIdx;
    renderExamQuestion();
  }

  function confirmSubmitExam() {
    if (!examState.active) return;
    const unanswered = examState.questions.filter(q => q.selectedOptionIndex === null).length;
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
    stopExamTimer();
    examState.active = false;
    setExamHeaderLockUI(false);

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
      const wasAnswered = q.selectedOptionIndex !== null;
      const isCorrect = wasAnswered && Boolean(q.shuffledOptions[q.selectedOptionIndex]?.isCorrect);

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
              const wasAnswered = q.selectedOptionIndex !== null;
              const userOpt = wasAnswered ? q.shuffledOptions[q.selectedOptionIndex] : null;
              const isCorrect = Boolean(userOpt?.isCorrect);
              const correctOpt = q.shuffledOptions.find(o => o.isCorrect);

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
                      <div>${wasAnswered ? userOpt.text : 'No answer selected'}</div>
                    </div>
                    <div class="p-3 rounded-lg border bg-emerald-950/30 border-emerald-500/40 text-emerald-200">
                      <div class="font-bold uppercase text-[10px] opacity-80 mb-1">Correct Answer:</div>
                      <div>${correctOpt ? correctOpt.text : ''}</div>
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
  // FREE-TEXT NUMERIC ENTRY ("EXAM INPUT MODE") PARSER & GRADING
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

  function parseEngineeringValue(rawText) {
    if (rawText === null || rawText === undefined) return null;

    let s = String(rawText).trim();
    // Strip HTML tags and LaTeX math wrappers/formatting
    s = s.replace(/<[^>]*>/g, ' ');
    s = s.replace(/\\\(|\\\)|\\\[|\\\]|\$\$/g, ' ').replace(/\$/g, ' ');
    s = s
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\operatorname\{([^}]*)\}/g, '$1')
      .replace(/\\Omega/g, 'Ω')
      .replace(/\\omega/g, 'Ω')
      .replace(/\\mu/g, 'μ')
      .replace(/\\degree|\^\{\\circ\}|\^\\circ|°/g, 'deg')
      .replace(/\\,|\\;|\\:|\\!|\\quad|\\qquad|\\/g, ' ')
      .replace(/−|–/g, '-')
      .replace(/\s+/g, ' ')
      .trim();

    if (!s) return null;

    // Extract leading numeric value (either a * 10^b or standard decimal/scientific)
    let numVal = NaN;
    let unitPart = '';

    const sciMatch = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+))\s*(?:times|×|\*)\s*10\^\{?([+-]?\d+)\}?\s*(.*)$/);
    if (sciMatch) {
      const mantissa = parseFloat(sciMatch[1]);
      const exp = parseInt(sciMatch[2], 10);
      if (!isNaN(mantissa) && !isNaN(exp)) {
        numVal = mantissa * Math.pow(10, exp);
        unitPart = sciMatch[3] || '';
      }
    } else {
      const numMatch = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/);
      if (numMatch) {
        numVal = parseFloat(numMatch[1]);
        unitPart = numMatch[2] || '';
      }
    }

    if (isNaN(numVal) || !isFinite(numVal)) return null;

    // Clean whitespace inside unit remainder (e.g. "k Hz" -> "kHz")
    const u = unitPart.replace(/\s+/g, '');

    // Reject multi-part answers, complex vectors (+j / ∠), equations, or algebraic variables
    if (BASE_UNIT_SET.has(u)) {
      return {
        rawNumber: numVal,
        prefixMultiplier: 1,
        baseValue: numVal,
        baseUnit: u,
        originalText: rawText
      };
    }

    if (u.length >= 2 && Object.prototype.hasOwnProperty.call(SI_PREFIX_MULTIPLIERS, u[0])) {
      const remUnit = u.slice(1);
      if (remUnit && BASE_UNIT_SET.has(remUnit)) {
        const mult = SI_PREFIX_MULTIPLIERS[u[0]];
        return {
          rawNumber: numVal,
          prefixMultiplier: mult,
          baseValue: numVal * mult,
          baseUnit: remUnit,
          originalText: rawText
        };
      }
    }

    if (u === 'k' || u === 'M') {
      const mult = SI_PREFIX_MULTIPLIERS[u];
      return {
        rawNumber: numVal,
        prefixMultiplier: mult,
        baseValue: numVal * mult,
        baseUnit: '',
        originalText: rawText
      };
    }

    return null;
  }

  function updateExamInputToggleUI() {
    const btn = document.getElementById('btn-exam-input-toggle');
    const dot = document.getElementById('exam-input-toggle-dot');
    const stateText = document.getElementById('exam-input-toggle-state');

    if (btn) {
      btn.setAttribute('aria-pressed', examInputMode ? 'true' : 'false');
      btn.className = examInputMode
        ? 'px-3 py-1 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400 flex items-center gap-1.5 transition shadow-sm'
        : 'px-3 py-1 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 flex items-center gap-1.5 transition';
    }
    if (dot) {
      dot.className = examInputMode
        ? 'w-2 h-2 rounded-full bg-emerald-300'
        : 'w-2 h-2 rounded-full bg-slate-500';
    }
    if (stateText) {
      stateText.innerText = examInputMode ? 'ON' : 'OFF';
    }
  }

  function syncExamInputUI() {
    const q = quizQuestions[currentQuizIndex];
    const optionsContainer = document.getElementById('quiz-options');
    const numericBox = document.getElementById('quiz-numeric-entry');
    const fallbackBadge = document.getElementById('exam-input-fallback-badge');
    const unitHint = document.getElementById('quiz-expected-unit-hint');

    updateExamInputToggleUI();

    if (!q || !optionsContainer || !numericBox) return;

    const correctOpt = q.options.find(o => o.isCorrect);
    const parsedExpected = correctOpt ? parseEngineeringValue(correctOpt.text) : null;
    const fallbackMsg = document.getElementById('quiz-numeric-fallback');
    const inputRow = document.getElementById('quiz-numeric-input-row');

    if (!examInputMode) {
      optionsContainer.classList.remove('hidden');
      numericBox.classList.add('hidden');
      fallbackBadge?.classList.add('hidden');
      return;
    }

    // Exam Input Mode is ON: fall back to multiple-choice if options cannot be parsed as numbers.
    // Show the box with a plain explanation instead of silently leaving the
    // options visible — otherwise the toggle looks like it does nothing.
    if (!parsedExpected) {
      optionsContainer.classList.remove('hidden');
      numericBox.classList.remove('hidden');
      inputRow?.classList.add('hidden');
      fallbackMsg?.classList.remove('hidden');
      fallbackBadge?.classList.remove('hidden');
      if (unitHint) unitHint.innerText = '';
      return;
    }

    // Valid numeric question: hide A/B/C/D buttons and show numeric entry + SI prefix selector
    optionsContainer.classList.add('hidden');
    numericBox.classList.remove('hidden');
    inputRow?.classList.remove('hidden');
    fallbackMsg?.classList.add('hidden');
    fallbackBadge?.classList.add('hidden');

    if (unitHint) {
      unitHint.innerText = parsedExpected.baseUnit
        ? `Expected base unit: ${parsedExpected.baseUnit}`
        : 'Dimensionless value';
    }
  }

  function toggleExamInputMode() {
    examInputMode = !examInputMode;
    syncExamInputUI();
    if (examInputMode && !currentQuestionAnswered) {
      const inputEl = document.getElementById('quiz-numeric-input');
      if (inputEl && !inputEl.disabled) {
        inputEl.focus();
      }
    }
  }

  function submitExamInput() {
    if (currentQuestionAnswered) return;

    const inputEl = document.getElementById('quiz-numeric-input');
    const prefixEl = document.getElementById('quiz-prefix-select');
    const submitBtn = document.getElementById('btn-submit-numeric');
    if (!inputEl || !prefixEl) return;

    const rawVal = parseFloat(inputEl.value);
    if (isNaN(rawVal) || !isFinite(rawVal)) {
      inputEl.focus();
      return;
    }

    const q = quizQuestions[currentQuizIndex];
    const correctOpt = q ? q.options.find(o => o.isCorrect) : null;
    const expected = correctOpt ? parseEngineeringValue(correctOpt.text) : null;
    if (!expected) return;

    const prefixMult = parseFloat(prefixEl.value) || 1;
    const userBaseValue = rawVal * prefixMult;
    const expectedBaseValue = expected.baseValue;

    let isCorrect = false;
    if (Math.abs(expectedBaseValue) === 0) {
      isCorrect = Math.abs(userBaseValue) <= 1e-9;
    } else {
      const tolerance = Math.abs(expectedBaseValue) * 0.02; // ±2% tolerance
      isCorrect = Math.abs(userBaseValue - expectedBaseValue) <= tolerance;
    }

    currentQuestionAnswered = true;
    inputEl.disabled = true;
    prefixEl.disabled = true;
    if (submitBtn) submitBtn.disabled = true;

    const prefixLabelMap = {
      '1e-12': 'p',
      '1e-9': 'n',
      '1e-6': 'μ',
      '1e-3': 'm',
      '1': '',
      '1e3': 'k',
      '1e6': 'M'
    };
    const chosenPrefixSymbol = prefixLabelMap[prefixEl.value] ?? '';
    const userFormatted = `${rawVal} ${chosenPrefixSymbol}${expected.baseUnit}`.trim();

    finalizeQuizAnswer(isCorrect, {
      userAnswerDisplay: userFormatted,
      correctAnswerDisplay: correctOpt.text
    });
  }

  // =========================================================================
  // QUIZ RENDERING & DYNAMIC MASTERY FEEDBACK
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

    const q = quizQuestions[currentQuizIndex];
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

    const shuffled = shuffleArray(q.options);
    const optionsContainer = document.getElementById('quiz-options');
    if (optionsContainer) {
      optionsContainer.innerHTML = shuffled.map((opt, idx) => `
        <button onclick="App.checkAnswer(${opt.isCorrect}, this)" class="quiz-opt-btn text-left p-4 rounded-xl bg-slate-900 hover:bg-slate-700/80 border border-slate-700 text-sm text-slate-100 transition flex items-center justify-between gap-2">
          <span>${opt.text}</span>
          <span class="shrink-0 text-xs px-2 py-1 bg-slate-800 rounded text-slate-400 font-mono">${String.fromCharCode(65 + idx)}</span>
        </button>
      `).join('');
    }

    // Reset numeric entry controls for the new question
    const inputEl = document.getElementById('quiz-numeric-input');
    const prefixEl = document.getElementById('quiz-prefix-select');
    const submitBtn = document.getElementById('btn-submit-numeric');
    if (inputEl) {
      inputEl.value = '';
      inputEl.disabled = false;
    }
    if (prefixEl) {
      prefixEl.value = '1';
      prefixEl.disabled = false;
    }
    if (submitBtn) {
      submitBtn.disabled = false;
    }

    syncExamInputUI();

    document.getElementById('quiz-explanation')?.classList.add('hidden');
    document.getElementById('quiz-next-btn')?.classList.add('hidden');

    applyLessonAndQuizTheme(topic);

    if (window.Scratchpad) Scratchpad.clear();
    const practiceEl = document.getElementById('practice-content');
    if (practiceEl) renderMath(practiceEl);
  }

  function finalizeQuizAnswer(isCorrect, numericSummary = null) {
    const buttons = document.querySelectorAll('.quiz-opt-btn');
    buttons.forEach(b => b.disabled = true);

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

    const numericBannerHtml = numericSummary
      ? `
        <div class="grid gap-2 sm:grid-cols-2 text-xs pt-1">
          <div class="p-2.5 rounded-lg border ${isCorrect ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200' : 'bg-rose-950/40 border-rose-500/40 text-rose-200'}">
            <span class="font-bold uppercase text-[10px] opacity-80 block">Your Entry:</span>
            <span class="font-mono font-bold">${numericSummary.userAnswerDisplay}</span>
          </div>
          <div class="p-2.5 rounded-lg border bg-emerald-950/30 border-emerald-500/40 text-emerald-200">
            <span class="font-bold uppercase text-[10px] opacity-80 block">Correct Value (±2%):</span>
            <span class="font-semibold">${numericSummary.correctAnswerDisplay}</span>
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
        ${numericBannerHtml}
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

  function checkAnswer(isCorrect, btn) {
    if (currentQuestionAnswered) return;
    currentQuestionAnswered = true;

    if (isCorrect) {
      btn.classList.add('bg-emerald-950/90', 'border-emerald-500', 'text-emerald-200');
    } else {
      btn.classList.add('bg-red-950/90', 'border-red-500', 'text-red-200');
    }

    finalizeQuizAnswer(isCorrect, null);
  }

  function nextQuestion() {
    if (currentQuizIndex < 9) {
      currentQuizIndex += 1;
      renderQuizQuestion();
    } else {
      const optionsContainer = document.getElementById('quiz-options');
      const numericBox = document.getElementById('quiz-numeric-entry');
      if (numericBox) numericBox.classList.add('hidden');
      if (optionsContainer) optionsContainer.classList.remove('hidden');

      if (quizMode === 'spaced') {
        if (optionsContainer) {
          optionsContainer.innerHTML = `
            <div class="col-span-2 bg-slate-900 p-6 rounded-xl border border-emerald-500/50 text-center space-y-4">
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
        }
      } else {
        const allTopics = CurriculumModule.getAllTopics();
        const currentIdx = allTopics.findIndex(t => t.id === state.currentTopicId);
        const nextTopic = currentIdx < allTopics.length - 1 ? allTopics[currentIdx + 1] : null;
        const currentStats = getTopicStats(state.currentTopicId);

        if (optionsContainer) {
          optionsContainer.innerHTML = `
            <div class="col-span-2 bg-slate-900 p-6 rounded-xl border border-indigo-500/50 text-center space-y-4">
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

  // Start the app only after every declaration above has run (see the note
  // at the old call site: init() mid-file crashed on BASE_UNIT_SET's TDZ
  // whenever a returning user had a lesson/spaced view saved).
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
    toggleExamInputMode,
    submitExamInput,
    checkAnswer,
    nextQuestion,
    showSpacedLearning,
    startSpacedSession,
    showMockExamSetup,
    selectExamLevel,
    startMockExam,
    getExamIndex,
    goToExamQuestion,
    selectExamOption,
    confirmSubmitExam,
    abandonExamToDirectory,
    filterExamReview,
    getCurrentTopicLabel,
    toggleTheme,
    renderMath
  };
})();

window.App = App;