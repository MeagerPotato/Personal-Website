// Everything on the page that is not the picture: real links, headings and buttons over it.
import { PAGES } from './content.js';
import { BODIES, BODY } from './galaxy.js';
import { SPACES } from './palette.js';
import { clamp, project, norm, sub, dot } from './math.js';

const $ = (s, el = document) => el.querySelector(s);
const h = (tag, props = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  for (const k of kids) if (k) el.append(k);
  return el;
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const nameOf = (b) => b.name || PAGES[b.id].title;
const SYS = ['software', 'hardware', 'hackathons', 'research'];
const inside = (id) => BODIES.filter((b) => b.around === id);

export class UI {
  constructor(app) {
    this.app = app;
    this.root = document.documentElement;
    this.panel = $('#panel');
    this.text = $('#text'); // the part of it that scrolls
    this.page = $('#page');
    this.list = $('#list');
    this.tip = $('#tip');
    this.prompt = $('#prompt');
    this.labels = BODIES.map((b) => {
      const el = h('a', {
        className: 'name ' + b.kind,
        textContent: nameOf(b),
        href: b.url || '#' + b.id,
      });
      if (b.url) {
        el.target = '_blank';
        el.rel = 'noopener';
      }
      el.addEventListener('pointerenter', () => {
        app.hot = b;
      });
      el.addEventListener('pointerleave', () => {
        app.hot = null;
      });
      $('#names').append(el);
      return { b, el, on: false };
    });
    this.order = [...this.labels];
    this.fill();
    this.pins = [];
    document.fonts?.ready.then(() => {
      this.wordsAt = 0;
      for (const l of this.labels) l.w = l.h = 0;
    });
    $('#close').addEventListener('click', () => app.go('fly'));
    this.prompt.addEventListener('click', () => this.near && app.open(this.near));
    $('#sound').addEventListener('click', () => {
      const on = app.sound.toggle();
      $('#sound').setAttribute('aria-pressed', on);
    });
    this.text.addEventListener('scroll', () => this.read(), { passive: true });
    this.edges = $('#edges');
    this.away = new Map();
    for (const a of document.querySelectorAll('#top nav a, .keys a, #list a'))
      a.addEventListener('click', () => app.sound.tick());
  }

  // ---- the list beside the star map ----
  fill() {
    $('#systems').innerHTML = listHtml();
    this.list.addEventListener('pointerover', (e) => {
      const a = e.target.closest('[data-b]');
      this.app.hot = a ? BODY[a.dataset.b] : null;
    });
    this.list.addEventListener('pointerleave', () => {
      this.app.hot = null;
    });
    this.list.addEventListener('focusin', (e) => {
      const a = e.target.closest('[data-b]');
      if (a) this.app.hot = BODY[a.dataset.b];
    });
    this.list.addEventListener('focusout', () => {
      this.app.hot = null;
    });
  }

  // ---- what is open ----
  open(view, id, later) {
    const p = id && PAGES[id],
      b = id && BODY[id],
      space = b ? b.space : 'home';
    this.root.dataset.view = view;
    this.root.dataset.space = space;
    paint(this.root, space);
    this.tip.hidden = true;
    this.marks([]);
    this.root.toggleAttribute('data-far', later);
    $('#panel').inert = !p || later;
    this.list.inert = view !== 'map';
    $('#title').inert = view !== 'home';
    document.title = p
      ? id === 'about'
        ? 'About Allen'
        : id === 'resume'
          ? 'Resume, Allen'
          : p.title + ', Allen'
      : view === 'map'
        ? 'Projects, Allen'
        : 'Allen';
    for (const a of document.querySelectorAll('#top nav a')) {
      const mine = a.hash.slice(1),
        on = mine === id || (mine === 'projects' && (view === 'map' || (p && p.kind !== 'page')));
      if (on) a.setAttribute('aria-current', mine === id ? 'page' : 'true');
      else a.removeAttribute('aria-current');
    }
    this.next = later && p ? () => this.write(p, b) : null;
    if (p && !later) this.write(p, b);
    if (view === 'fly' && !this.flown) {
      this.flown = 9;
    }
    this.room = null;
    for (const l of this.labels) l.w = l.h = 0; // sizes differ from view to view
    this.ready = true; // from here on a new page takes the focus
  }
  /** Nearly there: now the page. */
  arrive() {
    if (!this.next) return;
    this.root.removeAttribute('data-far');
    this.panel.inert = false;
    this.next();
    this.next = null;
    const w = this.app.worlds[this.app.id];
    if (w) this.marks(w.spots);
  }
  write(p, b) {
    $('#where').innerHTML = whereHtml(p, b);
    this.page.innerHTML = pageHtml(p, b);
    this.text.scrollTop = 0;
    wire(this.page);
    if (this.ready) $('h1', this.page).focus({ preventScroll: true });
  }

  // ---- landmarks ----
  marks(spots) {
    for (const p of this.pins) p.el.remove();
    this.pins = spots.map((s) => {
      const el = h(
        'button',
        { type: 'button', className: 'pin' },
        h('span', { textContent: s.title }),
      );
      el.addEventListener('click', () => {
        this.app.sound.tick();
        this.app.see(this.app.focus === s ? null : s.id);
      });
      el.addEventListener('pointerenter', () => {
        this.over = s;
      });
      el.addEventListener('pointerleave', () => {
        this.over = null;
      });
      el.addEventListener('focus', () => {
        this.over = s;
      });
      el.addEventListener('blur', () => {
        this.over = null;
      });
      $('#pins').append(el);
      return { s, el };
    });
    const box = $('.spots', this.page);
    if (!box || !spots.length) return;
    box.hidden = false;
    $('ul', box).replaceChildren(
      ...spots.map((s) => {
        const b = h('button', { type: 'button', textContent: s.title });
        b.addEventListener('click', () => {
          this.app.sound.tick();
          this.app.see(s.id);
        });
        b.dataset.spot = s.id;
        return h('li', {}, b, h('p', { textContent: s.text }));
      }),
    );
  }
  saw(spot) {
    for (const p of this.pins) p.el.setAttribute('aria-pressed', p.s === spot);
    for (const b of this.page.querySelectorAll('[data-spot]'))
      b.toggleAttribute('data-on', !!spot && b.dataset.spot === spot.id);
    this.over = null;
  }
  /** Scrolling to a part of the text turns the world to the place it is about. */
  read() {
    const top = this.text.getBoundingClientRect().top,
      half = this.text.clientHeight * 0.45;
    let now = null;
    for (const s of this.page.querySelectorAll('[data-part]'))
      if (s.getBoundingClientRect().top - top < half) now = s.dataset.part;
    if (this.text.scrollTop < 40) now = null;
    if (now === this.part) return;
    this.part = now;
    const key = PLACES[now] || now,
      w = this.app.worlds[this.app.id];
    if (w && this.app.view === 'at') this.app.see(w.spots.some((s) => s.id === key) ? key : null);
  }

  /** What the panels cover, in CSS pixels. */
  taken() {
    if (!this.room) {
      const { view } = this.app,
        el = view === 'at' ? this.panel : view === 'map' ? this.list : null,
        wide = this.app.wide;
      const w = el ? el.offsetWidth : 0,
        t = el ? el.offsetHeight : 0;
      this.room = !el
        ? { left: 0, right: 0, bottom: 0 }
        : wide
          ? view === 'map'
            ? { left: w + 24, right: 0, bottom: 0 }
            : { left: 0, right: w + 24, bottom: 0 }
          : { left: 0, right: 0, bottom: t };
      this.at = innerWidth + 'x' + innerHeight;
    }
    if (this.at !== innerWidth + 'x' + innerHeight) {
      this.room = null;
      return this.taken();
    }
    return this.room;
  }
  /** Where the words on the first screen end, on the right. */
  words() {
    if (this.wordsAt !== innerWidth) {
      this.wordsAt = innerWidth;
      const all = document.createRange();
      all.selectNodeContents($('#title p'));
      this.wordsEnd = all.getBoundingClientRect().right;
    }
    return this.wordsEnd;
  }
  /** Does this one show its name just now? */
  named(b) {
    return this.labels.some((l) => l.b === b && l.on);
  }
  leave(url) {
    window.open(url, '_blank', 'noopener');
  }

  /** What a landmark is, beside it or under it with a line up to it: never on top of it. */
  caption(app, pin, x0, x1, y1) {
    const w = app.worlds[app.id],
      { tw, th } = this,
      // How large the landmark is on screen: it is about as wide as it is tall, and never tiny.
      unit = app.H / 2 / (Math.tan(app.cam.fov / 2) * app.cam.dist),
      half = clamp(Math.max(pin.s.h, w.R * 0.13) * unit * 0.8, 20, app.H * 0.3),
      foot = pin.y + pin.s.h * unit * 0.5; // the pin is at its top
    let x = pin.x + half + 18,
      y = foot - th / 2,
      line = 0;
    if (app.focus || x + tw > x1 - 12) {
      x = pin.x - tw / 2;
      y = Math.min(foot + half + (app.wide ? 44 : 26), y1 - th - (app.wide ? 24 : 12));
      line = 22;
    }
    x = clamp(x, x0 + 12, Math.max(x0 + 12, x1 - tw - 12));
    this.tip.style.translate = `${x}px ${Math.max(y, 64)}px`;
    this.tip.style.setProperty('--line', line + 'px');
    this.tip.style.setProperty('--at', clamp(pin.x - x, 14, tw - 14) + 'px');
  }
  /** In flight: the systems that are out of the window, by name, on the side where they are. */
  compass(app, flying) {
    const rows = [[], []];
    if (flying)
      for (const e of app.seen) {
        const { b } = e;
        if ((b.kind !== 'sun' && b.id !== 'about') || (e.on && e.w > 0)) continue;
        const v = sub(e.p, app.cam.eye),
          side = dot(v, app.r.right),
          turn = Math.atan2(Math.abs(side), dot(v, app.r.fwd));
        rows[side > 0 ? 1 : 0].push([turn, b]);
      }
    const want = new Map();
    rows.forEach((r, side) =>
      r
        .sort((a, b) => a[0] - b[0])
        .slice(0, app.wide ? 3 : 1)
        .forEach(([, b], i) => want.set(b, [side, i])),
    );
    for (const { b } of this.labels) {
      if (b.kind !== 'sun' && b.id !== 'about') continue;
      let el = this.away.get(b);
      const at = want.get(b);
      if (!at && !el) continue;
      if (!el) {
        el = h('a', { className: 'edge', textContent: nameOf(b), href: '#' + b.id });
        el.dataset.space = b.space;
        this.edges.append(el);
        this.away.set(b, el);
      }
      const key = at ? at.join() : '';
      if (el.key === key) continue;
      el.key = key;
      el.toggleAttribute('data-on', !!at);
      if (!at) continue;
      el.dataset.side = at[0] ? 'right' : 'left';
      el.style.setProperty('--i', at[1]);
    }
  }
  // ---- every frame ----
  frame(app, dt) {
    const { W, H, view } = app,
      by = new Map(app.seen.map((e) => [e.b, e])),
      room = this.taken(),
      boxes = [],
      x1 = W - room.right,
      x0 = room.left,
      y1 = H - (view === 'fly' ? 84 : room.bottom); // clear of the hint and the Map key
    const flying = view === 'fly' && !app.ship.trip,
      map = view === 'map' && app.map.x > 0.85;
    // Who chooses a place first. In a low window there is not room for all: there the systems do.
    if (this.low !== (this.low = H < 500))
      this.order.sort((a, b) => rank(a.b, this.low) - rank(b.b, this.low));
    for (const l of this.order) {
      const e = by.get(l.b),
        far = l.b.kind === 'sun' ? 620 : l.b.kind === 'planet' ? 330 : 150;
      let on =
        e.on &&
        e.w > 0 &&
        ((map && (app.wide || l.b.kind === 'sun' || l.b.id === 'about')) ||
          (flying && e.d < far && e.px > 5 && !covered(app, e)) ||
          (app.hot === l.b && view !== 'home'));
      if (
        view === 'at' &&
        l.b.id !== app.id &&
        !app.ship.trip &&
        e.on &&
        e.d < 230 &&
        e.px > 10 &&
        !app.focus &&
        !hidden(app, e)
      )
        on = true;
      if (on) {
        l.w ||= l.el.offsetWidth;
        l.h ||= l.el.offsetHeight;
        const r = e.px * (l.b.kind === 'station' ? 0.8 : 1.12) + 6,
          hot = app.hot === l.b;
        // Below its world if there is room, else above, right or left of it. On the map, never over another world.
        const tries = [
          [e.x, Math.min(e.y + r, map ? 1e4 : y1 - 34)],
          [e.x, e.y - r - l.h],
          [e.x + r + l.w / 2, e.y - l.h / 2],
          [e.x - r - l.w / 2, e.y - l.h / 2],
          [e.x + r * 0.7 + l.w / 2, e.y + r * 0.6],
          [e.x - r * 0.7 - l.w / 2, e.y + r * 0.6],
          [e.x + r * 0.7 + l.w / 2, e.y - r * 0.6 - l.h],
          [e.x - r * 0.7 - l.w / 2, e.y - r * 0.6 - l.h],
        ];
        // On the map also a little further out.
        if (map)
          for (const [i, j] of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
            [0.8, 0.8],
            [-0.8, 0.8],
            [0.8, -0.8],
            [-0.8, -0.8],
          ])
            tries.push([e.x + i * (r + 14 + l.w / 2), e.y + j * (r + 14) + ((j - 1) / 2) * l.h]);
        // What has others going round it may also wear its name outside all of their orbits.
        if (map && app.seen.some((q) => q.b.around === l.b.id)) {
          const tilt = Math.abs(app.r.fwd[1]);
          let reach = 0;
          for (const q of app.seen)
            if (q.b.around === l.b.id)
              reach = Math.max(reach, Math.hypot(q.x - e.x, (q.y - e.y) / tilt) * tilt + q.px);
          tries.push([e.x, e.y - reach - l.h - 6], [e.x, e.y + reach + 6]);
        }
        // Where it was, if that will still do; else the first free place. On the map a system or a
        // planet gets its name even with no place free: where it hides the least of a neighbour, but
        // never over another name.
        const all = map ? tries.length : flying ? 2 : 1,
          must = map && (l.b.kind === 'sun' || l.b.kind === 'planet');
        let x,
          y,
          box,
          least = must ? 1e4 : 0.01;
        on = false;
        for (let k = 0; k < all && least > 0; k++) {
          const side = (k + (l.side || 0)) % all,
            [a, b] = tries[side],
            c = [a - l.w / 2 - 3, b - 1, a + l.w / 2 + 3, b + l.h + 1];
          if (
            c[0] <= x0 ||
            c[2] >= x1 ||
            b <= 60 ||
            c[3] >= y1 ||
            boxes.some((q) => q[0] < c[2] && q[2] > c[0] && q[1] < c[3] && q[3] > c[1])
          )
            continue;
          let over = 0;
          if (map || flying)
            for (const q of app.seen)
              if (q !== e && q.on)
                over = Math.max(
                  over,
                  q.px * 0.9 -
                    Math.hypot(q.x - clamp(q.x, c[0], c[2]), q.y - clamp(q.y, c[1], c[3])),
                );
          if (over && over > least - 4) continue; // not back and forth between two like it
          least = over;
          on = true;
          [x, y, box, l.at] = [a, b, c, side];
        }
        if (on) l.side = l.at;
        if (!on && hot) {
          [x, y] = tries[0];
          box = [x, y, x, y];
          on = x - l.w / 2 > x0 && x + l.w / 2 < x1;
        }
        if (on) {
          boxes.push(box);
          l.el.style.translate = `${x}px ${y}px`;
        }
      }
      if (on !== l.on) {
        l.on = on;
        l.el.toggleAttribute('data-on', on);
      }
      if (on) l.el.toggleAttribute('data-hot', app.hot === l.b);
    }
    this.compass(app, flying);
    // Landmarks on the side that faces us.
    const w = app.worlds[app.id];
    let shown = null;
    const taken = []; // two pins never on top of each other: the one that was there stays
    if (w && view === 'at' && !app.ship.trip)
      for (const p of this.pins.sort((a, b) => !!b.on - !!a.on)) {
        const q = w.place(p.s.up, p.s.h * 0.9),
          n = norm(sub(q, w.pos)),
          v = norm(sub(app.cam.eye, q)),
          s = project(app.r.vp, q);
        const x = s.x * W,
          y = s.y * H;
        const on =
          (dot(n, v) > 0.18 || !!w.recipe.station) &&
          (!app.focus || app.focus === p.s) &&
          x < x1 - 10 &&
          y < y1 - 10 &&
          !taken.some((o) => Math.hypot(o.x - x, o.y - y) < 34);
        p.on = on;
        p.el.toggleAttribute('data-on', on);
        if (on) {
          taken.push(p);
          p.x = x;
          p.y = y;
          p.el.style.translate = `${x}px ${y}px`;
          if (this.over === p.s || app.focus === p.s) shown = p;
        }
      }
    else
      for (const p of this.pins) {
        p.on = false;
        p.el.removeAttribute('data-on');
      }
    if ((shown && shown.s) !== this.shown) {
      this.shown = shown && shown.s;
      this.tip.hidden = !shown;
      if (shown) {
        this.tip.replaceChildren(
          h(
            'div',
            {},
            h('strong', { textContent: shown.s.title }),
            h('span', { textContent: shown.s.text }),
          ),
        );
        this.tw = this.tip.offsetWidth;
        this.th = this.tip.offsetHeight;
      }
    }
    if (shown) this.caption(app, shown, x0, x1, y1);
    // Somewhere to land?
    let near = null;
    if (flying && !app.away) {
      const e = app.nearest(app.seen);
      if (e.far < 20 + e.R * 0.5) near = e.b;
      if (this.flown > 0) {
        this.flown -= dt;
      }
    }
    const say = near
      ? near.url
        ? `Open ${nameOf(near)}`
        : near.kind === 'sun'
          ? `Orbit ${nameOf(near)}`
          : `Land on ${nameOf(near)}`
      : '';
    if (say !== this.said) {
      this.said = say;
      this.near = near;
      if (say) $('span', this.prompt).textContent = say;
      this.prompt.toggleAttribute('data-on', !!say);
      this.prompt.inert = !say;
    }
    this.root.toggleAttribute('data-hint', flying && !near && this.flown > 0);
    this.root.toggleAttribute('data-trip', !!app.ship.trip);
  }
}
const rank = (b, low) => ({ planet: 0, sun: low ? -1 : 1, station: 2, moon: 3 })[b.kind];
/** Its middle is behind something nearer. */
const covered = (app, e) =>
  app.seen.some((q) => q !== e && q.on && q.d < e.d && Math.hypot(e.x - q.x, e.y - q.y) < q.px);
