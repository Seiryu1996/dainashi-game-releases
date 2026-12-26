/* 台無しゲーム base/touch.js — スマホとタブレットの操作と画面。
   指で触る端末（D.touch）の時だけ、画面(UI)・視点・ねらいを差しかえる。パソコンでは何もしない。
   基本: なぞる=見回す / タップ=使う / 押さえる=使いつづける・つかむ / 2本指=寄る */
(function (root) {
'use strict';
const D = root.D, $ = id => document.getElementById(id), { V3, clamp, lerp } = D, app = D.app;
const Q = /[?&]touch=([01])/.exec((root.location && root.location.search) || '');
D.touch = Q ? Q[1] === '1' : matchMedia('(pointer:coarse)').matches; if (!D.touch) return;
document.documentElement.classList.add('touch');
const el = (cls, html, tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html || ''; return e; }, now = () => performance.now(), buzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) { } };

/* ===== 道具ごとの触り方 =====
   k: tap=タップで使う(rep 連射 / lead 押さえて誘導) hold=押さえつづける grab=つかんで動かす now=触った瞬間から
      pad=親指の板 btn=大きいボタン pick=札をタップすると実行 draw=じかに描く   s: 棚の名前  h: 一言 */
const TT = {
  tomato: { k: 'tap', rep: .15, s: 'トマト', h: 'タップで投げる。押さえると連射' }, ball: { k: 'tap', s: '重い球', h: 'タップで投げる。まとめて倒れる' }, banana: { k: 'tap', raw: 1, s: 'バナナ', h: '床をタップ。走ってきた人がすべる' },
  rod: { k: 'grab', lift: 46, s: '釣り竿', h: '人や物を押さえて、振り回して、離す' }, blower: { k: 'hold', s: '送風機', h: '押さえたまま、なぞって吹き飛ばす' }, balloon: { k: 'tap', s: '風船', h: '人や物をタップ。つけるほど浮く' }, cat: { k: 'tap', lead: 1, s: '猫', h: 'タップで放す。押さえると指へ走る' },
  horn: { k: 'hold', s: 'ブブゼラ', h: '人に向けて、押さえつづける' }, rocket: { k: 'tap', s: '花火', h: 'タップした所へ飛んで、爆発する' }, torch: { k: 'tap', s: 'たいまつ', h: 'タップで投げて、火をつける' },
  clap: { k: 'btn', s: '拍手', b: 'たたく', h: '同じ速さでたたく。連打で大喝采' }, baton: { k: 'pad', ax: 'xy', gain: .5, s: '指揮棒', h: '板の上で振る。速さが曲の速さに' },
  puppet: { k: 'pad', ax: 'xy', up: '起こす', s: '故人の糸', h: '板を上へ。起きたら左右へ振る' }, photo: { k: 'btn', s: '遺影', b: '替える', h: '押すたびに、別の写真になる' }, dj: { k: 'btn', beat: 1, s: '読経DJ', b: 'ポク', h: '輪が縮みきった瞬間にたたく' }, pepper: { k: 'tap', raw: 1, s: 'こしょう', h: '真ん中の香炉をタップ' },
  fake: { k: 'tap', s: '合成写真', h: '2人を順にタップ。うその証拠になる' }, voice: { k: 'tap', s: '声まね', h: '人をタップ。勝手にしゃべらせる' }, cake: { k: 'tap', rep: .24, s: 'ケーキ', h: 'タップで投げる。押さえると連射' }, champ: { k: 'now', s: 'シャンパン', h: '押さえて激しく振り、ねらって離す' },
  cue: { k: 'cue', s: 'カンペ', h: '下の言葉をタップすると変わる' }, bow: { k: 'pad', ax: 'y', up: '頭', dn: '土下座', s: 'お辞儀', h: '下げるほど深く。底で上下にこする' }, sekinin: { k: 'tap', s: '責任', h: '人をタップ。押しつけ合って爆発する' }, leak: { k: 'tap', s: '内部告発', h: '役員か記者をタップ' },
  brush: { k: 'brush', s: '修復筆', h: '絵をタップで近づき、指で描く' }, kit: { k: 'tap', raw: 1, s: '修復キット', h: '下から選んで、絵の上をタップ' }, nure: { k: 'tap', s: '濡れ衣', h: '人をタップ。その人が犯人になる' }, free: { k: 'tap', s: '無料の札', h: '絵や像や人をタップして貼る' }, pa: { k: 'pick', s: '館内放送', h: '文句をタップすると流れる' },
  'surgery:hand': { k: 'grab', lift: 40, s: '手', h: '臓器を引き抜く。右の台の物も腹へ入る' }, needle: { k: 'grab', lift: 0, s: '針と糸', h: '何かから何かへ、指を引いて縫う' }, zap: { k: 'hold', s: '電気', h: '押さえてためて、離すと流れる' }, gas: { k: 'hold', s: '笑気ガス', h: '人や臓器を押さえて吹きかける' }, syringe: { k: 'tap', s: '注射器', h: '1回目で吸い、2回目で打つ' },
  fuda: { k: 'grab', lift: 34, s: '手', h: '札をつまんで、遺言の空きへ運ぶ' }, hiso: { k: 'grab', lift: 0, s: 'ひそひそ', h: '札をタップ。人から人へ指を引く' }, yubi: { k: 'tap', s: '指さし', h: 'タップした所を全員が見る' }, fude: { k: 'tap', s: '筆', h: '札や顔をタップして書き足す' },
  wasabi: { k: 'hold', fast: 1, pref: e => e.dish && !e.dish.free, stick: 1, s: 'わさび', h: '皿の上で押さえつづけて、山盛りに' }, swap: { k: 'tap', pref: e => e.dish && !e.dish.free, s: 'すり替え', h: '下から選んで、皿か人をタップ' }, order: { k: 'pick', s: '注文', h: '札をタップすると注文が通る' }, lever: { k: 'pad', ax: 'y', keep: 1, up: '最速', dn: '停止', s: 'レバー', h: '上げるほど、皿が速く回る' }, soy: { k: 'hold', s: '醤油', h: '押さえたまま、なぞってかける' }, live: { k: 'tap', s: '生き物', h: '下から選んで、ねらってタップ' },
  wire: { k: 'tap', s: '配線', h: '下から選んで、管制官の席をタップ' }, roll: { k: 'btn', s: '一斉点呼', b: '点呼！', h: '全員が「よし！」と言って動きだす' }, fuel: { k: 'pick', s: '燃料', h: '札をタップすると入れ替わる' }, load: { k: 'pick', s: '積み荷', h: '札をタップで交換。飛行中は切り離す' }, clock: { k: 'pick', s: '秒読み', h: '札をタップすると書きかわる' }, stick: { k: 'hold', fast: 1, s: '操縦桿', h: '発射後、押さえた所へ飛んでいく' },
  'themepark:hand': { k: 'park', s: '手', h: '人や物をタップで持つ。先をタップで投げる' }, rope: { k: 'park', s: 'ロープ', h: '2か所を順にタップしてつなぐ' }, 'themepark:balloon': { k: 'park', s: '風船', h: '人や物をタップ。つけるほど浮く' }, 'themepark:rocket': { k: 'park', s: '花火', h: 'つけた物が飛んで、爆発する' }, oil: { k: 'park', s: '油', h: '床をタップ。踏むとすべる' }, ketchup: { k: 'park', s: 'ケチャップ', h: '人をタップ。遠目には血' }, feed: { k: 'park', s: 'ハトの餌', h: '人をタップ。ハトが群がる' }, perfume: { k: 'park', s: '香水', h: '人をタップ。浮気を疑われる' }, actor: { k: 'park', s: '役者', h: '置きたい所をタップ。毎回ちがう人' }, cam: { k: 'park', s: 'カメラ', h: '人をタップ。大画面に生中継' },
};
const spec = (g, t = g.tool) => { t = typeof t === 'number' ? g.tools[t] : t; return t && (TT[g.def.id + ':' + t.id] || TT[t.id]) || { k: 'tap', s: t ? t.name : '', h: t ? t.hint : '' }; };
D.touchSpec = TT;
const kind = g => { const s = spec(g); return s.k === 'brush' ? (g.mu && g.mu.focus ? 'draw' : 'tap') : s.k; };
const GI = { /* 指の動きの印 */
  tap: '<circle cx="12" cy="12" r="4"/><circle class="o" cx="12" cy="12" r="9"/>', hold: '<circle cx="12" cy="12" r="5"/><path class="o" d="M12 2.5a9.5 9.5 0 1 1-9.5 9.5"/>', grab: '<circle cx="7" cy="16" r="4.4"/><path class="o" d="M11 11c3-5 6-6 9.5-6M16.5 2.5L20.5 5l-2.700 4"/>', now: '<circle cx="12" cy="12" r="4.400"/><path class="o" d="M2.500 9v6M5.500 6.500v11M18.500 6.500v11M21.500 9v6"/>', pad: '<rect class="o" x="3" y="3" width="18" height="18" rx="4"/><circle cx="12" cy="12" r="4"/>', btn: '<circle cx="12" cy="12" r="9"/>', pick: '<rect x="3" y="8" width="7" height="9"/><rect class="o" x="13.500" y="8" width="7" height="9"/>', draw: '<path class="o" d="M3 17c4-9 6 3 9-3s4-7 9-7"/><circle cx="20" cy="7" r="3"/>' };
