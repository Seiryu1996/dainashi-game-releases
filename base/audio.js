/* 台無しゲーム base/audio.js — 音はすべて計算で作る（録音素材なし） */
(function (root) {
'use strict';
const D = root.D = root.D || {};
const SR = 32000, TAU = Math.PI * 2;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

/* ---------- 波形づくり（純粋な計算。Node でも動く） ---------- */
function table(h) { // 倍音の強さ → 1周期の波
  const n = 1024, t = new Float32Array(n + 1);
  h.forEach((a, k) => { if (a) for (let i = 0; i <= n; i++) t[i] += a * Math.sin(TAU * (k + 1) * i / n); });
  let m = 0; for (const v of t) m = Math.max(m, Math.abs(v)); for (let i = 0; i <= n; i++) t[i] /= m || 1;
  return t;
}
const harm = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
function norm(s, peak = 0.9) { let m = 0; for (const v of s) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < s.length; i++) s[i] *= peak / m; return s; }
function sustained(freq, o) { // のばせる音。後半はループできるように継ぎ目を混ぜる
  const len = Math.floor(SR * 2.4), s = new Float32Array(len), nh = Math.max(3, Math.min(o.h, Math.floor(SR * 0.45 / freq)));
  const bright = table(harm(nh, o.f)), dull = table(harm(nh, k => o.f(k) / Math.pow(k, o.soft || 1)));
  const vs = o.voices || 1;
  for (let v = 0; v < vs; v++) {
    let ph = Math.random() * 1024; const det = vs > 1 ? Math.pow(2, ((v / (vs - 1)) - .5) * (o.spread || 14) / 1200) : 1, vp = Math.random() * TAU, vr = (o.vr || 5.4) * (.92 + Math.random() * .16);
    for (let i = 0; i < len; i++) {
      const t = i / SR, vib = 1 + (o.vib || 0) * Math.min(1, t * 2.5) * Math.sin(TAU * vr * t + vp);
      ph += 1024 * freq * det * vib / SR; while (ph >= 1024) ph -= 1024;
      const k = ph | 0, fr = ph - k, b = bright[k] + (bright[k + 1] - bright[k]) * fr, d = dull[k] + (dull[k + 1] - dull[k]) * fr;
      const br = o.swell ? Math.min(1, t / o.swell) : 1; s[i] += b * br + d * (1 - br);
    }
  }
  if (o.noise) { let lp = 0; for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * .35; s[i] += lp * o.noise * vs * (1 + 4 * Math.exp(-i / SR * 22)); } }
  norm(s);
  const a = Math.floor(SR * .8), b = Math.floor(SR * 2.3), x = Math.floor(SR * .12);
  for (let i = 0; i < x; i++) { const w = i / x; s[b - x + i] = s[b - x + i] * Math.cos(w * Math.PI / 2) + s[a - x + i] * Math.sin(w * Math.PI / 2); }
  return { s, loop: [a / SR, b / SR] };
}
function struck(freq, o) { // 叩く・弾く音
  const len = Math.floor(SR * o.dur), s = new Float32Array(len);
  o.p.forEach(([r, a, d]) => { const f = freq * r; if (f > SR * .45) return; let ph = Math.random() * TAU * (o.rnd ? 1 : 0); for (let i = 0; i < len; i++) { const t = i / SR; ph += TAU * f * (1 + (o.drop || 0) * Math.exp(-t * 30)) / SR; s[i] += Math.sin(ph) * a * Math.exp(-t / d); } });
  if (o.click) for (let i = 0; i < SR * .03; i++) s[i] += (Math.random() * 2 - 1) * o.click * Math.exp(-i / SR * 180);
  const at = Math.floor(SR * .002); for (let i = 0; i < at; i++) s[i] *= i / at;
  for (let i = 0; i < 600; i++) s[len - 1 - i] *= i / 600;
  return { s: norm(s) };
}
const FORM = { a: [800, 1250, 2700], i: [320, 2350, 3000], u: [350, 1250, 2400], e: [520, 1950, 2600], o: [500, 880, 2600] };
function vowel(freq, v, breath = .04) { // 声：声帯パルス＋共鳴
  const F = FORM[v]; return sustained(freq, { h: 60, vib: .006, vr: 5, noise: breath, f: k => { const f = k * freq; let g = 0; F.forEach((c, i) => { const bw = 90 + i * 60; g += [1, .6, .3][i] / (1 + Math.pow((f - c) / bw, 2)); }); return (g + .012) / Math.pow(k, .35); } });
}
function noiseBuf(dur, fn) { const n = Math.floor(SR * dur), s = new Float32Array(n), st = {}; for (let i = 0; i < n; i++) s[i] = fn(i / SR, Math.random() * 2 - 1, st); for (let i = 0; i < 300 && i < n; i++) s[n - 1 - i] *= i / 300; return { s: norm(s) }; }
const lp = (st, k, x, c) => (st[k] = (st[k] || 0) + (x - (st[k] || 0)) * c);
const bp = (st, k, x, f, q) => { const w = 2 * Math.sin(Math.PI * Math.min(f, 7000) / SR); const S = st[k] = st[k] || [0, 0]; S[0] += w * S[1]; const h = x - S[0] - q * S[1]; S[1] += w * h; return S[1]; };

