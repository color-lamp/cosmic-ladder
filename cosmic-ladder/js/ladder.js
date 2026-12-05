/**
 * ladder.js — Cepheid-focused app controller.
 * The animation loop only draws the canvas and writes the time display;
 * DOM telemetry changes only when parameters / view are changed by the user.
 */
import * as astro from './astro.js';
import { Starfield } from './starfield.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/** Invalid, missing or non-finite values are shown as em dashes. */
function fmt(value, digits = 2) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
function fmtSci(value, digits = 2) {
  if (value === null || value === undefined || !Number.isFinite(value) || value === 0) return '—';
  return value.toExponential(digits);
}

const DEFAULTS = { P: 5.4, m: 4.07, dLy: 10 };

/** All presets are Cepheids — no Solar System / non-Cepheid presets. */
const PRESETS = {
  short: { P: 3.2, m: 9.2 },
  delta: { P: 5.4, m: 4.07 },
  supergiant: { P: 45, m: 8.5 },
  andromeda: { P: 30, m: 18.9 },
};

/** Distance slider: 0.1 → 300 ly on a log scale. */
const LOG_DISTANCE = {
  min: 0, max: 1000, step: 1,
  decode: (raw) => 0.1 * Math.pow(3000, raw / 1000),
  encode: (ly) => (1000 * Math.log10(ly / 0.1)) / Math.log10(3000),
  format: (ly) => ly < 10 ? `${ly.toFixed(2)} ly` : `${ly.toFixed(1)} ly`,
};

const P_SLIDER = {
  key: 'P', label: 'Pulsation period P', min: 1, max: 100, step: 0.1,
  format: (v) => `${v.toFixed(1)} d`,
};
const M_SLIDER = {
  key: 'm', label: 'Apparent magnitude m', min: -2, max: 26, step: 0.1,
  format: (v) => v.toFixed(1),
};

const VIEWS = {
  leavitt: {
    unit: 'd', rate: 1.2,
    title: '01 · Leavitt’s Period–Luminosity Law',
    caption: 'Brightness vs period (log) · each stem is one Cepheid',
    legend: 'cyan — selected Cepheid',
    explainer:
      'Longer-pulsing Cepheids are intrinsically brighter: M_V = −2.81·log₁₀(P) − 1.43 and ' +
      'L/L☉ = 10^(1.15·log₁₀(P) + 2.55). Each vertical stem spans the star’s brightness ' +
      'variation; the cyan marker is the selected Cepheid.',
    params: [P_SLIDER, M_SLIDER],
    readout: () => readout(),
    telemetry: () => telemetryRows('leavitt'),
  },
  star: {
    unit: 'd', rate: 1.2,
    title: '02 · Single Cepheid — Pulsation Analysis',
    caption: 'Expanding / brightening star with a live light curve',
    legend: 'amber — brightness · cyan — phase marker',
    explainer:
      'A Cepheid swells and brightens quickly, then fades more slowly. The pulsation period P ' +
      'sets its true luminosity: compare the small, less-luminous short-period star with the ' +
      'large, supergiant long-period star. The live curve shows brightness versus phase.',
    params: [P_SLIDER, M_SLIDER],
    readout: () => readout(),
    telemetry: () => telemetryRows('star'),
  },
  distance: {
    unit: 'd', rate: 1.2,
    title: '03 · Cepheid-to-Earth Distance Calculator',
    caption: '300 ly parallax ceiling vs standard-candle distance',
    legend: 'violet — parallax limit · cyan — Cepheid distance',
    explainer:
      'Parallax works only nearby: at 300 ly the angle is just 0.011 arcsec and becomes ' +
      'unmeasurable from the ground. For remote stars, Leavitt’s law gives M_V from P, then ' +
      'the distance modulus μ = m − M_V yields d(pc) = 10^((m−M_V+5)/5) — reaching galaxies.',
    params: [
      { key: 'dLy', label: 'Parallax target distance', ...LOG_DISTANCE },
      P_SLIDER,
      M_SLIDER,
    ],
    readout: () => readout(),
    telemetry: () => telemetryRows('distance'),
  },
};

