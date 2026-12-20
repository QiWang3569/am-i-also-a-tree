import './styles.css';
import { Diorama } from './scene.js';
import * as E from './engine.js';
import { ageOf, SEASONS, PANEL_STATS, STAT_LABEL, STAT_MAX } from './content.js';
import { artOf } from './art.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CELLS = E.codexCells();
const TOTAL_CELLS = CELLS.length;
const CODEX_KEY = 'yikeshu_codex_v1';
const START_STATS = { 体量: 10, 覆盖: 10, 深处: 10, 水分: 60, 养分: 50, 健康: 70, 牵绊: 0, 印记: 0, 异兆: 0 };

function loadCodex() {
  try {
    const v = JSON.parse(localStorage.getItem(CODEX_KEY) || '[]');
    return Array.isArray(v) ? v.filter((k) => typeof k === 'string') : [];
  } catch { return []; }
}
function saveCodex() {
  try { localStorage.setItem(CODEX_KEY, JSON.stringify(codex)); } catch { /* 无痕模式等：忽略 */ }
}
let codex = loadCodex();
function unlock(key) {
  if (codex.includes(key)) return false;
  codex.push(key); saveCodex();
  return true;
}

let playModePainted = null;

const S = {
  mode: 'immersive',
  screen: 'title',
  rolling: false,
  rollTimer: null,
  rollTimer2: null,
  pending: null,
  run: null,
  phase: 'card',
  codexBack: 'title',
  added: false,
  feed: [],
  lastBeat: 0,
  pick: null,
  cell: null,
  next: false,
};

const canvas = $('#scene');
const stage = $('#stage');
const pageBody = $('#page-body');
const modal = $('#modal');
let diorama = null;
try {
  diorama = new Diorama(canvas);
} catch (err) {
  console.error(err);
  $('#stage').classList.add('no-webgl');
}

/* ---------------- 流水节奏控制 ---------------- */

let flowToken = 0;
let pending = null;

function schedule(fn, ms) {
  if (pending) { clearTimeout(pending.id); pending = null; }
  const token = flowToken;
  const id = setTimeout(() => {
    if (pending && pending.id === id) pending = null;
    if (token === flowToken) fn();
  }, ms);
  pending = { id, fn };
}
function skipWait() {
  if (!pending) return;
  const { id, fn } = pending;
  clearTimeout(id);
  pending = null;
  fn();
}
// 不设时限，等玩家点「继续」或按空格再继续
function waitFor(fn) {
  if (pending) { clearTimeout(pending.id); pending = null; }
  const token = flowToken;
  pending = { id: null, fn: () => { if (token === flowToken) fn(); } };
}
function cancelFlow() {
  flowToken++;
  if (pending) { clearTimeout(pending.id); pending = null; }
  S.pick = null;
  S.cell = null;
  S.next = false;
}
function readMs(text) {
  return Math.max(1500, Math.min(5200, 1200 + String(text || '').length * 42));
}

/* ---------------- 小工具 ---------------- */

function seasonOf(run, beat) {
  const pool = (run && run.seasons) || SEASONS;
  return pool[Math.max(0, Math.min(pool.length - 1, beat - 1))];
}
function toneClass(tone) {
  return { 暖: 'tone-warm', 悲凉: 'tone-sad', 荒诞: 'tone-odd', 冷峻: 'tone-cool' }[tone] || '';
}

