// Header burger-menu regression test: the directory hero card no longer
// carries Mock Exam / Spaced Learning buttons, the header keeps only the
// theme toggle, score pill, burger button and sign-in visible (the five
// secondary actions live in the dropdown), the header calculator button
// is gone (the calculator is contextual now), and the title still
// truncates on one line in both themes.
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
  const MENU_ITEMS = ['btn-spaced-nav', 'btn-progress-nav', 'btn-mock-exam', 'btn-formulas-nav', 'btn-units-nav'];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // 1. The duplicate hero buttons are gone; Resume stays.
  check('hero Mock Exam button removed', $('dir-btn-exam') === null);
  check('hero Spaced Learning button removed', $('dir-btn-spaced') === null);
  check('Resume button still present', $('resume-btn') !== null);

  // 2. The scrolling nav is gone; the burger menu holds the five items.
  check('scrolling nav cluster removed', $('header-nav-scroll') === null);
  check('header calculator button removed', $('btn-calculator-nav') === null);
  const burger = $('btn-nav-menu');
  check('burger button exists', burger !== null);
  check('burger has menu aria attributes',
    burger && burger.getAttribute('aria-controls') === 'nav-menu' && burger.getAttribute('aria-expanded') === 'false',
    burger ? burger.outerHTML.slice(0, 200) : 'missing');
  check('burger shows the three-line symbol', burger && burger.textContent.includes('☰'));
  const menu = $('nav-menu');
  check('dropdown menu exists and starts hidden', menu !== null && menu.classList.contains('hidden'));
  MENU_ITEMS.forEach((id) => {
    check(`menu item ${id} lives inside the dropdown`,
      $(id) !== null && menu.contains($(id)), $(id) ? 'outside the menu' : 'missing');
    check(`menu item ${id} is a full-width row`,
      hasAll($(id), ['w-full']), $(id) ? $(id).className : 'missing');
  });
  check('theme toggle is outside the menu (always visible)',
    $('btn-theme-toggle') !== null && !menu.contains($('btn-theme-toggle')));
  check('score pill is outside the menu (always visible)',
    $('header-score-pill') !== null && !menu.contains($('header-score-pill')));
  check('sign-in is outside the menu (always visible)',
    $('btn-login') !== null && !menu.contains($('btn-login')) && $('auth-container') !== null && !menu.contains($('auth-container')));
  check('theme toggle is nowrap + shrink-0',
    hasAll($('btn-theme-toggle'), ['whitespace-nowrap', 'shrink-0']));
  check('score pill is nowrap + shrink-0',
    hasAll($('header-score-pill'), ['whitespace-nowrap', 'shrink-0']));

  // 3. Title block truncates on one line.
  check('header title truncates on one line',
    hasAll($('header-title'), ['truncate', 'whitespace-nowrap']));
  check('header subtitle truncates on one line',
    hasAll($('header-subtitle'), ['truncate', 'whitespace-nowrap']));
  check('header title text unchanged', $('header-title').textContent === 'Engineering Maths Masterclass');
  check('header inner container does not wrap',
    doc.querySelector('#app-header > div').classList.contains('flex-nowrap'));

  // 4. Menu opens, closes on burger tap, outside tap and Escape.
  burger.click();
  check('burger opens the menu',
    !menu.classList.contains('hidden') && burger.getAttribute('aria-expanded') === 'true');
  burger.click();
  check('burger tap again closes the menu',
    menu.classList.contains('hidden') && burger.getAttribute('aria-expanded') === 'false');
  burger.click();
  doc.body.click();
  check('outside tap closes the menu', menu.classList.contains('hidden'));
  burger.click();
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  check('Escape closes the menu', menu.classList.contains('hidden'));

  // 5. Choosing a menu item closes the menu and opens its view.
  burger.click();
  $('btn-progress-nav').click();
  check('choosing Progress closes the menu', menu.classList.contains('hidden'));
  check('Progress opens from the menu', !$('view-progress').classList.contains('hidden'));
  App.showTopicList();
  burger.click();
  $('btn-mock-exam').click();
  check('choosing Mock Exam closes the menu', menu.classList.contains('hidden'));
  check('Mock Exam setup opens from the menu', !$('view-exam').classList.contains('hidden'));
  App.showTopicList();
  burger.click();
  $('btn-spaced-nav').click();
  check('choosing Spaced Learning closes the menu', menu.classList.contains('hidden'));
  check('Spaced Learning opens from the menu', !$('view-spaced').classList.contains('hidden'));
  App.showTopicList();
  check('back on topic list after menu navigation',
    !$('view-topic-list').classList.contains('hidden'));

  // 6. Theme toggle keeps the menu classes in both themes, and an open
  // menu stays open across the toggle.
  burger.click();
  App.toggleTheme();
  check('classic theme applied', doc.documentElement.dataset.theme === 'classic');
  check('menu stays open across a theme toggle', !menu.classList.contains('hidden'));
  check('title still truncates in classic theme',
    hasAll($('header-title'), ['truncate', 'whitespace-nowrap']));
  MENU_ITEMS.forEach((id) => {
    check(`menu item ${id} still a full-width row in classic theme`,
      hasAll($(id), ['w-full']), $(id) ? $(id).className : 'missing');
  });
  App.toggleTheme();
  check('light theme restored', doc.documentElement.dataset.theme === 'light');
  check('menu still open after toggle back', !menu.classList.contains('hidden'));
  App.closeNavMenu();
  check('menu closes via App.closeNavMenu()', menu.classList.contains('hidden'));

  // 7. Resume button still works.
  App.selectTopicById('0.1', true);
  check('lesson view opens', !$('view-lesson').classList.contains('hidden'));
  check('Resume button shown after visiting a lesson',
    !$('resume-btn').classList.contains('hidden'));
  App.showTopicList();
  $('resume-btn').click();
  check('Resume button reopens the lesson',
    !$('view-lesson').classList.contains('hidden'));

  // 8. Phone header is compact (desktop classes at sm: and up unchanged),
  // and the signed-in auth row can never overlap: the avatar and the full
  // "Log out" label sit side by side and neither shrinks or wraps.
  check('subtitle hidden on small screens, shown from sm up',
    hasAll($('header-subtitle'), ['hidden', 'sm:block']));
  check('subtitle still truncates on one line',
    hasAll($('header-subtitle'), ['truncate', 'whitespace-nowrap']));
  check('header uses tighter padding on small screens',
    hasAll($('app-header'), ['p-2.5', 'sm:p-4']));
  check('header inner row uses a tighter gap on small screens',
    hasAll(doc.querySelector('#app-header > div'), ['gap-1.5', 'sm:gap-2']));
  check('score pill is compact on small screens',
    hasAll($('header-score-pill'), ['px-2', 'sm:px-2.5', 'py-1', 'sm:py-1.5']));
  check('theme toggle is compact on small screens',
    hasAll($('btn-theme-toggle'), ['px-2', 'sm:px-2.5']));
  check('burger button is compact on small screens',
    hasAll($('btn-nav-menu'), ['px-2', 'sm:px-2.5']));
  check('sign-in button is compact on small screens',
    hasAll($('btn-login'), ['px-2', 'sm:px-2.5']));
  // storage.js drops the flex class while signed out (and restores it on
  // sign-in), so the static row classes are asserted here and flex is
  // asserted in the simulated signed-in state below.
  check('signed-in profile row keeps its layout classes',
    hasAll($('user-profile'), ['items-center', 'gap-1.5', 'shrink-0', 'whitespace-nowrap']));
  check('avatar cannot shrink',
    hasAll($('user-avatar'), ['shrink-0']));
  check('log-out button reads in full',
    $('btn-logout') && $('btn-logout').textContent === 'Log out');
  check('log-out button cannot shrink or wrap',
    hasAll($('btn-logout'), ['whitespace-nowrap', 'shrink-0']));
  // Simulate the signed-in state storage.js produces (hidden off, flex on)
  // and confirm the avatar sits before the button, in order, with the full
  // label visible.
  const profile = $('user-profile');
  profile.classList.remove('hidden');
  profile.classList.add('flex');
  check('signed-in profile shows as a flex row',
    !profile.classList.contains('hidden') && profile.classList.contains('flex'));
  check('avatar comes before the log-out button',
    profile.children[0] === $('user-avatar') && profile.children[1] === $('btn-logout'));
  profile.classList.add('hidden');
  profile.classList.remove('flex');
  check('signed-out profile hides again', profile.classList.contains('hidden'));

  // 9. The compact header and the full log-out label survive a theme
  // toggle in both directions.
  App.toggleTheme();
  check('classic theme applied for compact-header checks', doc.documentElement.dataset.theme === 'classic');
  check('classic theme keeps subtitle hidden on small screens',
    hasAll($('header-subtitle'), ['hidden', 'sm:block']));
  check('classic theme keeps header compact padding',
    hasAll($('app-header'), ['p-2.5', 'sm:p-4']));
  check('classic theme keeps score pill compact',
    hasAll($('header-score-pill'), ['px-2', 'sm:px-2.5', 'py-1', 'sm:py-1.5']));
  check('classic theme keeps log-out button in full',
    $('btn-logout') && $('btn-logout').textContent === 'Log out');
  check('classic theme keeps log-out button non-shrinking and nowrap',
    hasAll($('btn-logout'), ['whitespace-nowrap', 'shrink-0']));
  App.toggleTheme();
  check('light theme restored after compact-header checks', doc.documentElement.dataset.theme === 'light');

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  if (failures.length) { console.error(`\n${failures.length} FAILURES`); process.exit(1); }
  console.log('\nheader-test: ALL CHECKS PASSED');
})();