GI.cue = GI.pick; GI.brush = GI.tap; GI.park = GI.tap;
const gi = k => `<svg class="gi" viewBox="0 0 24 24" aria-hidden="true">${GI[k] || GI.tap}</svg>`;

/* ===== 画面のわりつけ ===== 棚は絵の外に置く。縦持ちは下、横持ちは左 */
let E = null; const S = { pts: new Map(), pri: null, mode: null, timer: 0, zoom: 1, pan: 0 };
function layout() {
  const P = $('play'), g = app.g, w = P.clientWidth || root.innerWidth, h = P.clientHeight || root.innerHeight, land = w > h * 1.05, n = g ? g.tools.length : 10, big = Math.min(w, h) > 640;
  P.classList.toggle('land', land); P.classList.toggle('port', !land); P.classList.toggle('tab', big);
  if (land) { const cols = n < 6 ? 1 : 2, rows = Math.ceil(n / cols), cw = big ? 86 : h < 330 ? 58 : 64; P.style.setProperty('--tc', cols); P.style.setProperty('--cell', clamp((h - 12) / rows - 5, 40, big ? 96 : 72) + 'px'); P.style.setProperty('--tl', cols * cw + (cols - 1) * 5 + 12 + 'px'); P.style.setProperty('--tb', '0px'); }
  else { const cols = n <= 6 ? Math.max(5, n) : Math.ceil(n / 2), rows = Math.ceil(n / cols), c = clamp(Math.round(h * .078), 50, big ? 88 : 66); P.style.setProperty('--tc', cols); P.style.setProperty('--cell', c + 'px'); P.style.setProperty('--tl', '0px'); P.style.setProperty('--tb', rows * (c + 5) + 60 + 'px'); }
}
app.size = () => { layout(); const cv = $('cv'), w = app.ui.w = Math.max(1, cv.clientWidth), h = app.ui.h = Math.max(1, cv.clientHeight); if (app.r) { app.r.setSize(w, h, false); } if (app.g) { app.g.resize(w, h); if (app.g.paused || app.g.state === 'done') app.g.render(); } };