function stageUpdate() {
  const run = S.run;
  const placeEl = $('#stage-place');
  const seasonEl = $('#stage-season');
  if (S.screen === 'play' && run) {
    stage.dataset.place = run.place;
    stage.dataset.mood = run.phase === 'doom' ? 'doom' : '';
    placeEl.textContent = run.place;
    placeEl.hidden = false;
    seasonEl.hidden = false;
    seasonEl.textContent = seasonOf(run, run.beat);
    seasonEl.className = `season-tag s-${seasonOf(run, run.beat)}`;
  } else if (S.screen === 'opening' && S.pending) {
    stage.dataset.place = S.pending.place;
    stage.dataset.mood = '';
    placeEl.textContent = S.pending.place;
    placeEl.hidden = false;
    seasonEl.hidden = true;
    seasonEl.textContent = '';
    seasonEl.className = 'season-tag';
  } else if ((S.screen === 'ending' || S.screen === 'codex') && run && run.result) {
    const e = E.endingOf(run.result.key);
    stage.dataset.place = run.place;
    stage.dataset.mood = e ? (e.tone === '悲凉' ? 'sad' : e.group === 'doom' ? 'doom' : e.group === 'fantasy' || e.group === 'hidden' ? 'wonder' : '') : '';
    placeEl.textContent = run.place;
    placeEl.hidden = false;
    seasonEl.hidden = true;
    seasonEl.textContent = '';
    seasonEl.className = 'season-tag';
  } else {
    stage.dataset.place = 'title';
    stage.dataset.mood = '';
    stage.dataset.season = '';
    stage.dataset.weather = '';
    placeEl.hidden = true;
    seasonEl.hidden = true;
    placeEl.textContent = '';
    seasonEl.textContent = '';
    seasonEl.className = 'season-tag';
  }
}

// 当前卡面与结果文字：场景据此判断风雨雪（没写明就按季节随机）
function sceneText() {
  const it = S.feed[S.feed.length - 1];
  if (!it || it.t !== 'card') return '';
  const c = it.card;
  const parts = [c.title, c.desc];
  for (const o of c.opts || []) parts.push(o.text);
  if (it.rec && it.rec.after) parts.push(it.rec.after);
  else if (!it.rec && c.auto && c.auto.after) parts.push(c.auto.after);
  return parts.filter(Boolean).join(' ');
}

function sceneView() {
  const run = S.run;
  if (!run) return null;
  return {
    stats: run.stats,
    marks: run.marks,
    phase: run.phase,
    mother: run.doom?.mother,
    season: seasonOf(run, run.beat),
    place: run.place,
    sub: run.sub,
    beat: run.beat,
    age: ageOf(run.place, run.beat),
    text: sceneText(),
  };
}

/* ---------------- 标题页 ---------------- */

function titleHTML() {
  const n = CELLS.filter((c) => codex.includes(c.key)).length;
  return `
  <div class="screen screen-title">
    <h1 class="title">一棵树</h1>
    <p class="subtitle">我也曾为生存而挣扎，那我也是一棵树吗？</p>
    <div class="modes" role="radiogroup" aria-label="游玩模式">
      <button class="mode-card ${S.mode === 'immersive' ? 'on' : ''}" role="radio" aria-checked="${S.mode === 'immersive'}" data-act="mode" data-mode="immersive">
        <span class="mode-name">沉浸模式</span>
        <span class="mode-desc">（无数据面板）</span>
      </button>
      <button class="mode-card ${S.mode === 'classic' ? 'on' : ''}" role="radio" aria-checked="${S.mode === 'classic'}" data-act="mode" data-mode="classic">
        <span class="mode-name">经典模式</span>
        <span class="mode-desc">（展现数据面板）</span>
      </button>
    </div>
    <div class="title-actions">
      ${S.rolling
        ? `<button class="btn-ink btn-big" data-act="start" disabled><span class="rolling">风正把你吹向 · <b id="roll-name">……</b></span></button>`
        : `<button class="btn-ink btn-big" data-act="start">随风落地</button>`}
      <button class="btn-link" data-act="codex" data-back="title">图鉴 <span class="codex-count">${n} / ${TOTAL_CELLS}</span></button>
    </div>
    <p class="title-hint">空格可继续翻页 · 有选择时按 A / B / C</p>
  </div>`;
}

