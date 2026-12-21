import { start as arcade } from "./arcade.js?v=3";
import { connect as dial, isHost, makeHost } from "./net.js?v=3";
const $ = (q) => document.querySelector(q), app = $("#app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const U = new URLSearchParams(location.search);
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", tidy = (t) => t.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
const room = tidy(U.get("room") || ""), tv = U.has("tv");
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
if (tv) document.body.classList.add("tv");
const mem = Math.random().toString(36).slice(2) + Date.now().toString(36);
let pid = store.get("gs:id") || mem;
store.set("gs:id", pid);
if (tv) pid = "tv-" + mem;
let look = Number(store.get("gs:look") ?? Math.floor(Math.random() * 12)) % 12;

// ── персонажи ──
const COL = ["#27435f", "#7c2b2b", "#3e4a3a", "#5b3b68", "#8a5a2b", "#30302f", "#1f6a69", "#a2476a", "#4b5a8c", "#6e6a5c", "#a34a1f", "#2c5638"];
const SKIN = ["#eac09a", "#d9a679", "#f0cfae", "#c48f63"];
function av(l, gold) {
  const c = gold ? "#e3b94f" : COL[l], d = gold ? "#a67a22" : "#0006", sk = SKIN[l % 4], hair = ["#1d1512", "#3a2417", "#0f0f12"][l % 3];
  const hat = [
    `<path d="M27 40q-2-27 23-27t23 27l-4-10q-20-8-38 0z" fill="${hair}"/>`,
    `<path d="M25 34q0-22 25-22t25 22l-4 2H29z" fill="#6d4a2c"/><path d="M23 30h54v12H67v14l-7-3V41H40v12l-7 3V42H23z" fill="#cdb291"/>`,
    `<path d="M27 34q0-22 23-22t23 22z" fill="${gold ? "#b23127" : "#c79a37"}"/><path d="M27 32h54q4 0 2 5H27z" fill="#17120a"/>`,
    `<path d="M31 32V8h38v24z" fill="#15120e"/><path d="M31 25h38v6H31z" fill="#b23127"/><path d="M22 31h56v5H22z" fill="#15120e"/>`,
    `<path d="M27 38q-3-26 23-26t23 26l-6-14q-9 6-34 0z" fill="${hair}"/><path d="M25 42q0-32 25-32t25 32" fill="none" stroke="#f4ead4" stroke-width="4"/><rect x="20" y="38" width="10" height="16" rx="5" fill="#b23127"/><rect x="70" y="38" width="10" height="16" rx="5" fill="#b23127"/>`,
    `<path d="M26 36q0-26 24-26t24 26z" fill="#b23127"/><rect x="24" y="31" width="52" height="9" rx="4" fill="#f4ead4"/><circle cx="50" cy="9" r="6" fill="#f4ead4"/>`,
  ][l % 6];
  const eye = l % 5 === 4 ? `<path d="M33 41h14v8q-7 5-14 0zM53 41h14v8q-7 5-14 0zM47 43h6" fill="#111" stroke="#111" stroke-width="2"/>` : `<circle cx="41" cy="45" r="3.2" fill="#17120a"/><circle cx="59" cy="45" r="3.2" fill="#17120a"/>`;
  const mouth = ["M41 56q9 8 18 0", "M42 57h15", "M41 55q9 12 18 0z", "M43 58q8-5 15 1"][l % 4];
  const beard = l % 4 === 1 ? `<path d="M30 50q2 22 20 22t20-22q-6 4-20 2-14 2-20-2z" fill="${hair}"/>` : "";
  return `<svg class="av" viewBox="0 0 100 116" aria-hidden="true"><path d="M8 116q0-34 26-38l16 8 16-8q26 4 26 38z" fill="${c}"/><path d="M66 78q26 4 26 38H72z" fill="${d}" opacity=".45"/><path d="M38 76l12 32 12-32-12 9z" fill="#fff"/><path d="M47 86h6l3 20-6 8-6-8z" fill="${gold ? "#17120a" : "#b23127"}"/><path d="M34 78l-6 14 9 3 13 21-14-39zM66 78l6 14-9 3-13 21 14-39z" fill="${c}" stroke="${d}" stroke-width="1.5"/><path d="M43 64h14v14l-7 8-7-8z" fill="${sk}"/><path d="M43 69q8 6 14 0v5q-7 6-14 0z" fill="#0003"/><ellipse cx="50" cy="46" rx="21" ry="25" fill="${sk}"/>${beard}${eye}<path d="${mouth}" fill="${l % 4 === 2 ? "#7d2018" : "none"}" stroke="#5a2a1c" stroke-width="2.4" stroke-linecap="round"/>${hat}</svg>`;
}

// ── звук, конфетти, подсказки ──
let ac;
function beep(f, d = 0.12, type = "triangle", v = 0.12) {
  try {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
  } catch {}
}
const tune = (a) => a.forEach((f, i) => setTimeout(() => beep(f, 0.22), i * 110));
let lock;
async function awake() { try { if (document.visibilityState === "visible" && (!lock || lock.released)) lock = await navigator.wakeLock.request("screen"); } catch {} }
addEventListener("pointerdown", () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {} awake(); }, true);
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
function confetti() {
  if (calm) return;
  const c = $("#fx"), x = c.getContext("2d"), W = (c.width = innerWidth), H = (c.height = innerHeight), t0 = Date.now();
  const P = Array.from({ length: 150 }, () => ({ x: Math.random() * W, y: -Math.random() * H, v: 3 + Math.random() * 4, a: Math.random() * 6, c: ["#dcb558", "#f4ead4", "#b23127", "#f3d88e"][Math.floor(Math.random() * 4)] }));
  (function f() {
    x.clearRect(0, 0, W, H);
    if (Date.now() - t0 > 6000) return;
    for (const p of P) { p.y += p.v; p.a += 0.1; x.save(); x.translate(p.x + Math.sin(p.a) * 12, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-5, -3, 11, 6); x.restore(); }
    requestAnimationFrame(f);
  })();
}
let tt;
function toast(m) { $("#toast").textContent = m; $("#toast").classList.add("on"); clearTimeout(tt); tt = setTimeout(() => $("#toast").classList.remove("on"), 2600); }

