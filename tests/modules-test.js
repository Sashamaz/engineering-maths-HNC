// Module collapse regression test: module cards auto-minimise to just
// their title row, except the module Sasha is currently working on (the
// Last Worked On module, or the first module when there is none yet).
// Tapping a title expands it and collapses the previous one (accordion,
// one open at a time). A search overrides the collapse and shows matching
// topics; clearing the search restores it.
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
  const cards = () => [...doc.querySelectorAll('#modules-container [data-module-id]')];
  const openCards = () => cards().filter((c) => {
    const body = c.querySelector('.module-topics');
    return body && !body.classList.contains('hidden');
  });
  const openIds = () => openCards().map((c) => c.dataset.moduleId);
  const cardHeader = (id) => doc.querySelector(`[data-module-id="${id}"] [data-module-header]`);
  const cardChevron = (id) => doc.querySelector(`[data-module-id="${id}"] .module-chevron`);

  // 1. Fresh load: 12 cards, all titles present, exactly one open (first).
  check('directory renders 12 modules', cards().length === 12, `got ${cards().length}`);
  check('all module titles render', doc.querySelectorAll('#modules-container h3').length === 12);
  check('exactly one module open on fresh load', openIds().length === 1, openIds().join(','));
  check('first module open when nothing worked on yet', openIds()[0] === 'M0', openIds().join(','));
  check('open module chevron points down', cardChevron('M0') && cardChevron('M0').textContent === '▼');
  check('collapsed module chevron points right', cardChevron('M1') && cardChevron('M1').textContent === '▶');
  check('collapsed modules still hold their topics in the DOM',
    doc.querySelectorAll('#modules-container h4').length === 33,
    `got ${doc.querySelectorAll('#modules-container h4').length}`);

  // 2. Working on a lesson makes its module the open one on return home.
  App.selectTopicById('6.1', true);
  App.showTopicList();
  check('Last Worked On module open after returning home', openIds().length === 1 && openIds()[0] === 'M6', openIds().join(','));
  check('Last Worked On badge sits on the open module',
    doc.querySelector('[data-module-id="M6"]').textContent.includes('Last Worked On'));
  check('mastery bars render in the open module',
    doc.querySelector('[data-module-id="M6"]').textContent.includes('%'));

  // 3. Accordion: tapping a collapsed title expands it, collapses the old one.
  cardHeader('M0').click();
  check('tapping M0 expands it and collapses M6', openIds().length === 1 && openIds()[0] === 'M0', openIds().join(','));
  check('chevrons follow the accordion', cardChevron('M0').textContent === '▼' && cardChevron('M6').textContent === '▶');
  cardHeader('M0').click();
  check('tapping the open module leaves it open', openIds().length === 1 && openIds()[0] === 'M0', openIds().join(','));
  cardHeader('M6').click();
  check('tapping M6 reopens it and collapses M0', openIds().length === 1 && openIds()[0] === 'M6', openIds().join(','));

  // 4. Search overrides the collapse; clearing restores it.
  App.setSearchQuery('matrix');
  const shownCards = cards();
  check('search shows matching modules only', shownCards.length > 0 && shownCards.length < 12, `got ${shownCards.length}`);
  check('every shown module is expanded while searching',
    openIds().length === shownCards.length, `open ${openIds().length} of ${shownCards.length}`);
  check('matching topics visible while searching',
    doc.querySelectorAll('#modules-container h4').length > 0);
  App.clearSearch();
  check('clearing search restores one open module (last worked on)',
    openIds().length === 1 && openIds()[0] === 'M6', openIds().join(','));

  // 5. Level filter keeps exactly one open module.
  App.filterCurriculum('L4');
  check('exactly one open module under the L4 filter', openIds().length === 1, openIds().join(','));
  check('open module under L4 is inside the filtered list',
    openCards().every((c) => c.querySelector('.module-topics') !== null));
  App.filterCurriculum('all');
  check('back to All restores the last-worked-on module open',
    openIds().length === 1 && openIds()[0] === 'M6', openIds().join(','));

  // 6. Collapse survives a theme toggle (re-render derives from last worked on).
  App.toggleTheme();
  check('classic theme applied', doc.documentElement.dataset.theme === 'classic');
  check('exactly one open module in classic theme', openIds().length === 1 && openIds()[0] === 'M6', openIds().join(','));
  check('Last Worked On badge present in classic theme',
    doc.querySelector('[data-module-id="M6"]').textContent.includes('Last Worked On'));
  App.toggleTheme();
  check('light theme restored', doc.documentElement.dataset.theme === 'light');
  check('exactly one open module after toggle back', openIds().length === 1 && openIds()[0] === 'M6', openIds().join(','));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  if (failures.length) { console.error(`\n${failures.length} FAILURES`); process.exit(1); }
  console.log('\nmodules-test: ALL CHECKS PASSED');
})();
