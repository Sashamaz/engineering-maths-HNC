/**
 * core.js — Shared namespace + session state for the Engineering Maths app.
 *
 * Loaded first. Every feature module is an IIFE that registers its public
 * functions on window.EngMaths; app.js (loaded last) exposes the App API.
 * No behaviour lives here — only the shared mutable state that used to be
 * closure state inside the single app.js IIFE, plus the app-wide constants.
 */
window.EngMaths = window.EngMaths || {};
(function (E) {
  E.DAY_MS = 24 * 60 * 60 * 1000;
  E.EXAM_DURATION_SEC = 60 * 60; // 60 minutes
  E.EXAM_QUESTION_COUNT = 20;

  // Mutable session state shared by all modules.
  E.shared = {
    // Restored by app.js at load:
    //   S.state = E.normalizeThemeState(StorageModule.loadState());
    state: null,
    quizQuestions: [],
    currentQuizIndex: 0,
    roundScore: 0,
    quizMode: 'topic', // 'topic' | 'spaced'
    currentQuestionAnswered: false,
    progressStatusNotice: null, // { type: 'success' | 'error', text: string }
    examState: {
      active: false,
      level: 'L4', // 'L3' | 'L4' | 'mixed'
      questions: [],
      currentIndex: 0,
      remainingSeconds: E.EXAM_DURATION_SEC,
      timerId: null,
      scratchpadStrokes: []
    }
  };
})(window.EngMaths);
