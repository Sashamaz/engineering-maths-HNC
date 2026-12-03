// Compact regression test: app still loads and works with the PWA index.html edits.
// MathLive era: the quiz renders a <math-field> (or the plain text fallback
// if MathLive failed to load) — never MCQ options — and a correct typed
// answer updates mastery.
const { JSDOM, VirtualConsole } = require('jsdom');

let failures = [];
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (cond ? '' : ' :: ' + extra));
  if (!cond) failures.push(name);
}
// MathLive's math-field constructor hits a null addEventListener inside
// mathlive.min.js under jsdom (verified: the stack points at the library's
// connectedCallback, and the field still works afterwards). It does not
// happen in a real browser. Filter that one known jsdom-only error.
const MATHLIVE_JSDOM_ERROR = "Cannot read properties of null (reading 'addEventListener')";

(async () => {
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
    resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc
  });
  await new Promise((r) => setTimeout(r, 6000));
  const { window } = dom;
  const doc = window.document;
  const $ = (id) => doc.getElementById(id);
  const App = window.eval('App');
  const ls = (k) => window.localStorage.getItem(k);
  window.confirm = () => true;
  window.scrollTo = () => {};
  window.ResizeObserver = class { constructor() {} observe() {} unobserve() {} disconnect() {} };
  // jsdom gap, not an app bug: MathLive reads document.fonts.ready while
  // loading its fonts; jsdom has no FontFaceSet, so stub a minimal one.
  if (!window.document.fonts) {
    window.document.fonts = { ready: Promise.resolve(), status: 'loaded', add() {}, delete() {}, clear() {}, check: () => true, load: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} };
  }
  // Works for a <math-field> and for the plain text fallback input alike.
  const setAnswer = (id, value) => {
    const el = $(id);
    if (!el) return false;
    if (el.tagName.toLowerCase() === 'math-field') el.setValue(String(value));
    else { el.value = String(value); el.dispatchEvent(new window.Event('input', { bubbles: true })); }
    return true;
  };

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('App loaded', typeof App === 'object');
  // Split modules (core.js first, app.js last): the shared namespace must
  // exist and expose every cross-module function the App API relies on.
  const EngMaths = window.eval('EngMaths');
  check('EngMaths namespace loaded', typeof EngMaths === 'object' && EngMaths !== null);
  check('EngMaths exposes theme + grading + mastery + dashboard + exam',
    EngMaths && typeof EngMaths.getThemeTokens === 'function'
    && typeof EngMaths.evaluateNumericExpression === 'function'
    && typeof EngMaths.getCurrentAnswerSpec === 'function'
    && typeof EngMaths.showSpacedLearning === 'function'
    && typeof EngMaths.showProgressDashboard === 'function'
    && typeof EngMaths.showMockExamSetup === 'function'
    && typeof EngMaths.MathInputComponent === 'object');
  const scriptSrcs = [...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'));
  const expectedOrder = ['core.js?v=1', 'theme.js?v=3', 'math-input.js?v=1', 'grading.js?v=2', 'mastery.js?v=2', 'dashboard.js?v=1', 'exam.js?v=2', 'calculator.js?v=1', 'app.js?v=21'];
  check('split module scripts present in order',
    expectedOrder.every((f, i) => scriptSrcs.indexOf(f) === scriptSrcs.indexOf(expectedOrder[0]) + i),
    scriptSrcs.join(', '));
  check('App API surface unchanged after split',
    typeof App.showProgressDashboard === 'function'
    && typeof App.showMockExamSetup === 'function'
    && typeof App.getCurrentAnswerSpec === 'function'
    && typeof App.toggleTheme === 'function'
    && typeof App.evaluateNumericExpression === 'function');
  check('directory renders 12 modules', $('modules-container') && $('modules-container').children.length === 12);
  check('manifest link present', !!doc.querySelector('link[rel="manifest"]'));
  check('theme-color meta present', !!doc.querySelector('meta[name="theme-color"]'));
  check('apple-touch-icon points at Lighting_Low', doc.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href') === './Lighting_Low.png');
  check('SW registration script present', [...doc.querySelectorAll('script')].some((s) => s.textContent.includes('serviceWorker.register')));
  check('Last Worked On badge present', $('modules-container').innerHTML.includes('Last Worked On'));
  check('default theme is light', ls('eng_math_v4_theme') === 'light');
  check('light theme is active on first load', doc.documentElement.dataset.theme === 'light');
  check('theme toggle button shows Light', $('btn-theme-toggle') && $('btn-theme-toggle').textContent.includes('Light'));
  App.toggleTheme();
  check('toggle switches to classic dark', doc.documentElement.dataset.theme === 'classic' && ls('eng_math_v4_theme') === 'classic');
  App.toggleTheme();
  check('toggle switches back to light', doc.documentElement.dataset.theme === 'light' && ls('eng_math_v4_theme') === 'light');

  App.selectTopicById('0.1', true);
  check('lesson renders', $('lesson-main-card') !== null);
  App.switchTab('practice');
  await new Promise((r) => setTimeout(r, 300));
  check('quiz renders an open answer, never MCQ options', !!$('quiz-open-answer-container') && doc.querySelectorAll('.quiz-opt-btn').length === 0);
  check('quiz answer field is a math-field or the text fallback', !!$('quiz-ans-part-0') && ['math-field', 'input'].includes($('quiz-ans-part-0').tagName.toLowerCase()));
  const spec = App.getCurrentAnswerSpec();
  check('0.1 question is multi-part', spec && spec.type === 'multi_numeric', spec ? spec.type : 'no spec');
  if (spec && spec.type === 'multi_numeric') {
    spec.parts.forEach((pt, idx) => { setAnswer('quiz-ans-part-' + idx, pt.expectedBaseValue); });
    App.submitOpenAnswer();
    await new Promise((r) => setTimeout(r, 200));
    const stats = JSON.parse(ls('eng_math_v4_topicStats') || '{}')['0.1'];
    check('correct -> mastery 22', stats && stats.mastery === 22, JSON.stringify(stats));
  }

  App.showSpacedLearning();
  App.startSpacedSession();
  await new Promise((r) => setTimeout(r, 300));
  check('spaced session keeps top bar hidden', $('lesson-top-bar').classList.contains('hidden'));
  dom.window.close();

  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