/** Behind the world we are at. */
const hidden = (app, e) => {
  const m = app.seen.find((q) => q.b.id === app.id);
  return m && e.d > m.d && Math.hypot(e.x - m.x, e.y - m.y) < m.px + e.px * 0.6;
};
/** Parts of a text whose place on the world goes by another name. */
const PLACES = {
  rockets: 'pad',
  security: 'troy',
  robots: 'troy',
  work: 'raytheon',
  community: 'preparedness',
};
const RESUME = 'https://allenkh.com/allen-hsieh-resume.pdf';
const CONTACT = `<p class="mail"><a id="mail" href="mailto:allen@allenkh.com">allen@allenkh.com</a></p><p class="keys"><button type="button" class="key" id="copy">Copy the address</button><a class="key quiet" href="https://github.com/MeagerPotato" target="_blank" rel="noopener">GitHub</a><a class="key quiet" href="https://www.linkedin.com/in/allenkhsieh" target="_blank" rel="noopener">LinkedIn</a></p>`;
/** The colours of the space we are in, for the panels. */
function paint(root, space) {
  SPACES[space].forEach((c, i) => root.style.setProperty('--s' + i, c));
}
/** The projects, system by system. */
function listHtml() {
  const row = (b) =>
    `<li class="${b.kind}"><a href="#${b.id}" data-b="${b.id}">${esc(nameOf(b))}<small>${PAGES[b.id].status || ''}</small></a>${inside(b.id).length ? `<ul>${inside(b.id).map(row).join('')}</ul>` : ''}</li>`;
  return SYS.map(
    (s) =>
      `<section data-space="${s}"><h2><a href="#${s}" data-b="${s}">${esc(nameOf(BODY[s]))}</a></h2><ul>${inside(s).map(row).join('')}</ul></section>`,
  ).join('');
}
/** What this world is, for the strip over its text. */
const whereHtml = (p, b) =>
  b.around
    ? `${b.kind === 'moon' ? 'A moon of' : 'Orbits'} <a href="#${b.around}">${esc(nameOf(BODY[b.around]))}</a>`
    : b.kind === 'sun'
      ? 'A solar system'
      : 'My home planet';
