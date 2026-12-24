// Sound, made on the spot: the music is a slow chord under everything, the effects are the engine and
// small keys. Off until someone asks for it, and nothing is downloaded or even set up before that.
/** The three steps of the sound button, by `Sound.level`. */
export const LEVELS = ['Muted', 'Effects', 'Effects and music'];
const CHORDS = {
  home: [110, 164.8, 246.9, 277.2],
  software: [98, 146.8, 220, 329.6],
  hardware: [87.3, 130.8, 196, 293.7],
  hackathons: [116.5, 174.6, 233.1, 349.2],
  research: [103.8, 155.6, 207.7, 311.1],
};

export class Sound {
  level = 0;
  /** One step on: muted, effects, effects and music, muted. */
  next() {
    if (!this.ctx) this.make();
    this.level = (this.level + 1) % LEVELS.length;
    this.ctx.resume();
    clearTimeout(this.off);
    if (!this.level) this.off = setTimeout(() => this.sleep(document.hidden), 600); // faded by then
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(this.level ? 0.5 : 0, t, 0.08);
    this.music.gain.setTargetAtTime(this.level === 2 ? 0.1 : 0, t, 0.4);
    this.tick();
  }
  /** Nobody is looking: silence, until they are back. */
  sleep(hidden) {
    if (!this.ctx) return;
    if (hidden || !this.level) this.ctx.suspend();
    else this.ctx.resume();
  }
  make() {
    const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)()),
      out = (this.out = c.createGain());
    out.gain.value = 0;
    const soft = c.createDynamicsCompressor();
    out.connect(soft).connect(c.destination);
    // The chord: four voices, each two waves a hair apart, behind a filter that breathes.
    const f = (this.filter = c.createBiquadFilter()),
      pad = (this.music = c.createGain()),
      lfo = c.createOscillator(),
      depth = c.createGain();
    f.type = 'lowpass';
    f.frequency.value = 520;
    f.Q.value = 0.6;
    pad.gain.value = 0;
    lfo.frequency.value = 0.05;
    depth.gain.value = 210;
    lfo.connect(depth).connect(f.frequency);
    lfo.start();
    f.connect(pad).connect(out);
    this.voices = CHORDS.home.map((hz) =>
      [-3, 4].map((cents) => {
        const o = c.createOscillator();
        o.type = 'triangle';
        o.frequency.value = hz;
        o.detune.value = cents;
        o.connect(f);
        o.start();
        return o;
      }),
    );
    // The engine: noise through a filter that opens with the throttle.
    const n = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)),
      d = n.getChannelData(0);
    for (let i = 0, b = 0; i < d.length; i++) {
      b = b * 0.92 + (Math.random() * 2 - 1) * 0.08;
      d[i] = b * 3;
    }
    const s = c.createBufferSource();
    s.buffer = n;
    s.loop = true;
    this.engine = c.createGain();
    this.engine.gain.value = 0;
    this.throat = c.createBiquadFilter();
    this.throat.type = 'bandpass';
    this.throat.frequency.value = 180;
    this.throat.Q.value = 0.7;
    s.connect(this.throat).connect(this.engine).connect(out);
    s.start();
  }
  note(hz, at = 0, long = 0.12, loud = 0.08, type = 'square') {
    if (!this.level) return;
    const c = this.ctx,
      t = c.currentTime + at,
      o = c.createOscillator(),
      g = c.createGain(),
      f = c.createBiquadFilter();
    o.type = type;
    o.frequency.value = hz;
    f.type = 'lowpass';
    f.frequency.value = 2400;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0004, t + long);
    o.connect(f).connect(g).connect(this.out);
    o.start(t);
    o.stop(t + long + 0.02);
  }
  tick() {
    this.note(660, 0, 0.07, 0.05);
    this.note(990, 0.045, 0.09, 0.04);
  }
  /** Setting off: a low swell as long as the trip. */
  go(long) {
    if (!this.level) return;
    const c = this.ctx,
      t = c.currentTime,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    s.loop = true;
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(140, t);
    f.frequency.exponentialRampToValueAtTime(1500, t + long * 0.5);
    f.frequency.exponentialRampToValueAtTime(120, t + long);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.55, t + long * 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, t + long);
    s.connect(f).connect(g).connect(this.out);
    s.start(t);
    s.stop(t + long);
  }
  land() {
    const [, a, b, d] = CHORDS[this.space || 'home'];
    [a * 2, b * 2, d * 2].forEach((hz, i) => this.note(hz, i * 0.09, 0.7, 0.05, 'triangle'));
  }
  /** Every frame. */
  set(thrust, fast, space) {
    if (!this.level) return;
    const t = this.ctx.currentTime;
    this.engine.gain.setTargetAtTime(thrust * 0.2, t, 0.1);
    this.throat.frequency.setTargetAtTime(150 + thrust * 260 + fast * 500, t, 0.12);
    if (space === this.space) return;
    this.space = space;
    this.voices.forEach((v, i) =>
      v.forEach((o) => o.frequency.setTargetAtTime(CHORDS[space][i], t, 0.9)),
    );
  }
}
