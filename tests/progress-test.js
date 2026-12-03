// Progress dashboard + export/backup tests.
// The dashboard renders from stored topicStats/completedTopics/totalCorrect/
// totalAttempted only; export downloads a versioned JSON backup; import
// validates the format, confirms before overwriting, and restores through
// the normal storage save path (localStorage + Firestore when signed in).
const { JSDOM, VirtualConsole } = require('jsdom');
let failures = [];
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (cond ? '' : ' :: ' + extra));
  if (!cond) failures.push(name);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Same jsdom-only MathLive error as open-answer-test.js (library's own
// connectedCallback, field still works, never happens in a real browser).
const MATHLIVE_JSDOM_ERROR = "Cannot read properties of null (reading 'addEventListener')";

const NOW = Date.now();
function seedStats() {
  return {
    'eng_math_v4_theme': 'light',
    'eng_math_v4_topicStats': JSON.stringify({
      '0.1': { mastery: 80, streak: 3, intervalDays: 3, nextReview: NOW - 100000, lastReviewed: NOW - 86400000, attempts: 10, correct: 8 },
      '0.2': { mastery: 50, streak: 1, intervalDays: 1, nextReview: NOW + 86400000, lastReviewed: NOW - 3600000, attempts: 4, correct: 2 },
      '5.3': { mastery: 20, streak: 0, intervalDays: 1, nextReview: NOW - 5000, lastReviewed: NOW - 86400000, attempts: 5, correct: 1 },
      '1.1': { mastery: 0, streak: 0, intervalDays: 0, nextReview: 0, lastReviewed: 0, attempts: 0, correct: 0 }
    }),
    'eng_math_v4_completed': JSON.stringify({ '0.1': 8, '0.2': 5, '5.3': 2 }),
    'eng_math_v4_correct': '11',
    'eng_math_v4_attempted': '19'
  };
}

async function loadWith(seed) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => {
    const msg = (e.detail && e.detail.stack ? e.detail.stack.split('\n')[0] : e.message || e);
    if (String(msg).includes(MATHLIVE_JSDOM_ERROR)) return;
    errors.push('jsdomError: ' + msg);
  });
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const BASE_URL = (process.env.TEST_BASE_URL || 'http://127.0.0.1:8765') + '/index.html';
  const dom = await JSDOM.fromURL(BASE_URL, {
    resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(window) {
      for (const [k, v] of Object.entries(seed)) window.localStorage.setItem(k, v);
    }
  });
  await sleep(6000);
  const { window } = dom;
  window.confirm = () => true;
  window.scrollTo = () => {};
  window.ResizeObserver = class { constructor() {} observe() {} unobserve() {} disconnect() {} };
  if (!window.document.fonts) {
    window.document.fonts = { ready: Promise.resolve(), status: 'loaded', add() {}, delete() {}, clear() {}, check: () => true, load: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} };
  }
  const fakeCtx = new Proxy({}, { get: (t, k) => (k === 'canvas' ? {} : (() => {})), set: () => true });
  window.HTMLCanvasElement.prototype.getContext = function () { return fakeCtx; };
  return { window, errors, dom };
}

