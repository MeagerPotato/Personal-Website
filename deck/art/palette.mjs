// Every colour the art may use, as ramps from dark to light. Shadows lean blue and violet,
// lights lean warm, so any two sprites sit together.
export const RAMPS = {
  ink: ['#0b1026', '#1a2342', '#303d66', '#54648f', '#8595ba', '#b9c5dc', '#e1e8f3', '#ffffff'],
  blue: ['#13205c', '#2140a8', '#2f6bf0', '#5ea4ff', '#b4dcff'],
  cyan: ['#0c3a55', '#0f6d8c', '#1fb1cb', '#76e3e4', '#d3fbf2'],
  red: ['#4a1026', '#96202f', '#ec4637', '#ff8062', '#ffc9ab'],
  orange: ['#5c2016', '#b0481a', '#f3811c', '#ffb343', '#ffe49c'],
  gold: ['#4b2c14', '#8f5c1b', '#d8952a', '#f8c74f', '#fff0ad'],
  green: ['#0a2f35', '#125c53', '#27a071', '#6fd693', '#d0f7bf'],
  violet: ['#251650', '#4a2c95', '#7d50dd', '#b28ff8', '#e6d6ff'],
  pink: ['#4c1244', '#97235f', '#e4458c', '#ff8dbb', '#ffd7e6'],
  brown: ['#33191c', '#653325', '#a55b31', '#dd9552', '#fad49a'],
  olive: ['#20291f', '#44512c', '#78853a', '#b4bd5c', '#ecefab'],
};
export const PAPER = '#fcfcff';
export const EDGE = '#c4cde2';

const list = [];
const index = new Map();
export function color(hex) {
  if (!index.has(hex)) {
    list.push(hex);
    index.set(hex, list.length); // 0 is transparent
  }
  return index.get(hex);
}
export const colors = list;
/** 'red2' -> its palette index. */
export function c(name) {
  if (name[0] === '#') return color(name);
  if (name === 'paper') return color(PAPER);
  if (name === 'edge') return color(EDGE);
  const m = /^([a-z]+)(\d)$/.exec(name);
  if (!m || !RAMPS[m[1]] || !RAMPS[m[1]][m[2]]) throw new Error('no colour ' + name);
  return color(RAMPS[m[1]][m[2]]);
}
