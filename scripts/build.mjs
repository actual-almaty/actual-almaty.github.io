// Обновление сайта ACTUAL: товары, фото и остатки из Paloma365 → index.html 
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const clean = v => String(v || '').trim().replace(/^Bearer\s+/i, '').replace(/^["']|["']$/g, '');
const RAW_KEY = clean(process.env.PALOMA_API_KEY), RAW_MCP = clean(process.env.PALOMA_MCP_TOKEN);
const kind = v => !v ? 'пусто' : ((/^pp[a-z]{2}_/.test(v) ? v.slice(0, 5) : 'другой формат') + ', ' + v.length + ' символов');
console.log('PALOMA_API_KEY:', kind(RAW_KEY), '| PALOMA_MCP_TOKEN:', kind(RAW_MCP));
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Пробуем оба ключа для каталога товаров
const CANDIDATES = [...new Set([RAW_KEY, RAW_MCP].filter(Boolean))];
let KEY = '';
const AUTHS = [k => ({ Authorization: 'Bearer ' + k })];
let authIx = -1;

async function getItemsPage(cursor) {
  const u = new URL('https://connect.paloma365.com/platform/v1/items');
  u.searchParams.set('limit', '200');
  if (cursor) u.searchParams.set('cursor', cursor);
  const tries = KEY ? [KEY] : CANDIDATES;
  let last = '';
  for (const k of tries) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await fetch(u, { headers: { Accept: 'application/json', Authorization: 'Bearer ' + k } });
      if (r.ok) { if (!KEY) console.log('Каталог открылся ключом', kind(k)); KEY = k; return r.json(); }
      last = r.status + ' ' + (await r.text()).slice(0, 200);
      if (r.status === 401 || r.status === 403) break;
      await sleep(2000 * (attempt + 1));
    }
  }
  throw new Error('Paloma items: ' + last);
}

async function loadItems() {
  const pages = [];
  let cursor = '';
  for (let n = 0; n < 200; n++) {
    const p = await getItemsPage(cursor);
    pages.push({ json: p });
    cursor = p.next_cursor;
    if (!cursor) break;
    await sleep(200);
  }
  const count = pages.reduce((s, p) => s + (p.json.data || []).length, 0);
  console.log('Товаров из Paloma:', count, 'страниц:', pages.length);
  if (count < 100) throw new Error('Слишком мало товаров из Paloma — сайт не трогаем');
  return pages;
}

