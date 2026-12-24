// What is where. Every place is a function of time, so nothing has to be stored or kept in step.
import { rng } from './noise.js';
import { RAD, smooth } from './math.js';

/** Suns stand still. `reach` is how far a system's colour spreads over the disc of the galaxy. */
export const SYSTEMS = {
  home: { x: 0, z: 0, reach: 260, pull: 0.55 },
  software: { x: 235, z: -150, reach: 205, pull: 1 },
  hardware: { x: 5, z: -330, reach: 170, pull: 0.9 },
  hackathons: { x: -265, z: -120, reach: 200, pull: 1 },
  research: { x: -150, z: 215, reach: 160, pull: 0.8 },
};
/**
 * id: the page it opens (and the name in the address). world: its file in worlds/ if not the same.
 * around, orbit, phase (degrees), period (seconds): where it goes round. y: height over the disc.
 * tint: its main colour, for the plain ball that stands in for it until it is painted.
 */
export const BODIES = [
  { id: 'about', world: 'home', kind: 'planet', space: 'home', name: 'Home', R: 10, tint: 'sea' },
  {
    id: 'resume',
    kind: 'station',
    space: 'home',
    around: 'about',
    orbit: 40,
    phase: 28,
    period: 520,
    y: 3,
    R: 4.5,
    name: 'Resume',
  },
  {
    id: 'contact',
    kind: 'station',
    space: 'home',
    around: 'about',
    orbit: 31,
    phase: 205,
    period: 430,
    y: -2,
    R: 3,
    name: 'Contact',
  },
  {
    id: 'github',
    kind: 'station',
    space: 'home',
    around: 'about',
    orbit: 54,
    phase: 118,
    period: 760,
    y: 5,
    R: 1.8,
    name: 'GitHub',
    url: 'https://github.com/MeagerPotato',
  },
  {
    id: 'linkedin',
    kind: 'station',
    space: 'home',
    around: 'about',
    orbit: 54,
    phase: 298,
    period: 760,
    y: 2,
    R: 1.8,
    name: 'LinkedIn',
    url: 'https://www.linkedin.com/in/allenkhsieh',
  },

  {
    id: 'software',
    kind: 'sun',
    space: 'software',
    R: 17,
    row: 'blue',
    core: 'cyan',
    name: 'Software',
  },
  {
    id: 'cyberpatriot',
    kind: 'planet',
    space: 'software',
    around: 'software',
    orbit: 50,
    phase: 200,
    period: 1500,
    R: 7,
    tint: 'steel',
  },
  {
    id: 'days2meet',
    kind: 'planet',
    space: 'software',
    around: 'software',
    orbit: 82,
    phase: 318,
    period: 2100,
    R: 9,
    tint: 'meadow',
  },
  {
    id: 'canadian-fish-demo',
    kind: 'planet',
    space: 'software',
    around: 'software',
    orbit: 112,
    phase: 98,
    period: 2900,
    R: 9.5,
    tint: 'sea',
  },
  {
    id: 'fishai',
    kind: 'moon',
    space: 'software',
    around: 'canadian-fish-demo',
    orbit: 22,
    phase: 150,
    period: 420,
    y: 2,
    R: 5.5,
    tint: 'deep',
  },
  {
    id: 'fish-onboarding',
    kind: 'moon',
    space: 'software',
    around: 'canadian-fish-demo',
    orbit: 29,
    phase: 20,
    period: 560,
    y: -2,
    R: 4.5,
    tint: 'shoal',
  },
  {
    id: 'fish-online',
    kind: 'moon',
    space: 'software',
    around: 'canadian-fish-demo',
    orbit: 36,
    phase: 262,
    period: 700,
    y: 1,
    R: 4.5,
    tint: 'deep',
  },

  {
    id: 'hardware',
    kind: 'sun',
    space: 'hardware',
    R: 15,
    row: 'orange',
    core: 'gold',
    name: 'Hardware',
  },
  {
    id: 'model-rocketry',
    kind: 'planet',
    space: 'hardware',
    around: 'hardware',
    orbit: 56,
    phase: 40,
    period: 1600,
    R: 9.5,
    tint: 'dune',
  },
  {
    id: 'robotics',
    kind: 'planet',
    space: 'hardware',
    around: 'hardware',
    orbit: 90,
    phase: 236,
    period: 2200,
    R: 8.5,
    tint: 'clay',
  },

  {
    id: 'hackathons',
    kind: 'sun',
    space: 'hackathons',
    R: 15,
    row: 'violet',
    core: 'pink',
    name: 'Hackathons',
  },
  {
    id: 'cal-hacks-13',
    kind: 'planet',
    space: 'hackathons',
    around: 'hackathons',
    orbit: 48,
    phase: 75,
    period: 1500,
    R: 6.5,
    tint: 'slate',
  },
  {
    id: 'hackathons-at-berkeley',
    kind: 'planet',
    space: 'hackathons',
    around: 'hackathons',
    orbit: 76,
    phase: 170,
    period: 1900,
    R: 9,
    tint: 'dune',
  },
  {
    id: 'hackgt-13',
    kind: 'planet',
    space: 'hackathons',
    around: 'hackathons',
    orbit: 98,
    phase: 292,
    period: 2300,
    R: 6.5,
    tint: 'ice',
  },
  {
    id: 'corgi',
    kind: 'planet',
    space: 'hackathons',
    around: 'hackathons',
    orbit: 116,
    phase: 38,
    period: 2800,
    R: 8,
    tint: 'grass',
  },

  {
    id: 'research',
    kind: 'sun',
    space: 'research',
    R: 13,
    row: 'green',
    core: 'foam',
    name: 'Research',
  },
  {
    id: 'sports-analysis',
    kind: 'planet',
    space: 'research',
    around: 'research',
    orbit: 58,
    phase: 65,
    period: 1700,
    R: 8,
    tint: 'iron',
  },
  {
    id: 'kalshi',
    kind: 'moon',
    space: 'research',
    around: 'sports-analysis',
    orbit: 22,
    phase: 190,
    period: 400,
    y: 1.5,
    R: 4.5,
    tint: 'iron',
  },
];
export const BODY = Object.fromEntries(BODIES.map((b) => [b.id, b]));
BODIES.forEach((b, i) => {
  b.seed = rng(i * 7 + 3)() * 6.283;
});

