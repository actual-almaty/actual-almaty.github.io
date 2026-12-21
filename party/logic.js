/**
 * «Золотой костюм» — игра для компании 3–12 человек, каждый со своего телефона.
 * Раунды: spy (обманщик), joke (смешной ответ), truth (правда о герое), race (гонка).
 * Время ведёт комната: у фазы есть n (номер) и dur (мс); по истечении приходит {t:"tick"}.
 */
export const meta = { game: "Золотой костюм", minPlayers: 1, maxPlayers: 24 };

const MAX = 12;
const PLANS = {
  5: ["joke", "spy", "race", "truth", "spy"],
  8: ["joke", "spy", "truth", "race", "spy", "joke", "truth", "spy"],
  12: ["joke", "spy", "truth", "race", "spy", "joke", "truth", "spy", "race", "joke", "truth", "spy"],
};

// [вопрос для всех, вопрос для обманщика]
const SPY = [
  ["Сколько минут вы собираетесь утром?", "Сколько минут вы готовы ждать опаздывающего друга?"],
  ["Что вы возьмёте с собой на необитаемый остров?", "Что вы всегда кладёте в чемодан в отпуск?"],
  ["Какая еда спасает в плохой день?", "Какую еду вы готовите лучше всего?"],
  ["Сколько тенге не жалко отдать за куртку?", "Сколько тенге вы бы попросили за час в костюме клоуна?"],
  ["Что нельзя говорить на первом свидании?", "Что нельзя говорить начальнику?"],
  ["Какое животное вы завели бы дома?", "Какое животное похоже на вас характером?"],
  ["Что вы делаете первым делом, придя домой?", "Что вы делаете первым делом, проснувшись?"],
  ["Куда вы поедете, если выиграете миллион долларов?", "Где вы хотели бы жить на пенсии?"],
  ["Что бесит в магазинах больше всего?", "Что бесит в пробке больше всего?"],
  ["Какая вещь есть в шкафу у каждого мужчины?", "Какую вещь вы бы запретили носить?"],
  ["Какую песню вы включите на свадьбе?", "Какую песню вы слушаете втайне от всех?"],
  ["Сколько часов вы можете прожить без телефона?", "Сколько часов вы спите в выходной?"],
  ["Что обычно дарят на Новый год?", "Что вы хотели бы получить на день рождения?"],
  ["Назовите самую вредную привычку", "Назовите свою самую странную привычку"],
  ["Чего вы боялись в детстве?", "Чего вы боитесь сейчас?"],
  ["Кто точно выживет в степи зимой?", "Кто точно победит в танцевальном батле?"],
  ["Что вы скажете, если опоздали на час?", "Что вы скажете, если забыли про день рождения друга?"],
  ["Сколько раз в день вы пьёте чай?", "Сколько раз в день вы смотрите в зеркало?"],
];
const JOKE = [
  "Манекен ожил ночью. Его первые слова?",
  "Худшая фраза, которую можно сказать клиенту в примерочной",
  "Как называются духи с запахом понедельника?",
  "{A} открывает свой ресторан. Как он называется?",
  "Самая нелепая причина вернуть носки в магазин",
  "Что на самом деле лежит в мешке у Деда Мороза?",
  "{A} — новый супергерой. Какая у него суперспособность?",
  "Придумайте слоган для дырявых джинсов",
  "СМС, которую страшно получить от бухгалтера",
  "О чём думает верблюд, глядя на туристов?",
  "Что написано на секретной табличке в кабинете {A}?",
  "Худший тост на корпоративе",
  "Как будет называться фильм про нашу команду?",
  "Что скажет домбра, если научится говорить?",
  "Инопланетяне похитили {A} и вернули через час. Почему?",
  "Худшее название для магазина одежды",
  "Что кричит {A}, когда видит скидку 90%?",
  "Чем закончится этот вечер? Заголовок в завтрашних новостях",
  "Новый закон, который примет {A}, став президентом Луны",
  "Какая новая надпись появится на бирке: «Не стирать, а …»",
];
const TRUTH = [
  "Какая самая глупая покупка в жизни?",
  "Кем вы мечтали стать в десять лет?",
  "Какое прозвище у вас было в школе?",
  "Какой талант вы ото всех скрываете?",
  "Самая странная вещь, которую вы ели?",
  "Что вы сделали бы первым, став невидимкой?",
  "Какая песня была последней у вас в наушниках?",
  "Какая самая смешная отговорка сработала у вас?",
  "Чего вы боитесь, хотя это совсем не страшно?",
  "Какой фильм вы пересматривали больше всего раз?",
  "На что вы готовы потратить последние пять тысяч тенге?",
  "Что вы ни за что не наденете даже за деньги?",
  "Какую еду вы терпеть не можете, хотя её любят все?",
  "Самый нелепый подарок, который вам дарили?",
  "Какое слово вы говорите чаще всего?",
  "Что вы делаете, когда вас никто не видит?",
];
const TITLES = { fool: "Король обмана", det: "Детектив вечера", laugh: "Главный юморист", lie: "Лучший сказочник", tap: "Самые быстрые пальцы" };
const SPARE = ["Душа компании", "Тёмная лошадка", "Мастер интриги", "Железные нервы", "Человек-загадка", "Икона стиля", "Хранитель тайн"];

