/**
 * astro.js — zero-dependency astronomy math.
 * Pure functions only; every function returns null on invalid input so the UI
 * can render "—" instead of NaN / Infinity.
 */

export const TAU = Math.PI * 2;
export const LY_PER_PC = 3.26156;
export const PARALLAX_LIMIT_LY = 300;
export const PARALLAX_LIMIT_PC = PARALLAX_LIMIT_LY / LY_PER_PC;
/** Parallax angle at the 300 ly limit, in arcsec. */
export const PARALLAX_LIMIT_P = 1 / PARALLAX_LIMIT_PC;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/* ------------------------------------------------------------------ */
/* Distance-driven parallax (capped at 300 light-years)                 */
/* ------------------------------------------------------------------ */

/** d_pc = d_ly / 3.26156. */
export function parsecsFromLightYears(dLy) {
  if (!isNum(dLy) || dLy <= 0) return null;
  return dLy / LY_PER_PC;
}

/** p_arcsec = 1 / d_pc, derived directly from a distance in light-years. */
export function parallaxFromDistanceLy(dLy) {
  const dPc = parsecsFromLightYears(dLy);
  if (dPc === null) return null;
  return 1 / dPc;
}

/** Full parallax readout with the 300 ly practical-limit flag. */
export function parallaxAtDistanceLy(dLy) {
  const dPc = parsecsFromLightYears(dLy);
  if (dPc === null) return null;
  const pArcsec = 1 / dPc;
  return {
    dLy,
    dPc,
    pArcsec,
    pMas: pArcsec * 1000,
    beyondLimit: dLy > PARALLAX_LIMIT_LY,
    atLimit: Math.abs(dLy - PARALLAX_LIMIT_LY) < 1e-9,
  };
}

/** Apparent half-orbit displacement across a 2 AU baseline: 2p. */
export function parallaxShift(pArcsec) {
  if (!isNum(pArcsec) || pArcsec <= 0) return null;
  return 2 * pArcsec;
}

/* ------------------------------------------------------------------ */
/* Henrietta Leavitt's period–luminosity law                            */
/* ------------------------------------------------------------------ */

/** M_V = −2.81·log10(P) − 1.43, with P in days. */
export function absoluteMagnitude(P) {
  if (!isNum(P) || P <= 0) return null;
  return -2.81 * Math.log10(P) - 1.43;
}

/** log10(L/L_sun) = 1.15·log10(P) + 2.55. */
export function logLuminosity(P) {
  if (!isNum(P) || P <= 0) return null;
  return 1.15 * Math.log10(P) + 2.55;
}

export function luminosity(P) {
  const logL = logLuminosity(P);
  return logL === null ? null : Math.pow(10, logL);
}

/**
 * Skewed pulsation: fast rise to a peak near phase 0.22, then a gradual
 * decline. Returns normalized brightness in [0.3, 1] for phi in [0, 1).
 */
export function pulsationFlux(phi) {
  if (!isNum(phi)) return null;
  const x = ((phi % 1) + 1) % 1;
  const peak = 0.22;
  const sigma = x < peak ? 0.055 : 0.2;
  const bump = Math.exp(-0.5 * Math.pow((x - peak) / sigma, 2));
  return 0.3 + 0.7 * bump;
}

/** Observed magnitude at a given phase, from the mean apparent magnitude. */
export function magnitudeAtPhase(meanMagnitude, phase) {
  if (!isNum(meanMagnitude)) return null;
  const flux = pulsationFlux(phase);
  if (flux === null) return null;
  return meanMagnitude - 2.5 * Math.log10(flux);
}

/* ------------------------------------------------------------------ */
/* Distance to Earth via the distance modulus                           */
/* ------------------------------------------------------------------ */

/** mu = m − M_V = 5·log10(d_pc) − 5. */
export function distanceModulus(dPc) {
  if (!isNum(dPc) || dPc <= 0) return null;
  const mu = 5 * Math.log10(dPc) - 5;
  return isNum(mu) ? mu : null;
}

/** d_pc = 10^((m − M_V + 5)/5). */
export function distanceFromModulus(m, absoluteMag) {
  if (!isNum(m) || !isNum(absoluteMag)) return null;
  const d = Math.pow(10, (m - absoluteMag + 5) / 5);
  return isNum(d) && d > 0 ? d : null;
}

/** Complete distance calculation from P (days) and m. */
export function cepheidDistance(P, m) {
  const Mv = absoluteMagnitude(P);
  if (Mv === null || !isNum(m)) return null;
  const mu = m - Mv;
  const dPc = distanceFromModulus(m, Mv);
  if (dPc === null) return null;
  return {
    P,
    m,
    Mv,
    mu,
    dPc,
    dLy: dPc * LY_PER_PC,
    dMpc: dPc / 1e6,
    luminosity: luminosity(P),
    beyondParallaxLimit: dPc * LY_PER_PC > PARALLAX_LIMIT_LY,
  };
}
