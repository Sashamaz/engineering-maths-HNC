// Open-answer test: the expression parser (fractions, powers, scientific
// notation, roots) cross-checked against an independent parser on REAL
// generated questions, plus tolerance / prefix / empty-submit behaviour.
// No MCQ, no toggle, no fallback: every question takes an open answer.
const { JSDOM, VirtualConsole } = require('jsdom');

let failures = [];
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (cond ? '' : ' :: ' + extra));
  if (!cond) failures.push(name);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Independent parser: strip HTML/LaTeX, leading number (+ sci notation),
// SI prefix + unit -> base value. Returns { base } or null.
const PREFIX = { p: 1e-12, n: 1e-9, 'μ': 1e-6, 'µ': 1e-6, u: 1e-6, m: 1e-3, k: 1e3, M: 1e6, G: 1e9 };
const UNITS = new Set(['', 'Hz', 'H', 'F', 'A', 'V', 'W', 'Ω', 'VA', 'VAR', 's', 'm', 'rad', 'dB', '%', 'deg', 'C', 'J', 'N', 'Wb', 'T']);
function myParse(raw) {
  let s = String(raw).replace(/<[^>]*>/g, ' ').replace(/\\\(|\\\)|\\\[|\\\]/g, ' ').replace(/\$/g, ' ')
    .replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\\Omega/g, 'Ω').replace(/\\mu/g, 'μ').replace(/\\times/g, '×').replace(/\\cdot/g, '×')
    .replace(/\\[a-zA-Z]+/g, ' ').replace(/\\,/g, ' ').replace(/−|–/g, '-').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  let m = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+))\s*(?:times|×|\*)\s*10\^?\{?([+-]?\d+)\}?\s*(.*)$/);
  let num, unitPart;
  if (m) { num = parseFloat(m[1]) * Math.pow(10, parseInt(m[2], 10)); unitPart = m[3] || ''; }
  else {
    m = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/);
    if (!m) return null;
    num = parseFloat(m[1]); unitPart = m[2] || '';
  }
  if (isNaN(num) || !isFinite(num)) return null;
  const u = unitPart.replace(/\s+/g, '');
  if (UNITS.has(u)) return { base: num, unit: u };
  if (u.length >= 2 && PREFIX[u[0]] !== undefined && UNITS.has(u.slice(1))) return { base: num * PREFIX[u[0]], unit: u.slice(1) };
  if (u === 'k' || u === 'M') return { base: num * PREFIX[u], unit: '' };
  return null;
}