/* ===== UI の差しかえ ===== */
const U = D.UI.prototype, u0 = { tools: U.tools, chips: U.chips, reset: U.reset, result: U.result, put: U.put };
U.tools = function (g) { u0.tools.call(this, g); const b = $('tools'); [...b.children].forEach((c, i) => { const s = spec(g, i); c.lastElementChild.textContent = g.tools[i].locked ? '？？？' : s.s; }); app.size(); };
U.tool = function (g, i) {
  const t = g.tools[i]; if (!t) return; [...$('tools').children].forEach((b, k) => b.classList.toggle('on', k === i)); const s = spec(g, i); this.tip(gi(s.k), s.s, s.h); cancel(); act(g, s, t);
  if (s.k === 'cue' && t.rows) cueRow(g, t); else if (!t.on && !$('chips').hidden) this.chips(null);
};
U.tip = function (ic, name, text) { const h = $('hint'); h.innerHTML = `${ic || ''}<span><b>${name}</b>${text}</span>`; h.style.animation = 'none'; void h.offsetWidth; h.style.animation = ''; };
U.chips = function (list, sel, cb) { const b = $('chips'), g = app.g, k = g && g.tool ? spec(g).k : ''; u0.chips.call(this, list, sel, i => { const r = cb(i); buzz(6); if (r === false) return false; if (k === 'pick') { fire(g); const c = b.children[i]; c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); return false; } b.children[i].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }); b.className = (k === 'pick' ? 'pick' : '') + (list && list.every(q => q.c || /離れ/.test(q.t)) ? ' cols' : '') + (k === 'cue' ? ' three' : ''); $('bottom').classList.toggle('has', !!list); b.scrollLeft = 0; if (k === 'pick') [...b.children].forEach(c => c.classList.remove('on')); more(); };
const more = () => { const b = $('chips'); if (!b.hidden) { b.classList.toggle('mr', b.scrollLeft + b.clientWidth < b.scrollWidth - 6); b.classList.toggle('ml', b.scrollLeft > 6); } };
function cueRow(g, t) { const draw = () => app.ui.chips(t.rows(g).map(q => ({ t: q })), -1, i => { t.turn(g, i); draw(); S.used = 1; }); draw(); }
U.status = function (a, b) { const f = q => String(q || '').split('　').filter(Boolean).map(t => { const e = document.createElement('em'); e.textContent = t; return e; }); if (this.s1 !== a) { this.s1 = a; $('st1').replaceChildren(...f(a)); } if (this.s2 !== b) { this.s2 = b; $('st2').replaceChildren(...f(b)); } };
U.put = function (cls, html, o) { const it = u0.put.call(this, cls, html, o); it.hw = it.el.offsetWidth / 2 + 6; return it; };
U.reset = function () { u0.reset.call(this); $('bottom').classList.remove('has'); if (E) { E.act.hidden = true; E.coach.hidden = true; } };
U.result = function (g, r) { u0.result.call(this, g, r); cancel(); E.coach.hidden = true; };
/* 一度だけ使う。ねらいの要らない道具 */
function fire(g) { if (!g || g.paused || g.state !== 'play') return; const p = g.ptr; p.live = true; g.point(0, 0); g.press(); g.release(); p.live = false; S.used = 1; }

/* ===== 右下の親指の場所: ボタンか板 ===== */
function act(g, s, t) {
  const A = E.act; A.innerHTML = ''; A.hidden = true; A.className = ''; S.act = s.k === 'btn' || s.k === 'pad'; if (g.def.Game) return;
  if (s.k === 'btn') { A.hidden = false; const b = el('abtn', `${s.beat ? '<i class="ring"></i>' : ''}<img alt="" src="${t.icon || ''}"><span>${s.b}</span>`, 'button'); b.setAttribute('aria-label', s.b); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fire(app.g); buzz(8); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }); A.append(b); }
  if (s.k === 'pad') {
    A.hidden = false; const b = el('apad ' + s.ax, `${s.up ? `<em>${s.up}</em>` : ''}${s.dn ? `<em class="dn">${s.dn}</em>` : ''}<i><img alt="" src="${t.icon || ''}"></i>`), kn = b.querySelector('i'); let id = null;
    const set = (x, y) => { kn.style.transform = `translate(${s.ax === 'y' ? 0 : x * (b.clientWidth / 2 - 30)}px,${-y * (b.clientHeight / 2 - 30)}px)`; }, mv = e => { const r = b.getBoundingClientRect(), x = clamp((e.clientX - r.left - r.width / 2) / (r.width / 2 - 30), -1, 1), y = clamp(-(e.clientY - r.top - r.height / 2) / (r.height / 2 - 30), -1, 1), p = app.g.ptr, q = p.sp; set(x, y); app.g.point(s.ax === 'y' ? 0 : x, y); p.sp = q + (p.sp - q) * (s.gain || .6); };
    b.addEventListener('pointerdown', e => { const g = app.g; e.preventDefault(); e.stopPropagation(); if (id !== null || !g || g.paused || g.state !== 'play') return; id = e.pointerId; try { b.setPointerCapture(id); } catch (q) { } b.classList.add('on'); g.ptr.live = true; mv(e); g.ptr.sp = 0; g.press(); S.pad = 1; S.used = 1; buzz(6); });
    b.addEventListener('pointermove', e => { if (e.pointerId === id && app.g) mv(e); }); const up = e => { if (e.pointerId !== id) return; id = null; S.pad = 0; b.classList.remove('on'); const g = app.g; if (g) { g.release(); g.ptr.live = false; } if (!s.keep) set(0, s.ax === 'y' ? 1 : 0); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); A.append(b); set(0, s.keep ? -.25 : s.ax === 'y' ? 1 : 0);
  }
}