// ── сеть ──
let net = null, V = null, end = 0, key = "", linkState = "ok", since = Date.now();
let stopGame = null, env = null, mySc = 0;
function onMsg(m) {
  if (m.type === "arena") { if (V?.n === m.n && env) { env.arena = m; env.onArena?.(m); } return; }
  if (m.type === "error") { if (m.error !== "late") toast(m.error); if (V && V.ph !== "race") { key = ""; render(); } return; }
  if (m.type !== "state" || !m.view) return;
  V = m.view; end = m.left == null || !V.dur ? 0 : Date.now() + m.left; render();
}
function onLink(s) {
  linkState = s; const w = $("#warn");
  w.hidden = s === "ok" || Date.now() - since < 8000;
  w.textContent = s === "net" ? "Нет интернета, подключаюсь снова…" : V ? "Телефон ведущего не отвечает. Пусть откроет игру на экране" : "Игра не найдена. Проверьте код и пусть ведущий откроет игру";
}
async function connect() {
  try { net = await dial(room, pid, onMsg, onLink); } catch { app.innerHTML = '<p class="c">Этот браузер слишком старый. Откройте ссылку в Safari или Chrome.</p>'; return; }
  if (net.host) awake();
}
const act = (a) => net?.send({ type: "action", action: { n: V?.n, ...a } });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { awake(); net?.wake(); } });