const GOAL = 100;

function rand(s, n) {
  s.seed = (Math.imul(s.seed ^ (s.seed >>> 15), 2246822519) + 1831565813) >>> 0;
  return Math.floor((((s.seed ^ (s.seed >>> 13)) >>> 0) / 4294967296) * n);
}
function shuffle(s, a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = rand(s, i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
function fresh(s, k, list) {
  let used = s.used[k] || [];
  if (used.length >= list.length) used = [];
  const free = list.map((_, i) => i).filter((i) => !used.includes(i));
  const i = free[rand(s, free.length)];
  s.used[k] = [...used, i];
  return list[i];
}
const by = (s, id) => s.players.find((p) => p.id === id);
const norm = (t) => t.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-яәіңғүұқөһ0-9]/g, "");
function clean(t, max) {
  return typeof t === "string" ? t.replace(/\s+/g, " ").trim().slice(0, max) : "";
}
function go(s, ph, dur) {
  s.ph = ph;
  s.n++;
  s.dur = dur;
  s.ready = [];
}
function voters(s) {
  return s.rd.type === "truth" ? s.rd.who.filter((id) => id !== s.rd.hero) : s.rd.who;
}

export function setup(_players) {
  return { ph: "lobby", n: 0, dur: 0, players: [], ready: [], len: 5, plan: [], r: -1, rd: null, used: {}, heroes: [], st: {}, seed: 1 };
}

function startRound(s) {
  s.r++;
  const type = s.plan[s.r];
  const who = s.players.map((p) => p.id);
  const rd = { type, who, ans: {}, votes: {}, opts: [], tap: {}, fin: [], gain: {}, q: "", q2: "", spy: null, hero: null };
  if (type === "spy") {
    [rd.q, rd.q2] = fresh(s, "spy", SPY);
    rd.spy = who[rand(s, who.length)];
  } else if (type === "joke") {
    rd.q = fresh(s, "joke", JOKE).replace("{A}", s.players[rand(s, s.players.length)].name);
  } else if (type === "truth") {
    let pool = who.filter((id) => !s.heroes.includes(id));
    if (!pool.length) {
      s.heroes = [];
      pool = who;
    }
    rd.hero = pool[rand(s, pool.length)];
    s.heroes.push(rd.hero);
    rd.q = fresh(s, "truth", TRUTH);
  }
  s.rd = rd;
  go(s, "intro", 8000);
}

function endWrite(s) {
  const rd = s.rd;
  if (rd.type === "spy") return go(s, "talk", 90000);
  if (rd.type === "joke") {
    rd.opts = shuffle(s, Object.keys(rd.ans)).map((id) => ({ id, txt: rd.ans[id] }));
    return rd.opts.length < 2 ? finish(s) : go(s, "vote", 45000);
  }
  const truth = rd.ans[rd.hero];
  if (!truth) return finish(s);
  rd.lucky = [];
  const seen = [norm(truth)];
  const fakes = [];
  for (const id of Object.keys(rd.ans)) {
    if (id === rd.hero) continue;
    const k = norm(rd.ans[id]);
    if (k === seen[0]) rd.lucky.push(id);
    else fakes.push({ id, txt: rd.ans[id] });
  }
  if (!fakes.length) return finish(s);
  rd.opts = shuffle(s, [...fakes, { id: rd.hero, txt: truth }]);
  go(s, "vote", 45000);
}

