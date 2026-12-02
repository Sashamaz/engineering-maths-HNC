// Exam Input toggle: numeric questions show the number box, multi-part
// questions show a plain explanation instead of silently staying
// multiple-choice (which looks like the toggle does nothing).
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
  vc.on('jsdomError', (e) => errors.push('jsdomError: ' + (e.detail && e.detail.stack ? e.detail.stack.split('\n')[0] : e.message || e)));
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const dom = await JSDOM.fromURL(BASE_URL, {
    resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  });
  await sleep(5000);
  const { window } = dom;
  const doc = window.document;
  window.confirm = () => true;
  window.scrollTo = () => {};
  const App = window.eval('App');
  const $ = (id) => doc.getElementById(id);
  const hidden = (id) => $(id).classList.contains('hidden');

  check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));

  // Topic 0.1: every question is multi-part, so the toggle must explain
  // the fallback instead of leaving the options visible with no input.
  App.selectTopicById('0.1', true);
  App.switchTab('practice');
  await sleep(400);
  App.toggleExamInputMode();
  await sleep(200);
  check('0.1 toggle ON: state reads ON', $('exam-input-toggle-state').innerText === 'ON');
  check('0.1 fallback: explanation shown, input row hidden', !hidden('quiz-numeric-fallback') && hidden('quiz-numeric-input-row'));
  check('0.1 fallback: options stay visible', !hidden('quiz-options'));
  check('0.1 fallback: message does not reveal the answer', !$('quiz-numeric-fallback').textContent.includes('220'));
  let numeric01 = 0;
  for (let qi = 0; qi < 10; qi++) {
    if (!hidden('quiz-numeric-entry') && hidden('quiz-numeric-fallback')) numeric01++;
    App.nextQuestion();
    await sleep(150);
  }
  check('0.1: 0/10 questions offer numeric entry', numeric01 === 0, 'got ' + numeric01);

  // Topic 0.2: every question is single-value, so the input must appear.
  App.selectTopicById('0.2', true);
  App.switchTab('practice');
  await sleep(400);
  if ($('exam-input-toggle-state').innerText !== 'ON') { App.toggleExamInputMode(); await sleep(150); }
  check('0.2 numeric: input row shown, message hidden', !hidden('quiz-numeric-input-row') && hidden('quiz-numeric-fallback'));
  check('0.2 numeric: options hidden', hidden('quiz-options'));
  let numeric02 = 0;
  for (let qi = 0; qi < 10; qi++) {
    if (!hidden('quiz-numeric-entry') && hidden('quiz-numeric-fallback')) numeric02++;
    App.nextQuestion();
    await sleep(150);
  }
  check('0.2: 10/10 questions offer numeric entry', numeric02 === 10, 'got ' + numeric02);

  check('no page errors after everything', errors.length === 0, errors.slice(0, 2).join(' | '));
  dom.window.close();
  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