// ── экраны ──
const P = (id) => V.players.find((p) => p.id === id) || { name: "Гость", look: 0, score: 0 };
const nm = (id) => esc(P(id).name);
const crew = (ids, done, extra) => `<div class="crew">${ids.map((id) => `<div class="pp ${done?.includes(id) ? "ok" : ""}">${av(P(id).look)}${nm(id)}${extra ? extra(id) : ""}</div>`).join("")}</div>`;
const NAMES = { catch: "Лови вещи", snow: "Снежки", tower: "Башня из коробок", run: "Беги, продавец!", bomb: "Салки с бомбой", most: "Кто из нас", quiz: "Викторина", spy: "Обманщик", joke: "Смешной ответ", truth: "Правда о герое", race: "Гонка за костюмом" };
const RULE = {
  catch: "Водите пальцем и ловите одежду. Золотой костюм стоит 5 очков. Бомбы не ловите: минус 3!",
  snow: "Из сугробов выглядывают ваши коллеги. Кидайте снежки тапом! Попали — у них снег на весь экран. В себя не бейте.",
  tower: "Тапайте, когда коробка точно над башней. Мимо — лишнее отрежет. Чья башня выше?",
  run: "Тап — прыжок, второй тап в воздухе — ещё выше. Перепрыгивайте коробки и собирайте монеты.",
  bomb: "Все на одной арене! У кого бомба, тот догоняет и касается другого. Кто с бомбой на взрыве, тот вылетает.",
  most: "Выберите того, о ком этот вопрос. Угадайте, за кого проголосует большинство!",
  quiz: "Вопрос о моде и стиле. Отвечайте верно и быстрее остальных.",
  spy: "Все отвечают на один вопрос. Но одному тайно достался другой! Прочитайте ответы, поспорьте вслух и найдите обманщика.",
  joke: "Ответьте как можно смешнее. Ответы без имён, все голосуют за лучший.",
  truth: "Герой раунда пишет правду о себе, остальные придумывают правдоподобную ложь. Потом все ищут правду.",
  race: "Первый у манекена забирает очки. Жмите на кнопку как можно быстрее!",
};
const TOP = "Первым трём +4, +3, +2, остальным +1";
const PAY = { catch: TOP, snow: TOP, tower: TOP, run: TOP, bomb: TOP, most: "Совпали с большинством +2. Избранному +1", quiz: "Верный ответ +2, самому быстрому ещё +1", spy: "Нашли обманщика +2. Не поймали его — ему +3", joke: "+1 за каждый голос, лучшему ещё +1", truth: "Угадали правду +2. Поверили вашей лжи — вам +1", race: TOP };
const top = () => `<div class="top"><b>${V.last ? "Финальный раунд ×2" : `Раунд ${V.r + 1} из ${V.total}`}</b><span>${V.me ? `${nm(pid)}: ${P(pid).score}` : "Вы смотрите"}</span></div><div class="bar"><i></i></div>`;
const wait = (t, ids, done) => `<p class="c mut">${t}</p><div id="dyn">${crew(ids, done)}</div>`;
const readyBtn = (t) => V.in && V.me ? (V.ready.includes(pid) ? `<p class="c mut">Ждём остальных</p>` : `<button data-a="ready">${t}</button>`) + `<p class="c mut" id="dyn">${rd()}</p>` : "";
const rd = () => `Готовы ${V.ready.length} из ${V.who.length}`;
const link = () => `${location.origin}${location.pathname}?room=${room}`;

