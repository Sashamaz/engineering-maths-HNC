// No-MCQ regression: the Exam Input toggle and the multiple-choice fallback
// are gone. Every question in every mode renders an open-answer input and
// never an option button. (This file used to test the toggle; it now guards
// the mode that replaced it.)
const { JSDOM, VirtualConsole } = require('jsdom');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE_URL = (process.env.TEST_BASE_URL || 'http://127.0.0.1:8765') + '/index.html';

let failures = [];
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (cond ? '' : ' :: ' + extra));
  if (!cond) failures.push(name);
}

(async () => {
  const errors = [];
  const vc = new VirtualConsole();
  const MATHLIVE_JSDOM_ERROR = "Cannot read properties of null (reading 'addEventListener')";
  vc.on('jsdomError', (e) => {
    const msg = (e.detail && e.detail.stack ? e.detail.stack.split('\n')[0] : e.message || e);
    if (String(msg).includes(MATHLIVE_JSDOM_ERROR)) return; // MathLive-internal, jsdom-only, non-fatal
    errors.push('jsdomError: ' + msg);
  });
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const dom = await JSDOM.fromURL(BASE_URL, {
    resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  });
  await sleep(5000);
  const { window } = dom;
  const doc = window.document;
  window.confirm = () => true;
  window.scrollTo = () => {};
  window.ResizeObserver = class { constructor() {} observe() {} unobserve() {} disconnect() {} };
  // jsdom gap, not an app bug: MathLive reads document.fonts.ready while
  // loading its fonts; jsdom has no FontFaceSet, so stub a minimal one.
  if (!window.document.fonts) {
    window.document.fonts = { ready: Promise.resolve(), status: 'loaded', add() {}, delete() {}, clear() {}, check: () => true, load: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} };
  }
  const App = window.eval('App');
  const $ = (id) => doc.getElementById(id);
  const hidden = (id) => $(id).classList.contains('hidden');
  const noOptions = () => doc.querySelectorAll('.quiz-opt-btn').length === 0;

  check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  check('no Exam Input toggle element', !$('btn-exam-input-toggle'));
  check('no quiz-options element', !$('quiz-options'));
  check('no fallback badge element', !$('exam-input-fallback-badge'));

  // Topic 0.1: every question is multi-part, so each gets one field per part.
  App.selectTopicById('0.1', true);
  App.switchTab('practice');
  await sleep(400);
  check('0.1: open-answer container shown', !$('quiz-open-answer-container').classList.contains('hidden'));
  check('0.1: no MCQ options', noOptions());
  let multi01 = 0;
  for (let qi = 0; qi < 10; qi++) {
    if ($('quiz-ans-part-0') && $('quiz-ans-part-1')) multi01++;
    App.nextQuestion();
    await sleep(150);
  }
  check('0.1: 10/10 questions offer multi-part fields', multi01 === 10, 'got ' + multi01);

  // Topic 0.2: every question is single-value, so the number box appears.
  App.selectTopicById('0.2', true);
  App.switchTab('practice');
  await sleep(400);
  check('0.2: single numeric input shown (math-field or fallback)', !!$('quiz-ans-val'));
  check('0.2: no MCQ options', noOptions());
  let numeric02 = 0;
  for (let qi = 0; qi < 10; qi++) {
    if ($('quiz-ans-val')) numeric02++;
    App.nextQuestion();
    await sleep(150);
  }
  check('0.2: 10/10 questions offer the numeric input', numeric02 === 10, 'got ' + numeric02);

  // Spaced Learning and the mock exam: open answers only, too.
  App.showSpacedLearning();
  App.startSpacedSession();
  await sleep(400);
  check('spaced session: no MCQ options', noOptions());
  App.showMockExamSetup();
  App.selectExamLevel('mixed');
  App.startMockExam();
  await sleep(400);
  check('mock exam: open-answer container shown, no MCQ options', !!$('exam-open-answer-container') && noOptions());

  check('no page errors after everything', errors.length === 0, errors.slice(0, 2).join(' | '));
  dom.window.close();
  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
