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
  vc.on('jsdomError', (e) => errors.push('jsdomError: ' + (e.detail && e.detail.stack ? e.detail.stack.split('\n')[0] : e.message || e)));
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

  App.selectTopicById('9.1', true);
  await sleep(500);
  check('lesson 9.1 (RC transients) shows a diagram', slotHasDiagram('lesson-visualiser-slot'));

  App.selectTopicById('6.1', true);
  await sleep(500);
  check('lesson 6.1 (matrices) hides the diagram', slotHidden('lesson-visualiser-slot'));

  // ---- Quiz diagrams (questions are generated, so loop and count) ----
  App.selectTopicById('5.3', true);
  await sleep(500);
  let quizDiagrams = 0;
  for (let i = 0; i < 10; i++) {
    await sleep(250);
    if (slotHasDiagram('quiz-visualiser-slot')) quizDiagrams++;
    App.nextQuestion();
  }
  check('quiz on 5.3 renders a diagram on at least one question', quizDiagrams >= 1, 'saw ' + quizDiagrams + ' of 10');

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
