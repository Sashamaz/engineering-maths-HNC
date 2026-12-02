// Open-answer test: multiple choice is gone. Every question shape takes a
// typed answer — single numeric (with fractions, powers and scientific
// notation), multi-part, polar, and rearranged formulas — with a live KaTeX
// formula preview and a handwriting input option.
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
  // jsdom has no canvas; the handwriting UI needs getContext (real browsers have it)
  const fakeCtx = new Proxy({}, { get: (t, k) => (k === 'canvas' ? {} : (() => {})), set: () => true });
  window.HTMLCanvasElement.prototype.getContext = function () { return fakeCtx; };
  const mastery = (tid) => (JSON.parse(window.localStorage.getItem('eng_math_v4_topicStats') || '{}')[tid] || {}).mastery;
  const setVal = (id, v) => { const el = $(id); el.value = v; el.dispatchEvent(new window.Event('input', { bubbles: true })); };
  const latexToPlain = (raw) => {
    let t = String(raw || '').replace(/\\\(|\\\)|\\\[|\\\]/g, ' ').replace(/\$/g, ' ').replace(/\\text\{([^}]*)\}/g, '$1');
    let prev = '';
    while (prev !== t) { prev = t; t = t.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, n, d) => `(${n.trim()})/(${d.trim()})`); }
    return t.replace(/\s+/g, '');
  };

  check('App loaded', !!App);
  check('HandwritingModule loaded', !!window.eval('typeof HandwritingModule !== "undefined" ? HandwritingModule : null'));
  check('evaluateNumericExpression exported', typeof App.evaluateNumericExpression === 'function');
  check('typedToLatex exported', typeof App.typedToLatex === 'function');

  // ---- Parser: fractions / powers / scientific notation / roots ----
  const ev = App.evaluateNumericExpression;
  const approx = (a, b) => a !== null && Math.abs(a - b) <= Math.abs(b) * 0.02 + 1e-9;
  check('parser: 1/2 = 0.5', approx(ev('1/2'), 0.5), String(ev('1/2')));
  check('parser: 3/4 = 0.75', approx(ev('3/4'), 0.75), String(ev('3/4')));
  check('parser: 5/2 = 2.5', approx(ev('5/2'), 2.5), String(ev('5/2')));
  check('parser: 10^3 = 1000', approx(ev('10^3'), 1000), String(ev('10^3')));
  check('parser: 2^-3 = 0.125', approx(ev('2^-3'), 0.125), String(ev('2^-3')));
  check('parser: 1.5x10^6 = 1500000', approx(ev('1.5x10^6'), 1500000), String(ev('1.5x10^6')));
  check('parser: 1.5e-3 = 0.0015', approx(ev('1.5e-3'), 0.0015), String(ev('1.5e-3')));
  check('parser: 10^-6 = 1e-6', approx(ev('10^-6'), 1e-6), String(ev('10^-6')));
  check('parser: sqrt(2) ~ 1.414', approx(ev('sqrt(2)'), Math.SQRT2), String(ev('sqrt(2)')));
  check('parser: plain 42 = 42', approx(ev('42'), 42), String(ev('42')));
  check('parser: no eval/Function in app.js or handwriting.js', !/eval\s*\(|Function\s*\(/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8')) && !/eval\s*\(|Function\s*\(/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'handwriting.js'), 'utf8')));

  // ---- LaTeX conversion ----
  check('typedToLatex: 1/2 becomes a fraction', App.typedToLatex('1/2').includes('\\frac'), App.typedToLatex('1/2'));
  check('typedToLatex: nested fraction R=1/(1/R1+1/R2)', App.typedToLatex('R=1/(1/R1+1/R2)').includes('\\frac'), App.typedToLatex('R=1/(1/R1+1/R2)'));

  // ---- No MCQ; single numeric (topic 0.2) ----
  App.selectTopicById('0.2', true);
  await sleep(600);
  check('no MCQ option buttons', doc.querySelectorAll('.quiz-opt-btn').length === 0);
  check('no #quiz-options element', !$('quiz-options'));
  check('no Exam Input toggle', !$('btn-exam-input-toggle'));
  check('open-answer container exists', !!$('quiz-open-answer-container'));
  check('single numeric input exists', !!$('quiz-ans-val'));
  check('prefix selector exists', !!$('quiz-ans-prefix'));
  let spec = App.getCurrentAnswerSpec();
  check('spec is single_numeric', spec && spec.type === 'single_numeric', spec ? spec.type : 'no spec');
  const before = mastery('0.2') || 0;
  setVal('quiz-ans-val', String(spec.expectedBaseValue));
  if ($('quiz-ans-prefix')) $('quiz-ans-prefix').value = '1';
  App.submitOpenAnswer();
  await sleep(400);
  check('correct numeric answer gives mastery 22', mastery('0.2') === 22, 'before=' + before + ' after=' + mastery('0.2'));

  // ---- Live preview renders a real fraction ----
  App.nextQuestion();
  await sleep(400);
  spec = App.getCurrentAnswerSpec();
  if (spec && spec.type === 'single_numeric') {
    setVal('quiz-ans-val', '1/2');
    App.onOpenInputChanged('quiz-ans', false);
    await sleep(300);
    const prev = $('quiz-ans-preview');
    check('live preview renders KaTeX fraction', !!prev && prev.innerHTML.includes('mfrac'), prev ? prev.innerHTML.slice(0, 120) : 'no preview');
  } else {
    check('live preview renders KaTeX fraction (single_numeric question found)', false, 'spec type=' + (spec && spec.type));
  }

  // ---- Fraction grading end-to-end ----
  let fracDone = false;
  for (let i = 0; i < 12 && !fracDone; i++) {
    App.nextQuestion();
    await sleep(300);
    spec = App.getCurrentAnswerSpec();
    if (!spec || spec.type !== 'single_numeric') continue;
    const v = spec.expectedBaseValue;
    let frac = null;
    if (Math.abs(v * 2 - Math.round(v * 2)) < 1e-9 && v !== 0) frac = `${Math.round(v * 2)}/2`;
    else if (Math.abs(v * 4 - Math.round(v * 4)) < 1e-9 && v !== 0) frac = `${Math.round(v * 4)}/4`;
    if (!frac) continue;
    const mBefore = mastery('0.2') || 0;
    setVal('quiz-ans-val', frac);
    if ($('quiz-ans-prefix')) $('quiz-ans-prefix').value = '1';
    App.submitOpenAnswer();
    await sleep(400);
    check('fraction answer "' + frac + '" adds 15 mastery (correct again)', mastery('0.2') === mBefore + 15, 'value=' + v + ' mastery before=' + mBefore + ' after=' + mastery('0.2'));
    fracDone = true;
  }
  if (!fracDone) check('fraction grading end-to-end (a simple fractional value appeared in 12 questions)', false, 'none found');

  // ---- Negative control: a wrong answer must not reach 22 ----
  App.selectTopicById('0.3', true);
  await sleep(600);
  spec = App.getCurrentAnswerSpec();
  if (spec && spec.type === 'single_numeric') {
    setVal('quiz-ans-val', String(spec.expectedBaseValue * 3 + 100));
    if ($('quiz-ans-prefix')) $('quiz-ans-prefix').value = '1';
    App.submitOpenAnswer();
    await sleep(400);
    check('wrong answer gives mastery 5, not 22', mastery('0.3') === 5, 'mastery=' + mastery('0.3'));
  } else {
    check('wrong-answer control ran on a single_numeric question', false, 'spec type=' + (spec && spec.type));
  }

  // ---- Multi-part (topic 0.1) ----
  App.selectTopicById('0.1', true);
  await sleep(600);
  spec = App.getCurrentAnswerSpec();
  check('0.1 spec is multi_numeric', spec && spec.type === 'multi_numeric', spec ? spec.type : 'no spec');
  check('multi-part fields render', !!$('quiz-ans-part-0') && !!$('quiz-ans-part-1'), 'parts=' + (spec && spec.parts ? spec.parts.length : '?'));
  if (spec && spec.type === 'multi_numeric') {
    const mBefore = mastery('0.1') || 0;
    spec.parts.forEach((pt, idx) => { setVal('quiz-ans-part-' + idx, String(pt.expectedBaseValue)); });
    App.submitOpenAnswer();
    await sleep(400);
    check('correct multi-part answer gives mastery 22', mastery('0.1') === 22, 'before=' + mBefore + ' after=' + mastery('0.1'));
  }

  // ---- Polar (topic 5.3) ----
  App.selectTopicById('5.3', true);
  await sleep(600);
  spec = App.getCurrentAnswerSpec();
  check('5.3 has mag/ang fields', !!$('quiz-ans-mag') && !!$('quiz-ans-ang'), 'spec type=' + (spec && spec.type));
  if (spec && spec.type === 'polar_complex') {
    const mBefore = mastery('5.3') || 0;
    setVal('quiz-ans-mag', String(spec.expectedMagBase));
    setVal('quiz-ans-ang', String(spec.expectedAngleDeg));
    App.submitOpenAnswer();
    await sleep(400);
    check('correct polar answer gives mastery 22', mastery('5.3') === 22, 'before=' + mBefore + ' after=' + mastery('5.3'));
  } else {
    check('5.3 question is polar_complex', false, 'spec type=' + (spec && spec.type));
  }

  // ---- Formula answer (topic 10.1): type the rearranged fraction ----
  App.selectTopicById('10.1', true);
  await sleep(600);
  spec = App.getCurrentAnswerSpec();
  check('10.1 spec is formula_text', spec && spec.type === 'formula_text', spec ? spec.type : 'no spec');
  if (spec && spec.type === 'formula_text') {
    const typed = latexToPlain(spec.correctDisplay);
    const mBefore = mastery('10.1') || 0;
    setVal('quiz-ans-text', typed);
    App.submitOpenAnswer();
    await sleep(400);
    check('formula answer "' + typed + '" gives mastery 22', mastery('10.1') === 22, 'display=' + spec.correctDisplay + ' mastery before=' + mBefore + ' after=' + mastery('10.1'));
    App.nextQuestion();
    await sleep(400);
    spec = App.getCurrentAnswerSpec();
    if (spec && spec.type === 'formula_text') {
      setVal('quiz-ans-text', latexToPlain(spec.correctDisplay));
      App.onOpenInputChanged('quiz-ans', false);
      await sleep(300);
      const prev = $('quiz-ans-preview');
      check('formula preview renders KaTeX', !!prev && prev.innerHTML.includes('katex'), prev ? prev.innerHTML.slice(0, 100) : 'no preview');
    }
  }

  // ---- Handwriting UI opens ----
  App.selectTopicById('0.2', true);
  await sleep(500);
  const hwBtn = [...doc.querySelectorAll('button')].find((b) => (b.getAttribute('onclick') || '').includes('openHandwritingForField'));
  check('handwriting button exists', !!hwBtn);
  if (hwBtn) {
    hwBtn.click();
    await sleep(500);
    const hwVisible = doc.querySelector('#handwriting-modal, #hw-modal, [id*="handwriting"]');
    check('handwriting UI opens', !!hwVisible && !hwVisible.classList.contains('hidden'), hwVisible ? hwVisible.id : 'nothing found');
  }

  // ---- Visualisers still work ----
  App.selectTopicById('5.3', true);
  await sleep(600);
  const visSlot = $('lesson-visualiser-slot');
  check('lesson 5.3 diagram still renders', !!visSlot && !visSlot.classList.contains('hidden') && !!visSlot.querySelector('svg'));
  check('lesson 5.3 legend still present', !!visSlot && visSlot.textContent.includes('What this shows'));

  // ---- Mock exam uses open inputs ----
  App.showMockExamSetup();
  await sleep(300);
  App.selectExamLevel('mixed');
  App.startMockExam();
  await sleep(700);
  check('exam renders a question', !!$('exam-question') && $('exam-question').textContent.trim().length > 0);
  check('exam has open-answer container, no options', !!$('exam-open-answer-container') && doc.querySelectorAll('#view-exam .quiz-opt-btn').length === 0);
  check('exam timer running', !!$('exam-timer-display') && $('exam-timer-display').textContent.includes(':'));

  check('no page errors after everything', errors.length === 0, errors.slice(0, 3).join(' | '));
  dom.window.close();
  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
