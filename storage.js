/**
 * storage.js - Hybrid Local & Firebase Cloud Sync Engine
 * Works offline via localStorage, and syncs across devices when signed in with Google.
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
    totalCorrect: 0,
    totalAttempted: 0,
    completedTopics: {}
  };

  // Initialize Firebase safely
  try {
    if (window.firebase) {
      firebase.initializeApp(firebaseConfig);
      auth = firebase.auth();
      db = firebase.firestore();
    }
  } catch (err) {
    console.warn("Firebase initialization skipped or failed:", err);
  }

  function loadState() {
    try {
      return {
        currentTopicId: localStorage.getItem(PREFIX + 'topicId') || defaultState.currentTopicId,
        currentTab: localStorage.getItem(PREFIX + 'tab') || defaultState.currentTab,
        currentFilter: localStorage.getItem(PREFIX + 'filter') || defaultState.currentFilter,
        totalCorrect: parseInt(localStorage.getItem(PREFIX + 'correct') || '0', 10),
        totalAttempted: parseInt(localStorage.getItem(PREFIX + 'attempted') || '0', 10),
        completedTopics: JSON.parse(localStorage.getItem(PREFIX + 'completed') || '{}')
      };
    } catch (e) {
      return { ...defaultState };
    }
  }

  function saveState(state) {
    // 1. Always save instantly to local storage
    try {
      localStorage.setItem(PREFIX + 'topicId', state.currentTopicId);
      localStorage.setItem(PREFIX + 'tab', state.currentTab);
      localStorage.setItem(PREFIX + 'filter', state.currentFilter);
      localStorage.setItem(PREFIX + 'correct', state.totalCorrect);
      localStorage.setItem(PREFIX + 'attempted', state.totalAttempted);
      localStorage.setItem(PREFIX + 'completed', JSON.stringify(state.completedTopics));
    } catch (e) {
      console.error('LocalStorage write error:', e);
    }

    // 2. If signed in, sync automatically to Cloud Firestore
    if (currentUser && db) {
      db.collection('users').doc(currentUser.uid).set({
        ...state,
        lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true }).catch(err => {
        console.warn('Cloud sync error:', err);
      });
    }
  }

  // Google Login Popup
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

  // Listen for login/logout and pull remote progress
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

        // Pull cloud data for this user
        try {
          const doc = await db.collection('users').doc(user.uid).get();
          if (doc.exists) {
            const remoteData = doc.data();
            const localData = loadState();

            // Merge states, keeping whichever has the highest score/progress
            const merged = {
              currentTopicId: remoteData.currentTopicId || localData.currentTopicId,
              currentTab: remoteData.currentTab || localData.currentTab,
              currentFilter: remoteData.currentFilter || localData.currentFilter,
              totalCorrect: Math.max(remoteData.totalCorrect || 0, localData.totalCorrect || 0),
              totalAttempted: Math.max(remoteData.totalAttempted || 0, localData.totalAttempted || 0),
              completedTopics: { ...(localData.completedTopics || {}), ...(remoteData.completedTopics || {}) }
            };

            saveState(merged);
            if (typeof onDataRestored === 'function') {
              onDataRestored(merged);
            }
          } else {
            // First time this Google account logged in: upload current local progress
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
    signInWithGoogle,
    signOutUser,
    initAuthWatcher
  };
})();
