// Test runner: serves the repo root over HTTP, runs every suite in tests/
// against it, and exits non-zero if any suite fails.
// Usage: npm test   (from the repo root)
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SUITES = ['app-test.js', 'sw-test.js', 'exam-test.js', 'numeric-test.js', 'home-test.js', 'toggle-test.js', 'visuals-test.js', 'open-answer-test.js', 'progress-test.js', 'diagnostics-test.js', 'calculator-test.js', 'topic-search-test.js', 'header-test.js', 'modules-test.js'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  const file = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  console.log(`Serving ${ROOT} at ${base}\n`);
  const failed = [];
  for (const suite of SUITES) {
    const ok = await new Promise((resolve) => {
      const child = spawn(process.execPath, [path.join(__dirname, suite)], {
        stdio: 'inherit',
        env: { ...process.env, TEST_BASE_URL: base },
      });
      child.on('error', (e) => { console.error(`could not run ${suite}:`, e.message); resolve(false); });
      child.on('close', (code) => resolve(code === 0));
    });
    console.log(`\n${ok ? 'PASS' : 'FAIL'} - ${suite}\n`);
    if (!ok) failed.push(suite);
  }
  server.close();
  if (failed.length) {
    console.error(`FAILED SUITES: ${failed.join(', ')}`);
    process.exit(1);
  }
  console.log('ALL SUITES PASSED');
});