function landing() {
  app.innerHTML = `<div class="c in"><svg viewBox="0 0 360 300" class="av" style="max-width:440px;margin:auto" aria-hidden="true"><path d="M20 300V46q160-62 320 0v254z" fill="#120e08"/><path d="M34 300V56q146-52 292 0v244z" fill="#3b2c10"/><path d="M148 30h64l74 270H74z" fill="#dcb558" opacity=".22"/><path d="M156 30h48l46 270H110z" fill="#f3d88e" opacity=".2"/><ellipse cx="180" cy="284" rx="104" ry="13" fill="#0d0b08"/><ellipse cx="180" cy="278" rx="104" ry="13" fill="#7d6126"/><path d="M174 210h12v66h-12z" fill="#17120a"/><path d="M96 232q-4-100 48-116l36 18 36-18q52 16 48 116l-22 4-4-60-4 78H126l-4-78-4 60z" fill="#e3b94f"/><path d="M216 116q52 16 48 116l-22 4-4-60-4 78h-34q30-60 16-138z" fill="#a67a22" opacity=".6"/><path d="M152 112l28 74 28-74-28 20z" fill="#fff"/><path d="M174 134h12l5 40-11 16-11-16z" fill="#17120a"/><path d="M144 114l-14 32 20 6 30 74-32-112zM216 114l14 32-20 6-30 74 32-112z" fill="#f3d88e" stroke="#a67a22" stroke-width="2"/><circle cx="180" cy="236" r="4" fill="#17120a"/><path d="M166 84h28v30l-14 16-14-16z" fill="#d8c7a4"/><ellipse cx="180" cy="66" rx="27" ry="33" fill="#f4ead4"/><path d="M194 38q24 28 0 57-8 5-14 4 24-28 14-61z" fill="#c9b78f"/><path d="M82 96l5 12 12 4-12 4-5 12-5-12-12-4 12-4zM290 150l4 9 9 3-9 3-4 9-4-9-9-3 9-3z" fill="#fff6d8"/></svg>
  <h1>Золотой костюм</h1><p class="mut" style="margin-top:8px">Кидайтесь снежками, передавайте бомбу, стройте башни. Костюм достанется одному. От 3 до 12 игроков, каждый со своего телефона.</p></div>
  <button data-a="new">Создать игру</button><form id="jf" class="st"><input id="code" autocapitalize="characters" autocorrect="off" spellcheck="false" autocomplete="off" maxlength="8" placeholder="Код игры" aria-label="Код игры"><button class="q">Войти по коду</button></form>`;
}
const joinForm = () => `<h1>Кто вы?</h1><form id="nf" class="st"><input id="name" maxlength="14" autocomplete="off" placeholder="Ваше имя" aria-label="Ваше имя" value="${esc(store.get("gs:name") || "")}"><p class="mut">Ваш персонаж</p><div class="looks">${COL.map((_, i) => `<button type="button" data-a="look" data-v="${i}" class="${i === look ? "on" : ""}" aria-label="Персонаж ${i + 1}">${av(i)}</button>`).join("")}</div><button>Войти в игру</button></form>${V.players.length ? `<p class="mut">Уже здесь: ${V.players.map((p) => esc(p.name)).join(", ")}</p>` : ""}`;

