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
    this.order = [...this.labels].sort((a, b) => rank(a.b) - rank(b.b));
    this.fill();
    this.pins = [];
    document.fonts?.ready.then(() => this.labels.forEach((l) => (l.w = l.h = 0)));
    $('#close').addEventListener('click', () => app.go('fly'));
    this.prompt.addEventListener('click', () => this.near && app.open(this.near));
    $('#sound').addEventListener('click', () => {
      const on = app.sound.toggle();
      $('#sound').setAttribute('aria-pressed', on);
    });
    this.panel.addEventListener('scroll', () => this.read(), { passive: true });
    for (const a of document.querySelectorAll('nav a, .keys a, #list a'))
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
    for (const a of document.querySelectorAll('nav a')) {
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
    this.page.innerHTML = pageHtml(p, b);
    this.panel.scrollTop = 0;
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
    const top = this.panel.getBoundingClientRect().top,
      half = this.panel.clientHeight * 0.45;
    let now = null;
    for (const s of this.page.querySelectorAll('[data-part]'))
      if (s.getBoundingClientRect().top - top < half) now = s.dataset.part;
    if (this.panel.scrollTop < 40) now = null;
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
        ? { left: 0, right: 0, bottom: view === 'fly' ? 0 : 0 }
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
  leave(url) {
    window.open(url, '_blank', 'noopener');
  }

  // ---- every frame ----
  frame(app, dt) {
    const { W, H, view } = app,
      by = new Map(app.seen.map((e) => [e.b, e])),
      room = this.taken(),
      boxes = [],
      x1 = W - room.right,
      x0 = room.left,
      y1 = H - room.bottom;
    const flying = view === 'fly' && !app.ship.trip,
      map = view === 'map' && app.map.x > 0.85;
    for (const l of this.order) {
      const e = by.get(l.b),
        far = l.b.kind === 'sun' ? 620 : l.b.kind === 'planet' ? 330 : 150;
      let on =
        e.on &&
        e.w > 0 &&
        ((map && (app.wide || l.b.kind === 'sun' || l.b.id === 'about')) ||
          (flying && e.d < far && e.px > 5) ||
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
          [e.x, Math.min(e.y + r, map ? 1e4 : H - 90)],
          [e.x, e.y - r - l.h],
          [e.x + r + l.w / 2, e.y - l.h / 2],
          [e.x - r - l.w / 2, e.y - l.h / 2],
          [e.x + r * 0.7 + l.w / 2, e.y + r * 0.6],
          [e.x - r * 0.7 - l.w / 2, e.y + r * 0.6],
          [e.x + r * 0.7 + l.w / 2, e.y - r * 0.6 - l.h],
          [e.x - r * 0.7 - l.w / 2, e.y - r * 0.6 - l.h],
        ];
        let x,
          y,
          box,
          k = 0;
        on = false;
        // Systems and planets always get a name on the map, if need be over a neighbour.
        const all = map ? 8 : 1,
          must = map && (l.b.kind === 'sun' || l.b.kind === 'planet') ? 8 : 0;
        for (; k < all + must && !on; k++) {
          [x, y] = tries[map ? (k + (l.side || 0)) % 8 : 0].map(Math.round);
          box = [x - l.w / 2 - 3, y - 1, x + l.w / 2 + 3, y + l.h + 1];
          on =
            box[0] > x0 &&
            box[2] < x1 &&
            y > 60 &&
            box[3] < y1 &&
            !boxes.some((q) => q[0] < box[2] && q[2] > box[0] && q[1] < box[3] && q[3] > box[1]) &&
            !(
              map &&
              k < all &&
              app.seen.some(
                (q) =>
                  q !== e &&
                  q.on &&
                  Math.hypot(q.x - clamp(q.x, box[0], box[2]), q.y - clamp(q.y, box[1], box[3])) <
                    q.px * 0.9,
              )
            );
        }
        if (on && map) l.side = (k - 1 + (l.side || 0)) % 8;
        if (!on && hot) {
          [x, y] = tries[0].map(Math.round);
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
        const x = Math.round(s.x * W),
          y = Math.round(s.y * H);
        const on =
          (dot(n, v) > 0.18 || !!w.recipe.station) &&
          (!app.focus || app.focus === p.s) &&
          x < x1 - 10 &&
          y < y1 - 10 &&
          !taken.some((o) => Math.hypot(o.x - x, o.y - y) < 30);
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
          h('strong', { textContent: shown.s.title }),
          h('span', { textContent: shown.s.text }),
        );
        this.tw = this.tip.offsetWidth;
        this.th = this.tip.offsetHeight;
      }
    }
    if (shown)
      this.tip.style.translate = `${Math.round(clamp(shown.x - this.tw / 2, x0 + 12, Math.max(x0 + 12, x1 - this.tw - 12)))}px ${Math.round(shown.y - this.th - 16 < 64 ? shown.y + 18 : shown.y - this.th - 16)}px`;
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
const rank = (b) => ({ sun: 0, planet: 1, station: 2, moon: 3 })[b.kind];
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
/** A page: its text, its facts and what goes round it. */
function pageHtml(p, b) {
  const kids = inside(b.id).filter((k) => PAGES[k.id] && PAGES[k.id].kind === 'project');
  const facts = [
    ['Status', p.status],
    ['When', p.when],
    ['Role', p.role],
    ['Built with', p.stack && p.stack.join(', ')],
  ].filter(([, v]) => v);
  const orbit =
    b.around && PAGES[b.around] && p.kind === 'project'
      ? `<p class="where">${b.kind === 'moon' ? 'A moon of' : 'Orbits'} <a href="#${b.around}">${esc(nameOf(BODY[b.around]))}</a></p>`
      : '';
  return `<header><h1 tabindex="-1">${esc(p.title)}</h1>${orbit}${p.summary ? `<p class="lede">${esc(p.summary)}</p>` : ''}</header>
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
      p = PAGES[id];
    root.dataset.view = 'plain';
    root.toggleAttribute('data-page', !!p);
    $('#panel').inert = !p;
    $('#list').inert = !!p;
    $('#page').innerHTML = p ? pageHtml(p, BODY[id]) : '';
    wire($('#page'));
    paint(root, p ? BODY[id].space : 'home');
    scrollTo(0, 0);
  };
  addEventListener('hashchange', show);
  show();
}
