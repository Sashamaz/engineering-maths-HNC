/**
 * storage.js - Hybrid Local & Firebase Cloud Sync Engine with Spaced Repetition & Theme State
 */
const StorageModule = (function () {
  const PREFIX = 'eng_math_v4_';

  // Firebase web config for engineering-maths-app-2195f
  const firebaseConfig = {
    apiKey: "AIzaSyBnXPu09Wwjl-K5ExmIBIua1KxrwTb2wD0",
    authDomain: "engineering-maths-app-2195f.firebaseapp.com",
    projectId: "engineering-maths-app-2195f",
    storageBucket: "engineering-maths-app-2195f.firebasestorage.app",
    messagingSenderId: "11950892124",
    appId: "1:11950892124:web:95d02b7763a7c68c4b3299"
  };

  let db = null;
  let auth = null;
  let currentUser = null;

  const defaultState = {
    currentTopicId: '0.1',
    currentTab: 'lesson',
    currentFilter: 'all',
    theme: 'light', // 'classic' | 'light'
    totalCorrect: 0,
    totalAttempted: 0,
    completedTopics: {},
    topicStats: {}
  };

  try {
    if (window.firebase && firebaseConfig.apiKey !== "YOUR_API_KEY") {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      auth = firebase.auth();
      db = firebase.firestore();
    }
  } catch (err) {
    console.warn("Firebase initialization skipped:", err);
  }

  function normalizeTopicStats(completedTopics, rawStats) {
    const stats = { ...(rawStats || {}) };
    const legacy = completedTopics || {};

    Object.keys(legacy).forEach(id => {
      if (!stats[id]) {
        const legacyScore = legacy[id] || 0;
        const initialMastery = Math.min(100, Math.round((legacyScore / 10) * 100));
        stats[id] = {
          mastery: initialMastery,
          streak: legacyScore >= 8 ? 2 : 1,
          intervalDays: legacyScore >= 8 ? 3 : 1,
          nextReview: Date.now() + (legacyScore >= 8 ? 3 : 1) * 86400000,
          lastReviewed: Date.now(),
          attempts: 10,
          correct: legacyScore
        };
      }
    });

    return stats;
  }

  function loadState() {
    try {
      const completedTopics = JSON.parse(localStorage.getItem(PREFIX + 'completed') || '{}');
      const rawStats = JSON.parse(localStorage.getItem(PREFIX + 'topicStats') || '{}');
      return {
        currentTopicId: localStorage.getItem(PREFIX + 'topicId') || defaultState.currentTopicId,
        currentTab: localStorage.getItem(PREFIX + 'tab') || defaultState.currentTab,
        currentFilter: localStorage.getItem(PREFIX + 'filter') || defaultState.currentFilter,
        theme: localStorage.getItem(PREFIX + 'theme') || defaultState.theme,
        totalCorrect: parseInt(localStorage.getItem(PREFIX + 'correct') || '0', 10),
        totalAttempted: parseInt(localStorage.getItem(PREFIX + 'attempted') || '0', 10),
        completedTopics,
        topicStats: normalizeTopicStats(completedTopics, rawStats)
      };
    } catch (e) {
      return { ...defaultState };
    }
  }

  function saveState(state, replaceAll = false) {
    try {
      localStorage.setItem(PREFIX + 'topicId', state.currentTopicId);
      localStorage.setItem(PREFIX + 'tab', state.currentTab);
      localStorage.setItem(PREFIX + 'filter', state.currentFilter);
      localStorage.setItem(PREFIX + 'theme', state.theme || 'light');
      localStorage.setItem(PREFIX + 'correct', state.totalCorrect);
      localStorage.setItem(PREFIX + 'attempted', state.totalAttempted);
      localStorage.setItem(PREFIX + 'completed', JSON.stringify(state.completedTopics || {}));
      localStorage.setItem(PREFIX + 'topicStats', JSON.stringify(state.topicStats || {}));
    } catch (e) {
      console.error('LocalStorage write error:', e);
    }

    if (currentUser && db) {
      const docRef = db.collection('users').doc(currentUser.uid);
      const payload = {
        ...state,
        lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
      };
      const writePromise = replaceAll
        ? docRef.set(payload)
        : docRef.set(payload, { merge: true });
      writePromise.catch(err => {
        console.warn('Cloud sync error:', err);
      });
    }
  }

  function mergeTopicStats(localStats, remoteStats) {
    const merged = { ...(localStats || {}) };
    const remote = remoteStats || {};

    Object.keys(remote).forEach(id => {
      if (!merged[id]) {
        merged[id] = remote[id];
      } else {
        const localTime = merged[id].lastReviewed || 0;
        const remoteTime = remote[id].lastReviewed || 0;
        if (remoteTime >= localTime) {
          merged[id] = remote[id];
        }
      }
    });

    return merged;
  }

  function signInWithGoogle() {
    if (!auth) return alert("Firebase is not configured yet. Add your keys to storage.js.");
    const provider = new firebase.auth.GoogleAuthProvider();
    auth.signInWithPopup(provider).catch(error => {
      console.error("Sign-in error:", error);
    });
  }

  function signOutUser() {
    if (auth) auth.signOut();
  }

  function initAuthWatcher(onDataRestored) {
    if (!auth) return;

    auth.onAuthStateChanged(async (user) => {
      const loginBtn = document.getElementById('btn-login');
      const profile = document.getElementById('user-profile');
      const avatar = document.getElementById('user-avatar');

      if (user) {
        currentUser = user;
        if (loginBtn) loginBtn.classList.add('hidden');
        if (profile) {
          profile.classList.remove('hidden');
          profile.classList.add('flex');
        }
        if (avatar) avatar.src = user.photoURL || '';

        try {
          const doc = await db.collection('users').doc(user.uid).get();
          if (doc.exists) {
            const remoteData = doc.data();
            const localData = loadState();
            const mergedCompleted = { ...(localData.completedTopics || {}), ...(remoteData.completedTopics || {}) };
            const mergedStats = mergeTopicStats(
              normalizeTopicStats(localData.completedTopics, localData.topicStats),
              normalizeTopicStats(remoteData.completedTopics, remoteData.topicStats)
            );

            const merged = {
              currentTopicId: remoteData.currentTopicId || localData.currentTopicId,
              currentTab: remoteData.currentTab || localData.currentTab,
              currentFilter: remoteData.currentFilter || localData.currentFilter,
              theme: remoteData.theme || localData.theme || 'light',
              totalCorrect: Math.max(remoteData.totalCorrect || 0, localData.totalCorrect || 0),
              totalAttempted: Math.max(remoteData.totalAttempted || 0, localData.totalAttempted || 0),
              completedTopics: mergedCompleted,
              topicStats: mergedStats
            };

            saveState(merged);
            if (typeof onDataRestored === 'function') {
              onDataRestored(merged);
            }
          } else {
            saveState(loadState());
          }
        } catch (e) {
          console.error("Failed to load user document:", e);
        }
      } else {
        currentUser = null;
        if (loginBtn) loginBtn.classList.remove('hidden');
        if (profile) {
          profile.classList.add('hidden');
          profile.classList.remove('flex');
        }
      }
    });
  }

  return {
    loadState,
    saveState,
    normalizeTopicStats,
    signInWithGoogle,
    signOutUser,
    initAuthWatcher
  };
})();