function startRolling() {
  if (S.rolling) return;
  cancelFlow();
  S.rolling = true;
  const pick = E.randomBirthplace(Math.random);
  render();
  const names = ['都市街角', '山涧溪畔', '老宅庭院', '荒原公路'];
  let i = Math.floor(Math.random() * names.length);
  S.rollTimer = setInterval(() => {
    i = (i + 1 + Math.floor(Math.random() * 2)) % names.length;
    const cur = $('#roll-name');
    if (cur) cur.textContent = names[i];
  }, 85);
  const started = performance.now();
  const finish = () => {
    if (performance.now() - started < 1150) { S.rollTimer2 = setTimeout(finish, 60); return; }
    clearInterval(S.rollTimer);
    S.rolling = false;
    S.pending = pick;
    S.screen = 'opening';
    unlock('place:' + pick.place);
    onEnterOpening();
  };
  S.rollTimer2 = setTimeout(finish, 1150);
}

function onEnterOpening() {
  if (diorama) {
    diorama.setPlace(S.pending.place, S.pending.sub);
    diorama.setEnding(null);
    diorama.setView({ stats: START_STATS, marks: { 扩散标记: 0, 风险: 0 }, phase: 'beat', season: '春', beat: 1, age: 2 });
  }
  render();
}

/* ---------------- 开场页 ---------------- */

function openingHTML() {
  return `
  <div class="screen screen-opening">
    <h2 class="opening-place">${esc(S.pending.place)}</h2>
    <div class="row-actions">
      <button class="btn-ink btn-big" data-act="begin">开始抽芽</button>
      <button class="btn-link" data-act="reroll">换一阵风</button>
      <button class="btn-link" data-act="title">合上手账</button>
    </div>
  </div>`;
}

function beginRun() {
  cancelFlow();
  const p = S.pending;
  const run = E.startRun({ place: p.place, sub: p.sub, mode: S.mode, rng: Math.random, unlocked: codex });
  S.run = run;
  S.phase = 'card';
  S.feed = [];
  S.lastBeat = 0;
  S.next = false;
  S.screen = 'play';
  if (diorama) {
    diorama.setPlace(run.place, run.sub);
    diorama.setEnding(null);
    diorama.setView(sceneView());
  }
  flowNext();
}

/* ---------------- 游玩页：纵向流水 ---------------- */

function flowNext() {
  const run = S.run;
  if (!run) return;
  if (run.finished || !run.current) { goEnding(); return; }
  S.next = false;
  if (run.beat !== S.lastBeat) {
    S.lastBeat = run.beat;
    S.phase = 'wait';
    S.feed.push({ t: 'beat', beat: run.beat, age: ageOf(run.place, run.beat), season: seasonOf(run, run.beat), fresh: true });
    render();
    if (diorama) diorama.setView(sceneView());
    const card = run.current;
    schedule(() => { if (S.run === run && run.current === card) showCard(card); }, 620);
    return;
  }
  showCard(run.current);
}

function showCard(card) {
  const run = S.run;
  if (!run || run.current !== card) return;
  S.feed.push({ t: 'card', card, state: 'open', rec: null, fresh: true });
  S.phase = 'card';
  S.next = false;
  if (diorama) diorama.setView(sceneView());
  if (card.auto) {
    render();
    const wait = Math.max(1300, Math.min(4200, 1000 + String(card.desc || '').length * 36));
    schedule(() => resolveCard(null), wait);
  } else {
    S.pick = card;
    render();
  }
}

function resolveCard(key) {
  const run = S.run;
  if (!run || S.phase !== 'card') return;
  const it = S.feed[S.feed.length - 1];
  if (!it || it.t !== 'card' || it.state !== 'open') return;
  const card = it.card;
  if (run.current !== card) return;
  if (!card.auto) {
    if (key == null || !card.opts.some((o) => o.key === key)) return;
    S.pick = null;
  }
  if (pending) { clearTimeout(pending.id); pending = null; }
  const rec = E.choose(run, card.auto ? null : key);
  if (!rec) return;
  it.state = 'done';
  it.rec = rec;
  it.fresh = true;
  S.phase = 'result';
  if (diorama) diorama.setView(sceneView());
  // 这一年的最后一张卡（或整局结束）不自动翻页：亮出「继续」按钮，等玩家看完再点
  if (run.finished || run.queue.length === 0) {
    S.next = true;
    render();
    waitFor(() => { if (run.finished) goEnding(); else advanceFlow(); });
  } else {
    render();
    schedule(() => advanceFlow(), readMs(rec.after));
  }
}