async function loadStock() {
  // для остатков подходит тот ключ, который не открыл каталог
  const order = [...new Set([...CANDIDATES.filter(k => k !== KEY), KEY].filter(Boolean))];
  let MCP = '', last = '';
  for (const k of order) {
    const r = await fetch('https://mcp.paloma365.com/mcp', { method: 'POST', headers: { Authorization: 'Bearer ' + k, Accept: 'application/json, text/event-stream', 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) });
    if (r.ok) { MCP = k; console.log('Остатки открылись ключом', kind(k)); break; }
    last = r.status + ' ' + (await r.text()).slice(0, 150);
  }
  if (!MCP) throw new Error('Ни один ключ не подошёл для остатков: ' + last);
  const call = async (name, args) => {
    const r = await fetch('https://mcp.paloma365.com/mcp', { method: 'POST', headers: { Authorization: 'Bearer ' + MCP, Accept: 'application/json, text/event-stream', 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } }) });
    const t = await r.text();
    if (!r.ok) throw new Error('Paloma ' + name + ': ' + r.status + ' ' + t.slice(0, 200));
    let j;
    try { j = JSON.parse(t); } catch (e) { const line = t.split('\n').find(l => l.startsWith('data:')); j = JSON.parse(line.slice(5)); }
    const sc = j?.result?.structuredContent;
    if (!sc) throw new Error('Paloma ' + name + ': неожиданный ответ ' + t.slice(0, 200));
    return sc;
  };
  const stockOn = async (date) => {
    const q = {};
    let n = 0;
    for (let offset = 0; offset < 20000; offset += 500) {
      const sc = await call('report_stock_remainder', { warehouse_id: 1, limit: 500, offset, only_nonzero: true, on_date: date });
      if (!Array.isArray(sc.rows)) throw new Error('Paloma остатки: нет строк');
      for (const x of sc.rows) { q[String(x.item_id)] = (q[String(x.item_id)] || 0) + Number(x.quantity ?? 0); n++; }
      if (sc.has_more === false) break;
      await sleep(500);
    }
    if (n < 20) throw new Error('Слишком мало остатков — похоже на ошибку');
    return q;
  };
  // Палома списывает проданное со склада только при закрытии смены.
  // Поэтому вычитаем сегодняшние закрытые чеки, которые ещё не списались со склада.
  const ymd = d => new Date(d.getTime() + 5 * 3600e3).toISOString().slice(0, 10);
  const today = ymd(new Date()), tomorrow = ymd(new Date(Date.now() + 864e5));
  const cur = await stockOn(tomorrow);
  // Непроведённые продажи = чеки за сегодня минус то, что уже списано со склада как реализация.
  // Другие документы (списания, оприходования задним числом) на это не влияют.
  let unpostedBy = {}, mode = 'открытые смены';
  try {
    // Палома списывает чеки со склада при закрытии смены: всё, что пробито в ещё открытых сменах, вычитаем.
    const d3 = ymd(new Date(Date.now() - 3 * 864e5));
    const sh = await call('query_metrics', { metrics: ['shifts'], group_by: ['shift'], date_from: d3, date_to: today, top: 50 });
    if (sh.success === false) throw new Error(sh.message || 'нет смен');
    const open = (sh.sections?.[0]?.rows || []).map(r => r.dims?.shift).filter(x => x && x.status === 'open');
    for (const s1 of open) {
      const r = await call('query_metrics', { metrics: ['quantity'], group_by: ['item'], shift_id: String(s1.id), top: 200 });
      if (r.success === false) throw new Error(r.message || 'нет чеков смены');
      for (const x of (r.sections?.[0]?.rows || [])) { const id = String(x.dims?.item?.id); unpostedBy[id] = (unpostedBy[id] || 0) + Math.max(0, Number(x.values?.quantity || 0)); }
    }
    mode += ': ' + open.length;
  } catch (e) {
    // запасной способ: по разнице остатков начала и конца дня
    console.error('Точный учёт чеков не сработал, запасной способ:', e.message); mode = 'разница остатков';
    try {
      const start = await stockOn(today);
      const sc = await call('report_sales', { date_from: today, date_to: today, top: 200 });
      for (const x of (sc.rows || [])) { const id = String(x.group_id); const postedOut = Math.max(0, (start[id] || 0) - (cur[id] || 0)); unpostedBy[id] = Math.max(0, Number(x.quantity || 0) - postedOut); }
    } catch (e2) { console.error('Сегодняшние продажи не учтены:', e2.message); unpostedBy = {}; }
  }
  const sold = unpostedBy;
  let adj = 0;
  const ids = new Set([...Object.keys(cur), ...Object.keys(sold)]);
  const rows = [];
  for (const id of ids) {
    const c = cur[id] || 0;
    const q = Math.max(0, c - (sold[id] || 0));
    if (q !== c) adj++;
    if (q > 0 || c > 0) rows.push({ json: { item_id: id, quantity: q } });
  }
  console.log('Строк остатков:', rows.length, '| способ:', mode, '| продано сегодня позиций:', Object.keys(sold).length, '| поправлено с учётом чеков:', adj);
  try { await writeTeamSales(call, today); } catch (e) { console.error('Продажи сотрудников не обновились:', e.message); }
  try { await writeItemSales(call, today, rows); } catch (e) { console.error('Продажи по товарам не обновились:', e.message); }
  return rows;
}

// Фото, загруженные через форму сайта: img/<артикул>/<цвет>-<время>-<n>.jpg
function loadSitePhotos() {
  const out = [];
  if (!fs.existsSync('img')) return out;
  for (const code of fs.readdirSync('img')) {
    const dir = path.join('img', code);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) {
      const m = f.match(/^(.*)-([0-9a-z]{6,})-(\d+)\.(jpe?g|png|webp|mp4)$/i);
      if (!m) continue;
      const color = m[1] === 'all' ? '' : m[1];
      const t = String(parseInt(m[2], 36)).padStart(16, '0') + String(m[3]).padStart(3, '0');
      out.push({ json: { code, color, url: 'https://actual-almaty.github.io/img/' + encodeURIComponent(code) + '/' + encodeURIComponent(f), created_at: t, video: /\.mp4$/i.test(f) } });
    }
  }
  return out;
}