/** A page: its text, its facts and what goes round it. */
function pageHtml(p, b) {
  const kids = inside(b.id).filter((k) => PAGES[k.id] && PAGES[k.id].kind === 'project');
  const facts = [
    ['Status', p.status],
    ['When', p.when],
    ['Role', p.role],
    ['Built with', p.stack && p.stack.join(', ')],
  ].filter(([, v]) => v);
  return `<header><h1 tabindex="-1">${esc(p.title)}</h1>${p.summary ? `<p class="lede">${esc(p.summary)}</p>` : ''}</header>
    ${p.id === 'contact' ? CONTACT : ''}${p.id === 'resume' ? `<p class="keys"><a class="key" href="${RESUME}" target="_blank" rel="noopener">Open the PDF</a></p>` : ''}
    ${p.links && p.links.length ? `<p class="keys">${p.links.map(([t, u], i) => `<a class="key${i ? ' quiet' : ''}" href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</p>` : ''}
    ${facts.length ? `<dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
    ${p.parts.map((s) => `<section${s.id ? ` data-part="${s.id}"` : ''}>${s.title ? `<h2>${esc(s.title)}</h2>` : ''}${s.html}</section>`).join('')}
    ${kids.length ? `<section class="kids"><h2>${b.kind === 'sun' ? 'Around this sun' : 'Its moons'}</h2><ul>${kids.map((k) => `<li><a href="#${k.id}">${esc(nameOf(k))}</a><p>${esc(PAGES[k.id].summary)}</p></li>`).join('')}</ul></section>` : ''}
    <section class="spots" hidden><h2>${b.kind === 'station' ? 'Look closer' : 'On the surface'}</h2><ul></ul></section>`;
}
function wire(page) {
  const copy = $('#copy', page);
  if (copy)
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText('allen@allenkh.com');
        copy.textContent = 'Copied';
      } catch {
        getSelection().selectAllChildren($('#mail'));
      }
    });
}
/** No WebGL: the same words as an ordinary page. */
export function plain() {
  const root = document.documentElement;
  $('#systems').innerHTML = listHtml();
  paint(root, 'home');
  const show = () => {
    const id = location.hash.slice(1),
      p = Object.hasOwn(PAGES, id) && PAGES[id];
    root.dataset.view = 'plain';
    root.toggleAttribute('data-page', !!p);
    $('#panel').inert = !p;
    $('#list').inert = !!p;
    $('#where').innerHTML = p ? whereHtml(p, BODY[id]) : '';
    $('#page').innerHTML = p ? pageHtml(p, BODY[id]) : '';
    wire($('#page'));
    paint(root, p ? BODY[id].space : 'home');
    scrollTo(0, 0);
  };
  addEventListener('hashchange', show);
  show();
}