function advanceFlow() {
  const run = S.run;
  if (!run) return;
  S.next = false;
  if (run.finished) { goEnding(); return; }
  E.advance(run);
  if (diorama) diorama.setView(sceneView());
  if (run.finished || !run.current) { goEnding(); return; }
  S.phase = 'card';
  flowNext();
}

function statView(k) {
  const v = S.run.stats[k];
  const max = STAT_MAX[k] || 100;
  const pct = Math.max(0, Math.min(100, (v / max) * 100));
  const alarm = max === 100;
  const cls = alarm ? (v <= 0 ? 'zero' : pct < 30 ? 'low' : '') : '';
  return { v, pct, cls };
}
function statPill(k) {
  const { v, pct, cls } = statView(k);
  return `<div class="stat ${cls}" data-stat="${esc(k)}" title="${esc(STAT_LABEL[k] || k)}">
    <span class="stat-name">${esc(STAT_LABEL[k] || k)}</span>
    <span class="stat-bar"><i style="width:${pct}%"></i></span>
    <span class="stat-val">${v}</span>
  </div>`;
}
function updateStats(panel) {
  for (const el of panel.querySelectorAll('.stat')) {
    const { v, pct, cls } = statView(el.dataset.stat);
    el.classList.toggle('low', cls === 'low');
    el.classList.toggle('zero', cls === 'zero');
    const bar = el.querySelector('.stat-bar i');
    const val = el.querySelector('.stat-val');
    if (bar) bar.style.width = pct + '%';
    if (val && val.textContent !== String(v)) val.textContent = String(v);
  }
}
function classicPanelHTML() {
  const run = S.run;
  return `
  <section class="classic-panel">
    <div class="stats-grid">${PANEL_STATS.map(statPill).join('')}</div>
  </section>`;
}

const FEEL_WORDS = {
  体量: { up: '你感觉自己又长大了', down: '身子轻了些' },
  覆盖: { up: '枝叶又伸展开了一些', down: '枝叶稀疏了一点' },
  深处: { up: '根又往下探了探', down: '根往回缩了缩' },
  水分: { up: '你觉得润了些', down: '有点渴' },
  养分: { up: '身上有了力气', down: '有点饿' },
  健康: { up: '你觉得舒服了些', down: '你觉得很不舒服' },
};
function feelPopsHTML(popups) {
  const list = visPops(popups);
  if (!list.length) return '';
  return `<p class="pops">${list.map((p) => {
    const w = FEEL_WORDS[p.name];
    if (!w) return '';
    const up = p.delta > 0;
    const tone = up ? 'good' : p.name === '健康' ? 'bad' : 'warn';
    return `<span class="pop ${tone}">${esc(up ? w.up : w.down)}</span>`;
  }).join('')}</p>`;
}

function visPops(popups) {
  return (popups || []).filter((p) => p.delta !== 0 && !p.hidden && PANEL_STATS.includes(p.name));
}
function popsHTML(popups) {
  const list = visPops(popups);
  if (!list.length) return '';
  return `<p class="pops">${list.map((p) => {
    const name = STAT_LABEL[p.name] || p.name;
    const sign = p.delta > 0 ? '+' : '';
    return `<span class="pop ${p.delta > 0 ? 'up' : 'down'}">${esc(name)} ${sign}${p.delta}</span>`;
  }).join('')}</p>`;
}

function optionsHTML(card) {
  return `<div class="opts">
    ${card.opts.map((o) => `<button class="opt ${o.special ? 'special' : ''}" data-act="choose" data-key="${esc(o.key)}">
      <span class="opt-key">${esc(o.key)}</span>
      <span class="opt-body"><span class="opt-text">${esc(o.text)}</span></span>
    </button>`).join('')}
  </div>`;
}