function finish(s) {
  const rd = s.rd;
  const x = s.r === s.plan.length - 1 ? 2 : 1;
  const give = (id, n) => {
    if (!n) return;
    rd.gain[id] = (rd.gain[id] || 0) + n * x;
  };
  const stat = (id, k, n) => {
    const o = s.st[id] || (s.st[id] = {});
    o[k] = (o[k] || 0) + n;
  };
  const cnt = {};
  for (const v of Object.values(rd.votes)) cnt[v] = (cnt[v] || 0) + 1;
  if (rd.type === "spy") {
    const top = Math.max(0, ...Object.values(cnt));
    const lead = Object.keys(cnt).filter((id) => cnt[id] === top);
    rd.caught = lead.length === 1 && lead[0] === rd.spy;
    for (const [id, v] of Object.entries(rd.votes))
      if (v === rd.spy) {
        give(id, 2);
        stat(id, "det", 1);
      }
    if (!rd.caught) {
      give(rd.spy, 3);
      stat(rd.spy, "fool", 1);
    }
  } else if (rd.type === "joke") {
    const top = Math.max(0, ...Object.values(cnt));
    rd.opts.forEach((o, i) => {
      const c = cnt[i] || 0;
      give(o.id, c + (c && c === top ? 1 : 0));
      if (c) stat(o.id, "laugh", c);
    });
  } else if (rd.type === "truth") {
    for (const id of rd.lucky || []) give(id, 2);
    for (const [id, v] of Object.entries(rd.votes)) {
      const o = rd.opts[v];
      if (o.id === rd.hero) {
        give(id, 2);
        stat(id, "det", 1);
      } else {
        give(o.id, 1);
        stat(o.id, "lie", 1);
      }
    }
    if (rd.opts.length) give(rd.hero, 1);
  } else {
    const rest = rd.who.filter((id) => !rd.fin.includes(id) && rd.tap[id]).sort((a, b) => rd.tap[b] - rd.tap[a]);
    rd.rank = [...rd.fin, ...rest];
    [3, 2, 1].forEach((g, i) => rd.rank[i] && give(rd.rank[i], g));
    for (const id of rd.who) if (rd.tap[id]) stat(id, "tap", rd.tap[id]);
  }
  for (const p of s.players) p.score += rd.gain[p.id] || 0;
  go(s, "result", 25000);
}

function award(s) {
  const t = {};
  for (const k of Object.keys(TITLES)) {
    const best = s.players
      .filter((p) => !t[p.id] && s.st[p.id] && s.st[p.id][k])
      .sort((a, b) => s.st[b.id][k] - s.st[a.id][k])[0];
    if (best) t[best.id] = TITLES[k];
  }
  const spare = shuffle(s, SPARE);
  let i = 0;
  for (const p of s.players) if (!t[p.id]) t[p.id] = spare[i++ % spare.length];
  s.titles = t;
  go(s, "final", 0);
}

function advance(s) {
  if (s.ph === "intro") {
    if (s.rd.type === "race") go(s, "race", 15000);
    else go(s, "write", 75000);
  } else if (s.ph === "write") endWrite(s);
  else if (s.ph === "talk") go(s, "vote", 40000);
  else if (s.ph === "vote" || s.ph === "race") finish(s);
  else if (s.ph === "result") {
    if (s.r >= s.plan.length - 1) award(s);
    else go(s, "score", 10000);
  } else if (s.ph === "score") startRound(s);
}

const OK = { ok: true };
const no = (error) => ({ ok: false, error });

export function validateAction(s, id, a) {
  if (!a || typeof a !== "object") return no("Неверное действие");
  const me = by(s, id);
  const rd = s.rd;
  if (a.t === "join") {
    if (!clean(a.name, 14)) return no("Напишите имя");
    if (!Number.isInteger(a.look) || a.look < 0 || a.look > 11) return no("Выберите персонажа");
    if (!me && s.players.length >= MAX) return no("Уже 12 игроков, мест нет");
    if (s.players.some((p) => p.id !== id && norm(p.name) === norm(clean(a.name, 14)))) return no("Такое имя уже занято");
    return OK;
  }
  if (!me) return no("Сначала войдите в игру");
  if (a.t === "len") return s.ph === "lobby" && Object.hasOwn(PLANS, String(a.v)) ? OK : no("Сейчас нельзя");
  if (a.t === "kick") return s.ph === "lobby" && by(s, a.id) ? OK : no("Сейчас нельзя");
  if (a.t === "start") return s.ph !== "lobby" ? no("Игра уже идёт") : s.players.length < 3 ? no("Нужно минимум 3 игрока") : OK;
  if (a.t === "again") return s.ph === "final" ? OK : no("Сейчас нельзя");
  // Опоздавшие нажатия (фаза уже сменилась) отбрасываем.
  if (a.n !== s.n) return no("late");
  if (!rd || !rd.who.includes(id)) return no("Вы в игре со следующего раунда");
  if (a.t === "write") return s.ph !== "write" || rd.ans[id] ? no("late") : clean(a.txt, 90) ? OK : no("Напишите ответ");
  if (a.t === "ready") return ["talk", "result", "score"].includes(s.ph) ? OK : no("late");
  if (a.t === "vote") {
    if (s.ph !== "vote" || !voters(s).includes(id) || rd.votes[id] !== undefined) return no("late");
    if (rd.type === "spy") return rd.who.includes(a.v) && a.v !== id ? OK : no("За себя нельзя");
    if (!Number.isInteger(a.v) || !rd.opts[a.v]) return no("Нет такого ответа");
    return rd.opts[a.v].id === id ? no("За себя нельзя") : OK;
  }
  if (a.t === "tap") {
    const was = rd.tap[id] || 0;
    return s.ph === "race" && Number.isInteger(a.c) && a.c > was && a.c <= was + 15 ? OK : no("late");
  }
  return no("Неизвестное действие");
}

