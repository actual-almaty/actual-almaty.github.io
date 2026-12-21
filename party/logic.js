/**
 * «Золотой костюм» — игра для компании 3–12 человек, каждый со своего телефона.
 * Раунды: most (кто из нас), quiz (викторина), spy (обманщик), joke (смешной ответ), truth (правда о герое), race (гонка).
 * Время ведёт комната: у фазы есть n (номер) и dur (мс); по истечении приходит {t:"tick"}.
 */
export const meta = { game: "Золотой костюм", minPlayers: 1, maxPlayers: 24 };

const MAX = 12;
// 1 — только игры, 2 — игры вперемешку с вопросами, 3 — только вопросы
const PLANS = {
  1: ["catch", "snow", "tower", "race", "run", "bomb"],
  2: ["catch", "most", "snow", "spy", "tower", "joke", "run", "truth", "bomb"],
  3: ["most", "joke", "spy", "quiz", "truth", "joke", "spy"],
};
const PLAY = { catch: 42000, tower: 45000, run: 42000, snow: 42000 };

// [вопрос для всех, вопрос для обманщика]
const SPY = [
  ["Что чаще всего спрашивают клиенты в бутике?", "Что чаще всего спрашивает мама по телефону?"],
  ["Что вы сделаете, если клиент примеряет вещи уже два часа?", "Что вы сделаете, если гости не уходят домой до ночи?"],
  ["Что должно лежать на кассе всегда?", "Что всегда лежит у вас в кармане?"],
  ["Какой комплимент сделать клиенту в новом костюме?", "Какой комплимент вы сами любите слышать?"],
  ["Сколько вещей можно взять в примерочную за раз?", "Сколько вещей вы купили себе в этом году?"],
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
  "Клиент просит скидку. Самый неожиданный ответ продавца?",
  "Клиент два часа мерил вещи и ушёл. Что подумал манекен?",
  "О чём по ночам шепчутся костюмы в бутике?",
  "{A} один в закрытом бутике всю ночь. Чем займётся?",
  "Самый странный предмет, забытый в примерочной",
  "Объявление на двери: «Бутик закрыт, потому что …»",
  "Что говорит {A}, когда касса опять зависла?",
  "Отзыв на одну звезду от очень странного покупателя",
  "Клиент: «Мне просто посмотреть». О чём он думает на самом деле?",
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
  "Какой клиент запомнился вам на всю жизнь и чем?",
  "Ваша самая смешная ошибка на работе?",
  "Что вы подумали в свой первый рабочий день?",
  "Какая вещь висит у вас в шкафу и ни разу не надета?",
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
const MOST = [
  "Кто продаст зимнюю куртку в июле?",
  "Кто пишет «уже подъезжаю», лёжа в кровати?",
  "Кто первым выйдет танцевать сегодня?",
  "Кто уговорит клиента взять ещё и носки?",
  "Кто смеётся громче всех?",
  "Кто дольше всех собирается?",
  "Кто станет звездой TikTok?",
  "Кто знает склад с закрытыми глазами?",
  "Кто уйдёт за кофе и пропадёт на час?",
  "Кто расплачется над трогательным фильмом?",
  "Кто выживет один в степи?",
  "Кто потратит последние деньги на красивую вещь?",
  "Кто сохранит любую тайну?",
  "Кто сфотографирует еду, прежде чем есть?",
  "Кто откроет свой бизнес на Луне?",
  "Кто не сможет промолчать даже минуту?",
  "Кто станет президентом?",
  "Кто сегодня одет лучше всех?",
];
// первый вариант — правильный
const QUIZ = [
  ["Какую пуговицу пиджака на двух пуговицах не застёгивают?", "Нижнюю", "Верхнюю", "Обе застёгивают", "Ту, что мешает есть"],
  ["От какого животного получают кашемир?", "От козы", "От верблюда", "От кролика", "От альпаки"],
  ["В честь какого города назвали деним?", "Ним", "Денвер", "Милан", "Детройт"],
  ["Чем прославился Рене Лакост до одежды?", "Теннисом", "Футболом", "Боксом", "Кино"],
  ["Что значит слово trench в названии тренчкота?", "Траншея", "Дождь", "Осень", "Пояс"],
  ["Какая страна — родина молний YKK?", "Япония", "Германия", "США", "Корея"],
  ["Меринос — это…", "Порода овец", "Вид хлопка", "Город в Италии", "Способ покраски"],
  ["Казахский традиционный халат — это…", "Шапан", "Тымақ", "Саукеле", "Кебеже"],
  ["Из чего делают натуральный шёлк?", "Из кокона шелкопряда", "Из паутины", "Из хлопка", "Из бамбука"],
  ["Что значат буквы TGS в коллекции ACTUAL?", "The Great Steppe", "The Gold Style", "Total Grey Suit", "Top Goods Store"],
  ["Чем худи отличается от свитшота?", "Капюшоном", "Длиной рукава", "Только ценой", "Молнией"],
  ["Смокинг по правилам носят…", "Вечером", "Утром", "В поход", "Только на свадьбу"],
];
const TITLES = { bomb: "Сапёр вечера", snow: "Снайпер", catch: "Ловец вещей", tower: "Архитектор", run: "Самые быстрые ноги", star: "Звезда вечера", know: "Знаток стиля", fool: "Король обмана", det: "Детектив вечера", laugh: "Главный юморист", lie: "Лучший сказочник", tap: "Самые быстрые пальцы" };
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
  return { ph: "lobby", n: 0, dur: 0, players: [], ready: [], len: 1, plan: [], r: -1, rd: null, used: {}, heroes: [], st: {}, seed: 1 };
}