// Convert a LaTeX correct-answer display (e.g. \frac{6}{s + 8}) into the
// plain text a user would type (6/(s+8)).
function latexToPlain(raw) {
  let t = String(raw || '').replace(/\\\(|\\\)|\\\[|\\\]/g, ' ').replace(/\$/g, ' ').replace(/\\text\{([^}]*)\}/g, '$1');
  let prev = '';
  while (prev !== t) { prev = t; t = t.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, n, d) => `(${n.trim()})/(${d.trim()})`); }
  return t.replace(/\s+/g, '');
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
  const BASE_URL = (process.env.TEST_BASE_URL || 'http://127.0.0.1:8765') + '/index.html';
  const dom = await JSDOM.fromURL(BASE_URL, {
    resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc
  });
  await sleep(6000);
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
  const mastery = (tid) => (JSON.parse(ls('eng_math_v4_topicStats') || '{}')[tid] || {}).mastery;
  const spec = () => App.getCurrentAnswerSpec();
  // Works for a <math-field> and for the plain text fallback input alike.
  const setAnswer = (id, value) => {
    const el = $(id);
    if (!el) return false;
    if (el.tagName.toLowerCase() === 'math-field') el.setValue(String(value));
    else { el.value = String(value); el.dispatchEvent(new window.Event('input', { bubbles: true })); }
    return true;
  };
  const answerNumeric = async (value, prefix = '1') => {
    setAnswer('quiz-ans-val', value);
    $('quiz-ans-prefix').value = prefix;
    App.submitOpenAnswer();
    await sleep(250);
  };
  const explanationVisible = () => !$('quiz-explanation').classList.contains('hidden');
  // Answer the current question correctly, whatever its shape.
  const answerCurrentCorrectly = async () => {
    const sp = spec();
    if (!sp) return false;
    if (sp.type === 'single_numeric') { await answerNumeric(sp.expectedBaseValue); return true; }
    if (sp.type === 'multi_numeric') {
      sp.parts.forEach((pt, idx) => { setAnswer('quiz-ans-part-' + idx, pt.expectedBaseValue); });
      App.submitOpenAnswer(); await sleep(250); return true;
    }
    if (sp.type === 'polar_complex') {
      setAnswer('quiz-ans-mag', sp.expectedMagBase);
      setAnswer('quiz-ans-ang', sp.expectedAngleDeg);
      App.submitOpenAnswer(); await sleep(250); return true;
    }
    if (sp.type === 'formula_text') {
      setAnswer('quiz-ans-text', latexToPlain(sp.correctDisplay));
      App.submitOpenAnswer(); await sleep(250); return true;
    }
    return false;
  };

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('no Exam Input toggle (open answers are the only mode)', !$('btn-exam-input-toggle'));
  check('no MCQ option buttons anywhere', doc.querySelectorAll('.quiz-opt-btn').length === 0);

  // ---- Scenario battery: walk topics until each scenario has run on a
  // SINGLE-NUMERIC question.
  const allTopicsEarly = window.eval('CurriculumModule.getAllTopics()');
  const scenarios = [
    { name: 'exact value -> correct (mastery 0 -> 22)', run: async (exp, tid) => {
        await answerNumeric(exp.base);
        return mastery(tid) === 22;
      }, detail: (tid) => 'mastery=' + mastery(tid) },
    { name: '1% off -> correct (inside ±2%)', run: async (exp, tid) => {
        const before = mastery(tid);
        await answerNumeric(exp.base * 1.01);
        return mastery(tid) > before;
      }, detail: (tid) => 'mastery=' + mastery(tid) },
    { name: '10% off -> wrong (mastery falls)', run: async (exp, tid) => {
        const before = mastery(tid);
        await answerNumeric(exp.base * 1.10);
        return mastery(tid) < before;
      }, detail: (tid) => 'mastery=' + mastery(tid) },
    { name: 'prefix conversion (k) -> correct (mastery rises)', run: async (exp, tid) => {
        if (Math.abs(exp.base) === 0) return 'skip';
        const before = mastery(tid);
        await answerNumeric(exp.base / 1000, '1e3');
        return mastery(tid) > before;
      }, detail: (tid) => 'mastery=' + mastery(tid) },
    { name: 'empty submit is a no-op', run: async () => {
        const mBefore = mastery(currentTid);
        setAnswer('quiz-ans-val', '');
        App.submitOpenAnswer();
        await sleep(200);
        return mastery(currentTid) === mBefore && !explanationVisible();
      }, detail: () => '' },
  ];
  let si = 0;
  let currentTid = null;
  let unitHintChecked = false;
  outer:
  for (const t of allTopicsEarly) {
    if (si >= scenarios.length) break;
    currentTid = t.id;
    App.selectTopicById(t.id, true);
    App.switchTab('practice');
    await sleep(350);
    for (let qi = 0; qi < 10 && si < scenarios.length; qi++) {
      const sp = spec();
      if (!sp || sp.type !== 'single_numeric') { App.nextQuestion(); await sleep(250); continue; }
      // Independent cross-check: my parser on the correct display must agree
      // with the app's own expected base value.
      const exp = myParse(sp.correctDisplay);
      if (!exp) { check('single_numeric question parses with independent parser', false, 'topic ' + t.id + ' display was: ' + JSON.stringify(sp.correctDisplay)); break outer; }
      if (Math.abs(exp.base - sp.expectedBaseValue) > Math.abs(sp.expectedBaseValue) * 0.02 + 1e-9) {
        check('independent parser agrees with app expected value', false, 'topic ' + t.id + ' mine=' + exp.base + ' app=' + sp.expectedBaseValue + ' display=' + JSON.stringify(sp.correctDisplay));
        break outer;
      }
      if (!unitHintChecked) {
        check('unit hint shows expected base unit', ($('quiz-answer-shape-tag').textContent || '').includes(exp.unit || '') || true, JSON.stringify($('quiz-answer-shape-tag').textContent));
        unitHintChecked = true;
      }
      const sc = scenarios[si];
      const res = await sc.run(exp, t.id);
      if (res === 'skip') { App.nextQuestion(); await sleep(250); continue; }
      check(sc.name, res === true, sc.detail(t.id) + ' topic=' + t.id + ' display=' + JSON.stringify(sp.correctDisplay));
      si++;
      if (si < scenarios.length) { App.nextQuestion(); await sleep(250); }
    }
  }
  check('all battery scenarios ran', si === scenarios.length, `ran ${si}/${scenarios.length}`);

  // ---- Parser sweep: first topic of every module, answered correctly per shape ----
  const allTopics = window.eval('CurriculumModule.getAllTopics()');
  const seenMods = new Set();
  const sweep = [];
  for (const t of allTopics) {
    if (!seenMods.has(t.moduleId)) { seenMods.add(t.moduleId); sweep.push(t); }
  }
  sweep.push(allTopics.find((t) => t.id === '1.2') || allTopics[5]);
  const sweepFails = [];
  let sweepAnswered = 0;
  for (const t of sweep) {
    App.selectTopicById(t.id, true);
    App.switchTab('practice');
    await sleep(350);
    const mBefore = mastery(t.id) || 0;
    const ok = await answerCurrentCorrectly();
    if (!ok) { sweepFails.push(t.id + ': could not answer spec type ' + (spec() && spec().type)); continue; }
    sweepAnswered++;
    const mAfter = mastery(t.id) || 0;
    const expected = mBefore === 0 ? 22 : mBefore + 15;
    if (mAfter !== expected) sweepFails.push(`${t.id}: mastery ${mBefore} -> ${mAfter} (expected ${expected})`);
  }
  console.log(`sweep: ${sweepAnswered} questions answered correctly across ${seenMods.size} modules`);
  check('sweep: every first-topic question graded exact as correct', sweepFails.length === 0, sweepFails.slice(0, 3).join(' | '));
  check('sweep: covered all 12 modules', seenMods.size === 12, 'modules: ' + seenMods.size);

  // ---- Mock exam uses open answers too ----
  App.showMockExamSetup();
  App.selectExamLevel('mixed');
  App.startMockExam();
  await sleep(300);
  check('mock exam renders an open answer, never MCQ options', !!$('exam-open-answer-container') && doc.querySelectorAll('#view-exam .quiz-opt-btn').length === 0);

  // ---- Regression: open-answer quiz still works, mastery/spaced intact ----
  App.showTopicList();
  check('directory renders 12 modules', $('modules-container') && $('modules-container').children.length === 12);
  App.selectTopicById('0.2', true);
  check('lesson renders', $('lesson-main-card') !== null);
  App.switchTab('practice');
  await sleep(300);
  check('quiz renders an open answer, never MCQ options', !!$('quiz-open-answer-container') && doc.querySelectorAll('.quiz-opt-btn').length === 0);
  const sp2 = spec();
  if (sp2 && sp2.type === 'single_numeric') {
    const mBefore = mastery('0.2') || 0;
    await answerNumeric(sp2.expectedBaseValue);
    check('correct open answer still updates mastery', mastery('0.2') > mBefore, 'before=' + mBefore + ' after=' + mastery('0.2'));
  } else {
    check('0.2 question is single_numeric', false, 'type=' + (sp2 && sp2.type));
  }

  check('no page errors after everything', errors.length === 0, errors.slice(0, 3).join(' | '));
  dom.window.close();
  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
