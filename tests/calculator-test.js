// Fullscreen Calculator Drawer test: the header button opens a drawer with
// digits, + − × ÷, brackets, powers, square root, %, π, decimal point,
// backspace and clear; it evaluates with the grading parser (no eval);
// "Insert result" puts the answer into the open answer box (mathfield or
// plain fallback input); opening/closing never wipes scratchpad strokes,
// draft answers or exam state; it works in both themes.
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
  const getAnswer = (id) => {
    const el = $(id);
    if (!el) return null;
    if (el.tagName.toLowerCase() === 'math-field') {
      try { return el.getValue('latex'); } catch (_) { return el.value; }
    }
    return el.value;
  };
  const Calc = App.CalculatorModule;

  check('App loaded', !!App);
  check('CalculatorModule exposed on App', !!Calc && typeof Calc.open === 'function');
  check('App.openCalculator exposed', typeof App.openCalculator === 'function');
  check('header has no calculator button (it is contextual now)', !$('btn-calculator-nav'));
  check('calculator script tag present', [...doc.querySelectorAll('script')].some((s) => (s.src || '').includes('calculator.js?v=1')));

  // ---- unit: evaluate (same parser as grading) ----
  check('evaluate 2+3x4 = 14', Calc.evaluate('2+3×4') === 14, String(Calc.evaluate('2+3×4')));
  check('evaluate (2+3)x4 = 20', Calc.evaluate('(2+3)×4') === 20);
  check('evaluate 2^3 = 8', Calc.evaluate('2^3') === 8);
  check('evaluate sqrt9 = 3', Calc.evaluate('√9') === 3);
  check('evaluate sqrt(16) = 4', Calc.evaluate('√(16)') === 4);
  check('evaluate 50% = 0.5', Calc.evaluate('50%') === 0.5);
  check('evaluate pi ~ 3.14159265', Math.abs(Calc.evaluate('π') - Math.PI) < 1e-9);
  check('evaluate 1/2 = 0.5', Calc.evaluate('1/2') === 0.5);
  check('evaluate 10^-3 = 0.001', Calc.evaluate('10^-3') === 0.001);
  check('evaluate 2pi = 2pi', Math.abs(Calc.evaluate('2π') - 2 * Math.PI) < 1e-9);
  check('evaluate incomplete 2+ returns null', Calc.evaluate('2+') === null);
  check('evaluate empty returns null', Calc.evaluate('') === null);
  check('evaluate 1/0 returns null', Calc.evaluate('1/0') === null);

  // ---- unit: formatResult ----
  check('formatResult 0.1+0.2 = 0.3', Calc.formatResult(0.1 + 0.2) === '0.3', Calc.formatResult(0.1 + 0.2));
  check('formatResult 42 = 42', Calc.formatResult(42) === '42');
  check('formatResult null = null', Calc.formatResult(null) === null);
  check('formatResult 1/3 trims to 10 sig figs', Calc.formatResult(1 / 3) === '0.3333333333', Calc.formatResult(1 / 3));

  // ---- unit: key presses ----
  Calc.setExpression('');
  Calc.pressKey('digit', '2'); Calc.pressKey('op', '+'); Calc.pressKey('digit', '3');
  check('key presses build 2+3', Calc.getExpression() === '2+3', Calc.getExpression());
  check('live result of 2+3 is 5', Calc.liveResult() === 5);
  Calc.pressKey('equals');
  check('equals replaces expression with result', Calc.getExpression() === '5', Calc.getExpression());
  Calc.setExpression('2');
  Calc.pressKey('op', '+'); Calc.pressKey('op', '×');
  check('second operator replaces the first', Calc.getExpression() === '2×', Calc.getExpression());
  Calc.setExpression('2');
  Calc.pressKey('op', '+'); Calc.pressKey('op', '−');
  check('minus after operator becomes a negative sign', Calc.getExpression() === '2+−', Calc.getExpression());
  Calc.setExpression('');
  Calc.pressKey('dot'); Calc.pressKey('digit', '5'); Calc.pressKey('dot');
  check('dot starts 0. and a second dot is ignored', Calc.getExpression() === '0.5', Calc.getExpression());
  Calc.setExpression('12');
  Calc.pressKey('backspace');
  check('backspace removes last character', Calc.getExpression() === '1', Calc.getExpression());
  Calc.pressKey('clear');
  check('clear empties the expression', Calc.getExpression() === '');
  Calc.setExpression('(2+3');
  Calc.pressKey('close');
  check('close bracket appends when one is open', Calc.getExpression() === '(2+3)', Calc.getExpression());
  Calc.pressKey('close');
  check('close bracket ignored when none open', Calc.getExpression() === '(2+3)', Calc.getExpression());
  Calc.setExpression('9');
  Calc.pressKey('power2');
  check('x-squared appends ^2', Calc.getExpression() === '9^2', Calc.getExpression());
  check('9^2 evaluates to 81', Calc.liveResult() === 81);
  Calc.setExpression('2+');
  Calc.pressKey('equals');
  check('equals on incomplete sum keeps expression and flags it', Calc.getExpression() === '2+');
  Calc.setExpression('');

  // ---- drawer opens/closes; no answer box open -> insert disabled ----
  check('drawer closed initially', !Calc.isOpen() && !$('calculator-drawer'));
  App.openCalculator();
  await sleep(200);
  check('drawer opens', Calc.isOpen() && !!$('calculator-drawer'));
  check('drawer has 25 keys', doc.querySelectorAll('#calculator-drawer [data-calc-key]').length === 25, String(doc.querySelectorAll('#calculator-drawer [data-calc-key]').length));
  check('drawer shows expression and result areas', !!$('calc-expr') && !!$('calc-result'));
  check('insert disabled with no answer box open', $('calc-insert') && $('calc-insert').disabled === true);
  check('insert hint explains no answer box is open', $('calc-hint') && /No answer box is open/.test($('calc-hint').textContent), $('calc-hint') ? $('calc-hint').textContent : '');
  check('insertResult returns false with no answer box', Calc.insertResult() === false);

  // ---- scratchpad strokes survive open/close ----
  const Scratchpad = window.eval('Scratchpad');
  const strokes = [{ tool: 'pen', color: '#ffffff', points: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }];
  Scratchpad.setStrokes(strokes);
  check('scratchpad strokes set', Scratchpad.getStrokes().length === 1);
  App.closeCalculator();
  await sleep(150);
  check('drawer closes', !Calc.isOpen() && !$('calculator-drawer'));
  check('scratchpad strokes survive drawer open/close', JSON.stringify(Scratchpad.getStrokes()) === JSON.stringify(strokes), JSON.stringify(Scratchpad.getStrokes()));
  // Expression survives closing and reopening too.
  App.openCalculator();
  await sleep(150);
  Calc.setExpression('7×8');
  App.closeCalculator();
  await sleep(100);
  App.openCalculator();
  await sleep(150);
  check('expression survives close and reopen', Calc.getExpression() === '7×8', Calc.getExpression());
  check('reopened drawer shows the live result', $('calc-result') && $('calc-result').textContent.includes('56'), $('calc-result') ? $('calc-result').textContent : '');
  App.closeCalculator();
  await sleep(100);

  // ---- insert into a practice answer field (mathfield) ----
  App.selectTopicById('0.2', true);
  await sleep(1200);
  let spec = App.getCurrentAnswerSpec();
  check('practice spec is single_numeric', spec && spec.type === 'single_numeric', spec ? spec.type : 'no spec');
  check('calculator button appears beside the practice answer', !!$('quiz-ans-calc-btn'));
  if (spec && spec.type === 'single_numeric') {
    setAnswer('quiz-ans-val', '12');
    App.openCalculator();
    await sleep(200);
    check('insert enabled once a question is open', $('calc-insert') && $('calc-insert').disabled === false);
    Calc.setExpression('2+3');
    await sleep(100);
    check('drawer result shows = 5', $('calc-result') && $('calc-result').textContent.includes('= 5'), $('calc-result') ? $('calc-result').textContent : '');
    const inserted = Calc.insertResult();
    await sleep(200);
    check('insertResult returns true', inserted === true);
    check('insert puts 5 into the practice field', getAnswer('quiz-ans-val') === '5', String(getAnswer('quiz-ans-val')));
    check('drawer closes after insert', !Calc.isOpen() && !$('calculator-drawer'));
    // Draft answer survives a drawer open/close without inserting.
    setAnswer('quiz-ans-val', '99');
    App.openCalculator();
    await sleep(150);
    App.closeCalculator();
    await sleep(150);
    check('draft answer survives drawer open/close', getAnswer('quiz-ans-val') === '99', String(getAnswer('quiz-ans-val')));
  }

  // ---- fallback input path: MathInputComponent.setLatex on a plain input ----
  const fbInput = doc.createElement('input');
  fbInput.type = 'text';
  fbInput.id = 'calc-fallback-probe';
  doc.body.appendChild(fbInput);
  const MIC = window.EngMaths.MathInputComponent;
  MIC.setLatex(fbInput, '3.14');
  check('setLatex writes to a plain fallback input', fbInput.value === '3.14', fbInput.value);
  fbInput.remove();

  // ---- both themes ----
  App.openCalculator();
  await sleep(150);
  const panelLight = doc.querySelector('#calculator-drawer > div');
  check('drawer uses light theme classes', panelLight && panelLight.className.includes('bg-white'), panelLight ? panelLight.className : '');
  check('answer-bar calculator button has light classes', $('quiz-ans-calc-btn') && $('quiz-ans-calc-btn').className.includes('bg-teal-50'), $('quiz-ans-calc-btn') ? $('quiz-ans-calc-btn').className : 'missing');
  App.toggleTheme();
  await sleep(400);
  check('drawer stays open across a theme toggle', Calc.isOpen() && !!$('calculator-drawer'));
  const panelDark = doc.querySelector('#calculator-drawer > div');
  check('drawer re-themes to classic dark', panelDark && panelDark.className.includes('bg-[#1b2637]'), panelDark ? panelDark.className : '');
  check('answer-bar calculator button re-themes to dark', $('quiz-ans-calc-btn') && $('quiz-ans-calc-btn').className.includes('text-teal-200'), $('quiz-ans-calc-btn') ? $('quiz-ans-calc-btn').className : 'missing');
  // Expression survives the theme toggle rebuild.
  check('expression survives theme toggle', Calc.getExpression() === '2+3', Calc.getExpression());
  App.closeCalculator();
  await sleep(100);
  App.toggleTheme();
  await sleep(400);

  // ---- exam: state and draft survive; insert works in the exam ----
  App.showMockExamSetup();
  App.selectExamLevel('mixed');
  App.startMockExam();
  await sleep(600);
  check('exam is active', window.EngMaths.shared.examState.active === true);
  check('calculator button appears beside the exam answer and is not locked', $('exam-ans-calc-btn') && !$('exam-ans-calc-btn').classList.contains('opacity-50'), $('exam-ans-calc-btn') ? $('exam-ans-calc-btn').className : 'missing');
  spec = App.getCurrentAnswerSpec();
  const examIndexBefore = window.EngMaths.shared.examState.currentIndex;
  const examFieldIds = ['exam-ans-val', 'exam-ans-part-0', 'exam-ans-mag', 'exam-ans-text'];
  const examFieldId = examFieldIds.find((id) => $(id));
  if (examFieldId) {
    setAnswer(examFieldId, '1');
    App.openCalculator();
    await sleep(200);
    check('drawer opens during the exam', Calc.isOpen());
    Calc.setExpression('6×7');
    const examInserted = Calc.insertResult();
    await sleep(200);
    check('insert works in the exam', examInserted === true, 'inserted=' + examInserted);
    check('insert puts 42 into the exam field', getAnswer(examFieldId) === '42', String(getAnswer(examFieldId)));
    check('exam still active after insert', window.EngMaths.shared.examState.active === true);
    check('exam question index unchanged by the drawer', window.EngMaths.shared.examState.currentIndex === examIndexBefore);
    // Open/close without inserting leaves the draft alone.
    App.openCalculator();
    await sleep(150);
    App.closeCalculator();
    await sleep(150);
    check('exam draft survives drawer open/close', getAnswer(examFieldId) === '42', String(getAnswer(examFieldId)));
  } else {
    check('exam first question has an answer field', false, 'spec type=' + (spec && spec.type));
  }
  window.confirm = () => true;
  App.abandonExamToDirectory();
  await sleep(300);

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  dom.window.close();

  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
