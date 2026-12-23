// 《一棵树》规则引擎（纯逻辑，不依赖 DOM）
// 规则来源：策划设计/04_一局流程与数值图.html · 03_结局分支思维导图.html · 01_策划案

import DATA from './data.json' with { type: 'json' };
import {
  PLACES, SEASONS, STAT_INIT, STAT_MAX, GROWTH, SILENT_POOL, TIERS, TIER_CARD,
  EVENT_BAG, DOOM_BY_MOTHER, WISHES, DRAW_TOOLS, DRAW_SEASONS, AUTO_POOL, PLACE_AUTO,
  CONTEXT_AUTO, CONTEXT_BY_EVENT, CTX_SEASONS, CTX_PLACES, EVENT_DB,
  TOTAL_BEATS, ADULT_BEAT, ageOf, youngYears, YOUNG_GAIN, eventAllowed, entryAllowed,
} from './content.js';

const PLACE_DATA = Object.fromEntries(DATA.places.map((p) => [p.place, p]));
const EVENT = Object.fromEntries(DATA.events.map((e) => [e[0], e]));
const DOOM_BY = Object.fromEntries(DATA.doom.map((d) => [d.mother, d]));
const ENDING = Object.fromEntries(DATA.endings.map((e) => [e.key, e]));

function hiddenByName(name) {
  return DATA.hidden.find((h) => h.name === name);
}
function hb(name, idx) {
  return hiddenByName(name).blocks[idx];
}
function row(r) {
  return { key: r[0], text: r[1], delta: r[2], after: r[3] || '' };
}
function seqOf(label) {
  const m = String(label || '').match(/(\d+)/);
  return m ? +m[1] : 0;
}
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function randInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}
function pickOf(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}
function lcsLen(a, b) {
  const n = a.length; const m = b.length; let dp = new Uint16Array(m + 1);
  for (let i = 1; i <= n; i++) {
    let prev = 0;
    for (let j = 1; j <= m; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[m];
}
function sameEndingLine(after, key) {
  const e = ENDING[key];
  if (!after || !e || !e.exp) return false;
  const minLen = Math.min(after.length, e.exp.length);
  if (minLen < 10) return false;
  return lcsLen(after, e.exp) / minLen >= 0.6;
}

// 节点卡按编号索引（排期直接用编号，不依赖卡面标注的拍号）
const NODE_BY_ID = {};
for (const p of DATA.places) {
  for (const c of p.cards) NODE_BY_ID[c[0]] = c;
}

// 16 拍排期：前 7 拍只生长，另插成年前专属节点（C1 / S2 / Y1 / Y2 / Y4 / W2，40 岁后不再出现）；第 8 拍（40 年）起进入成年，其余固定节点、人际互动与随机事件都在这里
// main 可填节点编号 / 'R06' / 'STORY0-2'；third 可填 'omen:key' / 'R06'；freeMain / freeThird 给随机事件或生命之树
// 老宅的落花小拍（alt2）只在春天：第 10 拍固定为春，Y3（夏）排到第 15 拍
const SCHEDULES = {
  '都市街角@street': {
    main: { 4: 'C1', 9: 'C2', 10: 'C3', 11: 'C4', 12: 'C5', 13: 'C6', 16: 'N1' },
    third: { 9: 'omen:cyber0', 10: 'omen:cyber1', 11: 'omen:cyber2', 12: 'omen:cyber3', 13: 'omen:cyber4' },
    freeMain: [8, 14, 15], freeThird: [8, 14, 15, 16], events: [5, 6], arc: 9,
  },
  '都市街角@research': {
    main: { 4: 'C1', 9: 'C2', 10: 'C3', 11: 'C4', 12: 'C5', 13: 'C6', 14: 'R06', 16: 'N1' },
    third: { 8: 'omen:star0', 9: 'R06', 10: 'omen:star1', 11: 'R06', 12: 'omen:star2' },
    freeMain: [8, 15], freeThird: [13, 14, 15, 16], events: [3, 3],
  },
  '山涧溪畔': {
    main: { 3: 'S2', 8: 'S4', 9: 'S1', 11: 'S3', 12: 'S5', 16: 'N2' },
    third: { 8: 'omen:amber0', 9: 'omen:amber1', 10: 'omen:amber2' },
    freeMain: [10, 13, 14, 15], freeThird: [11, 12, 13, 14, 15, 16], events: [5, 7], life: true, lifeBeat: 13,
  },
  '老宅庭院': {
    main: { 1: 'Y1', 3: 'Y2', 4: 'Y4', 11: 'STORY0', 12: 'STORY1', 13: 'Y5', 14: 'STORY2', 15: 'Y3', 16: 'N3' },
    third: { 8: 'omen:alt0', 9: 'omen:alt1', 10: 'omen:alt2', 11: 'omen:alt3', 15: 'omen:ghost0' },
    freeMain: [8, 9, 10], freeThird: [12, 13, 14, 16], events: [4, 5],
  },
  '荒原公路': {
    main: { 3: 'W2', 8: 'W1', 10: 'W3', 11: 'W4', 15: 'N4', 16: 'W6' },
    third: {},
    freeMain: [9, 12, 13, 14], freeThird: [8, 9, 10, 11, 12, 13, 14, 15, 16], events: [5, 7], life: true, lifeBeat: 12,
  },
};
function schKey(place, sub) {
  return place === '都市街角' ? `都市街角@${sub === 'research' ? 'research' : 'street'}` : place;
}
function schOf(run) {
  return SCHEDULES[schKey(run.place, run.sub)];
}

/* ================= 开局 ================= */

export function randomBirthplace(rng) {
  const idx = Math.min(3, Math.floor(rng() * 4));
  const place = PLACES[idx];
  let sub = '';
  if (place === '都市街角') sub = rng() < 0.3 ? 'research' : 'street';
  return { place, sub };
}

export function seasonOf(run, beat) {
  const s = run && run.seasons;
  const pool = s || SEASONS;
  return pool[clamp(beat, 1, pool.length) - 1];
}
const SEASON_CYCLE = ['春', '夏', '秋', '冬'];

// 季节只能停在当季或前进一季（春→夏→秋→冬→春），且一局内四季都要出现；
// cons[b] 为该拍允许的季节（来自该拍固定卡的事件数据库），null 不限
function makeSeasons(rng, n, cons) {
  const allow = (b, i) => !cons[b] || cons[b].includes(SEASON_CYCLE[i]);
  const memo = new Map();
  const can = (b, i, mask) => {
    if (!allow(b, i)) return false;
    if (b === n) return mask === 15;
    const key = ((b * 4 + i) << 4) | mask;
    if (memo.has(key)) return memo.get(key);
    let res = false;
    for (const j of [i, (i + 1) % 4]) {
      if (can(b + 1, j, mask | (1 << j))) { res = true; break; }
    }
    memo.set(key, res);
    return res;
  };
  const starts = [0, 1, 2, 3].filter((i) => can(1, i, 1 << i));
  if (!starts.length) return SEASONS.slice(0, n);
  let i = starts[Math.floor(rng() * starts.length) % starts.length];
  const out = [SEASON_CYCLE[i]];
  let mask = 1 << i;
  for (let b = 2; b <= n; b++) {
    const opts = [i, (i + 1) % 4].filter((j) => can(b, j, mask | (1 << j)));
    i = opts.length > 1 && rng() < 0.5 ? opts[0] : opts[opts.length - 1];
    out.push(SEASON_CYCLE[i]);
    mask |= 1 << i;
  }
  return out;
}

function fixedConstraints(place, sub, n) {
  const sch = SCHEDULES[schKey(place, sub)];
  const cons = new Array(n + 1).fill(null);
  const add = (beat, allowed) => {
    if (!allowed) return;
    cons[beat] = cons[beat] ? cons[beat].filter((s) => allowed.includes(s)) : allowed.slice();
  };
  const cardSeasons = (ref) => {
    if (!ref) return null;
    if (ref.startsWith('STORY')) return EVENT_DB.R16.seasons || null;
    return (EVENT_DB[ref] && EVENT_DB[ref].seasons) || null;
  };
  for (const [bs, ref] of Object.entries(sch.main)) add(+bs, cardSeasons(ref));
  for (const [bs, ref] of Object.entries(sch.third)) {
    add(+bs, ref.startsWith('omen:') ? cardSeasons(ref.slice(5)) : cardSeasons(ref));
  }
  return cons;
}

function makePlan(run) {
  const { place, sub, rng } = run;
  const sch = SCHEDULES[schKey(place, sub)];
  const n = TOTAL_BEATS;
  run.seasons = makeSeasons(rng, n, fixedConstraints(place, sub, n));
  const plan = { mainEvent: {}, thirdEvent: {} };
  const bag = shuffle(EVENT_BAG, rng);
  const pick = (beat) => {
    const age = ageOf(place, beat);
    const season = seasonOf(run, beat);
    for (let i = bag.length - 1; i >= 0; i--) {
      if (eventAllowed(bag[i], age, place, season)) return bag.splice(i, 1)[0];
    }
    return null;
  };
  // 先排第 3 小拍的自由拍，再排主处境，保证生命之树的拍位空着；同一拍最多 1 个随机事件
  const slots = [
    ...shuffle(sch.freeThird, rng).map((b) => ({ b, slot: 'third' })),
    ...shuffle(sch.freeMain, rng).map((b) => ({ b, slot: 'main' })),
  ];
  const kTarget = randInt(rng, sch.events[0], sch.events[1]);
  let k = 0;
  for (const s of slots) {
    if (k >= kTarget) break;
    if (plan.mainEvent[s.b] || plan.thirdEvent[s.b]) continue;
    const id = pick(s.b);
    if (!id) continue;
    if (s.slot === 'main') plan.mainEvent[s.b] = id; else plan.thirdEvent[s.b] = id;
    k++;
  }
  return plan;
}

export function newRun({ place, sub = '', mode = 'immersive', rng = Math.random, unlocked = [] } = {}) {
  if (!PLACE_DATA[place]) throw new Error('未知出生地: ' + place);
  if (place === '都市街角' && !sub) sub = 'street';
  const run = {
    place, sub, mode, rng,
    unlocked: unlocked instanceof Set ? new Set(unlocked) : new Set(unlocked),
    stats: { ...STAT_INIT },
    marks: { 扩散标记: 0, 风险: 0 },
    riskBy: { 病毒: 0, 气候: 0, 疯狂科学家: 0 },
    beat: 0,
    queue: [],
    current: null,
    finished: false,
    result: null,
    phase: 'beat',
    doom: null,
    doomLog: null,
    rollLog: [],
    flags: {
      star: { step1: false, step2: false },
      amber: { step1: false, step2: false },
      alt: { step1: false, step2: false, step3: false, bond: 0 },
      ghost: { stories: 0 },
      life: { wishes: 0, stage: 'wish' },
      r06: 0,
      r06Instant: false,
      anyOmen: false,
    },
    tracks: { minW: 60, minN: 50, minH: 70, maxBond: 0, maxCover: 10, maxSize: 10, maxSpread: 0, maxMark: 0, riskMax: 0 },
    plan: null,
    silentBag: {},
    autoRun: 0,
    autoBag: [],
    ctxBags: {},
    weather: null,
    history: [],
    last: null,
  };
  run.plan = makePlan(run);
  return run;
}

export function startRun(opts) {
  const run = newRun(opts);
  enterBeat(run, 1);
  advance(run);
  return run;
}

/* ================= 数值 ================= */

function updateTracks(run) {
  const s = run.stats; const t = run.tracks; const m = run.marks;
  t.minW = Math.min(t.minW, s.水分);
  t.minN = Math.min(t.minN, s.养分);
  t.minH = Math.min(t.minH, s.健康);
  t.maxBond = Math.max(t.maxBond, s.牵绊);
  t.maxCover = Math.max(t.maxCover, s.覆盖);
  t.maxSize = Math.max(t.maxSize, s.体量);
  t.maxSpread = Math.max(t.maxSpread, m.扩散标记);
  t.maxMark = Math.max(t.maxMark, s.印记);
  t.riskMax = Math.max(t.riskMax, m.风险);
}

export function applyDelta(run, delta) {
  const popups = [];
  if (!delta) return popups;
  for (const m of delta.matchAll(/风险\+(\d+)（([^）]+)）/g)) {
    const n = +m[1]; const who = m[2];
    const before = run.marks.风险;
    run.marks.风险 = clamp(before + n, 0, STAT_MAX.隐藏风险);
    run.riskBy[who] = (run.riskBy[who] || 0) + n;
    popups.push({ name: '隐藏风险', delta: run.marks.风险 - before, hidden: true, mother: who });
  }
  for (const m of delta.matchAll(/(体量|覆盖|深处|水分|养分|健康|牵绊|印记|异兆|扩散标记)([+-])(\d+)/g)) {
    const name = m[1];
    const d = (m[2] === '-' ? -1 : 1) * (+m[3]);
    if (name in run.stats) {
      const before = run.stats[name];
      // 末世段内健康允许跌破 0，收束小拍后再按 ≤ 0 判消亡
      const lo = name === '健康' && run.phase === 'doom' ? -Infinity : 0;
      run.stats[name] = clamp(before + d, lo, STAT_MAX[name]);
      popups.push({ name, delta: run.stats[name] - before, hidden: name === '印记' || name === '异兆' });
    } else if (name === '扩散标记') {
      const before = run.marks.扩散标记;
      run.marks.扩散标记 = clamp(before + d, 0, STAT_MAX.扩散标记);
      popups.push({ name: '扩散标记', delta: run.marks.扩散标记 - before, hidden: true });
    }
    updateTracks(run);
  }
  return popups;
}

/* ================= 排期 ================= */

const STORY_IDS = ['R16', 'R17', 'R18'];
function storyStep(run, idx, slot) {
  if (idx == null || run.flags.ghost.stories < idx) return null;
  return { t: 'event', id: STORY_IDS[idx], slot };
}

function lifeActive(run) {
  const sch = schOf(run);
  return !!sch.life && run.beat >= (sch.lifeBeat || 13) && run.stats.牵绊 >= 60;
}
function lifeOmenKey(run) {
  return run.flags.life.stage === 'wish' ? 'life_wish' : 'life_warm';
}

function omenReady(run, key) {
  switch (key) {
    case 'amber1': return run.flags.amber.step1;
    case 'amber2': return run.flags.amber.step2;
    case 'star1': return run.flags.star.step1;
    case 'star2': return run.flags.star.step2;
    case 'alt1': return run.flags.alt.step1;
    case 'alt2': return run.flags.alt.step2;
    case 'alt3': return run.flags.alt.step3;
    case 'ghost0': return run.flags.ghost.stories >= 3;
    default: return true;
  }
}

function thirdFor(run, beat) {
  const ref = schOf(run).third[beat];
  if (ref) {
    if (ref === 'R06') return { t: 'event', id: 'R06', slot: 'third' };
    if (ref.startsWith('omen:')) {
      const key = ref.slice(5);
      const season = seasonOf(run, beat);
      if (omenReady(run, key) && eventAllowed(key, ageOf(run.place, beat), run.place, season)) return { t: 'omen', key, slot: 'third' };
    }
  }
  if (run.plan.thirdEvent[beat]) return { t: 'event', id: run.plan.thirdEvent[beat], slot: 'third' };
  return null;
}

const STREET_ARC = ['typhoon', 'aftermath', 'flood', 'flood2'];

function activeCtx(run, beat = run.beat) {
  const sch = schOf(run);
  let key = null;
  if (sch.arc && beat >= sch.arc && beat < sch.arc + STREET_ARC.length) key = STREET_ARC[beat - sch.arc];
  else if (run.weather && beat <= run.weather.until) key = run.weather.key;
  if (!key) return null;
  const season = seasonOf(run, beat);
  const ss = CTX_SEASONS[key];
  if (ss && !ss.includes(season)) return null;
  const pp = CTX_PLACES[key];
  if (pp && !pp.includes(run.place)) return null;
  return key;
}

function noteWeather(run, step) {
  let hit = null;
  if (step.t === 'event' && CONTEXT_BY_EVENT[step.id]) hit = CONTEXT_BY_EVENT[step.id];
  else if (step.t === 'omen' && step.key === 'star1') hit = ['thunder', 2];
  if (!hit) return;
  let until = run.beat + hit[1] - 1;
  if (hit[0] !== 'scorch') {
    const s = seasonOf(run, run.beat);
    let end = run.beat;
    while (end < TOTAL_BEATS && seasonOf(run, end + 1) === s) end++;
    until = Math.min(until, end);
  }
  run.weather = { key: hit[0], until };
}

function pickCtxEntry(run, ctx) {
  const age = ageOf(run.place, run.beat);
  const season = seasonOf(run, run.beat);
  const ok = (CONTEXT_AUTO[ctx] || []).filter((e) => entryAllowed(e, age, run.place, season));
  if (!ok.length) return { text: '外面安静了一阵。', delta: '无变化' };
  if (!run.ctxBags[ctx] || !run.ctxBags[ctx].length) run.ctxBags[ctx] = shuffle(ok, run.rng);
  let entry = run.ctxBags[ctx].pop();
  while (entry && !entryAllowed(entry, age, run.place, season)) entry = run.ctxBags[ctx].pop();
  if (!entry) { run.ctxBags[ctx] = shuffle(ok, run.rng); entry = run.ctxBags[ctx].pop(); }
  return entry || ok[0];
}

function autoEntryOk(entry, run, season) {
  return entryAllowed(entry, ageOf(run.place, run.beat), run.place, season);
}

function nextAutoStep(run) {
  const ctx = activeCtx(run);
  if (ctx) return { t: 'auto', entry: pickCtxEntry(run, ctx), slot: 'auto' };
  const season = seasonOf(run, run.beat);
  const fill = () => {
    const all = AUTO_POOL.concat(PLACE_AUTO[run.place] || []);
    run.autoBag = shuffle(all.filter((e) => autoEntryOk(e, run, season)), run.rng);
  };
  if (!run.autoBag.length) fill();
  let entry = run.autoBag.pop();
  while (entry && !autoEntryOk(entry, run, season)) entry = run.autoBag.pop();
  if (!entry) {
    fill();
    entry = run.autoBag.pop();
  }
  return { t: 'auto', entry, slot: 'auto' };
}

function stepIsAuto(run, step) {
  switch (step.t) {
    case 'silent': case 'notice': case 'auto': return true;
    case 'growth': return run.beat >= ADULT_BEAT;
    case 'node': return !!step.card[5];
    case 'event': return !!EVENT[step.id][4];
    case 'omen': return step.key === 'amber2';
    default: return false;
  }
}

function pickSilent(run, beat) {
  const age = ageOf(run.place, beat);
  const season = seasonOf(run, beat);
  const ok = [];
  for (let i = 0; i < SILENT_POOL.length; i++) {
    if (entryAllowed(SILENT_POOL[i], age, run.place, season)) ok.push(i);
  }
  if (!ok.length) return 0;
  if (!run.silentBag[beat] || !run.silentBag[beat].length) run.silentBag[beat] = shuffle(ok, run.rng);
  const idx = run.silentBag[beat].pop();
  return ok.includes(idx) ? idx : ok[Math.floor(run.rng() * ok.length) % ok.length];
}

function buildBeatSteps(run, beat) {
  const steps = [];
  const sch = schOf(run);
  let youngQuiet = false;
  const emit = (step) => {
    if (!step) return;
    if (stepIsAuto(run, step)) {
      run.autoRun++;
    } else {
      if (!step.chain) {
        const gap = beat > ADULT_BEAT ? 3 : (youngQuiet ? 0 : 1);
        while (run.autoRun < gap) {
          steps.push(nextAutoStep(run));
          run.autoRun++;
        }
        if (beat <= ADULT_BEAT) youngQuiet = true;
      }
      run.autoRun = 0;
    }
    noteWeather(run, step);
    steps.push(step);
  };
  const quietStep = () => {
    const ctx = activeCtx(run, beat);
    if (ctx) return { t: 'auto', entry: pickCtxEntry(run, ctx), slot: 'main' };
    return { t: 'silent', idx: pickSilent(run, beat), slot: 'main' };
  };
  // 头 40 年只生长：第 1–7 拍每拍三选一（可插成年前专属节点），第 8 拍自动补足到 40 年（3 米多）；40 年起才有随机事件、成年的节点与异兆
  if (youngYears(run.place, beat) > 0) emit({ t: 'growth', slot: 'growth' });
  const ref = sch.main[beat];
  if (beat < ADULT_BEAT) {
    if (ref && ref !== 'R06' && !ref.startsWith('STORY')) emit({ t: 'node', card: NODE_BY_ID[ref], slot: 'main' });
    return steps;
  }
  let step = null;
  if (ref === 'R06') step = { t: 'event', id: 'R06', slot: 'main' };
  else if (ref && ref.startsWith('STORY')) step = storyStep(run, +ref.slice(5), 'main');
  else if (ref) step = { t: 'node', card: NODE_BY_ID[ref], slot: 'main' };
  if (!step && run.plan.mainEvent[beat]) step = { t: 'event', id: run.plan.mainEvent[beat], slot: 'main' };
  if (!step && lifeActive(run)) step = { t: 'omen', key: lifeOmenKey(run), slot: 'main' };
  if (!step) step = quietStep();
  emit(step);
  emit(thirdFor(run, beat));
  return steps;
}

function enterBeat(run, beat) {
  run.beat = beat;
  run.queue.push(...buildBeatSteps(run, beat));
}

/* ================= 异兆小拍 / 演化节点 ================= */

const CYBER_TITLES = ['台风断线', '枯萎的枝干', '泡水的旧电器', '翻倒的车', '市政的智能化改造'];
const CYBER_TAGS = ['台风断线', '枯萎的枝干', '泡水的旧电器', '翻倒的车', '市政的智能化改造'];
const DECLINE_AFTER = {
  star0: '窗里的光亮了几天，你照旧晒太阳、喝水。',
  star1: '雷声滚过去，瓶子还在他手里。',
  star2: '土里的残液慢慢渗走了，你照旧长自己的。',
  amber0: '树洞里空空的，那点细响停了一阵才又响起来。',
  amber1: '树脂被你蹭到了树皮上，树洞口还是空着。',
  alt0: '蜡笔在纸上沙沙地响，她画完就跑开了。',
  alt2: '她仰头等了很久，本子上那朵花一直空着。',
  ghost0: '夜里很静，你睡了过去。',
  life_wish: '许愿的人站了一会儿，轻声叹了口气，走了。',
};

function omenDef(run, key) {
  if (key.startsWith('cyber')) {
    const i = +key.slice(5);
    const b = hb('赛博古树', i);
    return { title: CYBER_TITLES[i], tag: `演化节点 ${i + 1}/5 · ${CYBER_TAGS[i]}`, desc: b.desc, opts: b.opts.map(row) };
  }
  switch (key) {
    case 'star0': { const b = hb('星际巨树', 0); return { title: '窗里的光', desc: b.desc, opts: [row(b.opts[0]), { key: 'B', text: '不理它，照常过自己的日子', delta: '无变化', after: DECLINE_AFTER.star0 }] }; }
    case 'star1': { const b = hb('星际巨树', 1); return { title: '雷雨天', desc: b.desc, opts: [row(b.opts[0]), { key: 'B', text: '悄悄看着，不出声', delta: '无变化', after: DECLINE_AFTER.star1 }] }; }
    case 'star2': { const b = hb('星际巨树', 2); return { title: '土里的残液', desc: b.desc, opts: [row(b.opts[0]), { key: 'B', text: '不喝，把根扭向别处', delta: '无变化', after: DECLINE_AFTER.star2 }] }; }
    case 'amber0': { const b = hb('时间琥珀', 0); return { title: '树洞里的细响', desc: b.desc, opts: [row(b.opts[0]), { key: 'B', text: '把树洞掏开看看', delta: '无变化', after: DECLINE_AFTER.amber0 }] }; }
    case 'amber1': { const b = hb('时间琥珀', 1); return { title: '树脂往下淌', desc: b.desc, opts: [row(b.opts[0]), { key: 'B', text: '把树脂抹到一边', delta: '无变化', after: DECLINE_AFTER.amber1 }] }; }
    case 'amber2': { const b = hb('时间琥珀', 2); return { title: '裹紧了', desc: b.desc, opts: [], auto: { delta: '', after: '树脂完全裹紧了它，你周边的环境似乎发生了变化。' } }; }
    case 'alt0': { const b = hb('生命的另一种形式', 0); return { title: '画本上的树', desc: b.desc, opts: [row(b.opts[0]), { key: 'B', text: '一动不动', delta: '无变化', after: DECLINE_AFTER.alt0 }] }; }
    case 'alt1': {
      const b = hb('生命的另一种形式', 1);
      const tool = pickOf(run.rng, DRAW_TOOLS);
      const sea = pickOf(run.rng, DRAW_SEASONS);
      return { title: '换了画具', desc: `她长高了一些，换了${tool}，画下${sea}。`, opts: [
        { key: 'A', text: b.opts[0][1], delta: b.opts[0][2], after: b.opts[0][3] },
        { key: 'B', text: '一动不动', delta: '无变化', after: `${tool}的味道飘在树下，她画完，把本子合上了。` },
      ] };
    }
    case 'alt2': { const b = hb('生命的另一种形式', 2); return { title: '画到花', desc: b.desc, opts: [row(b.opts[0]), { key: 'B', text: '不落花', delta: '无变化', after: DECLINE_AFTER.alt2 }] }; }
    case 'alt3': { const b = hb('生命的另一种形式', 3); return { title: '埋在土里的画本', desc: b.desc, opts: [{ key: 'A', text: b.opts[0][1], delta: b.opts[0][2], after: b.opts[0][3] }, { key: 'B', text: '触碰', delta: '无变化', after: b.opts[1][3] }] }; }
    case 'alt3b': return { title: '画外的声音', desc: '你听到了一个声音：「愿不愿意到画里看看？」', opts: [
      { key: 'A', text: '愿意', delta: '', after: hb('生命的另一种形式', 3).opts[1][3] },
      { key: 'B', text: '不愿意', delta: '无变化', after: '根尖在封皮上停了一会儿，慢慢缩了回去。' },
    ] };
    case 'ghost0': { const b = hb('幽灵树', 1); return { title: '夜里的思念', desc: b.desc, opts: [row(b.opts[0]), { key: 'B', text: '不去想，照常睡去', delta: '无变化', after: DECLINE_AFTER.ghost0 }] }; }
    case 'life_wish': {
      const b = hb('生命之树', 0);
      const wish = pickOf(run.rng, WISHES);
      return { title: '有人许愿', desc: `有人在你面前停下，低声许下一个愿：${wish}。`, opts: [
        { key: 'A', text: '用叶子回应', delta: '异兆+1', after: b.opts[0][3] },
        { key: 'B', text: '不回应', delta: '无变化', after: DECLINE_AFTER.life_wish },
      ] };
    }
    case 'life_warm': {
      const b = hb('生命之树', 3);
      const re = run.flags.life.stage === 'warm_reask';
      return { title: '枝头的暖流', desc: re ? '又一股暖流汇在枝头，比上一回更沉、更暖。' : b.desc, opts: [
        { key: 'A', text: '结果', delta: '牵绊 ≥ 60、异兆 ≥ 1 时达成', after: b.opts[0][3] },
        { key: 'B', text: '暗自消化', delta: '各项指标增长变快，过一阵再问一遍', after: b.opts[1][3], grow: '体量+5，覆盖+5，深处+5，水分+5，养分+5，健康+5' },
      ] };
    }
  }
  return { title: key, desc: '', opts: [] };
}

/* ================= 抽卡 ================= */

function makeCard(run, step) {
  switch (step.t) {
    case 'node': {
      const c = step.card; const auto = c[5];
      return {
        kind: 'node', meta: step, id: c[0], title: c[1],
        tag: `${auto ? '自动节点' : '固定节点'} · ${c[2]}`,
        desc: c[3], opts: auto ? [] : c[4].map(row),
        auto: auto ? { delta: auto[0], after: auto[1] } : null,
        slot: step.slot,
      };
    }
    case 'event': {
      const e = EVENT[step.id]; const auto = e[4];
      return {
        kind: 'event', meta: step, id: e[0], title: e[1], tag: `随机事件 · ${e[0]}`,
        desc: e[2], opts: auto ? [] : e[3].map(row),
        auto: auto ? { delta: auto[0], after: auto[1] } : null,
        slot: step.slot,
      };
    }
    case 'silent': {
      const s = SILENT_POOL[step.idx];
      const pool = s.opts.filter((o) => o.delta && o.delta !== '无变化');
      const o = pickOf(run.rng, pool);
      return { kind: 'silent', meta: step, title: s.title, tag: '静默小拍', desc: s.desc, opts: [], auto: { delta: o.delta, after: o.after }, slot: step.slot };
    }
    case 'growth': {
      const yrs = youngYears(run.place, run.beat);
      if (run.beat >= ADULT_BEAT) {
        const g = yrs * YOUNG_GAIN;
        return {
          kind: 'growth', meta: step, title: GROWTH.title, tag: '生长小拍 · 自动',
          desc: '身子往上拔，根往深处探，枝条朝外铺开。',
          opts: [],
          auto: {
            delta: `体量+${g}，覆盖+${g}，深处+${g}`,
            after: '你长成了一棵像样的树。',
          },
          slot: 'growth',
        };
      }
      const b = yrs * YOUNG_GAIN;
      const extra = Math.max(1, Math.round(yrs / 2));
      const opts = GROWTH.opts.map((g) => ({
        key: g.key,
        text: g.text,
        delta: ['体量', '覆盖', '深处'].map((k) => `${k}+${b + (g.focus === k ? extra : 0)}`).join('，'),
        after: g.after,
      }));
      return { kind: 'growth', meta: step, title: GROWTH.title, tag: `生长小拍 · 这 ${yrs} 年`, desc: GROWTH.desc, opts, auto: null, slot: 'growth' };
    }
    case 'auto':
      return { kind: 'auto', meta: step, title: '', tag: '自动小拍', desc: '', opts: [], auto: { delta: step.entry.delta, after: step.entry.text }, slot: 'auto' };
    case 'omen': {
      const def = omenDef(run, step.key);
      return { kind: 'omen', meta: step, omenKey: step.key, title: def.title, tag: def.tag || '异兆小拍', desc: def.desc, opts: def.opts || [], auto: def.auto || null, slot: step.slot };
    }
    case 'notice':
      return { kind: 'notice', meta: step, title: '许愿的人越来越多了', tag: '自动小拍', desc: hb('生命之树', 1).desc, opts: [], auto: { delta: '', after: '叶子还是那么多，只是每一片都觉得累。' }, slot: 'auto' };
    case 'doom': {
      const E = run.doom.E;
      if (step.part === 'ev') {
        const desc = (E.evDesc.find((x) => x[0] === run.place) || E.evDesc[0])[1];
        return { kind: 'doom', meta: step, title: `${E.id} · ${E.name}`, tag: '末世段 · 第 1 小拍 · 事件卡', desc, opts: E.ev.map(row), auto: null, slot: 'doom' };
      }
      if (step.part === 'sv') {
        const opts = E.sv.slice(0, 3).map(row);
        if (run.stats.牵绊 >= 60 && run.stats.健康 >= 50) {
          opts.push({ key: '另', text: '选「结果」', delta: '牵绊 ≥ 60 · 健康 ≥ 50 时多出', after: '枝头结出金色的生命之果，暖光顺着根须淌遍了全身，根边的人都围了过来。', special: true });
        }
        return { kind: 'doom', meta: step, title: '求生小拍', tag: '末世段 · 第 2 小拍 · 求生小拍', desc: E.svDesc, opts, auto: null, slot: 'doom' };
      }
      return { kind: 'doom', meta: step, title: '收束小拍', tag: '末世段 · 第 3 小拍 · 收束小拍', desc: E.clDesc || '', opts: E.cl.map(row), auto: null, slot: 'doom' };
    }
  }
  return { kind: 'unknown', meta: step, title: '', desc: '', opts: [], auto: null };
}

/* ================= 结局 ================= */

function finish(run, key, info = {}) {
  if (run.finished) return;
  run.finished = true;
  run.queue.length = 0;
  run.current = null;
  const e = ENDING[key];
  run.result = { key, name: e ? e.name : key, group: e ? e.group : '', info };
}

function tierCond(t, run) {
  const s = run.stats;
  switch (t) {
    case '消亡': return s.健康 <= 0;
    case '异化': return s.印记 >= 4;
    case '共生': return s.牵绊 >= 60;
    case '扩张': return s.覆盖 >= 70 || s.体量 >= 70;
    case '扩散': return run.marks.扩散标记 >= 2;
    default: return true;
  }
}

function zeroDeviation(run) {
  const t = run.tracks; const s = run.stats;
  return !run.flags.anyOmen && run.flags.ghost.stories < 3 && s.异兆 === 0 && t.riskMax === 0 && t.minH > 0
    && t.minW >= 30 && t.minN >= 30 && t.maxBond < 60 && t.maxCover < 70 && t.maxSize < 70
    && t.maxSpread < 2 && t.maxMark <= 2;
}

// 先见众生：四地常规各 1、奇幻侧（隐藏/奇幻）1、末世 1、悲剧侧 1、喜剧侧 1
export function hasXianJian(unlocked) {
  const keys = [...unlocked];
  const regularByPlace = PLACES.every((p) => keys.some((k) => k.startsWith('reg:' + p + ':')));
  const fantasySide = keys.some((k) => k.startsWith('hid:') || k.startsWith('fan:'));
  const doom = keys.some((k) => k.startsWith('doom:'));
  let sad = false; let warm = false;
  for (const k of keys) {
    const e = ENDING[k];
    if (!e) continue;
    if (e.tone === '悲凉') sad = true;
    if (e.tone === '暖' || e.tone === '荒诞') warm = true;
  }
  return regularByPlace && fantasySide && doom && sad && warm;
}

function settleRegular(run) {
  const p = run.place;
  const hitIdx = TIERS.findIndex((t) => tierCond(t, run));
  let key = null; let tier = '';
  for (let j = hitIdx; j < TIERS.length; j++) {
    const card = TIER_CARD[p][TIERS[j]];
    if (!card) continue;
    if (j === hitIdx || tierCond(TIERS[j], run)) { key = card; tier = TIERS[j]; break; }
  }
  if (!key) { key = TIER_CARD[p]['存续']; tier = '存续'; }
  let finalKey = key;
  if (tier === '存续' && zeroDeviation(run) && hasXianJian(run.unlocked)) finalKey = 'sp:又一天';
  finish(run, finalKey, { settledTier: TIERS[hitIdx], mappedTier: tier, zeroDev: zeroDeviation(run) });
}

function settleDoom(run) {
  const d = run.doom; const s = run.stats;
  let key; let status = ''; let roll = null;
  if (d.mother === '病毒') {
    if (s.健康 <= 0) { key = 'doom:病毒:消亡'; status = '消亡'; }
    else if (s.印记 >= 4 || d.dir === '异化向') { key = 'doom:病毒:异化'; status = '异化'; }
    else { key = 'doom:病毒:存续'; status = '存续'; }
  } else if (d.mother === '气候') {
    if (s.健康 <= 0) { key = 'doom:气候:消亡'; status = '消亡'; }
    else if (s.印记 >= 4 || d.dir === '异化向') { key = 'doom:气候:异化'; status = '异化'; }
    else { key = 'doom:气候:扩张'; status = '扩张'; }
  } else {
    if (d.dir === '存续向' && s.健康 > 0) { key = 'doom:疯狂科学家:存续'; status = '存续'; }
    else { key = 'doom:疯狂科学家:异化'; status = '异化'; }
  }
  if (status === '存续' && s.健康 >= 45) {
    const p = key === 'doom:疯狂科学家:存续' ? 0.05 : 0.8;
    const destroyed = run.rng() < p;
    roll = { label: '一亿年以后', p, destroyed };
    run.rollLog.push({ kind: '亿年', beat: run.beat, p, ok: destroyed });
    if (destroyed) key = 'sp:一亿年以后';
  }
  finish(run, key, { doom: true, mother: d.mother, dir: d.dir, status, roll });
}

function pickMother(run) {
  const r = run.riskBy;
  const max = Math.max(r.病毒, r.气候, r.疯狂科学家);
  const cands = Object.keys(r).filter((k) => r[k] === max);
  return cands[Math.floor(run.rng() * cands.length) % cands.length];
}

function startDoom(run, mother) {
  const E = DOOM_BY[mother];
  run.phase = 'doom';
  run.flags.r06Instant = false;
  run.doom = { id: E.id, E, mother, dir: null, atBeat: run.beat };
  run.queue.push({ t: 'doom', part: 'ev', slot: 'doom', chain: true }, { t: 'doom', part: 'sv', slot: 'doom', chain: true }, { t: 'doom', part: 'cl', slot: 'doom', chain: true });
}

/* ================= 选项结算 ================= */

const OMEN_ENTER = {
  star0: ['A'], star1: ['A'], star2: ['A'],
  amber0: ['A'], amber1: ['A'],
  alt0: ['A'], alt1: ['A'], alt2: ['A'], alt3: ['B'], alt3b: ['A'],
  ghost0: ['A'],
  life_wish: ['A'], life_warm: ['A'],
  cyber0: ['B'], cyber1: ['A'], cyber2: ['A', 'B'], cyber3: ['A', 'B'], cyber4: ['A'],
};

function resolveOmen(run, key, k, ctx) {
  const f = run.flags;
  switch (key) {
    case 'star0': if (k === 'A') f.star.step1 = true; break;
    case 'star1': if (k === 'A') f.star.step2 = true; break;
    case 'star2':
      if (k === 'A') {
        if (run.stats.异兆 >= 2 && run.stats.养分 >= 50 && run.stats.健康 >= 50) finish(run, 'hid:星际巨树', { via: 'omen' });
        else ctx.after = '残液吸进根里，身子却没什么动静——好像还差一点什么。';
      }
      break;
    case 'amber0': if (k === 'A') f.amber.step1 = true; break;
    case 'amber1': if (k === 'A') f.amber.step2 = true; break;
    case 'amber2':
      if (k === 'auto') {
        if (run.stats.异兆 >= 2) finish(run, 'hid:时间琥珀', { via: 'omen' });
        else ctx.after = '树脂裹紧了它，可边上的季节还是老样子。';
      }
      break;
    case 'alt0': if (k === 'A') { f.alt.step1 = true; f.alt.bond += 15; } break;
    case 'alt1': if (k === 'A') { f.alt.step2 = true; f.alt.bond += 15; } break;
    case 'alt2': if (k === 'A') { f.alt.step3 = true; f.alt.bond += 15; } break;
    case 'alt3':
      if (k === 'B') run.queue.unshift({ t: 'omen', key: 'alt3b', slot: 'third', chain: true });
      break;
    case 'alt3b':
      if (k === 'A') {
        if (run.stats.牵绊 + f.alt.bond >= 60 && run.stats.异兆 >= 2) finish(run, 'fan:生命的另一种形式', { via: 'omen' });
        else ctx.after = '你应了一声，声音却散在了风里——好像还差一点什么。';
      }
      break;
    case 'ghost0':
      if (k === 'A') {
        applyDelta(run, '异兆+1');
        if (f.ghost.stories >= 3 && run.stats.牵绊 >= 60 && run.stats.异兆 >= 1) finish(run, 'fan:幽灵树', { via: 'omen' });
        else ctx.after = '你朝着那点动静静下来，院墙边空空荡荡，什么也没有。';
      }
      break;
    case 'life_wish': {
      const L = f.life;
      if (k === 'A') {
        L.wishes++;
        if (L.wishes >= 3) { run.queue.unshift({ t: 'notice', slot: 'auto' }); run.autoRun++; }
      }
      L.stage = 'warm';
      break;
    }
    case 'life_warm': {
      const L = f.life;
      const re = L.stage === 'warm_reask';
      if (k === 'A') {
        if (run.stats.牵绊 >= 60 && run.stats.异兆 >= 1) { finish(run, 'fan:生命之树', { via: 'omen' }); break; }
        ctx.after = re ? '枝头又鼓了一下，还是没结出果子。那股暖流慢慢散在了枝桠里。' : '枝头鼓起一个小包，又慢慢平了下去——好像还差一点什么。';
        L.stage = 'wish';
      } else {
        ctx.extraDelta = '体量+5，覆盖+5，深处+5，水分+5，养分+5，健康+5';
        L.stage = re ? 'wish' : 'warm_reask';
      }
      break;
    }
    case 'cyber0': if (k === 'C') finish(run, 'hid:一棵烤树', { via: 'omen' }); break;
    case 'cyber4':
      if (k === 'A') finish(run, 'hid:赛博古树', { via: 'omen' });
      else if (k === 'B') {
        const ok = run.rng() < 0.5;
        ctx.roll = { label: '剥落机械制品', p: 0.5, ok };
        run.rollLog.push({ kind: '赛博', beat: run.beat, p: 0.5, ok });
        if (ok) ctx.after = '你把机械一件一件剥下来，剥到最后，露出来的还是自己的树皮——一棵寻常的树。';
        else { ctx.after = '你一点点把身上的机械剥下来，剥到后来，连树皮也跟着一起掉了。'; finish(run, 'hid:面目全非', { via: 'omen' }); }
      }
      break;
    default: break;
  }
}

function resolveDoom(run, part, k, ctx, after) {
  const d = run.doom;
  if (part === 'ev') {
    const DIRS = {
      E1: { A: '存续向', B: '异化向', C: '消亡向' },
      E2: { A: '消亡向', B: '扩张向', C: '异化向' },
      E3: { A: '存续向', B: '异化向', C: '不成为庇护所' },
    };
    d.dir = DIRS[d.id][k] || null;
    if (k) {
      const cand = {
        E1: { A: 'doom:病毒:存续', B: 'doom:病毒:异化', C: 'doom:病毒:消亡' },
        E2: { A: 'doom:气候:消亡', B: 'doom:气候:扩张', C: 'doom:气候:异化' },
        E3: { A: 'doom:疯狂科学家:存续', B: 'doom:疯狂科学家:异化', C: 'doom:疯狂科学家:异化' },
      }[d.id]?.[k];
      if (cand && sameEndingLine(after, cand)) ctx.after = '';
    }
  } else if (part === 'sv') {
    if (k === '另') finish(run, 'fan:生命之树', { via: 'doom' });
  }
}

export function choose(run, key) {
  const card = run.current;
  if (!card || run.finished) return null;
  const meta = card.meta;
  const ctx = { after: null, roll: null, extraDelta: null };
  let opt = null; let after = ''; let popups = [];
  if (card.auto) {
    popups = applyDelta(run, card.auto.delta);
    after = card.auto.after || '';
    if (meta.t === 'omen') resolveOmen(run, meta.key, 'auto', ctx);
  } else {
    opt = card.opts.find((o) => o.key === key);
    if (!opt) return null;
    popups = applyDelta(run, opt.delta);
    after = opt.after || '';
    if (meta.t === 'node') {
      if (/被伐/.test(opt.delta)) finish(run, TIER_CARD[run.place]['消亡'], { reason: '被伐' });
    } else if (meta.t === 'event') {
      if (meta.id === 'R06' && opt.key === 'B') {
        run.flags.r06++;
        if (run.flags.r06 >= 3) run.flags.r06Instant = true;
      } else if (STORY_IDS.includes(meta.id) && opt.key === 'A') {
        run.flags.ghost.stories++;
      }
    } else if (meta.t === 'omen') {
      if ((OMEN_ENTER[meta.key] || []).includes(opt.key)) run.flags.anyOmen = true;
      resolveOmen(run, meta.key, opt.key, ctx);
    } else if (meta.t === 'doom') {
      resolveDoom(run, meta.part, opt.key, ctx, after);
    }
  }
  if (ctx.extraDelta) {
    popups = popups.concat(applyDelta(run, ctx.extraDelta));
  }
  if (ctx.after != null) after = ctx.after;
  if (run.finished && run.result && sameEndingLine(after, run.result.key)) after = '';

  const rec = {
    beat: run.beat,
    kind: card.kind,
    title: card.title,
    tag: card.tag,
    optKey: opt ? opt.key : 'auto',
    optText: opt ? opt.text : '',
    delta: opt ? opt.delta : (card.auto ? card.auto.delta : ''),
    after,
    popups,
    roll: ctx.roll,
  };
  run.history.push(rec);
  run.last = rec;

  // 健康归零：当场收束为消亡（末世段与已结束的除外）
  if (!run.finished && run.phase === 'beat' && run.stats.健康 <= 0) {
    finish(run, TIER_CARD[run.place]['消亡'], { reason: '健康归零' });
  }
  return rec;
}

export function advance(run) {
  for (;;) {
    if (run.finished) { run.current = null; return null; }
    if (run.queue.length) {
      const step = run.queue.shift();
      run.current = makeCard(run, step);
      return run.current;
    }
    if (run.phase === 'doom') {
      settleDoom(run);
      run.current = null;
      return null;
    }
    // 一拍结束：拍末掷骰（第 8 拍 / 40 年起）
    if (run.beat >= ADULT_BEAT) {
      if (run.flags.r06Instant) {
        run.rollLog.push({ kind: '当场兑现', beat: run.beat, p: 1, ok: true });
        startDoom(run, '疯狂科学家');
        continue;
      }
      if (run.marks.风险 > 0) {
        const p = Math.min(0.6, run.marks.风险 * 0.1);
        const hit = run.rng() < p;
        run.rollLog.push({ kind: '风险', beat: run.beat, p, ok: hit });
        if (hit) { startDoom(run, pickMother(run)); continue; }
      }
    }
    if (run.beat >= TOTAL_BEATS) {
      settleRegular(run);
      run.current = null;
      return null;
    }
    enterBeat(run, run.beat + 1);
  }
}

export function endingOf(key) {
  return ENDING[key] || null;
}

export function codexCells() {
  return DATA.codex;
}
