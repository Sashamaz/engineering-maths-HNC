// Repro for Sasha's report: app lands on topic 0.1 instead of the home page.
// After the fix, EVERY load must land on the module directory with a working App,
// even when localStorage says the last view was a lesson or spaced session.
const { JSDOM, VirtualConsole } = require('jsdom');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = [];
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (cond ? '' : ' :: ' + extra));
  if (!cond) failures.push(name);
}

async function loadWith(seed) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push('jsdomError: ' + (e.detail && e.detail.stack ? e.detail.stack.split('\n')[0] : e.message || e)));
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const BASE_URL = (process.env.TEST_BASE_URL || 'http://127.0.0.1:8765') + '/index.html';
  const dom = await JSDOM.fromURL(BASE_URL, {
    resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(window) {
      for (const [k, v] of Object.entries(seed)) window.localStorage.setItem(k, v);
    },
  });
  await sleep(5000);
  const { window } = dom;
  window.confirm = () => true;
  window.scrollTo = () => {};
  // jsdom gap, not an app bug: MathLive reads document.fonts.ready while
  // loading its fonts; jsdom has no FontFaceSet, so stub a minimal one.
  if (!window.document.fonts) {
    window.document.fonts = { ready: Promise.resolve(), status: 'loaded', add() {}, delete() {}, clear() {}, check: () => true, load: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} };
  }
  return { window, errors, dom };
}

async function checkLoad(label, seed) {
  const r = await loadWith(seed);
  const doc = r.window.document;
  const vis = (id) => { const el = doc.getElementById(id); return el ? !el.classList.contains('hidden') : 'MISSING'; };
  check(label + ': no page errors', r.errors.length === 0, r.errors.slice(0, 2).join(' | '));
  check(label + ': lands on home page (directory visible)', vis('view-topic-list') === true);
  check(label + ': lesson view NOT shown on load', vis('view-lesson') === false);
  check(label + ': 12 modules rendered', doc.getElementById('modules-container')?.children.length === 12);
  const App = r.window.eval('typeof App') === 'object' ? r.window.eval('App') : null;
  check(label + ': App is defined (buttons work)', !!App);
  if (App) {
    App.selectTopicById('0.1', true);
    await sleep(300);
    check(label + ': can open topic 0.1 on demand', vis('view-lesson') === true);
    App.showTopicList();
    await sleep(300);
    check(label + ': can get back to the directory', vis('view-topic-list') === true && vis('view-lesson') === false);
    // Saved view is now 'list', so a reload stays on the home page too
    check(label + ': saved view is now list', r.window.localStorage.getItem('eng_math_v4_view') === 'list');
  }
  r.dom.window.close();
}

(async () => {
  await checkLoad('saved lesson/0.1', { 'eng_math_v4_view': 'lesson', 'eng_math_v4_topicId': '0.1', 'eng_math_v4_tab': 'lesson' });
  await checkLoad('saved spaced', { 'eng_math_v4_view': 'spaced', 'eng_math_v4_topicId': '0.2', 'eng_math_v4_tab': 'practice' });
  await checkLoad('fresh', {});
  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('CRASH:', e); process.exit(2); });
