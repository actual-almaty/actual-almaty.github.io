/** Живые мини-игры на canvas. start(type, canvas, env) → функция остановки. Ширина поля всегда 360. */
const svg = (w, h, b) => { const i = new Image(); i.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}">${b}</svg>`); return i; };
const faces = {};
export const face = (av, look, gold) => (faces[look + (gold ? "g" : "")] ||= (() => { const i = new Image(); i.src = "data:image/svg+xml," + encodeURIComponent(av(look, gold).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="232" ')); return i; })());
const shirt = (c, d) => `<path d="M14 6l9 5 9-5 12 8-6 11-6-3v20H14V22l-6 3L2 14z" fill="${c}"/><path d="M32 6l12 8-6 11-6-3v20h-7q6-18 0-32z" fill="${d}"/>`;
const ART = {
  tee: svg(46, 46, shirt("#4d8fbf", "#2f6690")), red: svg(46, 46, shirt("#cf4a3c", "#93291f")),
  gold: svg(46, 46, shirt("#ffd766", "#d39a26") + '<path d="M18 9l5 24 5-24-5 4z" fill="#fff"/><path d="M21 14h4l1 12-3 5-3-5z" fill="#17120a"/>'),
  jean: svg(46, 46, '<path d="M11 4h24l3 38H27l-4-24-4 24H8z" fill="#3f5f9c"/><path d="M27 4h8l3 38H27l-4-24z" fill="#2b4474"/><path d="M11 4h24v5H11z" fill="#8a5a2b"/>'),
  hat: svg(46, 46, '<path d="M9 28q0-20 14-20t14 20z" fill="#7a5130"/><path d="M23 8q14 0 14 20h-9q3-12-5-20z" fill="#573719"/><rect x="5" y="26" width="36" height="10" rx="5" fill="#eadcbb"/>'),
  bomb: svg(60, 60, '<path d="M37 16q5-10 13-7" fill="none" stroke="#f4ead4" stroke-width="3"/><path d="M51 1l2 6 6-1-4 5 4 5-6-1-3 5-2-6-6 0 5-4-3-5 5 1z" fill="#ffb52e"/><circle cx="27" cy="35" r="21" fill="#2d2a26"/><path d="M27 56a21 21 0 0 0 18-32 24 24 0 0 1-29 28z" fill="#121110"/><path d="M12 30q3-10 12-11" stroke="#fff" stroke-width="4" fill="none" opacity=".6" stroke-linecap="round"/><circle cx="21" cy="36" r="3" fill="#fff"/><circle cx="33" cy="36" r="3" fill="#fff"/><path d="M19 46q8-6 16 0" stroke="#fff" stroke-width="2.5" fill="none"/>'),
  box: svg(46, 46, '<path d="M3 10h40v33H3z" fill="#c58b4a"/><path d="M30 10h13v33H30z" fill="#9c6a32"/><path d="M19 10h8v14l-4-3-4 3z" fill="#f4ead4"/><path d="M3 10l5-6h30l5 6z" fill="#e0ab68"/>'),
  coin: svg(30, 30, '<circle cx="15" cy="15" r="13" fill="#d39a26"/><circle cx="14" cy="14" r="11" fill="#ffd766"/><path d="M10 19V9l4 4 4-4v10" fill="none" stroke="#9a6b12" stroke-width="2.5"/>'),
  snow: svg(200, 200, '<path d="M100 14q30-14 42 14 34-4 32 30 26 18 6 44 8 34-26 38-10 34-44 24-26 22-48-4-36 2-34-32-28-22-6-46-6-34 28-34 14-30 50-34z" fill="#fff"/><path d="M180 102q8 34-26 38-10 34-44 24-26 22-48-4 60 8 118-58z" fill="#c9dcec"/>'),
  rack: svg(70, 70, '<ellipse cx="35" cy="60" rx="30" ry="8" fill="#0006"/><path d="M33 8h4v50h-4z" fill="#d9b25f"/><circle cx="35" cy="34" r="27" fill="#7d6126"/><circle cx="35" cy="31" r="27" fill="#b23127"/><path d="M35 31L35 4M35 31l23-14M35 31l24 13M35 31v27M35 31L11 44M35 31L12 17" stroke="#f4ead4" stroke-width="5"/><circle cx="35" cy="31" r="7" fill="#d9b25f"/>'),
};
/** Вешалки на арене: клиент обходит, ведущий не проверяет. */
export const RACKS = [[90, 150], [270, 150], [180, 260], [90, 370], [270, 370]];
export const AW = 360, AH = 520;

export function start(type, cv, env) {
  const x = cv.getContext("2d"), W = 360;
  let H = 500, k = 1, raf, prev = performance.now(), T = 0, dead = false, shake = 0;
  const pops = [], bits = [];
  const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; k = cv.width / W; H = cv.height / k; };
  size(); const ro = new ResizeObserver(size); ro.observe(cv);
  let score = env.base || 0;
  const add = (n, px, py, t) => { score = Math.max(0, score + n); env.score(score); pops.push({ x: px, y: py, t: t || (n > 0 ? "+" + n : "" + n), a: 1, c: n > 0 ? "#ffe08a" : "#ff8a78" }); };
  const burst = (px, py, c, n = 10) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 60 + Math.random() * 140; bits.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, a: 1, c }); } };
  const img = (i, cx, cy, w, h, r) => { if (!i.complete || !i.naturalWidth) return; x.save(); x.translate(cx, cy); if (r) x.rotate(r); x.drawImage(i, -w / 2, -h / 2, w, h); x.restore(); };
  const txt = (s, cx, cy, z, c = "#fff", al = "center") => { x.font = `700 ${z}px Oswald,"Arial Narrow",sans-serif`; x.textAlign = al; x.lineWidth = z / 7; x.strokeStyle = "#000a"; x.strokeText(s, cx, cy); x.fillStyle = c; x.fillText(s, cx, cy); };
  const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  const me = face(env.av, env.look);
  const G = { catch: gCatch, tower: gTower, run: gRun, snow: gSnow, bomb: gBomb }[type]();
  const on = (n, f) => { const h = (e) => { e.preventDefault(); if (f) f(...at(e), e); }; cv.addEventListener(n, h, { passive: false }); return () => cv.removeEventListener(n, h); };
  const offs = [on("pointerdown", (a, b, e) => { try { cv.setPointerCapture(e.pointerId); } catch {} G.down?.(a, b); }), on("pointermove", G.move), on("pointerup", G.up), on("pointercancel", G.up), on("touchstart"), on("contextmenu")];
  (function loop(now) {
    if (dead) return; raf = requestAnimationFrame(loop);
    const d = Math.min(0.05, Math.max(0, (now - prev) / 1000 || 0)); prev = now; T += d;
    x.setTransform(k, 0, 0, k, 0, 0); if (shake > 0) { shake -= d; x.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10); }
    G.draw(d);
    for (const b of bits) { b.x += b.vx * d; b.y += b.vy * d; b.vy += 400 * d; b.a -= d * 1.6; x.globalAlpha = Math.max(0, b.a); x.fillStyle = b.c; x.fillRect(b.x - 3, b.y - 3, 6, 6); }
    for (const p of pops) { p.y -= 45 * d; p.a -= d * 1.1; x.globalAlpha = Math.max(0, p.a); txt(p.t, p.x, p.y, 26, p.c); }
    x.globalAlpha = 1;
    for (const l of [bits, pops]) for (let i = l.length; i--; ) if (l[i].a <= 0) l.splice(i, 1);
    if (T < 1.2) txt("Погнали!", W / 2, H / 2, 58, "#ffd766");
  })(prev);
  return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); offs.forEach((f) => f()); };

  function shop(top, bot) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot); x.fillStyle = g; x.fillRect(-20, -20, W + 40, H + 40); }

  /** Ловим вещи, уворачиваемся от бомб. */
  function gCatch() {
    let px = W / 2, to = px, next = 0.8; const L = [], KIND = ["tee", "red", "jean", "hat"];
    return { down: (a) => (to = a), move: (a) => (to = a), draw(d) {
      shop("#5b3a1c", "#23150a"); x.fillStyle = "#7d6126"; x.fillRect(0, 26, W, 7); for (let i = 0; i < 9; i++) img(ART[KIND[i % 4]], 22 + i * 40, 48, 32, 32);
      x.fillStyle = "#130c06"; x.fillRect(-20, H - 26, W + 40, 50);
      px += (to - px) * Math.min(1, d * 16); px = Math.max(30, Math.min(W - 30, px));
      if ((next -= d) < 0) { next = Math.max(0.24, 0.72 - T * 0.012); const r = Math.random(); L.push({ x: 26 + Math.random() * (W - 52), y: 40, v: 150 + T * 5 + Math.random() * 70, r: 0, w: (Math.random() - 0.5) * 5, k: r < 0.23 ? "bomb" : r < 0.3 ? "gold" : KIND[Math.floor(Math.random() * 4)] }); }
      const top = H - 100;
      for (let i = L.length; i--; ) { const o = L[i]; o.y += o.v * d; o.r += o.w * d; const z = o.k === "gold" ? 56 : 44; if (o.k === "gold") { x.fillStyle = "#ffd76633"; x.beginPath(); x.arc(o.x, o.y, 38, 0, 7); x.fill(); } img(ART[o.k], o.x, o.y, z, z, o.r);
        if (o.y > top - 14 && o.y < top + 26 && Math.abs(o.x - px) < 46) { L.splice(i, 1); if (o.k === "bomb") { add(-3, o.x, top); shake = 0.35; burst(o.x, top, "#ff7a3c", 16); env.beep(90, 0.3, "sawtooth"); env.buzz(120); } else { const g = o.k === "gold" ? 5 : 1; add(g, o.x, top); burst(o.x, top, "#ffd766", g * 4); env.beep(g > 1 ? 1100 : 760, 0.09); } } else if (o.y > H + 40) L.splice(i, 1); }
      img(me, px, H - 52, 74, 86); x.fillStyle = "#c58b4a"; x.beginPath(); x.moveTo(px - 46, top); x.lineTo(px + 46, top); x.lineTo(px + 36, top + 30); x.lineTo(px - 36, top + 30); x.fill(); x.fillStyle = "#e0ab68"; x.fillRect(px - 48, top - 4, 96, 8);
      txt(score, W / 2, 104, 44, "#fff");
    } };
  }

  /** Башня из коробок: лишнее отрезается. */
  function gTower() {
    const h = 30, COL = ["#c58b4a", "#b23127", "#dcb558", "#3f5f9c", "#1f6a69", "#8a5a8f"]; let S, cur, cam = 0, fall = [], pause = 0, combo = 0, best = env.base || 0, pt = 0;
    const reset = () => { S = [{ x: 90, w: 180 }]; cur = null; pt = 0; combo = 0; }, spawn = () => { const l = S[S.length - 1], left = S.length % 2; cur = { x: left ? -l.w : W, w: l.w, v: (left ? 1 : -1) * (150 + S.length * 9) }; }; reset(); spawn();
    return { down() { if (pause > 0 || !cur) return; const l = S[S.length - 1], y = H - 60 - S.length * h + cam; let a = Math.max(l.x, cur.x), b = Math.min(l.x + l.w, cur.x + cur.w);
      if (b - a < 4) { fall.push({ ...cur, y, vy: 0, c: COL[S.length % 6] }); cur = null; pause = 0.9; shake = 0.3; env.beep(110, 0.4, "sawtooth"); env.buzz(100); pops.push({ x: W / 2, y: H / 2, t: "Упала! Ещё раз", a: 1.4, c: "#ff8a78" }); return; }
      if (Math.abs(cur.x - l.x) < 6) { a = l.x; b = l.x + l.w; combo++; pt += 2; pops.push({ x: W / 2, y: y - 14, t: combo > 1 ? "Идеально ×" + combo : "Идеально!", a: 1, c: "#ffe08a" }); burst(W / 2, y, "#ffd766", 12); if (combo >= 3) { a = Math.max(20, a - 8); b = Math.min(W - 20, b + 8); } env.beep(600 + combo * 90, 0.15); }
      else { combo = 0; pt += 1; const cut = cur.x < l.x ? { x: cur.x, w: l.x - cur.x } : { x: l.x + l.w, w: cur.x + cur.w - l.x - l.w }; fall.push({ ...cut, y, vy: 0, c: COL[S.length % 6] }); env.beep(360, 0.1); }
      S.push({ x: a, w: b - a }); if (pt > best) { best = pt; score = pt; env.score(pt); } spawn(); },
    draw(d) { shop("#1c3a4a", "#0c161c"); for (let i = 0; i < 26; i++) { x.fillStyle = "#ffffff55"; x.beginPath(); x.arc((i * 97) % W, (i * 71 + T * 26 + cam * 0.4) % H, 1.5 + (i % 3), 0, 7); x.fill(); }
      const want = Math.max(0, S.length * h - H * 0.45); cam += (want - cam) * Math.min(1, d * 5);
      const box = (bx, y, w, c) => { x.fillStyle = c; x.fillRect(bx, y, w, h - 1); x.fillStyle = "#ffffff38"; x.fillRect(bx, y, w, 5); x.fillStyle = "#00000038"; x.fillRect(bx + w * 0.7, y, w * 0.3, h - 1); x.fillStyle = "#f4ead4"; x.fillRect(bx + w / 2 - Math.min(5, w / 6), y, Math.min(10, w / 3), h - 1); };
      x.fillStyle = "#2a1c0d"; x.fillRect(-20, H - 60 + h + cam, W + 40, 400);
      S.forEach((b, i) => box(b.x, H - 60 - i * h + cam, b.w, COL[i % 6]));
      for (const f of fall) { f.vy += 900 * d; f.y += f.vy * d; box(f.x, f.y, f.w, f.c); } fall = fall.filter((f) => f.y < H + 60);
      if (cur) { cur.x += cur.v * d; if (cur.x > W - cur.w * 0.4 && cur.v > 0) cur.v *= -1; if (cur.x < -cur.w * 0.6 && cur.v < 0) cur.v *= -1; box(cur.x, H - 60 - S.length * h + cam, cur.w, COL[S.length % 6]); } else if ((pause -= d) <= 0) { reset(); spawn(); }
      txt(pt, W / 2, 62, 50); txt("Рекорд " + best, W / 2, 90, 20, "#ffe08a"); } };
  }

  /** Бег: тап — прыжок, в воздухе ещё один. */
  function gRun() {
    let y = 0, vy = 0, j = 0, dist = env.base || 0, next = 1.6, hurt = 0, sp = 210, last = 0; const O = [];
    const jump = () => { if (j < 2) { vy = 560 - j * 70; j++; env.beep(420 + j * 160, 0.1); } };
    return { down: jump, draw(d) { const g = H * 0.76;
      sp = hurt > 0 ? 70 : Math.min(440, 210 + T * 6); hurt -= d; dist += (sp * d) / 40;
      shop("#6c2f1c", "#2b130b"); const far = (T * 40) % 120; for (let i = -1; i < 4; i++) { const a = i * 120 - far; x.fillStyle = "#ffffff12"; x.fillRect(a + 10, g - 190, 92, 150); x.fillStyle = "#ffd76626"; x.fillRect(a + 18, g - 180, 76, 100); img(ART[["tee", "gold", "jean", "hat"][(i + 4) % 4]], a + 56, g - 128, 54, 54); }
      x.fillStyle = "#e4c48d"; x.fillRect(-20, g, W + 40, H); const tl = (dist * 40) % 60; x.fillStyle = "#c79f60"; for (let i = -1; i < 8; i++) { x.beginPath(); x.moveTo(i * 60 - tl, g); x.lineTo(i * 60 + 30 - tl, g); x.lineTo(i * 60 - 20 - tl, H); x.lineTo(i * 60 - 60 - tl, H); x.fill(); }
      vy -= 1500 * d; y += vy * d; if (y <= 0) { y = 0; vy = 0; j = 0; }
      if ((next -= d) < 0) { next = 0.75 + Math.random() * 0.9; const c = Math.random() < 0.4; if (c) { for (let i = 0; i < 3; i++) O.push({ x: W + 40 + i * 36, y: 70 + Math.random() * 50, k: "coin" }); next += 0.25; } else { const n = Math.random() < 0.3 ? 2 : 1; for (let i = 0; i < n; i++) O.push({ x: W + 40, y: 22 + i * 42, k: "box" }); } }
      for (let i = O.length; i--; ) { const o = O[i]; o.x -= sp * d; const z = o.k === "coin" ? 28 : 46; img(ART[o.k], o.x, g - o.y, z, z);
        if (Math.abs(o.x - 76) < (o.k === "coin" ? 32 : 30) && Math.abs(y + 36 - o.y) < (o.k === "coin" ? 44 : 46)) { if (o.k === "coin") { dist += 5; O.splice(i, 1); pops.push({ x: 90, y: g - y - 80, t: "+5", a: 1, c: "#ffe08a" }); env.beep(1000, 0.07); continue; } if (hurt < -0.6) { hurt = 0.9; shake = 0.3; env.beep(100, 0.3, "sawtooth"); env.buzz(100); burst(80, g - 30, "#e0ab68", 14); pops.push({ x: 100, y: g - y - 90, t: "Бум!", a: 1, c: "#ff8a78" }); O.splice(i, 1); continue; } }
        if (o.x < -60) O.splice(i, 1); }
      x.fillStyle = "#0004"; x.beginPath(); x.ellipse(76, g + 5, 30 - y * 0.08, 6, 0, 0, 7); x.fill(); if (!(hurt > 0 && Math.floor(T * 14) % 2)) img(me, 76, g - y - 40 + (y ? 0 : Math.abs(Math.sin(T * 14)) * -5), 72, 84, hurt > 0 ? -0.5 : 0.08);
      score = Math.floor(dist); if (score !== last) { last = score; env.score(score); } txt(score + " м", W / 2, 66, 46); txt("Тап — прыжок, два тапа — выше", W / 2, 94, 16, "#ffe9bd"); } };
  }

  /** Снежки: попал в коллегу — у него на экране снег. */
  function gSnow() {
    const C = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ i, up: 0, who: null, t: 0, hit: 0 })), balls = [], splat = []; let next = 0.6;
    const at2 = (c) => [62 + (c.i % 3) * 118, H * 0.3 + Math.floor(c.i / 3) * H * 0.25];
    env.onHit = (names, n) => { for (let i = 0; i < Math.min(3, n); i++) splat.push({ x: 50 + Math.random() * 260, y: H * (0.2 + Math.random() * 0.6), a: 2.6, r: Math.random() * 6 }); pops.push({ x: W / 2, y: H * 0.4, t: names ? "В вас попал: " + names : "В вас попали!", a: 1.6, c: "#fff" }); env.beep(180, 0.2, "sawtooth"); env.buzz(150); shake = 0.2; };
    return { down(a, b) { balls.push({ x: W / 2, y: H, tx: a, ty: b, t: 0 }); env.beep(300, 0.06);
      const c = C.find((c) => { const [cx, cy] = at2(c); return c.who && !c.hit && c.up > 0.35 && Math.abs(a - cx) < 48 && b < cy + 14 && b > cy - 88; }); if (!c) return; c.hit = 0.6; const [cx, cy] = at2(c);
      if (c.who.id === env.id) { env.hit(env.id); score = Math.max(0, score - 1); pops.push({ x: cx, y: cy - 60, t: "Это вы! −1", a: 1.2, c: "#ff8a78" }); env.beep(120, 0.25, "sawtooth"); } else { env.hit(c.who.id); score++; pops.push({ x: cx, y: cy - 60, t: "+1 " + c.who.name, a: 1.1, c: "#ffe08a" }); burst(cx, cy - 36, "#fff", 14); env.beep(850, 0.1); } },
    draw(d) { shop("#27506e", "#dcebf5"); for (let i = 0; i < 36; i++) { x.fillStyle = "#ffffffaa"; x.beginPath(); x.arc((i * 83 + Math.sin(T + i) * 14 + W) % W, (i * 59 + T * (30 + (i % 4) * 14)) % H, 1.5 + (i % 3), 0, 7); x.fill(); }
      if ((next -= d) < 0) { next = Math.max(0.28, 0.75 - T * 0.012); const f = C.filter((c) => !c.who); if (f.length) { const c = f[Math.floor(Math.random() * f.length)], ot = env.players.filter((p) => p.id !== env.id); c.who = Math.random() < 0.14 ? env.players.find((p) => p.id === env.id) : ot[Math.floor(Math.random() * ot.length)]; c.t = Math.max(0.75, 1.7 - T * 0.022); c.up = 0; c.hit = 0; } }
      for (const c of C) { const [cx, cy] = at2(c); if (c.who) { if (c.hit) { c.hit -= d; c.up -= d * 4; if (c.hit <= 0) { c.hit = 0; c.who = null; } } else if ((c.t -= d) > 0) c.up = Math.min(1, c.up + d * 7); else if ((c.up -= d * 6) <= 0) c.who = null; }
        if (c.who && c.up > 0) { x.save(); x.beginPath(); x.rect(cx - 60, cy - 110, 120, 112); x.clip(); img(face(env.av, c.who.look), cx, cy - 40 + (1 - c.up) * 90, 74, 86, c.hit ? 0.3 : 0); x.restore(); }
        x.fillStyle = "#fff"; x.beginPath(); x.ellipse(cx, cy + 16, 54, 26, 0, 0, 7); x.fill(); x.fillStyle = "#b9d0e2"; x.beginPath(); x.ellipse(cx + 8, cy + 25, 44, 15, 0, 0, 7); x.fill(); }
      for (const b of balls) { b.t += d * 6; const q = Math.min(1, b.t); x.fillStyle = "#fff"; x.beginPath(); x.arc(b.x + (b.tx - b.x) * q, b.y + (b.ty - b.y) * q, 15 - q * 6, 0, 7); x.fill(); } while (balls[0]?.t >= 1) { burst(balls[0].tx, balls[0].ty, "#fff", 5); balls.shift(); }
      txt(score, W / 2, 54, 46);
      for (const s of splat) { s.a -= d; x.globalAlpha = Math.min(1, Math.max(0, s.a)); img(ART.snow, s.x, s.y, 210, 210, s.r); x.globalAlpha = 1; } while (splat[0]?.a <= 0) splat.shift(); } };
  }

  /** Общая арена: у кого бомба, тот догоняет. Позиции приходят от ведущего. */
  function gBomb() {
    const ids = env.players.map((p) => p.id), P = {}; let joy = null, A = env.arena, sent = 0, was = null, alive = null, scale = 1, ox = 0;
    const mine = ids.indexOf(env.id), an = (mine / ids.length) * 6.283; const my = { x: AW / 2 + Math.cos(an) * 135, y: AH / 2 + Math.sin(an) * 205 };
    env.onArena = (a) => { A = a; };
    return { down: (a, b) => (joy = { a, b, x: 0, y: 0 }), move: (a, b) => { if (joy) { const dx = a - joy.a, dy = b - joy.b, l = Math.hypot(dx, dy) || 1, m = Math.min(1, l / 38); joy.x = (dx / l) * m; joy.y = (dy / l) * m; } }, up: () => (joy = null),
    draw(d) { shop("#1a130a", "#1a130a"); scale = Math.min(1, H / AH); ox = (W - AW * scale) / 2; x.save(); x.translate(ox, (H - AH * scale) / 2); x.scale(scale, scale);
      for (let i = 0; i < 9; i++) for (let q = 0; q < 13; q++) { x.fillStyle = (i + q) % 2 ? "#6e5226" : "#7b5d2e"; x.fillRect(i * 40, q * 40, 40, 40); } x.strokeStyle = "#dcb558"; x.lineWidth = 6; x.strokeRect(3, 3, AW - 6, AH - 6);
      const hold = A?.bomb, live = A ? A.alive : ids, iAm = live.includes(env.id);
      if (hold && hold !== was) { if (hold === env.id) { env.buzz(200); env.beep(200, 0.25, "sawtooth"); pops.push({ x: W / 2, y: H * 0.35, t: "Бомба у вас! Догоняйте!", a: 1.6, c: "#ff8a78" }); } else if (was === env.id) { env.beep(900, 0.15); pops.push({ x: W / 2, y: H * 0.35, t: "Передали! Убегайте!", a: 1.4, c: "#ffe08a" }); } was = hold; }
      if (alive) for (const id of alive) if (!live.includes(id)) { const p = P[id] || my; burst(p.x, p.y, "#ff7a3c", 40); shake = 0.6; env.beep(60, 0.8, "sawtooth"); env.buzz(400); pops.push({ x: W / 2, y: H * 0.3, t: "БА-БАХ! " + (env.players.find((q) => q.id === id)?.name || ""), a: 2, c: "#ffb52e" }); } alive = live;
      if (iAm && joy) { const v = hold === env.id ? 178 : 150; my.x += joy.x * v * d; my.y += joy.y * v * d; }
      for (const [a, b] of RACKS) { const dx = my.x - a, dy = my.y - b, l = Math.hypot(dx, dy) || 1; if (l < 48) { my.x = a + (dx / l) * 48; my.y = b + (dy / l) * 48; } } my.x = Math.max(24, Math.min(AW - 24, my.x)); my.y = Math.max(28, Math.min(AH - 28, my.y));
      if (iAm && T - sent > 0.13) { sent = T; env.pos(Math.round(my.x), Math.round(my.y)); }
      const list = []; for (const [a, b] of RACKS) list.push([b, () => img(ART.rack, a, b, 66, 66)]);
      for (const id of live) { const s = A?.pos?.[id]; const p = (P[id] ||= { x: s ? s[0] : AW / 2, y: s ? s[1] : AH / 2 }); if (id === env.id) { p.x = my.x; p.y = my.y; } else if (s) { p.x += (s[0] - p.x) * Math.min(1, d * 9); p.y += (s[1] - p.y) * Math.min(1, d * 9); } else continue;
        const q = env.players.find((z) => z.id === id); if (q) list.push([p.y, () => { x.fillStyle = "#0005"; x.beginPath(); x.ellipse(p.x, p.y + 24, 22, 7, 0, 0, 7); x.fill(); if (id === env.id) { x.strokeStyle = "#fff"; x.lineWidth = 3; x.beginPath(); x.ellipse(p.x, p.y + 24, 27, 10, 0, 0, 7); x.stroke(); } if (id === hold) { x.fillStyle = `rgba(255,70,40,${0.25 + 0.25 * Math.sin(T * (8 + 22 * (A.heat || 0)))})`; x.beginPath(); x.arc(p.x, p.y, 40, 0, 7); x.fill(); } img(face(env.av, q.look), p.x, p.y, 50, 58); if (id === hold) img(ART.bomb, p.x, p.y - 44, 38 + Math.sin(T * 14) * 4, 38 + Math.sin(T * 14) * 4); txt(q.name, p.x, p.y + 42, 14); }]); }
      list.sort((a, b) => a[0] - b[0]).forEach((l) => l[1]()); x.restore();
      if (hold && Math.floor(T * (2 + 8 * (A.heat || 0))) !== Math.floor((T - d) * (2 + 8 * (A.heat || 0)))) env.beep(hold === env.id ? 700 : 420, 0.03);
      if (!iAm) txt("Вы взорвались! Болейте за других", W / 2, 34, 20, "#ffe08a"); else if (!joy && T > 1.2 && T < 7) txt("Ведите пальцем по полю", W / 2, H - 24, 20, "#ffe9bd");
      if (joy) { x.fillStyle = "#ffffff26"; x.beginPath(); x.arc(joy.a, joy.b, 44, 0, 7); x.fill(); x.fillStyle = "#ffffff8c"; x.beginPath(); x.arc(joy.a + joy.x * 34, joy.b + joy.y * 34, 19, 0, 7); x.fill(); } } };
  }
}