function feedCardHTML(it, isLast) {
  const card = it.card;
  const rec = it.rec;
  const done = it.state === 'done';
  const live = !done && isLast;
  const isAuto = !!card.auto;
  const after = done && rec.after && rec.after !== card.desc ? rec.after : '';
  return `<div class="feed-item ${live && isAuto ? 'live auto' : ''} ${it.fresh ? 'fresh' : ''}">
    ${card.desc ? `<p class="fi-text">${esc(card.desc)}</p>` : ''}
    ${done ? `${after ? `<p class="fi-text">${esc(after)}</p>` : ''}${S.mode === 'classic' ? popsHTML(rec.popups) : feelPopsHTML(rec.popups)}` : ''}
  </div>`;
}

function oneFeedHTML(it, isLast) {
  if (it.t === 'beat') {
    return `<p class="feed-time ${it.fresh ? 'fresh' : ''}"><span class="age-label">第 ${it.age} 个春秋</span><span class="season-tag s-${esc(it.season)}">${esc(it.season)}</span></p>`;
  }
  return feedCardHTML(it, isLast);
}
function feedHTML() {
  const last = S.feed.length - 1;
  return `<div class="feed">${S.feed.map((it, i) => oneFeedHTML(it, i === last)).join('')}</div>`;
}
function fillCard(node, it) {
  if (it.state !== 'done' || node.dataset.done === '1') return;
  node.dataset.done = '1';
  node.classList.remove('live', 'auto', 'fresh');
  const rec = it.rec;
  if (!rec) return;
  const after = rec.after && rec.after !== it.card.desc ? rec.after : '';
  if (after) node.insertAdjacentHTML('beforeend', `<p class="fi-text fresh">${esc(after)}</p>`);
  const pops = S.mode === 'classic' ? popsHTML(rec.popups) : feelPopsHTML(rec.popups);
  if (pops) node.insertAdjacentHTML('beforeend', pops);
}
function restyleFeedPops(feed) {
  for (let i = 0; i < S.feed.length; i++) {
    const it = S.feed[i];
    const node = feed.children[i];
    if (!node || it.t !== 'card' || it.state !== 'done' || !it.rec) continue;
    const old = node.querySelector('.pops');
    if (old) old.remove();
    const pops = S.mode === 'classic' ? popsHTML(it.rec.popups) : feelPopsHTML(it.rec.popups);
    if (pops) node.insertAdjacentHTML('beforeend', pops);
  }
}
function patchFeed(feed) {
  const have = feed.childElementCount;
  for (let i = 0; i < have && i < S.feed.length; i++) {
    const it = S.feed[i];
    if (it.t === 'card') fillCard(feed.children[i], it);
  }
  for (let i = have; i < S.feed.length; i++) {
    feed.insertAdjacentHTML('beforeend', oneFeedHTML(S.feed[i], true));
  }
}
function syncPlayChrome(screen) {
  const run = S.run;
  const block = screen.querySelector('.beat-block');
  const tag = block.querySelector('.doom-tag');
  if (run.phase === 'doom') {
    const label = `末世段 · ${run.doom.mother}`;
    if (!tag) block.insertAdjacentHTML('beforeend', `<span class="doom-tag">${esc(label)}</span>`);
    else if (tag.textContent !== label) tag.textContent = label;
  } else if (tag) tag.remove();
  const modeBtn = screen.querySelector('[data-act="toggle-mode"]');
  if (modeBtn) {
    const label = S.mode === 'classic' ? '切到沉浸模式' : '切到经典模式';
    if (modeBtn.textContent !== label) modeBtn.textContent = label;
  }
  const nextFoot = screen.querySelector('.feed-foot');
  if (nextFoot) {
    nextFoot.hidden = !S.next;
    const nextBtn = nextFoot.querySelector('.feed-next');
    const label = run.finished ? '结局 →' : '继续 →';
    if (nextBtn && nextBtn.textContent !== label) nextBtn.textContent = label;
  }
  const sticky = screen.querySelector('.play-sticky');
  const panel = sticky.querySelector('.classic-panel');
  if (S.mode === 'classic') {
    if (!panel) sticky.insertAdjacentHTML('beforeend', classicPanelHTML());
    else updateStats(panel);
  } else if (panel) panel.remove();
}
function patchPlay() {
  const screen = pageBody.querySelector('.screen-play');
  if (!screen || pageBody.dataset.screen !== 'play' || !S.run) return false;
  const feed = screen.querySelector('.feed');
  const modeChanged = playModePainted != null && playModePainted !== S.mode;
  syncPlayChrome(screen);
  if (feed) {
    if (modeChanged) restyleFeedPops(feed);
    patchFeed(feed);
    feed.scrollTop = feed.scrollHeight;
  }
  playModePainted = S.mode;
  return true;
}