/* ===== 視点 ===== */
const G = D.Game.prototype, g0 = { resize: G.resize, aim: G.aim }, half = f => Math.tan(f * Math.PI / 360);
const PF = { inherit: 82, surgery: 76, sushi: 76, museum: 72 }; // 縦持ちの時の広さ
G.resize = function (w, h) { g0.resize.call(this, w, h); if (w < h) this.camera.fov = Math.min(this.camera.fov, PF[this.def.id] || 70); if (this.def.id === 'inherit' && w < h) this.camera.fov = PF.inherit; this.fov0 = this.camera.fov; this.W = w; this.H = h; zoomTo(this, S.zoom); };
function zoomTo(g, z) { S.zoom = clamp(z, 1, 2.6); if (!g.fov0) return; const c = g.camera; c.fov = Math.atan(half(g.fov0) / S.zoom) * 360 / Math.PI; c.updateProjectionMatrix(); E.zoom.hidden = S.zoom < 1.06; E.zoom.textContent = `×${S.zoom.toFixed(1)} 戻す`; }
const lim = g => { const s = g.seat, c = g.camera, v0 = half(g.fov0 || c.fov), hz = Math.atan(half(c.fov) * c.aspect), h1 = Math.atan(half(s.fov) * 1.6), vz = Math.atan(half(c.fov)), v1 = Math.atan(half(s.fov)); return [s.back ? 1e9 : Math.max(s.yawR, s.yawR + h1 - hz), Math.max(s.pitchR * .75, s.pitchR + v1 - vz)]; };
/* 指で動かした分だけ、絵がそのままついてくる。端まで見たら席ごと横へずれる */
function turn(g, dx, dy, k = 1.2) {
  if (g.def.Game) { const L = g.look; L.yaw -= dx * .0085; L.pitch = clamp(L.pitch + dy * .006, .04, 1.25); S.vx = dx; S.vy = 0; S.turned = (S.turned || 0) + Math.abs(dx) * .008; return; }
  const c = g.camera, r = 2 * half(c.fov) / g.H * k, L = g.tl, [ym, pm] = lim(g); let y = L.yaw + dx * r, p = L.pitch + dy * r; if (Math.abs(y) > ym) { const o = y - Math.sign(y) * ym; if (g.seat.slide) g.slideX = clamp(g.slideX - o * 2.2, -g.seat.slide, g.seat.slide); y = Math.sign(y) * ym + o * .25; } if (Math.abs(p) > pm) p = Math.sign(p) * pm + (p - Math.sign(p) * pm) * .25; L.yaw = y; L.pitch = p; S.turned = (S.turned || 0) + Math.abs(dx * r) + Math.abs(dy * r);
}
G.moveCam = function (dt) {
  const s = this.seat, cam = this.camera, L = this.tl || (this.tl = { yaw: 0, pitch: 0 }), [ym, pm] = lim(this), drag = S.mode === 'look' || S.mode === 'pinch';
  frame(this, dt); if (!drag) { if (Math.abs(S.vx || 0) + Math.abs(S.vy || 0) > .3 && !S.pri) { turn(this, S.vx * dt * 60, S.vy * dt * 60); const f = Math.exp(-dt * 5.5); S.vx *= f; S.vy *= f; } const k = 1 - Math.exp(-dt * 10); if (Math.abs(L.yaw) > ym) L.yaw = lerp(L.yaw, Math.sign(L.yaw) * ym, k); if (Math.abs(L.pitch) > pm) L.pitch = lerp(L.pitch, Math.sign(L.pitch) * pm, k); }
  if (this.turnTo !== undefined) { L.yaw = lerp(L.yaw, this.turnTo, 1 - Math.exp(-dt * 9)); if (Math.abs(L.yaw - this.turnTo) < .01 || drag) this.turnTo = undefined; }
  let ty = s.yaw + L.yaw, tp = s.pitch + L.pitch, k = 1 - Math.exp(-dt * 32); if (this.camForce) { ty = this.camForce.yaw; tp = this.camForce.pitch; k = 1 - Math.exp(-dt * 5); S.vx = S.vy = 0; this.forced = 1; } else if (this.forced) { k = 1 - Math.exp(-dt * 7); if (Math.abs(ty - this.look.yaw) + Math.abs(tp - this.look.pitch) < .02 || drag) this.forced = 0; } this.look.yaw += (ty - this.look.yaw) * k; this.look.pitch += (tp - this.look.pitch) * k;
  if (s.slide) this.slideX = clamp(this.slideX + (this.slideV || 0) * dt * 3.2, -s.slide, s.slide); const side = V3(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), sh = this.shakeA * this.shakeA * 2.4, r = () => (Math.random() * 2 - 1) * sh; this.shakeA = Math.max(0, this.shakeA - dt * .7);
  this.camPos.copy(s.pos).addScaledVector(side, this.slideX).add(this.camOff); cam.position.copy(this.camPos).add(V3(r(), r() + (this.slideV ? Math.abs(Math.sin(this.time * 9)) * .04 : 0), 0)); cam.rotation.set(this.look.pitch + r() * .3, this.look.yaw, r() * .4, 'YXZ');
  /* 手に持った道具は小さく、右下の角へ。指を置いた方へ少し向く */
  const hh = half(cam.fov), hw = hh * cam.aspect, H = this.holder, z = 1 / S.zoom; H.scale.setScalar(.62 * z * (cam.aspect < 1 ? 1 : .85)); H.position.set(hw * .74, -hh * (S.act ? 2.5 : .78) + this.kick * .1 * z, -1 - this.kick * .25); H.rotation.set(-this.kick * .5, (S.mode === 'use' ? -this.ptr.x * .35 : 0), 0);
};
/* 触っていない間は、最後にねらった所を覚えておく（猫はそこへ走る） */
G.aim = function () { const p = this.ptr; if (p.live || !p.hit) return g0.aim.call(this); const v = V3(p.x, p.y, .5).unproject(this.camera); p.ray.origin.copy(this.camera.position); p.ray.direction.copy(v.sub(this.camera.position).normalize()); return p; };