function lobby() {
  let qr = "";
  try { const q = qrcode(0, "M"); q.addData(link()); q.make(); qr = `<div class="qr">${q.createSvgTag({ scalable: true, margin: 0 })}</div>`; } catch {}
  return `${isHost(room) ? `<div class="red"><b>Вы ведёте игру.</b> Не закрывайте эту страницу и не блокируйте телефон</div>` : ""}<p class="c mut">Код игры</p><div class="code">${esc(room)}</div>${qr}<button class="q" data-a="share">Отправить ссылку друзьям</button>
  <h2>Игроки: ${V.players.length}</h2>${crew(V.players.map((p) => p.id), null, (id) => id !== pid && V.me ? `<button data-a="kick" data-v="${esc(id)}" aria-label="Убрать: ${nm(id)}">×</button>` : "")}
  ${V.me ? `<div class="seg">${[[1, "Игры"], [2, "Игры и вопросы"], [3, "Вопросы"]].map(([n, t]) => `<button class="q ${V.len === n ? "on" : ""}" data-a="len" data-v="${n}">${t}</button>`).join("")}</div><button data-a="start" ${V.players.length < 3 ? "disabled" : ""}>${V.players.length < 3 ? "Нужно минимум 3 игрока" : "Все в сборе, начинаем"}</button>` : ""}`;
}
const intro = () => `<div class="sp"></div><div class="c st in"><h1>${NAMES[V.type]}</h1><p>${RULE[V.type]}</p><div class="card">${V.hero ? `<div style="width:120px;margin:auto">${av(P(V.hero).look)}</div><small>Герой раунда</small><div class="b">${nm(V.hero)}</div>` : `<div class="b" style="font-size:22px">${PAY[V.type]}</div>`}</div>${V.last ? "<p><b>Последний раунд: все очки умножаются на два</b></p>" : ""}</div><div class="sp"></div>`;
function write() {
  const hero = V.hero === pid, t = V.type === "truth" ? (hero ? "Вы герой раунда. Напишите правду" : `Вопрос достался игроку ${nm(V.hero)}. Придумайте ложь, в которую поверят`) : V.type === "joke" ? "Ответьте смешно" : "Ответьте честно. Свой вопрос вслух не читайте";
  const card = V.q ? `<div class="card in"><small>${t}</small><div class="b">${esc(V.q)}</div></div>` : "";
  if (!V.in || V.mine) return card + (V.mine ? `<p class="c">Ваш ответ: <b>${esc(V.mine)}</b></p>` : "") + wait("Пишут ответы", V.who, V.done);
  return card + `<form id="af" class="st"><textarea id="ans" maxlength="90" placeholder="Ваш ответ" aria-label="Ваш ответ"></textarea><button>Готово</button></form><div id="dyn">${crew(V.who, V.done)}</div>`;
}
const spyNote = () => V.spy ? `<div class="red"><b>Обманщик — вы!</b><br>Вам достался вопрос «${esc(V.q2)}». Выкручивайтесь и не выдайте себя</div>` : "";
const talk = () => `${spyNote()}<div class="card"><small>Настоящий вопрос</small><div class="b">${esc(V.q)}</div></div><div class="st">${V.ans.map((a) => `<div class="li">${av(P(a.id).look)}<span><small>${nm(a.id)}</small>${a.txt ? esc(a.txt) : "<i>промолчал</i>"}</span></div>`).join("")}</div><p class="c">Чей ответ подозрительный? Спорьте вслух!</p>${readyBtn("Мы готовы голосовать")}`;
function vote() {
  const did = V.vote !== null, off = !V.can || did, need = `<p class="c mut" id="dyn">${vd()}</p>`;
  const card = `<div class="card"><small>${V.type === "spy" ? "Кто обманщик?" : V.type === "joke" ? "Какой ответ смешнее?" : V.type === "most" ? "Голосуйте тайно" : V.type === "quiz" ? "Что верно?" : `Где правда? Герой: ${nm(V.hero)}`}</small><div class="b">${esc(V.q)}</div></div>`;
  if (V.type === "most") return card + `<div class="st">${V.who.map((id) => `<button class="li ${V.vote === id ? "sel" : ""}" data-a="vote" data-s="${esc(id)}" ${off ? "disabled" : ""}>${av(P(id).look)}<span>${nm(id)}${id === pid ? " (вы)" : ""}</span></button>`).join("")}</div>` + need;
  if (V.type === "spy") return spyNote() + card + `<div class="st">${V.ans.filter((a) => a.id !== pid).map((a) => `<button class="li ${V.vote === a.id ? "sel" : ""}" data-a="vote" data-s="${esc(a.id)}" ${off ? "disabled" : ""}>${av(P(a.id).look)}<span><small>${nm(a.id)}</small>${esc(a.txt || "промолчал")}</span></button>`).join("")}</div>` + need;
  return card + `<div class="st">${V.opts.map((o, i) => `<button class="op ${V.vote === i ? "sel" : ""}" data-a="vote" data-v="${i}" ${off || o.own ? "disabled" : ""}>${esc(o.txt)}${o.own && V.hero !== pid ? " (ваш)" : ""}</button>`).join("")}</div>` + (V.hero === pid ? `<p class="c">Сделайте лицо кирпичом: сейчас ищут вашу правду</p>` : "") + need;
}
const vd = () => `Проголосовали ${V.done.length} из ${V.need}`;
let taps = 0;
const strip = () => [...V.who].sort((a, b) => (V.tap[b] || 0) - (V.tap[a] || 0)).map((id) => `<span class="${id === pid ? "sel" : ""}">${av(P(id).look)}<b>${V.tap[id] || 0}</b></span>`).join("");
const play = () => `<div class="strip" id="dyn">${strip()}</div>${V.in && V.me ? `<canvas id="cv" aria-label="Игровое поле"></canvas>` : `<p class="c">Идёт игра, болейте за друзей!</p>`}`;
const bomb = () => `<canvas id="cv" aria-label="Арена"></canvas>`;
function startGame() {
  mySc = V.tap?.[pid] || 0;
  env = { av, look: P(pid).look, id: pid, base: mySc, players: V.players.filter((p) => V.who.includes(p.id)), arena: null, score: (n) => (mySc = n), hit: (id) => act({ t: "hit", id }), pos: (x, y) => net?.send({ type: "pos", x, y }), beep: (f, d, t) => beep(f, d, t, t ? 0.06 : 0.12), buzz: (n) => { try { navigator.vibrate?.(n); } catch {} } };
  env.wasHits = V.hits || 0;
  stopGame = arcade(V.type, $("#cv"), env);
}
setInterval(() => { if (V?.ph === "play" && V.type !== "snow" && env && mySc !== (V.tap[pid] || 0)) act({ t: "sc", c: mySc }); }, 500);
function race() { return `<div id="dyn" class="st">${tracks()}</div>${V.in ? `<button class="tap" id="tap">Жми!</button>` : ""}`; }
const tracks = () => V.who.map((id) => { const v = Math.min(100, V.tap[id] || 0); return `<div class="tr" data-t="${esc(id)}"><i style="width:${v}%"></i><div style="left:calc(${v / 100} * (100% - 38px))">${av(P(id).look)}</div><span>${nm(id)}</span></div>`; }).join("");
const plus = (id) => V.rd.gain[id] ? `+${V.rd.gain[id]}` : "0";
function result() {
  const r = V.rd, whoV = (v) => Object.keys(r.votes).filter((k) => r.votes[k] === v).map(nm).join(", ");
  let h = "";
  if (r.type === "spy") h = `<div class="c st in"><h1>${r.caught ? "Обманщик пойман!" : "Обманщик всех провёл!"}</h1><div style="width:170px;margin:auto">${av(P(r.spy).look)}</div><h2>${nm(r.spy)}</h2></div><div class="card"><small>Секретный вопрос был</small><div class="b">${esc(r.q2)}</div></div>` + list(r.who.filter((id) => id !== r.spy || r.gain[id]), (id) => id === r.spy ? "Обманщик" : r.votes[id] ? `Голос: ${nm(r.votes[id])}` : "Не голосовал");
  else if (r.type === "most") h = `<div class="c st in"><p>${esc(r.q)}</p><h1>${r.stars.length ? r.stars.map(nm).join(" и ") : "Никто не проголосовал"}</h1>${r.stars.length ? `<div style="width:170px;margin:auto">${av(P(r.stars[0]).look)}</div>` : ""}</div>` + list(r.who, (id) => r.votes[id] ? `Голос: ${nm(r.votes[id])}` : "Не голосовал");
  else if (r.type === "quiz") h = `<div class="card in"><small>${esc(r.q)}</small><div class="b">${esc(r.opts.find((o) => o.ok).txt)}</div></div>` + list(r.who, (id) => r.votes[id] === undefined ? "Не ответил" : `${r.opts[r.votes[id]].ok ? "Верно" : "Мимо"}: ${esc(r.opts[r.votes[id]].txt)}${r.first === id ? ". Быстрее всех!" : ""}`);
  else if (["race", "catch", "snow", "tower", "run", "bomb"].includes(r.type)) {
    const unit = { race: "из 100", catch: "очков за вещи", snow: "попаданий", tower: "высота башни", run: "метров" }[r.type], w = r.rank[0];
    h = `<div class="c st in"><h1>${w ? `${NAMES[r.type]}: победа, ${nm(w)}!` : "Никто не играл"}</h1>${w ? `<div class="sway" style="width:150px;margin:auto">${av(P(w).look, true)}</div>` : ""}</div>` + list([...r.rank, ...r.who.filter((i) => !r.rank.includes(i))], (id) => r.type === "bomb" ? (id === w ? "Уцелел" : `Место: ${r.rank.indexOf(id) + 1}`) : `${r.tap[id] || 0} ${unit}`);
  }
  else {
    h = `<div class="card"><small>${r.type === "truth" ? `Герой: ${nm(r.hero)}` : "Вопрос"}</small><div class="b">${esc(r.q)}</div></div>`;
    if (!r.opts.length) h += r.type === "truth" ? (r.ans[r.hero] ? `<p class="c">Правда: <b>${esc(r.ans[r.hero])}</b><br>Обмануть никто не сумел.</p>` : `<p class="c">Герой промолчал. Правду мы не узнаем!</p>`) : `<p class="c">Ответов не хватило, раунд без победителя.</p>`;
    h += `<div class="st">${r.opts.map((o, i) => ({ ...o, i, c: Object.values(r.votes).filter((v) => v === i).length })).sort((a, b) => (r.type === "truth" ? (b.id === r.hero) - (a.id === r.hero) : 0) || b.c - a.c).map((o) => `<div class="li in ${r.type === "truth" && o.id === r.hero ? "sel" : ""}">${av(P(o.id).look)}<span><b>${esc(o.txt)}</b><small>${r.type === "truth" ? (o.id === r.hero ? "Это правда!" : `Придумал: ${nm(o.id)}`) : nm(o.id)}${o.c ? `. Голоса: ${whoV(o.i)}` : ""}</small></span>${r.type === "joke" ? `<span class="num">${plus(o.id)}</span>` : ""}</div>`).join("")}</div>`;
    if (r.lucky?.length) h += `<p class="c">Правду слово в слово написали: ${r.lucky.map(nm).join(", ")} (+2)</p>`;
    if (V.in) h += `<p class="c">Ваши очки за раунд: <b>${plus(pid)}</b></p>`;
  }
  return h + readyBtn("Дальше");
}
const list = (ids, f) => `<div class="st">${ids.map((id) => `<div class="li">${av(P(id).look)}<span>${nm(id)}<small>${f(id)}</small></span><span class="num">${plus(id)}</span></div>`).join("")}</div>`;
const rank = () => [...V.players].sort((a, b) => b.score - a.score);
const score = () => `<h1 class="c">Кто ближе к костюму</h1><div class="st">${rank().map((p, i) => `<div class="li in" style="animation-delay:${i * 70}ms">${av(p.look, i === 0 && p.score > 0)}<span>${esc(p.name)}${p.id === pid ? " (вы)" : ""}</span><span class="num">${p.score}</span></div>`).join("")}</div>${readyBtn("Следующий раунд")}`;
function final() {
  const r = rank(), best = r[0].score, tie = r.filter((p) => p.score === best).length > 1, col = (p) => p ? `<div><div class="${p.score === best ? "sway" : ""}">${av(p.look, p.score === best)}</div><p><b>${esc(p.name)}</b><br>${p.score}</p></div>` : "<div></div>";
  return `<div class="c"><h1>${tie ? "Костюм делят!" : `Костюм забирает ${esc(r[0].name)}!`}</h1></div><div class="pod">${col(r[1])}${col(r[0])}${col(r[2])}</div><h2>Титулы вечера</h2><div class="st">${r.map((p) => `<div class="li">${av(p.look, p.score === best)}<span>${esc(p.name)}<small>${esc(V.titles[p.id] || "")}</small></span><span class="num">${p.score}</span></div>`).join("")}</div>${V.me ? `<button data-a="again">Сыграть ещё</button>` : ""}`;
}