function playHTML() {
  const run = S.run;
  const doom = run.phase === 'doom';
  return `
  <div class="screen screen-play">
    <div class="play-sticky">
      <div class="play-bar">
        <div class="beat-block">
          <span class="play-place">${esc(run.place)}</span>
          ${doom ? `<span class="doom-tag">末世段 · ${esc(run.doom.mother)}</span>` : ''}
        </div>
        <div class="head-tools">
          <span class="play-hint">空格继续</span>
          <button class="tool" data-act="toggle-mode" title="切换沉浸 / 经典">${S.mode === 'classic' ? '切到沉浸模式' : '切到经典模式'}</button>
          <button class="tool" data-act="quit" title="回到封面">合上手账</button>
        </div>
      </div>
      ${S.mode === 'classic' ? classicPanelHTML() : ''}
    </div>
    ${feedHTML()}
    <div class="feed-foot"${S.next ? '' : ' hidden'}><button class="feed-next btn-ink" data-act="next">${run.finished ? '结局 →' : '继续 →'}</button></div>
  </div>`;
}

/* ---------------- 结局页 ---------------- */

function goEnding() {
  const run = S.run;
  if (!run || !run.result) return;
  cancelFlow();
  const ending = E.endingOf(run.result.key);
  S.added = unlock(run.result.key);
  S.screen = 'ending';
  S.phase = 'done';
  S.next = false;
  playModePainted = null;
  if (diorama) {
    diorama.setPlace(run.place, run.sub);
    diorama.setEnding(ending);
    diorama.setView(sceneView());
  }
  render();
}

function endingBodyHTML(e) {
  const src = artOf(e.name);
  const plate = src
    ? `<img class="ending-plate" src="${esc(src)}" alt="${esc(e.name)}">`
    : `<div class="art-placeholder"><span class="art-watermark">结局图 · 待补</span></div>`;
  return `
    <figure class="ending-art">
      ${plate}
    </figure>
    ${e.exp ? `<p class="ending-exp">${esc(e.exp)}</p>` : ''}`;
}

function endingHTML() {
  const run = S.run;
  const e = E.endingOf(run.result.key);
  const n = CELLS.filter((c) => codex.includes(c.key)).length;
  return `
  <div class="screen screen-ending ${toneClass(e.tone)}">
    <h2 class="ending-name">${esc(e.name)}${S.added ? '<span class="new-seal">新收录</span>' : ''}</h2>
    ${endingBodyHTML(e)}
    <div class="row-actions">
      <button class="btn-ink btn-big" data-act="start">从零开始</button>
      <button class="btn-link" data-act="codex" data-back="ending">图鉴 <span class="codex-count">${n} / ${TOTAL_CELLS}</span></button>
      <button class="btn-link" data-act="title">合上手账</button>
    </div>
  </div>`;
}

/* ---------------- 图鉴页 ---------------- */

const GROUP_ORDER = [
  ['place', '出生地'], ['regular', '普通结局'], ['hidden', '隐藏结局'], ['true', '真结局'],
];
function codexGroupOf(c) {
  if (c.group === 'place') return 'place';
  if (c.key === 'sp:又一天') return 'true';
  if (c.key === 'hid:一棵烤树' || c.key === 'hid:面目全非') return 'regular';
  if (c.group === 'regular') return 'regular';
  return 'hidden';
}

