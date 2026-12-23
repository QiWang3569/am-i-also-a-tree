// 从 20_源码/策划设计 的 04 HTML 与 02 文案包 抽取游戏数据 → src/data.json
// 用法：node scripts/extract-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(HERE, '..');
const SRC = path.resolve(GAME, '..', '..', '..', '20_源码', '策划设计');
const COPY = path.join(SRC, '02_文案包');

const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

/* ---------------- 04 HTML 数据 ---------------- */
function parseFlowData() {
  const html = read(path.join(SRC, '04_一局流程与数值图.html'));
  const start = html.indexOf('const NODE_DATA');
  const end = html.indexOf('function fmt(');
  if (start < 0 || end < 0) throw new Error('04 HTML 数据块定位失败');
  const code = html.slice(start, end) + '\n;({NODE_DATA, EVENT_DATA, DOOM_DATA, HIDDEN_DATA})';
  const ctx = vm.createContext({});
  return vm.runInContext(code, ctx);
}

/* ---------------- 03 HTML 数据 ---------------- */
function parseMindData() {
  const html = read(path.join(SRC, '03_结局分支思维导图.html'));
  const start = html.indexOf('const DATA = [');
  const end = html.indexOf('const NOTES = [');
  if (start < 0 || end < 0) throw new Error('03 HTML 数据块定位失败');
  const code = html.slice(start, end) + '\n;DATA';
  const ctx = vm.createContext({});
  return vm.runInContext(code, ctx);
}

/* ---------------- markdown 工具 ---------------- */
function sections(md) {
  const out = {};
  const parts = md.split(/^## +/m);
  for (let i = 1; i < parts.length; i++) {
    const nl = parts[i].indexOf('\n');
    const title = (nl < 0 ? parts[i] : parts[i].slice(0, nl)).trim();
    const body = nl < 0 ? '' : parts[i].slice(nl + 1);
    out[title] = body.trim();
  }
  return out;
}

function topTable(md) {
  const head = md.split(/^## +/m)[0];
  const rows = {};
  for (const line of head.split('\n')) {
    const m = line.match(/^\|\s*([^|]+?)\s*\|\s*(.*?)\s*\|\s*$/);
    if (m && !/^-+$/.test(m[1]) && m[1] !== '项') rows[m[1]] = m[2];
  }
  return rows;
}

function bullets(body) {
  if (!body) return [];
  const out = [];
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('- ')) out.push(line.slice(2).trim());
    else if (line.startsWith('-')) out.push(line.slice(1).trim());
    else if (out.length) out[out.length - 1] += line; // 续行
    else out.push(line);
  }
  return out.filter((s) => s && s !== '-');
}

function parseHint(body) {
  const lines = bullets(body);
  let locked = '', unlocked = '';
  for (const l of lines) {
    let m = l.match(/^未解锁时写[：:]\s*(.*)$/);
    if (m) { locked = m[1].trim(); continue; }
    m = l.match(/^解锁后写[：:]\s*(.*)$/);
    if (m) { unlocked = m[1].trim(); continue; }
  }
  return { locked, unlocked };
}

function tableRows(body) {
  const rows = [];
  for (const line of (body || '').split('\n')) {
    const m = line.match(/^\|\s*([^|]+?)\s*\|\s*(.*?)\s*\|\s*$/);
    if (!m) continue;
    if (/^-+$/.test(m[1]) || m[1] === '位置') continue;
    rows.push([m[1].trim(), m[2].trim()]);
  }
  return rows;
}

