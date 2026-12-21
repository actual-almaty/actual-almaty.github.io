/**
 * Связь телефонов без своего сервера. Телефон, создавший игру, ведёт партию (logic.js);
 * остальные шлют ему действия и получают только свой вид. Сообщения идут через открытые
 * MQTT-серверы и зашифрованы ключом из кода игры: чужим виден лишь шифр.
 */
import * as L from "./logic.js?v=3";

const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const HUBS = local ? ["ws://localhost:9001/mqtt"] : ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const te = new TextEncoder(), td = new TextDecoder();
const join = (...a) => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { r.set(x, i); i += x.length; } return r; };
const str = (s) => { const b = te.encode(s); return join([b.length >> 8, b.length & 255], b); };
const packet = (head, body) => { const n = []; let l = body.length; do { n.push((l % 128) | (l > 127 ? 128 : 0)); l = Math.floor(l / 128); } while (l); return join([head], n, body); };

/** Минимальный MQTT 3.1.1: подключение, подписка, отправка без подтверждения. */
class Hub {
  constructor(url, topics, onMsg, onUp) { Object.assign(this, { url, topics, onMsg, onUp, up: false, tries: 0 }); this.open(); }
  open() {
    clearTimeout(this.tm);
    const s = (this.ws = new WebSocket(this.url, "mqtt")); s.binaryType = "arraybuffer";
    let buf = new Uint8Array(0);
    this.tm = setTimeout(() => !this.up && s.close(), 9000);
    s.onopen = () => s.send(packet(0x10, join(str("MQTT"), [4, 2, 0, 50], str("gs" + Array.from(crypto.getRandomValues(new Uint8Array(9)), (x) => (x % 36).toString(36)).join("")))));
    s.onmessage = (e) => {
      if (s !== this.ws) return;
      this.seen = Date.now(); buf = join(buf, new Uint8Array(e.data));
      for (;;) {
        let len = 0, m = 1, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * m; m *= 128; } while (b & 128);
        if (buf.length < i + len) return;
        const t = buf[0] >> 4, q = (buf[0] >> 1) & 3, p = buf.slice(i, i + len); buf = buf.slice(i + len);
        if (t === 2) { if (p[1]) { s.close(); continue; } s.send(packet(0x82, join([0, 1], ...this.topics.map((x) => join(str(x), [0]))))); }
        else if (t === 9) { this.up = true; this.tries = 0; this.onUp(); }
        else if (t === 3) { const n = (p[0] << 8) | p[1]; this.onMsg(td.decode(p.slice(2, 2 + n)), p.slice(2 + n + (q ? 2 : 0))); }
      }
    };
    s.onclose = () => { if (s !== this.ws) return; clearTimeout(this.tm); this.up = false; this.tm = setTimeout(() => this.open(), Math.min(8000, 500 * 2 ** this.tries++)); };
  }
  pub(topic, data) { if (this.up && this.ws.readyState === 1) this.ws.send(packet(0x30, join(str(topic), data))); }
  tick() { if (this.up) { if (Date.now() - this.seen > 45000) this.ws.close(); else if (this.ws.readyState === 1) this.ws.send(new Uint8Array([0xc0, 0])); } }
}

const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
export const isHost = (room) => read("gs:host:" + room) !== null;
export const makeHost = (room) => {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith("gs:host:")) localStorage.removeItem(k); } catch {}
  save("gs:host:" + room, "{}");
};

