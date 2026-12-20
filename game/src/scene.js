// 手账水彩立体场景（three.js WebGPURenderer，无 WebGPU 时自动退回 WebGL2）
// 第一人称视角在"我"代表的那棵树上：树由 @casmo/tree.js 的真实感阔叶树程序化生成，
// 体量/覆盖/深处/健康/季节决定生长阶段、树高、树冠、干粗与叶；镜头停在树干顶、最低主枝分叉处向外看环境。
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { createPlant, extendDefinition, evaluateSeason, seasonShift, sceneWind, setTextureOptions } from '@casmo/tree.js';
import realistic from '@casmo/tree.js/styles/realistic';
import barkMap from './tree-textures/bark.png';
import barkNormal from './tree-textures/bark-normal.png';
import leafMap from './tree-textures/leaf.png';

const TREE_SEED = 7;
const TREE_DEF = realistic.broadleaf;
const TREE_SEASON = { 春: 0.05, 夏: 0.35, 秋: 0.62, 冬: 0.86 };
const LEAF_BROWN = new THREE.Color('#8a6a4a');
// 贴图打进包里（构建时内联成 data URL），整仓部署和单文件都不依赖外部路径
setTextureOptions({ urls: { 'realistic/bark.png': barkMap, 'realistic/bark-normal.png': barkNormal, 'realistic/leaf.png': leafMap } });
const TREE_BASE = {
  都市街角: [1.85, 0, 2.3],
  山涧溪畔: [1.45, 0, -0.85],
  老宅庭院: [1.75, 0, 2.3],
  荒原公路: [-2.4, 0, 0.5],
  title: [1.85, 0, 0.95],
};
const GROUND_R = 6000;

// 季节与天气：底色/光色/风强按季节换一套；天气先看文案关键帧，没写明就按季节随机（同一拍内稳定）
const SEASON_STYLE = {
  春: { ground: '#e0f2c8', sun: 0xfff0d2, sunI: 1.0, hemi: 1.12 },
  夏: { ground: '#cfe8a6', sun: 0xfff6d8, sunI: 1.12, hemi: 1.24 },
  秋: { ground: '#ecd0a0', sun: 0xffdcb4, sunI: 0.98, hemi: 1.04 },
  冬: { ground: '#c9dcee', sun: 0xe4eefc, sunI: 0.84, hemi: 1.04 },
};
const SEASON_RING = ['春', '夏', '秋', '冬'].map((k) => ({
  name: k, u: TREE_SEASON[k], ground: new THREE.Color(SEASON_STYLE[k].ground), sun: new THREE.Color(SEASON_STYLE[k].sun), sunI: SEASON_STYLE[k].sunI, hemi: SEASON_STYLE[k].hemi,
}));
const TITLE_SEASON_CYCLE = 10;
function blendSeasonStyle(u, out) {
  const n = SEASON_RING.length;
  let a = SEASON_RING[n - 1], b = SEASON_RING[0], f = 0;
  for (let i = 0; i < n; i++) {
    const k0 = SEASON_RING[i], k1 = SEASON_RING[(i + 1) % n];
    const span = (k1.u - k0.u + 1) % 1;
    const d = (((u - k0.u) % 1) + 1) % 1;
    if (d <= span) { a = k0; b = k1; f = span > 0 ? d / span : 0; break; }
  }
  f = f * f * (3 - 2 * f);
  out.ground.copy(a.ground).lerp(b.ground, f);
  out.sun.copy(a.sun).lerp(b.sun, f);
  out.sunI = a.sunI + (b.sunI - a.sunI) * f;
  out.hemi = a.hemi + (b.hemi - a.hemi) * f;
  return out;
}
function nearestSeasonName(u) {
  let name = SEASON_RING[0].name, bd = 1;
  for (const k of SEASON_RING) {
    const d = Math.abs(u - k.u);
    const w = Math.min(d, 1 - d);
    if (w < bd) { bd = w; name = k.name; }
  }
  return name;
}
const WX_KEYS = ['rain', 'snow', 'wind', 'overcast', 'heat', 'clear', 'cold', 'fog', 'thunder'];
const SNOW_COLOR = new THREE.Color(0xeff4f8);
const ICE_COLOR = new THREE.Color(0xd6e6ea);
function wx(kind, o = {}) {
  return { kind, rain: 0, snow: 0, wind: 0.3, overcast: 0, heat: 0, clear: 0, cold: 0, fog: 0, thunder: 0, ...o };
}
const SEASON_WX = {
  春: [
    [wx('sunny', { clear: 0.7 }), 3],
    [wx('mild', { clear: 0.25, wind: 0.42 }), 2],
    [wx('rain', { rain: 0.5, overcast: 0.6, wind: 0.35 }), 3],
    [wx('wind', { wind: 0.78, clear: 0.25 }), 1.5],
    [wx('cloud', { overcast: 0.6 }), 1.5],
  ],
  夏: [
    [wx('sunny', { clear: 0.85, heat: 0.7 }), 3],
    [wx('heat', { clear: 0.9, heat: 1, wind: 0.22 }), 2],
    [wx('rain', { rain: 0.62, overcast: 0.7, wind: 0.38 }), 2.5],
    [wx('storm', { rain: 1, overcast: 0.9, wind: 0.85, thunder: 1 }), 1.5],
    [wx('mild', { clear: 0.3, wind: 0.4 }), 1],
  ],
  秋: [
    [wx('sunny', { clear: 0.75 }), 2.5],
    [wx('wind', { wind: 0.9, clear: 0.35 }), 3],
    [wx('mild', { clear: 0.3, wind: 0.45 }), 2],
    [wx('cloud', { overcast: 0.65 }), 1.5],
    [wx('rain', { rain: 0.45, overcast: 0.6, wind: 0.33 }), 1.5],
  ],
  冬: [
    [wx('snow', { snow: 0.7, overcast: 0.5, wind: 0.35, cold: 0.6 }), 3],
    [wx('snow', { snow: 1, overcast: 0.75, wind: 0.65, cold: 1 }), 2],
    [wx('cloud', { overcast: 0.7, cold: 0.7 }), 1.5],
    [wx('sunny', { clear: 0.75, cold: 0.55, wind: 0.25 }), 2],
    [wx('wind', { wind: 0.85, cold: 0.6, snow: 0.35, overcast: 0.3 }), 1.5],
  ],
};
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function pickSeasonWx(season, seed) {
  const pool = SEASON_WX[season] || SEASON_WX['春'];
  let r = rngFrom(seed)() * pool.reduce((a, p) => a + p[1], 0);
  for (const [w, wt] of pool) { r -= wt; if (r <= 0) return { ...w }; }
  return { ...pool[0][0] };
}
// 从卡面/结果文字里读天气；否定说法先剔掉（"没有风""雨停了"），读不出返回 null
function parseWeatherText(text) {
  if (!text) return null;
  const s = String(text).replace(/风调雨顺|没有风|没风|无风|风也?停了?|风停了|不下雨|没下雨|没有雨|雨也?停了|雨停了|没下雪|无雪/g, '');
  const f = { rain: 0, snow: 0, wind: 0, overcast: 0, heat: 0, clear: 0, cold: 0, fog: 0, thunder: 0 };
  let hit = false;
  const add = (o) => { hit = true; for (const k in o) f[k] = Math.max(f[k], o[k]); };
  if (/雪/.test(s)) {
    const heavy = /大雪|暴雪|积雪|厚厚|没过|下个不停|铺满|白茫茫/.test(s);
    add({ snow: heavy ? 1 : 0.72, overcast: heavy ? 0.75 : 0.5, cold: heavy ? 0.95 : 0.65, wind: heavy ? 0.6 : 0.35 });
  }
  if (/霜|结冰|冰凌|寒潮|寒气|倒春寒|冻/.test(s)) add({ cold: 0.8, clear: 0.35, wind: 0.25 });
  if (/暴雨|雷|大雨|积水|水洼|涝|漫上|下了一整天|没停|连下|泡松|涨上来|水流|哗哗/.test(s)) add({ rain: 1, overcast: 0.9, wind: 0.55, thunder: /雷|暴雨/.test(s) ? 1 : 0.4 });
  else if (/雨|阵雨|细雨/.test(s)) add({ rain: 0.55, overcast: 0.6, wind: 0.32 });
  if (/雾|霾|灰蒙/.test(s)) add({ fog: 0.8, overcast: 0.45, wind: 0.2 });
  if (/大旱|干旱|旱|日头很毒|日头毒|烈日|毒辣|晒得|晒干|发烫|干得发白|干裂|冒烟/.test(s)) add({ heat: 0.9, clear: 0.9, wind: 0.22 });
  if (/台风|狂风|暴风|大风|风季|风沙|沙尘|沙粒|卷走|卷到|刮得/.test(s)) add({ wind: 1, clear: 0.3 });
  else if (/风/.test(s)) add({ wind: 0.62 });
  if (/晴|太阳|阳光|日头|晒太阳/.test(s)) add({ clear: 0.8, wind: 0.28 });
  if (/阴|多云|云层|灰白的天/.test(s)) add({ overcast: 0.65 });
  if (!hit) return null;
  if (!f.wind) f.wind = 0.32;
  let kind = 'mild';
  if (f.snow > 0.4) kind = 'snow';
  else if (f.rain > 0.9) kind = 'storm';
  else if (f.rain > 0.3) kind = 'rain';
  else if (f.fog > 0.4) kind = 'fog';
  else if (f.heat > 0.5) kind = 'heat';
  else if (f.wind > 0.8) kind = 'wind';
  else if (f.clear > 0.5) kind = 'sunny';
  else if (f.overcast > 0.45) kind = 'cloud';
  return { kind, ...f };
}
// 季节与天气硬约束：冬天只下雪不下雨（雷雨转雪），其他季节不下雪
function fitSeasonWx(w, season) {
  if (!w) return w;
  const out = { ...w };
  if (season === '冬') {
    if (out.rain > 0.05 || out.thunder > 0) {
      const rainK = Math.max(out.rain, out.thunder > 0 ? 0.6 : 0);
      out.rain = 0; out.thunder = 0;
      out.snow = Math.max(out.snow, Math.min(1, rainK + 0.25));
      out.overcast = Math.max(out.overcast, 0.6);
      out.cold = Math.max(out.cold, 0.55);
      if (out.kind === 'rain' || out.kind === 'storm') out.kind = 'snow';
    } else if (out.snow > 0.2 && (out.kind === 'sunny' || out.kind === 'cloud' || out.kind === 'wind' || out.kind === 'mild')) {
      out.kind = 'snow';
    }
  } else if (out.snow > 0) {
    out.snow = 0;
    if (out.kind === 'snow') out.kind = out.rain > 0.3 ? 'rain' : out.wind > 0.6 ? 'wind' : 'cloud';
  }
  return out;
}

// 数值（10 = 刚起步，100 = 长满）直接查表换算成树形系数，不再按拍数掺水分；30 年时三维各 40 → 中等高
function tableLerp(x, table) {
  const last = table[table.length - 1];
  const v = Math.max(table[0][0], Math.min(last[0], x));
  for (let i = 1; i < table.length; i++) {
    if (v <= table[i][0]) {
      const [x0, y0] = table[i - 1], [x1, y1] = table[i];
      return y0 + (y1 - y0) * ((v - x0) / (x1 - x0));
    }
  }
  return last[1];
}
const statK = (val, table) => tableLerp(val ?? 10, table);
const SIZE_TABLE = [[10, 0.01], [15, 0.12], [20, 0.26], [25, 0.40], [30, 0.52], [35, 0.61], [40, 0.68], [45, 0.74], [50, 0.79], [60, 0.86], [75, 0.93], [100, 1]];
const COVER_TABLE = [[10, 0.15], [15, 0.25], [20, 0.36], [30, 0.55], [40, 0.72], [45, 0.78], [50, 0.83], [60, 0.90], [75, 0.96], [100, 1]];
const DEEP_TABLE = [[10, 0.10], [15, 0.18], [20, 0.28], [30, 0.45], [40, 0.60], [50, 0.72], [60, 0.82], [75, 0.92], [100, 1]];
// 体量数值 → 树高潜力（米）：体量 30 ≈ 9.5 m，体量 50 ≈ 21 m，体量 75 ≈ 40 m，体量 100 ≈ 52 m；实际树高再受年龄上限约束（见 AGE_HEIGHT）
const HEIGHT_TABLE = [[10, 0.3], [15, 2.0], [20, 4.5], [25, 6.5], [30, 9.5], [35, 12.0], [40, 15.0], [45, 18.0], [50, 21.0], [60, 28.0], [75, 40.0], [100, 52.0]];
const H_OF_G = SIZE_TABLE.map(([, g], i) => [g, HEIGHT_TABLE[i][1]]);
// 年龄 → 树高上限（米）：鹅掌楸生长参考表各阶段取中值，阶段间线性过渡
const AGE_HEIGHT = [[0, 0.05], [1, 0.2], [2, 0.45], [3, 0.75], [5, 2.25], [10, 6.0], [15, 9.5], [20, 14.0], [30, 19.0], [40, 23.5], [50, 25.0], [60, 30.0], [80, 32.0], [100, 35.0], [150, 37.0], [200, 38.5], [300, 40.0], [500, 42.0]];
// 荒原公路：最高 5 m，整条年龄曲线等比压缩，各年龄段都比其他场地矮
const AGE_HEIGHT_DESERT = AGE_HEIGHT.map(([a, h]) => [a, h * 5 / 42]);
// 荒原公路太阳：从行进方向背后照来，树影落在第一人称正前方
const SUN_DIR_DESERT = new THREE.Vector3(-1.68, 8.5, 7.47).normalize();
// 体量 g → 骨架展开 g：树冠骨架要长在体量前面，否则 10 m 级（数值 20）会是拉高的秃苗
const SHAPE_TABLE = [[0, 0], [0.12, 0.16], [0.26, 0.65], [0.40, 0.78], [0.52, 0.86], [0.68, 0.93], [0.80, 0.97], [1, 1]];

// 按树形参数生成完整定义：树冠 crownK 管一级枝长与张角（子枝按比例跟长），干粗 thickK 管主干半径与根部外扩，
// 叶密度 / 枯死直接把季节叶覆盖曲线按比例压低（叶片按自身覆盖序号显隐，压低即整冠均匀变稀）
function treeDefinition(crownK, thickK, densityK, deadK) {
  const d = TREE_DEF;
  // 大树主干要粗壮：干粗不再随 thickK 线性，成年树胸径约为树高 6–8%，并带板根外扩
  const trunkK = Math.pow(thickK, 1.5);
  const tree = {
    trunk: {
      ...d.tree.trunk,
      length: d.tree.trunk.length * (1 - 0.22 * crownK),
      radius: d.tree.trunk.radius * (0.05 + 0.55 * thickK + 0.75 * trunkK),
      taper: d.tree.trunk.taper + 0.15 * thickK,
      flare: 0.25 + 0.70 * thickK,
    },
    // 成年树像老橡树：主干变矮、一级大枝从低处分出、近水平伸展，树冠成宽阔的伞形；
    // 树冠横展半径约为树高的 0.35–0.4，大树枝冠不会穿出街角两栋主楼的外墙
    branches: d.tree.branches.map((b, i) => (i === 0
      ? {
        ...b,
        count: Math.round(b.count + 3 * crownK),
        start: b.start * (1 - 0.40 * crownK),
        length: b.length * (0.40 + 0.50 * crownK),
        angle: b.angle * (0.80 + 0.55 * crownK),
      }
      : {
        ...b,
        length: b.length * (0.50 + 0.14 * crownK),
        angle: b.angle * (0.80 + 0.35 * crownK),
      })),
  };
  if (thickK >= 0.35) {
    tree.roots = {
      count: 6, length: 0.09 + 0.11 * thickK, lengthVariation: 0.3,
      radius: 0.30 * thickK, angle: 16 + 12 * thickK, bend: 0.32,
    };
  }
  // 鹅掌楸：春天开黄绿色杯状花（郁金香形），花谢瓣落；秋叶转金黄；幼树和枯树不开花
  const season = {
    leafCoverage: d.season.leafCoverage.map((k) => ({ ...k, value: k.value * densityK * deadK })),
    leafColor: [
      { t: 0, value: '#8bc34a' }, { t: 0.2, value: '#3e7d2b' }, { t: 0.5, value: '#3e7d2b' },
      { t: 0.58, value: '#e2b23a' }, { t: 0.68, value: '#cf9428' }, { t: 0.97, value: '#cf9428' }, { t: 1, value: '#8bc34a' },
    ],
  };
  const patch = {
    tree,
    leaves: {
      ...d.leaves,
      count: Math.round(d.leaves.count * (0.65 + 0.85 * crownK)),
      size: d.leaves.size * (0.85 + 0.12 * crownK),
    },
    season,
  };
  // 干粗 < 0.2 对应体量 20 以下的幼树，尚未进入开花阶段
  if (deadK > 0.5 && thickK >= 0.2) {
    season.flowers = [
      { t: 0, value: 0.85 }, { t: 0.05, value: 1 }, { t: 0.12, value: 0.7 },
      { t: 0.19, value: 0.12 }, { t: 0.24, value: 0 }, { t: 0.9, value: 0 }, { t: 1, value: 0.85 },
    ];
    season.flowerColor = [{ t: 0, value: '#b2c95a' }, { t: 0.3, value: '#9db84a' }, { t: 0.9, value: '#9db84a' }, { t: 1, value: '#b2c95a' }];
    patch.flowers = { type: 'cup', count: 1.1, size: 0.24, sizeVariation: 0.3, floweringGrowth: 0.6 };
  }
  return extendDefinition(d, patch);
}

// tree.js 的生长模型只在着色器里展开骨架，CPU 侧拿不到当前高度；这里按同一套顶点窗口
// （aGrowth = 起止生长值，partProgress 平滑插值，整树再乘 (0.2 + 0.8g)）预采样出 g=0..1 的树高表
const GROWTH_STEPS = 20;
function growthHeights(geom) {
  const pos = geom.attributes.position, org = geom.attributes.aOrigin, gr = geom.attributes.aGrowth;
  const n = pos.count, out = [];
  for (let i = 0; i <= GROWTH_STEPS; i++) {
    const g = i / GROWTH_STEPS, sc = 0.2 + 0.8 * g;
    let h = 0;
    for (let v = 0; v < n; v++) {
      const s = gr.getX(v), e = gr.getY(v);
      const p = Math.min(1, Math.max(0, (g - e) / Math.max(e - s, 1e-5) + 1));
      if (p <= 0) continue;
      const pr = p * p * (3 - 2 * p);
      const y = (org.getY(v) + (pos.getY(v) - org.getY(v)) * pr) * sc;
      if (y > h) h = y;
    }
    out.push(h);
  }
  return out;
}

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- 画布纹理工具 ---------------- */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function toTex(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}