function titleName(md) {
  const m = md.match(/^# +(.+)$/m);
  return m ? m[1].trim() : '';
}

/* ---------------- 结尾卡 ---------------- */
const endings = [];
const codexCells = {}; // 图鉴格（按结局 key / place:地名）

function pushEnding(e) {
  endings.push(e);
  codexCells[e.key] = {
    key: e.key,
    group: e.group,
    name: e.name,
    place: e.place || '',
    state: e.state || '',
    type: e.type || '',
    tone: e.tone || '',
    locked: e.hintLocked || '',
    unlocked: e.hintUnlocked || '',
  };
}

function parseStandard(md, meta) {
  const rows = topTable(md);
  const secs = sections(md);
  const epi = bullets(secs['尾声（草稿）'] || secs['尾声'] || '');
  const img = bullets(secs['结局画面'] || '');
  const caption = bullets(secs['结局文案'] || '').join('\n');
  const hint = parseHint(secs['图鉴提示'] || '');
  const name = (rows['结局名'] || meta.fallbackName || '').trim();
  let type = rows['类型'] || '';
  let tone = rows['调性'] || '';
  if (!tone) {
    const tm = type.match(/（(暖|荒诞|悲凉|冷峻|中性)）/);
    if (tm) tone = tm[1];
  }
  const state = (rows['状态（六档）'] || '').replace(/（[^）]*）.*$/, '').trim();
  return {
    key: meta.key,
    name,
    group: meta.group,
    place: (rows['出生地'] || rows['归属出生地'] || meta.place || '').trim(),
    mother: (rows['母题'] || meta.mother || '').trim(),
    type,
    tone,
    state,
    epilogue: epi,
    image: img,
    caption,
    hintLocked: hint.locked,
    hintUnlocked: hint.unlocked,
    proposal: /提案/.test(type) || /提案/.test(rows['进度'] || ''),
  };
}

// 常规 14
const REG_KEY = {
  '都市街角_老地方': 'reg:都市街角:存续',
  '都市街角_在何方': 'reg:都市街角:向外',
  '都市街角_绿树成荫': 'reg:都市街角:共生',
  '都市街角_楼树共生': 'reg:都市街角:异化',
  '都市街角_刀下亡魂': 'reg:都市街角:消亡',
  '山涧溪畔_水边的老树': 'reg:山涧溪畔:存续',
  '山涧溪畔_顺流而下': 'reg:山涧溪畔:向外',
  '山涧溪畔_最后的夏天': 'reg:山涧溪畔:消亡',
  '老宅庭院_桂花落': 'reg:老宅庭院:存续',
  '老宅庭院_家庭成员': 'reg:老宅庭院:共生',
  '老宅庭院_孤独的守望者': 'reg:老宅庭院:消亡',
  '荒原公路_绿宝石': 'reg:荒原公路:存续',
  '荒原公路_随风去': 'reg:荒原公路:向外',
  '荒原公路_风沙之下': 'reg:荒原公路:消亡',
};
for (const f of fs.readdirSync(path.join(COPY, '06_结局', '常规')).filter((f) => f.endsWith('.md')).sort()) {
  const base = f.replace(/\.md$/, '');
  let key = REG_KEY[base];
  if (!key) throw new Error('未知常规结局文件: ' + base);
  const e = parseStandard(read(path.join(COPY, '06_结局', '常规', f)), { key, group: 'regular' });
  e.placeKey = base.split('_')[0];
  // 荒原「绿宝石」兼共生：存续与共生都用它（图鉴两格、结局卡一张）
  pushEnding(e);
}

// 末世 8
const DOOM_KEY = {
  '病毒_白雾散尽': ['doom:病毒:存续', '病毒 · 孢子雨'],
  '病毒_T05异化孢子树': ['doom:病毒:异化', '病毒 · 孢子雨'],
  '病毒_茧': ['doom:病毒:消亡', '病毒 · 孢子雨'],
  '气候_水生植物': ['doom:气候:异化', '气候 · 旱后大水'],
  '气候_落地生根': ['doom:气候:扩张', '气候 · 旱后大水'],
  '气候_无树生还': ['doom:气候:消亡', '气候 · 旱后大水'],
  '疯狂科学家_庇护所': ['doom:疯狂科学家:存续', '疯狂科学家 · 变异药剂'],
  '疯狂科学家_零号变异体': ['doom:疯狂科学家:异化', '疯狂科学家 · 变异药剂'],
};
for (const f of fs.readdirSync(path.join(COPY, '06_结局', '末世')).filter((f) => f.endsWith('.md')).sort()) {
  const base = f.replace(/\.md$/, '');
  const [key, mother] = DOOM_KEY[base] || [];
  if (!key) throw new Error('未知末世结局文件: ' + base);
  pushEnding(parseStandard(read(path.join(COPY, '06_结局', '末世', f)), { key, group: 'doom', mother }));
}

// 奇幻 3
const FANTASY = [
  ['幽灵树.md', 'fan:幽灵树', '幽灵树'],
  ['生命之树.md', 'fan:生命之树', '生命之树'],
  ['生命的另一种形式.md', 'fan:生命的另一种形式', '生命的另一种形式'],
];
for (const [f, key, name] of FANTASY) {
  const e = parseStandard(read(path.join(COPY, '06_结局', f)), { key, group: 'fantasy', fallbackName: name });
  e.name = name;
  pushEnding(e);
}

// 特殊 2
const SPECIAL = [
  ['又一天.md', 'sp:又一天', '又一天'],
  ['一亿年以后.md', 'sp:一亿年以后', '一亿年以后'],
];
for (const [f, key, name] of SPECIAL) {
  const e = parseStandard(read(path.join(COPY, '06_结局', f)), { key, group: 'special', fallbackName: name });
  e.name = name;
  if (key === 'sp:又一天') {
    e.hintLocked = '还差一种活法';
    e.blank = true;
  }
  pushEnding(e);
}

// 隐藏 5（04_奇幻结局，格式不一）
function parseHidden(f, key, name) {
  const md = read(path.join(COPY, '04_奇幻结局', f));
  const rows = topTable(md);
  const secs = sections(md);
  let img = [], caption = '', epi = [], steps = [];
  const tblBody = secs['文案（草稿）'] || secs['结局'] || '';
  const trows = tableRows(tblBody);
  if (trows.length) {
    for (const [k, v] of trows) {
      if (k === '结局画面') img.push(v);
      else if (k === '结局文案') caption = v;
      else if (/^前提铺垫|^达成/.test(k)) steps.push(v);
    }
  }
  if (!img.length && secs['结局画面']) img = bullets(secs['结局画面']);
  if (!caption && secs['结局文案']) caption = bullets(secs['结局文案']).join('\n');
  if (secs['尾声（草稿）'] || secs['尾声']) epi = bullets(secs['尾声（草稿）'] || secs['尾声']);
  if (!epi.length && !steps.length) {
    // 赛博古树：演化节点表的「可见的身体变化」列当「一路的变化」
    const evo = Object.keys(secs).find((k) => k.startsWith('演化节点'));
    if (evo) {
      for (const line of secs[evo].split('\n')) {
        const cells = line.split('|').map((s) => s.trim()).filter((s) => s !== '');
        if (cells.length >= 5 && /^\d\d /.test(cells[0])) {
          const change = cells[cells.length - 1].replace(/^[ABC](\s*\/\s*[ABC])?\s*[：:]\s*/, '').split('；')[0];
          steps.push(change);
        }
      }
    }
  }
  const hint = parseHint(secs['图鉴提示'] || '');
  let tone = rows['调性'] || '';
  let type = rows['类型'] || '';
  if (!type) {
    const tm = (titleName(md) + ' ' + (rows['结局'] || '') + ' ' + (rows['进度'] || '')).match(/隐藏结局/);
    type = tm ? '隐藏结局' : '';
  }
  const tm2 = (rows['结局'] || '').match(/·\s*([^（·]+?)\s*(（|$)/);
  return {
    key,
    name,
    group: 'hidden',
    place: (rows['归属出生地'] || rows['出生地'] || '').trim(),
    mother: '',
    type: type || '隐藏结局',
    tone,
    state: (rows['状态（六档）'] || '').replace(/（[^）]*）.*$/, '').trim(),
    epilogue: epi,
    steps,
    image: img,
    caption,
    hintLocked: hint.locked,
    hintUnlocked: hint.unlocked,
    proposal: /提案/.test(titleName(md)) || /提案/.test(rows['进度'] || '') || /（提案）/.test(rows['结局'] || ''),
  };
}
for (const [f, key, name] of [
  ['星际巨树.md', 'hid:星际巨树', '星际巨树'],
  ['赛博古树.md', 'hid:赛博古树', '赛博古树'],
  ['时间琥珀.md', 'hid:时间琥珀', '时间琥珀'],
  ['一棵烤树.md', 'hid:一棵烤树', '一棵烤树'],
  ['面目全非.md', 'hid:面目全非', '面目全非'],
]) {
  pushEnding(parseHidden(f, key, name));
}

/* ---------------- 结局文案与图鉴文字：只用 03 导图 ---------------- */
const cleanName = (s) => String(s || '').replace(/（提案）\s*$/, '').trim();
const mindByName = {};
for (const b of parseMindData()) {
  if (b.key === 'true') {
    const name = cleanName(String(b.title || '').replace(/^真结局\s*·\s*/, ''));
    mindByName[name] = { exp: '' };
    continue;
  }
  for (const g of b.groups || []) {
    if (g.leaves) {
      for (const l of g.leaves) mindByName[cleanName(l.name)] = { exp: l.exp || '' };
    }
    if (g.steps && g.exp) mindByName[cleanName(g.title)] = { exp: g.exp };
  }
}
for (const e of endings) {
  const m = mindByName[e.name];
  if (!m) throw new Error('03 导图缺少结局: ' + e.name);
  const keep = { key: e.key, name: e.name, group: e.group, place: e.place, mother: e.mother, type: e.type, tone: e.tone, state: e.state, exp: m.exp, proposal: e.proposal };
  if (e.placeKey) keep.placeKey = e.placeKey;
  if (e.blank) keep.blank = true;
  for (const k of Object.keys(e)) delete e[k];
  Object.assign(e, keep);
  codexCells[e.key].unlocked = e.exp || '';
  codexCells[e.key].locked = e.name === '又一天' ? '还差一种活法' : '';
}
for (const c of Object.values(codexCells)) {
  if (c.group === 'place') { c.locked = ''; c.unlocked = ''; }
}

/* ---------------- 出生地图鉴格 ---------------- */
for (const place of ['都市街角', '山涧溪畔', '老宅庭院', '荒原公路']) {
  codexCells['place:' + place] = {
    key: 'place:' + place,
    group: 'place',
    name: place,
    locked: '',
    unlocked: '',
  };
}

/* ---------------- 输出 ---------------- */
const CODEX_ORDER = [
  'place:都市街角', 'place:山涧溪畔', 'place:老宅庭院', 'place:荒原公路',
  'reg:都市街角:存续', 'reg:都市街角:向外', 'reg:都市街角:共生', 'reg:都市街角:异化', 'reg:都市街角:消亡',
  'reg:山涧溪畔:存续', 'reg:山涧溪畔:向外', 'reg:山涧溪畔:消亡',
  'reg:老宅庭院:存续', 'reg:老宅庭院:共生', 'reg:老宅庭院:消亡',
  'reg:荒原公路:存续', 'reg:荒原公路:向外', 'reg:荒原公路:消亡',
  'hid:星际巨树', 'hid:赛博古树', 'hid:时间琥珀', 'hid:一棵烤树', 'hid:面目全非',
  'fan:幽灵树', 'fan:生命之树', 'fan:生命的另一种形式',
  'doom:病毒:存续', 'doom:病毒:异化', 'doom:病毒:消亡',
  'doom:气候:异化', 'doom:气候:扩张', 'doom:气候:消亡',
  'doom:疯狂科学家:存续', 'doom:疯狂科学家:异化',
  'sp:一亿年以后', 'sp:又一天',
];
const codex = CODEX_ORDER.map((k) => {
  const c = codexCells[k];
  if (!c) throw new Error('图鉴格缺失: ' + k);
  return c;
});
const extraCells = Object.keys(codexCells).filter((k) => !CODEX_ORDER.includes(k));
if (extraCells.length) throw new Error('图鉴有未排入的格: ' + extraCells.join(','));

const flow = parseFlowData();
const data = {
  generatedAt: new Date().toISOString(),
  source: '策划设计/03_结局分支思维导图.html + 04_一局流程与数值图.html',
  places: flow.NODE_DATA,
  events: flow.EVENT_DATA,
  doom: flow.DOOM_DATA,
  hidden: flow.HIDDEN_DATA,
  endings,
  codex,
};
const out = path.join(GAME, 'src', 'data.json');
fs.writeFileSync(out, JSON.stringify(data, null, 1), 'utf8');

/* ---------------- 校验摘要 ---------------- */
const byGroup = {};
for (const e of endings) byGroup[e.group] = (byGroup[e.group] || 0) + 1;
console.log('endings', endings.length, byGroup, 'codex', codex.length);
console.log('places', data.places.map((p) => p.place + ':' + p.cards.length).join(' '), 'events', data.events.length, 'doom', data.doom.length, 'hidden', data.hidden.length);
for (const e of endings) {
  const miss = [];
  if (!e.name) miss.push('name');
  if (!e.exp && e.name !== '又一天') miss.push('exp');
  if (miss.length) console.log('  [缺]', e.key, e.name, miss.join(','));
}
const uniq = new Set(endings.map((e) => e.key));
console.log('unique ending keys', uniq.size);
