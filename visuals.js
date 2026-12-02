/**
 * visuals.js - Dynamic SVG Circuit & Waveform Visualisers
 * Renders data-driven SVG schematics and plots derived directly from each
 * question's or lesson's actual parsed parameters:
 *  1. Series / Parallel RLC (and DC/AC) Circuit Schematics
 *  2. Impedance Triangle (R, X, Z)
 *  3. Power Triangle (P, Q, S)
 *  4. Sinusoidal Voltage / Current Phase-Shift Plots
 *  5. RC / RL Exponential Charge / Discharge Curves
 *
 * Gracefully hides the container when a question has no circuit/waveform content.
 */
const VisualsModule = (function () {
  const SI_MULT = {
    p: 1e-12,
    n: 1e-9,
    'μ': 1e-6,
    'µ': 1e-6,
    u: 1e-6,
    m: 1e-3,
    '': 1,
    k: 1e3,
    K: 1e3,
    M: 1e6,
    G: 1e9
  };

  function stripMarkup(raw) {
    if (!raw) return '';
    return String(raw)
      .replace(/<[^>]*>/g, ' ')
      .replace(/\\\(|\\\)|\\\[|\\\]|\$\$/g, ' ')
      .replace(/\$/g, ' ')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\operatorname\{([^}]*)\}/g, '$1')
      .replace(/\\Omega/g, 'Ω')
      .replace(/\\omega/g, 'ω')
      .replace(/\\mu/g, 'μ')
      .replace(/\\pi/g, 'π')
      .replace(/\\angle/g, '∠')
      .replace(/\\degree|\^\{\\circ\}|\^\\circ|°/g, 'deg')
      .replace(/\\times/g, '×')
      .replace(/\\cdot/g, '·')
      .replace(/\\sin/g, 'sin')
      .replace(/\\cos/g, 'cos')
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2')
      .replace(/−|–/g, '-')
      // LaTeX spacing commands (\, \; \: and backslash-space) sit between
      // a number and its unit in generated questions ("40\\,Ω") and break
      // every value regex — drop them. Normalise subscripts (X_L -> XL)
      // because KaTeX-rendered text shows plain XL, not X_L.
      .replace(/\\[,;:]/g, '')
      .replace(/\\ /g, '')
      .replace(/\\quad|\\qquad/g, ' ')
      .replace(/~/g, ' ')
      .replace(/_\{?([A-Za-z0-9])\}?/g, '$1')
      .replace(/[{}]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatEng(val, unit = '', decimals = 2) {
    if (val === null || val === undefined || isNaN(val) || !isFinite(val)) return '';
    const abs = Math.abs(val);
    if (abs === 0) return `0 ${unit}`.trim();

    const tiers = [
      { exp: 1e6, sym: 'M' },
      { exp: 1e3, sym: 'k' },
      { exp: 1, sym: '' },
      { exp: 1e-3, sym: 'm' },
      { exp: 1e-6, sym: 'μ' },
      { exp: 1e-9, sym: 'n' },
      { exp: 1e-12, sym: 'p' }
    ];

    for (let i = 0; i < tiers.length; i++) {
      if (abs >= tiers[i].exp * 0.999 || i === tiers.length - 1) {
        const scaled = val / tiers[i].exp;
        const rounded = Number(scaled.toFixed(decimals));
        return `${rounded} ${tiers[i].sym}${unit}`.trim();
      }
    }
    return `${Number(val.toFixed(decimals))} ${unit}`.trim();
  }

  function parseScaledNumber(numStr, prefixStr) {
    const n = parseFloat(numStr);
    if (isNaN(n)) return null;
    const p = (prefixStr || '').trim();
    const mult = Object.prototype.hasOwnProperty.call(SI_MULT, p) ? SI_MULT[p] : 1;
    return n * mult;
  }

  function extractAllMatches(text, regex, unitSymbol) {
    const results = [];
    let m;
    while ((m = regex.exec(text)) !== null) {
      const label = (m[1] || '').trim();
      const rawNum = m[2];
      const prefix = m[3] || '';
      const baseVal = parseScaledNumber(rawNum, prefix);
      if (baseVal !== null && baseVal > 0) {
        results.push({
          label,
          baseVal,
          display: formatEng(baseVal, unitSymbol)
        });
      }
    }
    return results;
  }

  // =========================================================================
  // PARAMETER PARSER (Extracts exact values from question/lesson text)
  // =========================================================================
  function parseElectricalParams(rawText, topic = null) {
    const clean = stripMarkup(rawText);
    const lower = clean.toLowerCase();
    const topicTitle = topic && topic.title ? topic.title.toLowerCase() : '';
    const modId = topic && topic.moduleId ? topic.moduleId : '';

    // Exclude non-circuit pure math / algebra / matrix / basic trig / calculus rules
    const nonCircuitIndicators = [
      'determinant', 'cramer', 'matrix', 'matrices', 'quadratic', 'factorise',
      'logarithm', 'laws of indices', 'binary', 'hexadecimal', 'boolean',
      'decibel', 'power gain', 'voltage gain', 'fourier', 'harmonic', 'thd'
    ];
    const hasCircuitKeyword = /(resistor|resistance|inductor|inductance|capacitor|capacitance|reactance|impedance|phasor|power factor|apparent power|reactive power|true power|active power|sinusoid|waveform|instantaneous|time constant|transient|charging|discharging|rlc|rc\b|rl\b|ohm|resonant|resonance|ac supply|dc supply|mains)/i.test(clean);

    if (!hasCircuitKeyword) {
      return null;
    }
    if (nonCircuitIndicators.some(k => lower.includes(k) || topicTitle.includes(k)) && !/(rlc|capacitor|inductor|resistor|impedance|transient)/i.test(clean)) {
      return null;
    }

    // Parse Resistors (R, R_1, R_2, R_L, R_s, or standalone values with Ω/Ohm)
    const resistors = extractAllMatches(
      clean,
      /(?:\b(R(?:_\{?[0-9a-zA-Z]+\}?)?)\s*=\s*)?(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|K|M)?(?:Ω|Ohms?|ohms?)(?![A-Za-z])/g,
      'Ω'
    );

    // Filter out X_L, X_C, Z values that also end in Ω
    const xlMatches = extractAllMatches(
      clean,
      /\b(X_?\{?L\}?)\s*=\s*(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|K|M)?(?:Ω|Ohms?|ohms?)(?![A-Za-z])/g,
      'Ω'
    );
    const xcMatches = extractAllMatches(
      clean,
      /\b(X_?\{?C\}?)\s*=\s*(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|K|M)?(?:Ω|Ohms?|ohms?)(?![A-Za-z])/g,
      'Ω'
    );
    const zMatches = extractAllMatches(
      clean,
      /\|?(Z(?:_\{?[0-9a-zA-Z]+\}?)?)\|?\s*=\s*(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|K|M)?(?:Ω|Ohms?|ohms?)(?![A-Za-z])/g,
      'Ω'
    );

    // Keep resistors that are not explicitly labelled X_L, X_C, or Z
    const pureResistors = resistors.filter(r => {
      if (/^(X_?L|X_?C|Z)/i.test(r.label)) return false;
      const isSameAsXL = xlMatches.some(x => Math.abs(x.baseVal - r.baseVal) < 1e-9 && !r.label);
      const isSameAsXC = xcMatches.some(x => Math.abs(x.baseVal - r.baseVal) < 1e-9 && !r.label);
      const isSameAsZ = zMatches.some(z => Math.abs(z.baseVal - r.baseVal) < 1e-9 && !r.label);
      return !(isSameAsXL || isSameAsXC || isSameAsZ);
    });

    // Inductors (H)
    const inductors = extractAllMatches(
      clean,
      /(?:\b(L(?:_\{?[0-9a-zA-Z]+\}?)?)\s*=\s*)?(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|M)?H\b/g,
      'H'
    );

    // Capacitors (F)
    const capacitors = extractAllMatches(
      clean,
      /(?:\b(C(?:_\{?[0-9a-zA-Z]+\}?)?)\s*=\s*)?(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|M)?F\b/g,
      'F'
    );

    // Voltage (V)
    const voltages = extractAllMatches(
      clean,
      /(?:\b(V(?:_\{?[0-9a-zA-Z]+\}?)?|E)\s*=\s*)?(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|K|M)?V(?![A-Za-z])\b/g,
      'V'
    );

    // Current (A)
    const currents = extractAllMatches(
      clean,
      /(?:\b(I(?:_\{?[0-9a-zA-Z]+\}?)?)\s*=\s*)?(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|K|M)?A(?![A-Za-z])\b/g,
      'A'
    );

    // Frequency (Hz)
    const frequencies = extractAllMatches(
      clean,
      /(?:\b(f(?:_\{?[0-9a-zA-Z]+\}?)?)\s*=\s*)?(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|K|M|G)?Hz\b/g,
      'Hz'
    );

    // Angular velocity omega (rad/s)
    let omega = null;
    const omegaMatch = clean.match(/(?:ω|omega)\s*=\s*(\d+(?:\.\d+)?)\s*(?:rad\/s)?/i);
    if (omegaMatch) omega = parseFloat(omegaMatch[1]);

    // Sinusoidal expression: e.g. v(t) = 325 sin(314t + 30deg) or 100 sin(100πt - 45deg)
    let sinVm = null;
    let sinOmega = null;
    let sinPhaseDeg = 0;
    let hasSinExpr = false;
    const sinMatch = clean.match(/(\d+(?:\.\d+)?)\s*sin\s*\(\s*([^)]+)\)/i);
    if (sinMatch) {
      hasSinExpr = true;
      sinVm = parseFloat(sinMatch[1]);
      const inner = sinMatch[2];
      const wPiMatch = inner.match(/(\d+(?:\.\d+)?)\s*π\s*\*?\s*t/i);
      const wNumMatch = inner.match(/(\d+(?:\.\d+)?)\s*\*?\s*t/i);
      if (wPiMatch) {
        sinOmega = parseFloat(wPiMatch[1]) * Math.PI;
      } else if (wNumMatch) {
        sinOmega = parseFloat(wNumMatch[1]);
      }

      const phaseDegMatch = inner.match(/([+-])\s*(\d+(?:\.\d+)?)\s*deg/i);
      const phaseRadMatch = inner.match(/([+-])\s*(?:(\d+(?:\.\d+)?)\s*)?π\s*\/\s*(\d+(?:\.\d+)?)/i);
      if (phaseDegMatch) {
        const sign = phaseDegMatch[1] === '-' ? -1 : 1;
        sinPhaseDeg = sign * parseFloat(phaseDegMatch[2]);
      } else if (phaseRadMatch) {
        const sign = phaseRadMatch[1] === '-' ? -1 : 1;
        const num = phaseRadMatch[2] ? parseFloat(phaseRadMatch[2]) : 1;
        const den = parseFloat(phaseRadMatch[3]);
        if (den > 0) sinPhaseDeg = sign * (num / den) * 180;
      }
    }

    // General angle in degrees
    let angleDeg = null;
    const degMatch = clean.match(/([+-]?\d+(?:\.\d+)?)\s*deg\b/i);
    if (degMatch) angleDeg = parseFloat(degMatch[1]);

    // Power quantities: P (W/kW), Q (VAR/kVAR), S (VA/kVA), PF
    const truePowers = extractAllMatches(
      clean,
      /(?:\b(P(?:_\{?[0-9a-zA-Z]+\}?)?)\s*=\s*)?(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|K|M)?W(?![A-Za-z])\b/g,
      'W'
    );
    const reactivePowers = extractAllMatches(
      clean,
      /(?:\b(Q(?:_\{?[0-9a-zA-Z]+\}?)?)\s*=\s*)?(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|K|M)?VAR\b/gi,
      'VAR'
    );
    const apparentPowers = extractAllMatches(
      clean,
      /(?:\b(S(?:_\{?[0-9a-zA-Z]+\}?)?)\s*=\s*)?(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m|k|K|M)?VA(?![Rra-zA-Z])\b/g,
      'VA'
    );

    let powerFactor = null;
    const pfMatch = clean.match(/(?:power factor|pf|cos\s*θ|cos\s*φ)\s*(?:of|=|:)?\s*(0?\.\d+|1(?:\.0+)?)/i);
    if (pfMatch) powerFactor = parseFloat(pfMatch[1]);

    // Time values (t = ... ms / s / μs, or τ = ... ms / s)
    const tauMatches = extractAllMatches(
      clean,
      /(?:τ|tau|time constant)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m)?s\b/gi,
      's'
    );
    const timeMatches = extractAllMatches(
      clean,
      /(?:\bt\s*=\s*|after\s+|at\s+)(\d+(?:\.\d+)?)\s*(p|n|μ|µ|u|m)?s\b/gi,
      's'
    );

    // Polar / Rectangular complex impedance check: e.g. Z = 30 + j40 or 50 ∠ 36.87deg
    let rectR = null;
    let rectX = null;
    const rectMatch = clean.match(/(\d+(?:\.\d+)?)\s*([+-])\s*j\s*(\d+(?:\.\d+)?)/i);
    if (rectMatch) {
      rectR = parseFloat(rectMatch[1]);
      rectX = (rectMatch[2] === '-' ? -1 : 1) * parseFloat(rectMatch[3]);
    }

    const isParallel = /\b(parallel|branches|current divider)\b/i.test(clean);
    const isLeading = /\bleading\b/i.test(clean);
    const isLagging = /\blagging\b/i.test(clean);
    const isDischarging = /\b(discharg|decay|switch opens|shorted across)\b/i.test(clean);
    const isCharging = /\b(charg|step voltage|switch closes|connected to a \d+)\b/i.test(clean);

    return {
      clean,
      lower,
      topicTitle,
      modId,
      resistors: pureResistors,
      xl: xlMatches[0] || null,
      xc: xcMatches[0] || null,
      z: zMatches[0] || null,
      inductors,
      capacitors,
      voltages,
      currents,
      frequencies,
      omega,
      hasSinExpr,
      sinVm,
      sinOmega,
      sinPhaseDeg,
      angleDeg,
      truePowers,
      reactivePowers,
      apparentPowers,
      powerFactor,
      tau: tauMatches[0] || null,
      targetTime: timeMatches[0] || null,
      rectR,
      rectX,
      isParallel,
      isLeading,
      isLagging,
      isDischarging,
      isCharging
    };
  }

  // =========================================================================
  // DIAGRAM SELECTOR (Chooses exact visualiser based on parsed parameters)
  // =========================================================================
  function buildVisualForParams(p) {
    if (!p) return null;

    // 1. RC / RL EXPONENTIAL TRANSIENT CURVES
    const isTransient =
      /(transient|time constant|τ|tau|charg|discharg|e\^\{?-t|exponential)/i.test(p.clean) &&
      ((p.resistors.length > 0 && (p.capacitors.length > 0 || p.inductors.length > 0)) || p.tau !== null);

    if (isTransient) {
      const d1 = renderTransientSVG(p);
      return d1 ? { ...d1, kind: 'transient' } : null;
    }

    // 2. AC POWER TRIANGLE (P, Q, S, PF)
    const isPowerTriangle =
      (p.truePowers.length > 0 && (p.reactivePowers.length > 0 || p.apparentPowers.length > 0 || p.powerFactor !== null)) ||
      (p.apparentPowers.length > 0 && (p.reactivePowers.length > 0 || p.powerFactor !== null)) ||
      /(power triangle|apparent power|reactive power|power factor)/i.test(p.clean);

    if (isPowerTriangle) {
      const d2 = renderPowerTriangleSVG(p);
      return d2 ? { ...d2, kind: 'power' } : null;
    }

    // 3. IMPEDANCE TRIANGLE (R, X, Z)
    const hasReactanceOrComplex =
      p.rectR !== null ||
      (p.resistors.length > 0 && (p.xl !== null || p.xc !== null || p.z !== null)) ||
      (p.xl !== null && p.xc !== null) ||
      /(impedance triangle|rectangular|polar form|complex impedance|phase angle.*impedance|impedance.*phase angle)/i.test(p.clean);

    // If physical L & C components are given without pre-computed XL/XC, draw the RLC circuit schematic instead
    const hasPhysicalRLC = p.inductors.length > 0 || p.capacitors.length > 0;
    if (hasReactanceOrComplex && !hasPhysicalRLC) {
      const d3 = renderImpedanceTriangleSVG(p);
      return d3 ? { ...d3, kind: 'impedance' } : null;
    }

    // 4. SINUSOIDAL PHASE-SHIFT WAVEFORM PLOT
    const isWaveform =
      p.hasSinExpr ||
      /(sinusoid|waveform|instantaneous|angular velocity|periodic time|phase shift|phase difference|rms)/i.test(p.clean);

    if (isWaveform && (p.hasSinExpr || p.voltages.length > 0 || p.currents.length > 0 || p.frequencies.length > 0 || p.omega !== null)) {
      const d4 = renderSinusoidSVG(p);
      return d4 ? { ...d4, kind: 'sinusoid' } : null;
    }

    // 5. SERIES / PARALLEL RLC (OR RESISTIVE) CIRCUIT SCHEMATIC
    const hasCircuitComponents =
      p.resistors.length > 0 || p.inductors.length > 0 || p.capacitors.length > 0;

    if (hasCircuitComponents) {
      const d5 = renderCircuitSchematicSVG(p);
      return d5 ? { ...d5, kind: 'schematic' } : null;
    }

    return null;
  }

  // =========================================================================
  // SVG 1: SERIES / PARALLEL RLC CIRCUIT SCHEMATIC
  // =========================================================================
  function renderCircuitSchematicSVG(p) {
    const W = 460;
    const H = 215;

    const vSupply = p.voltages[0] ? p.voltages[0].display : '';
    const fSupply = p.frequencies[0] ? p.frequencies[0].display : '';
    const iSupply = p.currents[0] ? p.currents[0].display : '';
    const isAC = Boolean(fSupply || p.inductors.length > 0 || p.capacitors.length > 0 || p.xl || p.xc || /\bAC\b/i.test(p.clean));

    // Build ordered list of components to render
    const components = [];
    p.resistors.forEach((r, i) => {
      const tag = r.label ? r.label.replace(/[{}]/g, '') : (p.resistors.length > 1 ? `R${i + 1}` : 'R');
      components.push({ type: 'R', tag, val: r.display });
    });
    p.inductors.forEach((l, i) => {
      const tag = l.label ? l.label.replace(/[{}]/g, '') : (p.inductors.length > 1 ? `L${i + 1}` : 'L');
      components.push({ type: 'L', tag, val: l.display });
    });
    if (p.inductors.length === 0 && p.xl) {
      components.push({ type: 'L', tag: 'XL', val: p.xl.display });
    }
    p.capacitors.forEach((c, i) => {
      const tag = c.label ? c.label.replace(/[{}]/g, '') : (p.capacitors.length > 1 ? `C${i + 1}` : 'C');
      components.push({ type: 'C', tag, val: c.display });
    });
    if (p.capacitors.length === 0 && p.xc) {
      components.push({ type: 'C', tag: 'XC', val: p.xc.display });
    }

    if (components.length === 0) return null;

    const maxShow = components.slice(0, 4);
    const topologyTitle = p.isParallel
      ? `Parallel ${isAC ? 'AC' : 'DC'} Circuit Schematic`
      : `Series ${isAC ? 'AC' : 'DC'} Circuit Schematic`;

    let svgBody = '';

    // Left Source Symbol at x = 68, y = 42..172
    const srcX = 68;
    const topY = 42;
    const botY = 172;
    const midY = (topY + botY) / 2;

    // Source vertical wires + circle
    svgBody += `
      <line x1="${srcX}" y1="${topY}" x2="${srcX}" y2="${midY - 22}" stroke="#64748b" stroke-width="2.2"/>
      <line x1="${srcX}" y1="${midY + 22}" x2="${srcX}" y2="${botY}" stroke="#64748b" stroke-width="2.2"/>
      <circle cx="${srcX}" cy="${midY}" r="22" fill="var(--vis-panel)" stroke="#38bdf8" stroke-width="2.2"/>
    `;

    if (isAC) {
      svgBody += `
        <path d="M ${srcX - 11} ${midY} Q ${srcX - 5.5} ${midY - 10}, ${srcX} ${midY} T ${srcX + 11} ${midY}" fill="none" stroke="#38bdf8" stroke-width="2.2"/>
      `;
    } else {
      svgBody += `
        <line x1="${srcX - 9}" y1="${midY - 5}" x2="${srcX + 9}" y2="${midY - 5}" stroke="#38bdf8" stroke-width="2.5"/>
        <line x1="${srcX - 5}" y1="${midY + 5}" x2="${srcX + 5}" y2="${midY + 5}" stroke="#38bdf8" stroke-width="2.5"/>
        <text x="${srcX - 16}" y="${midY - 10}" fill="#38bdf8" font-size="11" font-weight="bold">+</text>
      `;
    }

    if (vSupply) {
      svgBody += `<text x="${srcX}" y="${midY + 37}" fill="var(--vis-text)" font-size="11" font-weight="bold" text-anchor="middle">${vSupply}</text>`;
    }
    if (fSupply) {
      svgBody += `<text x="${srcX}" y="${midY + 50}" fill="var(--vis-muted)" font-size="10" text-anchor="middle">${fSupply}</text>`;
    }

    // Current arrow if current is specified
    if (iSupply) {
      svgBody += `
        <line x1="92" y1="${topY - 10}" x2="128" y2="${topY - 10}" stroke="#34d399" stroke-width="1.8"/>
        <polygon points="128,${topY - 14} 136,${topY - 10} 128,${topY - 6}" fill="#34d399"/>
        <text x="114" y="${topY - 16}" fill="#34d399" font-size="10" font-weight="bold" text-anchor="middle">I = ${iSupply}</text>
      `;
    }

    if (p.isParallel && maxShow.length >= 2) {
      // PARALLEL BRANCHES LAYOUT
      const startX = 165;
      const endX = 405;
      const stepX = (endX - startX) / (maxShow.length - 1);

      svgBody += `
        <line x1="${srcX}" y1="${topY}" x2="${endX}" y2="${topY}" stroke="#64748b" stroke-width="2.2"/>
        <line x1="${srcX}" y1="${botY}" x2="${endX}" y2="${botY}" stroke="#64748b" stroke-width="2.2"/>
      `;

      maxShow.forEach((comp, idx) => {
        const bx = startX + idx * stepX;
        svgBody += `<circle cx="${bx}" cy="${topY}" r="3.2" fill="var(--vis-muted)"/>`;
        svgBody += `<circle cx="${bx}" cy="${botY}" r="3.2" fill="var(--vis-muted)"/>`;
        svgBody += drawVerticalComponent(bx, topY, botY, comp);
      });
    } else {
      // SERIES LOOP LAYOUT
      const rightX = 415;
      const spanStart = 115;
      const spanEnd = 395;
      const segW = (spanEnd - spanStart) / maxShow.length;

      svgBody += `
        <line x1="${srcX}" y1="${topY}" x2="${spanStart}" y2="${topY}" stroke="#64748b" stroke-width="2.2"/>
        <line x1="${spanEnd}" y1="${topY}" x2="${rightX}" y2="${topY}" stroke="#64748b" stroke-width="2.2"/>
        <line x1="${rightX}" y1="${topY}" x2="${rightX}" y2="${botY}" stroke="#64748b" stroke-width="2.2"/>
        <line x1="${srcX}" y1="${botY}" x2="${rightX}" y2="${botY}" stroke="#64748b" stroke-width="2.2"/>
      `;

      maxShow.forEach((comp, idx) => {
        const x1 = spanStart + idx * segW;
        const x2 = x1 + segW;
        svgBody += drawHorizontalComponent(x1, x2, topY, comp);
      });
    }

    const svg = `
      <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto max-h-56 select-none" role="img" aria-label="${topologyTitle}">
        <rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="var(--vis-bg)"/>
        ${svgBody}
      </svg>
    `;

    return { title: topologyTitle, svg };
  }

  function drawHorizontalComponent(x1, x2, y, comp) {
    const cx = (x1 + x2) / 2;
    let out = '';

    if (comp.type === 'R') {
      const boxW = 42;
      const boxH = 16;
      out += `
        <line x1="${x1}" y1="${y}" x2="${cx - boxW / 2}" y2="${y}" stroke="#64748b" stroke-width="2.2"/>
        <rect x="${cx - boxW / 2}" y="${y - boxH / 2}" width="${boxW}" height="${boxH}" rx="3" fill="var(--vis-panel)" stroke="#facc15" stroke-width="2.2"/>
        <line x1="${cx + boxW / 2}" y1="${y}" x2="${x2}" y2="${y}" stroke="#64748b" stroke-width="2.2"/>
        <text x="${cx}" y="${y - 14}" fill="#facc15" font-size="11" font-weight="bold" text-anchor="middle">${comp.tag}</text>
        <text x="${cx}" y="${y + 22}" fill="var(--vis-text)" font-size="10.5" font-family="monospace" text-anchor="middle">${comp.val}</text>
      `;
    } else if (comp.type === 'L') {
      const coilW = 44;
      const startX = cx - coilW / 2;
      const step = coilW / 4;
      let arcs = `M ${startX} ${y}`;
      for (let i = 0; i < 4; i++) {
        const ax1 = startX + i * step;
        const ax2 = ax1 + step;
        arcs += ` A ${step / 2} 8 0 0 1 ${ax2} ${y}`;
      }
      out += `
        <line x1="${x1}" y1="${y}" x2="${startX}" y2="${y}" stroke="#64748b" stroke-width="2.2"/>
        <path d="${arcs}" fill="none" stroke="#38bdf8" stroke-width="2.3"/>
        <line x1="${startX + coilW}" y1="${y}" x2="${x2}" y2="${y}" stroke="#64748b" stroke-width="2.2"/>
        <text x="${cx}" y="${y - 14}" fill="#38bdf8" font-size="11" font-weight="bold" text-anchor="middle">${comp.tag}</text>
        <text x="${cx}" y="${y + 22}" fill="var(--vis-text)" font-size="10.5" font-family="monospace" text-anchor="middle">${comp.val}</text>
      `;
    } else if (comp.type === 'C') {
      const gap = 8;
      const plateH = 22;
      out += `
        <line x1="${x1}" y1="${y}" x2="${cx - gap / 2}" y2="${y}" stroke="#64748b" stroke-width="2.2"/>
        <line x1="${cx - gap / 2}" y1="${y - plateH / 2}" x2="${cx - gap / 2}" y2="${y + plateH / 2}" stroke="#c084fc" stroke-width="2.6"/>
        <line x1="${cx + gap / 2}" y1="${y - plateH / 2}" x2="${cx + gap / 2}" y2="${y + plateH / 2}" stroke="#c084fc" stroke-width="2.6"/>
        <line x1="${cx + gap / 2}" y1="${y}" x2="${x2}" y2="${y}" stroke="#64748b" stroke-width="2.2"/>
        <text x="${cx}" y="${y - 16}" fill="#c084fc" font-size="11" font-weight="bold" text-anchor="middle">${comp.tag}</text>
        <text x="${cx}" y="${y + 24}" fill="var(--vis-text)" font-size="10.5" font-family="monospace" text-anchor="middle">${comp.val}</text>
      `;
    }
    return out;
  }

  function drawVerticalComponent(x, y1, y2, comp) {
    const cy = (y1 + y2) / 2;
    let out = '';

    if (comp.type === 'R') {
      const boxW = 16;
      const boxH = 42;
      out += `
        <line x1="${x}" y1="${y1}" x2="${x}" y2="${cy - boxH / 2}" stroke="#64748b" stroke-width="2.2"/>
        <rect x="${x - boxW / 2}" y="${cy - boxH / 2}" width="${boxW}" height="${boxH}" rx="3" fill="var(--vis-panel)" stroke="#facc15" stroke-width="2.2"/>
        <line x1="${x}" y1="${cy + boxH / 2}" x2="${x}" y2="${y2}" stroke="#64748b" stroke-width="2.2"/>
        <text x="${x + 13}" y="${cy - 4}" fill="#facc15" font-size="11" font-weight="bold" text-anchor="start">${comp.tag}</text>
        <text x="${x + 13}" y="${cy + 10}" fill="var(--vis-text)" font-size="10" font-family="monospace" text-anchor="start">${comp.val}</text>
      `;
    } else if (comp.type === 'L') {
      const coilH = 44;
      const startY = cy - coilH / 2;
      const step = coilH / 4;
      let arcs = `M ${x} ${startY}`;
      for (let i = 0; i < 4; i++) {
        const ay1 = startY + i * step;
        const ay2 = ay1 + step;
        arcs += ` A 8 ${step / 2} 0 0 1 ${x} ${ay2}`;
      }
      out += `
        <line x1="${x}" y1="${y1}" x2="${x}" y2="${startY}" stroke="#64748b" stroke-width="2.2"/>
        <path d="${arcs}" fill="none" stroke="#38bdf8" stroke-width="2.3"/>
        <line x1="${x}" y1="${startY + coilH}" x2="${x}" y2="${y2}" stroke="#64748b" stroke-width="2.2"/>
        <text x="${x + 13}" y="${cy - 4}" fill="#38bdf8" font-size="11" font-weight="bold" text-anchor="start">${comp.tag}</text>
        <text x="${x + 13}" y="${cy + 10}" fill="var(--vis-text)" font-size="10" font-family="monospace" text-anchor="start">${comp.val}</text>
      `;
    } else if (comp.type === 'C') {
      const gap = 8;
      const plateW = 22;
      out += `
        <line x1="${x}" y1="${y1}" x2="${x}" y2="${cy - gap / 2}" stroke="#64748b" stroke-width="2.2"/>
        <line x1="${x - plateW / 2}" y1="${cy - gap / 2}" x2="${x + plateW / 2}" y2="${cy - gap / 2}" stroke="#c084fc" stroke-width="2.6"/>
        <line x1="${x - plateW / 2}" y1="${cy + gap / 2}" x2="${x + plateW / 2}" y2="${cy + gap / 2}" stroke="#c084fc" stroke-width="2.6"/>
        <line x1="${x}" y1="${cy + gap / 2}" x2="${x}" y2="${y2}" stroke="#64748b" stroke-width="2.2"/>
        <text x="${x + 15}" y="${cy - 4}" fill="#c084fc" font-size="11" font-weight="bold" text-anchor="start">${comp.tag}</text>
        <text x="${x + 15}" y="${cy + 10}" fill="var(--vis-text)" font-size="10" font-family="monospace" text-anchor="start">${comp.val}</text>
      `;
    }
    return out;
  }

  // =========================================================================
  // SVG 2: IMPEDANCE TRIANGLE (R, X, Z)
  // =========================================================================
  function renderImpedanceTriangleSVG(p) {
    const W = 440;
    const H = 220;

    const rVal = p.rectR !== null ? p.rectR : (p.resistors[0] ? p.resistors[0].baseVal : null);
    let xNet = null;
    if (p.rectX !== null) {
      xNet = p.rectX;
    } else if (p.xl && p.xc) {
      xNet = p.xl.baseVal - p.xc.baseVal;
    } else if (p.xl) {
      xNet = p.xl.baseVal;
    } else if (p.xc) {
      xNet = -p.xc.baseVal;
    }

    const isCapacitive = (xNet !== null && xNet < 0) || (p.xc !== null && p.xl === null) || /capacitive/i.test(p.clean);

    const rLabel = rVal !== null ? `R = ${formatEng(rVal, 'Ω')}` : 'R (Resistance)';
    const xLabel = xNet !== null
      ? `X = ${xNet >= 0 ? '+' : '−'}${formatEng(Math.abs(xNet), 'Ω')}`
      : (p.xl ? `XL = ${p.xl.display}` : (p.xc ? `XC = ${p.xc.display}` : 'X = XL − XC'));
    const zLabel = p.z ? `Z = ${p.z.display}` : 'Z = √(R² + X²)';
    const angleLabel = p.angleDeg !== null ? `θ = ${p.angleDeg}°` : 'θ';

    // Geometry: inductive points UP, capacitive points DOWN
    const x0 = 90;
    const x1 = 300;
    const yBase = isCapacitive ? 55 : 168;
    const yTip = isCapacitive ? 168 : 55;
    const sqDir = isCapacitive ? 1 : -1;

    const svg = `
      <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto max-h-56 select-none" role="img" aria-label="Impedance Triangle">
        <rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="var(--vis-bg)"/>
        <!-- Reference Real Axis -->
        <line x1="45" y1="${yBase}" x2="385" y2="${yBase}" stroke="var(--vis-panel2)" stroke-width="1.5" stroke-dasharray="4 4"/>
        <text x="392" y="${yBase + 4}" fill="#64748b" font-size="10" font-family="monospace">+R</text>

        <!-- Right-Angle Marker -->
        <polyline points="${x1 - 14},${yBase} ${x1 - 14},${yBase + 14 * sqDir} ${x1},${yBase + 14 * sqDir}" fill="none" stroke="#64748b" stroke-width="1.5"/>

        <!-- Triangle Legs -->
        <!-- R (Horizontal) -->
        <line x1="${x0}" y1="${yBase}" x2="${x1}" y2="${yBase}" stroke="#34d399" stroke-width="3"/>
        <!-- X (Vertical) -->
        <line x1="${x1}" y1="${yBase}" x2="${x1}" y2="${yTip}" stroke="#38bdf8" stroke-width="3"/>
        <!-- Z (Hypotenuse) -->
        <line x1="${x0}" y1="${yBase}" x2="${x1}" y2="${yTip}" stroke="#facc15" stroke-width="3"/>

        <!-- Origin Dot & Angle Arc -->
        <circle cx="${x0}" cy="${yBase}" r="4" fill="var(--vis-text)"/>
        <path d="M ${x0 + 34} ${yBase} A 34 34 0 0 ${isCapacitive ? 1 : 0} ${x0 + 30} ${yBase + 16 * sqDir}" fill="none" stroke="var(--vis-muted)" stroke-width="1.5"/>
        <text x="${x0 + 44}" y="${yBase + 11 * sqDir}" fill="var(--vis-line)" font-size="11" font-weight="bold">${angleLabel}</text>

        <!-- Labels -->
        <text x="${(x0 + x1) / 2}" y="${yBase + (isCapacitive ? -10 : 18)}" fill="#34d399" font-size="11.5" font-weight="bold" text-anchor="middle">${rLabel}</text>
        <text x="${x1 + 12}" y="${(yBase + yTip) / 2 + 4}" fill="#38bdf8" font-size="11.5" font-weight="bold" text-anchor="start">${xLabel}</text>
        <text x="${(x0 + x1) / 2 - 14}" y="${(yBase + yTip) / 2 + (isCapacitive ? 16 : -10)}" fill="#facc15" font-size="11.5" font-weight="bold" text-anchor="end">${zLabel}</text>
      </svg>
    `;

    return {
      title: `Impedance Triangle (${isCapacitive ? 'Capacitive −j' : 'Inductive +j'})`,
      svg
    };
  }

  // =========================================================================
  // SVG 3: AC POWER TRIANGLE (P, Q, S)
  // =========================================================================
  function renderPowerTriangleSVG(p) {
    const W = 440;
    const H = 220;

    const pLabel = p.truePowers[0] ? `P = ${p.truePowers[0].display}` : 'P (True Power)';
    const qLabel = p.reactivePowers[0] ? `Q = ${p.reactivePowers[0].display}` : 'Q (Reactive)';
    const sLabel = p.apparentPowers[0] ? `S = ${p.apparentPowers[0].display}` : 'S (Apparent)';
    const pfLabel = p.powerFactor !== null
      ? `PF = cos θ = ${p.powerFactor}`
      : (p.angleDeg !== null ? `θ = ${p.angleDeg}°` : 'cos θ');

    const isLeading = p.isLeading;
    const x0 = 88;
    const x1 = 300;
    const yBase = isLeading ? 55 : 168;
    const yTip = isLeading ? 168 : 55;
    const sqDir = isLeading ? 1 : -1;

    const svg = `
      <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto max-h-56 select-none" role="img" aria-label="AC Power Triangle">
        <rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="var(--vis-bg)"/>
        <line x1="45" y1="${yBase}" x2="385" y2="${yBase}" stroke="var(--vis-panel2)" stroke-width="1.5" stroke-dasharray="4 4"/>

        <!-- Right-Angle Marker -->
        <polyline points="${x1 - 14},${yBase} ${x1 - 14},${yBase + 14 * sqDir} ${x1},${yBase + 14 * sqDir}" fill="none" stroke="#64748b" stroke-width="1.5"/>

        <!-- Power Triangle Sides -->
        <line x1="${x0}" y1="${yBase}" x2="${x1}" y2="${yBase}" stroke="#34d399" stroke-width="3"/>
        <line x1="${x1}" y1="${yBase}" x2="${x1}" y2="${yTip}" stroke="#38bdf8" stroke-width="3"/>
        <line x1="${x0}" y1="${yBase}" x2="${x1}" y2="${yTip}" stroke="#facc15" stroke-width="3"/>

        <!-- Origin & PF Angle -->
        <circle cx="${x0}" cy="${yBase}" r="4" fill="var(--vis-text)"/>
        <path d="M ${x0 + 34} ${yBase} A 34 34 0 0 ${isLeading ? 1 : 0} ${x0 + 30} ${yBase + 16 * sqDir}" fill="none" stroke="var(--vis-muted)" stroke-width="1.5"/>
        <text x="${x0 + 44}" y="${yBase + 11 * sqDir}" fill="var(--vis-line)" font-size="10.5" font-weight="bold">${pfLabel}</text>

        <!-- Labels -->
        <text x="${(x0 + x1) / 2}" y="${yBase + (isLeading ? -10 : 18)}" fill="#34d399" font-size="11.5" font-weight="bold" text-anchor="middle">${pLabel}</text>
        <text x="${x1 + 12}" y="${(yBase + yTip) / 2 + 4}" fill="#38bdf8" font-size="11.5" font-weight="bold" text-anchor="start">${qLabel}</text>
        <text x="${(x0 + x1) / 2 - 14}" y="${(yBase + yTip) / 2 + (isLeading ? 16 : -10)}" fill="#facc15" font-size="11.5" font-weight="bold" text-anchor="end">${sLabel}</text>
      </svg>
    `;

    return {
      title: `AC Power Triangle (${isLeading ? 'Leading PF' : 'Lagging PF'})`,
      svg
    };
  }

  // =========================================================================
  // SVG 4: SINUSOIDAL VOLTAGE / CURRENT PHASE-SHIFT PLOT
  // =========================================================================
  function renderSinusoidSVG(p) {
    const W = 460;
    const H = 215;

    const vm = p.sinVm || (p.voltages[0] ? p.voltages[0].baseVal : 100);
    const phaseDeg = p.hasSinExpr ? p.sinPhaseDeg : (p.angleDeg || 0);
    const phaseRad = (phaseDeg * Math.PI) / 180;

    let freqHz = p.frequencies[0] ? p.frequencies[0].baseVal : null;
    if (!freqHz && p.sinOmega) freqHz = p.sinOmega / (2 * Math.PI);
    if (!freqHz && p.omega) freqHz = p.omega / (2 * Math.PI);

    const showSecondaryWave = /(lag|lead|phase difference|phase shift|current)/i.test(p.clean) && (phaseDeg !== 0 || p.isLeading || p.isLagging);
    const effectiveShiftDeg = phaseDeg !== 0 ? phaseDeg : (p.isLeading ? 45 : (p.isLagging ? -45 : 0));
    const effectiveShiftRad = (effectiveShiftDeg * Math.PI) / 180;

    const padL = 56;
    const padR = 22;
    const padT = 26;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const midY = padT + plotH / 2;
    const ampPx = plotH * 0.42;

    // Build 1.5 cycles (0 to 3π)
    const totalRad = 3 * Math.PI;
    const steps = 140;
    const ptsMain = [];
    const ptsRef = [];

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const theta = u * totalRad;
      const x = padL + u * plotW;

      if (showSecondaryWave) {
        // Reference voltage v(t) = Vm sin(ωt), plus shifted current i(t) = Im sin(ωt + φ)
        const yV = midY - ampPx * Math.sin(theta);
        const yI = midY - (ampPx * 0.72) * Math.sin(theta + effectiveShiftRad);
        ptsMain.push(`${x.toFixed(1)},${yV.toFixed(1)}`);
        ptsRef.push(`${x.toFixed(1)},${yI.toFixed(1)}`);
      } else {
        const yV = midY - ampPx * Math.sin(theta + phaseRad);
        ptsMain.push(`${x.toFixed(1)},${yV.toFixed(1)}`);
      }
    }

    const vmStr = formatEng(vm, 'V', 1);
    const freqStr = freqHz ? `f = ${formatEng(freqHz, 'Hz', 1)}` : (p.omega || p.sinOmega ? `ω = ${Math.round(p.omega || p.sinOmega)} rad/s` : '');
    const phaseStr = effectiveShiftDeg !== 0
      ? `φ = ${effectiveShiftDeg > 0 ? '+' : ''}${Number(effectiveShiftDeg.toFixed(1))}° (${effectiveShiftDeg > 0 ? 'Leading' : 'Lagging'})`
      : 'φ = 0° (In Phase)';

    const svg = `
      <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto max-h-56 select-none" role="img" aria-label="Sinusoidal AC Waveform">
        <rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="var(--vis-bg)"/>

        <!-- Amplitude Guides -->
        <line x1="${padL}" y1="${midY - ampPx}" x2="${W - padR}" y2="${midY - ampPx}" stroke="var(--vis-panel2)" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="${padL}" y1="${midY + ampPx}" x2="${W - padR}" y2="${midY + ampPx}" stroke="var(--vis-panel2)" stroke-width="1" stroke-dasharray="3 3"/>

        <!-- Axes -->
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="var(--vis-muted)" stroke-width="1.5"/>
        <line x1="${padL}" y1="${midY}" x2="${W - padR}" y2="${midY}" stroke="var(--vis-muted)" stroke-width="1.5"/>

        <!-- Y-Axis Labels -->
        <text x="${padL - 6}" y="${midY - ampPx + 4}" fill="#facc15" font-size="9.5" font-family="monospace" text-anchor="end">+${vmStr}</text>
        <text x="${padL - 6}" y="${midY + 3}" fill="var(--vis-muted)" font-size="9.5" font-family="monospace" text-anchor="end">0</text>
        <text x="${padL - 6}" y="${midY + ampPx + 4}" fill="#facc15" font-size="9.5" font-family="monospace" text-anchor="end">-${vmStr}</text>

        <!-- Secondary Shifted Wave (if phase shift between v and i) -->
        ${showSecondaryWave ? `<polyline points="${ptsRef.join(' ')}" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="5 3"/>` : ''}

        <!-- Primary Sine Wave -->
        <polyline points="${ptsMain.join(' ')}" fill="none" stroke="#facc15" stroke-width="2.6"/>

        <!-- Top Legend -->
        <text x="${padL + 6}" y="16" fill="#facc15" font-size="10.5" font-weight="bold">v(t) ${freqStr ? '• ' + freqStr : ''}</text>
        <text x="${W - padR}" y="16" fill="${showSecondaryWave ? '#38bdf8' : 'var(--vis-line)'}" font-size="10.5" font-weight="bold" text-anchor="end">${phaseStr}</text>

        <!-- X-Axis Angle Ticks -->
        <text x="${padL + plotW * (1 / 3)}" y="${H - 12}" fill="#64748b" font-size="9.5" font-family="monospace" text-anchor="middle">π (180°)</text>
        <text x="${padL + plotW * (2 / 3)}" y="${H - 12}" fill="#64748b" font-size="9.5" font-family="monospace" text-anchor="middle">2π (360°)</text>
        <text x="${W - padR}" y="${H - 12}" fill="#64748b" font-size="9.5" font-family="monospace" text-anchor="end">ωt</text>
      </svg>
    `;

    return {
      title: 'Sinusoidal Waveform & Phase Plot',
      svg
    };
  }

  // =========================================================================
  // SVG 5: RC / RL EXPONENTIAL CHARGE / DISCHARGE CURVE
  // =========================================================================
  function renderTransientSVG(p) {
    const W = 460;
    const H = 220;

    const isRL = p.inductors.length > 0 && p.capacitors.length === 0;
    const discharging = p.isDischarging && !p.isCharging;

    // Compute exact time constant τ from R & C (or L / R) if present
    let tauSec = p.tau ? p.tau.baseVal : null;
    if (!tauSec && p.resistors[0]) {
      const rVal = p.resistors[0].baseVal;
      if (p.capacitors[0]) {
        tauSec = rVal * p.capacitors[0].baseVal;
      } else if (p.inductors[0]) {
        tauSec = p.inductors[0].baseVal / rVal;
      }
    }

    const vMax = p.voltages[0] ? p.voltages[0].baseVal : (isRL && p.currents[0] ? p.currents[0].baseVal : 10);
    const maxUnit = isRL && !p.voltages[0] ? 'A' : 'V';
    const maxLabel = formatEng(vMax, maxUnit, 1);
    const tauLabel = tauSec ? `τ = ${formatEng(tauSec, 's', 2)}` : '1τ';

    const padL = 54;
    const padR = 24;
    const padT = 26;
    const padB = 32;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const x0 = padL;
    const yBot = H - padB;
    const yTop = padT;

    // Build curve from t = 0 to t = 5τ
    const steps = 100;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const tOverTau = (i / steps) * 5;
      const normY = discharging ? Math.exp(-tOverTau) : (1 - Math.exp(-tOverTau));
      const px = x0 + (i / steps) * plotW;
      const py = yBot - normY * plotH;
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }

    // 1τ point coordinates
    const x1Tau = x0 + (1 / 5) * plotW;
    const norm1Tau = discharging ? 0.3679 : 0.6321;
    const y1Tau = yBot - norm1Tau * plotH;
    const val1Tau = formatEng(vMax * norm1Tau, maxUnit, 1);

    // Optional target time t marker if specified in question
    let targetMarkerSvg = '';
    if (tauSec && p.targetTime && p.targetTime.baseVal > 0) {
      const ratio = p.targetTime.baseVal / tauSec;
      if (ratio > 0 && ratio <= 5.2) {
        const clampedRatio = Math.min(ratio, 5);
        const tx = x0 + (clampedRatio / 5) * plotW;
        const normT = discharging ? Math.exp(-clampedRatio) : (1 - Math.exp(-clampedRatio));
        const ty = yBot - normT * plotH;
        targetMarkerSvg = `
          <line x1="${tx.toFixed(1)}" y1="${yBot}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3 3"/>
          <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="4.5" fill="#38bdf8" stroke="var(--vis-bg)" stroke-width="1.5"/>
          <text x="${Math.min(tx + 6, W - 75).toFixed(1)}" y="${Math.max(ty - 8, yTop + 12).toFixed(1)}" fill="#38bdf8" font-size="10" font-weight="bold">t = ${p.targetTime.display}</text>
        `;
      }
    }

    const curveColor = discharging ? '#f59e0b' : '#34d399';
    const modeTitle = `${isRL ? 'RL' : 'RC'} Exponential ${discharging ? 'Discharge' : 'Charge'} Curve`;

    const svg = `
      <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto max-h-56 select-none" role="img" aria-label="${modeTitle}">
        <rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="var(--vis-bg)"/>

        <!-- Steady-State Asymptote -->
        <line x1="${x0}" y1="${yTop}" x2="${W - padR}" y2="${yTop}" stroke="var(--vis-panel2)" stroke-width="1.2" stroke-dasharray="4 4"/>
        <text x="${x0 - 6}" y="${yTop + 4}" fill="var(--vis-text)" font-size="10" font-family="monospace" text-anchor="end">${maxLabel}</text>
        <text x="${x0 - 6}" y="${yBot + 3}" fill="var(--vis-muted)" font-size="10" font-family="monospace" text-anchor="end">0</text>

        <!-- Axes -->
        <line x1="${x0}" y1="${yTop}" x2="${x0}" y2="${yBot}" stroke="var(--vis-muted)" stroke-width="1.5"/>
        <line x1="${x0}" y1="${yBot}" x2="${W - padR}" y2="${yBot}" stroke="var(--vis-muted)" stroke-width="1.5"/>

        <!-- 1τ Reference Guides -->
        <line x1="${x1Tau.toFixed(1)}" y1="${yBot}" x2="${x1Tau.toFixed(1)}" y2="${y1Tau.toFixed(1)}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 3"/>
        <line x1="${x0}" y1="${y1Tau.toFixed(1)}" x2="${x1Tau.toFixed(1)}" y2="${y1Tau.toFixed(1)}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 3"/>

        <!-- Exponential Curve -->
        <polyline points="${pts.join(' ')}" fill="none" stroke="${curveColor}" stroke-width="2.8"/>

        <!-- 1τ Dot & Label -->
        <circle cx="${x1Tau.toFixed(1)}" cy="${y1Tau.toFixed(1)}" r="4" fill="${curveColor}"/>
        <text x="${(x1Tau + 6).toFixed(1)}" y="${(y1Tau + (discharging ? -6 : 12)).toFixed(1)}" fill="${curveColor}" font-size="10" font-weight="bold">
          ${discharging ? '36.8%' : '63.2%'} (${val1Tau})
        </text>

        ${targetMarkerSvg}

        <!-- Time Axis Labels -->
        <text x="${x1Tau.toFixed(1)}" y="${H - 12}" fill="var(--vis-line)" font-size="10" font-family="monospace" text-anchor="middle">${tauLabel}</text>
        <text x="${W - padR}" y="${H - 12}" fill="#64748b" font-size="10" font-family="monospace" text-anchor="end">5τ (99.3%)</text>
      </svg>
    `;

    return {
      title: modeTitle,
      svg
    };
  }

  // =========================================================================
  // PUBLIC RENDERERS FOR QUIZ CARDS & LESSON VIEW
  // =========================================================================

  // =========================================================================
  // PLAIN-ENGLISH LEGEND (Sasha is studying for a Level 4 HNC with no prior
  // electrical background: every diagram explains itself — what each symbol
  // is, what it does, and what the picture is for — in plain words.)
  // =========================================================================
  function buildLegend(p, kind) {
    if (!p || !kind) return '';
    const lines = [];
    if (kind === 'schematic') {
      const isAC = Boolean(p.frequencies.length > 0 || p.inductors.length > 0 || p.capacitors.length > 0 || p.xl || p.xc || /\bAC\b/i.test(p.clean));
      lines.push('One loop of wire. The circle is the power supply — it pushes current around the loop.' + (isAC ? ' The wavy line inside it means AC: the current flows back and forth.' : ' This is a DC supply: the current flows one way round the loop.'));
      if (p.resistors.length > 0) lines.push('R is a resistor: it slows the current down and turns energy into heat.');
      if (p.inductors.length > 0 || p.xl) lines.push('L is an inductor: a coil of wire that stores energy as a magnetic field.');
      if (p.capacitors.length > 0 || p.xc) lines.push('C is a capacitor: two plates that store electric charge.');
      lines.push(p.isParallel
        ? 'The parts are in parallel — side by side, so every part gets the same voltage.'
        : 'The parts are in series — one after another in the same loop, so the same current flows through every part.');
    } else if (kind === 'impedance') {
      lines.push('The circuit boiled down to one triangle. The flat side (R) is the resistance. The upright side (X) is the reactance — the extra push-back from the coils and capacitors. The sloping side (Z) is the impedance: the total opposition to the current. The angle (\u03b8) tells you whether the current lags behind or leads the voltage.');
    } else if (kind === 'power') {
      lines.push('Three kinds of power. P is the real power that does the useful work, in watts. Q is the reactive power that sloshes back and forth without doing work, in VAR. S is the apparent power — the total the supply has to deliver, in VA. Power factor is P \u00f7 S: how much of what the supply delivers actually does useful work.');
    } else if (kind === 'sinusoid') {
      lines.push('Voltage and current drawn as waves over time. Where the two waves do not line up, the gap between them is the phase shift — it tells you the current is lagging behind or leading the voltage.');
    } else if (kind === 'transient') {
      lines.push('What happens just after a switch moves. The curve is the voltage (or current) rising or falling over time. \u03c4 (tau) is the time constant — roughly how long it takes to get about two-thirds (63%) of the way to its final value.');
    }
    if (lines.length === 0) return '';
    return lines.join(' ');
  }

  function renderCardHTML(diagram, badgeText = 'Live Parameter Visualiser', legendHtml = '') {
    return `
      <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3 flex flex-col justify-between space-y-2 h-full">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold text-indigo-300 flex items-center gap-1.5">
            <span>📐</span>
            <span>${diagram.title}</span>
          </span>
          <span class="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">${badgeText}</span>
        </div>
        <div class="w-full overflow-hidden rounded-lg border border-slate-800/80">
          ${diagram.svg}
        </div>
        ${legendHtml ? `<div class="pt-2 mt-1 border-t border-slate-800 text-xs text-slate-400 leading-relaxed"><span class="font-bold text-slate-300">What this shows: </span>${legendHtml}</div>` : ''}
      </div>
    `;
  }

  function renderForQuestion(questionObj, topic, containerEl) {
    if (!containerEl) return false;
    if (!questionObj) {
      containerEl.innerHTML = '';
      containerEl.classList.add('hidden');
      return false;
    }

    const combinedText = `${questionObj.question || ''} ${questionObj.unitBanner || ''}`;
    const params = parseElectricalParams(combinedText, topic);
    const diagram = buildVisualForParams(params);

    if (!diagram) {
      containerEl.innerHTML = '';
      containerEl.classList.add('hidden');
      return false;
    }

    containerEl.innerHTML = renderCardHTML(diagram, 'Question Values', buildLegend(params, diagram.kind));
    containerEl.classList.remove('hidden');
    return true;
  }

  function renderForLesson(topic, containerEl) {
    if (!containerEl) return false;
    if (!topic) {
      containerEl.innerHTML = '';
      containerEl.classList.add('hidden');
      return false;
    }

    const combinedText = `${topic.title || ''} ${topic.step4 || ''} ${topic.step3 || ''}`;
    const params = parseElectricalParams(combinedText, topic);
    const diagram = buildVisualForParams(params);

    if (!diagram) {
      containerEl.innerHTML = '';
      containerEl.classList.add('hidden');
      return false;
    }

    containerEl.innerHTML = renderCardHTML(diagram, 'Worked Example Diagram', buildLegend(params, diagram.kind));
    containerEl.classList.remove('hidden');
    return true;
  }

  return {
    parseElectricalParams,
    renderForQuestion,
    renderForLesson
  };
})();

window.VisualsModule = VisualsModule;