function codexHTML() {
  const n = CELLS.filter((c) => codex.includes(c.key)).length;
  const groups = GROUP_ORDER.map(([g, label]) => {
    const cells = CELLS.filter((c) => codexGroupOf(c) === g);
    return `<section class="codex-group">
      <h3>${label}<span class="g-count">${cells.filter((c) => codex.includes(c.key)).length} / ${cells.length}</span></h3>
      <div class="cells">${cells.map((c) => {
        if (codex.includes(c.key)) {
          const e = E.endingOf(c.key);
          if (!e) {
            const placeArt = artOf(c.name);
            return `<button class="cell on place" data-act="cell" data-key="${esc(c.key)}">
              ${placeArt ? `<img class="cell-art" src="${esc(placeArt)}" alt="">` : ''}
              <span class="cell-name">${esc(c.name)}</span>
            </button>`;
          }
          const meta = e.exp || '';
          const art = artOf(e.name);
          return `<button class="cell on ${toneClass(c.tone)}" data-act="cell" data-key="${esc(c.key)}">
            ${art ? `<img class="cell-art" src="${esc(art)}" alt="">` : ''}
            <span class="cell-name">${esc(c.name)}</span>
            ${meta ? `<span class="cell-meta">${esc(meta)}</span>` : ''}
          </button>`;
        }
        return `<div class="cell off">
          <span class="cell-name">？？？</span>
          ${c.locked ? `<span class="cell-meta">${esc(c.locked)}</span>` : ''}
        </div>`;
      }).join('')}</div>
    </section>`;
  }).join('');
  return `
  <div class="screen screen-codex">
    <header class="codex-head">
      <h2>图鉴 <b>${n}</b> / ${TOTAL_CELLS}</h2>
      <button class="tool" data-act="codex-back">回到${S.codexBack === 'ending' ? '结局页' : '封面'}</button>
    </header>
    ${groups}
  </div>`;
}

let shownPick = null;
function syncModal() {
  if (S.screen === 'play' && S.pick) {
    if (shownPick === S.pick && !modal.hidden) return;
    shownPick = S.pick;
    const card = S.pick;
    modal.innerHTML = `
      <div class="modal-card pick-card kind-${card.kind}">
        ${card.desc ? `<p class="pick-desc">${esc(card.desc)}</p>` : ''}
        ${optionsHTML(card)}
      </div>`;
    modal.hidden = false;
    return;
  }
  shownPick = null;
  if (S.screen === 'codex' && S.cell) {
    const e = E.endingOf(S.cell);
    if (!e) {
      const c = CELLS.find((x) => x.key === S.cell);
      const src = artOf(c.name);
      modal.innerHTML = `
        <div class="modal-card">
          <button class="modal-close" data-act="modal-close" aria-label="关闭">×</button>
          <h2>${esc(c.name)}</h2>
          ${src ? `<figure class="ending-art"><img class="ending-plate" src="${esc(src)}" alt="${esc(c.name)}"></figure>` : ''}
        </div>`;
      modal.hidden = false;
      return;
    }
    modal.innerHTML = `
      <div class="modal-card ${toneClass(e.tone)}">
        <button class="modal-close" data-act="modal-close" aria-label="关闭">×</button>
        <h2>${esc(e.name)}</h2>
        ${endingBodyHTML(e)}
      </div>`;
    modal.hidden = false;
    return;
  }
  modal.hidden = true;
  modal.innerHTML = '';
}

/* ---------------- 渲染与事件 ---------------- */

function render() {
  stageUpdate();
  if (S.screen === 'play' && patchPlay()) {
    syncModal();
    for (const it of S.feed) it.fresh = false;
    const page = $('#page');
    if (page) page.dataset.screen = 'play';
    return;
  }
  let html = '';
  if (S.screen === 'title') html = titleHTML();
  else if (S.screen === 'opening') html = openingHTML();
  else if (S.screen === 'play') html = playHTML();
  else if (S.screen === 'ending') html = endingHTML();
  else if (S.screen === 'codex') html = codexHTML();
  pageBody.innerHTML = html;
  if (S.screen === 'play') playModePainted = S.mode;
  pageBody.dataset.screen = S.screen;
  syncModal();
  for (const it of S.feed) it.fresh = false;
  const page = $('#page');
  if (page) {
    page.dataset.screen = S.screen;
    page.scrollTop = 0;
  }
  if (S.screen === 'play') {
    const feed = $('.feed');
    if (feed) feed.scrollTop = feed.scrollHeight;
  }
}