/* 楽器。値は [基準の音高..., 作り方] */
const INST = {
  strings: { at: [43, 55, 67, 79, 91], mk: f => sustained(f, { h: 40, voices: 4, spread: 16, vib: .0035, noise: .03, f: k => 1 / k * (k > 12 ? .6 : 1) }), a: .06, r: .22, g: .5 },
  solo: { at: [55, 67, 79, 91], mk: f => sustained(f, { h: 40, voices: 1, vib: .006, noise: .05, f: k => (k % 2 ? 1 : .8) / k }), a: .04, r: .12, g: .42 },
  bass: { at: [28, 40, 52], mk: f => sustained(f, { h: 30, voices: 3, spread: 10, vib: .002, noise: .03, f: k => 1 / Math.pow(k, 1.1) }), a: .05, r: .18, g: .7 },
  flute: { at: [67, 79, 91], mk: f => sustained(f, { h: 6, vib: .005, noise: .12, f: k => [1, .45, .16, .06, .03, .01][k - 1] }), a: .05, r: .1, g: .42 },
  clarinet: { at: [50, 62, 74, 86], mk: f => sustained(f, { h: 20, vib: .001, noise: .02, f: k => (k % 2 ? 1 : .12) / Math.pow(k, .95) }), a: .03, r: .08, g: .36 },
  horn: { at: [41, 53, 65, 77], mk: f => sustained(f, { h: 18, voices: 2, spread: 8, swell: .12, soft: 1.2, f: k => 1 / Math.pow(k, 1.45) }), a: .04, r: .15, g: .55 },
  trumpet: { at: [55, 67, 79], mk: f => sustained(f, { h: 28, voices: 2, spread: 7, swell: .07, vib: .002, f: k => (k < 7 ? 1 : 6 / k) / Math.pow(k, .55) }), a: .02, r: .08, g: .34 },
  trombone: { at: [40, 52, 64], mk: f => sustained(f, { h: 26, voices: 2, spread: 8, swell: .08, f: k => (k < 6 ? 1 : 5 / k) / Math.pow(k, .6) }), a: .03, r: .1, g: .42 },
  tuba: { at: [29, 41, 53], mk: f => sustained(f, { h: 14, swell: .06, f: k => 1 / Math.pow(k, 1.1) }), a: .03, r: .1, g: .7 },
  organ: { at: [36, 48, 60, 72, 84], mk: f => sustained(f, { h: 16, voices: 2, spread: 5, f: k => [1, .7, .3, .5, .05, .2, .02, .3, 0, .05, 0, .05, 0, 0, 0, .12][k - 1] || 0 }), a: .03, r: .25, g: .4 },
  la: { at: [45, 57, 69], mk: f => vowel(f, 'a'), a: .05, r: .1, g: .5 },
  pizz: { at: [43, 55, 67, 79], mk: f => struck(f, { dur: .7, click: .15, p: harm(10, k => [k * (1 + k * k * .0004), 1 / k, .22 / Math.sqrt(k)]) }), one: 1, g: .75 },
  piano: { at: [36, 48, 60, 72, 84], mk: f => struck(f, { dur: 2.2, click: .12, p: harm(14, k => [k * Math.sqrt(1 + k * k * .0004), 1 / Math.pow(k, 1.1), 1.1 / Math.pow(k, .7)]) }), one: 1, g: .6, r: .2 },
  celesta: { at: [60, 72, 84], mk: f => struck(f, { dur: 1.6, p: [[1, 1, .7], [4, .3, .25], [2, .1, .4]] }), one: 1, g: .4 },
  timp: { at: [38, 45], mk: f => struck(f, { dur: 1.6, drop: .12, click: .5, p: [[1, 1, .5], [1.5, .6, .4], [1.98, .35, .3], [2.44, .2, .2]] }), one: 1, g: 1 },
  tri: { at: [96], mk: f => struck(f, { dur: 3, rnd: 1, p: [[1, .5, .9], [1.71, .6, 1.1], [2.53, .7, 1], [3.17, .5, .8], [4.4, .3, .5]] }), one: 1, g: .3 },
  bell: { at: [48, 60], mk: f => struck(f, { dur: 3.5, p: [[1, .8, 1.6], [2, 1, 1.2], [2.4, .6, .9], [3, .5, .7], [4.5, .3, .4], [5.3, .2, .3]] }), one: 1, g: .5 },
  mokugyo: { at: [55], mk: f => struck(f, { dur: .25, drop: .15, click: .2, p: [[1, 1, .06], [2.1, .3, .03]] }), one: 1, g: .9 },
  kick: { at: [36], mk: () => struck(52, { dur: .35, drop: 2.2, click: .3, p: [[1, 1, .14]] }), one: 1, g: 1 },
  snare: { at: [60], mk: () => noiseBuf(.22, (t, n, st) => n * Math.exp(-t * 22) + .6 * Math.sin(TAU * 190 * t) * Math.exp(-t * 30)), one: 1, g: .5 },
  hat: { at: [60], mk: () => noiseBuf(.08, (t, n, st) => (n - lp(st, 'a', n, .5)) * Math.exp(-t * 60)), one: 1, g: .3 },
  cymbal: { at: [60], mk: () => noiseBuf(2.2, (t, n, st) => { let q = 0; for (const f of [2057, 3011, 4253, 5417, 6789]) q += Math.sign(Math.sin(TAU * f * t)); return ((n - lp(st, 'a', n, .45)) + q * .12) * Math.exp(-t * 1.9) * Math.min(1, t * 300); }), one: 1, g: .5 },
};
/* 効果音 */
const SFX = {
  splat: () => noiseBuf(.3, (t, n, st) => bp(st, 'a', n, 500 + 1500 * Math.exp(-t * 30), .5) * Math.exp(-t * 14) + Math.sin(TAU * (90 + 200 * Math.exp(-t * 40)) * t) * Math.exp(-t * 22) * .6),
  thud: () => noiseBuf(.35, (t, n, st) => Math.sin(TAU * (60 + 70 * Math.exp(-t * 40)) * t) * Math.exp(-t * 13) + lp(st, 'a', n, .12) * Math.exp(-t * 30) * 1.4),
  wood: () => noiseBuf(.25, (t, n, st) => (Math.sin(TAU * 310 * t) + .7 * Math.sin(TAU * 517 * t) + .5 * Math.sin(TAU * 890 * t)) * Math.exp(-t * 34) + n * .3 * Math.exp(-t * 90)),
  clank: () => noiseBuf(.7, (t, n) => (Math.sin(TAU * 740 * t) + .8 * Math.sin(TAU * 1370 * t) + .6 * Math.sin(TAU * 2230 * t) + .4 * Math.sin(TAU * 3410 * t)) * Math.exp(-t * 7) + n * .3 * Math.exp(-t * 80)),
  glass: () => { const p = Array.from({ length: 34 }, () => [Math.random() * .7, 1800 + Math.random() * 5200, 18 + Math.random() * 40]); return noiseBuf(1.3, (t, n, st) => { let v = (n - lp(st, 'a', n, .4)) * Math.exp(-t * 18); for (const [a, f, d] of p) if (t > a) v += .5 * Math.sin(TAU * f * (t - a)) * Math.exp(-(t - a) * d); return v; }); },
  boom: () => noiseBuf(1.6, (t, n, st) => { const x = lp(st, 'a', n, .02 + .4 * Math.exp(-t * 9)); return Math.tanh((x * 5 + Math.sin(TAU * (38 + 60 * Math.exp(-t * 12)) * t)) * 1.6 * Math.exp(-t * 3)); }),
  boing: () => noiseBuf(.6, (t) => Math.sin(TAU * (180 * t + 6 * Math.sin(TAU * 11 * t) * Math.exp(-t * 3))) * Math.exp(-t * 6)),
  whoosh: () => noiseBuf(.45, (t, n, st) => bp(st, 'a', n, 400 + 1500 * Math.sin(Math.PI * t / .45), .35) * Math.sin(Math.PI * t / .45)),
  pop: () => noiseBuf(.14, (t, n) => n * Math.exp(-t * 70) + Math.sin(TAU * 420 * t) * Math.exp(-t * 60)),
  snap: () => noiseBuf(.5, (t, n) => n * Math.exp(-t * 120) + Math.sin(TAU * (900 * t - 700 * t * t)) * Math.exp(-t * 12) * .8),
  squeak: () => noiseBuf(.4, (t, n) => Math.sign(Math.sin(TAU * (1100 * t + 900 * t * t + .6 * Math.sin(TAU * 37 * t)))) * Math.sin(Math.PI * t / .4) * .5 + n * .1),
  meow: () => { let ph = 0; return noiseBuf(.75, (t, n, st) => { const f = 430 + 330 * Math.sin(Math.PI * Math.pow(t / .75, .7)); ph += f / SR; const x = (ph % 1) * 2 - 1; return (bp(st, 'a', x, 700 + 1200 * Math.sin(Math.PI * t / .75), .18) + .5 * bp(st, 'b', x, 2400, .2)) * Math.pow(Math.sin(Math.PI * t / .75), .6); }); },
  clap: () => noiseBuf(.12, (t, n, st) => bp(st, 'a', n, 1250, .5) * (Math.exp(-t * 60) + .5 * Math.exp(-Math.abs(t - .012) * 300))),
  shutter: () => noiseBuf(.12, (t, n) => n * (Math.exp(-t * 200) + .7 * (t > .05 ? Math.exp(-(t - .05) * 200) : 0))),
  slide: () => { let ph = 0; return noiseBuf(.8, t => { ph += (1500 - 1250 * t / .8) / SR; return Math.sin(TAU * ph) * Math.min(1, t * 30); }); },
  slideup: () => { let ph = 0; return noiseBuf(.7, t => { ph += (350 + 1400 * t / .7) / SR; return Math.sin(TAU * ph) * Math.min(1, t * 30); }); },
  fire: () => noiseBuf(1.8, (t, n, st) => lp(st, 'a', n, .06) * 1.2 + (Math.random() < .0016 ? n * 6 : 0)),
  fuse: () => noiseBuf(.9, (t, n, st) => (n - lp(st, 'a', n, .5)) * (.4 + .6 * Math.random())),
  rain: () => noiseBuf(2.5, (t, n, st) => (n - lp(st, 'a', n, .3)) * .5 * Math.min(1, t * 4)),
  applause: () => { const p = Array.from({ length: 420 }, () => Math.random() * 3.2).sort((a, b) => a - b); let k = 0; const on = []; return noiseBuf(3.4, (t, n, st) => { while (k < p.length && p[k] < t) on.push(p[k++]); while (on.length && t - on[0] > .05) on.shift(); let v = 0; for (const a of on) v += Math.exp(-(t - a) * 90); return bp(st, 'a', n, 1300, .6) * v * Math.min(1, t * 3) * Math.min(1, (3.4 - t) * 1.5); }); },
  gasp: () => noiseBuf(.8, (t, n, st) => (bp(st, 'a', n, 700 + 700 * t, .22) + bp(st, 'b', n, 1500 + 900 * t, .25) * .7) * Math.pow(Math.sin(Math.PI * Math.min(1, t / .8)), 1.4)),
  ding: () => struck(1318, { dur: 1.2, p: [[1, 1, .4], [2.76, .4, .2], [5.4, .2, .1]] }),
  zap: () => noiseBuf(.5, (t, n) => Math.sign(Math.sin(TAU * 100 * t)) * (Math.random() < .5 ? n : .3) * Math.exp(-t * 4)),
  phone: () => noiseBuf(1.1, t => (Math.sin(TAU * (Math.floor(t * 16) % 2 ? 1046 : 1318) * t)) * (t < .95 ? 1 : 0) * .8),
  murmur: () => { const vs = Array.from({ length: 14 }, () => ({ f: 95 + Math.random() * 130, ph: Math.random(), r: 2.5 + Math.random() * 3, o: Math.random() * 6, c: 400 + Math.random() * 500 })); return noiseBuf(3, (t, n, st) => { let v = 0; vs.forEach((q, i) => { q.ph += q.f * (1 + .1 * Math.sin(q.o + t * 3)) / SR; v += bp(st, i, (q.ph % 1) * 2 - 1, q.c, .25) * Math.max(0, Math.sin(TAU * q.r * t + q.o)); }); return v * Math.min(1, t * 6, (3 - t) * 6); }); },
};
D.synth = { SR, INST, SFX, vowel, mtof, sustained, struck, noiseBuf };