// Kaspi Магазин напрямую через API Kaspi (токен из кабинета Kaspi → Настройки → Токен API, секрет KASPI_TOKEN).
// Заказы за 60 дней: статусы, отмены, возвраты, передача курьеру. Только для руководителя (шифруется в его ящик).
async function kaspiOrders(today) {
  const T = clean(process.env.KASPI_TOKEN);
  if (!T) { console.log('Kaspi API: токена нет (секрет KASPI_TOKEN)'); return null; }
  const H = { 'Content-Type': 'application/vnd.api+json', Accept: 'application/vnd.api+json', 'X-Auth-Token': T, 'User-Agent': 'Mozilla/5.0 ACTUAL' };
  const get = async u => {
    for (let a = 0; a < 3; a++) {
      const r = await fetch(u, { headers: H });
      if (r.ok) return r.json();
      if (r.status === 401 || r.status === 403) throw new Error('Kaspi не принял токен (' + r.status + ')');
      await sleep(1500 * (a + 1));
      if (a === 2) throw new Error('Kaspi ответил ' + r.status + ' ' + (await r.text()).slice(0, 150));
    }
  };
  const end = new Date(today + 'T23:59:59+05:00').getTime(), DAY = 864e5, start = end - 60 * DAY;
  const STATES = ['NEW', 'SIGN_REQUIRED', 'PICKUP', 'DELIVERY', 'KASPI_DELIVERY', 'ARCHIVE'];
  const seen = new Map();
  for (const st of STATES) {
    for (let a = start; a < end; a += 14 * DAY) {
      const b = Math.min(end, a + 14 * DAY - 1);
      for (let pg = 0; pg < 20; pg++) {
        const u = 'https://kaspi.kz/shop/api/v2/orders?page[number]=' + pg + '&page[size]=100&filter[orders][state]=' + st + '&filter[orders][creationDate][$ge]=' + a + '&filter[orders][creationDate][$le]=' + b;
        const j = await get(u);
        for (const o of (j.data || [])) seen.set(o.id, o);
        if (!(j.data || []).length || (j.meta?.pageCount != null && pg + 1 >= j.meta.pageCount) || (j.data || []).length < 100) break;
      }
    }
  }
  const out = [];
  for (const o of seen.values()) {
    const x = o.attributes || {}, kd = x.kaspiDelivery || {};
    const rec = { id: o.id, code: x.code, st: x.state, s: x.status, sum: Math.round(Number(x.totalPrice || 0)), dt: x.creationDate,
      kd: !!x.isKaspiDelivery, dl: x.deliveryMode || '', plan: x.plannedDeliveryDate || null,
      tp: kd.courierTransmissionPlanningDate || null, td: kd.courierTransmissionDate || null,
      fee: Math.round(Number(x.deliveryCostForSeller || 0)), cr: x.cancellationReason || x.cancellationComment || '', pay: x.paymentMode || '', items: [] };
    try {
      const e = await get('https://kaspi.kz/shop/api/v2/orders/' + o.id + '/entries');
      rec.items = (e.data || []).map(z => { const a = z.attributes || {}; return { n: a.offer?.name || a.name || a.product?.name || '', c: a.offer?.code || '', q: Number(a.quantity || 1), p: Math.round(Number(a.basePrice || a.totalPrice || 0)) }; });
    } catch (err) {}
    out.push(rec);
  }
  out.sort((a, b) => b.dt - a.dt);
  console.log('Kaspi API: заказов за 60 дней', out.length, '| отменено', out.filter(o => /CANCEL/.test(o.s)).length, '| возвраты', out.filter(o => /RETURN/.test(o.s)).length);
  return { at: new Date().toISOString(), from: new Date(start).toISOString().slice(0, 10), orders: out };
}