function render() {
  if (!V) return;
  const form = !V.me && !tv, k = [V.n, V.ph, form, V.me, V.mine, V.vote, V.ready.includes(pid), V.ph === "lobby" ? JSON.stringify([V.players, V.len]) : form ? V.players.length : ""].join("|");
  if (k === key) {
    const d = $("#dyn");
    if (V.ph === "play" && d) { d.innerHTML = strip(); if (env && V.hits > env.wasHits) { env.onHit?.(V.by ? P(V.by).name : "", V.hits - env.wasHits); env.wasHits = V.hits; } }
    else if (V.ph === "race" && d) V.who.forEach((id) => { const e = d.querySelector(`[data-t="${CSS.escape(id)}"]`), v = Math.min(100, V.tap[id] || 0); e.children[0].style.width = v + "%"; e.children[1].style.left = `calc(${v / 100} * (100% - 38px))`; });
    else if (d) V.ph === "write" ? (d.innerHTML = crew(V.who, V.done)) : (d.textContent = V.ph === "vote" ? vd() : rd());
    return;
  }
  const newPh = key.split("|").slice(0, 2).join() !== [V.n, V.ph].join(), nameWas = $("#name")?.value;
  key = k;
  if (form) { app.innerHTML = joinForm(); if (nameWas != null) $("#name").value = nameWas; return; }
  if (newPh && V.ph === "race") taps = 0;
  if (stopGame) { stopGame(); stopGame = env = null; }
  document.body.classList.toggle("play", V.ph === "play" || V.ph === "bomb");
  app.innerHTML = (V.ph === "lobby" || V.ph === "final" ? "" : top()) + { lobby, intro, write, talk, vote, race, play, bomb, result, score, final }[V.ph]();
  if ($("#cv")) startGame();
  bar();
  if (!newPh) return;
  scrollTo(0, 0);
  try { if (["intro", "vote"].includes(V.ph)) navigator.vibrate?.(80); } catch {}
  if (V.ph === "intro") tune([392, 523, 659]);
  if (V.ph === "vote") tune([659, 523]);
  if (V.ph === "result") tune(V.rd.type === "spy" && !V.rd.caught ? [330, 262, 196] : [523, 659, 784]);
  if (V.ph === "result" && V.rd.gain[pid] || V.ph === "final") confetti();
  if (V.ph === "final") tune([523, 523, 659, 784, 1047]);
}
let lastSec = 0;
function bar() {
  const b = $(".bar"); if (!b || !end) return;
  const l = Math.max(0, end - Date.now()), s = Math.ceil(l / 1000);
  b.firstChild.style.transform = `scaleX(${l / V.dur})`;
  b.classList.toggle("hot", s <= 10);
  if (s !== lastSec) { lastSec = s; if (s && s <= 5 && V.ph !== "intro") beep(880, 0.06); }
}
setInterval(bar, 150);
setInterval(() => { if (V?.ph === "race" && V.in && taps > (V.tap[pid] || 0)) act({ t: "tap", c: Math.min(taps, (V.tap[pid] || 0) + 15) }); }, 300);
app.addEventListener("pointerdown", (e) => { if (e.target.id === "tap") { e.preventDefault(); taps = Math.min(100, taps + 1); beep(200 + taps * 6, 0.04); e.target.textContent = taps; } });

