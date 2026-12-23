// What is where. Every place is a function of time, so nothing has to be stored or kept in step.
import { rng } from './noise.js';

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
 */
export const BODIES = [
  { id: 'about', world: 'home', kind: 'planet', space: 'home', name: 'Home', R: 10 },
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
  },
];
export const BODY = Object.fromEntries(BODIES.map((b) => [b.id, b]));
BODIES.forEach((b, i) => {
  b.seed = rng(i * 7 + 3)() * 6.283;
});

/** How much larger things are drawn on the star map, so that a planet is still a planet from there. */
const BIG = { planet: 2.5, moon: 2, station: 2.8, sun: 1.35 };
export const sizeOf = (b, map) => 1 + (BIG[b.kind] - 1) * map;

/** Where body b is at time t. `map` (0..1) spreads moons out with the size their planet is drawn at. */
export function placeOf(b, t, map = 0) {
  if (!b.around) {
    const s = SYSTEMS[b.space];
    return [s.x, 0, s.z];
  }
  const p = BODY[b.around],
    c = placeOf(p, t, map),
    a = ((b.phase || 0) * Math.PI) / 180 + (t / b.period) * 2 * Math.PI;
  const r = b.orbit * (b.kind === 'planet' ? 1 : 1 + 0.7 * map);
  return [c[0] + Math.sin(a) * r, (b.y || 0) + c[1], c[2] + Math.cos(a) * r];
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
