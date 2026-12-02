// MathLive test: the open answers are now visual equation editors.
// Every question shape takes a <math-field> (or the plain text fallback if
// MathLive failed to load) — never MCQ — with fractions, powers and
// scientific notation typed or tapped, a virtual keyboard, and handwriting
// that inserts into the editor. Answers are graded mathematically:
// 1/2, 2/4, 0.5 and 50% are the same answer.
const { JSDOM, VirtualConsole } = require('jsdom');
let failures = [];
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (cond ? '' : ' :: ' + extra));
  if (!cond) failures.push(name);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
  await sleep(6000);
  const { window } = dom;
  const doc = window.document;
  const $ = (id) => doc.getElementById(id);
  const App = window.eval('App');
  window.confirm = () => true;
  window.scrollTo = () => {};
  // jsdom gaps, not app bugs: MathLive uses ResizeObserver; the handwriting
  // canvas needs getContext.
  window.ResizeObserver = class { constructor() {} observe() {} unobserve() {} disconnect() {} };
  // jsdom gap, not an app bug: MathLive reads document.fonts.ready while
  // loading its fonts; jsdom has no FontFaceSet, so stub a minimal one.
  if (!window.document.fonts) {
    window.document.fonts = { ready: Promise.resolve(), status: 'loaded', add() {}, delete() {}, clear() {}, check: () => true, load: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} };
  }
  const fakeCtx = new Proxy({}, { get: (t, k) => (k === 'canvas' ? {} : (() => {})), set: () => true });
  window.HTMLCanvasElement.prototype.getContext = function () { return fakeCtx; };
  const mastery = (tid) => (JSON.parse(window.localStorage.getItem('eng_math_v4_topicStats') || '{}')[tid] || {}).mastery;
  // Works for a <math-field> and for the plain text fallback input alike.
  const setAnswer = (id, value) => {
    const el = $(id);
    if (!el) return false;
    if (el.tagName.toLowerCase() === 'math-field') el.setValue(String(value));
    else { el.value = String(value); el.dispatchEvent(new window.Event('input', { bubbles: true })); }
    return true;
  };
  const getAnswerLatex = (id) => {
    const el = $(id);
    if (!el) return null;
    return el.tagName.toLowerCase() === 'math-field' ? el.getValue('latex') : el.value;
  };
  const isMathField = (id) => { const el = $(id); return !!el && el.tagName.toLowerCase() === 'math-field'; };
  const latexToPlain = (raw) => {
    let t = String(raw || '').replace(/\\\(|\\\)|\\\[|\\\]/g, ' ').replace(/\$/g, ' ').replace(/\\text\{([^}]*)\}/g, '$1');
    let prev = '';
    while (prev !== t) { prev = t; t = t.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, n, d) => `(${n.trim()})/(${d.trim()})`); }
    return t.replace(/\s+/g, '');
  };

  check('App loaded', !!App);
  check('HandwritingModule loaded', !!window.eval('typeof HandwritingModule !== "undefined" ? HandwritingModule : null'));
  check('MathLive math-field is defined', !!(window.customElements && window.customElements.get('math-field')));
  // In jsdom the keyboard singleton is null (its constructor needs DOM APIs
  // jsdom lacks, so MathLive's lazy singleton stays null) — the mathfield
  // still works and the toggle no-ops gracefully. In a real browser the
  // singleton is created on first access. Check only that the global exists.
  check('mathVirtualKeyboard global exists on window', window.eval('"mathVirtualKeyboard" in window') === true);
  check('evaluateNumericExpression exported', typeof App.evaluateNumericExpression === 'function');
  check('typedToLatex exported', typeof App.typedToLatex === 'function');

  // ---- Mathematical equivalence in the evaluator ----
  const ev = App.evaluateNumericExpression;
  check('50% evaluates to 0.5', ev('50%') === 0.5, String(ev('50%')));
  check('50\\% evaluates to 0.5', ev('50\\%') === 0.5, String(ev('50\\%')));
  check('1/2 evaluates to 0.5', ev('1/2') === 0.5, String(ev('1/2')));
  check('2/4 evaluates to 0.5', ev('2/4') === 0.5, String(ev('2/4')));
  check('\\frac{1}{2} evaluates to 0.5', ev('\\frac{1}{2}') === 0.5, String(ev('\\frac{1}{2}')));
  check('\\frac{2}{4} evaluates to 0.5', ev('\\frac{2}{4}') === 0.5, String(ev('\\frac{2}{4}')));
  check('\\sqrt{2} evaluates', Math.abs(ev('\\sqrt{2}') - Math.SQRT2) < 1e-9, String(ev('\\sqrt{2}')));
  check('parser: 1.5x10^6 = 1500000', Math.abs(ev('1.5x10^6') - 1500000) < 1, String(ev('1.5x10^6')));
  check('parser: 10^-6 = 1e-6', ev('10^-6') === 1e-6, String(ev('10^-6')));
  check('parser: no eval/Function in app.js or handwriting.js', !/eval\s*\(|Function\s*\(/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8')) && !/eval\s*\(|Function\s*\(/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'handwriting.js'), 'utf8')));

  // ---- LaTeX conversion ----
  check('typedToLatex: 1/2 becomes a fraction', App.typedToLatex('1/2').includes('\\frac'), App.typedToLatex('1/2'));
  check('typedToLatex: nested fraction R=1/(1/R1+1/R2)', App.typedToLatex('R=1/(1/R1+1/R2)').includes('\\frac'), App.typedToLatex('R=1/(1/R1+1/R2)'));

  // ---- No MCQ; single numeric (topic 0.2) renders a mathfield ----
  App.selectTopicById('0.2', true);
  await sleep(1200);
  check('no MCQ option buttons', doc.querySelectorAll('.quiz-opt-btn').length === 0);
  check('no #quiz-options element', !$('quiz-options'));
  check('no Exam Input toggle', !$('btn-exam-input-toggle'));
  check('open-answer container exists', !!$('quiz-open-answer-container'));
  check('single numeric answer is a math-field', isMathField('quiz-ans-val'));
  check('prefix selector still exists', !!$('quiz-ans-prefix'));
  check('shape tag still exists', !!$('quiz-answer-shape-tag'));
  check('undo/redo/clear buttons exist', [...doc.querySelectorAll('button')].some((b) => (b.getAttribute('onclick') || '').includes('mathFieldAction')));
  let spec = App.getCurrentAnswerSpec();
  check('spec is single_numeric', spec && spec.type === 'single_numeric', spec ? spec.type : 'no spec');

  // ---- Virtual keyboard toggle: in jsdom the keyboard singleton is null,
  // so the toggle must no-op gracefully (no throw, no page error). The real
  // show/hide behaviour can only be exercised in a real browser.
  const kbBtn = [...doc.querySelectorAll('button')].find((b) => (b.getAttribute('onclick') || '').includes('toggleMathKeyboard'));
  check('keyboard toggle button exists', !!kbBtn);
  if (kbBtn) {
    const errsBefore = errors.length;
    kbBtn.click();
    await sleep(400);
    check('clicking the keyboard toggle does not throw or error', errors.length === errsBefore, errors.slice(errsBefore).join(' | '));
  }

  // ---- Grading via the mathfield: type the exact value, submit ----
  const before = mastery('0.2') || 0;
  setAnswer('quiz-ans-val', spec.expectedBaseValue);
  if ($('quiz-ans-prefix')) $('quiz-ans-prefix').value = '1';
  App.submitOpenAnswer();
  await sleep(400);
  check('correct mathfield answer gives mastery 22', mastery('0.2') === 22, 'before=' + before + ' after=' + mastery('0.2'));

  // ---- Fraction equivalence end-to-end: enter a fraction for a 0.5-style value ----
  let fracDone = false;
  for (let i = 0; i < 12 && !fracDone; i++) {
    App.nextQuestion();
    await sleep(300);
    spec = App.getCurrentAnswerSpec();
    if (!spec || spec.type !== 'single_numeric') continue;
    const v = spec.expectedBaseValue;
    let fracLatex = null;
    if (Math.abs(v * 2 - Math.round(v * 2)) < 1e-9 && v !== 0) fracLatex = `\\frac{${Math.round(v * 2)}}{2}`;
    else if (Math.abs(v * 4 - Math.round(v * 4)) < 1e-9 && v !== 0) fracLatex = `\\frac{${Math.round(v * 4)}}{4}`;
    if (!fracLatex) continue;
    const mBefore = mastery('0.2') || 0;
    setAnswer('quiz-ans-val', fracLatex);
    if ($('quiz-ans-prefix')) $('quiz-ans-prefix').value = '1';
    App.submitOpenAnswer();
    await sleep(400);
    check('fraction ' + fracLatex + ' adds 15 mastery (correct again)', mastery('0.2') === mBefore + 15, 'value=' + v + ' mastery before=' + mBefore + ' after=' + mastery('0.2'));
    fracDone = true;
  }
  if (!fracDone) check('fraction grading via mathfield (a simple fractional value appeared in 12 questions)', false, 'none found');

  // ---- Negative control: a wrong answer must not reach 22 ----
  App.selectTopicById('0.3', true);
  await sleep(800);
  spec = App.getCurrentAnswerSpec();
  if (spec && spec.type === 'single_numeric') {
    setAnswer('quiz-ans-val', spec.expectedBaseValue * 3 + 100);
    if ($('quiz-ans-prefix')) $('quiz-ans-prefix').value = '1';
    App.submitOpenAnswer();
    await sleep(400);
    check('wrong answer gives mastery 5, not 22', mastery('0.3') === 5, 'mastery=' + mastery('0.3'));
  } else {
    check('wrong-answer control ran on a single_numeric question', false, 'spec type=' + (spec && spec.type));
  }

  // ---- Multi-part (topic 0.1) ----
  App.selectTopicById('0.1', true);
  await sleep(800);
  spec = App.getCurrentAnswerSpec();
  check('0.1 spec is multi_numeric', spec && spec.type === 'multi_numeric', spec ? spec.type : 'no spec');
  check('multi-part fields are math-fields', isMathField('quiz-ans-part-0') && isMathField('quiz-ans-part-1'), 'parts=' + (spec && spec.parts ? spec.parts.length : '?'));
  if (spec && spec.type === 'multi_numeric') {
    const mBefore = mastery('0.1') || 0;
    spec.parts.forEach((pt, idx) => { setAnswer('quiz-ans-part-' + idx, pt.expectedBaseValue); });
    App.submitOpenAnswer();
    await sleep(400);
    check('correct multi-part mathfield answer gives mastery 22', mastery('0.1') === 22, 'before=' + mBefore + ' after=' + mastery('0.1'));
  }

  // ---- Polar (topic 5.3) ----
  App.selectTopicById('5.3', true);
  await sleep(800);
  spec = App.getCurrentAnswerSpec();
  check('5.3 mag/ang fields are math-fields', isMathField('quiz-ans-mag') && isMathField('quiz-ans-ang'), 'spec type=' + (spec && spec.type));
  if (spec && spec.type === 'polar_complex') {
    const mBefore = mastery('5.3') || 0;
    setAnswer('quiz-ans-mag', spec.expectedMagBase);
    setAnswer('quiz-ans-ang', spec.expectedAngleDeg);
    App.submitOpenAnswer();
    await sleep(400);
    check('correct polar mathfield answer gives mastery 22', mastery('5.3') === 22, 'before=' + mBefore + ' after=' + mastery('5.3'));
  } else {
    check('5.3 question is polar_complex', false, 'spec type=' + (spec && spec.type));
  }

  // ---- Formula answer (topic 10.1): type the rearranged fraction ----
  App.selectTopicById('10.1', true);
  await sleep(800);
  spec = App.getCurrentAnswerSpec();
  check('10.1 spec is formula_text', spec && spec.type === 'formula_text', spec ? spec.type : 'no spec');
  if (spec && spec.type === 'formula_text') {
    const typed = latexToPlain(spec.correctDisplay);
    const mBefore = mastery('10.1') || 0;
    setAnswer('quiz-ans-text', typed);
    App.submitOpenAnswer();
    await sleep(400);
    check('formula answer "' + typed + '" gives mastery 22', mastery('10.1') === 22, 'display=' + spec.correctDisplay + ' mastery before=' + mBefore + ' after=' + mastery('10.1'));
  }

  // ---- Handwriting inserts into the mathfield ----
  App.selectTopicById('0.2', true);
  await sleep(800);
  spec = App.getCurrentAnswerSpec();
  const hwBtn = [...doc.querySelectorAll('button')].find((b) => (b.getAttribute('onclick') || '').includes('openHandwritingForField'));
  check('handwriting button exists', !!hwBtn);
  if (hwBtn && spec && spec.type === 'single_numeric') {
    hwBtn.click();
    await sleep(500);
    const hwInput = $('hw-recognized-input');
    check('handwriting UI opens with recognised-text box', !!hwInput);
    if (hwInput) {
      hwInput.value = String(spec.expectedBaseValue);
      window.eval('HandwritingModule.confirmInsert()');
      await sleep(300);
      check('handwriting insert lands in the mathfield', getAnswerLatex('quiz-ans-val') === String(spec.expectedBaseValue), JSON.stringify(getAnswerLatex('quiz-ans-val')));
      const mBefore = mastery('0.2') || 0;
      App.submitOpenAnswer();
      await sleep(400);
      check('handwritten answer grades correct', mastery('0.2') > mBefore, 'before=' + mBefore + ' after=' + mastery('0.2'));
    }
  }

  // ---- Visualisers still work ----
  App.selectTopicById('5.3', true);
  await sleep(800);
  const visSlot = $('lesson-visualiser-slot');
  check('lesson 5.3 diagram still renders', !!visSlot && !visSlot.classList.contains('hidden') && !!visSlot.querySelector('svg'));
  check('lesson 5.3 legend still present', !!visSlot && visSlot.textContent.includes('What this shows'));

  // ---- Mock exam uses mathfields ----
  App.showMockExamSetup();
  await sleep(300);
  App.selectExamLevel('mixed');
  App.startMockExam();
  await sleep(800);
  check('exam renders a question', !!$('exam-question') && $('exam-question').textContent.trim().length > 0);
  check('exam renders a math-field, no options', !!doc.querySelector('#view-exam math-field.eng-mathfield') && doc.querySelectorAll('#view-exam .quiz-opt-btn').length === 0);
  check('exam timer running', !!$('exam-timer-display') && $('exam-timer-display').textContent.includes(':'));

  check('no page errors after everything', errors.length === 0, errors.slice(0, 3).join(' | '));
  dom.window.close();
  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
