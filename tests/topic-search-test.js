// Topic Search test: a search box at the top of the home/topic-list view
// filters the visible topic cards live as the user types (title or module
// name, case-insensitive, partial words). Tapping a result opens that lesson.
// No matches shows a plain-English message; clearing restores the full list.
// The level filter, Last Worked On highlight and mastery bars keep working.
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

  const CurriculumModule = window.eval('CurriculumModule');
  const allTopics = CurriculumModule.getAllTopics();
  const topicCards = () => [...doc.querySelectorAll('#modules-container h4')];
  const topicTitles = () => topicCards().map((h) => h.textContent);
  const moduleHeadings = () => [...doc.querySelectorAll('#modules-container h3')].map((h) => h.textContent);
  const typeSearch = (value) => {
    const input = $('topic-search-input');
    input.value = value;
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  };
  const expectedCount = (query) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return allTopics.length;
    return allTopics.filter((t) => words.every((w) => t.title.toLowerCase().includes(w) || t.moduleTitle.toLowerCase().includes(w))).length;
  };

  check('App loaded', !!App);
  check('search input exists', !!$('topic-search-input'));
  check('search clear button exists and starts hidden', !!$('topic-search-clear') && $('topic-search-clear').classList.contains('hidden'));
  check('App.setSearchQuery exposed', typeof App.setSearchQuery === 'function');
  check('App.clearSearch exposed', typeof App.clearSearch === 'function');
  check('full list shows all topics', topicCards().length === allTopics.length, `got ${topicCards().length}, expected ${allTopics.length}`);
  check('full list shows 12 modules', moduleHeadings().length === 12, `got ${moduleHeadings().length}`);

  // ---- topic word (via module name): "algebra" matches Module 1's 3 topics ----
  typeSearch('algebra');
  check('search "algebra" shows 3 topics', topicCards().length === 3, `got ${topicCards().length}`);
  check('search "algebra" shows only Module 1', moduleHeadings().length === 1 && moduleHeadings()[0].includes('Algebra'), JSON.stringify(moduleHeadings()));
  check('search "algebra" shows matching count label', doc.getElementById('modules-container').textContent.includes('3 of 3 lessons matching'));
  check('clear button appears while searching', !$('topic-search-clear').classList.contains('hidden'));

  // ---- case-insensitivity and partial words ----
  typeSearch('ALGEBRA');
  check('search "ALGEBRA" matches the same 3 topics', topicCards().length === 3, `got ${topicCards().length}`);
  typeSearch('algeb');
  check('search "algeb" (partial word) matches 3 topics', topicCards().length === 3, `got ${topicCards().length}`);

  // ---- topic word in the title: "matrix" matches 6.1 ----
  typeSearch('matrix');
  check('search "matrix" finds 6.1', topicTitles().some((t) => t.includes('Matrix')), JSON.stringify(topicTitles()));
  check('search "matrix" count matches the rule', topicCards().length === expectedCount('matrix'), `got ${topicCards().length}, expected ${expectedCount('matrix')}`);

  // ---- "circuit" matches titles containing it, not 0.1 ----
  typeSearch('circuit');
  check('search "circuit" finds 1.2', topicTitles().some((t) => t.includes('Circuit')), JSON.stringify(topicTitles()));
  check('search "circuit" excludes 0.1', !topicTitles().some((t) => t.includes('Electrical Base Units')), JSON.stringify(topicTitles()));
  check('search "circuit" count matches the rule', topicCards().length === expectedCount('circuit'), `got ${topicCards().length}, expected ${expectedCount('circuit')}`);

  // ---- multi-word: every word must match ----
  typeSearch('quadratic power');
  check('search "quadratic power" finds 1.3', topicTitles().some((t) => t.includes('Quadratic')), JSON.stringify(topicTitles()));
  typeSearch('quadratic circuits');
  check('search "quadratic circuits" has no matches', topicCards().length === 0 && doc.getElementById('modules-container').textContent.includes('No lessons found'), `got ${topicCards().length}`);

  // ---- no-results message ----
  typeSearch('zzzzqq');
  const noRes = doc.getElementById('modules-container').textContent;
  check('no-results message names the query', noRes.includes('No lessons found for "zzzzqq"'), noRes.slice(0, 120));
  check('no-results message suggests trying fewer words', noRes.includes('Try fewer words or a different spelling'));
  check('no-results offers Show all lessons button', !!doc.querySelector('#modules-container button[onclick="App.clearSearch()"]'));

  // ---- clearing restores the full list ----
  $('topic-search-clear').click();
  check('clear button restores all topics', topicCards().length === allTopics.length, `got ${topicCards().length}`);
  check('clear button hides again after clearing', $('topic-search-clear').classList.contains('hidden'));
  check('search input is empty after clearing', $('topic-search-input').value === '');
  typeSearch('matrix');
  App.clearSearch();
  check('App.clearSearch() restores all topics', topicCards().length === allTopics.length, `got ${topicCards().length}`);

  // ---- level filter still applies on top of the search ----
  typeSearch('algebra');
  App.filterCurriculum('L4');
  check('search "algebra" + L4 filter has no matches', topicCards().length === 0 && doc.getElementById('modules-container').textContent.includes('No lessons found'));
  App.filterCurriculum('all');
  check('back to All restores the 3 algebra topics', topicCards().length === 3, `got ${topicCards().length}`);
  App.clearSearch();

  // ---- clicking a result opens that lesson ----
  typeSearch('matrix');
  const card61 = [...doc.querySelectorAll('#modules-container [onclick*="selectTopicById"]')].find((el) => el.getAttribute('onclick').includes("'6.1'"));
  check('result card for 6.1 exists', !!card61);
  card61.click();
  await sleep(500);
  check('clicking result opens the lesson view', !$('view-lesson').classList.contains('hidden'));
  check('opened lesson is 6.1', doc.getElementById('lesson-content').textContent.includes('6.1'), doc.getElementById('lesson-content').textContent.slice(0, 120));
  App.showTopicList();
  await sleep(300);
  check('back on the list, search query is preserved', $('topic-search-input').value === 'matrix' && topicCards().length === expectedCount('matrix'));
  App.clearSearch();

  // ---- Last Worked On highlight and mastery bars survive filtering ----
  App.selectTopicById('6.1', true);
  await sleep(300);
  App.showTopicList();
  await sleep(300);
  check('Last Worked On badge present after opening a lesson', doc.getElementById('modules-container').textContent.includes('Last Worked On'));
  typeSearch('algebra');
  check('mastery bars still render while filtering', [...doc.querySelectorAll('#modules-container [class*="mastery"], #modules-container .w-full')].length > 0 || doc.getElementById('modules-container').textContent.includes('%'));
  App.clearSearch();
  check('Last Worked On badge still present after search + clear', doc.getElementById('modules-container').textContent.includes('Last Worked On'));
  check('mastery percentages still render after search + clear', doc.getElementById('modules-container').textContent.includes('%'));

  // ---- both themes ----
  check('search input is light-themed by default', $('topic-search-input').className.includes('bg-slate-50'));
  App.toggleTheme();
  await sleep(300);
  check('search input follows the dark theme', $('topic-search-input').className.includes('bg-slate-900'), $('topic-search-input').className);
  typeSearch('matrix');
  check('search works in the dark theme', topicCards().length === expectedCount('matrix'), `got ${topicCards().length}`);
  check('no-results message renders in the dark theme', (() => { typeSearch('zzzzqq'); return doc.getElementById('modules-container').textContent.includes('No lessons found'); })());
  App.clearSearch();
  App.toggleTheme();
  await sleep(300);
  check('search input returns to the light theme', $('topic-search-input').className.includes('bg-slate-50'));

  // ---- query is escaped, not injected as HTML ----
  typeSearch('<img src=x onerror=alert(1)>');
  check('search query is escaped in the no-results message', !doc.querySelector('#modules-container img') && doc.getElementById('modules-container').textContent.includes('<img src=x'), doc.getElementById('modules-container').textContent.slice(0, 160));
  App.clearSearch();

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
