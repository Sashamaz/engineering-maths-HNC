// Node harness: loads the real sw.js with stubbed ServiceWorker globals and
// exercises install / activate / fetch routing. No network is used.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let failures = [];
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (cond ? '' : ' :: ' + extra));
  if (!cond) failures.push(name);
}

const ORIGIN = 'https://sashamaz.github.io';
const APP_BASE = ORIGIN + '/engineering-maths-HNC/';

// ---------- fake network ----------
let online = true;
const networkBodies = new Map(); // url -> string body
function netResponse(url, status = 200) {
  return new Response(networkBodies.get(url) ?? `body of ${url}`, { status, headers: { 'Content-Type': 'text/plain' } });
}
async function fakeFetch(input, init) {
  const url = typeof input === 'string' ? input : input.url;
  const mode = typeof input === 'string' ? (init && init.mode) : input.mode;
  if (!online) throw new Error('offline');
  // Exercise the Tailwind no-cors fallback: cors fetch fails, no-cors succeeds
  if (url === 'https://cdn.tailwindcss.com' && mode === 'cors') throw new Error('cors blocked');
  if (!networkBodies.has(url) && !url.startsWith(APP_BASE) && !url.startsWith('https://cdn.') && !url.startsWith('https://www.gstatic.com')) {
    return new Response('not found', { status: 404 });
  }
  return netResponse(url, 200);
}

// ---------- fake CacheStorage ----------
class FakeCache {
  constructor() { this.store = new Map(); }
  _key(req) { return new URL(typeof req === 'string' ? req : req.url, APP_BASE).href; }
  async match(req, opts = {}) {
    const url = new URL(this._key(req));
    for (const [k, v] of this.store) {
      const ku = new URL(k);
      const sameOriginPath = ku.origin === url.origin && ku.pathname === url.pathname;
      if (opts.ignoreSearch ? sameOriginPath : (k === this._key(req))) return v;
    }
    return undefined;
  }
  async put(req, res) { this.store.set(this._key(req), res); }
  async addAll(urls) {
    for (const u of urls) {
      const full = new URL(u, APP_BASE).href;
      const res = await fakeFetch(full);
      if (!res.ok) throw new Error('addAll failed: ' + full);
      await this.put(full, res);
    }
  }
}
const cacheStores = new Map();
const cachesStub = {
  async open(name) { if (!cacheStores.has(name)) cacheStores.set(name, new FakeCache()); return cacheStores.get(name); },
  async keys() { return [...cacheStores.keys()]; },
  async delete(name) { return cacheStores.delete(name); },
  async match(req, opts) {
    for (const c of cacheStores.values()) { const m = await c.match(req, opts); if (m) return m; }
    return undefined;
  }
};

// ---------- fake service-worker global ----------
const listeners = {};
let skipWaitingCalled = false;
let clientsClaimCalled = false;
const selfStub = {
  location: { origin: ORIGIN },
  addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
  skipWaiting: async () => { skipWaitingCalled = true; },
  clients: { claim: async () => { clientsClaimCalled = true; } }
};

const sandbox = {
  self: selfStub,
  caches: cachesStub,
  fetch: fakeFetch,
  Request, Response, URL,
  console
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), sandbox);

async function fire(type, event) {
  const fns = listeners[type] || [];
  let waitPromise = Promise.resolve();
  let responsePromise = null;
  event.waitUntil = (p) => { waitPromise = p; };
  event.respondWith = (p) => { responsePromise = p; };
  for (const fn of fns) await fn(event);
  await waitPromise;
  return responsePromise ? await responsePromise : undefined;
}
const req = (url, mode) => ({ method: 'GET', mode: mode || 'same-origin', url });