(async () => {
  const { window, errors, dom } = await loadWith(seedStats());
  const doc = window.document;
  const $ = (id) => doc.getElementById(id);
  const App = window.eval('App');
  const ls = (k) => window.localStorage.getItem(k);
  const stats = () => JSON.parse(ls('eng_math_v4_topicStats') || '{}');

  check('App loaded', !!App);
  check('no page errors on load', errors.length === 0, errors.slice(0, 2).join(' | '));
  check('progress nav button exists', !!$('btn-progress-nav'));
  check('progress view container exists', !!$('view-progress'));
  check('dashboard exports exist', typeof App.showProgressDashboard === 'function' && typeof App.exportProgressBackup === 'function' && typeof App.triggerImportProgress === 'function' && typeof App.handleImportProgressFile === 'function' && typeof App.dismissProgressNotice === 'function');

  // ---- Dashboard renders from seeded progress ----
  App.showProgressDashboard();
  await sleep(300);
  const dash = $('view-progress');
  check('dashboard view becomes visible', dash && !dash.classList.contains('hidden'));
  const dashText = dash ? dash.textContent.replace(/\s+/g, ' ') : ''; // innerText is undefined in this jsdom build; dashboard is rendered via innerHTML so textContent is complete
  const totalTopics = window.eval('CurriculumModule.getAllTopics().length');
  const expectedOverall = Math.round(150 / totalTopics); // seeded mastery sum 80+50+20
  check('overall mastery is ' + expectedOverall + '%', dashText.includes(expectedOverall + '%'), 'topics=' + totalTopics + ' :: ' + dashText.slice(0, 200));
  check('questions answered shows 19', dashText.includes('19'));
  check('accuracy shows 58%', dashText.includes('58%'), dashText.slice(0, 400));
  check('due for review shows 2', /Due for Review[\s\S]{0,40}2/.test(dashText), dashText.slice(0, 600));
  check('best streak shows 3', dashText.includes('3 🔥'));
  check('all 12 module cards render', [...doc.querySelectorAll('#view-progress button')].filter((b) => b.textContent.includes('Open Module Lessons')).length === 12);
  check('weakest-area badge shown', dashText.includes('Weakest Area'));
  check('weakest modules callout shown', dashText.includes('Weakest Modules'));
  check('light theme card class used', dash.innerHTML.includes('bg-white'));
  check('no page errors after opening dashboard', errors.length === 0, errors.slice(0, 2).join(' | '));

  // ---- Export produces a valid, shaped JSON backup ----
  let capturedBlob = null;
  let capturedDownload = null;
  window.URL.createObjectURL = (blob) => { capturedBlob = blob; return 'blob:fake-export'; };
  // jsdom gap, not an app bug: jsdom has no URL.revokeObjectURL; the app
  // calls it 1.5s after export to release the blob URL (exists in browsers).
  window.URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = function () { capturedDownload = this.download; };
  App.exportProgressBackup();
  await sleep(300);
  check('export captured a blob', !!capturedBlob);
  check('export filename is dated eng-maths-progress-YYYY-MM-DD.json', /^eng-maths-progress-\d{4}-\d{2}-\d{2}\.json$/.test(capturedDownload || ''), String(capturedDownload));
  let exported = null;
  try { exported = JSON.parse(await capturedBlob.text()); } catch (e) { exported = null; }
  check('exported JSON parses', !!exported);
  check('export app signature', exported && exported.app === 'engineering-maths-masterclass', exported && exported.app);
  check('export formatVersion is 1', exported && exported.formatVersion === 1);
  check('export carries seeded topicStats', exported && exported.topicStats && exported.topicStats['0.1'] && exported.topicStats['0.1'].mastery === 80);
  check('export carries completedTopics', exported && exported.completedTopics && exported.completedTopics['0.1'] === 8);
  check('export carries bestScores', exported && exported.bestScores && exported.bestScores['0.1'] === 8);
  check('export carries totalCorrect/totalAttempted', exported && exported.totalCorrect === 11 && exported.totalAttempted === 19);
  const bannerAfterExport = $('progress-status-banner');
  check('export success banner shown', !!bannerAfterExport && bannerAfterExport.textContent.includes('backup saved'));

  // ---- Import a valid backup restores progress through the save path ----
  const goodBackup = JSON.stringify({
    app: 'engineering-maths-masterclass',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    totalCorrect: 20,
    totalAttempted: 25,
    currentTopicId: '5.3',
    completedTopics: { '0.1': 10, '5.3': 9 },
    bestScores: { '0.1': 10, '5.3': 9 },
    topicStats: {
      '0.1': { mastery: 100, streak: 5, intervalDays: 7, nextReview: NOW + 7 * 86400000, lastReviewed: NOW, attempts: 12, correct: 10 },
      '5.3': { mastery: 90, streak: 4, intervalDays: 7, nextReview: NOW + 7 * 86400000, lastReviewed: NOW, attempts: 9, correct: 9 }
    }
  });
  const goodFile = new window.File([goodBackup], 'eng-maths-progress-2026-12-03.json', { type: 'application/json' });
  App.handleImportProgressFile({ files: [goodFile] });
  await sleep(800);
  check('import restores topicStats to localStorage', stats()['0.1'] && stats()['0.1'].mastery === 100 && stats()['5.3'].mastery === 90, JSON.stringify(stats()['0.1'] || null));
  check('import restores totals', ls('eng_math_v4_correct') === '20' && ls('eng_math_v4_attempted') === '25', ls('eng_math_v4_correct') + '/' + ls('eng_math_v4_attempted'));
  check('import restores completedTopics', JSON.parse(ls('eng_math_v4_completed') || '{}')['0.1'] === 10);
  const bannerAfterImport = $('progress-status-banner');
  check('import success banner shown', !!bannerAfterImport && bannerAfterImport.textContent.includes('restored'));
  const expectedOverallAfterImport = Math.round(190 / totalTopics); // restored stats: 100 + 90
  check('dashboard reflects restored mastery', ($('view-progress').textContent || '').includes(expectedOverallAfterImport + '%'), 'expected ' + expectedOverallAfterImport + '%');
  check('no page errors after valid import', errors.length === 0, errors.slice(0, 2).join(' | '));

  // ---- Import of a wrong-format file is rejected and leaves progress alone ----
  const badFile = new window.File([JSON.stringify({ app: 'some-other-app', formatVersion: 1, topicStats: {}, completedTopics: {}, totalCorrect: 0 })], 'wrong.json', { type: 'application/json' });
  App.handleImportProgressFile({ files: [badFile] });
  await sleep(800);
  const bannerBad = $('progress-status-banner');
  check('wrong-format import shows error banner', !!bannerBad && bannerBad.textContent.includes('Import cancelled'), bannerBad ? bannerBad.textContent : 'no banner');
  check('wrong-format import leaves progress untouched', stats()['0.1'] && stats()['0.1'].mastery === 100);
  check('no page errors after wrong-format import', errors.length === 0, errors.slice(0, 2).join(' | '));

  // ---- Import of malformed JSON is rejected ----
  const junkFile = new window.File(['this is not json at all'], 'junk.json', { type: 'application/json' });
  App.handleImportProgressFile({ files: [junkFile] });
  await sleep(800);
  const bannerJunk = $('progress-status-banner');
  check('malformed JSON import shows error banner', !!bannerJunk && bannerJunk.textContent.includes('Could not read'), bannerJunk ? bannerJunk.textContent : 'no banner');
  check('malformed JSON import leaves progress untouched', stats()['0.1'] && stats()['0.1'].mastery === 100);
  check('no page errors after malformed import', errors.length === 0, errors.slice(0, 2).join(' | '));

  // ---- Theme toggle does not wipe scratchpad strokes ----
  App.selectTopicById('0.2', true);
  await sleep(1200);
  const Scratchpad = window.eval('Scratchpad');
  check('Scratchpad loaded', !!Scratchpad && typeof Scratchpad.setStrokes === 'function');
  const sample = [{ tool: 'pen', color: '#ffffff', points: [{ x: 10, y: 10 }, { x: 20, y: 20 }, { x: 30, y: 15 }] }];
  Scratchpad.setStrokes(sample);
  check('strokes set before toggle', Scratchpad.getStrokes().length === 1);
  App.toggleTheme();
  await sleep(600);
  const afterDark = Scratchpad.getStrokes();
  check('strokes survive toggle to classic dark', afterDark.length === 1 && afterDark[0].points.length === 3, JSON.stringify(afterDark));
  App.toggleTheme();
  await sleep(600);
  const afterLight = Scratchpad.getStrokes();
  check('strokes survive toggle back to light', afterLight.length === 1 && afterLight[0].points.length === 3);
  check('no page errors after theme toggles', errors.length === 0, errors.slice(0, 2).join(' | '));
  dom.window.close();

  // ---- Dashboard renders in the Classic (dark) theme too ----
  const classicSeed = seedStats();
  classicSeed['eng_math_v4_theme'] = 'classic';
  const c = await loadWith(classicSeed);
  const cdoc = c.window.document;
  const cApp = c.window.eval('App');
  check('classic load: no page errors', c.errors.length === 0, c.errors.slice(0, 2).join(' | '));
  check('classic theme active on load', cdoc.documentElement.dataset.theme === 'classic');
  cApp.showProgressDashboard();
  await sleep(300);
  const cDash = cdoc.getElementById('view-progress');
  check('classic dashboard renders', !!cDash && !cDash.classList.contains('hidden') && cDash.textContent.includes('Progress Dashboard'));
  check('classic dashboard uses dark card class', cDash.innerHTML.includes('bg-[#1b2637]'));
  check('classic dashboard shows same overall mastery', cDash.textContent.includes(expectedOverall + '%'));
  check('classic dashboard shows weakest badge', cDash.textContent.includes('Weakest Area'));
  check('classic load: no page errors after dashboard', c.errors.length === 0, c.errors.slice(0, 2).join(' | '));
  c.dom.window.close();

  if (failures.length) { console.error('\nFAILED CHECKS:\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
  console.log('\nALL PROGRESS CHECKS PASSED');
})().catch((e) => { console.error('progress-test crashed:', e); process.exit(1); });
