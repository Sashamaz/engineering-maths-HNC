/**
 * app.js - Main Application Controller
 * Includes Dynamic Mastery Bars, Spaced Learning, Switchable Module Colours,
 * and Lighter Highlighting (#283852 vs #1b2637) for the Last Active Module
 */
const App = (function () {
  let state = StorageModule.loadState();
  let quizQuestions = [];
  let currentQuizIndex = 0;
  let roundScore = 0;
  let quizMode = 'topic'; // 'topic' | 'spaced'

  const DAY_MS = 24 * 60 * 60 * 1000;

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

  window.addEventListener('DOMContentLoaded', init);

  function init() {
    updateScoreDisplay();
    updateSpacedBadge();
    updateThemeButtonUI();
    populateQuickTopicDropdown();
    filterCurriculum(state.currentFilter);
    updateResumeButton();

    const savedView = localStorage.getItem('eng_math_v4_view');
    if (savedView === 'spaced') {
      showSpacedLearning();
    } else if (savedView === 'lesson') {
      selectTopicById(state.currentTopicId, true);
      switchTab(state.currentTab, false);
    } else {
      showTopicList();
    }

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
    const isLessonViewVisible = !document.getElementById('view-lesson')?.classList.contains('hidden');

    if (isTopicListVisible) {
      filterCurriculum(state.currentFilter);
    } else if (isSpacedVisible) {
      showSpacedLearning();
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

    const topBar = document.getElementById('lesson-top-bar');
    if (topBar) {
      // Preserve 'hidden' during mixed Spaced Learning sessions (top bar stays hidden there)
      const hiddenSuffix = quizMode === 'spaced' ? ' hidden' : '';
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
  // NAVIGATION VIEWS: DIRECTORY, LESSON & SPACED LEARNING
  // =========================================================================
  function hideAllViews() {
    document.getElementById('view-topic-list')?.classList.add('hidden');
    document.getElementById('view-lesson')?.classList.add('hidden');
    document.getElementById('view-spaced')?.classList.add('hidden');
  }

  function showTopicList() {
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

    // Identify the last module worked on from state.currentTopicId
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
    selectTopicById(state.currentTopicId, true);
  }

  function selectTopicById(topicId, resetQuiz = true) {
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
      renderMath(lessonContainer);
    }

    if (resetQuiz || quizQuestions.length === 0) {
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
      q.spacedReason = picked.stats.mastery < 50
        ? `⚠️ Weak Mastery (${picked.stats.mastery}%) — Priority Review`
        : (picked.isDue ? `⏰ Scheduled Spaced Review` : `🔄 Active Recall Check`);
      quizQuestions.push(q);
    }

    hideAllViews();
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

    document.getElementById('quiz-explanation')?.classList.add('hidden');
    document.getElementById('quiz-next-btn')?.classList.add('hidden');

    applyLessonAndQuizTheme(topic);

    if (window.Scratchpad) Scratchpad.clear();
    const practiceEl = document.getElementById('practice-content');
    if (practiceEl) renderMath(practiceEl);
  }

  function checkAnswer(isCorrect, btn) {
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
      btn.classList.add('bg-emerald-950/90', 'border-emerald-500', 'text-emerald-200');
    } else {
      btn.classList.add('bg-red-950/90', 'border-red-500', 'text-red-200');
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
      const optionsContainer = document.getElementById('quiz-options');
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

  return {
    showTopicList,
    filterCurriculum,
    selectTopicById,
    resumeSavedTopic,
    switchTab,
    checkAnswer,
    nextQuestion,
    showSpacedLearning,
    startSpacedSession,
    toggleTheme,
    renderMath
  };
})();