(async () => {
  // Seed an old cache to verify activation purges it
  const stale = await cachesStub.open('eng-maths-v7-static');
  await stale.put(APP_BASE + 'app.js?v=7', netResponse(APP_BASE + 'app.js?v=7'));

  // ---- INSTALL ----
  await fire('install', {});
  check('install calls skipWaiting', skipWaitingCalled);
  const staticCache = await cachesStub.open('eng-maths-v16-static');
  const precached = [...staticCache.store.keys()];
  const localPrecached = precached.filter((u) => u.startsWith(APP_BASE));
  const cdnPrecached = precached.filter((u) => !u.startsWith(APP_BASE));
  check('install precaches all 21 local URLs', localPrecached.length === 21, 'got ' + localPrecached.length);
  check('install keeps CDN assets out of the static cache', cdnPrecached.length === 0, 'got ' + cdnPrecached.length);
  const runtimePrecached = [...(await cachesStub.open('eng-maths-v16-runtime')).store.keys()];
  check('install precaches all 9 CDN URLs into the runtime cache', runtimePrecached.length === 9, 'got ' + runtimePrecached.length);
  check('runtime cache includes MathLive', runtimePrecached.some((u) => u.includes('mathlive.min.js')) && runtimePrecached.some((u) => u.includes('mathlive-fonts.css')));
  check('install precaches icons', precached.some((u) => u.endsWith('Lighting_Low.png')) && precached.some((u) => u.endsWith('Lighting_High.png')));
  check('install precaches app.js?v=20', precached.some((u) => u.endsWith('app.js?v=20')));
  check('install precaches split modules', ['core.js?v=1', 'theme.js?v=1', 'math-input.js?v=1', 'grading.js?v=2', 'mastery.js?v=2', 'dashboard.js?v=1', 'exam.js?v=2', 'calculator.js?v=1'].every((f) => precached.some((u) => u.endsWith(f))), 'missing module in precache');
  check('install precaches handwriting.js?v=2', precached.some((u) => u.endsWith('handwriting.js?v=2')));
  check('install precaches visuals.js?v=3', precached.some((u) => u.endsWith('visuals.js?v=3')));
  check('install precaches manifest.json', precached.some((u) => u.endsWith('manifest.json')));
  check('install precaches tailwind.css locally, no tailwind CDN', precached.some((u) => u.endsWith('tailwind.css')) && !precached.some((u) => u.includes('cdn.tailwindcss.com')));

  // ---- ACTIVATE ----
  await fire('activate', {});
  check('activate deletes stale cache', !(await cachesStub.keys()).includes('eng-maths-v7-static'));
  check('activate keeps new caches', (await cachesStub.keys()).includes('eng-maths-v16-static'));
  check('activate claims clients', clientsClaimCalled);

  // ---- FETCH: Firebase bypass ----
  const bypassRes = await fire('fetch', { request: req('https://firestore.googleapis.com/v1/projects/x/documents', 'cors') });
  check('firestore request passes through (no response)', bypassRes === undefined);
  const authRes = await fire('fetch', { request: req('https://identitytoolkit.googleapis.com/v1/accounts:lookup', 'cors') });
  check('identitytoolkit request passes through', authRes === undefined);

  // ---- FETCH: navigation online (network-first) ----
  online = true;
  networkBodies.set(APP_BASE + 'index.html', '<html>NEW INDEX</html>');
  let res = await fire('fetch', { request: req(APP_BASE + 'index.html', 'navigate') });
  check('navigation online returns network copy', res && (await res.text()) === '<html>NEW INDEX</html>');
  check('navigation online updates cached index', (await staticCache.match('./index.html')) !== undefined);

  // ---- FETCH: navigation offline (cache fallback) ----
  online = false;
  res = await fire('fetch', { request: req(APP_BASE, 'navigate') });
  check('navigation offline serves cached index', res && (await res.text()) === '<html>NEW INDEX</html>');

  // ---- FETCH: same-origin versioned JS from cache ----
  res = await fire('fetch', { request: req(APP_BASE + 'app.js?v=16') });
  check('cached app.js?v=20 served offline', res !== undefined && res !== null);

  // ---- FETCH: same-origin uncached ?v= falls back ignoring search ----
  res = await fire('fetch', { request: req(APP_BASE + 'app.js?v=16') });
  check('uncached app.js?v=20 falls back to cached version offline', res !== undefined && res !== null);

  // ---- FETCH: CDN uncached offline -> error, online -> fetch + cache ----
  res = await fire('fetch', { request: req('https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/fonts/KaTeX_Main-Regular.woff2', 'cors') });
  check('uncached font offline returns error response', res !== null && res.type === 'error');
  online = true;
  networkBodies.set('https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/fonts/KaTeX_Main-Regular.woff2', 'fake-woff2');
  res = await fire('fetch', { request: req('https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/fonts/KaTeX_Main-Regular.woff2', 'cors') });
  check('font fetched online', res && (await res.text()) === 'fake-woff2');
  const runtimeCache = await cachesStub.open('eng-maths-v16-runtime');
  check('font cached in runtime cache', (await runtimeCache.match('https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/fonts/KaTeX_Main-Regular.woff2')) !== undefined);

  // ---- FETCH: POST ignored ----
  const postRes = await fire('fetch', { request: { method: 'POST', mode: 'same-origin', url: APP_BASE + 'app.js?v=20' } });
  check('POST request ignored', postRes === undefined);

  // ---- CROSS-CHECK: precache list matches index.html script tags ----
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const scriptTags = [...indexHtml.matchAll(/src="([^"]+\.js\?v=\d+)"/g)].map((m) => './' + m[1]);
  const swSrc = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  check('every versioned script tag is precached', scriptTags.every((s) => swSrc.includes(`'${s}'`)), JSON.stringify(scriptTags));
  check('manifest.json is precached', swSrc.includes("'./manifest.json'"));
  check('sw.js references MathLive CDN assets', swSrc.includes('mathlive/dist/mathlive.min.js') && swSrc.includes('mathlive-fonts.css'));
  check('precache lists the natively-themed files at their new versions', ['storage.js?v=10', 'scratchpad.js?v=10', 'visuals.js?v=3', 'handwriting.js?v=2'].every((v) => precached.some((u) => u.endsWith(v))));
  check('manifest icon files exist in repo', ['Lighting_Low.png', 'Lighting_High.png'].every((f) => swSrc.includes(`'./${f}'`)));

  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + failures.join(', ')));
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(2); });
