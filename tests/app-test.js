// Compact regression test: app still loads and works with the PWA index.html edits.
// Open-answer mode: the quiz renders one open-answer input (never MCQ options)
// and a correct typed answer updates mastery.
const { JSDOM, VirtualConsole } = require('jsdom');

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
  const BASE_URL = (process.env.TEST_BASE_URL || 'http://127.0.0.1:8765') + '/index.html';
  const dom = await JSDOM.fromURL(BASE_URL, {
    resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc
  });
  await new Promise((r) => setTimeout(r, 6000));
  const { window } = dom;
  const doc = window.document;
  const $ = (id) => doc.getElementById(id);
  const App = window.eval('App');
  const ls = (k) => window.localStorage.getItem(k);

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('App loaded', typeof App === 'object');
  check('directory renders 12 modules', $('modules-container') && $('modules-container').children.length === 12);
  check('manifest link present', !!doc.querySelector('link[rel="manifest"]'));
  check('theme-color meta present', !!doc.querySelector('meta[name="theme-color"]'));
  check('apple-touch-icon points at Lighting_Low', doc.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href') === './Lighting_Low.png');
  check('SW registration script present', [...doc.querySelectorAll('script')].some((s) => s.textContent.includes('serviceWorker.register')));
  check('Last Worked On badge present', $('modules-container').innerHTML.includes('Last Worked On'));
  check('default theme module', ls('eng_math_v4_theme') === 'module');

  App.selectTopicById('0.1', true);
  check('lesson renders', $('lesson-main-card') !== null);
  App.switchTab('practice');
  await new Promise((r) => setTimeout(r, 300));
  check('quiz renders an open answer, never MCQ options', !!$('quiz-open-answer-container') && doc.querySelectorAll('.quiz-opt-btn').length === 0);
  const spec = App.getCurrentAnswerSpec();
  check('0.1 question is multi-part', spec && spec.type === 'multi_numeric', spec ? spec.type : 'no spec');
  if (spec && spec.type === 'multi_numeric') {
    spec.parts.forEach((pt, idx) => { $('quiz-ans-part-' + idx).value = String(pt.expectedBaseValue); });
    App.submitOpenAnswer();
    await new Promise((r) => setTimeout(r, 200));
    const stats = JSON.parse(ls('eng_math_v4_topicStats') || '{}')['0.1'];
    check('correct -> mastery 22', stats && stats.mastery === 22, JSON.stringify(stats));
  }

  App.showSpacedLearning();
  App.startSpacedSession();
  await new Promise((r) => setTimeout(r, 300));
  check('spaced session keeps top bar hidden', $('lesson-top-bar').classList.contains('hidden'));
  dom.window.close();

  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
