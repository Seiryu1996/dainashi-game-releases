/* 台無しゲーム base/core.js — 形づくり・物理・視点・出来事・ループ
   前提: window.THREE (r159), window.CANNON (cannon-es) */
(function (root) {
'use strict';
const D = root.D = root.D || {}, T = root.THREE;
const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pickOne = a => a[Math.random() * a.length | 0];
Object.assign(D, { V3, clamp, lerp, rnd, pickOne });

/* ===== 形 ===== D.mg([[形, 色, {p,r,s}], ...]) で1つのモデルにまとめる ===== */
D.B = (w, h, d) => new T.BoxGeometry(w, h, d);
const lo = n => D.lowSpec && n > 6 ? Math.max(6, Math.round(n * .62)) : n; // 電話では面を減らす
D.S = (r, a = 14, b = 10, ...q) => new T.SphereGeometry(r, lo(a), lo(b), ...q);
D.C = (t, b, h, n = 14, open = false, a0 = 0, a1 = Math.PI * 2) => new T.CylinderGeometry(t, b, h, n, 1, open, a0, a1);
D.K = (r, l, a = 4, b = 10) => new T.CapsuleGeometry(r, l, D.lowSpec ? 3 : a, lo(b));
D.T = (r, t, a = 8, b = 20, arc = Math.PI * 2) => new T.TorusGeometry(r, t, a, b, arc);
D.L = (pts, n = 20) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n);
D.P = (pts, r, n = 24, m = 8, closed = false) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V3(...p)), closed), n, r, m, closed);
D.X = (pts, depth, bevel = 0) => { const s = new T.Shape(); pts.forEach((p, i) => i ? (p.length > 2 ? s.bezierCurveTo(...p) : s.lineTo(...p)) : s.moveTo(...p)); const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -depth / 2); return g; };
D.RB = (w, h, d, r = .04) => { // 角の丸い箱
  r = Math.min(r, w / 2, h / 2, d / 2); const g = new T.BoxGeometry(2, 2, 2, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, v = V3(), c = V3(), H = [w / 2, h / 2, d / 2];
  const map = (u, H) => { const i = Math.round((u + 1) * 2.5), e = [-H, -H + r * .3, -H + r, H - r, H - r * .3, H]; return e[i]; };
  for (let i = 0; i < p.count; i++) { v.set(map(p.getX(i), H[0]), map(p.getY(i), H[1]), map(p.getZ(i), H[2])); c.set(clamp(v.x, -H[0] + r, H[0] - r), clamp(v.y, -H[1] + r, H[1] - r), clamp(v.z, -H[2] + r, H[2] - r)); v.sub(c); if (v.lengthSq() < 1e-9) v.set(n.getX(i), n.getY(i), n.getZ(i)); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); }
  return g;
};
const _c = new T.Color();
D.mg = parts => {
  const pos = [], nor = [], col = [], idx = []; let off = 0;
  for (const [g0, color, o = {}] of parts) {
    const g = g0, m = new T.Matrix4().compose(V3(...(o.p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.r || [0, 0, 0]))), Array.isArray(o.s) ? V3(...o.s) : V3(o.s || 1, o.s || 1, o.s || 1)), nm = new T.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal, pc = g.attributes.color, v = V3(), flip = m.determinant() < 0; _c.set(color === undefined ? 0xffffff : color);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); if (pc) col.push(pc.getX(i), pc.getY(i), pc.getZ(i)); else col.push(_c.r, _c.g, _c.b); }
    const I = g.index ? g.index.array : Array.from({ length: P.count }, (_, i) => i); for (let i = 0; i < I.length; i += 3) flip ? idx.push(I[i] + off, I[i + 2] + off, I[i + 1] + off) : idx.push(I[i] + off, I[i + 1] + off, I[i + 2] + off); off += P.count;
  }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setAttribute('color', new T.Float32BufferAttribute(col, 3)); G.setIndex(idx); return G;
};
const geoCache = {}; D.geoOf = (key, fn) => geoCache[key] || (geoCache[key] = fn());
const mats = {}; D.mat = name => mats[name] || (mats[name] = ({
  std: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0 }),
  satin: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .05 }),
  metal: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .7 }),
  glow: () => new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  glass: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .1, transparent: true, opacity: .45, depthWrite: false }),
  soft: () => new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .42, depthWrite: false }),
  two: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide }),
}[name] || (() => { throw new Error('unknown mat ' + name); }))());

/* 文字や絵を描いた板。draw(ctx,w,h) */
D.canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (x) draw(x, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.redraw = fn => { if (x) { fn(x, w, h); t.needsUpdate = true; } }; return t; };