function startRound(s) {
  s.r++;
  const type = s.plan[s.r];
  const who = s.players.map((p) => p.id);
  const rd = { type, who, ans: {}, votes: {}, opts: [], tap: {}, fin: [], gain: {}, q: "", q2: "", spy: null, hero: null };
  if (type === "spy") {
    [rd.q, rd.q2] = fresh(s, "spy", SPY);
    rd.spy = who[rand(s, who.length)];
  } else if (type === "most") rd.q = fresh(s, "most", MOST);
  else if (type === "quiz") {
    const [q, ...o] = fresh(s, "quiz", QUIZ);
    rd.q = q;
    rd.opts = shuffle(s, o.map((txt, i) => ({ id: "", txt, ok: i === 0 })));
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
  } else if (rd.type === "most") {
    const top = Math.max(0, ...Object.values(cnt));
    rd.stars = Object.keys(cnt).filter((id) => cnt[id] === top);
    for (const [id, v] of Object.entries(rd.votes)) if (rd.stars.includes(v)) give(id, 2);
    for (const id of rd.stars) {
      give(id, 1);
      stat(id, "star", cnt[id]);
    }
  } else if (rd.type === "quiz") {
    for (const [id, v] of Object.entries(rd.votes))
      if (rd.opts[v].ok) {
        give(id, id === rd.first ? 3 : 2);
        stat(id, "know", 1);
      }
  } else {
    if (rd.type === "bomb") rd.fin = [...(rd.alive || []), ...(rd.outs || []).slice().reverse()];
    const rest = rd.who.filter((id) => !rd.fin.includes(id) && rd.tap[id]).sort((a, b) => rd.tap[b] - rd.tap[a]);
    rd.rank = [...rd.fin, ...rest];
    rd.rank.forEach((id, i) => give(id, [4, 3, 2][i] || 1));
    if (rd.rank[0]) stat(rd.rank[0], rd.type === "race" ? "tap" : rd.type, 1);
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
    else if (PLAY[s.rd.type]) go(s, "play", PLAY[s.rd.type]);
    else if (s.rd.type === "bomb") {
      s.rd.alive = [...s.rd.who];
      s.rd.outs = [];
      s.rd.bomb = s.rd.who[rand(s, s.rd.who.length)];
      go(s, "bomb", 240000);
    }
    else if (s.rd.type === "most" || s.rd.type === "quiz") go(s, "vote", 30000);
    else go(s, "write", 75000);
  } else if (s.ph === "write") endWrite(s);
  else if (s.ph === "talk") go(s, "vote", 40000);
  else if (["vote", "race", "play", "bomb"].includes(s.ph)) finish(s);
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
    if (rd.type === "most") return rd.who.includes(a.v) ? OK : no("Нет такого игрока");
    if (rd.type === "spy") return rd.who.includes(a.v) && a.v !== id ? OK : no("За себя нельзя");
    if (!Number.isInteger(a.v) || !rd.opts[a.v]) return no("Нет такого ответа");
    return rd.opts[a.v].id === id ? no("За себя нельзя") : OK;
  }
  if (a.t === "tap") {
    const was = rd.tap[id] || 0;
    return s.ph === "race" && Number.isInteger(a.c) && a.c > was && a.c <= was + 15 ? OK : no("late");
  }
  if (a.t === "sc") return s.ph === "play" && rd.type !== "snow" && Number.isInteger(a.c) && a.c >= 0 && a.c <= 999 ? OK : no("late");
  if (a.t === "hit") return s.ph === "play" && rd.type === "snow" && rd.who.includes(a.id) && (rd.cnt?.[id] || 0) < 160 ? OK : no("late");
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
    s.plan = PLANS[s.len] || PLANS[1];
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
    if (rd.type === "quiz" && !rd.first && rd.opts[a.v].ok) rd.first = id;
    if (voters(s).every((w) => rd.votes[w] !== undefined)) advance(s);
  } else if (a.t === "ready") {
    if (!s.ready.includes(id)) s.ready.push(id);
    if (rd.who.every((w) => s.ready.includes(w))) advance(s);
  } else if (a.t === "sc") rd.tap[id] = a.c;
  else if (a.t === "hit") {
    rd.cnt = { ...rd.cnt, [id]: (rd.cnt?.[id] || 0) + 1 };
    rd.tap[id] = Math.max(0, (rd.tap[id] || 0) + (a.id === id ? -1 : 1));
    if (a.id !== id) {
      rd.hits = { ...rd.hits, [a.id]: (rd.hits?.[a.id] || 0) + 1 };
      rd.by = { ...rd.by, [a.id]: id };
    }
  } else if (a.t === "pass") {
    // pass и boom присылает только сам ведущий, validateAction их не пропускает
    if (rd.alive.includes(a.to)) rd.bomb = a.to;
  } else if (a.t === "boom") {
    rd.outs.push(rd.bomb);
    rd.alive = rd.alive.filter((w) => w !== rd.bomb);
    if (rd.alive.length < 2) finish(s);
    else rd.bomb = rd.alive[rand(s, rd.alive.length)];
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
      if (rd.type !== "spy" && rd.type !== "most") v.opts = rd.opts.map((o) => ({ txt: o.txt, own: o.id === id }));
    }
  }
  if (s.ph === "play") {
    v.tap = rd.tap;
    v.hits = rd.hits?.[id] || 0;
    v.by = rd.by?.[id] || null;
  }
  if (s.ph === "race") {
    v.tap = rd.tap;
    v.goal = GOAL;
  }
  if (s.ph === "result") v.rd = rd;
  return v;
}