function readout() {
  const d = astro.cepheidDistance(state.P, state.m);
  const distance = d === null ? '—'
    : d.dMpc >= 0.01 ? `${fmt(d.dMpc, 3)} Mpc`
      : `${fmt(d.dLy, 0)} ly`;
  return {
    distance,
    observable: `P = ${fmt(state.P, 1)} d · M_V = ${fmt(d && d.Mv)} · m = ${fmt(state.m, 1)}`,
  };
}

function telemetryRows(view) {
  const d = astro.cepheidDistance(state.P, state.m);
  const px = astro.parallaxAtDistanceLy(state.dLy);
  const rows = [];

  if (view === 'distance') {
    rows.push(
      ['Parallax target d', `${fmt(px && px.dLy, 2)} ly`],
      ['Target in parsecs', `${fmt(px && px.dPc)} pc`],
      ['Parallax angle p', px ? `${fmt(px.pArcsec, 4)}″` : '—'],
      ['p in milliarcsec', px ? `${fmt(px.pMas, 2)} mas` : '—'],
      ['300 ly parallax limit',
        px && px.beyondLimit ? 'EXCEEDED — parallax fails'
          : px && px.atLimit ? 'AT LIMIT — parallax marginal' : 'within range',
        false, Boolean(px && (px.beyondLimit || px.atLimit))],
      ['Cepheid period P', `${fmt(state.P, 1)} d`],
      ['Absolute magnitude M_V', fmt(d && d.Mv)],
      ['Distance modulus μ', fmt(d && d.mu)],
      ['Cepheid distance d', `${fmt(d && d.dPc, 0)} pc`],
      ['Distance in light-years', `${fmt(d && d.dLy, 0)} ly`],
      ['Distance in Mpc', fmt(d && d.dMpc, 4)],
    );
    return rows;
  }

  rows.push(
    ['Period P', `${fmt(state.P, 1)} d`],
    ['Absolute magnitude M_V', fmt(d && d.Mv)],
    ['Luminosity L/L☉', fmtSci(d && d.luminosity)],
    ['log₁₀(L/L☉)', fmt(astro.logLuminosity(state.P))],
    ['Apparent magnitude m', fmt(state.m, 1)],
    ['Distance to Earth', d ? `${fmt(d.dPc, 0)} pc` : '—'],
    ['In light-years', d ? `${fmt(d.dLy, 0)} ly` : '—'],
    ['In megaparsecs', fmt(d && d.dMpc, 4)],
  );
  if (view === 'star') rows.push(['Live pulsation phase & brightness', 'see canvas', true]);
  return rows;
}

const state = {
  view: 'leavitt',
  time: 0,
  playing: true,
  speed: 1,
  P: DEFAULTS.P,
  m: DEFAULTS.m,
  dLy: DEFAULTS.dLy,
};

let els = {};
let ctx;
let starfield;
let paramNodes = [];
let telemetryNodes = null;
let telemetrySignature = '';

/* ------------------------------------------------------------------ */
/* Boot + DOM                                                           */
/* ------------------------------------------------------------------ */

