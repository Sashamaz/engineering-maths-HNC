/**
 * dashboard.js — Progress dashboard & JSON export / import backup.
 * Overall + per-module mastery, weakest-area badge, dated JSON backup
 * download and validated restore (localStorage + Firestore).
 * Part of the Engineering Maths Masterclass app. Registers its public
 * functions on window.EngMaths (see core.js). Loaded after core.js,
 * before app.js. Plain <script defer> file — not an ES module.
 */
(function (E) {
  const S = E.shared;

  // =========================================================================
  // PROGRESS DASHBOARD & OFFLINE JSON EXPORT / IMPORT BACKUP
  // =========================================================================
  function dismissProgressNotice() {
    S.progressStatusNotice = null;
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
      totalCorrect: S.state.totalCorrect || 0,
      totalAttempted: S.state.totalAttempted || 0,
      currentTopicId: S.state.currentTopicId || '0.1',
      completedTopics: { ...(S.state.completedTopics || {}) },
      bestScores: { ...(S.state.completedTopics || {}) },
      topicStats: { ...(S.state.topicStats || {}) }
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

      S.progressStatusNotice = {
        type: 'success',
        text: `Progress backup saved as "${filename}". Keep this file safe so you can restore your progress anytime.`
      };
    } catch (err) {
      console.error('Progress export error:', err);
      S.progressStatusNotice = {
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
    const candidateTopicId = typeof rawObj.currentTopicId === 'string' ? rawObj.currentTopicId : S.state.currentTopicId;
    const validTopicId = allTopics.some(t => t.id === candidateTopicId) ? candidateTopicId : S.state.currentTopicId;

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
        S.progressStatusNotice = {
          type: 'error',
          text: 'Could not read that file — please choose a valid .json progress backup exported from this app.'
        };
        showProgressDashboard(true);
        return;
      }

      const check = validateProgressBackup(parsed);
      if (!check.valid) {
        S.progressStatusNotice = {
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

      S.state.topicStats = check.restored.topicStats;
      S.state.completedTopics = check.restored.completedTopics;
      S.state.totalCorrect = check.restored.totalCorrect;
      S.state.totalAttempted = check.restored.totalAttempted;
      S.state.currentTopicId = check.restored.currentTopicId;

      // Save through standard storage path (writes localStorage + syncs to Firestore)
      StorageModule.saveState(S.state, true);

      E.updateScoreDisplay();
      E.updateSpacedBadge();
      E.updateResumeButton();

      S.progressStatusNotice = {
        type: 'success',
        text: `Progress restored successfully (${topicCount} studied topic${topicCount === 1 ? '' : 's'}, ${S.state.totalCorrect} correct answers).`
      };
      showProgressDashboard(true);
    };

    reader.onerror = function () {
      S.progressStatusNotice = {
        type: 'error',
        text: 'Unable to read the selected file from your device. Please try again.'
      };
      showProgressDashboard(true);
    };

    reader.readAsText(file);
  }

  function showProgressDashboard(preserveNotice = false) {
    if (!E.confirmAbandonExam()) return;
    if (!preserveNotice) {
      S.progressStatusNotice = null;
    }

    E.hideAllViews();

    const t = E.getThemeTokens();
    const light = E.isLightTheme();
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
      const stats = E.getTopicStats(topic.id);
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

    const totalAnswered = Math.max(S.state.totalAttempted || 0, sumTopicAttempts);
    const totalRight = Math.max(S.state.totalCorrect || 0, sumTopicCorrect);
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
        const st = E.getTopicStats(topic.id);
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
    if (S.progressStatusNotice) {
      const isOk = S.progressStatusNotice.type === 'success';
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
            <span>${E.escapeHtmlContent(S.progressStatusNotice.text)}</span>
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

  // Register public functions on the shared namespace.
  E.dismissProgressNotice = dismissProgressNotice;
  E.exportProgressBackup = exportProgressBackup;
  E.triggerImportProgress = triggerImportProgress;
  E.validateProgressBackup = validateProgressBackup;
  E.handleImportProgressFile = handleImportProgressFile;
  E.showProgressDashboard = showProgressDashboard;
})(window.EngMaths);
