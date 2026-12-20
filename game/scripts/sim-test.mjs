// 引擎冒烟 + 可达性测试：node scripts/sim-test.mjs
import * as E from '../src/engine.js';

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function play({ place, sub, seed, policy, unlocked = [] }) {
  const rng = mulberry32(seed);
  const run = E.startRun({ place, sub, mode: 'classic', rng, unlocked });
  let guard = 0;
  while (run.current && guard++ < 200) {
    const card = run.current;
    let key;
    if (card.auto) key = null;
    else {
      const keys = card.opts.map((o) => o.key);
      key = policy(card, run, keys);
      if (!keys.includes(key)) throw new Error(`policy 选了不存在的选项 ${key} on ${card.title}: ${keys}`);
    }
    const rec = E.choose(run, key);
    if (!rec) throw new Error('choose 返回 null on ' + card.title);
    E.advance(run);
  }
  if (!run.finished) throw new Error('未结束: ' + place + ' guard=' + guard + ' beat=' + run.beat);
  if (guard >= 200) throw new Error('死循环');
  return run;
}

// 1) 随机策略冒烟
const counts = {};
let runs = 0;
for (const [place, sub] of [['都市街角', 'research'], ['都市街角', 'street'], ['山涧溪畔', ''], ['老宅庭院', ''], ['荒原公路', '']]) {
  for (let s = 1; s <= 400; s++) {
    const rng = mulberry32(s * 7919 + place.length);
    const run = play({ place, sub, seed: s * 31 + 7, policy: (card, run, keys) => keys[Math.floor(rng() * keys.length)] });
    runs++;
    const k = run.result.key;
    counts[k] = (counts[k] || 0) + 1;
  }
}
console.log('runs', runs, 'distinct endings', Object.keys(counts).length);
const missing = E.codexCells().filter((c) => c.group !== 'place' && c.group !== 'special' && !counts[c.key]).map((c) => c.key);
console.log('random policy missing:', missing.length, missing.join(' '));

// 2) 打印几局完整回放（验证流程长度）
function replay(opts, policySource) {
  const rng = mulberry32(opts.seed);
  const run = E.startRun({ ...opts, rng });
  const log = [];
  let guard = 0;
  while (run.current && guard++ < 200) {
    const card = run.current;
    let key = card.auto ? null : policySource(card, run);
    const before = JSON.stringify(run.stats);
    const rec = E.choose(run, key);
    if (opts.verbose) log.push(`拍${rec.beat} [${card.kind}/${card.tag}] ${card.title} → ${rec.optKey} ${rec.optText} | ${rec.delta} | 健康${run.stats.健康}`);
    E.advance(run);
  }
  return { run, log };
}
export { play, replay, mulberry32 };