function goTitle() {
  cancelFlow();
  S.screen = 'title';
  playModePainted = null;
  S.run = null; S.pending = null; S.phase = 'card'; S.next = false;
  S.feed = []; S.lastBeat = 0;
  if (diorama) { diorama.setEnding(null); diorama.setPlace('title', ''); }
  render();
}

document.body.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'mode') {
    S.mode = el.dataset.mode;
    if (S.run) S.run.mode = S.mode;
    render();
  } else if (act === 'start') {
    if (S.screen === 'ending' || S.screen === 'title') {
      cancelFlow();
      S.run = null;
      S.feed = [];
      S.lastBeat = 0;
      S.screen = 'title';
      if (diorama) { diorama.setEnding(null); diorama.setPlace('title', ''); }
    }
    startRolling();
  } else if (act === 'reroll') {
    cancelFlow();
    S.pending = E.randomBirthplace(Math.random);
    unlock('place:' + S.pending.place);
    onEnterOpening();
  } else if (act === 'begin') {
    beginRun();
  } else if (act === 'choose') {
    resolveCard(el.dataset.key);
  } else if (act === 'next') {
    if (S.next) skipWait();
  } else if (act === 'toggle-mode') {
    S.mode = S.mode === 'classic' ? 'immersive' : 'classic';
    if (S.run) S.run.mode = S.mode;
    render();
  } else if (act === 'quit') {
    if (window.confirm('合上手账？这一局还没走完。')) goTitle();
  } else if (act === 'title') {
    goTitle();
  } else if (act === 'codex') {
    cancelFlow();
    S.codexBack = el.dataset.back || (S.screen === 'ending' ? 'ending' : 'title');
    S.screen = 'codex';
    render();
  } else if (act === 'codex-back') {
    S.screen = S.codexBack || 'title';
    render();
  } else if (act === 'cell') {
    S.cell = el.dataset.key;
    syncModal();
  } else if (act === 'modal-close') {
    S.cell = null;
    syncModal();
  }
});

modal.addEventListener('click', (ev) => {
  if (ev.target === modal && S.cell) { S.cell = null; syncModal(); }
});

window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    if (S.cell) { S.cell = null; syncModal(); }
    return;
  }
  if (S.screen !== 'play') return;
  if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
  const k = ev.key.toLowerCase();
  if (k === 'enter' || k === ' ') {
    if (S.pick) return;
    const last = S.feed[S.feed.length - 1];
    const open = last && last.t === 'card' && last.state === 'open' ? last.card : null;
    const waitingAuto = S.phase === 'card' && (!open || open.auto);
    if (S.phase === 'wait' || waitingAuto || S.phase === 'result') { ev.preventDefault(); skipWait(); }
    return;
  }
  if (S.phase !== 'card') return;
  const it = S.feed[S.feed.length - 1];
  if (!it || it.t !== 'card' || it.state !== 'open' || it.card.auto || S.pick !== it.card) return;
  const map = { a: 'A', b: 'B', c: 'C', d: 'D', 1: 'A', 2: 'B', 3: 'C', 4: 'D' };
  const key = map[k];
  if (key && it.card.opts.some((o) => o.key === key)) { ev.preventDefault(); resolveCard(key); }
});

/* 启动 */
stageUpdate();
render();
if (diorama) {
  diorama.setPlace('title', '');
  diorama.setView({ stats: { 体量: 66, 覆盖: 78, 深处: 60, 水分: 60, 养分: 50, 健康: 80, 牵绊: 20, 印记: 0, 异兆: 0 }, marks: { 扩散标记: 0, 风险: 0 }, phase: 'beat', season: '春', beat: 1, age: 2 });
}
if (import.meta.env.DEV) window.__yks = { S, diorama, E, render, beginRun, onEnterOpening, goEnding, sceneView, resolveCard, advanceFlow, skipWait, goTitle };