function wash(g, x, y, r, color, alpha, n = 5, blurK = 0.28) {
  g.save();
  g.filter = `blur(${Math.max(1.5, r * blurK).toFixed(1)}px)`;
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * r * 0.45;
    g.globalAlpha = alpha * (0.45 + Math.random() * 0.55) / Math.sqrt(n) * 1.6;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, r * (0.7 + Math.random() * 0.45), r * (0.45 + Math.random() * 0.4), Math.random() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function speckle(g, w, h, color, n, rmin = 0.6, rmax = 1.8, alpha = 0.16) {
  g.save();
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * (0.4 + Math.random() * 0.6);
    const r = rmin + Math.random() * (rmax - rmin);
    g.beginPath();
    g.ellipse(Math.random() * w, Math.random() * h, r, r * (0.6 + Math.random() * 0.8), Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function texGround(kind) {
  const [c, g] = makeCanvas(640, 640);
  const P = {
    city: { base: '#e4dac2', tints: ['#cfc3a4', '#b9b79a', '#d8c9a8', '#c7bda8'] },
    stream: { base: '#d9d5b9', tints: ['#b9c7ab', '#a9bfb6', '#cfd0b0', '#c3c9a4'] },
    court: { base: '#e4d6b8', tints: ['#cdbf9f', '#c3b392', '#d6c8aa', '#c9b998'] },
    wild: { base: '#e8d2ae', tints: ['#d9b98a', '#cfa877', '#e2c69a', '#d4b184'] },
    title: { base: '#eae0c8', tints: ['#d9cdb2', '#cfc2a5', '#e0d4ba'] },
  }[kind];
  g.fillStyle = P.base; g.fillRect(0, 0, 640, 640);
  for (let i = 0; i < 26; i++) wash(g, Math.random() * 640, Math.random() * 640, 50 + Math.random() * 110, P.tints[i % P.tints.length], 0.5);

  if (kind === 'city') {
    // 街边铺地砖
    g.save();
    g.strokeStyle = 'rgba(88,72,56,0.42)'; g.lineWidth = 2.2;
    for (let r = 0; r <= 8; r++) {
      const y = r * 80;
      g.beginPath();
      for (let x = 0; x <= 640; x += 32) g.lineTo(x, y + Math.sin(x * 0.04 + r) * 2.2 + (Math.random() - 0.5) * 2);
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const x = i * 128 + (Math.random() - 0.5) * 10;
      g.beginPath();
      for (let y = 0; y <= 640; y += 40) g.lineTo(x + Math.sin(y * 0.03 + i) * 2 + (Math.random() - 0.5) * 2.4, y);
      g.stroke();
    }
    g.restore();
    for (let i = 0; i < 12; i++) {
      const tx = Math.floor(Math.random() * 5) * 128, ty = Math.floor(Math.random() * 8) * 80;
      wash(g, tx + 64, ty + 40, 70, P.tints[i % P.tints.length], 0.5, 4);
    }
  } else if (kind === 'court') {
    // 青石板
    g.save();
    g.strokeStyle = 'rgba(92,78,60,0.45)'; g.lineWidth = 2;
    const rows = 8, cols = 5;
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        const x = q * 128 + (r % 2 ? 64 : 0), y = r * 80;
        g.beginPath();
        g.roundRect(x + 4, y + 4, 120, 72, 12);
        g.stroke();
        if (Math.random() < 0.35) wash(g, x + 64, y + 40, 46, P.tints[Math.floor(Math.random() * 4)], 0.42, 3);
      }
    }
    g.restore();
  } else if (kind === 'stream') {
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * 640, y = Math.random() * 640, r = 8 + Math.random() * 16;
      g.save();
      g.globalAlpha = 0.35 + Math.random() * 0.3;
      g.fillStyle = ['#b9b7a2', '#a8ab98', '#cfc8b2', '#9aa395'][i % 4];
      g.strokeStyle = 'rgba(80,72,58,0.4)'; g.lineWidth = 1.4;
      g.beginPath(); g.ellipse(x, y, r, r * 0.7, Math.random() * 3, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    }
    speckle(g, 640, 640, '#5f6e4a', 50, 1, 2.4, 0.2);
  } else if (kind === 'wild') {
    g.save();
    g.strokeStyle = 'rgba(122,96,64,0.5)'; g.lineWidth = 1.8;
    for (let i = 0; i < 26; i++) {
      let x = Math.random() * 640, y = Math.random() * 640;
      g.beginPath(); g.moveTo(x, y);
      const n = 3 + Math.floor(Math.random() * 4);
      for (let k = 0; k < n; k++) { x += (Math.random() - 0.5) * 90; y += (Math.random() - 0.5) * 90; g.lineTo(x, y); }
      g.globalAlpha = 0.35 + Math.random() * 0.3;
      g.stroke();
    }
    g.restore();
    speckle(g, 640, 640, '#a07d52', 120, 0.8, 2.2, 0.22);
  }
  speckle(g, 640, 640, '#6b5a44', 140, 0.5, 1.4, 0.12);
  return toTex(c);
}

function texBrick() {
  const [c, g] = makeCanvas(640, 460);
  g.fillStyle = '#d9cbb0'; g.fillRect(0, 0, 640, 460);
  const bw = 82, bh = 30, gap = 4;
  const cols = ['#bd8d66', '#c79c74', '#ab7e5a', '#d1ab84', '#b58a64', '#c0926a'];
  for (let r = 0; r < 16; r++) {
    const off = r % 2 ? -bw / 2 : 0;
    for (let q = -1; q < 9; q++) {
      const x = q * bw + off, y = r * (bh + gap) / 1.12;
      const h = bh + (Math.random() - 0.5) * 4;
      g.save();
      g.fillStyle = cols[Math.floor(Math.random() * cols.length)];
      g.strokeStyle = 'rgba(88,66,48,0.5)'; g.lineWidth = 1.6;
      g.beginPath(); g.roundRect(x + 3, y + 2, bw - 6, h, 5); g.fill(); g.stroke();
      g.globalAlpha = 0.25; g.fillStyle = Math.random() < 0.5 ? '#f3e7d2' : '#6e4f38';
      g.beginPath(); g.roundRect(x + 6, y + 4, (bw - 12) * 0.5, h * 0.4, 4); g.fill();
      g.restore();
    }
  }
  for (let i = 0; i < 10; i++) wash(g, Math.random() * 640, Math.random() * 460, 60 + Math.random() * 60, ['#a3795a', '#e0cfb4', '#8a6a50'][i % 3], 0.4);
  speckle(g, 640, 460, '#6e5640', 200, 0.5, 1.6, 0.18);
  return toTex(c);
}

function texPlaster() {
  const [c, g] = makeCanvas(640, 420);
  g.fillStyle = '#ece2cb'; g.fillRect(0, 0, 640, 420);
  for (let i = 0; i < 22; i++) wash(g, Math.random() * 640, Math.random() * 420, 60 + Math.random() * 100, ['#dbcfb4', '#d2c5aa', '#e4d9c0', '#c9c0a8'][i % 4], 0.5);
  // 雨痕与细裂纹
  g.save(); g.strokeStyle = 'rgba(110,96,78,0.35)'; g.lineWidth = 1.4;
  for (let i = 0; i < 10; i++) {
    let x = Math.random() * 640, y = Math.random() * 120;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 26; y += 20 + Math.random() * 26; g.lineTo(x, y); }
    g.stroke();
  }
  g.restore();
  // 墙脚青苔
  const gr = g.createLinearGradient(0, 420, 0, 330);
  gr.addColorStop(0, 'rgba(120,138,92,0.62)'); gr.addColorStop(0.5, 'rgba(130,146,100,0.28)'); gr.addColorStop(1, 'rgba(130,146,100,0)');
  g.fillStyle = gr; g.fillRect(0, 330, 640, 90);
  for (let i = 0; i < 26; i++) wash(g, Math.random() * 640, 380 + Math.random() * 40, 16 + Math.random() * 26, '#7e9260', 0.6, 4, 0.35);
  speckle(g, 640, 420, '#8a7a60', 160, 0.5, 1.6, 0.16);
  return toTex(c);
}

// 城市楼体立面：按真实尺寸（米）画墙面、楼层窗、窗台、店面与雨痕；kind 决定墙面做法
function texFacade(o) {
  const { w, h, kind = 'plaster', floors = 3, cols = 4, ground = true, groundH = 3.4, seed = 1, lit = 0.14,
    wall = '#e7dcc5', frame = '#6f5843', glassA = '#b9cad0', glassB = '#8ea3ab' } = o;
  const ppm = 54;
  const k = Math.min(1, 980 / (Math.max(w, h) * ppm));
  const cw = Math.max(48, Math.round(w * ppm * k)), ch = Math.max(48, Math.round(h * ppm * k));
  const [c, g] = makeCanvas(cw, ch);
  const rnd = rngFrom(seed * 7919 + 17);
  const px = (m) => (m / w) * cw;
  const py = (m) => (1 - m / h) * ch;

  if (kind === 'glass') {
    // 玻璃幕墙：整面排玻璃格，横向分格 + 层间裙板
    g.fillStyle = '#8d9ca4'; g.fillRect(0, 0, cw, ch);
    const gc = Math.max(3, Math.round(w / 1.55));
    const rows = Math.max(3, Math.round(h / 3.05));
    const pw = cw / gc, ph = ch / rows;
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < gc; q++) {
        const x = q * pw, y = r * ph;
        if (rnd() < lit) g.fillStyle = '#efd9a4';
        else {
          const gr = g.createLinearGradient(0, y, 0, y + ph);
          gr.addColorStop(0, '#c4d6da'); gr.addColorStop(1, '#93aab4');
          g.fillStyle = gr;
        }
        g.fillRect(x + 1.5, y + 1.5, pw - 3, ph * 0.72);
        g.fillStyle = rnd() < 0.5 ? '#8496a0' : '#8f9fa8';
        g.fillRect(x + 1.5, y + ph * 0.74, pw - 3, ph * 0.26 - 2.5);
        if (rnd() < 0.14) { g.fillStyle = 'rgba(240,248,250,0.45)'; g.fillRect(x + pw * 0.12, y + 2, pw * 0.2, ph * 0.66); }
      }
    }
    g.fillStyle = 'rgba(56,62,66,0.35)'; g.fillRect(0, ch - py(0.5), cw, py(0.5));
    wash(g, cw * 0.5, ch * 0.3, cw * 0.5, '#cbdadf', 0.22, 4);
    speckle(g, cw, ch, '#5a666c', 90, 0.5, 1.5, 0.12);
    return toTex(c);
  }

  if (kind === 'brick') {
    g.fillStyle = '#d7c8ad'; g.fillRect(0, 0, cw, ch);
    const bh = Math.max(4, py(0) - py(0.24)), bw = Math.max(8, px(0.56));
    const pal = ['#bd8d66', '#c79c74', '#ab7e5a', '#d1ab84', '#b58a64', '#c0926a'];
    for (let r = 0; r * (bh + 1) < ch; r++) {
      const off = r % 2 ? -bw / 2 : 0;
      for (let q = -1; q * bw < cw + bw; q++) {
        g.fillStyle = pal[Math.floor(rnd() * pal.length)];
        g.fillRect(q * bw + off + 1, r * (bh + 1) + 0.5, bw - 2, bh - 1);
      }
    }
    for (let i = 0; i < 8; i++) wash(g, rnd() * cw, rnd() * ch, 40 + rnd() * 80, ['#a3795a', '#e0cfb4', '#8a6a50'][i % 3], 0.3);
  } else if (kind === 'concrete') {
    g.fillStyle = wall; g.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 10; i++) wash(g, rnd() * cw, rnd() * ch, cw * (0.12 + rnd() * 0.18), ['#c3c0b8', '#d8d5cd', '#bab8ae', '#cdc9bf'][i % 4], 0.42);
    // 分格缝
    g.strokeStyle = 'rgba(84,78,68,0.22)'; g.lineWidth = 1;
    const pn = Math.max(2, Math.round(w / 2.4));
    for (let i = 1; i < pn; i++) { const x = (i / pn) * cw; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, ch); g.stroke(); }
    const hn = Math.max(2, Math.round(h / 3.1));
    for (let j = 1; j < hn; j++) { const y = (j / hn) * ch; g.beginPath(); g.moveTo(0, y); g.lineTo(cw, y); g.stroke(); }
  } else {
    g.fillStyle = wall; g.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 12; i++) wash(g, rnd() * cw, rnd() * ch, cw * (0.1 + rnd() * 0.16), ['#d8ccb2', '#cfc3a8', '#e2d7bd', '#c9bfa6'][i % 4], 0.42);
    g.strokeStyle = 'rgba(110,96,78,0.22)'; g.lineWidth = Math.max(1, px(0.03));
    for (let i = 0; i < 9; i++) {
      const x = rnd() * cw, y0 = rnd() * ch * 0.5, len = ch * (0.1 + rnd() * 0.22);
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (rnd() - 0.5) * 6, y0 + len); g.stroke();
    }
  }

  // 上部楼层窗
  const topPad = Math.min(0.7, h * 0.05);
  const gy = ground ? groundH : 0;
  const fh = (h - topPad - gy) / Math.max(1, floors);
  const colW = w / cols;
  const ww = Math.min(colW * 0.46, fh * 0.58), wh = fh * 0.5;
  const drawWin = (xc, yc) => {
    const x0 = px(xc) - px(ww) / 2, y0 = py(yc) - py(wh) / 2, wpx = px(ww), hpx = py(wh);
    g.fillStyle = 'rgba(62,52,42,0.30)'; g.fillRect(x0 - px(0.06), y0 + hpx + px(0.05), wpx + px(0.12), Math.max(1.5, px(0.08)));
    if (rnd() < lit) g.fillStyle = '#f0d898';
    else {
      const gr = g.createLinearGradient(0, y0, 0, y0 + hpx);
      gr.addColorStop(0, glassA); gr.addColorStop(1, glassB);
      g.fillStyle = gr;
    }
    g.fillRect(x0, y0, wpx, hpx);
    if (rnd() < 0.4) { g.fillStyle = 'rgba(238,246,246,0.38)'; g.fillRect(x0 + wpx * 0.12, y0 + hpx * 0.1, wpx * 0.22, hpx * 0.8); }
    g.strokeStyle = frame; g.lineWidth = Math.max(1.2, px(0.07)); g.strokeRect(x0, y0, wpx, hpx);
    g.lineWidth = Math.max(1, px(0.04));
    g.beginPath(); g.moveTo(x0 + wpx / 2, y0); g.lineTo(x0 + wpx / 2, y0 + hpx); g.moveTo(x0, y0 + hpx / 2); g.lineTo(x0 + wpx, y0 + hpx / 2); g.stroke();
    if (rnd() < 0.3) { g.fillStyle = 'rgba(96,84,70,0.14)'; g.fillRect(x0 + wpx * 0.2, y0 + hpx, Math.max(1, wpx * 0.12), px(0.4 + rnd() * 0.8)); }
  };
  for (let j = 0; j < floors; j++) {
    const yc = gy + fh * (j + 0.52);
    g.fillStyle = 'rgba(72,58,44,0.16)'; g.fillRect(0, py(gy + fh * j) - 1, cw, Math.max(1, px(0.05)));
    for (let i = 0; i < cols; i++) drawWin((i + 0.5) * colW, yc);
  }
  g.fillStyle = 'rgba(72,58,44,0.20)'; g.fillRect(0, py(h - topPad * 0.55), cw, Math.max(1, px(0.08)));
  // 底层店面/门厅
  if (ground) {
    const y1 = py(groundH), hpx = ch - y1;
    g.fillStyle = 'rgba(70,58,46,0.18)'; g.fillRect(0, ch - hpx * 0.16, cw, hpx * 0.16);
    const n = Math.max(1, Math.round(w / 3.4)), seg = w / n;
    for (let i = 0; i < n; i++) {
      const x0 = px(i * seg + seg * 0.17), x1 = px((i + 1) * seg - seg * 0.17);
      const yTop = py(groundH * 0.80), yBot = py(groundH * 0.10);
      g.fillStyle = 'rgba(66,54,42,0.34)'; g.fillRect(x0 - px(0.1), yTop - px(0.22), (x1 - x0) + px(0.2), px(0.2));
      const door = n === 1 || i === n - 1 || rnd() < 0.35;
      g.fillStyle = door ? '#7c8b92' : '#a3b5bb'; g.fillRect(x0, yTop, x1 - x0, yBot - yTop);
      g.strokeStyle = frame; g.lineWidth = Math.max(1.2, px(0.06)); g.strokeRect(x0, yTop, x1 - x0, yBot - yTop);
      g.lineWidth = Math.max(1, px(0.04));
      g.beginPath(); g.moveTo((x0 + x1) / 2, yTop); g.lineTo((x0 + x1) / 2, yBot); g.moveTo(x0, yTop + (yBot - yTop) * 0.55); g.lineTo(x1, yTop + (yBot - yTop) * 0.55); g.stroke();
    }
  }
  const gr2 = g.createLinearGradient(0, ch, 0, ch - ch * 0.1);
  gr2.addColorStop(0, 'rgba(74,66,54,0.30)'); gr2.addColorStop(1, 'rgba(74,66,54,0)');
  g.fillStyle = gr2; g.fillRect(0, ch - ch * 0.1, cw, ch * 0.1);
  speckle(g, cw, ch, '#5f5342', Math.round(cw * ch / 5200), 0.5, 1.5, 0.13);
  return toTex(c);
}

function texRipple() {
  const [c, g] = makeCanvas(256, 256);
  g.clearRect(0, 0, 256, 256);
  const rnd = rngFrom(4411);
  g.filter = 'blur(1.4px)';
  for (let i = 0; i < 40; i++) {
    const y = rnd() * 256, x = rnd() * 256, len = 24 + rnd() * 70;
    g.strokeStyle = `rgba(255,250,236,${0.14 + rnd() * 0.3})`;
    g.lineWidth = 1 + rnd() * 2;
    g.beginPath();
    for (let k = 0; k <= 8; k++) { const px = x + (k / 8) * len, py = y + Math.sin(k * 0.9 + i) * 2.5; k ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
  }
  return toTex(c, [1, 1]);
}

function texWater() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#9dbcc0'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 24; i++) wash(g, Math.random() * 512, Math.random() * 512, 40 + Math.random() * 80, ['#7fa6ae', '#b7d0cc', '#8db0b8', '#c8dcd4'][i % 4], 0.5);
  speckle(g, 512, 512, '#e8f2ea', 60, 0.8, 2.2, 0.2);
  return toTex(c, [2, 1]);
}

// 水里的树影：画布上沿是贴着岸的树干，往下（远一点的水面）是倒挂展开的树冠，被水波切成断续的几截
function texReflect() {
  const [c, g] = makeCanvas(384, 512);
  const rnd = rngFrom(6161);
  g.clearRect(0, 0, 384, 512);
  g.filter = 'blur(7px)';
  g.fillStyle = 'rgba(104,104,104,0.82)';
  g.beginPath();
  g.moveTo(162, -8); g.lineTo(222, -8); g.quadraticCurveTo(206, 110, 200, 178);
  g.quadraticCurveTo(194, 214, 172, 206); g.quadraticCurveTo(182, 112, 162, -8);
  g.fill();
  g.filter = 'blur(5px)';
  // 树冠分成几团叶簇，簇与簇之间留出水色
  for (let i = 0; i < 8; i++) {
    const f = i / 7;
    const half = 18 + f * 134;
    const ccx = 192 + (rnd() - 0.5) * 1.35 * half;
    const ccy = 112 + f * 352 + (rnd() - 0.5) * 20;
    const R = 18 + f * 30 + rnd() * 10;
    for (let k = 0; k < 7; k++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * R;
      const x = ccx + Math.cos(a) * d * 1.35, y = ccy + Math.sin(a) * d * 0.75;
      const r = 11 + rnd() * 15 + f * 9;
      g.fillStyle = `rgba(255,255,255,${((0.7 + rnd() * 0.28) * (1 - 0.2 * f)).toFixed(3)})`;
      g.beginPath();
      g.ellipse(x, y, r * 1.3, r * 0.74, (rnd() - 0.5) * 1.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalCompositeOperation = 'destination-out';
  g.filter = 'blur(1.6px)';
  for (let i = 0; i < 16; i++) {
    const y = 26 + rnd() * 470, x = rnd() * 384, len = 70 + rnd() * 170;
    g.strokeStyle = `rgba(0,0,0,${(0.32 + rnd() * 0.4).toFixed(3)})`;
    g.lineWidth = 3 + rnd() * 5;
    g.beginPath();
    for (let k = 0; k <= 10; k++) { const qx = x + (k / 10) * len, qy = y + Math.sin(k * 0.8 + i) * 5; k ? g.lineTo(qx, qy) : g.moveTo(qx, qy); }
    g.stroke();
  }
  g.filter = 'none';
  for (const [x0, x1, rx] of [[0, 74, 0], [384, 310, 310]]) {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(rx, 0, 74, 512);
  }
  const grB = g.createLinearGradient(0, 512, 0, 440);
  grB.addColorStop(0, 'rgba(0,0,0,0.9)'); grB.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grB; g.fillRect(0, 440, 384, 72);
  g.globalCompositeOperation = 'source-over';
  return toTex(c);
}

function texRoad() {
  const [c, g] = makeCanvas(128, 512);
  g.fillStyle = '#8a8175'; g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 14; i++) wash(g, Math.random() * 128, Math.random() * 512, 20 + Math.random() * 40, ['#7b7268', '#999084', '#82796c'][i % 3], 0.5);
  // 路肩线
  g.fillStyle = 'rgba(238,228,204,0.72)'; g.fillRect(8, 0, 5, 512); g.fillRect(115, 0, 5, 512);
  // 中线虚线
  for (let y = 10; y < 512; y += 64) g.fillRect(61, y, 6, 36);
  speckle(g, 128, 512, '#5c554c', 80, 0.5, 1.6, 0.2);
  return toTex(c, [1, 3]);
}

// 雪毯纹理：半透明雪面，留些化开的空隙露出底下地面
function texSnow() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = 'rgba(247,251,255,0.94)'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) wash(g, Math.random() * 512, Math.random() * 512, 24 + Math.random() * 50, ['#ffffff', '#eef4fa', '#f8fbfe', '#e8f0f8'][i % 4], 0.5);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 16; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 10 + Math.random() * 24;
    g.save();
    g.filter = `blur(${(r * 0.5).toFixed(1)}px)`;
    g.globalAlpha = 0.16 + Math.random() * 0.2;
    g.beginPath();
    g.ellipse(x, y, r * (0.8 + Math.random() * 0.5), r * (0.4 + Math.random() * 0.4), Math.random() * 3, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.globalCompositeOperation = 'source-over';
  speckle(g, 512, 512, '#d8e4ef', 70, 1, 3, 0.18);
  speckle(g, 512, 512, '#ffffff', 90, 1, 2.8, 0.55);
  return toTex(c, [16, 16.5]);
}

function texCircleGlow(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const [c, g] = makeCanvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, inner); gr.addColorStop(0.55, inner.replace(/[\d.]+\)$/, '0.45)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return toTex(c);
}

function texSun() {
  const [c, g] = makeCanvas(256, 256);
  g.clearRect(0, 0, 256, 256);
  const gr = g.createRadialGradient(128, 128, 8, 128, 128, 122);
  gr.addColorStop(0, 'rgba(238,170,96,0.95)');
  gr.addColorStop(0.42, 'rgba(228,148,86,0.72)');
  gr.addColorStop(0.62, 'rgba(232,178,120,0.34)');
  gr.addColorStop(1, 'rgba(240,206,160,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  wash(g, 128, 128, 56, '#e8965a', 0.55, 6, 0.3);
  g.filter = 'none';
  g.globalCompositeOperation = 'destination-in';
  const mask = g.createRadialGradient(128, 128, 20, 128, 128, 124);
  mask.addColorStop(0, 'rgba(0,0,0,1)'); mask.addColorStop(0.78, 'rgba(0,0,0,1)'); mask.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = mask; g.fillRect(0, 0, 256, 256);
  return toTex(c);
}

/* ---------------- 几何小工具 ---------------- */

function edgeLines(mesh, mat, threshold = 35) {
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, threshold), mat);
  e.position.copy(mesh.position); e.rotation.copy(mesh.rotation); e.scale.copy(mesh.scale);
  return e;
}