/** How much larger things are drawn on the star map, so that a planet is still a planet from there. */
const BIG = { planet: 3.1, moon: 2.1, sun: 1.6 };
/** And how much larger from afar: a painter's perspective, true again by the time one gets there. */
const AFAR = { planet: 0.55, moon: 0.2, station: 0.2, sun: 0.35 };
export const sizeOf = (b, map, far = 0) =>
  1 + ((BIG[b.kind] || 11 / b.R) - 1) * map + AFAR[b.kind] * smooth(70, 240, far) * (1 - map);

/** Where body b is at time t. `map` (0..1) spreads moons out with the size their planet is drawn at. */
export function placeOf(b, t, map = 0) {
  if (!b.around) {
    const s = SYSTEMS[b.space];
    return [s.x, 0, s.z];
  }
  const p = BODY[b.around],
    c = placeOf(p, t, map),
    a = ((b.phase || 0) * Math.PI) / 180 + (t / b.period) * 2 * Math.PI;
  const r = b.orbit * (b.kind === 'planet' ? 1 : 1 + 0.85 * map);
  return [c[0] + Math.sin(a) * r, (b.y || 0) + c[1], c[2] + Math.cos(a) * r];
}
/** What a sun's page shows: the middle of its system and how far it reaches from there. */
export function extent(sun, t) {
  let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9];
  for (const b of BODIES)
    if (b.space === sun.space) {
      const p = placeOf(b, t, 1),
        r = b.R * sizeOf(b, 1);
      x0 = Math.min(x0, p[0] - r);
      x1 = Math.max(x1, p[0] + r);
      z0 = Math.min(z0, p[2] - r);
      z1 = Math.max(z1, p[2] + r);
    }
  return { mid: [(x0 + x1) / 2, 0, (z0 + z1) / 2], reach: Math.max(x1 - x0, z1 - z0, 190) / 2 };
}
/** Where a body's light comes from: its system's sun; for home, a far one over the galaxy's edge. */
export function sunOf(b) {
  const s = SYSTEMS[b.space];
  return b.space === 'home' ? [s.x - 260, 115, s.z + 150] : [s.x, 34, s.z];
}
/** How far we are in each system's space at x, z: it tints everything on screen. */
export function spaceAt(x, z) {
  const w = {};
  for (const [k, s] of Object.entries(SYSTEMS)) {
    const d = Math.hypot(x - s.x, z - s.z) / s.reach;
    w[k] = k === 'home' ? 0.25 + Math.exp(-d * d) : 1.4 * Math.exp(-d * d * 1.2);
  }
  return w;
}
/** The ring the ship circles body b on: its middle, two axes, its radius and how long a round takes. */
export function ringOf(b) {
  let x = [1, 0, 0],
    z = [0, Math.sin(14 * RAD), Math.cos(14 * RAD)],
    k = b.kind === 'station' ? 2.3 : b.kind === 'sun' ? 2.1 : 1.42;
  if (b.id === 'about') {
    // Home fills the first screen: there the ring stands up, across its face and back behind it,
    // so that the ship never flies through the words beside it.
    const y = viewYaw(b, 0),
      lean = 44 * RAD;
    x = [Math.sin(y), 0, Math.cos(y)];
    z = [Math.cos(y) * Math.sin(lean), Math.cos(lean), -Math.sin(y) * Math.sin(lean)];
    k = 1.3;
  }
  return (t) => ({ mid: placeOf(b, t), r: b.R * k + 1.6, period: 15 + b.R, x, z });
}
/** From where a body is looked at: a little round from its sun, so that it has a day and a night. */
export function viewYaw(b, t) {
  const p = placeOf(b, t),
    s = sunOf(b);
  return Math.atan2(s[0] - p[0], s[2] - p[2]) + 1.02;
}
/** What the ship keeps clear of. By hand it stays further from a sun, which would fill the window. */
export const wallsAt = (t, byHand) =>
  BODIES.map((b) => ({
    id: b.id,
    p: placeOf(b, t),
    r: b.R * (b.kind === 'station' ? 1.4 : byHand && b.kind === 'sun' ? 1.6 : 1.22) + 1.6,
  }));