/* 同じ形をまとめて描く。part() が返す Object3D を好きな所に付ければ、毎フレーム位置が写る */
class Pool {
  constructor(scene, geo, mat, cast, recv) { Object.assign(this, { scene, geo, mat, cast, recv, list: [], cap: 0 }); this.grow(16); }
  grow(n) { const old = this.mesh; this.cap = n; const m = this.mesh = new T.InstancedMesh(this.geo, this.mat, n); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.frustumCulled = false; m.castShadow = this.cast; m.receiveShadow = this.recv; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.count = 0; if (this.mat.transparent) m.renderOrder = 3; this.scene.add(m); if (old) { this.scene.remove(old); old.dispose(); } }
  add(color) { const o = new T.Object3D(); o.pool = this; o.tint = new T.Color(color === undefined ? 0xffffff : color); this.list.push(o); if (this.list.length > this.cap) this.grow(this.cap * 2); return o; }
  sync() { const M = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array; let n = 0, w = 0; const L = this.list; for (let i = 0; i < L.length; i++) { const o = L[i]; if (o.dead) continue; L[w++] = o; let q = o, vis = true; while (q) { if (!q.visible) { vis = false; break; } if (q === this.scene) break; q = q.parent; } if (!vis || !q) continue; M.set(o.matrixWorld.elements, n * 16); C[n * 3] = o.tint.r; C[n * 3 + 1] = o.tint.g; C[n * 3 + 2] = o.tint.b; n++; } L.length = w; this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
}
/* 粒 */
class Bits {
  constructor(scene, geo, mat, cap) { this.m = new T.InstancedMesh(geo, mat, cap); this.m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.m.frustumCulled = false; this.m.count = 0; this.m.renderOrder = 4; scene.add(this.m); this.cap = cap; this.a = []; this.o = new T.Object3D(); }
  add(p) { if (this.a.length >= this.cap) this.a.shift(); p.t = 0; p.rx = rnd(6); p.ry = rnd(6); p.c = new T.Color(p.color); this.a.push(p); return p; }
  update(dt, g) { const o = this.o; let n = 0; this.a = this.a.filter(p => (p.t += dt) < p.life); for (const p of this.a) { const k = p.t / p.life; p.v.y -= (p.grav || 0) * dt; if (p.drag) p.v.multiplyScalar(Math.max(0, 1 - p.drag * dt)); if (p.flut) { p.v.x += Math.sin(p.t * 5 + p.rx) * dt * p.flut; p.v.z += Math.cos(p.t * 4 + p.ry) * dt * p.flut; } p.p.addScaledVector(p.v, dt); if (p.floor && p.v.y < 0) { const y = g.groundY(p.p.x, p.p.z, p.p.y + .3) + .015; if (p.p.y < y) { p.p.y = y; p.v.set(0, 0, 0); p.spin = 0; p.grav = 0; p.flut = 0; if (p.flat) p.rx = Math.PI / 2, p.lay = 1; } } p.rx += (p.spin || 0) * dt; p.ry += (p.spin || 0) * .7 * dt; const s = p.size * (p.grow ? lerp(1, p.grow, k) : 1) * (p.fade === 0 ? 1 : k > .7 ? (1 - k) / .3 : 1); o.position.copy(p.p); o.rotation.set(p.rx, p.lay ? 0 : p.ry, p.lay ? p.ry : 0); o.scale.setScalar(Math.max(.0001, s)); o.updateMatrix(); this.m.setMatrixAt(n, o.matrix); this.m.setColorAt(n, p.c); n++; } this.m.count = n; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
}

/* ===== 台帳 ===== */
D.stages = D.stages || {}; D.stage = def => { D.stages[def.id] = def; };
const BASE_FEATS = { // id: [見出し, 点, ヒント]
  hit: ['直撃', 1], knock: ['なぎ倒した', 3], domino: ['人間ドミノ', 14, '人がぎっしり並んだ所に重い物を'], bigdomino: ['大ドミノ', 30, 'もっと奥から崩す'], face: ['顔面にべちゃ', 2, '顔をねらう'], wig: ['カツラが飛んだ', 10, '頭をつり上げる、または風'], steal: ['持ち物を盗んだ', 5, '釣り竿で手元をねらう'], float: ['空に送り出した', 6, '人に風船'], ceiling: ['天井に激突', 10, '風船をつけたまま放っておく'], drop: ['高い所から落下', 9, '浮いた風船を割る'], fire: ['人に火がついた', 9, '火を近づける'], spread: ['燃え広がった', 22, '火に風を送る'], boom: ['大爆発', 6, 'ロケット花火'], ghost: ['昇天', 12, 'やりすぎる'], massghost: ['集団昇天', 40, 'やりすぎを続ける'], slip: ['バナナで転倒', 7, '人が走る所に置く'], fight: ['仲間割れ', 12, '人に人をぶつける'], cathead: ['猫が頭に乗った', 6, '猫を放つ'], flee: ['逃げ出した', 3], fall: ['舞台から転落', 7, 'ふちの近くの人を落とす'], guard: ['係員を返り討ち', 9, 'つかまる前に'], caught: ['つまみ出された', 6, 'そのまま待つ'], revenge: ['仕返しされた', 4, '怒らせる'], swing: ['人で人をなぐった', 16, '釣った人をふり回す'], rain: ['スプリンクラー作動', 14, '天井近くで爆発'], horn: ['騒音公害', 3, 'ブブゼラを長押し'], crowdjoin: ['客席も参戦', 25, '台無し度を上げつづける'],
};
D.baseFeats = BASE_FEATS;

/* ===== 1回の上演 ===== */
class Game {
  constructor(def, { renderer, audio, ui, canvas }) {
    this.def = def; this.r = renderer; this.audio = audio; this.ui = ui; this.canvas = canvas;
    this.scene = new T.Scene(); this.scene.matrixWorldAutoUpdate = false; this.camera = new T.PerspectiveCamera(50, 1, .05, 120); this.scene.add(this.camera);
    if (D.env) { D.mat('metal').envMap = D.env; D.mat('glass').envMap = D.env; }
    const W = this.world = new root.CANNON.World({ gravity: new root.CANNON.Vec3(0, -9.82, 0) }); W.broadphase = new root.CANNON.SAPBroadphase(W); W.broadphase.needBroadphaseCollision = (a, b) => { if (!(a.collisionFilterGroup & b.collisionFilterMask) || !(b.collisionFilterGroup & a.collisionFilterMask)) return false; const p = a.type === 1, q = b.type === 1; if (!p && !q) return false; const still = (x, dyn) => dyn ? x.sleepState === 2 : x.type === 2 || x.velocity.lengthSquared() < .01; return !(still(a, p) && still(b, q)); }; W.allowSleep = true; W.solver.iterations = 5; W.defaultContactMaterial.friction = .45; W.defaultContactMaterial.restitution = .25;
    this.pools = {}; this.ents = []; this.people = []; this.solids = []; this.targets = []; this.hazards = []; this.q = []; this.timers = []; this.captures = [];
    this.time = 0; this.scale = 1; this.slowT = 0; this.shakeA = 0; this.feats = { ...BASE_FEATS, ...(def.feats || {}) }; this.found = {}; this.count = {}; this.pct = 0; this.heat = 0; this.dead = 0; this.hurt = new Set(); this.koT = []; this.state = 'play'; this.endless = false; this.rainT = 0; this.booms = 0; this.photo = null; this.photoPts = 0; this.recent = 0;
    const tet = new T.IcosahedronGeometry(1, 0), w = g => { const n = g.attributes.position.count; g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g; };
    this.bits = { bit: new Bits(this.scene, w(tet), D.mat('std'), 260), glow: new Bits(this.scene, w(new T.IcosahedronGeometry(1, 1)), D.mat('glow'), 260), smoke: new Bits(this.scene, w(new T.SphereGeometry(1, 12, 9)), D.mat('soft'), 160), paper: new Bits(this.scene, w(new T.PlaneGeometry(1.4, 2)), D.mat('two'), 200) };
    const s = def.seat || {}; this.seat = { pos: V3(...(s.pos || [0, 1.6, 4])), yaw: s.yaw || 0, pitch: s.pitch || 0, yawR: s.yawR || .75, pitchR: s.pitchR || .5, slide: s.slide || 0, back: s.back !== false, fov: s.fov || 52 }; this.slideX = 0; this.slideV = 0; this.look = { yaw: this.seat.yaw, pitch: this.seat.pitch }; this.turned = false; this.camOff = V3(); this.camPos = this.seat.pos.clone();
    this.ptr = { x: 0, y: 0, down: false, ray: new T.Ray(), hit: null, sp: 0 };
    this.holder = new T.Group(); this.holder.position.set(.42, -.36, -1); this.camera.add(this.holder); this.kick = 0;
    this.exits = def.exits || [[-12, 0], [12, 0]]; this.tools = []; this.tool = null;
    def.build(this);
    const names = def.tools || ['tomato', 'ball', 'banana', 'rod', 'blower', 'balloon', 'cat', 'horn', 'rocket', 'torch']; this.tools = names.map(t => ({ ...(typeof t === 'string' ? D.tools[t] : t), next: 0 }));
  }
  /* --- 部品 --- */
  part(key, fn, { color, mat = 'std', cast = true, recv = true } = {}) { const k = key + '~' + mat; let p = this.pools[k]; if (!p) p = this.pools[k] = new Pool(this.scene, D.geoOf(key, fn), D.mat(mat), cast && mat !== 'glow' && mat !== 'soft', recv && mat !== 'glow' && mat !== 'soft'); return p.add(color); }
  put(key, fn, pos = [0, 0, 0], o = {}) { const p = this.part(key, fn, o); p.position.set(...pos); if (o.r) p.rotation.set(...o.r); if (o.s) Array.isArray(o.s) ? p.scale.set(...o.s) : p.scale.setScalar(o.s); (o.parent || this.scene).add(p); return p; }
  kill(obj) { obj.traverse(o => { o.dead = true; }); obj.parent && obj.parent.remove(obj); }
  /* 動かない箱（床・壁・台）。中心と大きさ。見た目は別に置く */
  solid(x, y, z, w, h, d, { walk = true, bounce } = {}) { const C = root.CANNON, b = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(w / 2, h / 2, d / 2)), position: new C.Vec3(x, y, z), collisionFilterGroup: 1, collisionFilterMask: -1 }); this.world.addBody(b); const s = { min: V3(x - w / 2, y - h / 2, z - d / 2), max: V3(x + w / 2, y + h / 2, z + d / 2), walk, body: b }; this.solids.push(s); b.solid = s; return s; }
  unsolid(s) { this.world.removeBody(s.body); this.solids = this.solids.filter(q => q !== s); }
  groundY(x, z, below = 1e9) { let y = 0; for (const s of this.solids) if (s.walk && x > s.min.x && x < s.max.x && z > s.min.z && z < s.max.z && s.max.y > y && s.max.y <= below + .01) y = s.max.y; return y; }
  later(t, fn) { this.timers.push({ t: this.time + t, fn }); }
  defer(fn) { this.q.push(fn); }
  /* --- 音と言葉 --- */
  panOf(p) { const v = p.clone().sub(this.camera.position).applyQuaternion(this.camera.quaternion.clone().invert()); return clamp(v.x / (Math.abs(v.z) + 2), -.9, .9); }
  sfx(name, pos, v = .7, rate = 1) { this.audio.sfx(name, { v, rate: rate * rnd(.94, 1.06), pan: pos ? this.panOf(pos) : 0 }); }
  say(who, text, sec = 1.8) { this.ui.say(this, who, text, sec); }
  /* --- 出来事と点 --- */
  event(id, pos, label) {
    const f = this.feats[id]; if (!f) { console.warn('feat?', id); return; } if (this.state === 'done') return;
    const n = this.count[id] = (this.count[id] || 0) + 1, first = !this.found[id]; if (first && f[2]) { this.found[id] = 1; }
    const pts = (f[1] / (1 + (n - 1) * .3) + (first && f[2] ? f[1] * .5 : 0)) * .6; this.pct += pts; this.heat += Math.min(12, pts); this.recent += pts;
    if (f[1] >= 4 || n === 1) this.ui.pop(this, pos, label || f[0], pts / .6, first && f[2]);
    if (this.def.onEvent) this.def.onEvent(this, id, pos, n);
    if (this.recent > this.photoPts && f[1] >= 3) { this.photoPts = this.recent; this.wantPhoto = .22; }
  }
  slow(t = .45, s = .3) { this.slowT = t; this.slowS = s; }
  shake(a) { this.shakeA = Math.min(.5, this.shakeA + a); }
  /* --- 粒の見せ方 --- */
  burst(pos, color, n = 12, { v = 3, size = .05, grav = 9, life = .9, kind = 'bit', up = 1.5, floor = true, spin = 8, drag = 0, grow } = {}) { const cs = Array.isArray(color) ? color : [color]; for (let i = 0; i < n; i++) this.bits[kind].add({ p: pos.clone(), v: V3(rnd(-v, v), rnd(-v * .4, v) + up, rnd(-v, v)), color: pickOne(cs), size: size * rnd(.6, 1.4), grav, life: life * rnd(.7, 1.3), floor, spin, drag, grow }); }
  smoke(pos, n = 5, color = 0x555555, size = .16, up = 1) { for (let i = 0; i < n; i++) this.bits.smoke.add({ p: pos.clone().add(V3(rnd(-.15, .15), rnd(-.1, .1), rnd(-.15, .15))), v: V3(rnd(-.4, .4), up * rnd(.6, 1.3), rnd(-.4, .4)), color, size: size * rnd(.7, 1.3), grow: 2.6, life: rnd(.8, 1.7), drag: .8 }); }
  sheets(pos, n = 6, color = 0xfffdf2, v = 2.2) { for (let i = 0; i < n; i++) this.bits.paper.add({ p: pos.clone(), v: V3(rnd(-v, v), rnd(1, 3.2), rnd(-v, v)), color, size: .09, grav: 2.4, drag: 1.2, flut: 9, life: rnd(9, 16), spin: rnd(3, 9), floor: true, flat: true }); }
  /* 爆発 */
  explode(pos, power = 1, { fire = .35, by } = {}) {
    this.event('boom', pos); this.booms++; this.sfx('boom', pos, Math.min(1, .75 * power + .2), 1.15 - .15 * power); this.shake(.16 * power);
    this.burst(pos, [0xffe08a, 0xffb03a, 0xff6a2a], 26, { kind: 'glow', v: 6 * power, size: .08 * power, grav: 3, life: .6, floor: false }); this.bits.glow.add({ p: pos.clone(), v: V3(), color: 0xfff2c4, size: .5 * power, grow: 2.6, life: .16, fade: 0 }); this.smoke(pos, 12, 0x4a4541, .28 * power, 1.4);
    const R = 2.4 * Math.sqrt(power), c = V3(); for (const e of [...this.ents]) { if (e === by || e.gone) continue; e.center(c); const d = c.distanceTo(pos); if (d < R) { const k = 1 - d / R, dir = c.clone().sub(pos); dir.y = Math.abs(dir.y) + .5; dir.normalize(); e.blast(dir.multiplyScalar((4 + 6 * k) * power), k * power, pos); if (Math.random() < fire * k * 1.6) this.ignite(e); } }
    for (const t of [...this.targets]) if (t.pos.distanceTo(pos) < R + t.r) t.hit({ kind: 'boom', mass: 5 * power, vel: V3(0, 3, 0), point: pos });
    const ceil = this.def.ceiling || 9; if ((pos.y > ceil - 2.4 || this.booms >= 6) && this.rainT <= 0 && this.def.sprinkler !== false) { this.booms = 0; this.later(.8, () => this.rain(11)); }
    if (this.def.onExplode) this.def.onExplode(this, pos, power);
  }
  rain(sec) { this.rainT = sec; this.event('rain'); this.rainS = this.audio.sfx('rain', { v: .5, loop: true }); for (const e of this.ents) { e.wet = true; if (e.burn) this.douse(e); } if (this.def.onRain) this.def.onRain(this, sec); }
  /* 火 */
  ignite(e) { if (!e || e.gone || e.burn || e.fireproof || this.rainT > 0 || (e.wet && Math.random() < .7)) return false; if (this.ents.filter(q => q.burn).length > 22) return false; e.burn = .01; e.spreadT = rnd(.6, 1.4); if (e.onFire) e.onFire(); if (e.isPerson) this.event('fire', e.pos()); if (!this.fireS || this.fireS.dead) { const s = this.fireS = this.audio.sfx('fire', { v: .5, loop: true }) || {}; } if (this.ents.filter(q => q.burn).length === 7) this.event('spread', e.pos()); return true; }
  douse(e) { if (e.burn) { e.burn = 0; this.smoke(e.pos(), 6, 0xdddddd, .18); if (e.onDouse) e.onDouse(); } }
  tickFire(dt) {
    let n = 0; const c = V3(), c2 = V3();
    for (const e of this.ents) { if (!e.burn || e.gone) continue; n++; e.burn += dt; e.center(c); const R = e.size || .35;
      if (Math.random() < dt * 22) this.bits.glow.add({ p: c.clone().add(V3(rnd(-R, R) * .8, rnd(-R, R * .8), rnd(-R, R) * .8)), v: V3(rnd(-.2, .2), rnd(1, 2.2), rnd(-.2, .2)), color: pickOne([0xffd65a, 0xff9a2e, 0xff5a1f]), size: rnd(.06, .15), grow: .2, life: rnd(.3, .6) }); if (Math.random() < dt * 4) this.smoke(c.clone().add(V3(0, .4, 0)), 1, 0x3a3634, .16, 1.6);
      e.spreadT -= dt * (e.fanned > 0 ? 4 : 1); if (e.fanned > 0) e.fanned -= dt; if (e.spreadT <= 0) { e.spreadT = rnd(.7, 1.5); for (const o of this.ents) if (o !== e && !o.burn && !o.gone && o.flammable !== false) { o.center(c2); if (c.distanceTo(c2) < (e.fanned > 0 ? 2.1 : 1.15) && Math.random() < .35 * (o.flammable || 1)) { this.ignite(o); break; } } }
      if (e.burn > (e.burnFor || 9)) { e.burn = 0; e.fireproof = true; if (e.onBurnt) e.onBurnt(); } }
    if (!n && this.fireS && this.fireS.stop) { this.fireS.stop(.4); this.fireS = null; }
  }
  /* 風。origin から dir へ円すい状 */
  wind(origin, dir, dt, power = 1, range = 13, cone = .32) { const c = V3(), d = V3(); for (const e of [...this.ents]) { if (e.gone) continue; e.center(c); d.copy(c).sub(origin); const L = d.length(); if (L > range || L < .3) continue; d.divideScalar(L); const a = Math.acos(clamp(d.dot(dir), -1, 1)); if (a > cone * (L < 4 ? 1.4 : 1)) continue; const f = power * (1 - a / cone * .6) * clamp(1.25 - L / range, .15, 1); if (e.burn) e.fanned = .5; e.wind(dir, Math.max(.05, f), dt); } for (const k of ['paper', 'smoke', 'bit']) for (const p of this.bits[k].a) { d.copy(p.p).sub(origin); const L = d.length(); if (L < range && d.normalize().dot(dir) > .9) { p.v.addScaledVector(dir, dt * 16 * power); if (p.lay) { p.lay = 0; p.v.y += 1.4; p.grav = 2.4; p.flut = 9; p.spin = 6; } } } if (this.def.onWind) this.def.onWind(this, origin, dir, dt, power); }
  /* 何をねらっているか */
  pick(ray, max = 40, filter) {
    let best = null; const o = ray.origin, d = ray.direction, v = V3(), c = V3();
    const sph = (px, py, pz, r) => { v.set(px - o.x, py - o.y, pz - o.z); const b = v.dot(d); if (b < 0) return -1; const q = v.lengthSq() - b * b; if (q > r * r) return -1; return b - Math.sqrt(r * r - q); };
    for (const e of this.ents) { if (e.gone || e.nopick || !e.body || (filter && !filter(e))) continue; const b = e.body; for (let i = 0; i < b.shapes.length; i++) { if (b.shapes[i].radius === undefined) continue; b.quaternion.vmult(b.shapeOffsets[i], _cv); const t = sph(b.position.x + _cv.x, b.position.y + _cv.y, b.position.z + _cv.z, b.shapes[i].radius * 1.12); if (t > 0 && t < (best ? best.dist : max)) best = { ent: e, part: i, dist: t }; } }
    for (const q of this.targets) { const t = sph(q.pos.x, q.pos.y, q.pos.z, q.r); if (t > 0 && t < (best ? best.dist : max) && !(filter && q.ent && !filter(q.ent))) best = { target: q, ent: q.ent, dist: t }; }
    for (const s of this.solids) { let t0 = 0, t1 = best ? best.dist : max, ax = -1; for (const k of ['x', 'y', 'z']) { const inv = 1 / (d[k] || 1e-9); let a = (s.min[k] - o[k]) * inv, b = (s.max[k] - o[k]) * inv; if (a > b) [a, b] = [b, a]; if (a > t0) { t0 = a; ax = k; } if (b < t1) t1 = b; if (t0 > t1) break; } if (t0 < t1 && t0 > 0.01) best = { solid: s, dist: t0, axis: ax }; }
    if (d.y < 0) { const t = -o.y / d.y; if (t > 0 && t < (best ? best.dist : max)) best = { floor: true, dist: t, axis: 'y' }; }
    if (!best) best = { dist: this.def.reach || 14, sky: true }; best.point = ray.at(best.dist, V3()); return best;
  }
  hand() { return this.holder.getWorldPosition(V3()); }
  /* 弓なりに投げる速度 */
  aimVel(from, to, speed = 13) { const d = to.clone().sub(from), t = clamp(d.length() / speed, .18, 1.6); return V3(d.x / t, d.y / t + .5 * 9.82 * t, d.z / t); }
  add(e) { this.ents.push(e); if (e.isPerson) this.people.push(e); return e; }
  setTool(i) { const t = this.tools[i]; if (!t || t.locked) return false; if (this.tool && this.ptr.down && this.tool.up) this.tool.up(this, this.ptr); if (this.tool && this.tool.off) this.tool.off(this); this.ptr.down = false; this.tool = t; this.toolI = i; this.holder.clear(); if (t.geo) { const m = new T.Mesh(D.geoOf('tool-' + t.id, t.geo), D.mat(t.mat || 'std')); m.scale.setScalar((t.scale || .8)); if (t.rot) m.rotation.set(...t.rot); if (t.off3) m.position.set(...t.off3); this.holder.add(m); } if (t.on) t.on(this); this.ui.tool(this, i); return true; }
  unlock(id) { const i = this.tools.findIndex(t => t.id === id); if (i >= 0 && this.tools[i].locked) { this.tools[i].locked = false; this.ui.tools(this); return true; } return false; }
  /* --- 入力（画面側から呼ばれる。x,y は -1..1） --- */
  point(x, y) { const p = this.ptr, dx = x - p.x, dy = y - p.y; p.sp += Math.hypot(dx * (this.camera.aspect || 1), dy); p.x = x; p.y = y; }
  aim() { const p = this.ptr, v = V3(p.x, p.y, .5).unproject(this.camera); p.ray.origin.copy(this.camera.position); p.ray.direction.copy(v.sub(this.camera.position).normalize()); p.hit = this.pick(p.ray); for (const c of this.captures) { const q = c.pos; if (!q || c.ready === false) continue; const d = q.clone().sub(p.ray.origin), b = d.dot(p.ray.direction); if (b > .5 && b < p.hit.dist + 1.2 && Math.sqrt(Math.max(0, d.lengthSq() - b * b)) < c.r * 1.05) { p.hit = { point: q.clone(), dist: b, capture: c }; break; } } return p; }
  press() { if (this.state !== 'play') return; const p = this.aim(); p.down = true; const t = this.tool; if (!t) return; if (t.cd && this.time < (t.next || 0)) return; t.next = this.time + (t.cd || 0); if (t.down) { t.down(this, p); this.kick = 1; } }
  release() { const p = this.ptr; if (!p.down) return; p.down = false; if (this.tool && this.tool.up) { this.aim(); this.tool.up(this, p); } }
  /* --- 毎フレーム --- */
  step(real) {
    real = Math.min(real, .06); if (this.slowT > 0) { this.slowT -= real; this.scale = lerp(this.scale, this.slowS, .5); } else this.scale = lerp(this.scale, 1, .2); const dt = this.dt = real * this.scale; this.time += dt; this.realDt = real;
    this.moveCam(real); this.camera.updateMatrixWorld();
    if (this.state === 'play') { const p = this.aim(); this.kick = Math.max(0, this.kick - real * 6); if (this.tool) { if (p.down && this.tool.hold) this.tool.hold(this, p, dt); if (this.tool.tick) this.tool.tick(this, p, dt); } p.sp *= Math.pow(.02, real); }
    for (let i = 0; i < this.timers.length; i++) if (this.timers[i].t <= this.time) { const f = this.timers.splice(i--, 1)[0].fn; f(); }
    for (const e of this.ents) if (!e.gone) e.pre(dt);
    this.world.step(1 / 60, dt, 3); while (this.q.length) this.q.shift()();
    for (const e of this.ents) if (!e.gone) e.update(dt);
    if (this.ents.some(e => e.gone)) { this.ents = this.ents.filter(e => !e.gone); this.people = this.people.filter(e => !e.gone); }
    this.tickFire(dt); for (const k in this.bits) this.bits[k].update(dt, this);
    if (this.rainT > 0) { this.rainT -= dt; for (let i = 0; i < 3; i++) this.bits.bit.add({ p: V3(rnd(-8, 8), (this.def.ceiling || 9) - .3, rnd(-10, 3)), v: V3(0, -5, 0), color: 0x9fd2ee, size: .025, grav: 9, life: 1.1, floor: true }); if (this.rainT <= 0 && this.rainS) { this.rainS.stop(1); this.rainS = null; } }
    this.recent *= Math.pow(.4, dt); this.heat = Math.max(0, this.heat - dt * .35);
    if (D.tickGuards) D.tickGuards(this, dt); if (this.def.update) this.def.update(this, dt); this.ui.frame(this, real);
  }
  moveCam(dt) {
    const s = this.seat, p = this.ptr, cam = this.camera, asp = cam.aspect; const dz = v => Math.sign(v) * Math.max(0, Math.abs(v) - .12) / .88; let ty = s.yaw - dz(p.x) * s.yawR * (asp < 1 ? 1.25 : 1) + (this.turned ? Math.PI : 0), tp = s.pitch + dz(p.y) * s.pitchR; const k = 1 - Math.exp(-dt * (this.ptr.down && this.tool && this.tool.steady ? 1.2 : 3.4)); if (this.camForce) { ty = this.camForce.yaw; tp = this.camForce.pitch; } this.look.yaw += (ty - this.look.yaw) * k; this.look.pitch += (tp - this.look.pitch) * k;
    if (s.slide) { this.slideX = clamp(this.slideX + (this.slideV || 0) * dt * 3.2, -s.slide, s.slide); } const side = V3(Math.cos(s.yaw), 0, -Math.sin(s.yaw)); const sh = this.shakeA * this.shakeA * 3; this.shakeA = Math.max(0, this.shakeA - dt * .7);
    this.camPos.copy(s.pos).addScaledVector(side, this.slideX).add(this.camOff); cam.position.copy(this.camPos).add(V3(rnd(-sh, sh), rnd(-sh, sh) + (this.slideV ? Math.abs(Math.sin(this.time * 9)) * .04 : 0), 0)); cam.rotation.set(this.look.pitch + rnd(-sh, sh) * .3, this.look.yaw, rnd(-sh, sh) * .4, 'YXZ'); this.holder.position.y = -.36 + this.kick * .1; this.holder.position.z = -1 - this.kick * .25; this.holder.position.x = asp < 1 ? .2 : .42; this.holder.rotation.x = -this.kick * .5;
  }
  resize(w, h) { const c = this.camera; c.aspect = w / h; const hf = this.seat.fov * Math.PI / 180 * 1.0; c.fov = c.aspect >= 1.25 ? this.seat.fov : clamp(2 * Math.atan(Math.tan(hf / 2) * 1.25 / c.aspect) * 180 / Math.PI, this.seat.fov, 78); c.updateProjectionMatrix(); }
  render() { this.scene.updateMatrixWorld(); for (const k in this.pools) this.pools[k].sync(); this.r.render(this.scene, this.camera); if (this.wantPhoto !== undefined) { this.wantPhoto -= this.realDt || .016; if (this.wantPhoto <= 0) { this.wantPhoto = undefined; try { const c = document.createElement('canvas'); c.width = 640; c.height = 400; const s = this.r.domElement, a = s.width / s.height, sw = a > 1.6 ? s.height * 1.6 : s.width, sh = a > 1.6 ? s.height : s.width / 1.6; c.getContext('2d').drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, 0, 0, 640, 400); this.photo = c.toDataURL('image/jpeg', .8); } catch (e) { } } } }
  finish() { if (this.state === 'done') return; this.state = 'done'; if (this.tool && this.ptr.down && this.tool.up) this.tool.up(this, this.ptr); this.ptr.down = false; const r = this.def.result ? this.def.result(this) : {}; this.ui.result(this, r); }
  resume() { this.state = 'play'; this.endless = true; this.ended = false; if (this.def.resume) this.def.resume(this); }
  dispose() { this.state = 'done'; if (this.def.dispose) this.def.dispose(this); for (const k of ['fireS', 'rainS', 'hornS', 'blowS']) if (this[k] && this[k].stop) this[k].stop(.05); for (const k in this.pools) this.pools[k].mesh.dispose(); this.scene.traverse(o => { if (o.isLight && o.shadow && o.shadow.map) o.shadow.map.dispose(); if (o.userData.own) { o.geometry && o.geometry.dispose(); } }); }
}
const _cv = root.CANNON ? new root.CANNON.Vec3() : null;
D.Game = Game;

