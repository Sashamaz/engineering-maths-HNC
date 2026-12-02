# Engineering Maths Masterclass

HNC maths practice app — L3 bridging + L4 HNC modules with lessons, practice
quizzes, spaced learning, a timed mock exam and offline (PWA) support.

## Run it

Open `index.html` in a browser, or serve the folder and open it:

```sh
python3 -m http.server 8000
```

then visit http://localhost:8000. The live site is
https://sashamaz.github.io/engineering-maths-HNC/.

## Tests

Automated tests live in `tests/` (Node + jsdom). They run the app in a
headless browser, exercise the service worker with stubbed globals, and
check real generated questions.

```sh
npm install
npm test
```

See [tests/README.md](tests/README.md) for what each suite covers. Tests also
run automatically on every push to `main` via GitHub Actions
(`.github/workflows/test.yml`).
