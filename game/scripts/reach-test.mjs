// 可达性验证：每条目标结局给定策略，在种子空间里找到一局能走到的
// 运行：node scripts/reach-test.mjs
import * as E from '../src/engine.js';
import { play, mulberry32 } from './sim-test.mjs';

function mkPolicy({ growth = 'A', silent = 'A', node = {}, event = {}, omen = {}, doom = {} }) {
  return (card, run, keys) => {
    let pick;
    if (card.kind === 'growth') pick = growth;
    else if (card.kind === 'silent') pick = silent;
    else if (card.kind === 'node') pick = node[card.id] ?? 'A';
    else if (card.kind === 'event') pick = event[card.id] ?? 'A';
    else if (card.kind === 'omen') pick = omen[card.omenKey] ?? 'A';
    else if (card.kind === 'doom') {
      const part = /第 1 小拍/.test(card.tag) ? 'ev' : /第 2 小拍/.test(card.tag) ? 'sv' : 'cl';
      pick = doom[part] ?? 'A';
    }
    if (pick === 'last') pick = keys[keys.length - 1];
    if (!keys.includes(pick)) throw new Error(`策略选了不存在的选项 ${pick} on ${card.title} keys=${keys}`);
    return pick;
  };
}

const ALL_KEYS = E.codexCells().filter((c) => c.group !== 'place').map((c) => c.key);

// 通用安全选法（尽量不碰隐藏数值、不扣健康）
const SAFE_EVENT = {
  R01: 'A', R02: 'B', R03: 'A', R04: 'B', R05: 'C', R06: 'A', R09: 'B',
  R10: 'B', R11: 'A', R12: 'B', R13: 'A', R14: 'A', R15: 'A',
};

