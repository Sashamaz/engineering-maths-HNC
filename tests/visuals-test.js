// Feature 4 test: Dynamic Circuit & Waveform Visualisers (visuals.js).
// Checks the VisualsModule loads, lesson diagrams render for circuit topics
// (and hide for non-circuit topics), quiz diagrams appear alongside questions,
// and the mock exam view still renders without errors.
const { JSDOM, VirtualConsole } = require('jsdom');

let failures = [];
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (cond ? '' : ' :: ' + extra));
  if (!cond) failures.push(name);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  // jsdom gap, not an app bug: MathLive reads document.fonts.ready while
  // loading its fonts; jsdom has no FontFaceSet, so stub a minimal one.
  if (!window.document.fonts) {
    window.document.fonts = { ready: Promise.resolve(), status: 'loaded', add() {}, delete() {}, clear() {}, check: () => true, load: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} };
  }

  const slotHasDiagram = (id) => {
    const el = $(id);
    if (!el) return false;
    return !el.classList.contains('hidden') && el.querySelector('svg') !== null;
  };
  const slotHidden = (id) => {
    const el = $(id);
    return el && (el.classList.contains('hidden') || el.innerHTML.trim() === '');
  };

  // ---- Module loads ----
  const VisualsModule = window.eval('typeof VisualsModule !== "undefined" ? VisualsModule : null');
  check('VisualsModule is loaded', !!VisualsModule);
  check('renderForLesson is a function', VisualsModule && typeof VisualsModule.renderForLesson === 'function');
  check('renderForQuestion is a function', VisualsModule && typeof VisualsModule.renderForQuestion === 'function');

  // ---- Lesson diagrams ----
  App.selectTopicById('5.3', true);
  await sleep(500);
  check('lesson 5.3 (Series RLC) shows a diagram', slotHasDiagram('lesson-visualiser-slot'), $('lesson-visualiser-slot') ? $('lesson-visualiser-slot').innerHTML.slice(0, 120) : 'slot missing');
  check('lesson 5.3 legend explains the diagram in plain English', $('lesson-visualiser-slot').textContent.includes('What this shows') && $('lesson-visualiser-slot').textContent.includes('impedance'));

  App.selectTopicById('9.1', true);
  await sleep(500);
  check('lesson 9.1 (RC transients) shows a diagram', slotHasDiagram('lesson-visualiser-slot'));
  check('lesson 9.1 legend explains the time constant', $('lesson-visualiser-slot').textContent.includes('What this shows') && $('lesson-visualiser-slot').textContent.includes('time constant'));

  App.selectTopicById('6.1', true);
  await sleep(500);
  check('lesson 6.1 (matrices) hides the diagram', slotHidden('lesson-visualiser-slot'));

  // ---- Quiz diagrams (questions are generated, so loop and count) ----
  App.selectTopicById('5.3', true);
  await sleep(500);
  let quizDiagrams = 0;
  let quizLegends = 0;
  for (let i = 0; i < 10; i++) {
    await sleep(250);
    if (slotHasDiagram('quiz-visualiser-slot')) {
      quizDiagrams++;
      if ($('quiz-visualiser-slot').textContent.includes('What this shows')) quizLegends++;
    }
    App.nextQuestion();
  }
  check('quiz on 5.3 renders a diagram on at least one question', quizDiagrams >= 1, 'saw ' + quizDiagrams + ' of 10');
  check('quiz diagrams carry the plain-English legend', quizLegends >= 1, 'saw ' + quizLegends + ' legends');

  App.selectTopicById('6.1', true);
  await sleep(500);
  check('quiz on 6.1 hides the diagram', slotHidden('quiz-visualiser-slot'));

  // ---- Mock exam still renders ----
  App.showMockExamSetup();
  await sleep(300);
  App.selectExamLevel('mixed');
  App.startMockExam();
  await sleep(600);
  check('mock exam renders a question', $('exam-question') && $('exam-question').textContent.trim().length > 0);
  check('mock exam visualiser slot exists', $('exam-visualiser-slot') !== null);

  check('no page errors after everything', errors.length === 0, errors.slice(0, 3).join(' | '));
  dom.window.close();
  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