function tube(points, radius, mat, segs = 24) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 5, false), mat);
}

/* ---------------- 场景 ---------------- */

export class Diorama {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // WebGPU 后端异步就绪（没有 WebGPU 时自动走 WebGL2），就绪前先不 render
    this.gpuReady = false;
    this.renderer.init().then(() => { this.gpuReady = true; }).catch((err) => {
      console.error(err);
      canvas.parentElement?.classList.add('no-webgl');
    });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1.4, 0.1, 360);
    this.look = new THREE.Vector3(1, 1, 0);
    this.camera.position.set(2.2, 1.6, 1.6);

    this.hemi = new THREE.HemisphereLight(0xfff4e0, 0xc0ad92, 1.15);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d2, 2.1);
    this.sun.position.set(7.2, 8.5, 2.6);
    this.sunDir = new THREE.Vector3(7.2, 8.5, 2.6).normalize();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -8; sc.near = 1; sc.far = 34;
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sun);
    this.fill = new THREE.DirectionalLight(0xd8e4ec, 0.45);
    this.fill.position.set(-6, 4, 5);
    this.scene.add(this.fill);
    // 雾天/雨雪的空气透视；平时密度为 0
    this.scene.fog = new THREE.FogExp2(0xd7d8cf, 0);

    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.t = 0;
    this.pointer = { x: 0, y: 0 };
    this.smooth = { x: 0, y: 0 };
    // 第一人称镜头：看向四地环境的方向（水平单位向量）、俯仰、前探距离、视场角
    this.cam = {
      fov: 44, pitch: 0.2, yaw: 0, fwd: 0.56, up: 0.05,
      dir: {
        都市街角: new THREE.Vector3(-0.74, 0, -0.67).normalize(),
        山涧溪畔: new THREE.Vector3(-0.10, 0, 0.995).normalize(),
        老宅庭院: new THREE.Vector3(-0.74, 0, -0.67).normalize(),
        荒原公路: new THREE.Vector3(0.22, 0, -0.975).normalize(),
        title: new THREE.Vector3(-0.69, 0, -0.72).normalize(),
      },
    };
    this.place = null;
    this.sub = '';
    this.env = null;
    this.halfW = 4.2;
    this.halfH = 2.6;

    this.leafTint = uniform(new THREE.Vector3(1, 1, 1));
    this.tintCol = new THREE.Color('#8fb06a');
    this.seasonShift = seasonShift(TREE_SEED, TREE_DEF.variation);
    sceneWind.set({ direction: [0.8, 0, 0.6], strength: 0.35 });
    this.buildMaterials();
    this.buildCore();
    this.buildEnvs();
    this.buildParticles();
    this.buildDoomFx();
    this.buildBondFx();
    this.buildWeatherFx();

    this.target = { height: 0.34, crown: 0.36, thick: 0.34, health: 0.7, season: '春', seasonU: 0.05, bond: 0, omen: 0, spread: 0, flood: 0, glow: 0, light: 1, snow: 0 };
    this.cur = { ...this.target };
    this.tgtCap = null;
    this.curCap = null;
    this.endedAt = 0;

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this._onMove = (e) => {
      this.pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
      this.pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', this._onMove);
    this.resize();
    this.setPlace('都市街角', 'street');
    this._lastT = performance.now();
    this.running = true;
    this._loop = () => {
      if (!this.running) return;
      this.frame();
      requestAnimationFrame(this._loop);
    };
    requestAnimationFrame(this._loop);
  }

  buildMaterials() {
    const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, ...o });
    this.M = {
      ink: new THREE.LineBasicMaterial({ color: 0x4b3b2b, transparent: true, opacity: 0.55 }),
      ground: {
        都市街角: std({ map: texGround('city') }),
        山涧溪畔: std({ map: texGround('stream') }),
        老宅庭院: std({ map: texGround('court') }),
        荒原公路: std({ map: texGround('wild') }),
        title: std({ map: texGround('title') }),
      },
      brick: std({ map: texBrick() }),
      plaster: std({ map: texPlaster() }),
      stone: std({ color: 0xa9a898, roughness: 1, flatShading: true }),
      stoneDark: std({ color: 0x8b8a7e, roughness: 1, flatShading: true }),
      wood: std({ color: 0xa8835a, roughness: 0.9 }),
      woodDark: std({ color: 0x86633f, roughness: 0.9 }),
      slate: std({ color: 0x6f6a63, roughness: 1 }),
      glass: std({ color: 0xa9c6cc, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.72 }),
      glassCool: std({ color: 0xa3bfcb, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.74 }),
      concrete: std({ color: 0xd6d3ca, roughness: 0.95 }),
      concreteDark: std({ color: 0xb6b4ac, roughness: 0.95 }),
      steel: std({ color: 0x8f99a0, roughness: 0.55, metalness: 0.35 }),
      coolLight: new THREE.MeshBasicMaterial({ color: 0xe3eef1 }),
      shrub: std({ color: 0x7e9272, roughness: 1, flatShading: true }),
      warm: new THREE.MeshBasicMaterial({ color: 0xf2d08c }),
      metal: std({ color: 0x9a9a92, roughness: 0.5, metalness: 0.4 }),
      asphalt: std({ map: texRoad() }),
      branch: std({ color: 0x6f5a42, roughness: 1 }),
      cloth: std({ color: 0xd8c8b2, roughness: 1, side: THREE.DoubleSide }),
    };
    this.TEX = {
      ripple: texRipple(),
      water: texWater(),
      reflect: texReflect(),
      glow: texCircleGlow('rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
      sun: texSun(),
      snow: texSnow(),
    };
    this.snowMat = std({ color: 0xf2f7fb, roughness: 0.92 });
  }

  /* ---------- 舞台底板 + 雪 + 我代表的那棵树 ---------- */

  buildCore() {
    const M = this.M;
    const core = new THREE.Group();
    this.world.add(core);
    this.core = core;

    // 地面（各场地各有一块）：铺一张大圆盘一直到远处地平线，镜头俯视时远处不露地面方角
    this.groundMeshes = {};
    for (const p of ['都市街角', '山涧溪畔', '老宅庭院', '荒原公路', 'title']) {
      const g = new THREE.Mesh(new THREE.CircleGeometry(GROUND_R, 128), M.ground[p]);
      g.rotation.x = -Math.PI / 2;
      g.position.set(0, 0, -15);
      g.receiveShadow = true;
      g.visible = false;
      core.add(g);
      this.groundMeshes[p] = g;
      const map = M.ground[p].map;
      if (map) { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(GROUND_R * 2 / 18, GROUND_R * 2 / 8.2); }
    }

    // 冬雪：树脚一圈积雪堆（相对树脚摆放），只在雪天显露
    this.snowDrifts = [];
    this.snowOff = [];
    const rndS = rngFrom(1313);
    const driftGeo = new THREE.SphereGeometry(1, 12, 8);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(driftGeo, this.snowMat);
      const ang = (i / 14) * Math.PI * 2 + (rndS() - 0.5) * 0.6;
      const rr = 0.75 + rndS() * 2.3;
      const off = [Math.cos(ang) * rr * 1.3, Math.sin(ang) * rr * 0.85 - 0.15];
      this.snowOff.push(off);
      const sc = [0.5 + rndS() * 0.85, 0.1 + rndS() * 0.14, 0.36 + rndS() * 0.55];
      m.userData.s = sc;
      m.position.set(off[0], -0.02, off[1]);
      m.scale.set(...sc);
      m.rotation.y = rndS() * 3;
      m.receiveShadow = true;
      m.visible = false;
      core.add(m);
      this.snowDrifts.push(m);
    }

    // 几粒飘出的种子
    this.seeds = [];
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.TEX.glow, color: 0xf2ead4, transparent: true, opacity: 0.9, depthWrite: false }));
      s.scale.setScalar(0.16);
      s.visible = false;
      core.add(s);
      this.seeds.push({ sp: s, phase: i * 1.7, speed: 0.5 + i * 0.17, ox: -1.5 + i * 1.1, oy: 0 });
    }

    this.buildTree();
  }

  /* ---------- 我代表的那棵树：@casmo/tree.js 真实感阔叶树 ---------- */

  buildTree() {
    const leafTint = this.leafTint;
    this.tree = createPlant(TREE_DEF, {
      seed: TREE_SEED,
      growth: 0.4,
      season: 0.05,
      // 叶色由季节驱动；枯黄/结局色调用乘法比例叠上去，保留叶片纹理的明暗
      shaderHooks: { leaves: ({ color }) => color.mul(leafTint) },
    });
    this.core.add(this.tree);
    this.treeBase = new THREE.Vector3();
    this.treeBuilt = null;
    this.growthHeights = growthHeights(this.tree.wood.geometry);
    this.treeH = 0.6;
    this.forkBase = new THREE.Vector3(0.3, 1, 0.3);
    this.forkLocal = new THREE.Vector3();
    this.updateTreeGeometry();
  }

  // 按当前树形参数重建骨架（种子固定，改树冠/干粗/叶密度只改尺寸与叶覆盖，不重掷风骨）
  // 叶密度随健康与树体微调；活着的结局固定枝叶繁茂（末拍随机到冬天也要满树绿叶）
  leafLook(v) {
    const vig = Math.min(1, 0.55 * v.height + 0.45 * v.crown);
    let density = Math.max(0.08, Math.min(1, (0.7 + 0.3 * v.health) * (0.9 + 0.1 * vig)));
    if (this.ended && this.ended.state !== '消亡') density = Math.max(0.94, density);
    const dead = this.ended && this.ended.state === '消亡' ? 0.06 : 1;
    return { density, dead };
  }

  updateTreeGeometry() {
    const v = this.cur || { height: 0.34, crown: 0.36, thick: 0.34, health: 0.7 };
    const { density, dead } = this.leafLook(v);
    this.tree.regrow({ definition: treeDefinition(v.crown, v.thick, density, dead) });
    this.growthHeights = growthHeights(this.tree.wood.geometry);
    // 第一人称眼睛放在最低主枝的分叉点（骨架里一级枝起点里最低的那个）
    const sk = this.tree.data.skeleton;
    let fy = Infinity, fx = 0, fz = 0;
    for (const b of sk.branches) {
      if (b.level !== 1) continue;
      const p = b.points[0].position;
      if (p[1] < fy) { fy = p[1]; fx = p[0]; fz = p[2]; }
    }
    if (Number.isFinite(fy)) this.forkBase.set(fx, fy, fz);
    this.treeBuilt = { height: v.height, crown: v.crown, thick: v.thick, density, dead };
  }

  treeHeightAt(g) {
    const H = this.growthHeights;
    const x = Math.max(0, Math.min(1, g)) * GROWTH_STEPS;
    const i = Math.floor(x);
    return i >= GROWTH_STEPS ? H[GROWTH_STEPS] : H[i] + (H[i + 1] - H[i]) * (x - i);
  }

  /* ---------- 四地环境 ---------- */

  buildEnvs() {
    const M = this.M;
    const mkEnv = (name, build) => {
      const g = new THREE.Group();
      g.visible = false;
      this.core.add(g);
      const snowCaps = [];
      // 积雪盖：放在物体顶面的扁盒，雪天显现
      const cap = (w, h, d, x, y, z, parent = g, ry = 0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.snowMat);
        m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; m.visible = false; parent.add(m); snowCaps.push(m);
        return m;
      };
      const cfg = build(g, cap, snowCaps) || {};
      this.envs = this.envs || {};
      this.envs[name] = { group: g, snowCaps, ...cfg };
    };

    // 立体窗：外框 + 玻璃 + 中梃 + 窗台，本地坐标面向 +z，z = 0 贴墙面
    const winLit = new THREE.MeshBasicMaterial({ color: 0xf0d69a });
    const winCur = new THREE.MeshBasicMaterial({ color: 0xece3cf });
    const mkWindow = (parent, o = {}) => {
      const { w = 1.15, h = 1.55, frameM = M.woodDark, glassM = M.glass, sillM = M.stone, sill = true, lit = false,
        curtain = 0, side = -1, mull = true, sillW = 0.24 } = o;
      const grp = new THREE.Group();
      const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.16), frameM);
      fr.position.z = 0.02; fr.castShadow = true; fr.receiveShadow = true; grp.add(fr);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), lit ? winLit : glassM);
      gl.position.z = 0.10; grp.add(gl);
      if (!lit && curtain > 0) {
        const cu = new THREE.Mesh(new THREE.BoxGeometry(w * curtain, h - 0.05, 0.015), winCur);
        cu.position.set(side * (w / 2 - (w * curtain) / 2), 0, 0.124); grp.add(cu);
      }
      if (mull) {
        const mv = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.05), frameM); mv.position.z = 0.135; grp.add(mv);
        const mh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.05), frameM); mh.position.z = 0.135; grp.add(mh);
      }
      if (sill) {
        const sl = new THREE.Mesh(new THREE.BoxGeometry(w + 0.32, 0.1, sillW), sillM);
        sl.position.set(0, -(h / 2 + 0.14), sillW / 2 - 0.08); sl.castShadow = true; sl.receiveShadow = true; grp.add(sl);
      }
      parent.add(grp);
      return grp;
    };

    // 真实楼体：有进深、四面有墙有窗、檐口女儿墙和屋顶设备，不是一块立板
    const mkTower = (g, cap, o) => {
      const { x, z, w, d, h, kind = 'plaster', floors = 3, cols = 4, ground = true, groundH = 3.4, seed = 1,
        lit = 0.12, wall, frame, roofCol = 0x9d9a90, trimCol, glassA, glassB, tank = false, ac = true, bulk = true } = o;
      const mkFace = (fw, colsN, sd) => new THREE.MeshStandardMaterial({
        map: texFacade({ w: fw, h, kind, floors, cols: colsN, ground, groundH, seed: sd, lit, wall, frame, glassA, glassB }), roughness: 0.94,
      });
      const fMat = mkFace(w, cols, seed), sMat = mkFace(d, Math.max(1, Math.round(cols * d / w)), seed + 101);
      const rMat = new THREE.MeshStandardMaterial({ color: roofCol, roughness: 1 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sMat, sMat, rMat, rMat, fMat, fMat]);
      body.position.set(x, h / 2, z);
      body.castShadow = true; body.receiveShadow = true; g.add(body);
      g.add(edgeLines(body, M.ink, 30));
      const top = h;
      const tMat = new THREE.MeshStandardMaterial({ color: trimCol ?? new THREE.Color(wall || '#d9d0bc').multiplyScalar(0.8).getHex(), roughness: 1 });
      // 檐口 + 女儿墙
      const cor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.26, d + 0.36), tMat);
      cor.position.set(x, top - 0.1, z); cor.castShadow = true; cor.receiveShadow = true; g.add(cor);
      g.add(edgeLines(cor, M.ink, 40));
      for (const [pw, pd, ox, oz] of [[w + 0.36, 0.2, 0, d / 2 + 0.08], [w + 0.36, 0.2, 0, -d / 2 - 0.08], [0.2, d + 0.36, -w / 2 - 0.08, 0], [0.2, d + 0.36, w / 2 + 0.08, 0]]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.5, pd), tMat);
        p.position.set(x + ox, top + 0.25, z + oz); p.castShadow = true; p.receiveShadow = true; g.add(p);
      }
      const rn = rngFrom(seed * 131 + 7);
      if (bulk) {
        const bw = Math.min(3.2, w * 0.3), bd = Math.min(2.2, d * 0.36), bh = 1.4 + rn() * 0.6;
        const bx = x + (w * 0.5 - bw * 0.6 - 0.3) * (rn() < 0.5 ? 1 : -1), bz = z - d * 0.18 - rn() * d * 0.12;
        const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), tMat);
        b.position.set(bx, top + bh / 2, bz); b.castShadow = true; b.receiveShadow = true; g.add(b);
        g.add(edgeLines(b, M.ink, 40));
        cap(bw + 0.12, 0.1, bd + 0.12, bx, top + bh + 0.05, bz);
      }
      if (tank) {
        const tr = Math.min(0.85, w * 0.13), th = 1.3 + rn() * 0.4;
        const tx = x - w * 0.26 + rn() * w * 0.1, tz = z + d * 0.14;
        const leg = new THREE.Mesh(new THREE.BoxGeometry(tr * 1.5, 0.5, tr * 1.5), M.concreteDark);
        leg.position.set(tx, top + 0.25, tz); leg.castShadow = true; g.add(leg);
        const tk = new THREE.Mesh(new THREE.CylinderGeometry(tr, tr, th, 14), new THREE.MeshStandardMaterial({ color: 0xb9bcbc, roughness: 0.55, metalness: 0.3 }));
        tk.position.set(tx, top + 0.5 + th / 2, tz); tk.castShadow = true; g.add(tk);
        g.add(edgeLines(tk, M.ink, 40));
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(tr * 1.06, tr * 1.06, 0.1, 14), M.steel);
        lid.position.set(tx, top + 0.5 + th + 0.04, tz); g.add(lid);
      }
      if (ac) {
        for (let i = 0; i < 2; i++) {
          const aw = 0.8 + rn() * 0.5;
          const a = new THREE.Mesh(new THREE.BoxGeometry(aw, 0.55, 0.55), new THREE.MeshStandardMaterial({ color: 0xc2c4c0, roughness: 0.85 }));
          a.position.set(x + (i ? 1 : -1) * (w * 0.12 + rn() * w * 0.14), top + 0.3, z + d * 0.22 - rn() * 0.3);
          a.castShadow = true; g.add(a);
        }
      }
      cap(w - 0.5, 0.1, d - 0.5, x, top + 0.05, z);
    };

    // ---- 都市街角 · 普通街区 ----
    mkEnv('都市街角@street', (g, cap) => {
      // 主楼：一层砖砌铺面 + 三层住宅，楼体 11.5 × 6.0 × 12.6 m，正立面 z = -2.6
      const A = { cx: 0.75, cz: -5.6, w: 11.5, d: 6.0, gh: 3.6, fh: 3.0, nf: 3, front: -2.6 };
      A.h = A.gh + A.nf * A.fh;
      const brickMat = (fw, fh) => {
        const t = M.brick.map.clone();
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(fw / 5.75, fh / 3.6); t.needsUpdate = true;
        return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
      };
      const roofM = new THREE.MeshStandardMaterial({ color: 0x9b978c, roughness: 1 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(A.w, A.h, A.d), [
        brickMat(A.d, A.h), brickMat(A.d, A.h), roofM, roofM, brickMat(A.w, A.h), brickMat(A.w, A.h),
      ]);
      body.position.set(A.cx, A.h / 2, A.cz); body.castShadow = true; body.receiveShadow = true; g.add(body);
      g.add(edgeLines(body, M.ink, 30));
      // 一层大窗（原砖墙上的那扇）
      const win = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.2), M.glass);
      glass.position.set(0, 0, 0.17); win.add(glass);
      const frameM = M.woodDark;
      const fh = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.16, 0.24), frameM); fh.position.set(0, 1.12, 0.18); win.add(fh);
      const fh2 = fh.clone(); fh2.position.y = -1.12; win.add(fh2);
      const fv = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.24), frameM); fv.position.set(-1.72, 0, 0.18); win.add(fv);
      const fv2 = fv.clone(); fv2.position.x = 1.72; win.add(fv2);
      const mv = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.24, 0.2), frameM); mv.position.set(0, 0, 0.19); win.add(mv);
      const mh = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.09, 0.2), frameM); mh.position.set(0, 0.18, 0.19); win.add(mh);
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), M.warm);
      lamp.position.set(-0.8, 0.55, 0.171); win.add(lamp);
      const table = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.5), new THREE.MeshBasicMaterial({ color: 0xd8b98a, transparent: true, opacity: 0.55 }));
      table.position.set(0.7, -0.55, 0.172); win.add(table);
      win.position.set(1.5, 2.15, -2.66); g.add(win);
      // 窗台
      const sill = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.14, 0.4), M.stone); sill.position.set(1.5, 0.92, -2.5); sill.castShadow = true; g.add(sill);
      // 铺面木门（带玻璃与台阶）
      const doorG = new THREE.Group();
      const dFrame = new THREE.Mesh(new THREE.BoxGeometry(1.34, 2.44, 0.16), M.woodDark); dFrame.position.set(0, 1.22, 0.02); dFrame.castShadow = true; doorG.add(dFrame);
      doorG.add(edgeLines(dFrame, M.ink, 40));
      const dPanel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.16, 0.06), M.wood); dPanel.position.set(0, 1.12, 0.11); doorG.add(dPanel);
      const dGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.9), M.glass); dGlass.position.set(0, 1.62, 0.145); doorG.add(dGlass);
      const dBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.03), M.woodDark); dBar.position.set(0, 1.62, 0.15); doorG.add(dBar);
      const dKnob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M.metal); dKnob.position.set(0.37, 1.08, 0.17); doorG.add(dKnob);
      const dStep = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.5), M.stone); dStep.position.set(0, 0.05, 0.3); dStep.receiveShadow = true; doorG.add(dStep);
      doorG.position.set(-3.35, 0, A.front); g.add(doorG);
      // 长椅后的小窗
      const sw = mkWindow(g, { w: 1.3, h: 1.05, curtain: 0.32 });
      sw.position.set(-1.35, 2.0, A.front);
      // 二三层住宅窗（正面 5 列 × 3 层，两侧各 3 列 × 3 层）
      const rndA = rngFrom(515);
      const acM = new THREE.MeshStandardMaterial({ color: 0xc6c4bc, roughness: 0.85 });
      for (let j = 0; j < A.nf; j++) {
        const y = A.gh + A.fh * (j + 0.55);
        for (let i = 0; i < 5; i++) {
          const x = A.cx + (i - 2) * 2.0;
          const lit = (i * 3 + j * 5) % 11 === 2;
          const cur = !lit && rndA() < 0.4 ? 0.3 + rndA() * 0.12 : 0;
          const w1 = mkWindow(g, { w: 1.15, h: 1.55, lit, curtain: cur, side: rndA() < 0.5 ? -1 : 1 });
          w1.position.set(x, y, A.front);
          if ((i + j * 2) % 4 === 1) {
            const acU = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.3), acM);
            acU.position.set(x + 0.82, y - 0.5, A.front + 0.16); acU.castShadow = true; g.add(acU);
            g.add(edgeLines(acU, M.ink, 40));
          }
        }
        for (let s = 0; s < 3; s++) {
          const z = A.cz + (s - 1) * 1.7;
          const litS = (s * 2 + j * 3) % 7 === 1;
          const wr = mkWindow(g, { w: 1.0, h: 1.5, mull: false, lit: litS });
          wr.rotation.y = Math.PI / 2; wr.position.set(A.cx + A.w / 2, y, z);
          const wl = mkWindow(g, { w: 1.0, h: 1.5, mull: false, lit: !litS && (s + j) % 5 === 0 });
          wl.rotation.y = -Math.PI / 2; wl.position.set(A.cx - A.w / 2, y, z);
        }
      }
      // 檐口、女儿墙
      const trim = new THREE.MeshStandardMaterial({ color: 0xb3a48a, roughness: 1 });
      const cor = new THREE.Mesh(new THREE.BoxGeometry(A.w + 0.36, 0.28, A.d + 0.36), trim);
      cor.position.set(A.cx, A.h - 0.1, A.cz); cor.castShadow = true; cor.receiveShadow = true; g.add(cor);
      g.add(edgeLines(cor, M.ink, 40));
      for (const [pw, pd, ox, oz] of [[A.w + 0.36, 0.2, 0, A.d / 2 + 0.08], [A.w + 0.36, 0.2, 0, -A.d / 2 - 0.08], [0.2, A.d + 0.36, -A.w / 2 - 0.08, 0], [0.2, A.d + 0.36, A.w / 2 + 0.08, 0]]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.5, pd), trim);
        p.position.set(A.cx + ox, A.h + 0.25, A.cz + oz); p.castShadow = true; p.receiveShadow = true; g.add(p);
      }
      // 屋顶：楼梯间、不锈钢水箱、空调主机
      const bulk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 2.1), trim);
      bulk.position.set(3.55, A.h + 0.95, -6.9); bulk.castShadow = true; bulk.receiveShadow = true; g.add(bulk);
      g.add(edgeLines(bulk, M.ink, 40));
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 1.5, 16), new THREE.MeshStandardMaterial({ color: 0xb7bbbb, roughness: 0.5, metalness: 0.3 }));
      tank.position.set(-2.3, A.h + 1.3, -6.6); tank.castShadow = true; g.add(tank);
      g.add(edgeLines(tank, M.ink, 40));
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.1, 16), M.steel);
      lid.position.set(-2.3, A.h + 2.09, -6.6); g.add(lid);
      for (const [ax, az, aw] of [[0.9, -3.5, 0.95], [2.05, -3.45, 0.7]]) {
        const a = new THREE.Mesh(new THREE.BoxGeometry(aw, 0.6, 0.45), new THREE.MeshStandardMaterial({ color: 0xc2c4be, roughness: 0.85 }));
        a.position.set(ax, A.h + 0.3, az); a.castShadow = true; g.add(a);
        g.add(edgeLines(a, M.ink, 40));
      }
      // 长椅
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.6), M.wood); seat.position.y = 0.5; seat.castShadow = true; seat.receiveShadow = true; bench.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 0.1), M.wood); back.position.set(0, 0.9, -0.27); back.rotation.x = -0.14; back.castShadow = true; bench.add(back);
      for (const [lx, lz] of [[-0.9, 0.22], [0.9, 0.22], [-0.9, -0.22], [0.9, -0.22]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), M.woodDark); leg.position.set(lx, 0.25, lz); leg.castShadow = true; bench.add(leg);
      }
      bench.position.set(-1.6, 0, -1.25); bench.rotation.y = 0.12; g.add(bench);
      bench.add(edgeLines(seat, M.ink, 40));
      // 长椅上的小物（牵绊越多，留下的东西越多）
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.16, 12), M.cloth); cup.position.set(-1.95, 0.65, -1.2); cup.visible = false; g.add(cup);
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.2), new THREE.MeshStandardMaterial({ color: 0xc9a97c, roughness: 1 })); bag.position.set(-1.25, 0.71, -1.28); bag.rotation.y = 0.3; bag.visible = false; g.add(bag);
      // 路沿与车道
      const road = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 8.2), new THREE.MeshStandardMaterial({ color: 0x8d877c, roughness: 1 }));
      road.position.set(-6.2, 0.0, 0.55); road.receiveShadow = true; g.add(road);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 8.2), M.stone); curb.position.set(-4.85, 0.1, 0.55); curb.castShadow = true; curb.receiveShadow = true; g.add(curb);
      // 街对面与背后的楼群
      mkTower(g, cap, { x: -10.9, z: -4.9, w: 5.8, d: 6.2, h: 10.8, kind: 'plaster', wall: '#e6d6b6', floors: 2, cols: 3, ground: true, groundH: 3.5, seed: 21, ac: false });
      mkTower(g, cap, { x: -12.0, z: -14.2, w: 6.0, d: 7.2, h: 20.5, kind: 'concrete', wall: '#cfccc0', floors: 4, cols: 4, ground: true, groundH: 3.6, seed: 22, tank: true });
      mkTower(g, cap, { x: -4.4, z: -15.2, w: 7.6, d: 7.0, h: 17.5, kind: 'plaster', wall: '#dccfb4', floors: 4, cols: 5, ground: true, groundH: 3.4, seed: 23, tank: true });
      mkTower(g, cap, { x: -17.5, z: -24.5, w: 8.0, d: 8.0, h: 26.0, kind: 'glass', seed: 24, lit: 0.1, bulk: false });
      mkTower(g, cap, { x: -24.0, z: -36.0, w: 9.0, d: 8.0, h: 30.0, kind: 'concrete', wall: '#c8c6bf', floors: 8, cols: 5, ground: false, seed: 25, tank: true });
      mkTower(g, cap, { x: 4.6, z: -16.0, w: 6.5, d: 6.0, h: 17.0, kind: 'plaster', wall: '#d6d0c2', floors: 4, cols: 4, ground: true, groundH: 3.4, seed: 26, tank: true });
      cap(3.96, 0.1, 0.44, 1.5, 1.04, -2.5);
      cap(2.14, 0.09, 0.64, 0, 0.585, 0, bench);
      cap(2.14, 0.09, 0.15, 0, 1.19, -0.305, bench).rotation.x = -0.14;
      cap(0.28, 0.08, 8.2, -4.85, 0.245, 0.55);
      cap(2.6, 0.05, 8.2, -6.2, 0.075, 0.55);
      cap(A.w - 0.44, 0.1, A.d - 0.44, A.cx, A.h + 0.07, A.cz);
      cap(2.72, 0.1, 2.22, 3.55, A.h + 1.95, -6.9);
      return { bondProps: [{ obj: cup, at: 10 }, { obj: bag, at: 30 }] };
    });

    // ---- 都市街角 · 科研所附近 ----
    mkEnv('都市街角@research', (g, cap) => {
      // 主楼：一层门厅实验区 + 上方四层实验楼，楼体 11.5 × 7.0 × 18.0 m，正立面 z = -2.45
      // 正面墙体按两处幕墙洞口拼墙片，玻璃内凹、室内有实验层（楼板/后墙/实验台/样本架/顶灯），不是贴面
      const A = { cx: 0.4, cz: -5.95, w: 11.5, d: 7.0, gh: 5.6, fh: 3.1, nf: 4, front: -2.45 };
      A.h = A.gh + A.nf * A.fh;
      const XL = A.cx - A.w / 2, XR = A.cx + A.w / 2, ZF = A.front, ZB = A.cz - A.d / 2;
      const WT = 0.3, ZI = ZF - WT, GLZ = ZF - 0.23, BACKZ = ZI - 2.6, ROOMD = 2.6;
      const SW = -3.6, SE = 1.2, SY0 = 0.34, SY1 = 4.66;
      const CWX0 = -4.25, CWX1 = 5.05, CWN = 7, CWPW = (CWX1 - CWX0) / CWN, CWH = 2.05;
      const roofM = new THREE.MeshStandardMaterial({ color: 0x9d9b94, roughness: 1 });
      const mBack = new THREE.MeshStandardMaterial({ map: texFacade({ w: A.w, h: A.h, kind: 'concrete', wall: '#d6d3ca', floors: 0, ground: false, seed: 41 }), roughness: 0.95 });
      const mS = new THREE.MeshStandardMaterial({ map: texFacade({ w: A.d, h: A.h, kind: 'concrete', wall: '#d6d3ca', floors: 0, ground: false, seed: 42 }), roughness: 0.95 });
      // 正面墙片的混凝土贴图（2.4 × 3.1 m 一格，可重复）
      const cTex = (() => {
        const [c, g2] = makeCanvas(256, 256);
        g2.fillStyle = '#d6d3ca'; g2.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 6; i++) wash(g2, (i % 3) * 84 + 42, Math.floor(i / 3) * 120 + 56, 68, i % 2 ? '#cdcac1' : '#ddd9d0', 0.3);
        g2.strokeStyle = 'rgba(84,78,68,0.24)'; g2.lineWidth = 1.5;
        g2.beginPath(); g2.moveTo(255, 0); g2.lineTo(255, 256); g2.moveTo(0, 255); g2.lineTo(256, 255); g2.stroke();
        return toTex(c, [1, 1]);
      })();
      const wallM = new THREE.MeshStandardMaterial({ map: cTex, roughness: 0.95 });
      const wallBox = (x0, x1, y0, y1) => {
        const w = x1 - x0, h = y1 - y0;
        const geo = new THREE.BoxGeometry(w, h, WT);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2.4, uv.getY(i) * h / 3.1);
        const m = new THREE.Mesh(geo, wallM);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, ZF - WT / 2);
        m.castShadow = true; m.receiveShadow = true; g.add(m);
        g.add(edgeLines(m, M.ink, 35));
        return m;
      };
      const basicM = (color) => new THREE.MeshBasicMaterial({ color });
      const im = {
        slab: basicM(0xa6b0b1), ceil: basicM(0xd4d9d6), backLit: basicM(0xe6e8da), backDim: basicM(0x84929c), backLobby: basicM(0x9aa8ad),
        frame: basicM(0xc9c6ba), bench: basicM(0xc8c1ad), leg: basicM(0x8d979c), dark: basicM(0x4f5d64),
        screen: basicM(0x9fc6ce), shelf: basicM(0x9aa3a6), pot: basicM(0xb98a66), trunk: basicM(0x7a6046),
        leaf: basicM(0x6f9463), leaf2: basicM(0x86ab6f), blind: basicM(0xdcd8c8), lightOn: basicM(0xf0f5ee), lightOff: basicM(0xb9c4c4),
        vial: [basicM(0xa8d88e), basicM(0x9bcbd8), basicM(0xe6c784), basicM(0xd69aa0)],
      };
      const glassCW = new THREE.MeshStandardMaterial({ color: 0xa9c4ce, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.46, side: THREE.DoubleSide });
      // 药液小瓶、培养树苗、实验台（显微镜 / 试管架 / 显示屏 / 台面上的小树苗）
      const vials = (x, y, z, n, span, r, seed) => {
        const rv = rngFrom(seed);
        const geo = new THREE.CylinderGeometry(r, r, 0.13, 7);
        for (let i = 0; i < n; i++) {
          const m = new THREE.Mesh(geo, im.vial[Math.floor(rv() * 4)]);
          m.position.set(x - span / 2 + ((i + 0.5) / n) * span, y, z);
          m.scale.y = 0.8 + rv() * 0.4;
          g.add(m);
        }
      };
      const sapling = (x, y0, z, h, seed) => {
        const rs = rngFrom(seed);
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.2, 9), im.pot);
        pot.position.set(x, y0 + 0.1, z); g.add(pot);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, h, 6), im.trunk);
        stem.position.set(x, y0 + 0.2 + h / 2, z); g.add(stem);
        for (let i = 0; i < 3; i++) {
          const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13 + rs() * 0.07, 0), i % 2 ? im.leaf : im.leaf2);
          lf.position.set(x + (rs() - 0.5) * 0.24, y0 + 0.2 + h * (0.6 + i * 0.18), z + (rs() - 0.5) * 0.12);
          lf.scale.set(1, 0.82, 1); g.add(lf);
        }
      };
      const labBench = (x, z, y0, w, kind, seed) => {
        const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.44), im.bench);
        top.position.set(x, y0 + 0.8, z); g.add(top);
        for (const sx of [-w / 2 + 0.09, w / 2 - 0.09]) {
          const sd = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.4), im.leg);
          sd.position.set(x + sx, y0 + 0.39, z); g.add(sd);
        }
        const ty = y0 + 0.83;
        if (kind === 'micro') {
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.12), im.dark); base.position.set(x - 0.1, ty + 0.015, z); g.add(base);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), im.dark); arm.position.set(x - 0.16, ty + 0.12, z - 0.02); g.add(arm);
          const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 6), im.dark); tub.rotation.x = 0.5; tub.position.set(x - 0.1, ty + 0.2, z + 0.01); g.add(tub);
        } else if (kind === 'vials') {
          const rack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.12), im.shelf); rack.position.set(x - 0.1, ty + 0.02, z); g.add(rack);
          vials(x - 0.1, ty + 0.1, z, 5, 0.28, 0.028, seed + 3);
        } else if (kind === 'screen') {
          const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.06), im.dark); st.position.set(x + 0.08, ty + 0.06, z); g.add(st);
          const sc = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.03), im.dark); sc.position.set(x + 0.08, ty + 0.21, z); g.add(sc);
          const gl = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.17, 0.012), im.screen); gl.position.set(x + 0.08, ty + 0.21, z + 0.02); g.add(gl);
        } else if (kind === 'sapling') {
          sapling(x - 0.06, ty, z, 0.36, seed + 5);
        }
      };
      // 楼体：左右山墙 + 后墙 + 屋面板；正面另按洞口拼墙片
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(WT, A.h, A.d), [mS, mS, roofM, roofM, mS, mS]);
      sideL.position.set(XL + WT / 2, A.h / 2, A.cz); sideL.castShadow = true; sideL.receiveShadow = true; g.add(sideL);
      g.add(edgeLines(sideL, M.ink, 30));
      const sideR = sideL.clone(); sideR.position.x = XR - WT / 2; g.add(sideR);
      g.add(edgeLines(sideR, M.ink, 30));
      const rearW = new THREE.Mesh(new THREE.BoxGeometry(A.w - 2 * WT, A.h, WT), [mBack, mBack, roofM, roofM, mBack, mBack]);
      rearW.position.set(A.cx, A.h / 2, ZB + WT / 2); rearW.castShadow = true; rearW.receiveShadow = true; g.add(rearW);
      g.add(edgeLines(rearW, M.ink, 30));
      const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(A.w - 0.4, 0.16, A.d - 0.4), roofM);
      roofSlab.position.set(A.cx, A.h - 0.1, A.cz); roofSlab.receiveShadow = true; g.add(roofSlab);
      // 正面墙片：左/右墩、各层窗间墙、顶层过梁、一层幕墙四周墙垛与一层右侧实墙
      const upBot = [], upTop = [];
      for (let j = 0; j < A.nf; j++) {
        const yc = A.gh + A.fh * (j + 0.5);
        upBot.push(yc - CWH / 2); upTop.push(yc + CWH / 2);
      }
      wallBox(XL, CWX0, 0, A.h);
      wallBox(CWX1, XR, 0, A.h);
      wallBox(CWX0, CWX1, A.gh, upBot[0]);
      for (let j = 1; j < A.nf; j++) wallBox(CWX0, CWX1, upTop[j - 1], upBot[j]);
      wallBox(CWX0, CWX1, upTop[A.nf - 1], A.h);
      wallBox(CWX0, SW, 0, A.gh);
      wallBox(SW, SE, 0, SY0);
      wallBox(SW, SE, SY1, A.gh);
      wallBox(SE, CWX1, 0, A.gh);
      // 底座与腰线
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.56, 0.36, 0.4), M.concreteDark);
      plinth.position.set(0.4, 0.18, -2.56); plinth.receiveShadow = true; g.add(plinth);
      g.add(edgeLines(plinth, M.ink, 40));
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.18, 0.56), M.steel);
      parapet.position.set(0.4, 5.68, -2.56); parapet.castShadow = true; g.add(parapet);
      g.add(edgeLines(parapet, M.ink, 40));
      // 一层门厅 / 样品陈列区：楼地面、后墙、标本架、实验台、培育树苗、顶灯（在幕墙玻璃后面）
      const gFloor = new THREE.Mesh(new THREE.BoxGeometry(SE - SW + 0.4, 0.16, ROOMD + 0.2), im.slab);
      gFloor.position.set((SW + SE) / 2, SY0 - 0.08, (ZI + BACKZ) / 2 - 0.05); gFloor.receiveShadow = true; g.add(gFloor);
      const gCeil = new THREE.Mesh(new THREE.BoxGeometry(SE - SW + 0.4, 0.12, ROOMD + 0.2), im.ceil);
      gCeil.position.set((SW + SE) / 2, SY1 + 0.06, (ZI + BACKZ) / 2 - 0.05); g.add(gCeil);
      const gBack = new THREE.Mesh(new THREE.PlaneGeometry(SE - SW, SY1 - SY0), im.backLobby);
      gBack.position.set((SW + SE) / 2, (SY0 + SY1) / 2, BACKZ + 0.01); g.add(gBack);
      for (const [sx2, ry] of [[SW + 0.01, Math.PI / 2], [SE - 0.01, -Math.PI / 2]]) {
        const sw2 = new THREE.Mesh(new THREE.PlaneGeometry(ROOMD, SY1 - SY0), im.backLobby);
        sw2.rotation.y = ry; sw2.position.set(sx2, (SY0 + SY1) / 2, (ZI + BACKZ) / 2 - 0.05); g.add(sw2);
      }
      for (const sx of [-2.5, -1.0]) {
        for (const ux of [-0.62, 0.62]) {
          const up = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.5, 0.34), im.shelf);
          up.position.set(sx + ux, SY0 + 1.25, BACKZ + 0.34); g.add(up);
        }
        for (let s = 0; s < 4; s++) {
          const by = SY0 + 0.5 + s * 0.55;
          const bd = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.045, 0.34), im.frame);
          bd.position.set(sx, by, BACKZ + 0.34); g.add(bd);
          vials(sx, by + 0.09, BACKZ + 0.36, 9, 1.16, 0.035, 300 + Math.round(-sx * 10) + s);
        }
      }
      // 后墙上的门与展板
      const bDoor = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.1, 0.05), basicM(0x73828a));
      bDoor.position.set(0.55, SY0 + 1.05, BACKZ + 0.04); g.add(bDoor);
      const bFrame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.07), im.frame);
      bFrame.position.set(0.55, SY0 + 2.15, BACKZ + 0.05); g.add(bFrame);
      const chart = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.86), basicM(0xe2e7dc));
      chart.position.set(0.55, 3.35, BACKZ + 0.04); g.add(chart);
      const chLeaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), basicM(0x7fa06d));
      chLeaf.position.set(0.55, 3.42, BACKZ + 0.06); chLeaf.scale.set(1, 0.8, 0.05); g.add(chLeaf);
      for (const lx of [-2.7, -1.2, 0.3]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.16), im.lightOn);
        lamp.position.set(lx, SY1 - 0.03, ZI - 1.3); g.add(lamp);
      }
      labBench(-2.2, ZI - 1.0, SY0, 1.25, 'screen', 411);
      labBench(-0.4, ZI - 1.05, SY0, 1.0, 'vials', 412);
      labBench(-2.3, ZI - 1.75, SY0, 1.0, 'micro', 416);
      sapling(-3.05, SY0, ZI - 0.5, 1.15, 413);
      sapling(0.62, SY0, ZI - 0.52, 1.5, 414);
      sapling(-0.05, SY0, ZI - 1.7, 0.92, 415);
      // 内凹玻璃 + 立体钢框（竖挺/横挺，深 0.36 m），少数窗格下半截卷帘
      const cols = 4, rows = 4, pw = (SE - SW) / cols, ph = (SY1 - SY0) / rows;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const pane = new THREE.Mesh(new THREE.BoxGeometry(pw - 0.08, ph - 0.08, 0.03), glassCW);
          pane.position.set(SW + pw * (c + 0.5), SY0 + ph * (r + 0.5), GLZ); g.add(pane);
        }
      }
      for (const [c, r, k] of [[0, 3, 0.5], [3, 2, 0.42], [1, 3, 0.35]]) {
        const bh = ph * k;
        const bl = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.1, bh), im.blind);
        bl.position.set(SW + pw * (c + 0.5), SY0 + ph * (r + 1) - bh / 2, GLZ - 0.03); g.add(bl);
      }
      for (let i = 0; i <= cols; i++) {
        const mv = new THREE.Mesh(new THREE.BoxGeometry(0.1, SY1 - SY0 + 0.1, 0.36), M.steel);
        mv.position.set(SW + pw * i, (SY0 + SY1) / 2, ZF - WT / 2); mv.castShadow = true; g.add(mv);
      }
      for (let j = 0; j <= rows; j++) {
        const mh = new THREE.Mesh(new THREE.BoxGeometry(SE - SW + 0.1, 0.1, 0.36), M.steel);
        mh.position.set((SW + SE) / 2, SY0 + ph * j, ZF - WT / 2); mh.castShadow = true; g.add(mh);
      }
      // 入口：玻璃门（门后是门厅暗部与两条灯带）+ 雨棚与拉杆 + 台阶 + 门牌
      const door = new THREE.Group();
      const lobbyB = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.2), basicM(0x56656c));
      lobbyB.position.set(0, 1.1, 0.005); door.add(lobbyB);
      for (const lx of [-0.34, 0.32]) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.08), im.lightOn);
        strip.position.set(lx, 2.02, 0.02); door.add(strip);
      }
      const dGlass = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 0.03), glassCW);
      dGlass.position.set(0, 1.1, 0.05); door.add(dGlass);
      const dTop = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.1, 0.14), M.steel); dTop.position.set(0, 2.23, 0.05); door.add(dTop);
      const dL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.28, 0.14), M.steel); dL.position.set(-1.03, 1.14, 0.05); door.add(dL);
      const dR = dL.clone(); dR.position.x = 1.03; door.add(dR);
      const dMid = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.2, 0.12), M.steel); dMid.position.set(0, 1.1, 0.05); door.add(dMid);
      for (const hx of [-0.14, 0.14]) {
        const hd = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.06), M.steel); hd.position.set(hx, 1.08, 0.11); door.add(hd);
      }
      door.position.set(3.0, 0.14, -2.43); g.add(door);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 0.08), M.steel);
      plate.position.set(3.0, 2.92, -2.41); g.add(plate);
      g.add(edgeLines(plate, M.ink, 40));
      const [signC, signG] = makeCanvas(256, 64);
      signG.fillStyle = '#2f3f49'; signG.fillRect(0, 0, 256, 64);
      signG.fillStyle = '#e8eef0';
      signG.font = 'bold 34px "Microsoft YaHei", "PingFang SC", sans-serif';
      signG.textAlign = 'center'; signG.textBaseline = 'middle';
      signG.fillText('植物研究所', 128, 34);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.26), new THREE.MeshBasicMaterial({ map: toTex(signC) }));
      sign.position.set(3.0, 2.92, -2.365); g.add(sign);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 1.0), M.steel);
      canopy.position.set(3.0, 2.62, -2.05); canopy.castShadow = true; g.add(canopy);
      g.add(edgeLines(canopy, M.ink, 40));
      for (const rx of [-1.3, 1.3]) {
        g.add(tube([new THREE.Vector3(3.0 + rx, 2.68, -1.6), new THREE.Vector3(3.0 + rx, 3.5, -2.43)], 0.022, M.steel, 6));
      }
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.8), M.stone);
      step.position.set(3.0, 0.07, -2.13); step.receiveShadow = true; g.add(step);
      g.add(edgeLines(step, M.ink, 40));
      // 入口两侧与上方的一层窗（立体钢框 + 冷玻璃，部分亮灯/带窗帘）
      const winOpt = (lit = false, curtain = 0, side = -1) => ({ frameM: M.steel, glassM: M.glassCool, sillM: M.concreteDark, mull: true, lit, curtain, side, sillW: 0.18 });
      const addWin = (x, y, w, h, o) => { const wn = mkWindow(g, { w, h, ...o }); wn.position.set(x, y, ZF); return wn; };
      addWin(1.56, 1.62, 0.5, 1.55, winOpt(false, 0.34, 1));
      addWin(4.55, 1.55, 0.72, 1.7, winOpt(false, 0.3, -1));
      addWin(5.6, 1.75, 0.72, 1.8, winOpt(false, 0.3, 1));
      addWin(1.66, 3.98, 0.56, 1.35, winOpt(false, 0.3, -1));
      addWin(3.0, 4.05, 1.5, 1.35, winOpt(true));
      addWin(4.55, 3.98, 0.72, 1.35, winOpt(true));
      addWin(5.6, 4.05, 0.72, 1.35, winOpt(false, 0.32, 1));
      // 花池与修剪灌木
      const mkPlanter = (x, w) => {
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, 0.5), M.concreteDark);
        box.position.set(x, 0.21, -2.02); box.castShadow = true; box.receiveShadow = true; g.add(box);
        g.add(edgeLines(box, M.ink, 40));
        const n = Math.max(1, Math.round(w / 0.6));
        for (let i = 0; i < n; i++) {
          const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), M.shrub);
          s.position.set(x - w / 2 + (i + 0.5) * (w / n), 0.52 + (i % 2) * 0.04, -2.02);
          s.scale.set(1.1, 0.85 + (i % 2) * 0.12, 1); s.rotation.y = i * 1.3; s.castShadow = true; g.add(s);
        }
      };
      mkPlanter(-2.4, 2.0);
      mkPlanter(4.7, 0.8);
      // 现代长凳（混凝土 + 钢脚）
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.55), M.concrete);
      seat.position.y = 0.47; seat.castShadow = true; seat.receiveShadow = true; bench.add(seat);
      for (const lx of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.44), M.steel);
        leg.position.set(lx, 0.21, 0); leg.castShadow = true; bench.add(leg);
      }
      bench.position.set(-1.6, 0, -1.25); bench.rotation.y = 0.12; g.add(bench);
      bench.add(edgeLines(seat, M.ink, 40));
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.15, 12), new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 1 }));
      mug.position.set(-1.95, 0.595, -1.2); mug.visible = false; g.add(mug);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.26), M.slate);
      pad.position.set(-1.25, 0.535, -1.3); pad.rotation.y = 0.25; pad.visible = false; g.add(pad);
      // 路沿与车道
      const road = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 8.2), new THREE.MeshStandardMaterial({ color: 0x7f8488, roughness: 1 }));
      road.position.set(-6.2, 0.0, 0.55); road.receiveShadow = true; g.add(road);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 8.2), M.stone);
      curb.position.set(-4.85, 0.1, 0.55); curb.castShadow = true; curb.receiveShadow = true; g.add(curb);
      // 上部四层玻璃幕墙：内凹玻璃 + 每层实验室内景（楼板/天花/后墙/隔断/实验台/样本架/顶灯/卷帘）+ 立体钢框
      const kinds = ['micro', 'vials', 'screen', 'sapling'];
      for (let j = 0; j < A.nf; j++) {
        const yc = A.gh + A.fh * (j + 0.5), yb = upBot[j], yt = upTop[j];
        const fl = new THREE.Mesh(new THREE.BoxGeometry(CWX1 - CWX0 + 0.8, 0.14, ROOMD), im.slab);
        fl.position.set((CWX0 + CWX1) / 2, yb - 0.07, (ZI + BACKZ) / 2); g.add(fl);
        const ce = new THREE.Mesh(new THREE.BoxGeometry(CWX1 - CWX0 + 0.8, 0.12, ROOMD), im.ceil);
        ce.position.set((CWX0 + CWX1) / 2, yt + 0.06, (ZI + BACKZ) / 2); g.add(ce);
        for (const [sx2, ry] of [[CWX0 + 0.01, Math.PI / 2], [CWX1 - 0.01, -Math.PI / 2]]) {
          const sw2 = new THREE.Mesh(new THREE.PlaneGeometry(ROOMD, CWH), im.backDim);
          sw2.rotation.y = ry; sw2.position.set(sx2, yc, (ZI + BACKZ) / 2); g.add(sw2);
        }
        for (let c = 0; c < CWN; c++) {
          const cx = CWX0 + CWPW * (c + 0.5);
          const lit = (c * 3 + j * 5) % 9 === 2;
          const bw = new THREE.Mesh(new THREE.PlaneGeometry(CWPW, CWH), lit ? im.backLit : im.backDim);
          bw.position.set(cx, yc, BACKZ + 0.01); g.add(bw);
          if (c % 2 === 1 && c < CWN - 1) {
            const pt = new THREE.Mesh(new THREE.BoxGeometry(0.12, CWH, 0.22), im.frame);
            pt.position.set(CWX0 + CWPW * (c + 1), yc, BACKZ + 0.25); g.add(pt);
          }
          if ((c + j) % 3 === 0) {
            const sx = cx + 0.08, sz = BACKZ + 0.42;
            for (const ux of [-0.34, 0.34]) {
              const up = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.3), im.shelf);
              up.position.set(sx + ux, yb + 0.75, sz); g.add(up);
            }
            for (let s = 0; s < 3; s++) {
              const by = yb + 0.42 + s * 0.42;
              const bd = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.035, 0.3), im.frame);
              bd.position.set(sx, by, sz); g.add(bd);
              vials(sx, by + 0.085, sz + 0.02, 5, 0.6, 0.03, 200 + j * 7 + c * 3 + s);
            }
          }
          labBench(cx - 0.04, ZI - 0.92, yb, 0.86, kinds[(c + j * 2) % 4], 100 + j * 10 + c);
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(CWPW * 0.58, 0.035, 0.12), lit ? im.lightOn : im.lightOff);
          lamp.position.set(cx, yt - 0.035, ZI - 1.15); g.add(lamp);
          if ((c * 2 + j) % 11 === 4) {
            const bh = CWH * 0.42;
            const bl = new THREE.Mesh(new THREE.PlaneGeometry(CWPW - 0.1, bh), im.blind);
            bl.position.set(cx, yt - bh / 2, GLZ - 0.03); g.add(bl);
          }
          const pane = new THREE.Mesh(new THREE.BoxGeometry(CWPW - 0.09, CWH - 0.04, 0.03), glassCW);
          pane.position.set(cx, yc, GLZ); g.add(pane);
        }
        for (const [ty, th] of [[yb + 0.05, 0.09], [yc + 0.38, 0.05], [yt - 0.05, 0.09]]) {
          const tr = new THREE.Mesh(new THREE.BoxGeometry(CWX1 - CWX0 + 0.06, th, 0.36), M.steel);
          tr.position.set((CWX0 + CWX1) / 2, ty, ZF - WT / 2); g.add(tr);
        }
        const sillB = new THREE.Mesh(new THREE.BoxGeometry(CWX1 - CWX0 + 0.16, 0.12, 0.26), M.steel);
        sillB.position.set((CWX0 + CWX1) / 2, yb - 0.04, -2.38); sillB.castShadow = true; g.add(sillB);
      }
      for (let j = 1; j < A.nf; j++) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(CWX1 - CWX0 + 0.16, 0.12, 0.26), M.steel);
        band.position.set((CWX0 + CWX1) / 2, A.gh + A.fh * j - 0.04, -2.38); band.castShadow = true; g.add(band);
      }
      for (let i = 0; i <= CWN; i++) {
        const mv = new THREE.Mesh(new THREE.BoxGeometry(0.1, A.h - A.gh + 0.04, 0.36), M.steel);
        mv.position.set(CWX0 + CWPW * i, (A.gh + A.h) / 2, ZF - WT / 2); mv.castShadow = true; g.add(mv);
      }
      // 正面两角的落水管
      for (const dx of [XL + 0.12, XR - 0.12]) {
        const dp = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, A.h - 0.7, 8), M.steel);
        dp.position.set(dx, (A.h + 0.1) / 2 + 0.25, ZF + 0.05); dp.castShadow = true; g.add(dp);
      }
      // 两侧实墙上的窗（钢框 + 冷玻璃 + 窗帘/亮灯）；一层山墙各两扇大窗
      const sideWin = (face, z, y, w, h, lit, curtain) => {
        const wn = mkWindow(g, { w, h, frameM: M.steel, glassM: M.glassCool, sillM: M.concreteDark, mull: true, lit, curtain, side: face === 'R' ? -1 : 1 });
        wn.rotation.y = face === 'R' ? Math.PI / 2 : -Math.PI / 2;
        wn.position.set(face === 'R' ? XR : XL, y, z);
      };
      for (let j = 0; j < A.nf; j++) {
        const y = A.gh + A.fh * (j + 0.5);
        for (let s = 0; s < 3; s++) {
          const z = A.cz + (s - 1) * 2.1;
          const lr = (s * 2 + j * 3) % 9 === 1, ll = (s + j * 2) % 8 === 2;
          sideWin('R', z, y, 1.25, 1.55, lr, lr ? 0 : 0.32);
          sideWin('L', z, y, 1.25, 1.55, ll, ll ? 0 : 0.32);
        }
      }
      for (const z of [-4.15, -7.4]) {
        sideWin('R', z, 2.55, 1.5, 2.1, false, 0.3);
        sideWin('L', z, 2.55, 1.5, 2.1, false, 0.3);
      }
      // 背面：四层窗 + 后门（绕到背后才看得到）
      for (let j = 0; j < A.nf; j++) {
        const y = A.gh + A.fh * (j + 0.5);
        for (let i = 0; i < 4; i++) {
          const wn = mkWindow(g, { w: 1.05, h: 1.35, frameM: M.steel, glassM: M.glassCool, sillM: M.concreteDark, mull: true, lit: (i * 2 + j * 3) % 10 === 3 });
          wn.rotation.y = Math.PI; wn.position.set(A.cx + (i - 1.5) * 2.2, y, ZB);
        }
      }
      const rDoor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.08), M.steel);
      rDoor.position.set(A.cx - 1.4, 1.1, ZB - 0.02); g.add(rDoor);
      // 檐口、女儿墙
      const trim = new THREE.MeshStandardMaterial({ color: 0xbdbab2, roughness: 1 });
      const cor = new THREE.Mesh(new THREE.BoxGeometry(A.w + 0.36, 0.26, A.d + 0.36), trim);
      cor.position.set(A.cx, A.h - 0.1, A.cz); cor.castShadow = true; cor.receiveShadow = true; g.add(cor);
      g.add(edgeLines(cor, M.ink, 40));
      for (const [pw, pd, ox, oz] of [[A.w + 0.36, 0.2, 0, A.d / 2 + 0.08], [A.w + 0.36, 0.2, 0, -A.d / 2 - 0.08], [0.2, A.d + 0.36, -A.w / 2 - 0.08, 0], [0.2, A.d + 0.36, A.w / 2 + 0.08, 0]]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.5, pd), trim);
        p.position.set(A.cx + ox, A.h + 0.25, A.cz + oz); p.castShadow = true; p.receiveShadow = true; g.add(p);
      }
      // 屋顶：机房（带门与百叶）、冷却塔、通风管、空调外机、天线桅杆
      const bulk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.0, 2.3), trim);
      bulk.position.set(3.2, A.h + 1.0, -7.0); bulk.castShadow = true; bulk.receiveShadow = true; g.add(bulk);
      g.add(edgeLines(bulk, M.ink, 40));
      const roofDoor = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.55, 0.06), M.steel);
      roofDoor.position.set(3.2, A.h + 0.85, -5.83); roofDoor.castShadow = true; g.add(roofDoor);
      g.add(edgeLines(roofDoor, M.ink, 40));
      for (let i = 0; i < 3; i++) {
        const lv = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.06), M.concreteDark);
        lv.position.set(2.1, A.h + 1.05 + i * 0.16, -5.83); g.add(lv);
      }
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.9, 8), M.steel);
      pipe.rotation.z = Math.PI / 2; pipe.position.set(0.3, A.h + 0.18, -6.3); g.add(pipe);
      for (const [ax, aw] of [[-2.6, 1.5], [-0.6, 1.1]]) {
        const ch = new THREE.Mesh(new THREE.BoxGeometry(aw, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: 0xc4c7c5, roughness: 0.8 }));
        ch.position.set(ax, A.h + 0.55, -5.4); ch.castShadow = true; ch.receiveShadow = true; g.add(ch);
        g.add(edgeLines(ch, M.ink, 40));
        const fan = new THREE.Mesh(new THREE.CylinderGeometry(aw * 0.32, aw * 0.32, 0.14, 14), M.steel);
        fan.position.set(ax, A.h + 1.16, -5.4); g.add(fan);
        cap(aw + 0.16, 0.09, 1.34, ax, A.h + 1.25, -5.4);
      }
      for (const [ux, uz] of [[-4.3, -4.1], [-3.4, -7.5], [4.9, -4.3]]) {
        const ac = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.7), new THREE.MeshStandardMaterial({ color: 0xc2c4c0, roughness: 0.85 }));
        ac.position.set(ux, A.h + 0.31, uz); ac.castShadow = true; ac.receiveShadow = true; g.add(ac);
        g.add(edgeLines(ac, M.ink, 40));
        cap(1.0, 0.07, 0.74, ux, A.h + 0.66, uz);
      }
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 8), M.steel);
      vent.position.set(-1.9, A.h + 0.35, -8.3); vent.castShadow = true; g.add(vent);
      const ventCap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.1, 10), M.steel);
      ventCap.position.set(-1.9, A.h + 0.74, -8.3); g.add(ventCap);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 3.4, 8), M.steel);
      mast.position.set(-3.9, A.h + 1.7, -7.6); mast.castShadow = true; g.add(mast);
      for (const [my, mw] of [[2.9, 1.0], [2.2, 0.7]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(mw, 0.05, 0.05), M.steel);
        bar.position.set(-3.9, A.h + my, -7.6); g.add(bar);
      }
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), basicM(0xd9685a));
      beacon.position.set(-3.9, A.h + 3.42, -7.6); g.add(beacon);
      // 街对面与背后的楼群（冷色玻璃与混凝土高楼）
      mkTower(g, cap, { x: -10.9, z: -4.6, w: 6.0, d: 6.4, h: 14.5, kind: 'glass', seed: 31, lit: 0.1, bulk: false });
      mkTower(g, cap, { x: -12.2, z: -14.2, w: 6.4, d: 7.0, h: 21.5, kind: 'concrete', wall: '#c9c8c1', floors: 4, cols: 4, ground: true, groundH: 3.6, seed: 32, tank: true });
      mkTower(g, cap, { x: -4.4, z: -15.8, w: 8.0, d: 7.0, h: 26.0, kind: 'glass', seed: 33, lit: 0.08, bulk: false });
      mkTower(g, cap, { x: -19.5, z: -26.0, w: 9.0, d: 8.0, h: 34.0, kind: 'concrete', wall: '#cfcdc6', floors: 8, cols: 5, ground: false, seed: 34, tank: true });
      mkTower(g, cap, { x: 4.6, z: -16.5, w: 6.5, d: 6.0, h: 20.0, kind: 'plaster', wall: '#d5d2ca', floors: 5, cols: 4, ground: true, groundH: 3.6, seed: 35 });
      cap(11.9, 0.14, 0.6, 0.4, 5.83, -2.56);
      cap(3.06, 0.1, 1.06, 3.0, 2.73, -2.05);
      cap(2.84, 0.08, 0.84, 3.0, 0.18, -2.13);
      cap(2.04, 0.08, 0.54, -2.4, 0.46, -2.02);
      cap(0.84, 0.08, 0.54, 4.7, 0.46, -2.02);
      cap(2.04, 0.08, 0.6, 0, 0.56, 0, bench);
      cap(0.28, 0.08, 8.2, -4.85, 0.245, 0.55);
      cap(2.6, 0.05, 8.2, -6.2, 0.075, 0.55);
      cap(A.w - 0.44, 0.1, A.d - 0.44, A.cx, A.h + 0.07, A.cz);
      cap(3.12, 0.1, 2.42, 3.2, A.h + 2.05, -7.0);
      return { bondProps: [{ obj: mug, at: 10 }, { obj: pad, at: 30 }] };
    });

    // ---- 山涧溪畔 ----
    mkEnv('山涧溪畔', (g, cap, snowCaps) => {
      // 溪水
      const water = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.2), new THREE.MeshStandardMaterial({ map: this.TEX.water, color: 0xa8c4c6, transparent: true, opacity: 0.8, roughness: 0.14, metalness: 0.05 }));
      water.rotation.x = -Math.PI / 2; water.position.set(0, 0.08, 1.9); water.receiveShadow = true; g.add(water);
      const rip = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.2), new THREE.MeshBasicMaterial({ map: this.TEX.ripple, transparent: true, opacity: 0.55, depthWrite: false }));
      rip.rotation.x = -Math.PI / 2; rip.position.set(0, 0.095, 1.9); rip.renderOrder = 3; g.add(rip);
      this.ripple = rip;
      // 树在水里的倒影：贴着岸的树根往水里倒着展开，大小随树冠长，雪天结冰时隐去
      const refl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.TEX.reflect, transparent: true, opacity: 0.5, depthWrite: false }));
      refl.rotation.x = -Math.PI / 2; refl.position.set(TREE_BASE['山涧溪畔'][0], 0.088, 0.8); refl.renderOrder = 2; refl.visible = false; g.add(refl);
      this.reflect = refl;
      // 卵石
      const rnd = rngFrom(31);
      const stoneGeo = new THREE.IcosahedronGeometry(1, 1);
      const addStone = (x, z, r, h, dark) => {
        const s = new THREE.Mesh(stoneGeo, dark ? M.stoneDark : M.stone);
        const pos = stoneGeo.attributes.position;
        s.position.set(x, h * 0.32, z); s.scale.set(r * (0.85 + rnd() * 0.4), h, r * (0.8 + rnd() * 0.4)); s.rotation.y = rnd() * 3;
        s.castShadow = true; s.receiveShadow = true; g.add(s);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), this.snowMat);
        dome.position.set(x, h * 1.16, z);
        dome.scale.set(r * 0.74, h * 0.24, r * 0.66);
        dome.rotation.y = s.rotation.y;
        dome.receiveShadow = true; dome.visible = false; g.add(dome);
        snowCaps.push(dome);
        return s;
      };
      addStone(-3.6, -1.2, 0.7, 0.42, false);
      addStone(-2.3, -1.6, 0.55, 0.34, true);
      addStone(-0.9, -1.9, 0.95, 0.55, false);
      addStone(0.6, -1.3, 0.5, 0.3, true);
      addStone(2.1, -1.6, 0.8, 0.46, false);
      addStone(3.4, -1.1, 0.62, 0.38, true);
      addStone(-4.4, 0.4, 0.5, 0.3, true);
      addStone(-1.8, 1.0, 0.42, 0.24, false);
      addStone(4.6, 1.5, 0.45, 0.26, true);
      // 芦苇
      const reedMat = new THREE.MeshStandardMaterial({ color: 0x8a9a62, roughness: 1 });
      for (let i = 0; i < 22; i++) {
        const x = -4.6 + rnd() * 2.4 + (i > 12 ? 7.8 : 0), z = -2.1 + rnd() * 0.7;
        const h = 0.9 + rnd() * 1.1;
        const reed = new THREE.Mesh(new THREE.ConeGeometry(0.03, h, 5), reedMat);
        reed.position.set(x, h / 2, z); reed.rotation.z = (rnd() - 0.5) * 0.3; reed.rotation.x = (rnd() - 0.5) * 0.2;
        reed.castShadow = true; g.add(reed);
      }
      // 岸上小草
      for (let i = 0; i < 18; i++) {
        const x = -5 + rnd() * 10, z = -2.4 + rnd() * 0.9, h = 0.2 + rnd() * 0.25;
        const b = new THREE.Mesh(new THREE.ConeGeometry(0.045, h, 4), new THREE.MeshStandardMaterial({ color: 0x9ab070, roughness: 1 }));
        b.position.set(x, h / 2, z); g.add(b);
      }
      // 对岸的芦丛与远山，遮住水面尽头那条直边
      for (let i = 0; i < 26; i++) {
        const x = -6 + rnd() * 12, h = 0.7 + rnd() * 0.9;
        const reed = new THREE.Mesh(new THREE.ConeGeometry(0.035, h, 5), reedMat);
        reed.position.set(x, h / 2, 3.75 + rnd() * 0.5); reed.rotation.z = (rnd() - 0.5) * 0.3;
        g.add(reed);
      }
      const farHill = new THREE.MeshStandardMaterial({ color: 0xb8b99c, roughness: 1, flatShading: true });
      const farHill2 = new THREE.MeshStandardMaterial({ color: 0xa3ad94, roughness: 1, flatShading: true });
      for (const [x, z, r, h, m] of [[-8, 12, 6, 1.8, farHill], [-1, 13.5, 7, 2.3, farHill2], [6.5, 12.5, 6, 1.7, farHill], [12, 11, 5, 1.4, farHill2], [-15, 1, 6.5, 2.0, farHill], [-15.5, 6.5, 6, 1.7, farHill2], [-13.5, -4.5, 5.5, 1.5, farHill2], [-11.5, 9.5, 6, 1.9, farHill]]) {
        const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), m);
        hill.scale.y = h / r; hill.position.set(x, -0.05, z); g.add(hill);
      }
      // 水边的小石头上的鸟（牵绊）
      const bird = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 1 }));
      body.scale.set(1.35, 0.9, 0.9); bird.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), body.material); head.position.set(0.1, 0.09, 0); bird.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 6), new THREE.MeshStandardMaterial({ color: 0xc98a3c })); beak.position.set(0.19, 0.09, 0); beak.rotation.z = -Math.PI / 2; bird.add(beak);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 5), body.material); tail.position.set(-0.16, 0.03, 0); tail.rotation.z = Math.PI / 2 - 0.3; bird.add(tail);
      bird.position.set(-1.8, 0.62, 1.0); bird.visible = false; g.add(bird);
      return {
        bondProps: [{ obj: bird, at: 20 }],
        waterY: 0.08,
        waterMat: water.material,
        waterBase: new THREE.Color(0xa8c4c6),
        hills: [
          { mat: farHill, base: new THREE.Color(0xb8b99c) },
          { mat: farHill2, base: new THREE.Color(0xa3ad94) },
        ],
      };
    });

    // ---- 老宅庭院 ----
    mkEnv('老宅庭院', (g, cap, snowCaps) => {
      // 老屋：四面墙 + 三角山墙 + 双坡筒瓦顶，正立面 z = FZ，进深 4.4 m，檐墙 3.3 m、屋脊约 4.7 m
      const FZ = -2.48, cx = -0.3, W = 12.2, D = 4.4, wt = 0.3, WH = 3.3;
      const cz = FZ - D / 2, BZ = FZ - D;
      const hx0 = cx - W / 2, hx1 = cx + W / 2;
      const OV = 0.75, OVX = 0.72, RT = 0.18;
      const pitch = 28 * Math.PI / 180;
      const tana = Math.tan(pitch), cosa = Math.cos(pitch), sina = Math.sin(pitch);
      const halfSpan = D / 2 + OV, slopeLen = halfSpan / cosa;
      const ridgeTop = WH + RT / cosa + (D / 2) * tana;
      // 四面墙
      const walls = [
        [W, WH, wt, cx, WH / 2, FZ - wt / 2],
        [W, WH, wt, cx, WH / 2, BZ + wt / 2],
        [wt, WH, D, hx0 + wt / 2, WH / 2, cz],
        [wt, WH, D, hx1 - wt / 2, WH / 2, cz],
      ];
      for (const [w, h, d, x, y, z] of walls) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.plaster);
        m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m);
        g.add(edgeLines(m, M.ink, 30));
      }
      // 三角山墙
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-D / 2, WH - 0.02);
      gableShape.lineTo(D / 2, WH - 0.02);
      gableShape.lineTo(0, ridgeTop - RT / cosa - 0.03);
      gableShape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: wt, bevelEnabled: false });
      for (const gx of [hx1, hx0 + wt]) {
        const gm = new THREE.Mesh(gableGeo, M.plaster);
        gm.rotation.y = -Math.PI / 2; gm.position.set(gx, 0, cz);
        gm.castShadow = true; gm.receiveShadow = true; g.add(gm);
        g.add(edgeLines(gm, M.ink, 30));
      }
      // 青石勒脚
      const plinthM = new THREE.MeshStandardMaterial({ color: 0xa39b88, roughness: 1 });
      for (const [pw, ph, pd, px, py, pz] of [
        [W + 0.16, 0.62, 0.1, cx, 0.31, FZ + 0.02],
        [W + 0.16, 0.62, 0.1, cx, 0.31, BZ - 0.02],
        [0.1, 0.62, D + 0.16, hx0 - 0.02, 0.31, cz],
        [0.1, 0.62, D + 0.16, hx1 + 0.02, 0.31, cz],
      ]) {
        const pm = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), plinthM);
        pm.position.set(px, py, pz); pm.receiveShadow = true; g.add(pm);
      }
      // 檐下木枋
      const beamF = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, 0.18, 0.16), M.woodDark);
      beamF.position.set(cx, WH - 0.03, FZ + 0.02); g.add(beamF);
      const beamR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, D + 0.1), M.woodDark);
      beamR.position.set(hx1 + 0.02, WH - 0.03, cz); g.add(beamR);
      // 双坡瓦顶：坡屋面板（在坡面局部坐标里铺）+ 筒瓦垄 + 封檐板 + 椽子
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x5f5b55, roughness: 1, flatShading: true });
      const tileGeo = new THREE.CylinderGeometry(0.075, 0.075, slopeLen - 0.02, 8, 1, false, 0, Math.PI);
      tileGeo.rotateY(Math.PI / 2);
      const tileSpan = W + 2 * OVX - 0.3;
      const nTile = Math.round(tileSpan / 0.42) + 1;
      const rSpan = W + 2 * OVX - 0.5;
      const nRafter = Math.round(rSpan / 0.42);
      for (const dir of [1, -1]) {
        const sl = new THREE.Group();
        sl.position.set(0, ridgeTop, cz);
        sl.rotation.x = dir * pitch;
        g.add(sl);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 2 * OVX, RT, slopeLen), M.slate);
        slab.position.set(cx, -RT / 2, dir * slopeLen / 2); slab.castShadow = true; slab.receiveShadow = true; sl.add(slab);
        for (let i = 0; i < nTile; i++) {
          const tm = new THREE.Mesh(tileGeo, roofMat);
          tm.rotation.x = Math.PI / 2;
          tm.position.set(cx - tileSpan / 2 + (i / (nTile - 1)) * tileSpan, 0.005, dir * slopeLen / 2);
          tm.castShadow = true; sl.add(tm);
        }
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(W + 2 * OVX + 0.06, RT + 0.08, 0.1), M.woodDark);
        fascia.position.set(cx, -RT / 2, dir * (slopeLen + 0.04)); sl.add(fascia);
        for (let i = 0; i <= nRafter; i++) {
          const rf = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 1.25), M.woodDark);
          rf.position.set(cx - rSpan / 2 + (i / nRafter) * rSpan, -RT - 0.045, dir * (slopeLen - 0.625)); sl.add(rf);
        }
      }
      // 正脊与脊端
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(W + 2 * OVX + 0.12, 0.17, 0.34), roofMat);
      ridge.position.set(cx, ridgeTop + 0.03, cz); ridge.castShadow = true; g.add(ridge);
      g.add(edgeLines(ridge, M.ink, 40));
      const ridgeRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, W + 2 * OVX + 0.2, 10), roofMat);
      ridgeRoll.rotation.z = Math.PI / 2; ridgeRoll.position.set(cx, ridgeTop + 0.14, cz); ridgeRoll.castShadow = true; g.add(ridgeRoll);
      for (const ex of [hx0 - OVX - 0.02, hx1 + OVX + 0.02]) {
        const orn = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.36), roofMat);
        orn.position.set(ex, ridgeTop + 0.2, cz); orn.rotation.z = ex < cx ? 0.28 : -0.28; orn.castShadow = true; g.add(orn);
      }
      // 烟囱与炊烟（烟从烟囱口慢慢升起）
      const chimM = new THREE.MeshStandardMaterial({ color: 0x9a9384, roughness: 1 });
      const chimX = -4.6, chimZ = cz - 1.0, chimTop = 5.62;
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.8, 0.56), chimM);
      chim.position.set(chimX, chimTop - 0.9, chimZ); chim.castShadow = true; chim.receiveShadow = true; g.add(chim);
      g.add(edgeLines(chim, M.ink, 30));
      const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.72), M.slate);
      chimCap.position.set(chimX, chimTop + 0.04, chimZ); g.add(chimCap);
      this.chimneyAt = new THREE.Vector3(chimX, chimTop + 0.14, chimZ);
      this.chimneySmoke = [];
      for (let i = 0; i < 5; i++) {
        const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.TEX.glow, color: 0xe9e3d8, transparent: true, opacity: 0, depthWrite: false }));
        sm.position.copy(this.chimneyAt); g.add(sm); this.chimneySmoke.push(sm);
      }
      // 花窗（木格 + 暖光）
      const win = new THREE.Group();
      const backing = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.4), new THREE.MeshBasicMaterial({ color: 0xe6c88c, transparent: true, opacity: 0.85 }));
      backing.position.z = 0.165; win.add(backing);
      const wf = M.woodDark;
      for (const [w, h, x, y] of [[1.95, 0.12, 0, 0.76], [1.95, 0.12, 0, -0.76], [0.12, 1.6, -0.92, 0], [0.12, 1.6, 0.92, 0], [0.06, 1.46, -0.3, 0], [0.06, 1.46, 0.3, 0], [1.8, 0.06, 0, 0.25], [1.8, 0.06, 0, -0.25]]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), wf); b.position.set(x, y, 0.19); win.add(b);
      }
      win.position.set(-2.4, 2.2, -2.47); g.add(win);
      // 木门框
      const door = new THREE.Group();
      const doorM = new THREE.MeshStandardMaterial({ color: 0x8d6b48, roughness: 0.9 });
      const dl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 0.2), wf); dl.position.set(-0.8, 1.25, 0.19); door.add(dl);
      const dr = dl.clone(); dr.position.x = 0.8; door.add(dr);
      const dt = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.24), wf); dt.position.set(0, 2.5, 0.2); door.add(dt);
      const dp = new THREE.Mesh(new THREE.BoxGeometry(1.44, 2.42, 0.08), doorM); dp.position.set(0, 1.22, 0.18); door.add(dp);
      const dSeam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 2.34, 0.02), M.woodDark); dSeam.position.set(0, 1.22, 0.225); door.add(dSeam);
      const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 12), M.metal); dRing.position.set(-0.36, 1.16, 0.235); door.add(dRing);
      door.position.set(2.55, 0, -2.47); g.add(door);
      // 木格窗：正立面门右、正立面左侧、右山墙两扇与阁楼小窗
      const wR = mkWindow(g, { w: 1.05, h: 1.15, lit: true });
      wR.position.set(4.5, 1.95, FZ + 0.01);
      const wL = mkWindow(g, { w: 1.0, h: 1.15, curtain: 0.34, side: 1 });
      wL.position.set(-4.95, 2.0, FZ + 0.01);
      for (const wz of [cz - 1.0, cz + 1.0]) {
        const ws = mkWindow(g, { w: 1.0, h: 1.1, curtain: 0.32, side: wz < cz ? -1 : 1 });
        ws.rotation.y = Math.PI / 2; ws.position.set(hx1 + 0.01, 1.95, wz);
      }
      const wa = mkWindow(g, { w: 0.5, h: 0.5, mull: false, sill: false });
      wa.rotation.y = Math.PI / 2; wa.position.set(hx1 + 0.01, 3.74, cz);
      // 门前石阶
      const step2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 0.62), M.stone);
      step2.position.set(2.55, 0.1, -2.12); step2.castShadow = true; step2.receiveShadow = true; g.add(step2);
      g.add(edgeLines(step2, M.ink, 40));
      // 晾衣绳与衣裳
      const poleA = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.3, 8), M.woodDark); poleA.position.set(-4.8, 1.15, -1.5); poleA.castShadow = true; g.add(poleA);
      const poleB = poleA.clone(); poleB.position.set(-1.3, 1.15, -1.65); g.add(poleB);
      const linePts = [new THREE.Vector3(-4.8, 2.28, -1.5), new THREE.Vector3(-3.05, 2.12, -1.58), new THREE.Vector3(-1.3, 2.28, -1.65)];
      g.add(tube(linePts, 0.012, M.branch, 20));
      this.cloths = [];
      const clothCols = [0xdccdb6, 0xb7c6c2, 0xd9b7a0, 0xc8c2a0, 0xe0d2bd];
      for (let i = 0; i < 5; i++) {
        const mat = new THREE.MeshStandardMaterial({ color: clothCols[i], roughness: 1, side: THREE.DoubleSide });
        const c = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.72), mat);
        const x = -4.2 + i * 0.62;
        c.position.set(x, 1.86, -1.56 - i * 0.025);
        c.castShadow = true;
        c.userData.phase = i * 1.1;
        c.visible = i < 2;
        g.add(c); this.cloths.push(c);
      }
      // 井台 / 石墩
      const well = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.5, 18), M.stone);
      well.position.set(2.9, 0.25, -1.1); well.castShadow = true; well.receiveShadow = true; g.add(well);
      g.add(edgeLines(well, M.ink, 40));
      const wellRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.07, 8, 20), M.stoneDark); wellRim.rotation.x = Math.PI / 2; wellRim.position.set(2.9, 0.52, -1.1); g.add(wellRim);
      const wellHole = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0x4a4440 })); wellHole.rotation.x = -Math.PI / 2; wellHole.position.set(2.9, 0.515, -1.1); g.add(wellHole);
      // 藤椅（简化）
      const chair = new THREE.Group();
      const cseat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.66), M.wood); cseat.position.y = 0.46; cseat.castShadow = true; chair.add(cseat);
      const cback = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.07), M.wood); cback.position.set(0, 0.86, -0.32); cback.rotation.x = -0.16; cback.castShadow = true; chair.add(cback);
      for (const [ax, az, h] of [[-0.33, 0.28, 0.46], [0.33, 0.28, 0.46], [-0.33, -0.28, 0.46], [0.33, -0.28, 0.46], [-0.36, 0.05, 0.68], [0.36, 0.05, 0.68]]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.06), M.woodDark); l.position.set(ax, h / 2, az); l.castShadow = true; chair.add(l);
      }
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.62), M.wood); armL.position.set(-0.37, 0.68, -0.02); chair.add(armL);
      const armR = armL.clone(); armR.position.x = 0.37; chair.add(armR);
      chair.position.set(-2.0, 0, 0.6); chair.rotation.y = 0.5; g.add(chair);
      // 墙脚小石台
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 0.6), M.stone); step.position.set(0.7, 0.12, -1.95); step.castShadow = true; step.receiveShadow = true; g.add(step);
      g.add(edgeLines(step, M.ink, 40));
      // 小板凳（牵绊）
      const stool = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.3), M.wood); stool.position.set(0.2, 0.15, 0.9); stool.castShadow = true; stool.visible = false; g.add(stool);
      const midY = ridgeTop - sina * slopeLen / 2;
      const midZ = cz + cosa * slopeLen / 2;
      const cF = cap(W + 2 * OVX - 0.16, 0.1, slopeLen - 0.06, cx, midY + 0.06, midZ); cF.rotation.x = pitch;
      const cB = cap(W + 2 * OVX - 0.16, 0.1, slopeLen - 0.06, cx, midY + 0.06, cz - cosa * slopeLen / 2); cB.rotation.x = -pitch;
      cap(W + 2 * OVX + 0.1, 0.1, 0.4, cx, ridgeTop + 0.2, cz);
      cap(0.78, 0.08, 0.78, chimX, chimTop + 0.12, chimZ);
      cap(1.36, 0.08, 0.64, 0.7, 0.28, -1.95);
      cap(2.04, 0.08, 0.66, 2.55, 0.24, -2.12);
      cap(0.78, 0.07, 0.7, 0, 0.535, 0, chair);
      cap(0.78, 0.07, 0.12, 0, 1.255, -0.385, chair).rotation.x = -0.16;
      cap(0.46, 0.07, 0.34, 0, 0.15, 0, stool);
      const wellSnow = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.11, 8, 20), this.snowMat);
      wellSnow.rotation.x = Math.PI / 2; wellSnow.position.set(2.9, 0.56, -1.1); wellSnow.visible = false; g.add(wellSnow);
      snowCaps.push(wellSnow);
      return { bondProps: [{ obj: stool, at: 25 }] };
    });

    // ---- 荒原公路 ----
    mkEnv('荒原公路', (g, cap) => {
      // 远处的硬地（公路）
      const road = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 44), M.asphalt);
      road.rotation.x = -Math.PI / 2; road.rotation.z = -0.12;
      road.position.set(2.4, 0.035, -17.8); road.receiveShadow = true; g.add(road);
      // 天边的土丘
      const hillMat = new THREE.MeshStandardMaterial({ color: 0xc9ab84, roughness: 1, flatShading: true });
      const hill2 = new THREE.MeshStandardMaterial({ color: 0xb99a78, roughness: 1, flatShading: true });
      for (const [x, z, r, h, m] of [[-9, -15, 6.5, 1.9, hillMat], [-2.5, -17, 7, 2.4, hill2], [5.5, -16.5, 6, 1.8, hillMat], [11, -15, 5.5, 2.2, hill2], [-15, -13, 5, 1.4, hill2]]) {
        const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), m);
        hill.scale.y = h / r; hill.position.set(x, -0.05, z); g.add(hill);
      }
      // 太阳
      const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.TEX.sun, transparent: true, opacity: 0.92, depthWrite: false }));
      const tb = TREE_BASE['荒原公路'];
      sun.scale.set(4.6, 4.6, 1); sun.position.set(tb[0] + SUN_DIR_DESERT.x * 15, SUN_DIR_DESERT.y * 15, tb[2] + SUN_DIR_DESERT.z * 15); g.add(sun);
      this.sunSprite = sun;
      // 风车
      this.turbine = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.4, 8), new THREE.MeshStandardMaterial({ color: 0xcfc4ae, roughness: 1 }));
      pole.position.y = 1.7; this.turbine.add(pole);
      const hub = new THREE.Group(); hub.position.set(0, 3.4, 0.08);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0xd9d0bc, roughness: 1 });
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.5, 0.03), bladeMat);
        b.position.y = 0.72; b.rotation.z = 0;
        const holder = new THREE.Group(); holder.rotation.z = (i / 3) * Math.PI * 2; holder.add(b); hub.add(holder);
      }
      this.turbine.add(hub); this.turbineHub = hub;
      this.turbine.position.set(-4.6, 0, -8.5); g.add(this.turbine);
      // 电线杆与垂线
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x9a8a72, roughness: 1 });
      const pp = [];
      for (const [x, z] of [[-1.15, -6.2], [-0.75, -9.2], [-0.25, -13]]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 3.1, 6), poleMat); p.position.set(x, 1.55, z); g.add(p);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.05), poleMat); bar.position.set(x, 2.75, z); g.add(bar);
        pp.push(new THREE.Vector3(x, 2.75, z));
      }
      g.add(tube(pp, 0.014, M.branch, 20));
      // 干草簇
      const rnd = rngFrom(77);
      const dryMat = new THREE.MeshStandardMaterial({ color: 0xbfa66c, roughness: 1 });
      for (let i = 0; i < 26; i++) {
        const x = -6.5 + rnd() * 12, z = -3 + rnd() * 5.2;
        const rx = x - 2.4, rz = z + 17.8;
        const ru = 0.993 * rx + 0.1197 * rz, rv = 0.1197 * rx - 0.993 * rz;
        if (Math.abs(ru) < 2.05 && Math.abs(rv) < 22.2) continue;
        if (Math.hypot(x - TREE_BASE['荒原公路'][0], z - TREE_BASE['荒原公路'][2]) < 1.1) continue;
        const h = 0.25 + rnd() * 0.35;
        for (let k = 0; k < 4; k++) {
          const b = new THREE.Mesh(new THREE.ConeGeometry(0.02, h, 4), dryMat);
          b.position.set(x + (rnd() - 0.5) * 0.16, h / 2, z + (rnd() - 0.5) * 0.16);
          b.rotation.z = (rnd() - 0.5) * 0.8; b.rotation.x = (rnd() - 0.5) * 0.6;
          g.add(b);
        }
      }
      // 里程碑
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.62, 0.16), M.stone); stone.position.set(2.95, 0.31, -8.0); stone.rotation.y = 0.3; stone.castShadow = true; g.add(stone);
      // 路边的野花（牵绊）
      const flower = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5), new THREE.MeshStandardMaterial({ color: 0x8a9a62 })); stem.position.set((i - 2) * 0.13, 0.13, (i % 2) * 0.1); flower.add(stem);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe6b85c })); head.position.set((i - 2) * 0.13, 0.28, (i % 2) * 0.1); flower.add(head);
      }
      flower.position.set(-3.5, 0, 0.4); flower.visible = false; g.add(flower);
      cap(0.34, 0.07, 0.2, 2.95, 0.655, -8.0, g, 0.3);
      return {
        bondProps: [{ obj: flower, at: 25 }],
        hills: [
          { mat: hillMat, base: new THREE.Color(0xc9ab84) },
          { mat: hill2, base: new THREE.Color(0xb99a78) },
        ],
      };
    });

    // ---- 封面 ----
    mkEnv('title', (g) => {
      const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.TEX.sun, transparent: true, opacity: 0.9, depthWrite: false }));
      sun.position.set(2.9, 2.9, -3.5); g.add(sun);
      this.titleSun = sun;
      return {};
    });
  }

  /* ---------- 粒子（落叶 / 浮尘 / 流萤 / 桂花 / 孢子） ---------- */

  buildParticles() {
    const N = 200;
    const pos = new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: 0.12, map: this.TEX.glow, transparent: true, opacity: 0.7, depthWrite: false, color: 0xf2e6c8, sizeAttenuation: true });
    this.pts = new THREE.Points(geo, mat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 3;
    this.core.add(this.pts);
    this.pN = N;
    const rnd = rngFrom(404);
    this.pData = [];
    for (let i = 0; i < N; i++) {
      this.pData.push({ x: (rnd() - 0.5) * 10, y: 0.8 + rnd() * 3.2, z: -1.5 + rnd() * 4.2, phase: rnd() * 9, speed: 0.5 + rnd(), amp: 0.25 + rnd() * 0.5, vy: 0.2 + rnd() * 0.4 });
      pos[i * 3] = this.pData[i].x; pos[i * 3 + 1] = this.pData[i].y; pos[i * 3 + 2] = this.pData[i].z;
    }
    this.pMode = 'dust';
  }

  setParticleMode(mode, season) {
    if (this.pMode === mode && mode !== 'petals' && mode !== 'leaves' && mode !== 'snow') return;
    this.pMode = mode;
    const m = this.pts.material;
    if (mode === 'dust') { m.color.set(0xdcc89a); m.size = 0.075; m.opacity = 0.55; }
    else if (mode === 'motes') { m.color.set(0xe8d8b4); m.size = 0.08; m.opacity = 0.6; }
    else if (mode === 'fireflies') { m.color.set(0xfff0b4); m.size = 0.13; m.opacity = 0.85; }
    else if (mode === 'snow') { m.color.set(0xffffff); m.size = 0.21; m.opacity = 0.94; }
    else if (mode === 'petals' || mode === 'leaves') {
      m.color.set(mode === 'petals' ? 0xd9dd92 : 0xdc9440);
      m.size = 0.14; m.opacity = 0.85;
    } else if (mode === 'spores') { m.color.set(0xdadad2); m.size = 0.11; m.opacity = 0.6; }
    else if (mode === 'none') { m.opacity = 0; }
    this.pBaseSize = m.size;
  }

  buildDoomFx() {
    this.flood = new THREE.Mesh(new THREE.CircleGeometry(GROUND_R, 128), new THREE.MeshStandardMaterial({ map: this.TEX.water.clone(), color: 0x8fa8ae, transparent: true, opacity: 0.74, roughness: 0.12 }));
    this.flood.material.map.wrapS = this.flood.material.map.wrapT = THREE.RepeatWrapping;
    this.flood.material.map.repeat.set(12 * GROUND_R * 2 / 150, 12 * GROUND_R * 2 / 150);
    this.flood.material.map.needsUpdate = true;
    this.flood.rotation.x = -Math.PI / 2; this.flood.position.set(0, -0.4, -15); this.flood.visible = false; this.flood.renderOrder = 1;
    this.core.add(this.flood);
    this.vialGlows = [];
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.TEX.glow, color: 0x9fe07c, transparent: true, opacity: 0, depthWrite: false }));
      s.scale.setScalar(1.6); s.position.set(3.2 - i * 0.8, 1.2 + i * 0.5, 1.0); s.visible = false; this.core.add(s);
      this.vialGlows.push(s);
    }
  }

  buildBondFx() {
    this.warmGlows = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.TEX.glow, color: 0xffcf8a, transparent: true, opacity: 0, depthWrite: false }));
      s.scale.setScalar(1.5); s.position.set(-1.6 + i * 1.4, 0.7 + (i % 2) * 0.5, 1.1); s.visible = false; this.core.add(s);
      this.warmGlows.push(s);
    }
  }

  /* ---------- 天气（雪毯 / 雨丝 / 闪电） ---------- */

  buildWeatherFx() {
    const cover = new THREE.Mesh(
      new THREE.CircleGeometry(GROUND_R, 128),
      new THREE.MeshStandardMaterial({ map: this.TEX.snow, color: 0xffffff, roughness: 0.95, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.TEX.snow.repeat.multiplyScalar(GROUND_R * 2 / 150);
    cover.rotation.x = -Math.PI / 2;
    cover.position.set(0, 0.06, -15);
    cover.receiveShadow = true;
    cover.visible = false;
    cover.renderOrder = 1;
    this.core.add(cover);
    this.snowCover = cover;

    const N = 420;
    const pos = new Float32Array(N * 2 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xc4d6e2, transparent: true, opacity: 0, depthWrite: false }));
    rain.frustumCulled = false;
    rain.visible = false;
    rain.renderOrder = 4;
    this.core.add(rain);
    this.rain = rain;
    this.rainN = N;
    const rnd = rngFrom(909);
    this.rainData = [];
    for (let i = 0; i < N; i++) {
      this.rainData.push({ x: (rnd() - 0.5) * 14, y: rnd() * 9, z: -4 + rnd() * 9, s: 0.75 + rnd() * 0.5, o: rnd() * 9 });
    }

    this.flash = 0;
    this.nextBolt = 2.5;
    this.lastWind = -1;
    this.wx = wx('mild');
    this.wxT = wx('mild');
    this.seasonStyle = SEASON_STYLE['春'];
    this.titleStyle = { ground: new THREE.Color(), sun: new THREE.Color(), sunI: 1, hemi: 1 };
    this.groundTint = new THREE.Color();
    this.hillTint = new THREE.Color();
  }

  /* ---------- 对外接口 ---------- */

  setPlace(place, sub = '') {
    this.place = place; this.sub = sub;
    const key = place === '都市街角' ? `都市街角@${sub === 'research' ? 'research' : 'street'}` : place;
    this.envKey = key;
    for (const [name, env] of Object.entries(this.envs)) env.group.visible = name === key;
    for (const [name, g] of Object.entries(this.groundMeshes)) g.visible = name === place;
    this.treeBase.fromArray(TREE_BASE[place] || TREE_BASE['都市街角']);
    this.tree.position.copy(this.treeBase);
    for (let i = 0; i < this.snowDrifts.length; i++) {
      const m = this.snowDrifts[i];
      m.position.x = this.treeBase.x + this.snowOff[i][0];
      m.position.z = this.treeBase.z + this.snowOff[i][1];
    }
    this.setParticleMode({ 都市街角: 'dust', 山涧溪畔: 'fireflies', 老宅庭院: 'motes', 荒原公路: 'dust' }[place] || 'dust', '春');
    this._snapView = true;
  }

  setView(v) {
    const s = v.stats || {};
    const sizeK = statK(s.体量, SIZE_TABLE);
    const coverK = statK(s.覆盖, COVER_TABLE);
    const deepK = statK(s.深处, DEEP_TABLE);
    const health = Math.max(0, Math.min(100, s.健康 ?? 70));
    const healthK = health / 100;
    const title = this.place === 'title';
    const aliveEnd = !!this.ended && this.ended.state !== '消亡';
    const season = aliveEnd ? '夏' : (v.season || '春');
    const parsed0 = title ? null : parseWeatherText(v.text);
    const parsed = parsed0 ? fitSeasonWx(parsed0, season) : null;
    const w = aliveEnd
      ? wx('mild', { clear: 0.55, wind: 0.25 })
      : (parsed || fitSeasonWx(title
        ? wx('mild', { clear: 0.5 })
        : pickSeasonWx(season, hashStr(`${this.place}|${this.sub}|${season}|${v.beat || 0}`)), season));
    // 年龄 → 树高上限（见 AGE_HEIGHT）
    const age = title ? null : (typeof v.age === 'number' ? v.age : null);
    if (age == null) {
      this.tgtCap = null;
      this.curCap = null;
    } else {
      this.tgtCap = tableLerp(age, this.place === '荒原公路' ? AGE_HEIGHT_DESERT : AGE_HEIGHT);
    }
    Object.assign(this.wxT, w);
    if (w.thunder > 0.4 && this.wx.thunder <= 0.4) this.nextBolt = 1.2 + Math.random() * 2.2;
    this.seasonStyle = SEASON_STYLE[season] || SEASON_STYLE['春'];
    const st = this.canvas.parentElement;
    if (st) {
      st.dataset.season = title ? '' : season;
      st.dataset.weather = title ? '' : w.kind;
    }
    const t = this.target;
    // 文案数值 → 树形：体量管生长阶段与树高，覆盖管树冠（枝长与张角），深处管干粗，健康管叶密度与叶色，季节管变色落叶
    t.height = sizeK;
    t.crown = Math.min(1, coverK * (0.82 + 0.18 * healthK));
    t.thick = Math.min(1, 0.45 * sizeK + 0.55 * deepK);
    t.health = healthK;
    t.season = season;
    t.seasonU = TREE_SEASON[season] ?? TREE_SEASON['春'];
    t.snow = w.snow;
    t.bond = Math.max(0, Math.min(1, (s.牵绊 || 0) / 60));
    t.omen = Math.max(0, Math.min(3, Math.round(s.异兆 || 0)));
    t.spread = Math.min(1, v.marks && v.marks.扩散标记 || 0);
    t.glow = 0;
    t.flood = 0;
    t.light = 1;
    if (v.phase === 'doom') {
      if (v.mother === '气候') t.flood = 1;
      else if (v.mother === '疯狂科学家') t.glow = 1;
      else t.light = 0.8;
    }
    // 粒子：季节底色 + 文案点明的天气覆盖
    const baseMode = { 都市街角: 'dust', 山涧溪畔: 'fireflies', 老宅庭院: 'motes', 荒原公路: 'dust' }[this.place];
    let pm = season === '秋' ? 'leaves' : season === '冬' ? 'snow' : season === '春' ? 'petals' : (baseMode || 'dust');
    if (w.snow > 0.2) pm = 'snow';
    else if (season === '冬') pm = 'none';
    if (w.rain > 0.3 && pm !== 'snow') pm = 'none';
    else if (w.fog > 0.4 && (pm === 'dust' || pm === 'motes')) pm = 'motes';
    if (v.phase === 'doom') pm = v.mother === '病毒' ? 'spores' : v.mother === '气候' ? 'none' : 'spores';
    this.setParticleMode(pm, season);
    // 种子
    this.target.spreadOn = (v.marks && v.marks.扩散标记) > 0;
    // 换场地/开场的那一帧树形直接对齐，不等缓慢过渡
    if (this._snapView) {
      Object.assign(this.cur, t);
      Object.assign(this.wx, this.wxT);
      this.curCap = this.tgtCap;
      this._snapView = false;
    }
    // 结局页是定格画面，树形与天气直接对齐，不等缓慢生长过渡
    if (this.ended) { Object.assign(this.cur, t); Object.assign(this.wx, this.wxT); }
  }

  setEnding(ending) {
    this.ended = ending || null;
    this.endedAt = this.t;
    if (ending) {
      const e = ending;
      if (e.group === 'doom' || e.state === '消亡' || e.tone === '悲凉') this.endedLeaf = e.state === '消亡' ? '#8f8878' : '#8a9a6a';
      else if (e.tone === '暖') this.endedLeaf = '#c99a48';
      else if (e.tone === '荒诞') this.endedLeaf = '#7fa0b0';
      else this.endedLeaf = '#9aa27a';
      if (e.group === 'doom') { this.target.light = 0.85; }
    } else this.endedLeaf = null;
  }

  resize() {
    const el = this.canvas.parentElement || this.canvas;
    const w = Math.max(2, el.clientWidth), h = Math.max(2, el.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.aspect = aspect;
  }

  frame() {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - (this._lastT ?? now)) / 1000));
    this._lastT = now;
    this.t += dt;
    const t = this.t;
    const cur = this.cur, tg = this.target;
    const k = 1 - Math.exp(-dt * 2.6);
    for (const key of ['health', 'bond', 'omen', 'spread', 'flood', 'glow', 'light', 'snow']) {
      cur[key] = cur[key] + (tg[key] - cur[key]) * k;
    }
    // 缓慢生长：每秒最多挪 0.03，再叠加时间常数约 2 秒的平滑，长一档要好几秒
    {
      const m = 1 - Math.exp(-dt * 0.5);
      for (const key of ['height', 'crown', 'thick']) {
        const step = (tg[key] - cur[key]) * m;
        cur[key] = Math.max(0, Math.min(1, cur[key] + Math.max(-0.03 * dt, Math.min(0.03 * dt, step))));
      }
    }
    // 树冠/干粗/叶密度变了才重建骨架
    const { density, dead } = this.leafLook(cur);
    const built = this.treeBuilt;
    if (!built || Math.abs(cur.crown - built.crown) >= 0.04 || Math.abs(cur.thick - built.thick) >= 0.05 || Math.abs(density - built.density) >= 0.05 || dead !== built.dead) this.updateTreeGeometry();
    // 体量 → 生长阶段 g（0 = 一根细芽干，先抽枝、后展叶，g=1 长满）；
    // 整树缩放不再固定，而是让世界树高精确落在现实数据上（g 只决定骨架展开到哪一步）
    const g = this.place === 'title' ? 0.62 + 0.38 * cur.height : cur.height;
    const gs = tableLerp(g, SHAPE_TABLE);
    this.tree.growth = gs;
    const localH = Math.max(0.2, this.treeHeightAt(gs));
    let targetH = tableLerp(cur.height, H_OF_G);
    if (this.place !== 'title' && this.tgtCap != null) {
      const kc = 1 - Math.exp(-dt * 0.9);
      if (this.ended || this.curCap == null) this.curCap = this.tgtCap;
      else this.curCap += (this.tgtCap - this.curCap) * kc;
      targetH = Math.min(targetH, this.curCap);
    }
    const treeScale = targetH / localH;
    this.tree.scale.setScalar(treeScale);
    this.treeH = Math.max(0.12, localH * treeScale);
    // 第一人称眼睛在最低主枝分叉处，随树长高从地面升起（树体整株随生长值缩放，分叉点同比例）
    const growS = treeScale * (0.2 + 0.8 * gs);
    this.forkLocal.copy(this.forkBase).multiplyScalar(growS);
    const title = this.place === 'title';
    // 季节值沿一年环状平滑过渡（叶渐黄、渐落、渐抽芽）；封面按固定周期连续走完四季
    if (title) {
      cur.seasonU = (t / TITLE_SEASON_CYCLE + TREE_SEASON['春']) % 1;
    } else {
      let ds = tg.seasonU - cur.seasonU;
      ds -= Math.round(ds);
      cur.seasonU = (((cur.seasonU + ds * Math.min(1, dt * 1.2)) % 1) + 1) % 1;
    }
    this.tree.season = cur.seasonU;
    sceneWind.time = t;

    // 天气：数值平滑过渡，风强、光照、雾、雪毯、雨丝都在这里落到场景
    const w = this.wx, wt = this.wxT;
    const kx = 1 - Math.exp(-dt * 1.4);
    for (const key of WX_KEYS) w[key] += (wt[key] - w[key]) * kx;
    let ss = this.seasonStyle;
    let snowK = cur.snow * (1 - Math.min(1, cur.flood));
    if (title) {
      ss = blendSeasonStyle(cur.seasonU, this.titleStyle);
      let dw = Math.abs(cur.seasonU - TREE_SEASON['冬']);
      dw = Math.min(dw, 1 - dw);
      const sw = Math.max(0, Math.min(1, 1 - dw / 0.17));
      snowK = sw * sw * (3 - 2 * sw);
      const nm = nearestSeasonName(cur.seasonU);
      const tp = { 春: 'petals', 夏: 'motes', 秋: 'leaves', 冬: 'snow' }[nm];
      if (this.pMode !== tp) this.setParticleMode(tp, nm);
    }
    const windK = 0.08 + w.wind * 1.35;
    if (Math.abs(windK - this.lastWind) > 0.02) { this.lastWind = windK; sceneWind.set({ direction: [0.8, 0, 0.6], strength: windK }); }
    if (w.thunder > 0.4 && w.rain > 0.6) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) { this.flash = 1; this.nextBolt = 2.5 + Math.random() * 4.5; }
    } else if (this.nextBolt < 1.2) this.nextBolt = 1.2;
    this.flash = Math.max(0, this.flash - dt * 3.2);
    const env = this.envs[this.envKey];
    // 地色按季节染一遍，雨天压暗、雪天覆白
    const groundMat = this.M.ground[this.place];
    if (groundMat) {
      this.groundTint.set(ss.ground).multiplyScalar(Math.max(0.55, 1 - 0.14 * w.rain - 0.05 * w.cold - 0.28 * w.snow));
      this.groundTint.lerp(SNOW_COLOR, Math.min(1, snowK * 0.9));
      groundMat.color.copy(this.groundTint);
    }
    if (env && env.hills) {
      for (const h of env.hills) {
        h.mat.color.copy(h.base);
        if (!title) h.mat.color.multiply(this.hillTint.set(ss.ground)).lerp(h.base, 0.35);
        h.mat.color.lerp(SNOW_COLOR, Math.min(1, snowK * 0.85));
      }
    }
    if (env && env.waterMat) env.waterMat.color.copy(env.waterBase).lerp(ICE_COLOR, Math.min(1, snowK * 0.7 + w.cold * 0.15));
    // 雪毯、雪堆、盖在屋顶/长椅/石头上的积雪
    const coverOn = snowK > 0.02;
    this.snowCover.visible = coverOn;
    if (coverOn) this.snowCover.material.opacity = Math.min(0.96, snowK * 1.1);
    for (let i = 0; i < this.snowDrifts.length; i++) {
      const m = this.snowDrifts[i];
      m.visible = snowK > 0.15;
      if (m.visible) { const sc = m.userData.s; m.scale.set(sc[0], sc[1] * (0.5 + 0.5 * snowK), sc[2]); }
    }
    if (env && env.snowCaps) {
      const show = snowK > 0.25;
      for (const c of env.snowCaps) c.visible = show;
    }
    if (this.sunSprite) this.sunSprite.material.opacity = Math.max(0, 0.92 * (1 - 0.85 * w.overcast - 0.75 * w.rain - 0.6 * w.snow - 0.55 * w.fog));
    this.scene.fog.density = title ? 0 : (w.fog * 0.055 + w.rain * 0.014 + w.snow * 0.018) * Math.min(1, 6.5 / Math.max(2, this.treeH));

    this.smooth.x += (this.pointer.x - this.smooth.x) * Math.min(1, dt * 2.2);
    this.smooth.y += (this.pointer.y - this.smooth.y) * Math.min(1, dt * 2.2);
    const bx = this.treeBase.x, bz = this.treeBase.z;
    const breathe = Math.sin(t * 0.23) * 0.06 + Math.sin(t * 0.37 + 1.2) * 0.03;
    const H = Math.max(0.2, this.treeH);
    // 太阳方向不变，位置与阴影视锥随树高外推，30 m 级大树才能完整落影
    const sunK = Math.max(1, H / 6);
    this.sun.position.copy(this.place === '荒原公路' ? SUN_DIR_DESERT : this.sunDir).multiplyScalar(11.5 * sunK);
    const sHalf = 0.95 * H + 4;
    const sc = this.sun.shadow.camera;
    if (Math.abs(sc.right - sHalf) > 0.05) {
      sc.left = -sHalf; sc.right = sHalf; sc.top = sHalf; sc.bottom = -sHalf; sc.near = 0.5;
      sc.far = 11.5 * sunK + 2.4 * sHalf;
      sc.updateProjectionMatrix();
    }
    // 第一人称：眼睛在树干顶、最低主枝分叉处，向树外前探，随树长高从地板升起
    const dir = this.cam.dir[this.place] || this.cam.dir['都市街角'];
    const fp = this.forkLocal;
    const push = this.cam.fwd * (0.35 + 0.65 * Math.min(1, fp.y / 1.5));
    const ex = bx + fp.x + dir.x * push;
    const ey = Math.max(0.06, fp.y + this.cam.up) + breathe * 0.12 + this.smooth.y * 0.05;
    const ez = bz + fp.z + dir.z * push;
    this.camera.position.set(ex, ey, ez);
    const yaw = this.cam.yaw + this.smooth.x * 0.5;
    let pitch = this.cam.pitch - this.smooth.y * 0.25;
    if (this.place === '山涧溪畔') {
      // 树长高后眼睛离水远了，机位跟着多低头一点，让水面和树影一直留在画面下沿
      const need = Math.atan2(ey - 0.08, 2.6) - THREE.MathUtils.degToRad(this.cam.fov / 2);
      if (need > pitch) pitch = need;
    }
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const dx = dir.x * cy - dir.z * sy, dz = dir.x * sy + dir.z * cy;
    const L = 4;
    this.look.set(ex + dx * L, ey - Math.tan(pitch) * L, ez + dz * L);
    if (this.titleSun) {
      this.titleSun.position.copy(this.sunDir).multiplyScalar(4.6 * H).add(this.treeBase);
      this.titleSun.scale.setScalar(0.42 * H);
    }
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
    const fov = this.cam.fov;
    // 镜头就在树冠里：近裁剪面把贴近镜头的枝叶裁掉，免得一片叶子糊满屏幕
    const near = Math.min(0.24 * H, 1.3);
    if (this.camera.fov !== fov || Math.abs(this.camera.near - near) > 1e-3) {
      this.camera.fov = fov; this.camera.near = near; this.camera.updateProjectionMatrix();
    }

    // 画框边缘锚点
    const dist = this.camera.position.distanceTo(this.look);
    const halfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * dist;
    const halfW = halfH * (this.aspect || 1.4);
    this.halfW = halfW; this.halfH = halfH;

    // 叶色由季节 uniform 驱动；枯黄/结局色以乘法比例叠到叶色上（保住叶片纹理的明暗）
    const sl = evaluateSeason(TREE_DEF.season, cur.seasonU, this.seasonShift).leafColor;
    const tc = this.tintCol.setRGB(sl[0], sl[1], sl[2]);
    if (this.ended) tc.set(this.endedLeaf || '#9a9482');
    if (cur.health < 0.4) tc.lerp(LEAF_BROWN, Math.min(1, (0.4 - cur.health) / 0.4));
    this.leafTint.value.set(
      Math.min(24, tc.r / Math.max(0.004, sl[0])),
      Math.min(24, tc.g / Math.max(0.004, sl[1])),
      Math.min(24, tc.b / Math.max(0.004, sl[2])),
    );

    if (this.ripple) {
      this.ripple.material.map.offset.x = (t * (0.008 + w.wind * 0.02 + w.rain * 0.035)) % 1;
      this.ripple.material.map.offset.y = Math.sin(t * 0.2) * 0.01;
    }
    if (this.reflect) {
      const rf = this.reflect;
      const spread = Math.min(11, Math.max(0.6, H * (0.62 + 0.55 * cur.crown)));
      const deep = Math.min(3.9, Math.max(0.7, H * (0.8 + 0.35 * cur.crown)));
      let dw = Math.abs(cur.seasonU - TREE_SEASON['冬']);
      dw = Math.min(dw, 1 - dw);
      const bare = Math.max(0, 1 - dw / 0.14);
      rf.visible = snowK < 0.85;
      rf.scale.set(spread, deep, 1);
      rf.position.set(bx, 0.088, -0.18 + deep / 2);
      rf.material.opacity = 0.78 * (1 - snowK) * (1 - 0.7 * bare) * (0.55 + 0.45 * cur.health);
      rf.material.color.copy(this.tintCol);
      rf.material.map.offset.y = Math.sin(t * 0.7) * 0.012;
    }
    if (this.warm) this.warm.intensity = 0.9;

    // 雨丝：斜着落，风越大越斜
    const rainOn = !title && w.rain > 0.03;
    this.rain.visible = rainOn;
    if (rainOn) {
      const rp = this.rain.geometry.attributes.position;
      const cx = this.look.x;
      const rk = Math.max(1, H / 6.5);
      const rw = 7 * rk;
      const len = (0.34 + w.rain * 0.55) * Math.min(3, rk);
      const vx = (w.wind - 0.2) * 8 * rk;
      const vy = -(8.5 + w.rain * 6) * rk;
      this.rain.material.opacity = Math.min(0.72, w.rain * 0.62);
      for (let i = 0; i < this.rainN; i++) {
        const d = this.rainData[i];
        d.y += vy * d.s * dt;
        d.x += vx * d.s * dt;
        if (d.y < 0.05) {
          d.y = 6.5 * rk + (i % 9) * 0.35 * rk;
          d.x = cx + (((i * 0.618 + d.o) % 1) - 0.5) * 14 * rk;
          d.z = -4 + ((i * 0.377 + d.o * 0.5) % 1) * 9;
        }
        if (d.x > cx + rw) d.x -= rw * 2; else if (d.x < cx - rw) d.x += rw * 2;
        rp.setXYZ(i * 2, d.x, d.y, d.z);
        rp.setXYZ(i * 2 + 1, d.x - vx * 0.12 * d.s, d.y + len * d.s, d.z);
      }
      rp.needsUpdate = true;
    }

    // 牵绊微光
    for (let i = 0; i < this.warmGlows.length; i++) {
      const g = this.warmGlows[i];
      const on = i < Math.round(cur.bond * 3);
      g.visible = on;
      if (on) {
        g.material.opacity = 0.12 + 0.14 * cur.bond + 0.05 * Math.sin(t * (0.9 + i * 0.37) + i * 2.1);
        g.scale.setScalar(1.1 + 0.9 * cur.bond + 0.12 * Math.sin(t * (0.7 + i * 0.2) + i));
        const ang = t * 0.11 + i * 2.1, rr = 0.5 + 0.32 * i;
        g.position.set(bx + Math.cos(ang) * rr, 0.45 + 0.3 * i + Math.sin(t * (0.5 + i * 0.13) + i * 1.6) * 0.14, bz + Math.sin(ang) * rr);
      }
    }
    // 种子
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.seeds[i];
      const on = this.target.spreadOn && i < Math.round(cur.spread * 4);
      s.sp.visible = on;
      if (on) {
        s.sp.position.set(this.look.x - 3.2 + s.ox * 1.6 + ((t * s.speed * 0.5 + s.phase) % 6), 0.5 + Math.sin(t * s.speed + s.phase) * 0.4 + ((t * 0.13 + i * 0.3) % 1.6), this.look.z + 0.6 + Math.sin(t * 0.4 + s.phase) * 0.8);
        s.sp.material.opacity = 0.55 + 0.3 * Math.sin(t * 1.4 + s.phase);
      }
    }
    // 各场地小动效
    if (env && env.bondProps) {
      const bond = this.target.bond * 60;
      for (const bp of env.bondProps) bp.obj.visible = bond >= bp.at;
    }
    if (this.cloths) {
      const nC = 2 + Math.round(cur.bond * 3);
      for (let i = 0; i < this.cloths.length; i++) {
        const c = this.cloths[i];
        c.visible = i < nC;
        if (c.visible) {
          c.rotation.x = Math.sin(t * (0.9 + w.wind) + c.userData.phase) * (0.07 + 0.2 * w.wind) + Math.sin(t * 2.1 + i) * 0.035;
          c.rotation.z = Math.sin(t * 0.9 + i * 1.7) * (0.04 + 0.09 * w.wind);
        }
      }
    }
    if (this.turbineHub && this.place === '荒原公路') this.turbineHub.rotation.z = t * (0.35 + w.wind * 2.8);
    if (this.chimneySmoke) {
      const ca = this.chimneyAt;
      for (let i = 0; i < this.chimneySmoke.length; i++) {
        const sm = this.chimneySmoke[i];
        const p = (t * 0.12 + i / this.chimneySmoke.length) % 1;
        sm.position.set(ca.x + Math.sin(p * 4.2 + i * 1.9) * 0.14 + p * (0.5 + w.wind * 0.8), ca.y + p * 1.85, ca.z + Math.cos(p * 3.1 + i * 1.3) * 0.12);
        sm.scale.setScalar(0.32 + p * 0.95);
        sm.material.opacity = 0.24 * Math.min(1, p * 7) * (1 - p);
      }
    }
    if (this.place === '山涧溪畔' && env && env.bondProps) {
      const b = env.bondProps[0].obj;
      if (b.visible) b.position.y = 0.62 + Math.abs(Math.sin(t * 0.8)) * 0.02;
    }

    // 粒子
    const pm = this.pMode;
    const pos = this.pts.geometry.attributes.position;
    const m = this.pts.material;
    // 镜头随树高退远，粒子按比例放大才保持同样的可见度
    if (this.pBaseSize) m.size = this.pBaseSize * Math.max(1, Math.min(5, H / 7));
    const cx = this.look.x;
    const wind = pm === 'dust' ? (0.25 + w.wind) * (0.6 + 0.2 * Math.sin(t * 0.23)) : 0;
    const fallTop = title ? Math.max(3.4, this.forkLocal.y + this.cam.up + 0.9) : Math.max(3.4, this.treeH * 1.05 + 0.5);
    const sideDrift = (w.wind - 0.25) * 0.85;
    for (let i = 0; i < this.pN; i++) {
      const d = this.pData[i];
      let vx = wind, vy = 0, vxSway = 0;
      if (pm === 'dust' || pm === 'motes') { vy = 0.015 * Math.sin(t * 0.5 + d.phase); vxSway = Math.sin(t * 0.6 + d.phase) * 0.08; }
      else if (pm === 'fireflies') { vx = Math.sin(t * 0.5 * d.speed + d.phase) * 0.16; vy = Math.sin(t * 0.37 * d.speed + d.phase * 1.3) * 0.09; }
      else if (pm === 'snow') { vy = -(0.5 + d.vy * 1.1); vx = sideDrift * 0.6 + Math.sin(t * d.speed * 0.8 + d.phase) * 0.25; vxSway = Math.sin(t * 1.7 + d.phase * 2.1) * 0.14; }
      else if (pm === 'petals' || pm === 'leaves' || pm === 'spores') { vy = -d.vy * (pm === 'spores' ? 0.45 : 0.5); vx = Math.sin(t * d.speed + d.phase) * 0.22 + (pm === 'petals' ? sideDrift + 0.1 : 0.15); }
      d.x += (vx + vxSway) * dt;
      d.y += vy * dt;
      if (d.x > cx + this.halfW + 1.2) d.x = cx - this.halfW - 1.2;
      if (d.x < cx - this.halfW - 1.2) d.x = cx + this.halfW + 1.2;
      if ((pm === 'dust' || pm === 'motes') && !title) { if (d.y < 0.25) d.y = 3.4; if (d.y > 3.6) d.y = 0.3; }
      if (pm === 'petals' || pm === 'leaves' || pm === 'spores' || pm === 'snow') { if (d.y < 0.06) { d.y = fallTop + (i % 5) * 0.12; d.x = cx + (Math.sin(d.phase * 9.1 + i) * 0.5) * this.halfW * 1.4; } }
      if (pm === 'fireflies') { if (d.x > cx + this.halfW) d.x = cx - this.halfW; if (d.x < cx - this.halfW) d.x = cx + this.halfW; d.y = Math.max(0.3, Math.min(3.0, d.y)); }
      // 首页第一人称眼睛在 7 m 高处：把粒子收进视线前方的锥形里循环，四季飘落才看得见
      if (title) {
        const ps = (d.x - ex) * dx + (d.z - ez) * dz;
        const pl = (d.x - ex) * -dz + (d.z - ez) * dx;
        const pd = d.y - ey;
        if (ps < 2.2 || ps > 10 || Math.abs(pl) > 0.42 * ps || pd > 0.45 * ps + 0.4 || pd < -0.85 * ps - 0.2) {
          const ns = 3 + Math.random() * 6;
          const nl = (Math.random() - 0.5) * 0.44 * ns;
          const ny = pm === 'motes' ? ey + (Math.random() - 0.55) * 0.8 * ns : ey + 0.9 + Math.random() * 0.6;
          d.x = ex + dx * ns - dz * nl;
          d.z = ez + dz * ns + dx * nl;
          d.y = Math.max(0.2, ny);
        }
      }
      pos.setXYZ(i, d.x, d.y, d.z);
    }
    pos.needsUpdate = true;
    if (pm === 'fireflies') m.opacity = 0.6 + 0.3 * Math.sin(t * 1.1);
    else if (pm === 'dust' || pm === 'motes') m.opacity = 0.46 + 0.1 * Math.sin(t * 0.4);
    else if (pm === 'spores') m.opacity = 0.5 + 0.12 * Math.sin(t * 0.5);
    else if (pm === 'none') m.opacity = 0;
    else if (pm === 'snow') m.opacity = 0.84 + 0.06 * Math.sin(t * 0.7);
    else m.opacity = 0.8;

    // 末日特效
    const floodOn = cur.flood > 0.01;
    this.flood.visible = floodOn;
    if (floodOn) {
      this.flood.position.y = -0.42 + cur.flood * 0.72 + Math.sin(t * 0.8) * 0.012;
      this.flood.material.map.offset.y = (t * 0.01) % 1;
    }
    for (let i = 0; i < this.vialGlows.length; i++) {
      const g = this.vialGlows[i];
      g.visible = cur.glow > 0.02;
      if (g.visible) {
        g.position.set(this.look.x - this.halfW * 0.35 + i * 1.1, 0.75 + i * 0.35, this.look.z + 0.5);
        g.material.opacity = cur.glow * (0.3 + 0.14 * Math.sin(t * (1.2 + i * 0.5) + i * 2));
        g.scale.setScalar(1.3 + 0.35 * Math.sin(t * (0.9 + i * 0.3) + i));
      }
    }
    // 灯光：季节光色/光强 × 天气明暗，闪电时短暂补光
    const endedMood = this.ended ? 1 : 0;
    const lightK = cur.light * (1 - 0.28 * endedMood * (this.ended && (this.ended.tone === '悲凉' || this.ended.state === '消亡') ? 1 : 0));
    const dim = Math.max(0.4, Math.min(1.25, 1 + 0.08 * w.clear + 0.1 * w.heat - 0.24 * w.overcast - 0.22 * w.rain - 0.12 * w.snow - 0.2 * w.fog - 0.05 * w.cold));
    this.hemi.intensity = 1.15 * ss.hemi * (1 - 0.1 * w.overcast - 0.06 * w.rain) * lightK + this.flash * 0.9;
    this.sun.intensity = 2.1 * ss.sunI * dim * lightK + this.flash * 2.6;
    if (this.ended && this.ended.tone === '暖') this.sun.color.set(0xffe2b0);
    else this.sun.color.set(ss.sun);

    if (this.gpuReady) this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.running = false;
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onMove);
    this.tree.dispose();
    this.renderer.dispose();
  }
}