const targets = [
  // ---------- 都市街角（科研所附近） ----------
  {
    key: 'reg:都市街角:存续', place: '都市街角', sub: 'research', seeds: 400,
    policy: mkPolicy({
      node: { C1: 'C', C2: 'A', C3: 'C', C4: 'A', C5: 'C', C6: 'A' },
      event: SAFE_EVENT, omen: { star0: 'B', star1: 'B', star2: 'B' },
    }),
  },
  {
    key: 'reg:都市街角:向外', place: '都市街角', sub: 'research', seeds: 200,
    policy: mkPolicy({
      node: { C1: 'A', C2: 'A', C3: 'B', C4: 'C', C5: 'A', C6: 'B' },
      event: { ...SAFE_EVENT, R02: 'C', R04: 'C', R10: 'A', R11: 'C', R12: 'A' },
      omen: { star0: 'B', star1: 'B', star2: 'B' },
    }),
  },
  {
    key: 'reg:都市街角:共生', place: '都市街角', sub: 'research', seeds: 3000,
    policy: mkPolicy({
      node: { C1: 'A', C2: 'A', C3: 'B', C4: 'A', C5: 'A', C6: 'C' },
      event: { ...SAFE_EVENT, R03: 'C', R10: 'A', R12: 'C' },
      omen: { star0: 'B', star1: 'B', star2: 'B' },
    }),
  },
  {
    key: 'reg:都市街角:异化', place: '都市街角', sub: 'research', seeds: 3000,
    policy: mkPolicy({
      node: { C1: 'B', C2: 'B', C3: 'B', C4: 'B', C5: 'C', C6: 'A' },
      event: { ...SAFE_EVENT, R11: 'B' },
      omen: { star0: 'B', star1: 'B', star2: 'B' },
    }),
  },
  {
    key: 'reg:都市街角:消亡', place: '都市街角', sub: 'research', seeds: 20,
    policy: mkPolicy({
      node: { C1: 'B', C2: 'A', C3: 'A', C4: 'A', C5: 'B', C6: 'A' },
      event: SAFE_EVENT, omen: { star0: 'B', star1: 'B', star2: 'B' },
    }),
  },
  {
    key: 'hid:星际巨树', place: '都市街角', sub: 'research', seeds: 200,
    policy: mkPolicy({
      node: { C1: 'B', C2: 'A', C3: 'B', C4: 'A', C5: 'B', C6: 'C' },
      event: { ...SAFE_EVENT, R11: 'C', R12: 'B' },
      omen: { star0: 'A', star1: 'A', star2: 'A' },
    }),
  },
  {
    key: 'hid:赛博古树', place: '都市街角', sub: 'street', seeds: 50,
    policy: mkPolicy({
      node: { C1: 'B', C2: 'A', C3: 'B', C4: 'A', C5: 'B', C6: 'A' },
      event: SAFE_EVENT,
      omen: { cyber0: 'A', cyber1: 'B', cyber2: 'B', cyber3: 'C', cyber4: 'A' },
    }),
  },
  {
    key: 'hid:一棵烤树', place: '都市街角', sub: 'street', seeds: 50,
    policy: mkPolicy({
      node: { C1: 'B', C2: 'A', C3: 'B', C4: 'A', C5: 'B', C6: 'A' },
      event: SAFE_EVENT, omen: { cyber0: 'C' },
    }),
  },
  {
    key: 'hid:面目全非', place: '都市街角', sub: 'street', seeds: 400,
    policy: mkPolicy({
      node: { C1: 'B', C2: 'A', C3: 'B', C4: 'A', C5: 'B', C6: 'A' },
      event: SAFE_EVENT,
      omen: { cyber0: 'A', cyber1: 'B', cyber2: 'B', cyber3: 'C', cyber4: 'B' },
    }),
  },

  // ---------- 山涧溪畔 ----------
  {
    key: 'reg:山涧溪畔:存续', place: '山涧溪畔', sub: '', seeds: 400,
    policy: mkPolicy({
      node: { S1: 'A', S2: 'A', S3: 'C', S4: 'B', S5: 'C' },
      event: SAFE_EVENT, omen: { amber0: 'B' },
    }),
  },
  {
    key: 'reg:山涧溪畔:向外', place: '山涧溪畔', sub: '', seeds: 8000,
    policy: mkPolicy({
      node: { S1: 'A', S2: 'B', S3: 'B', S4: 'A', S5: 'A' },
      event: { ...SAFE_EVENT, R04: 'C', R10: 'A', R11: 'C' }, omen: { amber0: 'B' },
    }),
  },
  {
    key: 'reg:山涧溪畔:消亡', place: '山涧溪畔', sub: '', seeds: 4000,
    policy: mkPolicy({
      node: { S1: 'B', S2: 'A', S3: 'A', S4: 'B', S5: 'A' },
      event: { ...SAFE_EVENT, R02: 'A', R03: 'A', R04: 'B', R11: 'C', R12: 'B' },
      omen: { amber0: 'B' },
    }),
  },
  {
    key: 'hid:时间琥珀', place: '山涧溪畔', sub: '', seeds: 20,
    policy: mkPolicy({
      node: { S1: 'A', S2: 'A', S3: 'C', S4: 'B', S5: 'C' },
      event: SAFE_EVENT, omen: { amber0: 'A', amber1: 'A' },
    }),
  },
  {
    key: 'fan:生命之树', place: '山涧溪畔', sub: '', seeds: 4000,
    policy: mkPolicy({
      node: { S1: 'A', S2: 'B', S3: 'B', S4: 'A', S5: 'B' },
      event: { ...SAFE_EVENT, R03: 'C', R10: 'A', R12: 'C' },
      omen: { amber0: 'B', life_wish: 'A', life_warm: 'A' },
    }),
  },

  // ---------- 老宅庭院 ----------
  {
    key: 'reg:老宅庭院:存续', place: '老宅庭院', sub: '', seeds: 400,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'B', Y4: 'B', Y5: 'B' },
      event: { ...SAFE_EVENT, R16: 'B', R17: 'B', R18: 'B' },
      omen: { alt0: 'B', ghost0: 'B' },
    }),
  },
  {
    key: 'reg:老宅庭院:共生', place: '老宅庭院', sub: '', seeds: 2000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'A', Y4: 'A', Y5: 'A' },
      event: { ...SAFE_EVENT, R03: 'C', R10: 'A', R12: 'C' },
      omen: { alt0: 'B', ghost0: 'B' },
    }),
  },
  {
    key: 'reg:老宅庭院:消亡', place: '老宅庭院', sub: '', seeds: 4000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'B', Y4: 'B', Y5: 'B' },
      event: { ...SAFE_EVENT, R01: 'A', R02: 'A', R03: 'A', R04: 'B', R09: 'B', R11: 'C', R12: 'B' },
      omen: { alt0: 'B', ghost0: 'B' },
    }),
  },
  {
    key: 'fan:幽灵树', place: '老宅庭院', sub: '', seeds: 2000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'A', Y4: 'A', Y5: 'A' },
      event: { ...SAFE_EVENT, R03: 'C', R10: 'A', R12: 'C' },
      omen: { alt0: 'A', alt1: 'B', ghost0: 'A' },
    }),
  },
  {
    key: 'fan:生命的另一种形式', place: '老宅庭院', sub: '', seeds: 6000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'A', Y4: 'A', Y5: 'A' },
      event: { ...SAFE_EVENT, R03: 'C', R10: 'A', R12: 'C' },
      omen: { alt0: 'A', alt1: 'A', alt2: 'A', alt3: 'B', alt3b: 'A', ghost0: 'B' },
    }),
  },

  // ---------- 荒原公路 ----------
  {
    key: 'reg:荒原公路:存续', place: '荒原公路', sub: '', seeds: 400,
    policy: mkPolicy({
      node: { W1: 'C', W2: 'B', W3: 'B', W4: 'A', W6: 'B' },
      event: SAFE_EVENT,
    }),
  },
  {
    key: 'reg:荒原公路:向外', place: '荒原公路', sub: '', seeds: 8000,
    policy: mkPolicy({
      node: { W1: 'C', W2: 'B', W3: 'C', W4: 'A', W6: 'A' },
      event: { ...SAFE_EVENT, R04: 'C', R10: 'A', R11: 'C', R12: 'A', R02: 'C' },
    }),
  },
  {
    key: 'reg:荒原公路:消亡', place: '荒原公路', sub: '', seeds: 4000,
    policy: mkPolicy({
      node: { W1: 'B', W2: 'A', W3: 'A', W4: 'A', W6: 'C' },
      event: { ...SAFE_EVENT, R02: 'A', R03: 'A', R04: 'B', R11: 'C', R12: 'B' },
    }),
  },

  // ---------- 末世（病毒 / 气候：单风险，庭院压血线） ----------
  {
    key: 'doom:病毒:存续', place: '老宅庭院', sub: '', seeds: 4000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'B', Y4: 'B', Y5: 'B' },
      event: { ...SAFE_EVENT, R05: 'A' },
      omen: { alt0: 'B', ghost0: 'B' },
      doom: { ev: 'A', sv: 'B', cl: 'A' },
    }),
  },
  {
    key: 'doom:病毒:异化', place: '老宅庭院', sub: '', seeds: 4000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'B', Y4: 'B', Y5: 'B' },
      event: { ...SAFE_EVENT, R05: 'A' },
      omen: { alt0: 'B', ghost0: 'B' },
      doom: { ev: 'B', sv: 'A', cl: 'A' },
    }),
  },
  {
    key: 'doom:病毒:消亡', place: '老宅庭院', sub: '', seeds: 40000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'B', Y4: 'B', Y5: 'B' },
      event: { ...SAFE_EVENT, R02: 'A', R05: 'A', R03: 'A', R04: 'B', R09: 'B', R11: 'C', R12: 'B' },
      omen: { alt0: 'B', ghost0: 'B' },
      doom: { ev: 'C', sv: 'A', cl: 'A' },
    }),
  },
  {
    key: 'doom:气候:异化', place: '老宅庭院', sub: '', seeds: 4000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'B', Y4: 'B', Y5: 'B' },
      event: { ...SAFE_EVENT, R09: 'C' },
      omen: { alt0: 'B', ghost0: 'B' },
      doom: { ev: 'C', sv: 'A', cl: 'A' },
    }),
  },
  {
    key: 'doom:气候:扩张', place: '老宅庭院', sub: '', seeds: 4000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'B', Y4: 'B', Y5: 'B' },
      event: { ...SAFE_EVENT, R09: 'C' },
      omen: { alt0: 'B', ghost0: 'B' },
      doom: { ev: 'B', sv: 'A', cl: 'A' },
    }),
  },
  {
    key: 'doom:气候:消亡', place: '老宅庭院', sub: '', seeds: 40000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'B', Y4: 'B', Y5: 'B' },
      event: { ...SAFE_EVENT, R02: 'A', R09: 'C', R03: 'A', R04: 'B', R11: 'C', R12: 'B' },
      omen: { alt0: 'B', ghost0: 'B' },
      doom: { ev: 'A', sv: 'B', cl: 'A' },
    }),
  },

  // ---------- 末世（疯狂科学家，科研所附近） ----------
  {
    key: 'doom:疯狂科学家:存续', place: '都市街角', sub: 'research', seeds: 200,
    policy: mkPolicy({
      node: { C1: 'B', C2: 'A', C3: 'B', C4: 'A', C5: 'B', C6: 'A' },
      event: { ...SAFE_EVENT, R06: 'B' },
      omen: { star0: 'B', star1: 'B', star2: 'B' },
      doom: { ev: 'A', sv: 'A', cl: 'A' },
    }),
  },
  {
    key: 'doom:疯狂科学家:异化', place: '都市街角', sub: 'research', seeds: 200,
    policy: mkPolicy({
      node: { C1: 'B', C2: 'A', C3: 'B', C4: 'A', C5: 'B', C6: 'A' },
      event: { ...SAFE_EVENT, R06: 'B' },
      omen: { star0: 'B', star1: 'B', star2: 'B' },
      doom: { ev: 'C', sv: 'A', cl: 'A' },
    }),
  },

  // ---------- 特殊 ----------
  {
    key: 'sp:一亿年以后', place: '老宅庭院', sub: '', seeds: 4000,
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'A', Y3: 'B', Y4: 'B', Y5: 'B' },
      event: { ...SAFE_EVENT, R05: 'A' },
      omen: { alt0: 'B', ghost0: 'B' },
      doom: { ev: 'A', sv: 'B', cl: 'A' },
    }),
  },
  {
    key: 'sp:又一天', place: '都市街角', sub: 'street', seeds: 4000,
    unlocked: ALL_KEYS.filter((k) => k !== 'sp:又一天'),
    policy: mkPolicy({
      node: { C1: 'C', C2: 'A', C3: 'C', C4: 'C', C5: 'B', C6: 'A' },
      event: SAFE_EVENT,
      omen: { cyber0: 'A', cyber1: 'B', cyber2: 'C', cyber3: 'C', cyber4: 'B' },
    }),
  },
  {
    key: 'sp:又一天', place: '都市街角', sub: 'research', seeds: 4000,
    unlocked: ALL_KEYS.filter((k) => k !== 'sp:又一天'),
    policy: mkPolicy({
      node: { C1: 'C', C2: 'A', C3: 'C', C4: 'C', C5: 'B', C6: 'A' },
      event: SAFE_EVENT,
      omen: { star0: 'B' },
    }),
  },
  {
    key: 'sp:又一天', place: '山涧溪畔', sub: '', seeds: 4000,
    unlocked: ALL_KEYS.filter((k) => k !== 'sp:又一天'),
    policy: mkPolicy({
      node: { S1: 'C', S2: 'A', S3: 'C', S4: 'B', S5: 'A' },
      event: SAFE_EVENT,
      omen: { amber0: 'B' },
    }),
  },
  {
    key: 'sp:又一天', place: '老宅庭院', sub: '', seeds: 4000,
    unlocked: ALL_KEYS.filter((k) => k !== 'sp:又一天'),
    policy: mkPolicy({
      node: { Y1: 'A', Y2: 'B', Y3: 'B', Y4: 'B', Y5: 'B' },
      event: { ...SAFE_EVENT, R16: 'B', R17: 'B', R18: 'B' },
      omen: { alt0: 'B' },
    }),
  },
  {
    key: 'sp:又一天', place: '荒原公路', sub: '', seeds: 4000,
    unlocked: ALL_KEYS.filter((k) => k !== 'sp:又一天'),
    policy: mkPolicy({
      node: { W1: 'C', W2: 'B', W3: 'B', W4: 'C', W6: 'B' },
      event: SAFE_EVENT,
    }),
  },
];

const found = {};
let hitCount = 0;
for (const t of targets) {
  let hit = null;
  for (let s = 1; s <= t.seeds; s++) {
    let run;
    try {
      run = play({ place: t.place, sub: t.sub, seed: s * 2654435761 % 2147483647, policy: t.policy, unlocked: t.unlocked || [] });
    } catch (e) {
      console.log('  play error', t.key, 'seed', s, e.message);
      break;
    }
    if (run.result.key === t.key) { hit = { seed: s, run }; break; }
  }
  if (hit) {
    found[t.key] = hit;
    hitCount++;
    console.log(`OK   ${t.key}  ${t.place}${t.sub ? '@' + t.sub : ''}  seed=${hit.seed}  beats=${hit.run.beat}  stats=${JSON.stringify(hit.run.stats)}`);
  } else {
    console.log(`MISS ${t.key}  (${t.seeds} seeds)`);
  }
}

const missing = ALL_KEYS.filter((k) => !found[k]);
console.log(`\n可达 ${hitCount}/${targets.length} 个目标（${Object.keys(found).length}/${ALL_KEYS.length} 个结局）；未覆盖：${missing.join(' ') || '无'}`);
if (missing.length) process.exitCode = 1;
