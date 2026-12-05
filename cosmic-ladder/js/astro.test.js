/**
 * astro.test.js — zero-dependency sanity checks for astro.js.
 * Open index.html?test=1 to run them in the browser; no test framework needed.
 */
import * as astro from './astro.js';

const near = (a, b, tol = 1e-6) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= tol;

export function runAstroTests() {
  const results = [];
  const check = (name, condition, detail = '') => {
    results.push({ name, pass: Boolean(condition), detail });
  };

  /* Distance-driven parallax (cap = 300 ly) */
  check('parsecs from 3.26156 ly = 1 pc', near(astro.parsecsFromLightYears(astro.LY_PER_PC), 1));
  check('p at 1 pc = 1 arcsec', near(astro.parallaxFromDistanceLy(astro.LY_PER_PC), 1));
  check('p at 10 ly ≈ 0.326 arcsec', near(astro.parallaxFromDistanceLy(10), astro.LY_PER_PC / 10, 1e-9));
  check('dLy ≤ 0 → null', astro.parsecsFromLightYears(0) === null && astro.parallaxFromDistanceLy(-1) === null);
  check('parallax limit is 300 ly', astro.PARALLAX_LIMIT_LY === 300);
  const atLimit = astro.parallaxAtDistanceLy(300);
  check('limit flag at 300 ly', atLimit && atLimit.atLimit && !atLimit.beyondLimit);
  check('p at limit ≈ 0.01087 arcsec', atLimit && near(atLimit.pArcsec, astro.PARALLAX_LIMIT_P, 1e-9));
  const beyond = astro.parallaxAtDistanceLy(2.5e6);
  check('beyond-limit flag for 2.5 Mly', beyond && beyond.beyondLimit && near(beyond.pArcsec, 1 / (2.5e6 / astro.LY_PER_PC), 1e-12));
  check('half-orbit shift = 2p', near(astro.parallaxShift(0.5), 1));
  check('p ≤ 0 → null', astro.parallaxShift(0) === null);

  /* Leavitt law */
  check('M_V(10 d) ≈ −4.24', near(astro.absoluteMagnitude(10), -4.24, 0.005));
  check('M_V(5.4 d) ≈ −3.49', near(astro.absoluteMagnitude(5.4), -3.49, 0.005));
  check('logL(10 d) = 3.7', near(astro.logLuminosity(10), 3.7));
  check('L(10 d) > 0', astro.luminosity(10) > 0);
  check('longer P → brighter M_V', astro.absoluteMagnitude(30) < astro.absoluteMagnitude(3));
  check('P ≤ 0 → null', astro.absoluteMagnitude(0) === null && astro.logLuminosity(-1) === null);

  /* Pulsation */
  const f0 = astro.pulsationFlux(0);
  const fPeak = astro.pulsationFlux(0.22);
  const fLate = astro.pulsationFlux(0.5);
  check('flux finite and bounded', [f0, fPeak, fLate].every((v) => v !== null && v >= 0 && v <= 1));
  check('fast rise, slow decline', fPeak > fLate && fPeak > f0);
  check('phase wraps', near(astro.pulsationFlux(1.22), fPeak, 1e-9));
  check('non-finite phase → null', astro.pulsationFlux(NaN) === null);
  check('magnitude brightens at peak', astro.magnitudeAtPhase(10, 0.22) < astro.magnitudeAtPhase(10, 0));

  /* Distance modulus / distance to Earth */
  check('mu(1000 pc) = 10', near(astro.distanceModulus(1000), 10));
  check('inverse modulus(15, 0) = 10000 pc', near(astro.distanceFromModulus(15, 0), 10000));
  check('invalid modulus → null', astro.distanceModulus(0) === null && astro.distanceFromModulus(NaN, 0) === null);
  const d = astro.cepheidDistance(10, 5.76);
  check('Cepheid distance ≈ 1000 pc', d && near(d.dPc, 1000, 0.5));
  check('Cepheid distance in ly', d && near(d.dLy, 3261.56, 2));
  check('Cepheid distance in Mpc', astro.cepheidDistance(30, 18.9).dMpc > 0.5);
  check('Cepheid beyond parallax limit', d && d.beyondParallaxLimit);
  check('invalid Cepheid inputs → null', astro.cepheidDistance(0, 10) === null && astro.cepheidDistance(10, NaN) === null);

  const passed = results.filter((r) => r.pass).length;
  return { passed, failed: results.length - passed, results };
}
