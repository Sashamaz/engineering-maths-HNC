/**
 * grading.js — Safe numeric evaluator, answer shapes, grading & tolerances.
 * Recursive-descent expression parser (no eval / no Function), typed-to-LaTeX,
 * formula normalisation, answer-shape classification and the 1e-12 / ±0.5° floors.
 * Part of the Engineering Maths Masterclass app. Registers its public
 * functions on window.EngMaths (see core.js). Loaded after core.js,
 * before app.js. Plain <script defer> file — not an ES module.
 */
(function (E) {
  const S = E.shared;

  // =========================================================================
  // SAFE RECURSIVE-DESCENT NUMERIC EXPRESSION EVALUATOR (NO eval / NO Function)
  // =========================================================================
  function isExpressionIncomplete(rawInput) {
    if (rawInput === null || rawInput === undefined) return true;
    const s = String(rawInput).trim();
    if (!s) return true;
    if (/\\placeholder/.test(s)) return true;
    if (/\\d?t?frac\s*\{\s*\}/.test(s) || /\\d?t?frac\s*\{[^{}]*\}\s*\{\s*\}/.test(s)) return true;
    if (/\\sqrt(?:\s*\[[^\]]*\])?\s*\{\s*\}/.test(s)) return true;
    if (/[\^_]\s*\{\s*\}/.test(s)) return true;
    if (/[+\-*/^=]$/.test(s.replace(/\\\)|\\\]|\$/g, '').trim())) return true;
    return false;
  }

  function evaluateNumericExpression(rawInput, options = {}) {
    if (rawInput === null || rawInput === undefined) return NaN;
    if (isExpressionIncomplete(rawInput)) return NaN;

    let src = String(rawInput).trim();
    if (!src) return NaN;

    src = src
      .replace(/\\\(|\\\)|\\\[|\\\]|\$\$/g, ' ')
      .replace(/\$/g, ' ')
      .replace(/\\left\s*\|/g, 'abs(')
      .replace(/\\right\s*\|/g, ')')
      .replace(/\\left\s*\(/g, '(')
      .replace(/\\right\s*\)/g, ')')
      .replace(/\\left\s*\[/g, '(')
      .replace(/\\right\s*\]/g, ')')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\d?t?frac/g, '\\frac')
      .trim();

    let prevFrac = '';
    while (prevFrac !== src) {
      prevFrac = src;
      src = src.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))');
    }
    if (/\\frac/.test(src)) return NaN;

    let prevRoot = '';
    while (prevRoot !== src) {
      prevRoot = src;
      src = src.replace(/\\sqrt\s*\[([^\]]+)\]\s*\{([^{}]+)\}/g, 'nthroot(($1),($2))');
      src = src.replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)');
    }
    if (/\\sqrt/.test(src)) return NaN;

    src = src.replace(/\\%/g, '%');
    if (options.treatPercentAsUnit) {
      src = src.replace(/%\s*$/, '').trim();
    }

    src = src
      .replace(/\\times|\\cdot|×|·/g, '*')
      .replace(/\\div|÷/g, '/')
      .replace(/\\pi/g, 'pi')
      .replace(/π/g, 'pi')
      .replace(/−|–/g, '-')
      .replace(/\[/g, '(')
      .replace(/\]/g, ')')
      .replace(/\{/g, '(')
      .replace(/\}/g, ')')
      .replace(/\|([^|]+)\|/g, 'abs($1)')
      .replace(/(\d|\))\s*[xX]\s*(?=\d|\(|sqrt|nthroot|abs|√|pi)/g, '$1*')
      .trim();

    const tokens = [];
    let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      if (/\d/.test(ch) || (ch === '.' && i + 1 < src.length && /\d/.test(src[i + 1]))) {
        const rest = src.slice(i);
        const numMatch = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
        if (!numMatch) return NaN;
        const val = parseFloat(numMatch[0]);
        if (!isFinite(val)) return NaN;
        tokens.push({ type: 'num', value: val });
        i += numMatch[0].length;
        continue;
      }

      if (ch === '√') {
        tokens.push({ type: 'sqrt' });
        i++;
        continue;
      }

      if (ch === '%') {
        tokens.push({ type: 'percent' });
        i++;
        continue;
      }

      if (ch === ',') {
        tokens.push({ type: 'comma' });
        i++;
        continue;
      }

      if (/[a-zA-Z]/.test(ch)) {
        const idMatch = src.slice(i).match(/^[a-zA-Z]+/);
        const word = idMatch[0].toLowerCase();
        if (word === 'sqrt') {
          tokens.push({ type: 'sqrt' });
        } else if (word === 'nthroot') {
          tokens.push({ type: 'nthroot' });
        } else if (word === 'abs') {
          tokens.push({ type: 'abs' });
        } else if (word === 'pi') {
          tokens.push({ type: 'num', value: Math.PI });
        } else {
          return NaN;
        }
        i += idMatch[0].length;
        continue;
      }

      if ('+-*/^()'.includes(ch)) {
        tokens.push({ type: 'op', value: ch });
        i++;
        continue;
      }

      return NaN;
    }

    if (tokens.length === 0) return NaN;

    const expanded = [];
    for (let k = 0; k < tokens.length; k++) {
      const cur = tokens[k];
      if (k > 0) {
        const prev = tokens[k - 1];
        const prevEndsValue =
          prev.type === 'num' ||
          prev.type === 'percent' ||
          (prev.type === 'op' && prev.value === ')');
        const curStartsValue =
          cur.type === 'num' ||
          cur.type === 'sqrt' ||
          cur.type === 'nthroot' ||
          cur.type === 'abs' ||
          (cur.type === 'op' && cur.value === '(');
        if (prevEndsValue && curStartsValue) {
          expanded.push({ type: 'op', value: '*' });
        }
      }
      expanded.push(cur);
    }

    let pos = 0;
    const peek = () => expanded[pos] || null;
    const consume = () => expanded[pos++] || null;

    function parseExpr() {
      let left = parseTerm();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parseUnary();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const right = parseUnary();
        if (op === '/') {
          if (Math.abs(right) < 1e-18) return NaN;
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const val = parseUnary();
        return op === '-' ? -val : val;
      }
      return parsePower();
    }

    function parsePower() {
      let base = parsePostfix();
      if (peek() && peek().type === 'op' && peek().value === '^') {
        consume();
        const exp = parseUnary();
        base = Math.pow(base, exp);
      }
      return base;
    }

    function parsePostfix() {
      let val = parsePrimary();
      while (peek() && peek().type === 'percent') {
        consume();
        val = val / 100;
      }
      return val;
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) return NaN;

      if (tok.type === 'num') {
        consume();
        return tok.value;
      }

      if (tok.type === 'sqrt') {
        consume();
        const arg = parseUnary();
        if (arg < 0 || isNaN(arg)) return NaN;
        return Math.sqrt(arg);
      }

      if (tok.type === 'abs') {
        consume();
        const arg = parseUnary();
        return Math.abs(arg);
      }

      if (tok.type === 'nthroot') {
        consume();
        if (!peek() || peek().type !== 'op' || peek().value !== '(') return NaN;
        consume();
        const degree = parseExpr();
        if (!peek() || peek().type !== 'comma') return NaN;
        consume();
        const radicand = parseExpr();
        if (!peek() || peek().type !== 'op' || peek().value !== ')') return NaN;
        consume();
        if (Math.abs(degree) < 1e-12 || isNaN(degree) || isNaN(radicand)) return NaN;
        if (radicand < 0 && Math.abs(degree % 2) !== 1) return NaN;
        return radicand < 0 ? -Math.pow(-radicand, 1 / degree) : Math.pow(radicand, 1 / degree);
      }

      if (tok.type === 'op' && tok.value === '(') {
        consume();
        const inner = parseExpr();
        if (!peek() || peek().type !== 'op' || peek().value !== ')') return NaN;
        consume();
        return inner;
      }

      return NaN;
    }

    const result = parseExpr();
    if (pos !== expanded.length || !isFinite(result)) return NaN;
    return result;
  }

  // =========================================================================
  // TYPED-TO-LATEX CONVERTER (Used by Handwriting Preview & Fallback Inputs)
  // =========================================================================
  function typedToLatex(rawInput) {
    if (rawInput === null || rawInput === undefined) return '';
    let src = String(rawInput).trim();
    if (!src) return '';

    src = src.replace(/^\\\(|\\\)$/g, '').replace(/^\\\[|\\\]$/g, '').trim();

    let norm = src
      .replace(/\\d?t?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))')
      .replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)')
      .replace(/\\left\s*\(/g, '(')
      .replace(/\\right\s*\)/g, ')')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\times|×/g, '*')
      .replace(/\\div|÷/g, '/')
      .replace(/\\cdot|·/g, '·')
      .replace(/−|–/g, '-')
      .replace(/\\pi|π/g, 'pi')
      .replace(/\\theta|θ/g, 'theta')
      .replace(/\\phi|φ/g, 'phi')
      .replace(/\\omega|ω/g, 'omega')
      .replace(/\\Omega|Ω/g, 'Omega')
      .replace(/\\tau|τ/g, 'tau')
      .replace(/\\angle|∠/g, '∠')
      .replace(/°/g, '^\\circ');

    const GREEK_MAP = {
      pi: '\\pi',
      theta: '\\theta',
      phi: '\\phi',
      omega: '\\omega',
      Omega: '\\Omega',
      ohm: '\\Omega',
      ohms: '\\Omega',
      tau: '\\tau',
      Delta: '\\Delta',
      delta: '\\Delta'
    };

    function formatIdentifier(ident) {
      if (Object.prototype.hasOwnProperty.call(GREEK_MAP, ident)) {
        return GREEK_MAP[ident];
      }
      if (ident.includes('_')) {
        const idx = ident.indexOf('_');
        const base = ident.slice(0, idx);
        const sub = ident.slice(idx + 1).replace(/^\{|\}$/g, '');
        const baseTex = Object.prototype.hasOwnProperty.call(GREEK_MAP, base) ? GREEK_MAP[base] : base;
        return `${baseTex}_{${sub}}`;
      }
      const subMatch = ident.match(/^([A-Za-z])(\d+|[LCs]|[a-z]{2,4})$/);
      if (subMatch && !['sin', 'cos', 'tan', 'log', 'ln', 'exp'].includes(ident.toLowerCase())) {
        const base = subMatch[1];
        const sub = subMatch[2];
        const subTex = sub.length >= 2 && /[a-z]/.test(sub) ? `\\text{${sub}}` : sub;
        return `${base}_{${subTex}}`;
      }
      if (['sin', 'cos', 'tan', 'log', 'ln'].includes(ident.toLowerCase())) {
        return `\\${ident.toLowerCase()}`;
      }
      return ident;
    }

    try {
      const tokens = [];
      let i = 0;
      while (i < norm.length) {
        const ch = norm[i];
        if (/\s/.test(ch)) {
          i++;
          continue;
        }
        if (/\d/.test(ch) || (ch === '.' && i + 1 < norm.length && /\d/.test(norm[i + 1]))) {
          const m = norm.slice(i).match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
          tokens.push({ type: 'num', value: m[0] });
          i += m[0].length;
          continue;
        }
        if (ch === '√') {
          tokens.push({ type: 'sqrt' });
          i++;
          continue;
        }
        if (/[a-zA-Z]/.test(ch)) {
          if ((ch === 'x' || ch === 'X') && i > 0 && /\d|\)/.test(norm[i - 1]) && /^10\b/.test(norm.slice(i + 1).trim())) {
            tokens.push({ type: 'op', value: '*' });
            i++;
            continue;
          }
          const m = norm.slice(i).match(/^[a-zA-Z]+(?:_(?:\{[^{}]+\}|[a-zA-Z0-9]+))?/);
          const rawIdent = m[0];
          if (rawIdent.toLowerCase() === 'sqrt') {
            tokens.push({ type: 'sqrt' });
          } else {
            tokens.push({ type: 'id', value: rawIdent });
          }
          i += rawIdent.length;
          continue;
        }
        if (ch === '{') {
          tokens.push({ type: 'op', value: '(' });
          i++;
          continue;
        }
        if (ch === '}') {
          tokens.push({ type: 'op', value: ')' });
          i++;
          continue;
        }
        if ('+-*/^()=·∠'.includes(ch)) {
          tokens.push({ type: 'op', value: ch });
          i++;
          continue;
        }
        throw new Error('Fallback to regex formatter');
      }

      if (tokens.length === 0) return '';

      const stream = [];
      for (let k = 0; k < tokens.length; k++) {
        const cur = tokens[k];
        if (k > 0) {
          const prev = tokens[k - 1];
          const prevIsFunc = prev.type === 'id' && ['sin', 'cos', 'tan', 'log', 'ln'].includes(prev.value.toLowerCase());
          const prevEnds = prev.type === 'num' || prev.type === 'id' || (prev.type === 'op' && prev.value === ')');
          const curStarts = cur.type === 'num' || cur.type === 'id' || cur.type === 'sqrt' || (cur.type === 'op' && cur.value === '(');
          if (prevEnds && curStarts && !prevIsFunc) {
            stream.push({ type: 'implicit_mul' });
          }
        }
        stream.push(cur);
      }

      let pos = 0;
      const peek = () => stream[pos] || null;
      const next = () => stream[pos++] || null;

      function parseEquation() {
        const lhs = parseAddSub();
        if (peek() && peek().type === 'op' && peek().value === '=') {
          next();
          const rhs = parseEquation();
          return { kind: 'eq', lhs, rhs };
        }
        return lhs;
      }

      function parseAddSub() {
        let node = parseMulDiv();
        while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
          const op = next().value;
          const right = parseMulDiv();
          node = { kind: 'bin', op, left: node, right };
        }
        return node;
      }

      function parseMulDiv() {
        let node = parseUnaryNode();
        while (
          peek() &&
          (peek().type === 'implicit_mul' ||
            (peek().type === 'op' && (peek().value === '*' || peek().value === '/' || peek().value === '·' || peek().value === '∠')))
        ) {
          const tok = next();
          const op = tok.type === 'implicit_mul' ? 'implicit' : tok.value;
          const right = parseUnaryNode();
          node = { kind: 'bin', op, left: node, right };
        }
        return node;
      }

      function parseUnaryNode() {
        if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
          const op = next().value;
          return { kind: 'unary', op, expr: parseUnaryNode() };
        }
        return parsePowNode();
      }

      function parsePowNode() {
        const base = parseAtomNode();
        if (peek() && peek().type === 'op' && peek().value === '^') {
          next();
          const exp = parseUnaryNode();
          return { kind: 'pow', base, exp };
        }
        return base;
      }

      function parseAtomNode() {
        const tok = peek();
        if (!tok) throw new Error('Unexpected end');
        if (tok.type === 'num') {
          next();
          return { kind: 'num', value: tok.value };
        }
        if (tok.type === 'id') {
          next();
          const lower = tok.value.toLowerCase();
          if (['sin', 'cos', 'tan', 'log', 'ln'].includes(lower) && peek() && peek().type === 'op' && peek().value === '(') {
            next();
            const arg = parseAddSub();
            if (!peek() || peek().value !== ')') throw new Error('Unclosed func');
            next();
            return { kind: 'func', name: `\\${lower}`, arg };
          }
          return { kind: 'id', value: tok.value };
        }
        if (tok.type === 'sqrt') {
          next();
          const arg = parseAtomNode();
          return { kind: 'sqrt', arg };
        }
        if (tok.type === 'op' && tok.value === '(') {
          next();
          const inner = parseAddSub();
          if (!peek() || peek().type !== 'op' || peek().value !== ')') throw new Error('Unclosed paren');
          next();
          return { kind: 'paren', inner };
        }
        throw new Error('Unexpected token');
      }

      function unwrapParen(node) {
        while (node && node.kind === 'paren') node = node.inner;
        return node;
      }

      function astToTex(node) {
        if (!node) return '';
        switch (node.kind) {
          case 'num': {
            const sci = node.value.match(/^([+-]?(?:\d+\.?\d*|\.\d+))[eE]([+-]?\d+)$/);
            if (sci) {
              return `${sci[1]} \\times 10^{${parseInt(sci[2], 10)}}`;
            }
            return node.value;
          }
          case 'id':
            return formatIdentifier(node.value);
          case 'unary':
            return `${node.op === '-' ? '-' : '+'}${astToTex(node.expr)}`;
          case 'paren':
            return `\\left(${astToTex(node.inner)}\\right)`;
          case 'sqrt': {
            const inner = unwrapParen(node.arg);
            return `\\sqrt{${astToTex(inner)}}`;
          }
          case 'func': {
            const inner = unwrapParen(node.arg);
            return `${node.name}\\left(${astToTex(inner)}\\right)`;
          }
          case 'pow': {
            const expInner = unwrapParen(node.exp);
            return `${astToTex(node.base)}^{${astToTex(expInner)}}`;
          }
          case 'eq':
            return `${astToTex(node.lhs)} = ${astToTex(node.rhs)}`;
          case 'bin': {
            if (node.op === '/') {
              const numTex = astToTex(unwrapParen(node.left));
              const denTex = astToTex(unwrapParen(node.right));
              return `\\frac{${numTex}}{${denTex}}`;
            }
            if (node.op === '*') {
              return `${astToTex(node.left)} \\times ${astToTex(node.right)}`;
            }
            if (node.op === '·') {
              return `${astToTex(node.left)} \\cdot ${astToTex(node.right)}`;
            }
            if (node.op === '∠') {
              return `${astToTex(node.left)} \\angle ${astToTex(node.right)}`;
            }
            if (node.op === 'implicit') {
              const lTex = astToTex(node.left);
              const rTex = astToTex(node.right);
              const needSpace = /\\[a-zA-Z]+$/.test(lTex) && /^[a-zA-Z]/.test(rTex);
              return `${lTex}${needSpace ? ' ' : ''}${rTex}`;
            }
            return `${astToTex(node.left)} ${node.op} ${astToTex(node.right)}`;
          }
          default:
            return '';
        }
      }

      const ast = parseEquation();
      if (pos === stream.length) {
        return astToTex(ast);
      }
    } catch (_) {}

    return norm
      .replace(/sqrt\(([^()]*)\)/g, '\\sqrt{$1}')
      .replace(/√([a-zA-Z0-9_.]+)/g, '\\sqrt{$1}')
      .replace(/\^\{([^}]*)\}/g, '^{$1}')
      .replace(/\^([+-]?[a-zA-Z0-9.]+)/g, '^{$1}')
      .replace(/\*/g, ' \\times ')
      .replace(/\bpi\b/g, '\\pi ')
      .replace(/\btheta\b/g, '\\theta ')
      .replace(/\bphi\b/g, '\\phi ')
      .replace(/\bomega\b/g, '\\omega ')
      .replace(/\bOmega\b/g, '\\Omega ')
      .replace(/\btau\b/g, '\\tau ')
      .replace(/([A-Za-z])_([a-zA-Z0-9]+)/g, '$1_{$2}');
  }

  function renderLiveFormulaPreview(rawText, previewEl) {
    if (!previewEl) return;
    const trimmed = (rawText || '').trim();
    if (!trimmed) {
      previewEl.innerHTML = `<span class="text-xs text-slate-500">Live maths preview appears as you type</span>`;
      return;
    }

    const latex = typedToLatex(trimmed);
    if (window.katex && typeof window.katex.render === 'function') {
      try {
        window.katex.render(latex, previewEl, {
          throwOnError: false,
          displayMode: false
        });
        return;
      } catch (_) {}
    }

    previewEl.textContent = trimmed;
  }

  // =========================================================================
  // GENEROUS FORMULA & TEXT NORMALISATION FOR GRADING
  // =========================================================================
  function canonicalizeFormulaString(raw) {
    if (raw === null || raw === undefined) return '';
    let s = String(raw).trim();

    s = s.replace(/<[^>]*>/g, ' ');
    s = s.replace(/\\\(|\\\)|\\\[|\\\]|\$\$/g, ' ').replace(/\$/g, ' ');

    s = s.replace(/\\text\{\s*(?:A|V|W|Hz|F|H|s|rad\/s|dB|VA|VAR)\s*\}\s*$/i, '');
    s = s.replace(/\\left|\\right|\\,|\\;|\\:|\\!|\\quad|\\qquad|\\\s+/g, '');
    s = s.replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\mathrm\{([^}]*)\}/g, '$1');
    s = s.replace(/\\d?t?frac/g, '\\frac');

    s = s
      .replace(/\\times|×|·|\\cdot/g, '*')
      .replace(/\\div|÷/g, '/')
      .replace(/−|–/g, '-')
      .replace(/\\pi|π/g, 'pi')
      .replace(/\\theta|θ/g, 'theta')
      .replace(/\\phi|φ/g, 'phi')
      .replace(/\\omega|ω/g, 'omega')
      .replace(/\\Omega|Ω|ohms?|Ohms?/g, 'ohm')
      .replace(/\\tau|τ/g, 'tau')
      .replace(/\\degree|\^\{\\circ\}|\^\\circ|°/g, 'deg')
      .replace(/\\angle|∠/g, '<')
      .replace(/√\s*\(([^)]+)\)/g, 'sqrt($1)')
      .replace(/\\sqrt\s*\{([^}]+)\}/g, 'sqrt($1)')
      .replace(/√([a-zA-Z0-9_.]+)/g, 'sqrt($1)');

    let prev = '';
    while (prev !== s) {
      prev = s;
      s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, num, den) => {
        const nClean = num.trim();
        const dClean = den.trim();
        const nPart = /^[a-zA-Z0-9_.]+$/.test(nClean) ? nClean : `(${nClean})`;
        const dPart = /^[a-zA-Z0-9_.]+$/.test(dClean) ? dClean : `(${dClean})`;
        return `${nPart}/${dPart}`;
      });
    }

    s = s
      .replace(/\^\{([+-]?[a-zA-Z0-9.]+)\}/g, '^$1')
      .replace(/\^\{([^{}]+)\}/g, '^($1)')
      .replace(/_\{([^{}]+)\}/g, '$1')
      .replace(/_([a-zA-Z0-9]+)/g, '$1');

    s = s.replace(/\s+/g, '').toLowerCase();
    s = s.replace(/\*/g, '');

    let pPrev = '';
    while (pPrev !== s) {
      pPrev = s;
      s = s.replace(/\(([a-z0-9.]+)\)/g, '$1');
    }

    if (s.startsWith('(') && s.endsWith(')')) {
      s = s.slice(1, -1);
    }
    const eqIdx = s.indexOf('=');
    if (eqIdx > 0) {
      const lhs = s.slice(0, eqIdx);
      let rhs = s.slice(eqIdx + 1);
      if (rhs.startsWith('(') && rhs.endsWith(')')) {
        rhs = rhs.slice(1, -1);
      }
      s = `${lhs}=${rhs}`;
    }

    return s;
  }

  function compareFormulaOrText(userRaw, expectedRaw) {
    const uNorm = canonicalizeFormulaString(userRaw);
    const eNorm = canonicalizeFormulaString(expectedRaw);
    if (!uNorm || !eNorm) return false;
    if (uNorm === eNorm) return true;

    const eqIdx = eNorm.indexOf('=');
    if (eqIdx > 0 && !uNorm.includes('=')) {
      const rhs = eNorm.slice(eqIdx + 1);
      if (rhs && uNorm === rhs) return true;
    }

    return false;
  }

  // =========================================================================
  // OPEN ANSWER SHAPE CLASSIFIER (Surveys every generated question)
  // =========================================================================
  const BASE_UNIT_SET = new Set([
    '', 'Hz', 'H', 'F', 'A', 'V', 'W', 'Ω', 'Ohm', 'Ohms', 'ohm', 'ohms',
    'VA', 'VAR', 'VAr', 's', 'sec', 'm', 'rad/s', 'rad', 'dB', '%', 'deg',
    'C', 'J', 'N', 'm²', 'm^2', 'A/s', 'V/s', 'Wb', 'T', 'H/m', 'F/m', 'Ω·m', 'Ωm'
  ]);

  const SI_PREFIX_MULTIPLIERS = {
    'p': 1e-12,
    'n': 1e-9,
    'μ': 1e-6,
    'µ': 1e-6,
    'u': 1e-6,
    'm': 1e-3,
    'k': 1e3,
    'K': 1e3,
    'M': 1e6,
    'G': 1e9
  };

  function cleanLatexToPlain(rawText) {
    if (rawText === null || rawText === undefined) return '';
    return String(rawText)
      .replace(/<[^>]*>/g, ' ')
      .replace(/\\\(|\\\)|\\\[|\\\]|\$\$/g, ' ')
      .replace(/\$/g, ' ')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\operatorname\{([^}]*)\}/g, '$1')
      .replace(/\\Omega/g, 'Ω')
      .replace(/\\omega/g, 'ω')
      .replace(/\\mu/g, 'μ')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\tau/g, 'τ')
      .replace(/\\theta/g, 'θ')
      .replace(/\\phi/g, 'φ')
      .replace(/\\pi/g, 'π')
      .replace(/\\angle/g, '∠')
      .replace(/\\degree|\^\{\\circ\}|\^\\circ|°/g, 'deg')
      .replace(/\\,|\\;|\\:|\\!|\\quad|\\qquad/g, ' ')
      .replace(/−|–/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseSingleQuantityToken(segment) {
    let s = cleanLatexToPlain(segment);
    if (!s) return null;

    let label = '';
    const eqMatch = s.match(/^([A-Za-zΔωτθφ][A-Za-z0-9_{}]*)\s*=\s*(.+)$/);
    if (eqMatch) {
      label = eqMatch[1].replace(/[{}]/g, '');
      s = eqMatch[2].trim();
    }

    if (/\b(?:sin|cos|tan|log|ln)\b/i.test(s) || /\\frac/.test(s)) {
      return null;
    }

    let numVal = NaN;
    let unitPart = '';

    const purePowMatch = s.match(/^10\^\{?([+-]?\d+)\}?\s*(.*)$/);
    const sciMatch = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+))\s*(?:\\times|times|×|\*)\s*10\^\{?([+-]?\d+)\}?\s*(.*)$/);
    const numMatch = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/);

    if (sciMatch) {
      const mantissa = parseFloat(sciMatch[1]);
      const exp = parseInt(sciMatch[2], 10);
      if (!isNaN(mantissa) && !isNaN(exp)) {
        numVal = mantissa * Math.pow(10, exp);
        unitPart = sciMatch[3] || '';
      }
    } else if (purePowMatch) {
      const exp = parseInt(purePowMatch[1], 10);
      if (!isNaN(exp)) {
        numVal = Math.pow(10, exp);
        unitPart = purePowMatch[2] || '';
      }
    } else if (numMatch) {
      numVal = parseFloat(numMatch[1]);
      unitPart = numMatch[2] || '';
    }

    if (isNaN(numVal) || !isFinite(numVal)) return null;

    const u = unitPart.replace(/\s+/g, '');

    if (BASE_UNIT_SET.has(u)) {
      return {
        label,
        baseValue: numVal,
        baseUnit: u
      };
    }

    if (u.length >= 2 && Object.prototype.hasOwnProperty.call(SI_PREFIX_MULTIPLIERS, u[0])) {
      const remUnit = u.slice(1);
      if (remUnit && BASE_UNIT_SET.has(remUnit)) {
        return {
          label,
          baseValue: numVal * SI_PREFIX_MULTIPLIERS[u[0]],
          baseUnit: remUnit
        };
      }
    }

    if (u === 'k' || u === 'M') {
      return {
        label,
        baseValue: numVal * SI_PREFIX_MULTIPLIERS[u],
        baseUnit: ''
      };
    }

    return null;
  }

  function classifyQuestionAnswer(questionObj) {
    const correctOpt = questionObj && Array.isArray(questionObj.options)
      ? questionObj.options.find(o => o.isCorrect)
      : null;
    const correctText = correctOpt ? correctOpt.text : (questionObj.correctAnswer || '');
    const plain = cleanLatexToPlain(correctText);

    // 1. Polar / Complex form: e.g. "50.00 ∠ 36.9deg Ω" or "50.00 Ω ∠ 36.9deg"
    if (plain.includes('∠')) {
      const polarParts = plain.split('∠');
      if (polarParts.length === 2) {
        const leftPart = polarParts[0].trim();
        const rightPart = polarParts[1].trim();

        const magParsed = parseSingleQuantityToken(leftPart);
        const angMatch = rightPart.match(/^([+-]?(?:\d+\.?\d*|\.\d+))\s*deg\s*(.*)$/i);
        if (magParsed && angMatch) {
          const angleDeg = parseFloat(angMatch[1]);
          const trailingUnit = (angMatch[2] || '').trim();
          const finalUnit = magParsed.baseUnit || trailingUnit || '';
          if (!isNaN(angleDeg)) {
            return {
              type: 'polar_complex',
              magUnit: finalUnit,
              expectedMagBase: magParsed.baseValue,
              expectedAngleDeg: angleDeg,
              correctDisplay: correctText
            };
          }
        }
      }
    }

    // 2. Multi-Part Numeric answers separated by ',' or ' and '
    const hasMultiSep = plain.includes(',') || /\band\b/i.test(plain);
    if (hasMultiSep) {
      const rawSegments = plain.includes(',')
        ? plain.split(',')
        : plain.split(/\band\b/i);

      if (rawSegments.length >= 2) {
        const parsedParts = rawSegments.map(seg => parseSingleQuantityToken(seg.trim()));
        if (parsedParts.every(p => p !== null)) {
          const labels = parsedParts.map(p => p.label);
          const orderIndependent = !plain.includes(',') && labels[0] !== '' && labels.every(l => l === labels[0]);

          const formattedParts = parsedParts.map((p, idx) => ({
            label: p.label || (p.baseUnit ? `Value (${p.baseUnit})` : `Part ${idx + 1}`),
            baseUnit: p.baseUnit,
            expectedBaseValue: p.baseValue
          }));

          return {
            type: 'multi_numeric',
            parts: formattedParts,
            orderIndependent,
            correctDisplay: correctText
          };
        }
      }
    }

    // 3. Single Numeric Value
    const singleParsed = parseSingleQuantityToken(plain);
    if (singleParsed) {
      return {
        type: 'single_numeric',
        label: singleParsed.label,
        baseUnit: singleParsed.baseUnit,
        expectedBaseValue: singleParsed.baseValue,
        correctDisplay: correctText
      };
    }

    // 4. Word, concept, true/false, or formula / rearranged equation answer
    const isFormula = /[=^/\\]|sin|cos|tan|sqrt|pi|theta|omega|tau/.test(correctText);
    return {
      type: 'formula_text',
      isFormula,
      correctDisplay: correctText
    };
  }

  function isWithinTolerance(actualVal, expectedVal) {
    if (!isFinite(actualVal) || isNaN(actualVal)) return false;
    const tol = Math.max(Math.abs(expectedVal) * 0.02, 1e-12);
    return Math.abs(actualVal - expectedVal) <= tol;
  }

  function isAngleWithinTolerance(actualDeg, expectedDeg) {
    if (!isFinite(actualDeg) || isNaN(actualDeg)) return false;
    const tol = Math.max(Math.abs(expectedDeg) * 0.02, 0.5);
    return Math.abs(actualDeg - expectedDeg) <= tol;
  }

  function getCurrentAnswerSpec() {
    if (S.examState.active && S.examState.questions[S.examState.currentIndex]) {
      return S.examState.questions[S.examState.currentIndex].answerSpec || null;
    }
    if (S.quizQuestions[S.currentQuizIndex]) {
      if (!S.quizQuestions[S.currentQuizIndex].answerSpec) {
        S.quizQuestions[S.currentQuizIndex].answerSpec = classifyQuestionAnswer(S.quizQuestions[S.currentQuizIndex]);
      }
      return S.quizQuestions[S.currentQuizIndex].answerSpec;
    }
    return null;
  }

  // Register public functions on the shared namespace.
  E.isExpressionIncomplete = isExpressionIncomplete;
  E.evaluateNumericExpression = evaluateNumericExpression;
  E.typedToLatex = typedToLatex;
  E.renderLiveFormulaPreview = renderLiveFormulaPreview;
  E.canonicalizeFormulaString = canonicalizeFormulaString;
  E.compareFormulaOrText = compareFormulaOrText;
  E.BASE_UNIT_SET = BASE_UNIT_SET;
  E.SI_PREFIX_MULTIPLIERS = SI_PREFIX_MULTIPLIERS;
  E.cleanLatexToPlain = cleanLatexToPlain;
  E.parseSingleQuantityToken = parseSingleQuantityToken;
  E.classifyQuestionAnswer = classifyQuestionAnswer;
  E.isWithinTolerance = isWithinTolerance;
  E.isAngleWithinTolerance = isAngleWithinTolerance;
  E.getCurrentAnswerSpec = getCurrentAnswerSpec;
})(window.EngMaths);
