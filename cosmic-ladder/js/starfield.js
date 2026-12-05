/**
 * starfield.js — deterministic twinkling background stars.
 * alpha = baseAlpha + amplitude * sin(omega * t + phase), clamped to [0, 1].
 * No dependencies; positions are normalized so the field survives resizing.
 */

const PALETTE = [
  { rgb: '207, 230, 255', weight: 0.5 }, // blue-white
  { rgb: '255, 246, 226', weight: 0.35 }, // warm white
  { rgb: '255, 208, 138', weight: 0.15 }, // amber
];

export class Starfield {
  constructor(count = 260, seed = 20261204) {
    let s = seed >>> 0;
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };

    this.stars = Array.from({ length: count }, () => {
      const pick = rand();
      let acc = 0;
      let color = PALETTE[0].rgb;
      for (const entry of PALETTE) {
        acc += entry.weight;
        if (pick <= acc) { color = entry.rgb; break; }
      }
      return {
        x: rand(),
        y: rand(),
        radius: 0.35 + rand() * 1.25,
        baseAlpha: 0.22 + rand() * 0.45,
        amplitude: 0.06 + rand() * 0.22,
        omega: 0.6 + rand() * 2.2,
        phase: rand() * Math.PI * 2,
        color,
      };
    });
  }

  /** Draw onto a 2D context. `t` is simulation time in the current rung's units. */
  draw(ctx, width, height, t, alphaScale = 1) {
    ctx.save();
    for (const star of this.stars) {
      const alpha = Math.max(0, Math.min(1, star.baseAlpha + star.amplitude * Math.sin(star.omega * t + star.phase))) * alphaScale;
      if (alpha <= 0.01) continue;
      ctx.fillStyle = `rgba(${star.color}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