/** Партия на телефоне ведущего. */
function engine(room, out, cast) {
  let g; try { g = JSON.parse(read("gs:host:" + room)); } catch {}
  if (!g?.s) g = { s: L.setup([]), seq: 1, due: 0 };
  // Счёт сообщений должен расти и после перезагрузки страницы.
  g.seq = Math.max(g.seq, Math.floor(Date.now() / 100));
  const peers = new Set(); let last = Date.now(), slow = 0;
  const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0];
  const view = (pid) => out(pid, { type: "state", seq: g.seq, view: L.viewFor(g.s, pid), left: g.due ? Math.max(0, g.due - Date.now()) : null });
  const all = () => { slow = 0; for (const p of peers) view(p); };
  const calm = () => Date.now() + 300;
  const apply = (pid, a) => {
    const n = g.s.n; g.s = L.applyAction(g.s, pid, { ...a, rnd: rnd() }); g.seq++;
    if (g.s.n !== n) g.due = g.s.dur ? Date.now() + g.s.dur : 0;
    save("gs:host:" + room, JSON.stringify(g));
    if (["tap", "sc", "hit"].includes(a.t) && g.s.n === n) slow = slow || calm(); else if (!(["pass", "boom"].includes(a.t) && g.s.n === n)) all();
  };
  setInterval(() => {
    const now = Date.now(), gap = now - last; last = now;
    if (g.due && gap > 3000) { g.due += gap; all(); } // телефон спал: время стояло
    if (g.due && now >= g.due) apply("", { t: "tick" });
    if (slow && now >= slow) all();
    if (g.s.ph === "bomb") arena(now, gap); else A = null;
  }, 120);
  // Салки с бомбой: игроки шлют координаты, касания и взрывы считает ведущий.
  let A = null;
  function arena(now, gap) {
    const rd = g.s.rd;
    if (!A || A.n !== g.s.n) A = { n: g.s.n, pos: {}, free: now + 2500, prev: null, back: 0, boom: 0, len: 0 };
    if (!A.boom) { A.len = 13000 + (rnd() % 9000); A.boom = now + A.len + 2500; }
    if (gap > 1500) { A.boom += gap; A.free = now + 800; }
    const b = A.pos[rd.bomb];
    if (now >= A.boom) { apply("", { t: "boom" }); A.boom = 0; A.free = now + 2500; A.prev = null; if (g.s.ph !== "bomb") return; }
    else if (b && now > A.free) for (const id of rd.alive) { const p = A.pos[id]; if (id === rd.bomb || !p || (id === A.prev && now < A.back) || Math.hypot(p[0] - b[0], p[1] - b[1]) > 50) continue; A.prev = rd.bomb; A.back = now + 2200; A.free = now + 900; apply("", { t: "pass", to: id }); break; }
    const q = g.s.rd; cast({ n: g.s.n, pos: A.pos, bomb: q.bomb, alive: q.alive, heat: A.boom ? Math.max(0, Math.min(1, 1 - (A.boom - now) / A.len)) : 0 });
  }
  return {
    get seq() { return g.seq; },
    in(pid, m) {
      if (typeof pid !== "string" || !pid || pid.length > 64 || !m) return;
      if (m.type === "join") { if (peers.size > 40 && !peers.has(pid)) return; peers.add(pid); return view(pid); }
      if (m.type === "pos") { if (A && g.s.rd?.alive?.includes(pid) && Number.isFinite(m.x) && Number.isFinite(m.y)) A.pos[pid] = [Math.max(0, Math.min(360, m.x)), Math.max(0, Math.min(520, m.y))]; return; }
      if (m.type !== "action") return;
      peers.add(pid);
      const v = L.validateAction(g.s, pid, m.action);
      if (!v.ok) { out(pid, { type: "error", error: v.error }); if (v.error === "late") view(pid); return; }
      apply(pid, m.action);
    },
  };
}

export async function connect(room, pid, onMsg, onLink) {
  const raw = await crypto.subtle.importKey("raw", te.encode(room), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: te.encode("zolotoy-kostyum-1"), iterations: 250000 }, raw, 384));
  const key = await crypto.subtle.importKey("raw", bits.slice(0, 32), "AES-GCM", false, ["encrypt", "decrypt"]);
  const base = "zk1/" + Array.from(bits.slice(32), (x) => x.toString(16).padStart(2, "0")).join("");
  const host = isHost(room), seen = new Set(), hubs = [];
  const T = { up: base + "/u", me: base + "/d/" + pid, all: base + "/a" };
  const post = async (topic, obj) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(JSON.stringify(obj))));
    hubs.forEach((h) => h.pub(topic, join(iv, c)));
  };
  let seq = 0, alive = 0, eng = null;
  const got = (m) => { alive = Date.now(); if (m.type === "state") { if (m.seq < seq) return; seq = m.seq; } onMsg(m); };
  const send = (m) => (eng ? eng.in(pid, m) : post(T.up, { pid, m }));
  const incoming = async (topic, data) => {
    const id = data.slice(0, 12).join(); if (seen.has(id)) return; seen.add(id); if (seen.size > 3000) seen.delete(seen.values().next().value);
    let m; try { m = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: data.slice(0, 12) }, key, data.slice(12)))); } catch { return; }
    if (topic === T.up) { if (eng) eng.in(m.pid, m.m); }
    else if (topic === T.me) got(m);
    else if (topic === T.all) { if (!alive || m.seq > seq) send({ type: "join" }); alive = Date.now(); if (m.arena) onMsg({ type: "arena", ...m.arena }); }
  };
  if (host) eng = engine(room, (to, m) => (to === pid ? got(m) : post(base + "/d/" + to, m)), (a) => { onMsg({ type: "arena", ...a }); post(T.all, { seq: eng.seq, arena: a }); });
  HUBS.forEach((u) => hubs.push(new Hub(u, host ? [T.up] : [T.me, T.all], incoming, () => (eng ? post(T.all, { seq: eng.seq }) : send({ type: "join" })))));
  if (host) send({ type: "join" });
  setInterval(() => { if (eng) post(T.all, { seq: eng.seq }); }, 2500);
  setInterval(() => { if (!eng && Date.now() - alive > 6000) send({ type: "join" }); onLink(eng ? (hubs.some((h) => h.up) ? "ok" : "net") : !hubs.some((h) => h.up) ? "net" : Date.now() - alive > 9000 ? "host" : "ok"); }, 2000);
  setInterval(() => hubs.forEach((h) => h.tick()), 20000);
  return { host, send, wake: () => { hubs.forEach((h) => { if (!h.up || h.ws.readyState > 1) { h.tries = 0; h.open(); } }); send({ type: "join" }); } };
}
