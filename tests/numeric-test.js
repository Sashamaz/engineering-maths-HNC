// Feature 3 test: Free-Text Numeric Entry (Exam Input Mode).
// Cross-checks Gemini's parseEngineeringValue with an independent parser
// against REAL generated questions, plus tolerance / prefix / fallback / reset.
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
  const ls = (k) => window.localStorage.getItem(k);
  window.confirm = () => true;
  window.scrollTo = () => {};
  const mastery = (tid) => (JSON.parse(ls('eng_math_v4_topicStats') || '{}')[tid] || {}).mastery;
  const correctOptText = () => {
    const btns = [...doc.querySelectorAll('#quiz-options .quiz-opt-btn')];
    const c = btns.find((b) => (b.getAttribute('onclick') || '').includes('checkAnswer(true'));
    if (!c) return null;
    const ann = c.querySelector('annotation');
    return (ann ? ann.textContent : c.textContent).trim();
  };
  const quizState = () => {
    const badgeShown = !$('exam-input-fallback-badge').classList.contains('hidden');
    const optsHidden = $('quiz-options').classList.contains('hidden');
    const numShown = !$('quiz-numeric-entry').classList.contains('hidden');
    if (badgeShown && !optsHidden) return 'fallback';
    if (numShown && optsHidden) return 'numeric';
    return 'mcq';
  };
  const answerMCQCorrect = async () => {
    const btns = [...doc.querySelectorAll('#quiz-options .quiz-opt-btn')];
    const c = btns.find((b) => (b.getAttribute('onclick') || '').includes('checkAnswer(true'));
    if (c) { c.click(); await sleep(200); }
  };
  const answerNumeric = async (value, prefix = '1') => {
    $('quiz-numeric-input').value = String(value);
    $('quiz-prefix-select').value = prefix;
    $('btn-submit-numeric').click();
    await sleep(250);
  };
  const explanationVisible = () => !$('quiz-explanation').classList.contains('hidden');

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('Exam Input toggle exists', !!$('btn-exam-input-toggle'));
  check('numeric entry hidden by default', $('quiz-numeric-entry').classList.contains('hidden'));

  // ---- Scenario battery: walk topics until each scenario has run on a
  // NUMERIC question (many questions are multi-part and correctly fall back).
  App.toggleExamInputMode; // (no-op, keeps linter quiet)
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
        $('quiz-numeric-input').value = '';
        $('btn-submit-numeric').click();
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
    if ($('exam-input-toggle-state').innerText !== 'ON') { App.toggleExamInputMode(); await sleep(150); }
    for (let qi = 0; qi < 10 && si < scenarios.length; qi++) {
      const st = quizState();
      if (st === 'fallback') { await answerMCQCorrect(); App.nextQuestion(); await sleep(250); continue; }
      if (st !== 'numeric') { check('question state is numeric or fallback', false, 'state=' + st); break outer; }
      const optText = correctOptText();
      const exp = myParse(optText);
      if (!exp) { check('numeric question parses with independent parser', false, 'topic ' + t.id + ' option was: ' + JSON.stringify(optText)); break outer; }
      if (!unitHintChecked) {
        check('unit hint shows expected base unit', ($('quiz-expected-unit-hint').innerText || '').includes(exp.unit || ''), JSON.stringify($('quiz-expected-unit-hint').innerText));
        unitHintChecked = true;
      }
      const sc = scenarios[si];
      const res = await sc.run(exp, t.id);
      if (res === 'skip') { App.nextQuestion(); await sleep(250); continue; }
      check(sc.name, res === true, sc.detail(t.id) + ' topic=' + t.id + ' option=' + JSON.stringify(optText));
      si++;
      if (si < scenarios.length) { App.nextQuestion(); await sleep(250); }
    }
  }
  check('toggle ON: state reads ON', $('exam-input-toggle-state').innerText === 'ON' || si === scenarios.length);
  check('all battery scenarios ran', si === scenarios.length, `ran ${si}/${scenarios.length}`);

  // Toggle OFF mid-round -> MCQ returns
  App.toggleExamInputMode();
  await sleep(200);
  check('toggle OFF: options back, numeric hidden', !$('quiz-options').classList.contains('hidden') && $('quiz-numeric-entry').classList.contains('hidden'));

  // ---- Toggle resets on a new round ----
  App.selectTopicById('0.2', true);
  App.switchTab('practice');
  await sleep(400);
  check('new round resets toggle to OFF', $('exam-input-toggle-state').innerText === 'OFF');

  // ---- Parser sweep: first topic of every module + extras ----
  const allTopics = window.eval('CurriculumModule.getAllTopics()');
  const seenMods = new Set();
  const sweep = [];
  for (const t of allTopics) {
    if (!seenMods.has(t.moduleId)) { seenMods.add(t.moduleId); sweep.push(t); }
  }
  sweep.push(allTopics.find((t) => t.id === '1.2') || allTopics[5]);
  let numericCount = 0, fallbackCount = 0, exactOk = 0;
  const sweepFails = [];
  for (const t of sweep) {
    App.selectTopicById(t.id, true);
    App.switchTab('practice');
    await sleep(350);
    App.toggleExamInputMode();
    await sleep(150);
    const badgeShown = !$('exam-input-fallback-badge').classList.contains('hidden');
    const optsHidden = $('quiz-options').classList.contains('hidden');
    if (badgeShown && !optsHidden) {
      fallbackCount++;
      // Fallback still answers by MCQ
      const btns = [...doc.querySelectorAll('#quiz-options .quiz-opt-btn')];
      const c = btns.find((b) => (b.getAttribute('onclick') || '').includes('checkAnswer(true'));
      if (c) { c.click(); await sleep(200); }
      continue;
    }
    numericCount++;
    const o = correctOptText();
    const e = myParse(o);
    if (!e) { sweepFails.push(t.id + ': my parser failed on ' + JSON.stringify(o)); continue; }
    const mBefore = mastery(t.id) || 0;
    await answerNumeric(e.base);
    if (mastery(t.id) === 22 && mBefore === 0) exactOk++;
    else sweepFails.push(`${t.id}: mastery ${mBefore} -> ${mastery(t.id)} (expected 0 -> 22), option=${JSON.stringify(o)}`);
    App.toggleExamInputMode(); // back OFF for the next round's reset check
    await sleep(100);
  }
  console.log(`sweep: ${numericCount} numeric, ${fallbackCount} fallback, ${exactOk} exact-correct`);
  check('sweep: every numeric question graded exact as correct', sweepFails.length === 0, sweepFails.slice(0, 3).join(' | '));
  check('sweep: covered all 12 modules', seenMods.size === 12, 'modules: ' + seenMods.size);

  // ---- Non-numeric fallback topic (complex / polar / vector) ----
  const nonNum = allTopics.find((t) => /complex|polar|rectangular|phasor|vector/i.test(t.title));
  if (nonNum) {
    App.selectTopicById(nonNum.id, true);
    App.switchTab('practice');
    await sleep(350);
    App.toggleExamInputMode();
    await sleep(150);
    const badgeShown = !$('exam-input-fallback-badge').classList.contains('hidden');
    const optsHidden = $('quiz-options').classList.contains('hidden');
    check('non-numeric topic falls back to MCQ (badge + options visible)', badgeShown && !optsHidden, 'topic: ' + nonNum.title + ' | option: ' + JSON.stringify(correctOptText()));
    check('fallback shows a plain explanation, input row hidden', !$('quiz-numeric-fallback').classList.contains('hidden') && $('quiz-numeric-input-row').classList.contains('hidden') && !$('quiz-numeric-entry').classList.contains('hidden'), 'fallback div hidden? ' + $('quiz-numeric-fallback').classList.contains('hidden'));
  } else {
    check('non-numeric topic found for fallback test', false, 'no complex/polar topic in curriculum');
  }

  // ---- Mock exam untouched by Exam Input ----
  App.showMockExamSetup();
  App.selectExamLevel('mixed');
  App.startMockExam();
  await sleep(300);
  check('mock exam has no numeric entry UI', !$('view-exam').querySelector('#quiz-numeric-entry'));
  check('mock exam still renders MCQ options', $('exam-options') && $('exam-options').querySelectorAll('button').length === 4);

  // ---- Regression: MCQ still works, mastery/spaced intact ----
  App.showTopicList();
  check('directory renders 12 modules', $('modules-container') && $('modules-container').children.length === 12);
  App.selectTopicById('0.1', true);
  check('lesson renders', $('lesson-main-card') !== null);
  App.switchTab('practice');
  await sleep(300);
  check('quiz renders 4 options', doc.querySelectorAll('.quiz-opt-btn').length === 4);
  [...doc.querySelectorAll('.quiz-opt-btn')].find((b) => (b.getAttribute('onclick') || '').includes('checkAnswer(true')).click();
  await sleep(200);
  check('MCQ correct still updates mastery', mastery('0.1') >= 22);

  check('no page errors after everything', errors.length === 0, errors.slice(0, 3).join(' | '));
  dom.window.close();
  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
