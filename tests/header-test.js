// Header tidy-up regression test: the directory hero card no longer carries
// Mock Exam / Spaced Learning buttons (they live in the header only), the
// header is a single non-wrapping line with a horizontally scrolling nav
// cluster, and the title keeps its truncation in both themes.
const { JSDOM, VirtualConsole } = require('jsdom');

let failures = [];
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (cond ? '' : ' :: ' + extra));
  if (!cond) failures.push(name);
}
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
  await new Promise((r) => setTimeout(r, 6000));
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
  const hasAll = (el, classes) => el && classes.every((c) => el.classList.contains(c));
  const HEADER_BTNS = ['btn-theme-toggle', 'btn-spaced-nav', 'btn-progress-nav', 'btn-mock-exam', 'btn-formulas-nav', 'btn-units-nav', 'btn-calculator-nav', 'btn-login'];

  // 1. The duplicate hero buttons are gone; Resume stays.
  check('hero Mock Exam button removed', $('dir-btn-exam') === null);
  check('hero Spaced Learning button removed', $('dir-btn-spaced') === null);
  check('Resume button still present', $('resume-btn') !== null);

  // 2. The nav cluster scrolls horizontally instead of wrapping.
  const nav = $('header-nav-scroll');
  check('nav cluster exists with id header-nav-scroll', nav !== null);
  check('nav cluster is a non-wrapping horizontal scroller',
    hasAll(nav, ['flex-nowrap', 'overflow-x-auto']));
  check('nav cluster has no wrapping', nav && !nav.classList.contains('flex-wrap'));
  HEADER_BTNS.forEach((id) => {
    check(`header button ${id} is nowrap + shrink-0`,
      hasAll($(id), ['whitespace-nowrap', 'shrink-0']), $(id) ? $(id).className : 'missing');
  });
  check('score pill is nowrap + shrink-0',
    hasAll($('header-score-pill'), ['whitespace-nowrap', 'shrink-0']));
  check('auth container is shrink-0',
    $('auth-container') && $('auth-container').classList.contains('shrink-0'));

  // 3. Title block truncates on one line.
  check('header title truncates on one line',
    hasAll($('header-title'), ['truncate', 'whitespace-nowrap']));
  check('header subtitle truncates on one line',
    hasAll($('header-subtitle'), ['truncate', 'whitespace-nowrap']));
  check('header title text unchanged', $('header-title').textContent === 'Engineering Maths Masterclass');
  check('header inner container does not wrap',
    doc.querySelector('#app-header > div').classList.contains('flex-nowrap'));

  // 4. Header buttons still open Mock Exam setup and Spaced Learning.
  $('btn-mock-exam').click();
  check('header Mock Exam button opens exam setup',
    !$('view-exam').classList.contains('hidden'));
  App.showTopicList();
  $('btn-spaced-nav').click();
  check('header Spaced Learning button opens spaced view',
    !$('view-spaced').classList.contains('hidden'));
  App.showTopicList();
  check('back on topic list after header navigation',
    !$('view-topic-list').classList.contains('hidden'));

  // 5. Theme toggle keeps the nowrap/truncate classes in both themes.
  App.toggleTheme();
  check('classic theme applied', doc.documentElement.dataset.theme === 'classic');
  check('title still truncates in classic theme',
    hasAll($('header-title'), ['truncate', 'whitespace-nowrap']));
  check('subtitle still truncates in classic theme',
    hasAll($('header-subtitle'), ['truncate', 'whitespace-nowrap']));
  HEADER_BTNS.forEach((id) => {
    check(`header button ${id} still nowrap + shrink-0 in classic theme`,
      hasAll($(id), ['whitespace-nowrap', 'shrink-0']), $(id) ? $(id).className : 'missing');
  });
  App.toggleTheme();
  check('light theme restored', doc.documentElement.dataset.theme === 'light');
  check('title still truncates after toggle back',
    hasAll($('header-title'), ['truncate', 'whitespace-nowrap']));
  HEADER_BTNS.forEach((id) => {
    check(`header button ${id} still nowrap + shrink-0 in light theme`,
      hasAll($(id), ['whitespace-nowrap', 'shrink-0']), $(id) ? $(id).className : 'missing');
  });

  // 6. Resume button still works.
  App.selectTopicById('0.1', true);
  check('lesson view opens', !$('view-lesson').classList.contains('hidden'));
  check('Resume button shown after visiting a lesson',
    !$('resume-btn').classList.contains('hidden'));
  App.showTopicList();
  $('resume-btn').click();
  check('Resume button reopens the lesson',
    !$('view-lesson').classList.contains('hidden'));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  if (failures.length) { console.error(`\n${failures.length} FAILURES`); process.exit(1); }
  console.log('\nheader-test: ALL CHECKS PASSED');
})();