async function boot() {
  const response = await fetch('./modules/ladder.html');
  if (!response.ok) throw new Error(`Could not load modules/ladder.html (${response.status})`);
  $('#app').innerHTML = await response.text();

  els = {
    sky: $('#sky'),
    time: $('#timeDisplay'),
    stageTitle: $('#stageTitle'),
    stageCaption: $('#stageCaption'),
    stageLegend: $('#stageLegend'),
    explainer: $('#explainer'),
    viewTabs: $('#viewTabs'),
    badges: $('#viewBadges'),
    presets: $('#presets'),
    params: $('#params'),
    telemetry: $('#telemetry'),
    distance: $('#distanceReadout'),
    observable: $('#observableReadout'),
    pause: $('#pause'),
    step: $('#step'),
    resetTime: $('#resetTime'),
    resetAll: $('#resetAll'),
    speed: $('#speed'),
    speedValue: $('#speedValue'),
  };
  ctx = els.sky.getContext('2d');
  starfield = new Starfield(260, 20261204);

  $$('.view-tab', els.viewTabs).forEach((tab) => {
    tab.addEventListener('click', () => setView(tab.dataset.view));
  });
  $$('button', els.presets).forEach((button) => {
    button.addEventListener('click', () => applyPreset(button.dataset.preset));
  });

  els.pause.addEventListener('click', () => {
    state.playing = !state.playing;
    els.pause.textContent = state.playing ? 'Pause' : 'Play';
  });
  els.step.addEventListener('click', () => {
    state.playing = false;
    els.pause.textContent = 'Play';
    state.time += 0.05; // days; Step always auto-pauses
  });
  els.resetTime.addEventListener('click', () => { state.time = 0; });
  els.resetAll.addEventListener('click', resetAll);
  els.speed.addEventListener('input', () => {
    state.speed = Number(els.speed.value);
    els.speedValue.textContent = `${state.speed.toFixed(1)}×`;
  });

  setView(state.view);

  if (new URLSearchParams(location.search).has('test')) {
    const { runAstroTests } = await import('./astro.test.js');
    const result = runAstroTests();
    const pre = document.createElement('pre');
    pre.id = 'test-results';
    pre.textContent = `astro.test.js — ${result.passed} passed, ${result.failed} failed\n\n` +
      result.results.map((r) => `${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  (' + r.detail + ')' : ''}`).join('\n');
    document.body.append(pre);
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (state.playing) state.time += dt * state.speed * VIEWS[state.view].rate;
    draw();
    els.time.textContent = `t = ${state.time.toFixed(2)} ${VIEWS[state.view].unit}`;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

function setView(view) {
  if (!VIEWS[view]) return;
  state.view = view;
  state.time = 0;
  document.body.dataset.view = view;

  $$('.view-tab', els.viewTabs).forEach((tab) => {
    const active = tab.dataset.view === view;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  $$('.badge', els.badges).forEach((badge) => {
    badge.classList.toggle('current', badge.dataset.view === view);
  });

  const config = VIEWS[view];
  els.stageTitle.textContent = config.title;
  els.stageCaption.textContent = config.caption;
  els.stageLegend.textContent = config.legend;
  els.explainer.textContent = config.explainer;
  buildParams();
  telemetryNodes = null;
  refreshTelemetry(true);
}

function applyPreset(name) {
  const preset = PRESETS[name];
  if (!preset) return;
  Object.assign(state, preset);
  state.time = 0;
  buildParams();
  refreshTelemetry(true);
}

function resetAll() {
  Object.assign(state, DEFAULTS);
  state.time = 0;
  state.playing = true;
  state.speed = 1;
  els.pause.textContent = 'Pause';
  els.speed.value = '1';
  els.speedValue.textContent = '1.0×';
  setView('leavitt');
}

function buildParams() {
  els.params.replaceChildren();
  paramNodes = [];
  for (const slider of VIEWS[state.view].params) {
    const row = document.createElement('div');
    row.className = 'control';
    const head = document.createElement('div');
    head.className = 'control-head';
    const label = document.createElement('label');
    const id = `param-${state.view}-${slider.key}`;
    label.htmlFor = id;
    label.textContent = slider.label;
    const value = document.createElement('span');
    value.className = 'control-value';
    value.textContent = slider.format(state[slider.key]);
    head.append(label, value);

    const input = document.createElement('input');
    input.type = 'range';
    input.id = id;
    input.min = slider.min;
    input.max = slider.max;
    input.step = slider.step;
    input.value = slider.encode ? slider.encode(state[slider.key]) : state[slider.key];
    input.setAttribute('aria-label', slider.label);
    input.addEventListener('input', () => {
      const raw = Number(input.value);
      const v = slider.decode ? slider.decode(raw) : raw;
      state[slider.key] = v;
      value.textContent = slider.format(v);
      if (slider.key === 'dLy') {
        const px = astro.parallaxAtDistanceLy(v);
        const note = document.createElement('p');
        note.className = 'range-note' + (px && (px.beyondLimit || px.atLimit) ? ' warn' : '');
        note.textContent = px && px.beyondLimit
          ? 'Beyond the 300 ly parallax limit'
          : px && px.atLimit ? `At 300 ly limit · p = ${fmt(px.pArcsec, 4)}″`
            : px ? `p = ${fmt(px.pArcsec, 4)}″` : '—';
        const old = row.querySelector('.range-note');
        if (old) old.remove();
        row.append(note);
      }
      refreshTelemetry(true);
    });

    row.append(head, input);
    if (slider.key === 'dLy') {
      const px = astro.parallaxAtDistanceLy(state.dLy);
      const note = document.createElement('p');
      note.className = 'range-note' + (px && px.beyondLimit ? ' warn' : '');
      note.textContent = px && px.beyondLimit
        ? 'Beyond the 300 ly parallax limit'
        : px ? `p = ${fmt(px.pArcsec, 4)}″` : '—';
      row.append(note);
    }
    els.params.append(row);
    paramNodes.push(input);
  }
}

/** DOM telemetry written only when the formatted readout actually changes. */
function refreshTelemetry(force = false) {
  const rows = VIEWS[state.view].telemetry();
  const signature = JSON.stringify(rows);
  if (!force && signature === telemetrySignature) return;
  telemetrySignature = signature;

  if (!telemetryNodes || telemetryNodes.length !== rows.length) {
    els.telemetry.replaceChildren();
    telemetryNodes = rows.map(([label, , wide]) => {
      const item = document.createElement('div');
      item.className = wide ? 'tel-item wide' : 'tel-item';
      const labelEl = document.createElement('span');
      labelEl.className = 'tel-label';
      labelEl.textContent = label;
      const valueEl = document.createElement('span');
      valueEl.className = 'tel-value';
      valueEl.textContent = '—';
      item.append(labelEl, valueEl);
      els.telemetry.append(item);
      return { item, valueEl };
    });
  }
  rows.forEach(([, value, , warn], i) => {
    telemetryNodes[i].valueEl.textContent = value;
    telemetryNodes[i].item.classList.toggle('warn', Boolean(warn));
  });

  const head = VIEWS[state.view].readout();
  els.distance.textContent = head.distance;
  els.observable.textContent = head.observable;
}

/* ------------------------------------------------------------------ */
/* Canvas helpers                                                       */
/* ------------------------------------------------------------------ */

function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(320, els.sky.clientWidth);
  const h = Math.max(240, els.sky.clientHeight);
  const pw = Math.round(w * dpr);
  const ph = Math.round(h * dpr);
  if (els.sky.width !== pw || els.sky.height !== ph) {
    els.sky.width = pw;
    els.sky.height = ph;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

function glow(x, y, radius, color, core = '#f8fafc') {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(radius, 1));
  g.addColorStop(0, core);
  g.addColorStop(0.22, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(radius, 1), 0, astro.TAU);
  ctx.fill();
}

function dash(x1, y1, x2, y2, color, pattern = [5, 5], width = 1) {
  ctx.save();
  ctx.setLineDash(pattern);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function label(str, x, y, color = '#cbd5e1', font = '12px "Segoe UI", sans-serif', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function phase() {
  return state.P > 0 ? (((state.time / state.P) % 1) + 1) % 1 : null;
}
function fluxNow() {
  const f = astro.pulsationFlux(phase() === null ? NaN : phase());
  return f === null ? 0.35 : f;
}

function draw() {
  const { w, h } = fit();
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0d131f');
  bg.addColorStop(1, '#070a10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  starfield.draw(ctx, w, h, state.time * 0.8, state.view === 'star' ? 0.6 : 0.8);

  if (state.view === 'leavitt') drawLeavitt(w, h);
  else if (state.view === 'star') drawStar(w, h);
  else drawDistance(w, h);
}

/* ------------------------------------------------------------------ */
/* View 1 — Leavitt period–luminosity scatter / stem plot               */
/* ------------------------------------------------------------------ */

const REFERENCE_PERIODS = [3.2, 4, 5.4, 7, 9, 13, 18, 25, 35, 45, 60, 80];

function drawLeavitt(w, h) {
  const left = 64;
  const right = w - 34;
  const top = 58;
  const bottom = h - 78;
  const xMin = 0.3;
  const xMax = 1.95;
  const mvTop = -6.6;
  const mvBottom = -2;
  const X = (logP) => left + ((logP - xMin) / (xMax - xMin)) * (right - left);
  const Y = (mv) => top + ((mv - mvTop) / (mvBottom - mvTop)) * (bottom - top);

  label('LEAVITT’S LAW — longer period, brighter star', left, 46, '#7dd3fc', 'bold 13px "Segoe UI", sans-serif');

  ctx.strokeStyle = 'rgba(139,154,180,.13)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const logP = 0.5 + i * 0.5;
    if (logP > xMax) continue;
    ctx.beginPath(); ctx.moveTo(X(logP), top); ctx.lineTo(X(logP), bottom); ctx.stroke();
    label(`${Math.round(Math.pow(10, logP))} d`, X(logP), bottom + 16, '#8b9ab4', '11px "Segoe UI", sans-serif', 'center');
  }
  for (let mv = -6; mv <= -2; mv++) {
    ctx.beginPath(); ctx.moveTo(left, Y(mv)); ctx.lineTo(right, Y(mv)); ctx.stroke();
    label(`${mv}`, left - 10, Y(mv), '#8b9ab4', '11px "Segoe UI", sans-serif', 'right');
  }
  label('Period (log) — how fast the star pulses', (left + right) / 2, h - 42, '#cbd5e1', '12px "Segoe UI", sans-serif', 'center');
  label('Brightness M_V  (brighter ↑)', left - 48, (top + bottom) / 2, '#cbd5e1', '11px "Segoe UI", sans-serif');

  for (const P of REFERENCE_PERIODS) {
    const mv = astro.absoluteMagnitude(P);
    if (mv === null) continue;
    const x = X(Math.log10(P));
    const yBright = Y(mv - 0.35);
    const yDim = Y(mv + 0.35);
    ctx.strokeStyle = 'rgba(56,189,248,.42)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, yDim); ctx.lineTo(x, yBright); ctx.stroke();
    ctx.fillStyle = 'rgba(251,191,36,.9)';
    ctx.beginPath(); ctx.arc(x, yBright, 3, 0, astro.TAU); ctx.fill();
    ctx.fillStyle = 'rgba(139,154,180,.75)';
    ctx.beginPath(); ctx.arc(x, yDim, 2.5, 0, astro.TAU); ctx.fill();
  }

  const mv = astro.absoluteMagnitude(state.P);
  if (mv !== null && state.P > 0) {
    const x = X(Math.log10(state.P));
    const y = Y(mv);
    dash(x, top, x, bottom, 'rgba(56,189,248,.45)', [4, 4]);
    dash(left, y, right, y, 'rgba(56,189,248,.25)', [4, 4]);
    const f = fluxNow();
    glow(x, y, 16 + 8 * f, 'rgba(56,189,248,.8)', '#eaf6ff');
    label(`selected: P = ${fmt(state.P, 1)} d · M_V = ${fmt(mv)}`, Math.min(right - 4, x + 12), top + 16, '#7dd3fc', '11px "Segoe UI", sans-serif', x > (left + right) / 2 ? 'right' : 'left');
  }
  label(`m = ${fmt(state.m, 1)} → d = ${fmt(astro.cepheidDistance(state.P, state.m)?.dLy, 0)} ly`, right, h - 42, '#fbbf24', '11px "Segoe UI", sans-serif', 'right');
}

/* ------------------------------------------------------------------ */
/* View 2 — single pulsating star + live light curve                    */
/* ------------------------------------------------------------------ */

function drawStar(w, h) {
  const f = fluxNow();
  const logL = astro.logLuminosity(state.P);
  const starX = w * 0.27;
  const starY = h * 0.43;
  const radius = Math.min(w, h) * 0.065 * (0.75 + 0.4 * f);

  for (let i = 1; i <= 3; i++) {
    ctx.strokeStyle = `rgba(251,191,36,${(0.13 * f) / i})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(starX, starY, radius * (1.25 + i * 0.35), 0, astro.TAU);
    ctx.stroke();
  }
  glow(starX, starY, radius * 2.7, `rgba(251,191,36,${0.25 + 0.55 * f})`, '#fff6e0');
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath();
  ctx.arc(starX, starY, radius, 0, astro.TAU);
  ctx.fill();
  label(`selected Cepheid · P = ${fmt(state.P, 1)} d`, starX, starY + radius * 2.7 + 18, '#fbbf24', '12px "Segoe UI", sans-serif', 'center');

  // Luminosity comparison stars.
  const comparisons = [
    { x: w * 0.1, y: h * 0.79, P: 3.2, text: 'less luminous · short P' },
    { x: w * 0.43, y: h * 0.79, P: 45, text: 'more luminous · long P' },
  ];
  for (const c of comparisons) {
    const ll = astro.logLuminosity(c.P);
    const r = 8 + Math.max(0, ll - 2.5) * 4;
    glow(c.x, c.y, r * 2.2, 'rgba(251,191,36,.55)', '#fff6e0');
    label(c.text, c.x, c.y + r * 2.2 + 12, '#cbd5e1', '10px "Segoe UI", sans-serif', 'center');
    label(`L ≈ ${fmtSci(astro.luminosity(c.P), 1)} L☉`, c.x, c.y + r * 2.2 + 26, '#fbbf24', '10px "Segoe UI", sans-serif', 'center');
  }

  // Light curve panel: two cycles of skewed pulsation.
  const gx = w * 0.52;
  const gy = h * 0.17;
  const gw = w * 0.43;
  const gh = h * 0.54;
  ctx.fillStyle = 'rgba(7,10,16,.55)';
  ctx.strokeStyle = 'rgba(139,154,180,.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(gx, gy, gw, gh, 10);
  ctx.fill(); ctx.stroke();

  const px = gx + 34;
  const py = gy + 26;
  const pw = gw - 50;
  const ph = gh - 56;
  ctx.strokeStyle = 'rgba(139,154,180,.12)';
  for (let i = 0; i <= 4; i++) {
    const y = py + (ph * i) / 4;
    ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px + pw, y); ctx.stroke();
    const x = px + (pw * i) / 4;
    ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x, py + ph); ctx.stroke();
  }
  const curve = [];
  for (let i = 0; i <= 240; i++) {
    const u = (i / 240) * 2;
    curve.push({ u: i / 240, flux: astro.pulsationFlux(u) });
  }
  ctx.beginPath();
  curve.forEach((pt, i) => {
    const x = px + pt.u * pw;
    const y = py + (1 - pt.flux) * ph;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  const fill = ctx.createLinearGradient(0, py, 0, py + ph);
  fill.addColorStop(0, 'rgba(251,191,36,.3)');
  fill.addColorStop(1, 'rgba(251,191,36,0)');
  ctx.lineTo(px + pw, py + ph); ctx.lineTo(px, py + ph); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.beginPath();
  curve.forEach((pt, i) => {
    const x = px + pt.u * pw;
    const y = py + (1 - pt.flux) * ph;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.stroke();

  const phi = phase();
  if (phi !== null) {
    const mx = px + ((1 + phi) / 2) * pw;
    const my = py + (1 - f) * ph;
    dash(mx, py, mx, py + ph, 'rgba(56,189,248,.4)', [3, 4]);
    glow(mx, my, 10, 'rgba(56,189,248,.9)', '#eaf6ff');
  }
  label('brightness', gx + 10, py + ph / 2, '#8b9ab4', '10px "Segoe UI", sans-serif');
  label('phase →  2 cycles', px + pw, py + ph + 16, '#8b9ab4', '11px "Segoe UI", sans-serif', 'right');
  label(`P = ${fmt(state.P, 1)} d  →  M_V = ${fmt(astro.absoluteMagnitude(state.P))}  →  L = ${fmtSci(astro.luminosity(state.P), 1)} L☉`,
    gx + 10, gy + gh - 14, '#7dd3fc', '11px "Segoe UI", sans-serif');
  label(`log₁₀(L/L☉) = ${fmt(logL)}   ·   brightness now = ${fmt(f * 100, 0)}%`, w - 20, h - 52, '#cbd5e1', '12px "Segoe UI", sans-serif', 'right');
}

/* ------------------------------------------------------------------ */
/* View 3 — parallax limit vs Cepheid distance                          */
/* ------------------------------------------------------------------ */

function drawDistance(w, h) {
  const px = astro.parallaxAtDistanceLy(state.dLy);
  const d = astro.cepheidDistance(state.P, state.m);
  const sunX = w * 0.16;
  const sunY = h * 0.2;
  const R = Math.min(w, h) * 0.07;
  const targetX = w * 0.42;
  const shiftPx = px ? Math.min(40, px.pArcsec * 60) : 0;

  label('PARALLAX CHECK — 1 AU baseline, capped at 300 ly', 26, 48, '#c4b5fd', 'bold 12px "Segoe UI", sans-serif');
  ctx.strokeStyle = 'rgba(56,189,248,.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(sunX, sunY, R, R * 0.55, 0, 0, astro.TAU);
  ctx.stroke();
  glow(sunX, sunY, 18, 'rgba(251,191,36,.85)', '#fff3d0');
  const ang = astro.TAU * state.time;
  const ex = sunX + Math.cos(ang) * R;
  const ey = sunY - Math.sin(ang) * R * 0.55;
  glow(ex, ey, 7, 'rgba(56,189,248,.9)', '#eaf6ff');
  dash(ex, ey, targetX, sunY - Math.sin(ang) * shiftPx, 'rgba(167,139,250,.75)', [5, 4]);
  dash(sunX, sunY, targetX, sunY, 'rgba(251,191,36,.35)');
  glow(targetX, sunY, 13, 'rgba(167,139,250,.8)', '#f5f3ff');
  label(`d = ${fmt(px && px.dLy, 2)} ly`, targetX + 18, sunY - 10, '#ddd6fe', '11px "Segoe UI", sans-serif');
  label(`p = ${fmt(px && px.pArcsec, 4)}″`, targetX + 18, sunY + 10, '#c4b5fd', '11px "Segoe UI", sans-serif');
  label(`300 ly limit → p = ${fmt(astro.PARALLAX_LIMIT_P, 4)}″`, 26, sunY + R * 0.55 + 26, '#8b9ab4', '11px "Segoe UI", sans-serif');

  // Logarithmic distance ladder bars.
  const barX = w * 0.52;
  const barW = w * 0.4;
  const logMin = 0;
  const logMax = 6.6;
  const B = (ly) => barX + (Math.max(logMin, Math.min(logMax, Math.log10(Math.max(ly, 1)))) / logMax) * barW;
  const y1 = h * 0.44;
  const y2 = h * 0.64;

  label('DISTANCE LADDER (log scale)', barX, y1 - 48, '#c4b5fd', 'bold 12px "Segoe UI", sans-serif');
  for (const tick of [1, 2, 3, 4, 5, 6]) {
    const x = barX + (tick / logMax) * barW;
    ctx.strokeStyle = 'rgba(139,154,180,.14)';
    ctx.beginPath(); ctx.moveTo(x, y1 - 34); ctx.lineTo(x, y2 + 30); ctx.stroke();
    label(`10^${tick} ly`, x, y2 + 44, '#8b9ab4', '10px "Segoe UI", sans-serif', 'center');
  }

  label('Parallax ceiling', barX, y1 - 12, '#cbd5e1', '11px "Segoe UI", sans-serif');
  ctx.fillStyle = 'rgba(167,139,250,.35)';
  ctx.fillRect(barX, y1, B(astro.PARALLAX_LIMIT_LY) - barX, 14);
  label('300 ly · p = 0.011″', B(astro.PARALLAX_LIMIT_LY) + 8, y1 + 7, '#c4b5fd', '11px "Segoe UI", sans-serif');

  label('Cepheid distance', barX, y2 - 12, '#cbd5e1', '11px "Segoe UI", sans-serif');
  if (d !== null) {
    ctx.fillStyle = 'rgba(56,189,248,.5)';
    ctx.fillRect(barX, y2, B(d.dLy) - barX, 14);
    const text = d.dMpc >= 0.001 ? `${fmt(d.dMpc, 3)} Mpc` : `${fmt(d.dLy, 0)} ly`;
    label(text, B(d.dLy) + 8, y2 + 7, '#7dd3fc', '11px "Segoe UI", sans-serif');
    if (d.beyondParallaxLimit) {
      label('far beyond parallax reach — use Leavitt’s law', 26, h - 70, '#fbbf24', '12px "Segoe UI", sans-serif');
    }
  }
  label(`P = ${fmt(state.P, 1)} d · M_V = ${fmt(d && d.Mv)} · μ = ${fmt(d && d.mu)}`,
    26, h - 48, '#cbd5e1', '12px "Segoe UI", sans-serif');
}

boot().catch((error) => {
  $('#app').textContent = `Failed to start Cosmic Distance Ladder: ${error.message}`;
  console.error(error);
});