/* ---------- 再生 ---------- */
class Audio {
  constructor() { this.ready = false; this.muted = false; this.bank = {}; this.sb = {}; this.vow = {}; this.live = 0; }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  async boot(ctx, onProg) { // クリックの中で ctx を作って渡すこと
    this.ctx = ctx;
    const c = ctx;
    this.master = c.createGain(); this.master.gain.value = .85;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .2;
    this.master.connect(comp); comp.connect(c.destination);
    this.wet = c.createConvolver(); const wg = c.createGain(); wg.gain.value = .55; this.wet.connect(wg); wg.connect(this.master);
    const L = Math.floor(c.sampleRate * 2), ir = c.createBuffer(2, L, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let q = 0; for (let i = 0; i < L; i++) { const t = i / c.sampleRate; q += ((Math.random() * 2 - 1) - q) * (.75 - .6 * t / 2); d[i] = q * Math.pow(1 - i / L, 2) * Math.exp(-t * 2.1); } } this.wet.buffer = ir;
    this.fx = this.channel({ send: .25 });
    this.ready = true;
    const jobs = [];
    for (const k in SFX) jobs.push(() => { this.sb[k] = this.buf(SFX[k]()); });
    for (const v in FORM) jobs.push(() => { this.vow[v] = this.buf(vowel(150, v)); });
    for (let i = 0; i < jobs.length; i++) { jobs[i](); if (i % 3 === 2) { onProg && onProg(i / jobs.length); await new Promise(r => setTimeout(r)); } }
  }
  async load(names, onProg) { // 使う楽器だけ作る
    let i = 0; const todo = names.filter(n => !this.bank[n]);
    for (const n of todo) { const d = INST[n], zones = []; for (const m of d.at) { zones.push({ m, ...this.buf(d.mk(mtof(m))) }); await new Promise(r => setTimeout(r)); } this.bank[n] = { d, zones }; onProg && onProg(++i / todo.length); }
  }
  buf(o) { const b = this.ctx.createBuffer(1, o.s.length, SR); b.getChannelData(0).set(o.s); return { b, loop: o.loop }; }
  channel({ pan = 0, gain = 1, send = .3 } = {}) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner(), s = c.createGain(); g.gain.value = gain; p.pan.value = pan; s.gain.value = send;
    g.connect(p); p.connect(this.master); p.connect(s); s.connect(this.wet); return { in: g, g, p, s, off() { try { g.disconnect(); p.disconnect(); s.disconnect(); } catch (e) { } } };
  }
  /* 音符を鳴らす。cents=ずれ, bend=[行き先の半音, 秒] */
  note(inst, m, { t = this.now, dur = .4, v = .7, ch = this.fx, cents = 0, bend, a } = {}) {
    if (!this.ready || this.live > 110) return null; const bk = this.bank[inst]; if (!bk) return null;
    let z = bk.zones[0]; for (const q of bk.zones) if (Math.abs(q.m - m) < Math.abs(z.m - m)) z = q;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), d = bk.d; s.buffer = z.b; t = Math.max(t, c.currentTime);
    const rate = Math.pow(2, ((d.at.length === 1 && d.at[0] === 60 ? 0 : m - z.m) + cents / 100) / 12); s.playbackRate.setValueAtTime(rate, t);
    if (bend) s.playbackRate.exponentialRampToValueAtTime(rate * Math.pow(2, bend[0] / 12), t + bend[1]);
    const pk = Math.max(.0005, v * d.g); s.start(t); g.gain.setValueAtTime(0, t); // start は必ず stop より先
    if (d.one) { g.gain.linearRampToValueAtTime(pk, t + .003); if (d.r) { g.gain.setValueAtTime(pk, t + dur); g.gain.exponentialRampToValueAtTime(.001, t + dur + d.r * 2); s.stop(t + dur + d.r * 2 + .02); } }
    else { const at = Math.min(a || d.a, dur * .5); s.loop = true; s.loopStart = z.loop[0]; s.loopEnd = z.loop[1]; g.gain.linearRampToValueAtTime(pk, t + at); g.gain.setValueAtTime(pk, Math.max(t + at, t + dur)); g.gain.linearRampToValueAtTime(0, t + Math.max(at, dur) + d.r); s.stop(t + Math.max(at, dur) + d.r + .03); }
    s.connect(g); g.connect(ch.in); this.live++; s.onended = () => { this.live--; g.disconnect(); }; return s;
  }
  /* 効果音 */
  sfx(name, { v = .7, rate = 1, pan = 0, when = 0, loop = false } = {}) {
    if (!this.ready || !this.sb[name] || this.live > 130) return null;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.sb[name].b; s.playbackRate.value = rate; g.gain.value = v; p.pan.value = Math.max(-1, Math.min(1, pan)); s.loop = loop;
    s.connect(g); g.connect(p); p.connect(this.fx.in); s.start(c.currentTime + when); this.live++; s.onended = () => { this.live--; p.disconnect(); }; return { s, g, stop: (f = .1) => { g.gain.setTargetAtTime(0, c.currentTime, f / 3); s.stop(c.currentTime + f); } };
  }
  /* 声：母音をつないだ意味のない言葉。pitch=基準Hz, mood: talk/scream/angry/cry/chant/laugh/sneeze */
  voice({ pitch = 150, mood = 'talk', n = 4, v = .5, pan = 0, rate = 1 } = {}) {
    if (!this.ready || this.live > 110) return; const c = this.ctx, V = 'aiueo'; let t = c.currentTime;
    const one = (vw, f0, f1, d, g0) => { const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), z = this.vow[vw]; if (!z) return; s.buffer = z.b; s.loop = true; s.loopStart = z.loop[0]; s.loopEnd = z.loop[1]; s.playbackRate.setValueAtTime(f0 / 150, t); s.playbackRate.exponentialRampToValueAtTime(f1 / 150, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(g0, t + .025); g.gain.setValueAtTime(g0, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d); p.pan.value = Math.max(-1, Math.min(1, pan)); s.connect(g); g.connect(p); p.connect(this.fx.in); s.start(t, .8); s.stop(t + d + .02); this.live++; s.onended = () => { this.live--; p.disconnect(); }; };
    if (mood === 'scream') { const k = 1.9 + Math.random() * .8; one(Math.random() < .7 ? 'a' : 'o', pitch * k * .8, pitch * k * 1.25, .16, v); t += .13; one('a', pitch * k * 1.25, pitch * k * .6, .5 + Math.random() * .5, v); return; }
    if (mood === 'laugh') { for (let i = 0; i < n; i++) { const k = 1.75 - i * .1 / Math.max(1, n / 5) + Math.random() * .1; one(Math.random() < .8 ? 'a' : 'e', pitch * k, pitch * k * .8, .1, v); t += .135; } return; }
    if (mood === 'sneeze') { one('a', pitch * 1.1, pitch * 1.5, .3, v * .5); t += .34; one('e', pitch * 2.2, pitch * .9, .16, v * 1.2); return; }
    if (mood === 'cry') { for (let i = 0; i < n; i++) { one('u', pitch * 1.7, pitch * 1.2, .32, v); t += .36; } return; }
    for (let i = 0; i < n; i++) { const ang = mood === 'angry', ch = mood === 'chant', d = (ch ? .34 : ang ? .13 : .11 + Math.random() * .06) / rate, k = ch ? 1 : ang ? 1.25 + Math.random() * .35 : .95 + Math.random() * .3; one(V[Math.random() * 5 | 0], pitch * k, pitch * k * (ch ? 1 : i === n - 1 ? (ang ? .8 : 1.15) : .96), d * 1.15, v); t += d; }
  }
  mute(b) { this.muted = b; if (this.master) this.master.gain.setTargetAtTime(b ? 0 : .85, this.now, .03); }
}
D.Audio = Audio;

