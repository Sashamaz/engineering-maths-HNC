// Smart Mistake Diagnostics test: when a wrong answer matches a known
// mistake pattern, a short plain-English line appears under the feedback
// ("What might have gone wrong: ..."); when nothing matches, nothing extra
// is shown. Covers every pattern at the diagnoseMistake unit level, plus
// end-to-end checks that the line appears in practice feedback and in the
// mock exam review, and that the mistake type is recorded per topic.
const { JSDOM, VirtualConsole } = require('jsdom');
let failures = [];
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (cond ? '' : ' :: ' + extra));
  if (!cond) failures.push(name);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
  await sleep(6000);
  const { window } = dom;
  const doc = window.document;
  const $ = (id) => doc.getElementById(id);
  const App = window.eval('App');
  window.confirm = () => true;
  window.scrollTo = () => {};
  window.ResizeObserver = class { constructor() {} observe() {} unobserve() {} disconnect() {} };
  if (!window.document.fonts) {
    window.document.fonts = { ready: Promise.resolve(), status: 'loaded', add() {}, delete() {}, clear() {}, check: () => true, load: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} };
  }
  const fakeCtx = new Proxy({}, { get: (t, k) => (k === 'canvas' ? {} : (() => {})), set: () => true });
  window.HTMLCanvasElement.prototype.getContext = function () { return fakeCtx; };
  const setAnswer = (id, value) => {
    const el = $(id);
    if (!el) return false;
    if (el.tagName.toLowerCase() === 'math-field') el.setValue(String(value));
    else { el.value = String(value); el.dispatchEvent(new window.Event('input', { bubbles: true })); }
    return true;
  };
  const stats = () => JSON.parse(window.localStorage.getItem('eng_math_v4_topicStats') || '{}');
  const mastery = (tid) => (stats()[tid] || {}).mastery;
  const mistakeCounts = (tid) => (stats()[tid] || {}).mistakeCounts || {};

  check('App loaded', !!App);
  check('diagnoseMistake exported', typeof App.diagnoseMistake === 'function');
  const diag = (input) => App.diagnoseMistake(input);

  // ---- prefix: power-of-ten / SI-prefix slip ----
  let d = diag({ kind: 'single', user: 5000, expected: 5 });
  check('prefix too big (x1000) detected', d && d.code === 'prefix' && /1,000 times too big/.test(d.message), JSON.stringify(d));
  d = diag({ kind: 'single', user: 0.005, expected: 5 });
  check('prefix too small (/1000) detected', d && d.code === 'prefix' && /1,000 times too small/.test(d.message), JSON.stringify(d));
  d = diag({ kind: 'single', user: 2000000, expected: 2 });
  check('prefix too big (x1e6) detected', d && d.code === 'prefix' && /a million times too big/.test(d.message), JSON.stringify(d));
  d = diag({ kind: 'single', user: 3, expected: 3000000000 });
  check('prefix too small (/1e9) detected', d && d.code === 'prefix' && /a billion times too small/.test(d.message), JSON.stringify(d));

  // ---- sign error ----
  d = diag({ kind: 'single', user: -4, expected: 4 });
  check('sign error detected', d && d.code === 'sign' && /opposite sign/.test(d.message), JSON.stringify(d));

  // ---- reciprocal ----
  d = diag({ kind: 'single', user: 0.25, expected: 4 });
  check('reciprocal detected', d && d.code === 'reciprocal' && /upside down/.test(d.message), JSON.stringify(d));

  // ---- missed unit conversion (x100 / /100) ----
  d = diag({ kind: 'single', user: 250, expected: 2.5 });
  check('conversion too big (x100) detected', d && d.code === 'conversion' && /100 times too big/.test(d.message), JSON.stringify(d));
  d = diag({ kind: 'single', user: 0.025, expected: 2.5 });
  check('conversion too small (/100) detected', d && d.code === 'conversion' && /100 times too small/.test(d.message), JSON.stringify(d));

  // ---- close but outside tolerance ----
  d = diag({ kind: 'single', user: 10.5, expected: 10 });
  check('close answer detected', d && d.code === 'close' && /close/.test(d.message), JSON.stringify(d));

  // ---- no match: nothing extra ----
  d = diag({ kind: 'single', user: 7, expected: 10 });
  check('no pattern returns null', d === null, JSON.stringify(d));
  d = diag({ kind: 'single', user: 10, expected: 10 });
  check('correct answer returns null', d === null, JSON.stringify(d));
  d = diag({ kind: 'single', user: 0, expected: 5 });
  check('zero answer returns null', d === null, JSON.stringify(d));
  d = diag(null);
  check('null input returns null', d === null);

  // ---- multi-part: first confident match wins; swapped pairing ----
  d = diag({ kind: 'multi', user: [5000, 2], expected: [5, 2], orderIndependent: false });
  check('multi-part prefix on first part detected', d && d.code === 'prefix', JSON.stringify(d));
  d = diag({ kind: 'multi', user: [7, 9], expected: [10, 20], orderIndependent: false });
  check('multi-part no match returns null', d === null, JSON.stringify(d));
  d = diag({ kind: 'multi', user: [2000, 5], expected: [5, 2], orderIndependent: true });
  check('multi-part swapped pairing prefix detected', d && d.code === 'prefix', JSON.stringify(d));

  // ---- polar: magnitude prefix, angle in radians, angle close ----
  d = diag({ kind: 'polar', userMag: 50000, expectedMag: 50, userAng: 36.9, expectedAng: 36.9 });
  check('polar magnitude prefix detected', d && d.code === 'prefix', JSON.stringify(d));
  d = diag({ kind: 'polar', userMag: 50, expectedMag: 50, userAng: 0.644, expectedAng: 36.9 });
  check('polar angle in radians detected', d && d.code === 'angle' && /radians/.test(d.message), JSON.stringify(d));
  d = diag({ kind: 'polar', userMag: 50, expectedMag: 50, userAng: 38, expectedAng: 36.9 });
  check('polar angle close detected', d && d.code === 'close' && /angle is close/.test(d.message), JSON.stringify(d));

  // ---- formula: wrong subject, upside-down fraction, no match ----
  d = diag({ kind: 'formula', userRaw: 'V = I R', expectedRaw: 'R = V/I' });
  check('formula wrong subject detected', d && d.code === 'formula' && /different letter/.test(d.message), JSON.stringify(d));
  d = diag({ kind: 'formula', userRaw: 'R = I/V', expectedRaw: 'R = V/I' });
  check('formula upside-down fraction detected', d && d.code === 'formula' && /upside down/.test(d.message), JSON.stringify(d));
  d = diag({ kind: 'formula', userRaw: 'R = V + I', expectedRaw: 'R = V/I' });
  check('formula no match returns null', d === null, JSON.stringify(d));

  // ---- End-to-end: practice feedback shows the line (prefix slip) ----
  App.selectTopicById('0.2', true);
  await sleep(1200);
  let spec = App.getCurrentAnswerSpec();
  check('practice spec is single_numeric', spec && spec.type === 'single_numeric', spec ? spec.type : 'no spec');
  if (spec && spec.type === 'single_numeric') {
    setAnswer('quiz-ans-val', spec.expectedBaseValue * 1000);
    if ($('quiz-ans-prefix')) $('quiz-ans-prefix').value = '1';
    App.submitOpenAnswer();
    await sleep(400);
    const expl = $('quiz-explanation');
    check('practice feedback shows diagnostics line', expl && expl.textContent.includes('What might have gone wrong'), expl ? expl.textContent.slice(0, 200) : 'no explanation box');
    check('practice line names the prefix slip', expl && /1,000 times too big/.test(expl.textContent), expl ? expl.textContent.slice(0, 300) : '');
    check('practice line is a standalone hint, not the answer box', (() => {
      const line = [...(expl ? expl.querySelectorAll('div') : [])].find((el) => el.textContent.includes('What might have gone wrong'));
      return !!line && line.textContent.includes('Your answer is 1,000 times too big') && !line.textContent.includes('Correct Answer');
    })(), 'line check failed');
    check('mistake recorded as prefix for topic 0.2', mistakeCounts('0.2').prefix === 1, JSON.stringify(mistakeCounts('0.2')));

    // No-match wrong answer on the next question: no diagnostics line.
    App.nextQuestion();
    await sleep(500);
    spec = App.getCurrentAnswerSpec();
    if (spec && spec.type === 'single_numeric') {
      setAnswer('quiz-ans-val', spec.expectedBaseValue * 3 + 100);
      if ($('quiz-ans-prefix')) $('quiz-ans-prefix').value = '1';
      App.submitOpenAnswer();
      await sleep(400);
      const expl2 = $('quiz-explanation');
      check('no-match wrong answer shows no diagnostics line', expl2 && !expl2.textContent.includes('What might have gone wrong'), expl2 ? expl2.textContent.slice(0, 200) : 'no explanation box');
    } else {
      check('no-match control ran on a single_numeric question', false, 'spec type=' + (spec && spec.type));
    }

    // Correct answer: no diagnostics line either.
    App.nextQuestion();
    await sleep(500);
    spec = App.getCurrentAnswerSpec();
    if (spec && spec.type === 'single_numeric') {
      setAnswer('quiz-ans-val', spec.expectedBaseValue);
      if ($('quiz-ans-prefix')) $('quiz-ans-prefix').value = '1';
      App.submitOpenAnswer();
      await sleep(400);
      const expl3 = $('quiz-explanation');
      check('correct answer shows no diagnostics line', expl3 && !expl3.textContent.includes('What might have gone wrong'), expl3 ? expl3.textContent.slice(0, 200) : 'no explanation box');
    } else {
      check('correct-answer control ran on a single_numeric question', false, 'spec type=' + (spec && spec.type));
    }
  }

  // ---- End-to-end: mock exam review shows the line ----
  App.showMockExamSetup();
  App.selectExamLevel('mixed');
  App.startMockExam();
  await sleep(600);
  let slipped = false;
  for (let i = 0; i < 20; i++) {
    spec = App.getCurrentAnswerSpec();
    if (!slipped && spec && spec.type === 'single_numeric') {
      setAnswer('exam-ans-val', spec.expectedBaseValue * 1000);
      const pref = $('exam-ans-prefix');
      if (pref) pref.value = '1';
      slipped = true;
    } else if ($('exam-ans-val')) {
      setAnswer('exam-ans-val', '1');
    } else {
      const parts = [...doc.querySelectorAll('[id^="exam-ans-part-"]')].filter((e) => e.tagName === 'MATH-FIELD' || e.tagName === 'INPUT');
      if (parts.length) parts.forEach((p) => setAnswer(p.id, '1'));
      else if ($('exam-ans-mag')) { setAnswer('exam-ans-mag', '1'); setAnswer('exam-ans-ang', '0'); }
      else if ($('exam-ans-text')) setAnswer('exam-ans-text', 'lagging');
    }
    App.saveExamOpenAnswer();
    await sleep(150);
    if (i < 19) { $('exam-next-btn').click(); await sleep(120); }
  }
  check('exam prefix slip was applied to a single_numeric question', slipped);
  window.confirm = () => true;
  App.confirmSubmitExam();
  await sleep(500);
  const reviewText = $('view-exam').textContent;
  check('exam review shows diagnostics line', reviewText.includes('What might have gone wrong'), reviewText.slice(0, 200));
  check('exam review line names the prefix slip', /1,000 times too big/.test(reviewText));
  check('exam mistake recorded as prefix for some topic', Object.values(stats()).some((s) => ((s.mistakeCounts || {}).prefix || 0) >= 1), JSON.stringify(Object.values(stats()).map((s) => s.mistakeCounts)));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  dom.window.close();

  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