export function applyAction(state, id, a) {
  const s = JSON.parse(JSON.stringify(state));
  s.seed = (s.seed ^ (a.rnd || 0)) >>> 0;
  const rd = s.rd;
  if (a.t === "tick") advance(s);
  else if (a.t === "join") {
    const me = by(s, id);
    if (me) {
      me.name = clean(a.name, 14);
      me.look = a.look;
    } else s.players.push({ id, name: clean(a.name, 14), look: a.look, score: 0 });
  } else if (a.t === "len") s.len = Number(a.v);
  else if (a.t === "kick") s.players = s.players.filter((p) => p.id !== a.id);
  else if (a.t === "start") {
    s.plan = PLANS[s.len];
    s.r = -1;
    s.st = {};
    s.heroes = [];
    for (const p of s.players) p.score = 0;
    startRound(s);
  } else if (a.t === "again") {
    s.rd = null;
    s.r = -1;
    go(s, "lobby", 0);
  } else if (a.t === "write") {
    rd.ans[id] = clean(a.txt, 90);
    if (rd.who.every((w) => rd.ans[w])) advance(s);
  } else if (a.t === "vote") {
    rd.votes[id] = a.v;
    if (voters(s).every((w) => rd.votes[w] !== undefined)) advance(s);
  } else if (a.t === "ready") {
    if (!s.ready.includes(id)) s.ready.push(id);
    if (rd.who.every((w) => s.ready.includes(w))) advance(s);
  } else if (a.t === "tap") {
    rd.tap[id] = Math.min(GOAL, a.c);
    if (rd.tap[id] === GOAL && !rd.fin.includes(id)) rd.fin.push(id);
    if (rd.fin.length === rd.who.length) advance(s);
  }
  return s;
}

/** Партия живёт в своих фазах (final → lobby), поэтому комната не «заканчивается». */
export function isGameOver(_state) {
  return { over: false };
}

export function viewFor(s, id) {
  const rd = s.rd;
  const v = { ph: s.ph, n: s.n, dur: s.dur, players: s.players, me: Boolean(by(s, id)), len: s.len, r: s.r, total: s.plan.length, ready: s.ready };
  if (s.ph === "final") v.titles = s.titles;
  if (!rd) return v;
  Object.assign(v, { type: rd.type, who: rd.who, in: rd.who.includes(id), last: s.r === s.plan.length - 1 });
  if (s.ph === "intro") v.hero = rd.hero;
  if (s.ph === "write") {
    v.hero = rd.hero;
    v.q = rd.type === "spy" && !v.in ? "" : id === rd.spy ? rd.q2 : rd.q;
    v.done = Object.keys(rd.ans);
    v.mine = rd.ans[id] || null;
  }
  if (s.ph === "talk" || s.ph === "vote") {
    v.q = rd.q;
    v.hero = rd.hero;
    if (rd.type === "spy") {
      v.ans = rd.who.map((w) => ({ id: w, txt: rd.ans[w] || "" }));
      v.spy = id === rd.spy;
      if (v.spy) v.q2 = rd.q2;
    }
    if (s.ph === "vote") {
      v.done = Object.keys(rd.votes);
      v.vote = rd.votes[id] === undefined ? null : rd.votes[id];
      v.can = voters(s).includes(id);
      v.need = voters(s).length;
      if (rd.type !== "spy") v.opts = rd.opts.map((o) => ({ txt: o.txt, own: o.id === id }));
    }
  }
  if (s.ph === "race") {
    v.tap = rd.tap;
    v.goal = GOAL;
  }
  if (s.ph === "result") v.rd = rd;
  return v;
}