/* ===== 指 ===== */
const nx = (g, x) => x / g.W * 2 - 1, ny = (g, y) => 1 - y / g.H * 2, v2 = V3();
/* 指先の近くにある物を選ぶ。人の頭と体の真ん中、物の真ん中までの画面上の近さで見る */
function near(g, x, y, rad, ok) {
  let best = null, bd = rad; const f = g.H / 2 / half(g.camera.fov), test = (pos, size, o) => { v2.copy(pos).applyMatrix4(g.camera.matrixWorldInverse); const z = -v2.z; if (z < .15) return; const X = g.W / 2 + v2.x / z * f, Y = g.H / 2 - v2.y / z * f, d = Math.hypot(X - x, Y - y) - Math.min(size * f / z, 60) * .7; if (d < bd) { bd = d; best = { x: X, y: Y, o }; } }; g.camera.updateMatrixWorld();
  const c = V3(); for (const e of g.ents) { if (e.gone || e.nopick || !e.body || (ok && !ok(e))) continue; if (e.isPerson) { test(e.headPos(), .2, e); test(e.center(c) || c, .26, e); } else { e.center(c); test(c, e.size || .1, e); } } for (const q of g.targets) if (!ok) test(q.pos, q.r * .8, q); return best;
}
/* つかめる物があるか。あれば、その場所にねらいを合わせる */
function grabAt(g, x, y) {
  const t = g.tool, id = t.id, p = g.ptr, s = p.live, sp = p.sp; p.live = true; const look = (X, Y) => { g.point(nx(g, X), ny(g, Y)); g.aim(); }; look(x, y); let r = null; const h = p.hit;
  if (id === 'rod') { if (h.ent && !h.ent.nohook || h.target && h.target.hook) r = { x, y }; else r = near(g, x, y, 30, e => !e.nohook); }
  else if (id === 'hand') { r = near(g, x, y, 26, e => e.it && e.mode !== 'in' && e.mode !== 'use' || e.kind === 'cat'); if (!r && h.ent && h.ent.isPerson) r = null; }
  else if (id === 'fuda') { r = h.ent && h.ent.tile ? { x, y } : near(g, x, y, 20, e => e.tile || !e.isPerson && !e.table && !(e.mass > 22)); }
  else if (id === 'needle') { const q = t.end(g, p); r = q && (!q.fix || q.rim) ? { x, y } : near(g, x, y, 22, e => e.it); }
  else if (id === 'hiso') { r = h.ent && (h.ent.tile || h.ent.isPerson) ? { x, y } : near(g, x, y, 22, e => e.tile || e.isPerson); }
  else r = { x, y }; p.live = s; p.sp = sp; return r;
}
const slow = g => { const t = g.tool; return t && (t.next || 0) > g.time && (t.cd || 0) >= .5; };
function wait_(g) { const c = $('tools').children[g.toolI]; if (c) { c.classList.remove('no'); void c.offsetWidth; c.classList.add('no'); } }
function tap(g, x, y) {
  if (g.def.Game) { const s = S.used; g.tap(nx(g, x), ny(g, y)); g.hoverT = g.pickLight ? g.pickLight(nx(g, x), ny(g, y)) : null; g.hvT = g.time; ripple(x, y); S.used = 1; return s; }
  const k = kind(g), s = spec(g), p = g.ptr; if (k === 'pad' || k === 'btn') { E.act.classList.remove('nudge'); void E.act.offsetWidth; E.act.classList.add('nudge'); return; } if (k === 'pick' || k === 'cue') { const c = $('chips'); c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); if (k === 'pick') return; }
  if (slow(g)) { wait_(g); return; } p.live = true; g.point(nx(g, x), ny(g, y)); g.aim(); const h = p.hit; let q = null; if (k === 'grab') q = grabAt(g, x, y); else if (s.pref && (q = near(g, x, y, 26, s.pref))) g.lockEnt = q.o; else if (!s.raw && !h.ent && !h.target && !h.capture && !g.camForce) q = near(g, x, y, 24); if (q) g.point(nx(g, q.x), ny(g, q.y)); p.sp = 0; ripple(q ? q.x : x, q ? q.y : y); g.press(); S.used = 1; buzz(5); if (k === 'hold') { S.puff = .35; } else { g.release(); p.live = false; g.lockEnt = null; }
}
function start(g, pt) { // 使いはじめる
  const k = kind(g), s = spec(g); S.timer = 0; if (k === 'tap' && s.lead) { S.mode = 'lead'; g.ptr.live = true; aimAt(g, pt); return; } if (k === 'tap') { if (!s.rep) return; S.mode = 'rep'; S.repT = 0; g.ptr.live = true; return; }
  if (S.puff > 0) { S.puff = 0; g.release(); } if (slow(g)) { wait_(g); S.mode = 'look'; return; } const q = pt.grab || pt; S.mode = 'use'; g.ptr.live = true; pt.ox = (q.x || pt.x) - pt.x; pt.oy = (q.y || pt.y) - pt.y; g.point(nx(g, pt.x + pt.ox), ny(g, pt.y + pt.oy)); g.ptr.sp = 0; g.press(); S.used = 1; S.lift = s.lift || 0; buzz(10); if (s.stick) { const n = near(g, pt.x, pt.y, 30, s.pref); g.lockEnt = pt.st = n && n.o; }
}
function aimAt(g, pt) { g.point(nx(g, pt.x + (pt.ox || 0)), ny(g, pt.y + (pt.oy || 0))); }
function cancel() { const g = app.g; if (S.timer) S.timer = 0; if (g && S.mode === 'use' && g.ptr.down) g.release(); if (S.puff > 0 && g) { S.puff = 0; g.release(); } if (g) { g.ptr.live = false; g.lockEnt = null; if (g.def.Game && g.move) stick(g, null); } S.mode = S.pts.size ? 'idle' : null; S.pri = null; S.st = null; S.lk = null; for (const p of S.pts.values()) p.role = ''; if (E) E.ret.hidden = true; }
D.touchCancel = cancel;
/* 毎フレーム、視点を決める前に */
function frame(g, dt) {
  const pt = S.pri; if (S.puff > 0 && (S.puff -= dt) <= 0) { g.release(); g.ptr.live = false; g.lockEnt = null; }
  if (S.timer && pt && S.mode === 'wait' && (pt.f = (pt.f || 0) + 1) > 2 && now() > S.timer) start(g, pt); // こま落ち中に、なぞりを長押しと取り違えない
  if ((S.mode === 'use' || S.mode === 'lead' || S.mode === 'rep') && pt) {
    if (S.mode === 'use') { const k = 1 - Math.exp(-dt * 7); pt.ox = lerp(pt.ox || 0, 0, k); pt.oy = lerp(pt.oy || 0, -(S.lift || 0), k); }
    aimAt(g, pt); if (pt.st) { /* 流れていく皿には、指を止めていても吸いつく */ if (pt.st.gone || Math.hypot(pt.x - pt.x0, pt.y - pt.y0) > 22) { const n = near(g, pt.x, pt.y, 26, spec(g).pref); pt.x0 = pt.x; pt.y0 = pt.y; g.lockEnt = pt.st = n ? n.o : null; } if (pt.st) { const v = pt.st.pos().add(V3(0, .06, 0)).project(g.camera); if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) g.point(v.x, v.y); else pt.st = null; } } const X = g.ptr.x, Y = g.ptr.y, e = v => Math.sign(v) * Math.max(0, Math.abs(v) - .72) / .28; if (!g.camForce && kind(g) !== 'draw') { const a = clamp(e(X), -1, 1), b = clamp(e(Y), -1, 1); if (a || b > 0 || b < -.5) turn(g, -a * dt * 300 / S.zoom, b * dt * 200 / S.zoom, 1); }
    if (S.mode === 'rep') { if ((S.repT -= dt) <= 0) { S.repT = spec(g).rep; g.ptr.sp = 0; g.press(); g.ptr.down = false; g.kick = 1; S.used = 1; } }
    const lift = S.mode === 'use' && Math.abs(pt.oy || 0) > 12 || S.mode === 'lead'; E.ret.hidden = !lift; if (lift) E.ret.style.transform = `translate(${pt.x + (pt.ox || 0) | 0}px,${pt.y + (pt.oy || 0) | 0}px)`;
  } else if (!E.ret.hidden) E.ret.hidden = true;
  hud(g, dt);
}
D.touchFrame = frame;
const pos = e => { const r = $('cv').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function down(e) {
  const g = app.g; if (!g || g.state !== 'play' || g.paused || e.button > 0) return; e.preventDefault(); wake(); try { $('cv').setPointerCapture(e.pointerId); } catch (q) { } const [x, y] = pos(e), pt = { id: e.pointerId, x, y, x0: x, y0: y, t: now() }; S.pts.set(pt.id, pt); S.vx = S.vy = 0;
  if (g.def.Game) return parkDown(g, pt);
  if (S.pts.size === 1) { S.pri = pt; S.mode = 'wait'; const k = kind(g), s = spec(g); S.timer = 0; if (k === 'grab') { pt.grab = grabAt(g, x, y); if (pt.grab) S.timer = now() + 70; } else if (k === 'hold') { S.timer = now() + (s.fast ? 90 : 140); } else if (k === 'now' || k === 'draw') { pt.grab = { x, y }; S.timer = now() + 55; } else if (k === 'tap' && (s.rep || s.lead)) S.timer = now() + 260; }
  else if (S.pts.size === 2) { if (S.mode === 'use' || S.mode === 'rep' || S.mode === 'lead') pt.role = 'look'; else { S.timer = 0; S.pri = null; S.mode = 'pinch'; const [a, b] = [...S.pts.values()]; S.p0 = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: S.zoom, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; } }
}
function move(e) {
  const pt = S.pts.get(e.pointerId), g = app.g; if (!pt || !g) return; const [x, y] = pos(e), dx = x - pt.x, dy = y - pt.y; pt.x = x; pt.y = y; if (g.paused || g.state !== 'play') return; if (g.def.Game) return parkMove(g, pt, dx, dy);
  if (pt.role === 'look') return turn(g, dx, dy);
  if (S.mode === 'pinch') { const [a, b] = [...S.pts.values()]; if (!b) return; const d = Math.hypot(a.x - b.x, a.y - b.y), X = (a.x + b.x) / 2, Y = (a.y + b.y) / 2; if (!g.camForce) { zoomTo(g, S.p0.z * d / S.p0.d); turn(g, X - S.p0.x, Y - S.p0.y); } S.p0.x = X; S.p0.y = Y; S.pinched = 1; return; }
  if (pt !== S.pri) return; if (S.mode === 'wait' && Math.hypot(x - pt.x0, y - pt.y0) > 10) { if (pt.grab) start(g, pt); else { S.timer = 0; S.mode = 'look'; } } if (S.mode === 'look') { turn(g, dx, dy); const t = now(), q = Math.max(6, t - (pt.lt || t - 16)); pt.lt = t; S.vx = lerp(S.vx || 0, dx * 16.7 / q, .5); S.vy = lerp(S.vy || 0, dy * 16.7 / q, .5); }
}
function up(e) {
  const pt = S.pts.get(e.pointerId), g = app.g; if (!pt) return; S.pts.delete(pt.id); if (!g) return; if (g.def.Game) return parkUp(g, pt, e.type === 'pointercancel');
  if (S.mode === 'pinch' || S.mode === 'idle') { S.mode = S.pts.size ? 'idle' : null; return; } if (pt !== S.pri) return; const m = S.mode; S.pri = null; S.timer = 0; S.mode = S.pts.size ? 'idle' : null; if (m === 'look') { if (now() - (pt.lt || 0) > 70) S.vx = S.vy = 0; }
  else if (m === 'wait' && e.type !== 'pointercancel' && g.state === 'play' && !g.paused) tap(g, pt.x, pt.y); else if (m === 'use') { aimAt(g, pt); g.release(); g.ptr.live = false; g.lockEnt = null; } else if (m === 'lead' || m === 'rep') { g.ptr.down = false; g.ptr.live = false; }
}
function ripple(x, y) { const i = el('rp', '', 'i'); i.style.left = x + 'px'; i.style.top = y + 'px'; E.layer.append(i); setTimeout(() => i.remove(), 420); }

/* ===== テーマパーク: 左の親指で歩き、右の親指で見回す ===== */
function stick(g, pt) { const s = g.e && g.e.stick; if (!s) return; const k = s.firstElementChild; if (!pt) { g.move.set(0, 0); k.style.transform = ''; s.style.left = s.style.top = s.style.bottom = ''; s.classList.remove('on'); return; } const R = 44; let x = pt.x - pt.x0, y = pt.y - pt.y0; const l = Math.hypot(x, y); if (l > R * 1.5) { pt.x0 += x * (1 - R * 1.5 / l); pt.y0 += y * (1 - R * 1.5 / l); x = pt.x - pt.x0; y = pt.y - pt.y0; } const m = Math.max(1, Math.hypot(x, y) / R); x /= R * m; y /= R * m; g.move.set(x, -y); const r = s.offsetWidth / 2; s.classList.add('on'); s.style.left = pt.x0 - r + 'px'; s.style.top = pt.y0 - r + 'px'; s.style.bottom = 'auto'; k.style.transform = `translate(${x * 38}px,${y * 38}px)`; if (g.spect && g.setSpect && l > 14) g.setSpect(false); }
function parkDown(g, pt) { pt.zone = !S.st && pt.x < g.W * .5 && pt.y > g.H * .42 ? 'st' : 'lk'; if (pt.zone === 'st') S.st = pt; else if (!S.lk) S.lk = pt; else { S.lk2 = pt; S.p0 = { d: Math.hypot(S.lk.x - pt.x, S.lk.y - pt.y) || 1, z: g.look.d }; } }
function parkMove(g, pt, dx, dy) { if (S.lk2 && (pt === S.lk || pt === S.lk2)) { g.look.d = clamp(S.p0.z * S.p0.d / Math.max(20, Math.hypot(S.lk.x - S.lk2.x, S.lk.y - S.lk2.y)), 5, 15); pt.mv = 1; S.pinched = 1; return; } if (!pt.mv && Math.hypot(pt.x - pt.x0, pt.y - pt.y0) < 10) return; if (!pt.mv) { pt.mv = 1; dx = dy = 0; } if (pt === S.st) { stick(g, pt); S.walked = 1; } else if (pt === S.lk) turn(g, dx, dy); }
function parkUp(g, pt, c) { if (pt === S.st) { S.st = null; stick(g, null); } if (pt === S.lk2) S.lk2 = null; if (pt === S.lk) { S.lk = S.lk2 || null; S.lk2 = null; } if (!pt.mv && !c && g.state === 'play' && !g.paused) tap(g, pt.x, pt.y); }

/* ===== 画面の細かい表示 ===== */
function hud(g, dt) {
  const t = g.tool && g.tool.id !== undefined ? g.tool : g.tools[g.toolI], cs = $('tools').children; g.tools.forEach((q, i) => { if (!(q.cd >= .5) || !cs[i]) return; const k = clamp(((q.next || 0) - g.time) / q.cd, 0, 1).toFixed(2); if (cs[i].cd !== k) { cs[i].cd = k; cs[i].style.setProperty('--cd', k); } });
  const fu = g.fu; if (fu && t && t.id === 'dj' && E.act.firstElementChild) { const b = 60 / fu.bpm, ph = (((g.audio.now || g.time) - fu.t0) / b) % 1, r = E.act.querySelector('.ring'); if (r) { r.style.transform = `scale(${(1.62 - .62 * ph).toFixed(3)})`; r.style.opacity = (.25 + .75 * ph).toFixed(2); } }
  if (g.mu && S.near !== !!g.mu.focus) { S.near = !!g.mu.focus; $('play').classList.toggle('near', S.near); E.zoom.hidden = !S.near && S.zoom < 1.06; if (S.near) { zoomTo(g, 1); E.zoom.hidden = false; E.zoom.textContent = '離れて見る'; } else zoomTo(g, S.zoom); }
  coach(g, dt);
}
/* 初めての人に、指の動きだけ見せる。やってみせると消える */
const seen = D.store.get('coach', {}), CO = { look: ['swipe', 'なぞると見回せる'], walk: ['stick', '左の親指で歩く'], plook: ['swipe', '右側をなぞると見回せる'], park: ['tap', '人や物をタップで、道具を使う'], tap: ['tap', 'タップで使う'], hold: ['press', '押さえつづける'], grab: ['drag', '押さえたまま動かして、離す'], now: ['shake', '押さえたまま激しく振って、離す'], draw: ['drag', '指でそのまま描く'], pick: ['none', '下の札をタップ'], cue: ['none', '下の言葉をタップ'], pad: ['none', '右下の板を親指で動かす'], btn: ['none', '右下のボタンをたたく'], zoom: ['pinch', '2本の指で広げると寄れる'] };
function coach(g, dt) {
  if (g.paused || g.state !== 'play') return; const C = E.coach, park = !!g.def.Game; if (S.co) { S.coT += dt; const k = S.co, ok = k === 'look' || k === 'plook' ? S.turned > .25 : k === 'walk' ? S.walked : k === 'zoom' ? S.pinched || S.coT > 4 : S.used; if (ok) { seen[k] = 1; D.store.set('coach', seen); } if (ok || S.coT > 9 || S.coT > 2.5 && S.used && (k === 'look' || k === 'plook')) { S.co = null; S.coG = ok ? .5 : 6; C.hidden = true; } return; }
  if ((S.coG = (S.coG || 0) - dt) > 0) return; const k = !seen[park ? 'plook' : 'look'] ? (park ? 'plook' : 'look') : park && !seen.walk ? 'walk' : !seen[kind(g)] ? kind(g) : !seen.zoom && (S.n = (S.n || 0) + dt) > 14 ? 'zoom' : null; if (!k || !CO[k]) { S.coG = .5; return; } S.co = k; S.coT = 0; S.used = 0; S.turned = 0; S.walked = 0; S.pinched = 0; C.className = CO[k][0]; C.innerHTML = `<div><i></i><i></i></div><p>${CO[k][1]}</p>`; C.hidden = false;
}
/* 音は、触った時に起こし直す（電話や通知のあとで止まることがある） */
function wake() { const c = app.audio && app.audio.ctx; if (c && c.state && c.state !== 'running' && !S.paused && c.resume) c.resume(); }
/* ===== 一時停止 ===== */
function pause(on) {
  const g = app.g; if (!g || g.state !== 'play' || !$('load').hidden || !$('intro').hidden) return; if (S.paused === on) return; S.paused = on; cancel(); S.pts.clear(); S.mode = null; g.paused = on; const c = app.audio.ctx; if (c) on ? c.suspend && c.suspend() : c.resume && c.resume(); if (!on) { E.sheet.hidden = true; app.lt = 0; return; }
  const full = document.fullscreenEnabled && !document.fullscreenElement; E.sheet.innerHTML = `<div class="card"><h2>${g.def.title}</h2><button data-a="go" class="main">続ける</button><button data-a="end" class="main ink">終えて新聞を見る</button><div class="two"><button data-a="mute">${app.audio.muted ? '音を出す' : '音を消す'}</button><button data-a="again">最初から</button><button data-a="menu">ほかの場へ</button>${full ? '<button data-a="full">全画面</button>' : '<button data-a="coach">操作を見る</button>'}</div><ul>${(g.def.Game ? [['tap', '左の親指', '歩く'], ['draw', '右側をなぞる', '見回す'], ['tap', 'タップ', '道具を使う'], ['hold', '2本指', '近づく']] : [['draw', 'なぞる', '見回す'], ['tap', 'タップ', '使う、投げる'], ['hold', '押さえる', '使いつづける、つかむ'], ['grab', '2本指', '寄って見る']]).map(q => `<li>${gi(q[0])}<b>${q[1]}</b>${q[2]}</li>`).join('')}</ul></div>`; E.sheet.hidden = false;
}
D.touchPause = pause;
const go0 = app.go, start0 = app.start, menu0 = app.menu; const fresh = () => { S.zoom = 1; if (E) { E.zoom.hidden = true; E.sheet.hidden = true; } S.paused = false; S.pts.clear(); S.mode = null; S.pri = S.st = S.lk = S.lk2 = null; S.co = null; S.coG = 1; S.near = false; $('play').classList.remove('near'); S.puff = 0; S.vx = S.vy = 0; S.timer = 0; };
app.start = async (id, again) => { fresh(); await start0(id, again); const g = app.g; if (!g) return; E.seat.hidden = !(g.seat.slide >= 1) && !g.seat.back; E.sL.hidden = E.sR.hidden = !g.seat.slide; E.sB.hidden = !g.seat.back; $('play').classList.toggle('park', !!g.def.Game); app.size(); if ($('inK') && !g.def.Game) $('inK').textContent = 'なぞって見回す。タップで使う'; const c = app.audio.ctx; if (c && c.state === 'suspended') c.resume && c.resume(); };
app.go = () => { go0(); const g = app.g; if (g && g.tool) app.ui.tool(g, g.toolI || 0); S.coG = 1.2; };
app.menu = () => { fresh(); const c = app.audio && app.audio.ctx; if (c && c.state === 'suspended' && c.resume) c.resume(); menu0(); };

/* 影は1こま おきに描き直す */
const init0 = app.init3d; app.init3d = () => { init0(); if (app.r && app.r.shadowMap && !app.shHook) { app.shHook = 1; app.r.shadowMap.autoUpdate = false; } }; let fr = 0; D.touchRender = () => { if (app.r && app.r.shadowMap) app.r.shadowMap.needsUpdate = !(fr++ & 1) || !app.g || app.g.time < 1; };

D.touchBoot = () => {
  const P = $('play'), layer = el('', ''); layer.id = 'tl'; layer.innerHTML = `<div id="tRet" hidden></div><div id="tCoach" hidden></div><div id="tSeat"><button id="tL" aria-label="席を左へ">${D.ICON.l}</button><button id="tR" aria-label="席を右へ">${D.ICON.r}</button><button id="tB" aria-label="うしろを見る">${D.ICON.back}</button></div><button id="tZoom" hidden></button><div id="tAct" hidden></div>`; P.insertBefore(layer, $('load')); const sheet = el(''); sheet.id = 'tSheet'; sheet.hidden = true; P.append(sheet); const m = el('', '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>', 'button'); m.id = 'tMenu'; m.setAttribute('aria-label', '一時停止とメニュー'); $('btns').append(m);
  E = { layer, ret: $('tRet'), coach: $('tCoach'), seat: $('tSeat'), sL: $('tL'), sR: $('tR'), sB: $('tB'), zoom: $('tZoom'), act: $('tAct'), sheet }; D.touchEls = E;
  const cv = $('cv'); cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, up);
  const hold = (b, v) => { b.addEventListener('pointerdown', e => { e.preventDefault(); wake(); if (app.g) app.g.slideV = v; b.classList.add('on'); }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, () => { if (app.g) app.g.slideV = 0; b.classList.remove('on'); }); }; hold(E.sL, -1); hold(E.sR, 1);
  E.sB.onclick = () => { const g = app.g; if (!g || !g.tl) return; const y = g.tl.yaw, t = Math.PI * 2, b = Math.round(y / t) * t; g.turnTo = Math.abs(y - b) > 1.2 ? b : b + Math.PI; }; E.zoom.onclick = () => { const g = app.g; if (!g) return; if (S.near) { const b = [...$('chips').children].find(c => /離れ/.test(c.textContent)); b && b.click(); } else zoomTo(g, 1); }; m.onclick = () => pause(true); $('chips').addEventListener('scroll', more, { passive: true });
  sheet.addEventListener('click', e => { const b = e.target.closest('button'), g = app.g; if (!b) { if (e.target === sheet) pause(false); return; } const a = b.dataset.a; if (a === 'mute') { $('bMute').click(); b.textContent = app.audio.muted ? '音を出す' : '音を消す'; return; } if (a === 'full') { try { const r = document.documentElement.requestFullscreen(); r && r.catch && r.catch(() => { }); } catch (q) { } pause(false); return; } pause(false); if (a === 'end') g.finish(); else if (a === 'again') app.start(g.def.id, true); else if (a === 'menu') app.menu(); else if (a === 'coach') { for (const k in seen) delete seen[k]; S.co = null; S.coG = .3; S.n = 0; } });
  /* 画面の拡大、引き下げ更新、長押しのメニューとぶつからないように */
  for (const k of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart']) P.addEventListener(k, e => { if (!e.target.closest || !e.target.closest('#result')) e.preventDefault(); }); P.addEventListener('touchmove', e => { if (!e.target.closest('#result,#chips,#tSheet,#pkPanel')) e.preventDefault(); }, { passive: false });
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); else if (S.paused) setTimeout(() => { const c = app.audio.ctx; if (S.paused && c && c.suspend) c.suspend(); }, 50); }); // 戻ってきても、続けるを押すまで音も止めておく if (root.ResizeObserver) new ResizeObserver(() => app.size()).observe(P);
};
})(typeof window !== 'undefined' ? window : globalThis);