// Факт продаж сотрудников из Paloma: по чекам, по дням, по сотруднику, который пробил чек.
// Каждый получает только свои строки (шифруется его личным ключом), руководитель — всех.
async function writeTeamSales(call, today) {
  const kp = 'team/d/sales-keys.json';
  if (!fs.existsSync(kp)) return;
  const keys = JSON.parse(fs.readFileSync(kp, 'utf8'));
  const empOf = keys._emp || {};
  const d = new Date(today + 'T12:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1);
  const from = d.toISOString().slice(0, 10);
  const rows = [];
  for (let offset = 0, n = 0; n < 20; n++) {
    const sc = await call('query_metrics', { metrics: ['net', 'returns', 'orders'], group_by: ['day', 'employee'], date_from: from, date_to: today, top: 200, offset });
    if (sc.success === false) throw new Error(sc.message || sc.reason || 'нет данных');
    const sec = (sc.sections || [])[0] || {};
    for (const r of (sec.rows || [])) {
      const emp = empOf[String(r.dims?.employee?.id)];
      const day = r.dims?.day?.id;
      if (!emp || !day) continue;
      rows.push([emp, day, Math.round(Number(r.values?.net || 0) * 100) / 100, Math.round(Number(r.values?.returns || 0) * 100) / 100, Number(r.values?.orders || 0)]);
    }
    if (!sec.has_more) break;
    offset = sec.next_offset;
  }
  rows.sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[0] < b[0] ? -1 : 1);
  // Закуп товара (поступления в Paloma, проведённые) по месяцам — для отчёта руководителя
  const purchases = {};
  try {
    for (const m0 of [from.slice(0, 7), today.slice(0, 7)]) {
      if (purchases[m0]) continue;
      const last = new Date(Date.UTC(+m0.slice(0, 4), +m0.slice(5, 7), 0)).toISOString().slice(0, 10);
      const r = await call('list_documents', { document_type: 'd_receipt', date_from: m0 + '-01', date_to: last, conducted: 1, limit: 100 });
      if (r.success === false || !Array.isArray(r.documents)) throw new Error(r.message || r.reason || 'нет документов');
      const by = {}; let total = 0;
      for (const d of r.documents) { const a = Number(d.amount || 0); total += a; const n = d.client?.name || 'Без поставщика'; by[n] = (by[n] || 0) + a; }
      purchases[m0] = { total: Math.round(total), count: r.documents.length, limited: !!r.limited, bySupplier: by };
    }
  } catch (e) { console.error('Закуп не получен:', e.message); }
  // Оплаты по видам (Kaspi, Halyk, наличные) — для расчёта комиссий банков
  const payments = {};
  try {
    for (const m0 of [from.slice(0, 7), today.slice(0, 7)]) {
      if (payments[m0]) continue;
      const last = new Date(Date.UTC(+m0.slice(0, 4), +m0.slice(5, 7), 0)).toISOString().slice(0, 10);
      const r = await call('query_metrics', { metrics: ['payments'], group_by: ['payment_type'], date_from: m0 + '-01', date_to: last < today ? last : today });
      if (r.success === false) throw new Error(r.message || 'нет оплат');
      const by = {}; for (const x of (r.sections?.[0]?.rows || [])) by[x.dims?.payment_type?.name || '?'] = Math.round(Number(x.values?.payments || 0));
      payments[m0] = by;
    }
  } catch (e) { console.error('Оплаты по видам не получены:', e.message); }
  // Каспи Магазин: заказы, списанные в Paloma (примечание «Kaspi … заказы …»), сумма по ценам Paloma
  const kaspi = {};
  try {
    for (const m0 of [from.slice(0, 7), today.slice(0, 7)]) {
      if (kaspi[m0]) continue;
      const last = new Date(Date.UTC(+m0.slice(0, 4), +m0.slice(5, 7), 0)).toISOString().slice(0, 10);
      const r = await call('list_documents', { document_type: 'd_cancellation', date_from: m0 + '-01', date_to: last, conducted: 1, limit: 100 });
      if (r.success === false || !Array.isArray(r.documents)) throw new Error(r.message || 'нет списаний');
      let sum = 0, items = 0; const orders = new Set();
      for (const d of r.documents) {
        const g = await call('get_document', { document_type: 'd_cancellation', id: d.id });
        const note = String(g.header?.note || '');
        if (!/kaspi/i.test(note) || /возврат/i.test(note)) continue;
        (note.match(/\b1\d{9}\b/g) || []).forEach(o => orders.add(o));
        for (const l of (g.lines || [])) { const q = Number(l.quantity || 0); items += q; sum += q * (globalThis.PRICE?.[String(l.item?.id)] || 0); }
      }
      kaspi[m0] = { revenue: Math.round(sum), orders: orders.size, items };
    }
  } catch (e) { console.error('Каспи Магазин не посчитан:', e.message); }
  let kaspiApi = null;
  try { kaspiApi = await kaspiOrders(today); } catch (e) { console.error('Kaspi API:', e.message); kaspiApi = { err: e.message, at: new Date().toISOString() }; }
  const version = new Date().toISOString();
  const store = {}; for (const r of rows) store[r[1].slice(0, 7)] = Math.round((store[r[1].slice(0, 7)] || 0) + r[2]);
  const boxes = {};
  for (const [login, k] of Object.entries(keys)) {
    if (login.startsWith('_') || !k.pub) continue;
    const mine = k.role === 'admin' ? rows : rows.filter(r => r[0] === k.emp);
    if (k.role !== 'admin' && !k.pid) continue;
    const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
    const key = crypto.createHash('sha256').update(ecdh.computeSecret(Buffer.from(k.pub, 'base64'))).digest();
    const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ct = Buffer.concat([c.update(JSON.stringify(k.role === 'admin' ? { from, to: today, version, rows: mine, store, purchases, payments, kaspi, kaspiApi } : { from, to: today, version, rows: mine, store }), 'utf8'), c.final(), c.getAuthTag()]);
    boxes[login] = { epk: ecdh.getPublicKey().toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64') };
  }
  fs.writeFileSync('team/d/sales.json', JSON.stringify({ version, from, to: today, boxes }));
  console.log('Продажи сотрудников из Paloma:', rows.length, 'строк, с', from, 'по', today, '| Каспи:', Object.entries(kaspi).map(([m, v]) => m + ' ' + v.revenue + ' (' + v.orders + ' зак.)').join(', '), '| закуп:', Object.entries(purchases).map(([m, v]) => m + ' ' + v.total + ' (' + v.count + ' док.)').join(', ') || 'нет');
}

// Продажи каждого товара (позиции: цвет + размер) по дням из чеков Paloma — для поиска «Продажи товара»
// в кабинете руководителя. Данные шифруются одним ключом, ключ — личным ключом каждого руководителя.
async function writeItemSales(call, today, stockRows) {
  const kp = 'team/d/sales-keys.json';
  if (!fs.existsSync(kp)) return;
  const keys = JSON.parse(fs.readFileSync(kp, 'utf8'));
  const START = '2026-10-01'; // с октября 2026 продажи ведутся в Paloma
  const addD = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  let from = addD(today, -364); if (from < START) from = START;
  const sales = [];
  for (let a = from; a <= today; a = addD(a, 90)) {
    const b = addD(a, 89) < today ? addD(a, 89) : today;
    for (let offset = 0, n = 0; n < 60; n++) {
      const sc = await call('query_metrics', { metrics: ['quantity', 'net', 'returned_quantity'], group_by: ['day', 'item'], date_from: a, date_to: b, top: 200, offset });
      if (sc.success === false) throw new Error(sc.message || sc.reason || 'нет данных');
      const sec = (sc.sections || [])[0] || {};
      for (const r of (sec.rows || [])) {
        const day = r.dims?.day?.id, id = Number(r.dims?.item?.id);
        if (!day || !id) continue;
        sales.push([day, id, Number(r.values?.quantity || 0), Math.round(Number(r.values?.net || 0)), Number(r.values?.returned_quantity || 0)]);
      }
      if (!sec.has_more) break;
      offset = sec.next_offset;
      await sleep(150);
    }
  }
  const qty = {}; for (const s of (stockRows || [])) qty[String(s.json.item_id)] = (qty[String(s.json.item_id)] || 0) + Number(s.json.quantity || 0);
  const sold = new Set(sales.map(s => s[1]));
  const items = [], seen = new Set();
  for (const p of pages) for (const it of (p.json.data || [])) {
    if (!it || it.id == null || !it.name) continue;
    const id = Number(it.id); if (seen.has(id)) continue;
    if (it.deleted === true && !sold.has(id)) continue;
    seen.add(id);
    items.push([id, String(it.name).replace(/\\+/g, '/').replace(/\s+/g, ' ').trim(), String(it.articul || ''), qty[String(id)] || 0, Math.round(Number(it.price) || 0)]);
  }
  if (sales.length === 0 && items.length < 100) throw new Error('пустые данные — файл не трогаем');
  const version = new Date().toISOString();
  const dk = crypto.randomBytes(32), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', dk, iv);
  const ct = Buffer.concat([c.update(JSON.stringify({ version, from, to: today, items, sales }), 'utf8'), c.final(), c.getAuthTag()]);
  const boxes = {};
  for (const [login, k] of Object.entries(keys)) {
    if (login.startsWith('_') || !k.pub || k.role !== 'admin') continue;
    const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
    const key = crypto.createHash('sha256').update(ecdh.computeSecret(Buffer.from(k.pub, 'base64'))).digest();
    const iv2 = crypto.randomBytes(12); const c2 = crypto.createCipheriv('aes-256-gcm', key, iv2);
    const ct2 = Buffer.concat([c2.update(JSON.stringify({ k: dk.toString('base64') }), 'utf8'), c2.final(), c2.getAuthTag()]);
    boxes[login] = { epk: ecdh.getPublicKey().toString('base64'), iv: iv2.toString('base64'), ct: ct2.toString('base64') };
  }
  fs.writeFileSync('team/d/item-sales.json', JSON.stringify({ version, from, to: today, boxes, data: { iv: iv.toString('base64'), ct: ct.toString('base64') } }));
  console.log('Продажи по товарам:', sales.length, 'строк с', from, 'по', today, '| позиций в каталоге:', items.length);
}

// Остатки для кабинета сотрудников: шифруются публичным ключом, открыть могут только сотрудники
function writeTeamStock(pages, stock) {
  const pubPath = 'team/d/stock-pub.txt';
  if (!stock || !fs.existsSync(pubPath)) return;
  const qty = {};
  for (const s of stock) qty[s.json.item_id] = (qty[s.json.item_id] || 0) + Number(s.json.quantity || 0);
  const rows = []; const seen = new Set();
  for (const p of pages) for (const r of (p.json.data || [])) {
    if (!r || r.deleted === true || !r.name) continue;
    const id = String(r.id); if (seen.has(id)) continue; seen.add(id);
    rows.push([id, String(r.name).replace(/\\+/g, '/').replace(/\s+/g, ' ').trim(), qty[id] || 0, Math.round(Number(r.price) || 0), (Array.isArray(r.barcodes) ? r.barcodes : []).join(' ')]);
  }
  const json = JSON.stringify(rows);
  const hash = crypto.createHash('sha256').update(json).digest('hex').slice(0, 16);
  let old = {}; try { old = JSON.parse(fs.readFileSync('team/d/stock-meta.json', 'utf8')); } catch (e) {}
  if (old.hash === hash) { console.log('Остатки сотрудников без изменений'); return; }
  const version = new Date().toISOString();
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const key = crypto.createHash('sha256').update(ecdh.computeSecret(Buffer.from(fs.readFileSync(pubPath, 'utf8').trim(), 'base64'))).digest();
  const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(json, 'utf8'), c.final(), c.getAuthTag()]);
  fs.writeFileSync('team/d/stock.json', JSON.stringify({ version, synced: version, epk: ecdh.getPublicKey().toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64') }));
  fs.writeFileSync('team/d/stock-meta.json', JSON.stringify({ version, hash, count: rows.length }));
  console.log('Остатки сотрудников обновлены:', rows.length);
}

const pages = await loadItems();
globalThis.PRICE = {}; for (const p of pages) for (const it of (p.json.data || [])) if (it && it.id != null) globalThis.PRICE[String(it.id)] = Number(it.price) || 0;
let stock = null;
try { stock = await loadStock(); } catch (e) { console.error('Остатки не загрузились:', e.message); }
const photos = loadSitePhotos();
try { writeTeamStock(pages, stock); } catch (e) { console.error('Остатки сотрудников не записались:', e.message); }


// Подарочные боксы: остаток и цена каждой вещи бокса по карточкам Paloma (scripts/boxes.json)
let BOXSTOCK = { ok: false };
try {
  const cfg = JSON.parse(fs.readFileSync('scripts/boxes.json', 'utf8'));
  const byId = {}; for (const p of pages) for (const it of (p.json.data || [])) if (it && it.id != null) byId[String(it.id)] = it;
  const qty = {}; for (const x of (stock || [])) qty[String(x.json.item_id)] = (qty[String(x.json.item_id)] || 0) + Number(x.json.quantity || 0);
  const items = {};
  for (const [k, v] of Object.entries(cfg)) {
    if (k === '_') continue;
    const cards = (v.ids || []).map(id => byId[String(id)]).filter(it => it && it.deleted !== true);
    if (!cards.length) { items[k] = { q: null }; continue; }
    const sizes = {}; let q = 0;
    for (const it of cards) {
      const n = Math.max(0, qty[String(it.id)] || 0); q += n;
      const m = String(it.name).trim().match(/\s(XXXL|3XL|XXL|XL-2XL|XL|M-L|L|M|М|S)$/);
      if (m) { const z = m[1] === 'М' ? 'M' : m[1]; sizes[z] = (sizes[z] || 0) + n; }
    }
    items[k] = { q, price: Number(v.price) || Math.round(Number(cards[0].price) || 0), sizes };
  }
  BOXSTOCK = { ok: !!stock, date: new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), items };
  fs.mkdirSync('p/boxes', { recursive: true });
  fs.writeFileSync('p/boxes/stock.json', JSON.stringify(BOXSTOCK));
  console.log('Боксы: вещей', Object.keys(items).length, '| нет в Paloma:', Object.keys(items).filter(k => items[k].q === null).join(', ') || '—');
} catch (e) { console.error('Боксы: остатки не посчитаны:', e.message); }
const nodes = { 'Загрузить товары Paloma365': pages, 'Остатки из таблицы': stock || [], 'Фото сайта': photos };
const $ = n => ({ all: () => nodes[n], first: () => nodes[n][0] });
const catalog = new Function('$', fs.readFileSync('scripts/catalog.js', 'utf8'));
let rows = catalog($).map(o => o.json);

// Если остатки не загрузились — берём их из прошлой версии сайта, чтобы не показать всё как «нет в наличии»
if (!stock) {
  const prevQty = {};
  try {
    const prev = fs.readFileSync('index.html', 'utf8').match(/const DATA = (\[.*?\]);\nconst SHOP_WA/s);
    for (const r of JSON.parse(prev[1])) for (const c of JSON.parse(r.variants).colors) for (const s of c.sizes) prevQty[s.id] = s.qty;
  } catch (e) {}
  rows = rows.map(r => { const v = JSON.parse(r.variants); for (const c of v.colors) for (const s of c.sizes) s.qty = prevQty[s.id] ?? 1; return { ...r, variants: JSON.stringify(v) }; });
}

rows.sort((a, b) => String(a.title).localeCompare(String(b.title), 'ru'));
// Битые фото: Paloma хранит ссылку, а файла на storage нет (404) — такие фото на сайт не ставим
try {
  const all = [...new Set(rows.flatMap(r => JSON.parse(r.variants).colors.flatMap(c => c.images || [])))].filter(u => /^https?:/.test(u));
  const dead = new Set(); let i = 0;
  const worker = async () => { while (i < all.length) { const u = all[i++]; try { const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 8000); const r = await fetch(u, { method: 'HEAD', signal: ac.signal }); clearTimeout(t); if (r.status === 404 || r.status === 410) dead.add(u); } catch (e) {} } };
  await Promise.all(Array.from({ length: 16 }, worker));
  if (dead.size) {
    console.log('Битые фото (404):', dead.size);
    rows = rows.map(r => { const v = JSON.parse(r.variants); for (const c of v.colors) c.images = (c.images || []).filter(u => !dead.has(u)); const first = v.colors.find(c => c.images.length); return { ...r, image_url: dead.has(r.image_url) ? (first ? first.images[0] : '') : r.image_url, variants: JSON.stringify(v) }; });
  }
} catch (e) { console.log('Проверка фото пропущена:', e.message); }
// Самообслуживание в бутике: штрихкод на бирке → товар, размер, цена (штрихкоды и так напечатаны на бирках)
try {
  const byId = {};
  for (const r of rows) { const v = JSON.parse(r.variants); for (const c of v.colors) for (const z of (c.sizes || [])) byId[String(z.id)] = [r.title, c.name || '', z.s || '', z.price || r.price, (c.images && c.images[0]) || r.image_url || '', r.model_key]; }
  const bc = {};
  for (const p of pages) for (const it of (p.json.data || [])) {
    if (!it || it.deleted === true || !it.name || !Array.isArray(it.barcodes)) continue;
    const id = String(it.id), price = Math.round(Number(it.price) || 0); if (!price) continue;
    const site = byId[id];
    const row = site ? [site[0], site[1], site[2], price, site[4], site[5]] : [String(it.name).replace(/\\+/g, '/').replace(/\s+/g, ' ').trim(), '', '', price, '', ''];
    for (const b of it.barcodes) if (b) bc[String(b).trim()] = row;
  }
  fs.mkdirSync('scan', { recursive: true });
  const j = JSON.stringify(bc);
  let oldj = ''; try { oldj = fs.readFileSync('scan/items.json', 'utf8'); } catch (e) {}
  if (oldj !== j) { fs.writeFileSync('scan/items.json', j); console.log('Самообслуживание: штрихкодов', Object.keys(bc).length); }
} catch (e) { console.error('Штрихкоды для самообслуживания не записались:', e.message); }
const data = JSON.stringify(rows.map(r => ({ model_key: r.model_key, title: r.title, category_id: r.category_id, price: r.price, image_url: r.image_url, variants: r.variants }))).replace(/</g, '\\u003c');
// Курсы валют Нацбанка РК (тенге за 1 единицу) для цен в рублях, долларах, евро и т.д.
let RATES = null;
try {
  const d = new Date(Date.now() + 5 * 3600e3), dd = String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.' + d.getUTCFullYear();
  const xml = await (await fetch('https://nationalbank.kz/rss/get_rates.cfm?fdate=' + dd, { signal: AbortSignal.timeout(15000) })).text();
  const r = {};
  for (const m of xml.matchAll(/<item>\s*<fullname>[\s\S]*?<\/fullname>\s*<title>([A-Z]{3})<\/title>\s*<description>([\d.]+)<\/description>\s*<quant>(\d+)<\/quant>/g)) r[m[1]] = +(+m[2] / +m[3]).toFixed(4);
  if (!r.USD) for (const m of xml.matchAll(/<title>([A-Z]{3})<\/title>\s*<description>([\d.]+)<\/description>\s*<quant>(\d+)<\/quant>/g)) r[m[1]] = +(+m[2] / +m[3]).toFixed(4);
  if (r.USD && r.RUB) RATES = { date: dd, USD: r.USD, RUB: r.RUB, EUR: r.EUR, KGS: r.KGS, UZS: r.UZS };
  console.log('Курсы НБ РК на', dd, RATES ? `USD ${RATES.USD}, RUB ${RATES.RUB}` : 'не получены');
} catch (e) { console.log('Курсы не получены:', e.message); }
if (!RATES) { try { RATES = JSON.parse(fs.readFileSync('index.html', 'utf8').match(/const RATES = (\{.*?\});/)[1]); console.log('Беру прошлые курсы на', RATES.date); } catch (e) { RATES = { date: '', USD: 0, RUB: 0 }; } }
const ratesJson = JSON.stringify(RATES);
const html = fs.readFileSync('scripts/template.html', 'utf8').replace('__DATA__', () => data).replace('__RATES__', () => ratesJson).replace('__BOXSTOCK__', () => JSON.stringify(BOXSTOCK));
const old = fs.existsSync('index.html') ? fs.readFileSync('index.html', 'utf8') : '';

// Предпросмотр нового дизайна: /new/ (тот же каталог, другой шаблон)
if (fs.existsSync('scripts/template-new.html')) {
  fs.mkdirSync('new', { recursive: true });
  const nh = fs.readFileSync('scripts/template-new.html', 'utf8').replace('__DATA__', () => data).replace('__RATES__', () => ratesJson).replace('__BOXSTOCK__', () => JSON.stringify(BOXSTOCK));
  if (!fs.existsSync('new/index.html') || fs.readFileSync('new/index.html', 'utf8') !== nh) fs.writeFileSync('new/index.html', nh);
}
if (old === html) { console.log('Изменений нет'); } else { fs.writeFileSync('index.html', html); console.log('Сайт обновлён, моделей:', rows.length); }
// 2026-11-06T12:00:31Z