/* ===== 物 ===== */
class Ent {
  constructor(g, o = {}) { this.g = g; this.o = o; this.root = new T.Group(); g.scene.add(this.root); this.balloons = 0; this.flammable = o.flammable === undefined ? 1 : o.flammable; this.size = o.size || .3; this.name = o.name; }
  /* 物理の体は球の集まり [[x,y,z,r],...] */
  makeBody(spheres, mass, { group = 2, mask = -1, kinematic = false, sleep = false, damp = .02, adamp = .25, mat } = {}) { const C = root.CANNON, b = this.body = new C.Body({ mass: kinematic ? 0 : mass, type: kinematic ? C.Body.KINEMATIC : C.Body.DYNAMIC, linearDamping: damp, angularDamping: adamp, collisionFilterGroup: group, collisionFilterMask: mask, allowSleep: true, sleepSpeedLimit: .25, sleepTimeLimit: .6 }); this.mass = mass; for (const [x, y, z, r] of spheres) b.addShape(new C.Sphere(r), new C.Vec3(x, y, z)); b.position.copy(this.root.position); b.quaternion.copy(this.root.quaternion); b.ent = this; this.g.world.addBody(b); if (sleep) b.sleep(); b.addEventListener('collide', ev => this.touch(ev)); return b; }
  dynamic() { const C = root.CANNON, b = this.body; if (b.type === C.Body.DYNAMIC) { b.wakeUp(); return b; } b.type = C.Body.DYNAMIC; b.mass = this.mass; b.updateMassProperties(); b.wakeUp(); return b; }
  kinematic() { const C = root.CANNON, b = this.body; b.type = C.Body.KINEMATIC; b.mass = 0; b.updateMassProperties(); b.velocity.setZero(); b.angularVelocity.setZero(); b.wakeUp(); }
  get isDyn() { return this.body && this.body.type === root.CANNON.Body.DYNAMIC; }
  touch(ev) { const o = ev.body.ent, v = Math.abs(ev.contact.getImpactVelocityAlongNormal()); if (v < .8) return; if (!o && ev.body.solid) { if (this.isDyn) this.g.defer(() => !this.gone && this.land(v, ev.body.solid)); return; } if (!o || o.gone) return; const vel = V3(o.body.velocity.x, o.body.velocity.y, o.body.velocity.z), m = o.mass; this.g.defer(() => { if (!this.gone) this.hit({ vel, mass: m, by: o, impact: v, point: this.pos(), kind: o.kind || 'body' }); }); }
  land(v) { if (this.o.onLand) this.o.onLand(this, v); if (v > 2.2 && this.sndT !== (this.g.time | 0)) { this.sndT = this.g.time | 0; this.g.sfx(this.o.sound || 'thud', this.pos(), clamp(v / 14, .1, .7), this.mass > 20 ? .8 : 1.2); } if (this.o.breakAt && v > this.o.breakAt) this.smash(); }
  pos() { return this.root.position.clone(); } center(v) { return v.copy(this.root.position); }
  hit(info) { if (this.onHit && this.onHit(info)) return; if (this.o.onHit && this.o.onHit(this, info)) return; const p = info.mass * info.vel.length(); if (!this.isDyn) { if (p > (this.o.anchor || 1.5)) { this.dynamic(); this.push(info.vel, info.mass); } else return; } else if (info.push) this.push(info.vel, info.mass); if (this.o.breakAt && (info.impact || info.vel.length()) * Math.min(1, info.mass / 2) > this.o.breakAt) this.smash(); }
  push(vel, m) { const b = this.body, k = clamp(m / (m + this.mass) * 1.5, .05, 1); b.wakeUp(); b.velocity.x += vel.x * k; b.velocity.y += vel.y * k + 1 * k; b.velocity.z += vel.z * k; b.angularVelocity.set(rnd(-5, 5) * k, rnd(-5, 5) * k, rnd(-5, 5) * k); }
  blast(v, k) { if (this.o.onBlast && this.o.onBlast(this, v, k)) return; if (!this.body) return; if (!this.isDyn && this.mass > 120 && k < .3) return; this.dynamic(); const f = clamp(12 / this.mass, .25, 1); this.body.velocity.set(v.x * f, v.y * f, v.z * f); this.body.angularVelocity.set(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)); if (this.o.breakAt && k > .35) this.smash(); }
  wind(dir, f, dt) { if (this.o.onWind && this.o.onWind(this, dir, f, dt)) return; if (!this.body || this.mass > 60 * f) return; if (!this.isDyn) { if (this.o.anchor > 8) return; this.dynamic(); } this.body.wakeUp(); const a = clamp(26 / Math.sqrt(this.mass + 1), 2, 22) * f * dt; this.body.velocity.x += dir.x * a; this.body.velocity.y += dir.y * a + a * .35; this.body.velocity.z += dir.z * a; }
  smash() { if (this.gone) return; const g = this.g, p = this.pos(); g.sfx(this.o.breakSound || 'wood', p, .7); g.burst(p, this.o.shards || 0x8a5a30, 16, { v: 3, size: .05 }); if (this.o.onSmash) this.o.onSmash(this, p); this.remove(); }
  /* 風船 */
  addBalloon() { this.balloons++; if (!this.bal) { this.bal = []; } const g = this.g, i = this.bal.length, col = pickOne([0xe8334a, 0xffc31f, 0x2f8fe0, 0x3fb768, 0xf06bb2]); const r = new T.Group(), b = g.put('balloon', () => D.mg([[D.S(.2, 14, 12), 0xffffff, { s: [1, 1.18, 1] }], [D.C(0, .04, .06, 8), 0xffffff, { p: [0, -.25, 0] }]]), [0, 0, 0], { mat: 'satin', color: col, parent: r }), l = g.put('bstring', () => D.mg([[D.C(.006, .006, 1, 4), 0xeeeeee, { p: [0, -.5, 0] }]]), [0, -.24, 0], { parent: r, cast: false }); g.scene.add(r); const q = { r, l, off: V3(rnd(-.26, .26), 1.25 + i % 3 * .16, rnd(-.26, .26)), pos: V3() }; q.tg = { pos: q.pos, r: .26, ent: this, hit: () => this.popBalloon(q) }; q.pos.copy(this.pos()).add(q.off); g.targets.push(q.tg); this.bal.push(q); }
  popBalloon(q) { q = q || this.bal && this.bal[0]; if (!q || !this.bal.includes(q)) return; const g = this.g; this.bal.splice(this.bal.indexOf(q), 1); this.balloons--; g.targets.splice(g.targets.indexOf(q.tg), 1); g.sfx('pop', q.pos, .8); g.burst(q.pos, 0xffffff, 6, { v: 2, size: .03 }); g.kill(q.r); if (!this.balloons && this.root.position.y - g.groundY(this.root.position.x, this.root.position.z) > 2) this.dropFrom = this.root.position.y; }
  pre(dt) { if (this.balloons > 0 && this.body) { this.dynamic(); const b = this.body, n = this.balloons, up = 9.82 + 1.6 * n; b.velocity.y += up * dt; if (b.velocity.y > .8 + .5 * n) b.velocity.y = .8 + .5 * n; b.velocity.x *= 1 - .8 * dt; b.velocity.z *= 1 - .8 * dt; b.angularVelocity.scale(1 - Math.min(1, 2 * dt), b.angularVelocity); } if (this.hookTo) { this.dynamic(); const b = this.body, h = this.hookTo, k = Math.min(1, dt * 9); b.velocity.x += ((h.x - b.position.x) * 7 - b.velocity.x) * k; b.velocity.y += ((h.y - b.position.y) * 7 - b.velocity.y) * k + 9.82 * dt; b.velocity.z += ((h.z - b.position.z) * 7 - b.velocity.z) * k; const s = Math.hypot(b.velocity.x, b.velocity.y, b.velocity.z), mx = 17; if (s > mx) b.velocity.scale(mx / s, b.velocity); } }
  update(dt) { if (this.isDyn) { this.root.position.copy(this.body.position); this.root.quaternion.copy(this.body.quaternion); } this.tickBal(dt); const y = this.root.position.y; if (y < -4 || Math.abs(this.root.position.x) > 40 || Math.abs(this.root.position.z) > 40) return this.remove(); if (this.o.tick) this.o.tick(this, dt); if (this.life !== undefined && (this.life -= dt) <= 0) this.remove(); }
  tickBal(dt) { if (this.bal && this.bal.length) { const top = this.root.position, ceil = (this.g.def.ceiling || 9) - .35; for (const q of this.bal) { const want = top.clone().add(q.off); want.y = Math.min(want.y, ceil); q.pos.lerp(want, Math.min(1, dt * 9)); q.r.position.copy(q.pos); const d = top.clone().sub(q.pos), L = Math.max(.1, d.length() - .2); q.l.scale.y = L; q.l.quaternion.setFromUnitVectors(V3(0, -1, 0), d.normalize()); } if (top.y > ceil - 1.5 && !this.ceilHit) { this.ceilHit = true; if (this.isPerson) { this.g.event('ceiling', this.pos()); this.g.sfx('thud', top, .6); } this.g.later(rnd(1.2, 3), () => { while (this.balloons > 0 && !this.gone) this.popBalloon(); this.ceilHit = false; }); } } }
  remove() { if (this.gone) return; this.gone = true; while (this.bal && this.bal.length) { const q = this.bal.pop(); this.g.kill(q.r); this.g.targets = this.g.targets.filter(t => t !== q.tg); } this.g.kill(this.root); if (this.body) { const b = this.body; this.g.defer(() => this.g.world.removeBody(b)); if (!this.g.inStep) { } } if (this.o.onGone) this.o.onGone(this); }
}
D.Ent = Ent;
/* g.prop({key,geo,mat,color,mass,spheres,pos,yaw,rot,sleep,flammable,sound,breakAt,shards,anchor,onHit,onLand,tick,...}) */
Game.prototype.prop = function (o) { const e = new Ent(this, o); e.kind = o.kind || 'prop'; e.root.position.set(...(o.pos || [0, 0, 0])); if (o.quat) e.root.quaternion.copy(o.quat); else e.root.rotation.set(...(o.rot || [0, o.yaw || 0, 0])); if (o.key) { e.vis = this.part(o.key, o.geo, { mat: o.mat, color: o.color }); if (o.vis) { e.vis.position.set(...(o.vis.p || [0, 0, 0])); if (o.vis.r) e.vis.rotation.set(...o.vis.r); if (o.vis.s) e.vis.scale.setScalar(o.vis.s); } e.root.add(e.vis); } e.makeBody(o.spheres || [[0, 0, 0, .15]], o.mass || 1, { group: o.group || 2, mask: o.mask === undefined ? -1 : o.mask, kinematic: o.fixed, sleep: o.sleep !== false && !o.vel, damp: o.damp, adamp: o.adamp }); if (o.vel) e.body.velocity.set(o.vel.x, o.vel.y, o.vel.z); if (o.life) e.life = o.life; return this.add(e); };
/* べちゃ。ent に貼り付くか、面に付く */
Game.prototype.splat = function (ent, point, color = 0xc4201a, size = .13, normal) { this.sfx('splat', point, .7); this.burst(point, [color, color, 0xff6a4a], 12, { v: 2.4, size: .035 }); const s = this.part('splat', () => { const p = [[D.S(1, 12, 8), 0xffffff, { s: [1, 1, .28] }]]; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + Math.sin(i * 7) * .3, r = .95 + .35 * Math.sin(i * 5.3); p.push([D.S(.26 + .1 * Math.sin(i * 3), 8, 6), 0xffffff, { p: [Math.cos(a) * r, Math.sin(a) * r, 0], s: [1, 1, .4] }]); } return D.mg(p); }, { mat: 'satin', color, cast: false }); s.scale.setScalar(ent && ent.isPerson ? size * .62 : size); if (ent && ent.isPerson) { ent.sp = (ent.sp || []).filter(q => !q.dead); if (ent.sp.length > 4) this.kill(ent.sp.shift()); ent.sp.push(s); } if (ent && !ent.gone) { const par = ent.splatRoot ? ent.splatRoot(point) : ent.root; par.updateWorldMatrix(true, false); const l = par.worldToLocal(point.clone()), from = par.worldToLocal(this.camera.position.clone()); s.position.copy(l); s.lookAt(0, 0, 0); s.quaternion.setFromUnitVectors(V3(0, 0, 1), from.sub(l).normalize()); par.add(s); } else { s.position.copy(point); if (normal) s.quaternion.setFromUnitVectors(V3(0, 0, 1), normal); this.scene.add(s); } (this.splats = this.splats || []).push(s); if (this.splats.length > 70) this.kill(this.splats.shift()); return s; };