app.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-a]"); if (!b || b.disabled) return;
  const a = b.dataset.a, v = b.dataset.v;
  if (a === "new") { const c = Array.from(crypto.getRandomValues(new Uint32Array(6)), (x) => ABC[x % ABC.length]).join(""); makeHost(c); location.href = "?room=" + c; }
  else if (a === "look") { look = +v; store.set("gs:look", v); document.querySelectorAll(".looks button").forEach((x, i) => x.classList.toggle("on", i === look)); }
  else if (a === "share") { try { if (navigator.share) await navigator.share({ title: "Золотой костюм", text: `Заходи в игру! Код ${room}`, url: link() }); else { await navigator.clipboard.writeText(link()); toast("Ссылка скопирована"); } } catch (x) { if (x.name !== "AbortError") toast(link()); } }
  else if (a === "len") act({ t: "len", v: +v });
  else if (a === "kick") act({ t: "kick", id: v });
  else if (a === "vote") act({ t: "vote", v: b.dataset.s ?? +v });
  else act({ t: a });
});
app.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "jf") { const c = tidy($("#code").value); if (c.length === 6) location.href = "?room=" + c; else toast("В коде шесть знаков: латинские буквы и цифры"); }
  if (e.target.id === "nf") { const n = $("#name").value.trim(); if (!n) return toast("Напишите имя"); store.set("gs:name", n); act({ t: "join", name: n, look }); }
  if (e.target.id === "af") { const t = $("#ans").value.trim(); if (!t) return toast("Напишите ответ"); act({ t: "write", txt: t }); }
});
if (room) { app.innerHTML = '<p class="c mut">Подключаюсь…</p>'; connect(); } else landing();
