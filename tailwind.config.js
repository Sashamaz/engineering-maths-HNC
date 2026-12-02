/** @type {import('tailwindcss').Config} */
module.exports = {
  // Scan every file that can contain Tailwind classes: the page plus all app
  // scripts (including lesson/formula/unit templates that build HTML in JS).
  // Dynamic classes are safe here: every class name appears as a full literal
  // string in the source (e.g. the MODULE_PALETTES values in app.js); no class
  // is ever built by concatenating fragments at runtime.
  content: ['./index.html', './*.js'],
  theme: {
    extend: {},
  },
  plugins: [],
};