/* ---------- 楽譜を鳴らす。パートごとに別の時計を持つので、ばらばらにずれていける ---------- */
/* notes の書き方: "F#4:1 F#4 G4 A4:2 -:1"（音名:拍。省略時は直前の長さ） */
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
D.parse = function (str, start = 0, v = .7, tr = 0) { let b = start, d = 1; const out = []; for (const tok of str.trim().split(/\s+/)) { if (tok === '|') continue; const [n, l] = tok.split(':'); if (l) d = eval2(l); if (n !== '-') { for (const q of n.split('+')) { const m = /^([A-G])([#b]?)(\d)$/.exec(q); out.push({ b, d, m: 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + tr, v }); } } b += d; } out.end = b; return out; };
function eval2(l) { const [a, b] = l.split('/'); return b ? a / b : +a; }
class Sequencer {
  /* parts: {id:{notes:[{b,d,m,v}], play(note,time,spb)}}, tempo: beat=>bpm, end: 拍 */
  constructor(audio, { parts, tempo, end, loop = false }) { this.A = audio; this.parts = parts; this.tempo = tempo; this.end = end; this.loop = loop; this.mul = 1; this.beat = 0; this.t = 0; this.on = false; this.done = false; for (const k in parts) { const p = parts[k]; p.id = k; p.notes.sort((a, b) => a.b - b.b); p.i = 0; p.beat = 0; p.t = 0; p.drift = 1; p.free = false; } }
  start(at = this.A.now + .15) { this.on = true; this.t = at; for (const k in this.parts) this.parts[k].t = at; }
  stop() { this.on = false; }
  seek(b) { const n = this.A.now + .1; this.beat = b; this.t = n; for (const k in this.parts) { const p = this.parts[k]; p.beat = b; p.t = n; p.i = p.notes.findIndex(q => q.b >= b - 1e-6); if (p.i < 0) p.i = p.notes.length; } }
  tick(look = .16) {
    if (!this.on) return; const hz = this.A.now + look; if (hz - this.t > 1.2) { const n = this.A.now; this.t = n; for (const k in this.parts) this.parts[k].t = n; } // 裏に回っていた時は追いかけない
    const step = (o, mul) => { const spb = 60 / (Math.max(20, this.tempo(o.beat)) * Math.max(.05, mul)); return spb; };
    { const s = step(this, this.mul); this.beat += (hz - this.t) / s; this.t = hz; }
    for (const k in this.parts) {
      const p = this.parts[k]; let guard = 0;
      while (p.t < hz && guard++ < 60) {
        const err = p.free ? 0 : Math.max(-.25, Math.min(.25, (this.beat - p.beat) * .25)), s = step(p, this.mul * p.drift * (1 + err)), nx = p.notes[p.i], room = (hz - p.t) / s;
        if (nx && nx.b <= p.beat + room) { p.t += Math.max(0, nx.b - p.beat) * s; p.beat = Math.max(p.beat, nx.b); p.i++; p.play(nx, p.t, s); } else { p.beat += room; p.t = hz; }
      }
    }
    if (this.beat >= this.end) { if (this.loop) { this.beat -= this.end; for (const k in this.parts) { const p = this.parts[k]; p.beat = this.beat; p.i = 0; } } else { this.done = true; this.on = false; } }
  }
}
D.Sequencer = Sequencer;
if (typeof module !== 'undefined') module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
