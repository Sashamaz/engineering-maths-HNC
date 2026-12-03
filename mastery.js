/**
 * mastery.js — Mastery, spaced repetition & Spaced Learning sessions.
 * Per-topic mastery (first correct = 22, then +15, wrong = floor 5), streaks,
 * due dates and the adaptive review queue.
 * Part of the Engineering Maths Masterclass app. Registers its public
 * functions on window.EngMaths (see core.js). Loaded after core.js,
 * before app.js. Plain <script defer> file — not an ES module.
 */
(function (E) {
  const S = E.shared;

  // =========================================================================
  // DYNAMIC MASTERY & SPACED REPETITION ENGINE
  // =========================================================================
  function getTopicStats(topicId) {
    if (!S.state.topicStats) S.state.topicStats = {};
    return S.state.topicStats[topicId] || {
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

    const nextReview = isCorrect ? now + intervalDays * E.DAY_MS : now;

    S.state.topicStats[topicId] = {
      mastery,
      streak,
      intervalDays,
      nextReview,
      lastReviewed: now,
      attempts,
      correct,
      // Preserve any diagnosed-mistake counts recorded for this topic.
      ...(prev.mistakeCounts ? { mistakeCounts: prev.mistakeCounts } : {})
    };

    S.state.completedTopics[topicId] = Math.round(mastery / 10);

    StorageModule.saveState(S.state);
    updateSpacedBadge();
  }

  // Smart mistake diagnostics: count diagnosed mistake types per topic.
  // Additive field only — survives save/load via the existing normalisation
  // (unknown fields pass through) and is preserved by recordTopicAttempt.
  function recordMistakeDiagnosis(topicId, code) {
    if (!topicId || !code) return;
    const stats = getTopicStats(topicId);
    const counts = { ...(stats.mistakeCounts || {}) };
    counts[code] = (counts[code] || 0) + 1;
    S.state.topicStats[topicId] = { ...stats, mistakeCounts: counts };
    StorageModule.saveState(S.state);
  }

  function getMasteryMeta(stats) {
    const m = stats.mastery || 0;
    const isLearned = stats.attempts > 0 || m > 0;
    const isDue = isLearned && Date.now() >= (stats.nextReview || 0);
    const light = E.isLightTheme();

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
    const t = E.getThemeTokens();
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

        const overdueDays = Math.max(0, (now - (stats.nextReview || 0)) / E.DAY_MS);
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
  // SPACED LEARNING DASHBOARD & ADAPTIVE REVIEW QUEUE
  // =========================================================================
  function showSpacedLearning() {
    if (!E.confirmAbandonExam()) return;
    localStorage.setItem('eng_math_v4_view', 'spaced');
    E.hideAllViews();

    const t = E.getThemeTokens();
    const light = E.isLightTheme();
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
    if (!E.confirmAbandonExam()) return;
    const learnedList = getLearnedTopicsWithPriority();
    if (learnedList.length === 0) {
      showSpacedLearning();
      return;
    }

    S.quizMode = 'spaced';
    S.quizQuestions = [];
    S.currentQuizIndex = 0;
    S.roundScore = 0;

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
      q.answerSpec = E.classifyQuestionAnswer(q);
      q.spacedReason = picked.stats.mastery < 50
        ? `⚠️ Weak Mastery (${picked.stats.mastery}%) — Priority Review`
        : (picked.isDue ? `⏰ Scheduled Spaced Review` : `🔄 Active Recall Check`);
      S.quizQuestions.push(q);
    }

    E.hideAllViews();
    E.mountScratchpad('practice-scratchpad-slot');
    document.getElementById('view-lesson')?.classList.remove('hidden');

    const topBar = document.getElementById('lesson-top-bar');
    if (topBar) topBar.classList.add('hidden');

    document.getElementById('lesson-content')?.classList.add('hidden');
    const practiceContent = document.getElementById('practice-content');
    practiceContent?.classList.remove('hidden');

    E.renderQuizQuestion();
    setTimeout(() => {
      if (window.Scratchpad) Scratchpad.init(true);
      if (practiceContent) E.renderMath(practiceContent);
    }, 40);
  }

  // Register public functions on the shared namespace.
  E.getTopicStats = getTopicStats;
  E.recordTopicAttempt = recordTopicAttempt;
  E.recordMistakeDiagnosis = recordMistakeDiagnosis;
  E.getMasteryMeta = getMasteryMeta;
  E.renderMasteryBar = renderMasteryBar;
  E.getLearnedTopicsWithPriority = getLearnedTopicsWithPriority;
  E.updateSpacedBadge = updateSpacedBadge;
  E.showSpacedLearning = showSpacedLearning;
  E.startSpacedSession = startSpacedSession;
})(window.EngMaths);
