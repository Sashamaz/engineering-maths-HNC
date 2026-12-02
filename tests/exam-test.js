// Feature 2 test: Timed Mock Exam + Scratchpad PNG export, plus regression.
// Open-answer mode: the exam renders one open-answer input per question
// (never MCQ options); answers are saved with App.saveExamOpenAnswer().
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
  const Scratchpad = window.eval('Scratchpad');
  // jsdom gaps, not app bugs: confirm() and scrollTo() are unimplemented in jsdom
  window.confirm = () => true;
  window.scrollTo = () => {};
  window.ResizeObserver = class { constructor() {} observe() {} unobserve() {} disconnect() {} };
  // jsdom gap, not an app bug: MathLive reads document.fonts.ready while
  // loading its fonts; jsdom has no FontFaceSet, so stub a minimal one.
  if (!window.document.fonts) {
    window.document.fonts = { ready: Promise.resolve(), status: 'loaded', add() {}, delete() {}, clear() {}, check: () => true, load: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} };
  }
  const ls = (k) => window.localStorage.getItem(k);
  // Works for a <math-field> and for the plain text fallback input alike.
  const setAnswer = (id, value) => {
    const el = $(id);
    if (!el) return;
    if (el.tagName.toLowerCase() === 'math-field') el.setValue(String(value));
    else { el.value = String(value); el.dispatchEvent(new window.Event('input', { bubbles: true })); }
  };

  // Fill whatever open-answer input the current exam question renders, then save.
  const fillExamAnswer = () => {
    if ($('exam-ans-val')) { setAnswer('exam-ans-val', '1'); return; }
    const parts = [...doc.querySelectorAll('[id^="exam-ans-part-"]')].filter((e) => e.tagName === 'MATH-FIELD' || e.tagName === 'INPUT');
    if (parts.length) { parts.forEach((p) => setAnswer(p.id, '1')); return; }
    if ($('exam-ans-mag')) { setAnswer('exam-ans-mag', '1'); setAnswer('exam-ans-ang', '0'); return; }
    if ($('exam-ans-text')) { setAnswer('exam-ans-text', 'lagging'); }
  };
  const answerExamQuestion = async () => { fillExamAnswer(); App.saveExamOpenAnswer(); await sleep(150); };

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('Mock Exam header button exists', !!$('btn-mock-exam'));

  // ---- Setup ----
  App.showMockExamSetup();
  check('setup view visible', !$('view-exam').classList.contains('hidden'));
  check('setup has 3 level buttons', !!$('exam-opt-L3') && !!$('exam-opt-L4') && !!$('exam-opt-mixed'));
  check('setup mentions 20 questions / 60 minutes', $('view-exam').textContent.includes('20 Open-Answer Questions') && $('view-exam').textContent.includes('60 Minutes'));

  // ---- Start exam (Mixed) ----
  App.selectExamLevel('mixed');
  App.startMockExam();
  check('timer starts at 60:00', $('exam-timer-display') && $('exam-timer-display').innerText.trim() === '60:00');
  check('first question renders an open answer, never MCQ options', $('exam-question') && $('exam-question').textContent.trim().length > 10 && !!$('exam-open-answer-container') && doc.querySelectorAll('#view-exam .quiz-opt-btn').length === 0 && !!doc.querySelector('#view-exam math-field.eng-mathfield, #view-exam input[id^="exam-ans-"]'));
  check('nav grid has 20 items', $('exam-nav-grid').querySelectorAll('button').length === 20);
  check('answered count 0 / 20', $('exam-answered-count').innerText.includes('0 / 20'));
  const q1Text = $('exam-question').textContent;

  // ---- Answer Q1: no feedback during exam ----
  await answerExamQuestion();
  check('answered count 1 / 20', $('exam-answered-count').innerText.includes('1 / 20'));
  check('no correct/incorrect feedback during exam', !$('view-exam').textContent.includes('Correct!') && !$('view-exam').textContent.includes('Incorrect'));

  // ---- Timer ticks ----
  await sleep(3000);
  check('timer counts down', $('exam-timer-display').innerText.trim().startsWith('59:'), $('exam-timer-display').innerText);

  // ---- Navigation preserves the answer ----
  $('exam-next-btn').click();
  await sleep(200);
  check('next shows question 2', $('exam-step-indicator').innerText.includes('2 of 20'), $('exam-step-indicator').innerText);
  $('exam-prev-btn').click();
  await sleep(200);
  check('back to question 1, same question', $('exam-question').textContent === q1Text);
  check('answer on Q1 preserved', $('exam-answered-count').innerText.includes('1 / 20'));

  // ---- Navigation lock ----
  window.confirm = () => false;
  App.showTopicList();
  check('leaving blocked while exam active (confirm=false)', !$('view-exam').classList.contains('hidden'));
  window.confirm = () => true;
  App.showTopicList();
  check('leaving allowed when confirmed (confirm=true)', $('view-exam').classList.contains('hidden'));
  check('directory visible after abandon', !$('directory-view') || !$('directory-view').classList.contains('hidden'));

  // ---- Full exam: answer all 20 with a dummy open answer, then submit ----
  App.showMockExamSetup();
  App.selectExamLevel('mixed');
  App.startMockExam();
  for (let i = 0; i < 20; i++) {
    await answerExamQuestion();
    if (i < 19) { $('exam-next-btn').click(); await sleep(60); }
  }
  check('all 20 answered', $('exam-answered-count').innerText.includes('20 / 20'));
  window.confirm = () => true;
  App.confirmSubmitExam();
  await sleep(400);
  check('results view shown', $('view-exam').textContent.includes('Mock Exam Results'));
  const scoreMatch = $('view-exam').textContent.match(/(\d+)\s*\/\s*20/);
  check('score out of 20 shown', !!scoreMatch, $('view-exam').textContent.slice(0, 200));
  check('per-module breakdown present', $('view-exam').textContent.includes('Module') && $('view-exam').textContent.match(/\d+%/));
  check('weakest modules section present', $('view-exam').textContent.includes('Weakest') || $('view-exam').textContent.includes('Focus'));
  check('review lists all 20 questions', $('view-exam').innerHTML.includes('>Q1<') && $('view-exam').innerHTML.includes('>Q20<'));
  check('review shows correct answers + explanations', $('view-exam').textContent.includes('Correct answer') || $('view-exam').textContent.includes('Explanation'));

  // ---- Mastery integration ----
  const stats = JSON.parse(ls('eng_math_v4_topicStats') || '{}');
  const attempted = Object.values(stats).filter((s) => (s.attempts || 0) > 0);
  check('mastery updated for attempted topics', attempted.length >= 10, 'attempted topics: ' + attempted.length);

  // ---- Regression: existing features still work ----
  App.showTopicList();
  check('directory renders 12 modules', $('modules-container') && $('modules-container').children.length === 12);
  App.selectTopicById('0.1', true);
  check('lesson renders', $('lesson-main-card') !== null);
  App.switchTab('practice');
  await sleep(300);
  check('quiz renders an open answer, never MCQ options', !!$('quiz-open-answer-container') && doc.querySelectorAll('.quiz-opt-btn').length === 0 && !!doc.querySelector('math-field.eng-mathfield, input[id^="quiz-ans-"]'));

  // ---- Scratchpad PNG export (stub canvas + capture download) ----
  const fakeCtx = new Proxy({}, {
    get: (t, p) => (typeof p === 'string' ? (...a) => undefined : undefined),
    set: () => true
  });
  window.HTMLCanvasElement.prototype.getContext = function () { return fakeCtx; };
  window.HTMLCanvasElement.prototype.toDataURL = function () { return 'data:image/png;base64,FAKEPNG'; };
  let clickedLink = null;
  window.HTMLAnchorElement.prototype.click = function () { clickedLink = { download: this.download, href: this.href }; };
  check('Save PNG button exists', !!$('btn-save-png'));
  // Draw a real stroke first so the export renders ink, not just background
  Scratchpad.setStrokes([{ tool: 'pen', color: '#facc15', points: [{ x: 10, y: 10 }, { x: 100, y: 80 }, { x: 200, y: 40 }] }]);
  Scratchpad.exportPNG();
  await sleep(200);
  check('export produced a PNG download', clickedLink !== null && clickedLink.href.startsWith('data:image/png'), JSON.stringify(clickedLink));
  check('export filename is eng-maths-<topic>-<date>.png', clickedLink && /^eng-maths-.+-\d{4}-\d{2}-\d{2}\.png$/.test(clickedLink.download), clickedLink && clickedLink.download);
  check('Save PNG button shows confirmation', $('btn-save-png') && $('btn-save-png').textContent.includes('Saved'));

  check('no page errors after everything', errors.length === 0, errors.slice(0, 3).join(' | '));
  dom.window.close();

  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