/* 反射用の小さな環境 */
D.makeEnv = renderer => { try { const s = new T.Scene(), add = (c, i, p, sz) => { const m = new T.Mesh(new T.BoxGeometry(...sz), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(...p); s.add(m); }; add(0x6b5140, .55, [0, 0, 0], [20, 12, 20]); add(0xffe2b0, 9, [0, 5.4, 0], [7, .3, 5]); add(0xffd09a, 5, [-8, 2, 3], [.3, 4, 4]); add(0xaac4ff, 3, [8, 2, 4], [.3, 4, 3]); add(0x3a2418, .4, [0, -5.5, 0], [18, .3, 18]); const pm = new T.PMREMGenerator(renderer); D.env = pm.fromScene(s, .04).texture; pm.dispose(); } catch (e) { console.warn('env', e.message); } };
/* 舞台向けの照明。まとめて置く */
Game.prototype.lights = function ({ hemi = [0xfff4e4, 0x7a5546, 2.1], key = [0xffe9c8, 2.4, [3, 10, 6], [0, 1, -3]], area = 11, bg = 0x160d0a, fog } = {}) { const s = this.scene; s.background = new T.Color(bg); if (fog) s.fog = new T.Fog(bg, ...fog); const h = new T.HemisphereLight(...hemi); s.add(h); const k = new T.DirectionalLight(key[0], key[1]); k.position.set(...key[2]); k.target.position.set(...key[3]); s.add(k, k.target); k.castShadow = true; const c = k.shadow.camera; c.left = c.bottom = -area; c.right = c.top = area; c.near = .5; c.far = 40; const sz = D.lowSpec ? 1024 : 2048; k.shadow.mapSize.set(sz, sz); k.shadow.bias = -.0006; k.shadow.normalBias = .03; this.keyLight = k; this.hemi = h; return { h, k }; };
})(typeof window !== 'undefined' ? window : globalThis);
