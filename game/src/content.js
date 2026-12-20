// 固定文案池与规则常量（静默小拍、生长小拍、结算档位映射等）
// 数据来源：策划设计/04_一局流程与数值图.html、03_结局分支思维导图.html、02_文案包

export const PLACES = ['都市街角', '山涧溪畔', '老宅庭院', '荒原公路'];

// 16 拍：前 7 拍（2–30 年）只生长，可插成年前专属节点；第 8 拍（40 年）树高约 23.5 米，100 年约 35 米，500 年约 42 米（鹅掌楸生长参考表，D-097）
export const TOTAL_BEATS = 16;
export const ADULT_BEAT = 8;
export const AGES = [2, 5, 8, 12, 17, 23, 30, 40, 48, 56, 66, 78, 105, 150, 230, 500];

export function ageOf(place, beat) {
  const i = Math.max(0, Math.min(AGES.length - 1, (beat || 1) - 1));
  return AGES[i];
}

// 头 40 年每年长一岁份的三维数值：30 年时 体量/覆盖/深处 40，40 年时 50（3 米多高）
export const YOUNG_AGE = 40;
export const YOUNG_GAIN = 1;
export function youngYears(place, beat) {
  const prev = beat <= 1 ? 0 : Math.min(ageOf(place, beat - 1), YOUNG_AGE);
  return Math.max(0, Math.min(ageOf(place, beat), YOUNG_AGE) - prev);
}

// 成长阶段：幼苗 <10 / 幼树 10–39 / 成年 40–199 / 老树 ≥200
export function stageOf(age) {
  if (age < 10) return 'seedling';
  if (age < 40) return 'young';
  if (age < 200) return 'mature';
  return 'elder';
}

// 事件数据库：成长阶段 / 季节 / 地点 / 是否人与人的互动（40 年后才出现）
// stage 省略 = 不限；seasons 省略 = 四季皆可；places 省略 = 四处皆可；human = 必须 40 年后
const ADULT = ['mature', 'elder'];
const CHILD = ['seedling', 'young'];
export const EVENT_DB = {
  // —— 四地固定节点 ——
  C1: { stage: CHILD, seasons: ['夏'] },
  C2: { stage: ADULT, seasons: ['夏', '秋'] },
  C3: { stage: ADULT, human: true, seasons: ['春', '夏', '秋'] },
  C4: { stage: ADULT, human: true, seasons: ['春', '夏', '秋'] },
  C5: { stage: ADULT, human: true, seasons: ['春', '夏', '秋'] },
  C6: { stage: ADULT, human: true, seasons: ['夏'] },
  N1: { stage: ADULT },
  S1: { stage: ADULT, seasons: ['春'] },
  S2: { stage: CHILD, seasons: ['春', '夏', '秋'] },
  S3: { stage: ADULT, seasons: ['夏'] },
  S4: { stage: ADULT, seasons: ['春', '夏'] },
  S5: { stage: ADULT, seasons: ['夏', '秋'] },
  N2: { stage: ADULT, seasons: ['夏', '秋'] },
  Y1: { stage: ['seedling', 'young'], seasons: ['春'] },
  Y2: { stage: CHILD, seasons: ['春', '夏', '秋'] },
  Y3: { stage: ADULT, human: true, seasons: ['夏'] },
  Y4: { stage: CHILD, seasons: ['春', '夏', '秋'] },
  Y5: { stage: ADULT, human: true, seasons: ['夏', '秋'] },
  N3: { stage: ADULT, seasons: ['春', '夏', '秋'] },
  W1: { stage: ADULT, seasons: ['春', '夏', '秋'] },
  W2: { stage: CHILD, seasons: ['春', '夏', '秋'] },
  W3: { stage: ADULT, seasons: ['春', '夏', '秋'] },
  W4: { stage: ADULT, human: true, seasons: ['春', '夏', '秋'] },
  N4: { stage: ADULT, seasons: ['夏', '秋'] },
  W6: { stage: ADULT },
  // —— 随机事件 ——
  R01: { stage: ADULT, seasons: ['春', '夏', '秋'] },
  R02: { stage: ADULT, seasons: ['春', '夏', '秋'], minAge: 50 },
  R03: { stage: ADULT },
  R04: { stage: ADULT, seasons: ['夏'] },
  R05: { stage: ADULT, seasons: ['春', '夏', '秋'], notPlaces: ['荒原公路'] },
  R06: { stage: ADULT, human: true, places: ['都市街角'] },
  R09: { stage: ADULT, seasons: ['冬'] },
  R10: { stage: ADULT, seasons: ['春', '夏', '秋'] },
  R11: { stage: ADULT, seasons: ['春', '夏', '秋'] },
  R12: { stage: ADULT, seasons: ['夏', '秋'], minAge: 50, notPlaces: ['荒原公路'] },
  R13: { stage: ADULT, seasons: ['春'] },
  R14: { stage: ADULT, seasons: ['春', '夏'] },
  R15: { stage: ADULT, seasons: ['春', '夏', '秋'] },
  R16: { stage: ADULT, human: true, places: ['老宅庭院'] },
  R17: { stage: ADULT, human: true, places: ['老宅庭院'] },
  R18: { stage: ADULT, human: true, places: ['老宅庭院'] },
  // —— 异兆小拍 ——
  cyber0: { stage: ADULT, places: ['都市街角'], seasons: ['夏', '秋'] },
  cyber1: { stage: ADULT, places: ['都市街角'], seasons: ['夏', '秋'] },
  cyber2: { stage: ADULT, places: ['都市街角'], seasons: ['夏', '秋'] },
  cyber3: { stage: ADULT, places: ['都市街角'], seasons: ['夏', '秋'] },
  cyber4: { stage: ADULT, places: ['都市街角'] },
  star0: { stage: ADULT, places: ['都市街角'] },
  star1: { stage: ADULT, places: ['都市街角'], seasons: ['春', '夏', '秋'] },
  star2: { stage: ADULT, places: ['都市街角'] },
  amber0: { stage: ADULT, places: ['山涧溪畔'] },
  amber1: { stage: ADULT, places: ['山涧溪畔'] },
  amber2: { stage: ADULT, places: ['山涧溪畔'] },
  alt0: { stage: ADULT, human: true, places: ['老宅庭院'] },
  alt1: { stage: ADULT, human: true, places: ['老宅庭院'] },
  alt2: { stage: ADULT, human: true, places: ['老宅庭院'], seasons: ['春'] },
  alt3: { stage: ADULT, human: true, places: ['老宅庭院'] },
  alt3b: { stage: ADULT, human: true, places: ['老宅庭院'] },
  ghost0: { stage: ADULT, places: ['老宅庭院'] },
  life_wish: { stage: ADULT, human: true, places: ['山涧溪畔', '荒原公路'] },
  life_warm: { stage: ADULT, human: true, places: ['山涧溪畔', '荒原公路'] },
  E1: {}, E2: {}, E3: {},
};

export function eventAllowed(id, age, place, season) {
  const g = EVENT_DB[id];
  if (!g) return false;
  if (g.stage && !g.stage.includes(stageOf(age))) return false;
  if (g.human && age < 40) return false;
  if (g.minAge != null && age < g.minAge) return false;
  if (g.maxAge != null && age > g.maxAge) return false;
  if (g.seasons && season && !g.seasons.includes(season)) return false;
  if (g.places && !g.places.includes(place)) return false;
  if (g.notPlaces && g.notPlaces.includes(place)) return false;
  return true;
}
export function entryAllowed(entry, age, place, season) {
  if (!entry) return false;
  if (entry.minAge != null && age < entry.minAge) return false;
  if (entry.stage && !entry.stage.includes(stageOf(age))) return false;
  if (entry.human && age < 40) return false;
  if (entry.seasons && season && !entry.seasons.includes(season)) return false;
  if (entry.not && entry.not.includes(season)) return false;
  if (entry.places && !entry.places.includes(place)) return false;
  if (entry.notPlaces && entry.notPlaces.includes(place)) return false;
  return true;
}

export const SEASONS = ['春', '春', '春', '夏', '夏', '夏', '夏', '夏', '夏', '夏', '秋', '秋', '秋', '冬', '冬', '春'];

export const STAT_INIT = {
  体量: 10, 覆盖: 10, 深处: 10, 水分: 60, 养分: 50, 健康: 70, 牵绊: 0, 印记: 0, 异兆: 0,
};

// 经典模式面板 6 项（顺序固定；牵绊 / 印记 / 异兆 / 扩散标记 / 隐藏风险不进面板）
export const PANEL_STATS = ['体量', '覆盖', '深处', '水分', '养分', '健康'];
export const STAT_LABEL = {
  体量: '体量', 覆盖: '覆盖', 深处: '根深', 水分: '水分储备', 养分: '养分储备',
  健康: '健康情况', 牵绊: '牵绊', 印记: '印记', 异兆: '异兆',
};
export const STAT_MAX = {
  体量: 100, 覆盖: 100, 深处: 100, 水分: 100, 养分: 100, 健康: 100, 牵绊: 100,
  印记: 5, 异兆: 3, 扩散标记: 3, 隐藏风险: 6,
};

// 生长小拍（前 7 拍三选一，每拍长一岁份；第 8 拍自动补足 30→40 年）
export const GROWTH = {
  title: '生长小拍',
  tag: '每拍必选',
  desc: '你决定……',
  opts: [
    { key: 'A', focus: '深处', text: '向下扎根', delta: '深处+5', after: '根往深处又探了一截，抓住了更结实的土。' },
    { key: 'B', focus: '体量', text: '向上长高', delta: '体量+5', after: '身子往上拔高了一截，离天近了一点。' },
    { key: 'C', focus: '覆盖', text: '向旁边伸展', delta: '覆盖+5', after: '枝条朝旁边伸展开去，罩住了更宽的一片。' },
  ],
};

// 静默小拍：随机自动发生，从下面的选项里随机取一条结果
export const SILENT_POOL = [
  {
    title: '无风的日子',
    minAge: 5,
    desc: '没有风，也没有别的事。光影在土面上慢慢挪了挪。',
    opts: [
      { key: 'A', text: '把根往湿土里探一探', delta: '水分+5', after: '根须在湿土里舒展开，凉丝丝的。' },
      { key: 'B', text: '把叶子朝向光偏一偏', delta: '健康+5', after: '叶子转了个方向，接住了那片光。' },
      { key: 'C', text: '什么都不做', delta: '无变化', after: '你就这样待着，听远处偶尔传来一点响动。' },
    ],
  },
  {
    title: '一场小雨刚停',
    minAge: 5,
    seasons: ['春', '夏', '秋'],
    desc: '一场小雨刚停，土面还湿着，空气里有一股清冽的味道。',
    opts: [
      { key: 'A', text: '趁土松，把根往下扎一扎', delta: '深处+5', after: '湿土松软，根往下多走了一小截。' },
      { key: 'B', text: '把落叶拢在根边', delta: '养分+5', after: '落叶一层层盖在根边，慢慢沤成了黑土。' },
      { key: 'C', text: '什么都不做', delta: '无变化', after: '水汽一点点散了，你什么也没做。' },
    ],
  },
  {
    title: '夜里很静',
    minAge: 5,
    desc: '夜里很静，能听见自己身体里汁液流动的声音。',
    opts: [
      { key: 'A', text: '把叶子收拢，歇一歇', delta: '健康+5', after: '叶子合拢，你睡了一个安稳觉。' },
      { key: 'B', text: '把根再往下顺一顺', delta: '深处+5', after: '地底的土温温的，根伸了个懒腰。' },
      { key: 'C', text: '什么都不做', delta: '无变化', after: '你醒着，数了许多个安静的夜晚。' },
    ],
  },
  {
    title: '早晨的露水',
    seasons: ['春', '夏', '秋'],
    desc: '清早，叶尖上挂了几颗露水，亮得晃眼。',
    opts: [
      { key: 'A', text: '让露水顺着枝干流回根里', delta: '水分+5', after: '露水汇成细流，淌回了根底。' },
      { key: 'B', text: '把叶子上的灰抖落', delta: '健康+5', after: '灰抖了一地，叶子透了口气。' },
      { key: 'C', text: '什么都不做', delta: '无变化', after: '露水在叶尖上挂着，太阳一出来就没了。' },
    ],
  },
  {
    title: '一阵短风',
    minAge: 5,
    desc: '一阵短风从远处刮过来，又刮走了。',
    opts: [
      { key: 'A', text: '把根往土里按实一些', delta: '深处+5', after: '根往下按了按，身子站得更稳。' },
      { key: 'B', text: '迎着风摇一摇叶子', delta: '健康+5', after: '叶子哗啦啦响了一阵，你觉得畅快了些。' },
      { key: 'C', text: '什么都不做', delta: '无变化', after: '风过去了，土面上落了一点细灰。' },
    ],
  },
  {
    title: '日头很好',
    minAge: 5,
    desc: '日头很好，影子比昨天短了一点。',
    opts: [
      { key: 'A', text: '把叶子摊开晒一晒', delta: '健康+5', after: '叶子晒得暖烘烘的，有了精神。' },
      { key: 'B', text: '趁土干爽把根往下探', delta: '深处+5', after: '根在干爽的土里走得很顺。' },
      { key: 'C', text: '什么都不做', delta: '无变化', after: '你就这么站着，看影子一点一点挪。' },
    ],
  },
  {
    title: '落了几片叶',
    minAge: 10,
    seasons: ['秋'],
    desc: '不知道什么时候，脚边落了几片叶子。',
    opts: [
      { key: 'A', text: '把落叶收进根边的土里', delta: '养分+5', after: '叶子在土里慢慢变了颜色，成了养料。' },
      { key: 'B', text: '把枝梢上剩下的叶子舒展一下', delta: '健康+5', after: '剩下的叶子舒展开，看着精神多了。' },
      { key: 'C', text: '什么都不做', delta: '无变化', after: '叶子就那样落在脚边，慢慢干透。' },
    ],
  },
  {
    title: '远处的声响',
    desc: '远处传来一阵细碎的声响，过了一会儿又归于安静。',
    opts: [
      { key: 'A', text: '把根朝声响的方向探一探', delta: '水分+5', after: '那个方向的土底有一点潮气，根喝了口水。' },
      { key: 'B', text: '侧着身子听一听', delta: '健康+5', after: '声响停了，你觉得心里松快了一点。' },
      { key: 'C', text: '什么都不做', delta: '无变化', after: '声响过去了，什么也没留下。' },
    ],
  },
];

// 自动小拍（随机日常，随机增减面板数值；选项之间用来垫场）
// minAge / seasons / places：幼年、季节、地点不合时宜的文案不出现
export const AUTO_POOL = [
  { text: '一场细雨落进土里，根须悄悄喝了个饱。', delta: '水分+6', seasons: ['春', '夏', '秋'] },
  { text: '日头连着晒了几天，土面有些发干，叶子微微卷了起来。', delta: '水分-5', minAge: 5, seasons: ['春', '夏', '秋'] },
  { text: '风把邻边的落叶吹到根边，一层层沤成了黑土。', delta: '养分+6', seasons: ['秋', '冬'] },
  { text: '几只蚂蚁在根边安了家，进进出出，把土松了一遍。', delta: '养分+4，健康+3', seasons: ['春', '夏', '秋'] },
  { text: '一阵风刮过，吹折了梢头两片嫩叶。', delta: '健康-4', minAge: 5, seasons: ['春', '夏', '秋'] },
  { text: '晨露挂在叶尖上，慢慢渗进了树皮。', delta: '水分+4，健康+3', seasons: ['春', '夏', '秋'] },
  { text: '过路的鸟在枝上歇了歇脚，丢下一粒没吃完的浆果。', delta: '养分+5', minAge: 10, seasons: ['春', '夏', '秋'] },
  { text: '夜里起了霜，最外层的叶子冻得发脆。', delta: '健康-3', seasons: ['秋', '冬', '春'], minAge: 5 },
  { text: '一根细根顶到硬土，折了个弯，转头朝别处去了。', delta: '深处+4' },
  { text: '叶子在风里舒展开，比昨天又宽了一点。', delta: '覆盖+4', seasons: ['春', '夏', '秋'] },
  { text: '地底的湿气顺着根往上走，枝干挺直了一截。', delta: '体量+4' },
  { text: '连日的阴雨泡着根，土里闷得有些发酸。', delta: '健康-3，养分-4', seasons: ['春', '夏', '秋'], notPlaces: ['荒原公路'] },
  { text: '风调雨顺，枝叶得了劲，悄悄往外探了一圈。', delta: '体量+3，覆盖+3', minAge: 10, seasons: ['春', '夏', '秋'] },
  { text: '土里生了一层薄薄的青苔，护住了表层的根。', delta: '健康+4', seasons: ['春', '夏', '秋'], notPlaces: ['荒原公路'] },
  { text: '远处飘来一阵烟尘，落在叶面上，堵住了气孔。', delta: '健康-4', minAge: 5, seasons: ['春', '夏', '秋'], notPlaces: ['山涧溪畔', '老宅庭院'] },
  { text: '雪压在枝上，薄薄一层，阳光出来就簌簌落了。', delta: '水分+4', seasons: ['冬'] },
  { text: '土冻了一层硬壳，根在底下安静地等着回暖。', delta: '深处+3', seasons: ['冬'] },
  { text: '北风把枯叶卷过脚边，枝上光秃秃的，只等来年。', delta: '覆盖-2', seasons: ['冬'] },
];

// 环境语境：事件发生后，接下来的自动小拍只从对应语境里取，保证前后连贯
export const CONTEXT_AUTO = {
  typhoon: [
    { text: '风还没停，雨横着抽过来，枝上的断线头一下一下打着树干。', delta: '健康-4' },
    { text: '断掉的电线搭在枝上，电火花噼啪响了一阵，树皮上留下一道焦痕。', delta: '健康-3' },
    { text: '风把街上的招牌、铁皮卷起来，有一块卡在了你的枝桠间。', delta: '覆盖-3' },
    { text: '雨水顺着断枝往下淌，流进根边的土里。', delta: '水分+6' },
    { text: '电线杆倒在一旁，半条街的灯都黑了，风声刮了一整夜。', delta: '健康-2' },
    { text: '风把邻街的碎叶全刮到脚下，在根边沤成了一层薄肥。', delta: '养分+4' },
    { text: '一只塑料袋被风卷到根边，压进了土里，闷得根须喘不过气。', delta: '健康-3' },
  ],
  aftermath: [
    { text: '风小了些，地上全是断枝和铁皮，废金属堆在街角。', delta: '覆盖-2' },
    { text: '被风扯断的枝口还露着白茬，雨水一泡，隐隐发疼。', delta: '健康-4' },
    { text: '倒下的招牌压住了半边根，根须只好绕开长。', delta: '深处+3，水分-3' },
    { text: '街坊出来收拾残局，有人把断枝拖走，把碎玻璃扫到路边。', delta: '健康+3' },
    { text: '一截旧电线泡在积水里，偶尔闪一下微光。', delta: '健康-2' },
    { text: '风停后的天亮得发白，你把叶子舒展开，盖住断掉的枝口。', delta: '覆盖+3' },
  ],
  flood: [
    { text: '雨连着下了几天，街面的水漫过路沿，泡到了根边。', delta: '水分+8' },
    { text: '泡在水里的旧电器漏出电，水面上一阵发麻。', delta: '健康-3' },
    { text: '水从砖缝里渗下去，根在温吞吞的浑水里泡着。', delta: '养分+4' },
    { text: '电线、铜管漂到脚边，缠在露出来的根须上。', delta: '深处+4' },
    { text: '雨敲在泡水的铁皮上，一整夜叮叮当当没停。', delta: '健康-2' },
    { text: '水退了一点又涨回来，根边的土被泡得发软。', delta: '水分+5，养分-3' },
  ],
  flood2: [
    { text: '路口的积水还没退，翻倒的车壳里积了半车雨水。', delta: '水分+6' },
    { text: '碎玻璃在脚下闪着光，根须绕着它们走。', delta: '深处+3' },
    { text: '有人来拖车，铁链哗啦响了一上午，树根边上落了一地铁锈。', delta: '健康-2' },
    { text: '车壳里的电线被水泡得发白，偶尔还打个火星。', delta: '健康-3' },
    { text: '风吹过湿透的街，你的叶子终于干了一层。', delta: '健康+3' },
    { text: '泡透的车壳慢慢锈塌，铁锈水顺着水洼渗进土里。', delta: '健康-3' },
  ],
  rain: [
    { text: '雨还在下，水顺着叶尖一串串滴进根边的土里。', delta: '水分+4' },
    { text: '地上的积水顺着缝流过来，根喝到了带着泥味的水。', delta: '水分+5' },
    { text: '雨把叶面上的灰冲干净了，叶子透了口气。', delta: '健康+3' },
    { text: '土被雨泡软，根趁着湿往旁边挪了一截。', delta: '养分+3' },
    { text: '雨停了一阵又落下来，根边的土上留着一个个小水洼。', delta: '水分+3' },
  ],
  wind: [
    { text: '风还没小，枝叶被扯得哗哗响，细枝又断了一截。', delta: '健康-3' },
    { text: '风把地上的尘土和落叶卷过脚边，打得根边的土直响。', delta: '覆盖-2' },
    { text: '风把远处的水汽吹过来，叶面潮了一层。', delta: '水分+3' },
    { text: '风把几粒种子从枝头带走了。', delta: '覆盖-2，养分-3', minAge: 50 },
    { text: '风里夹着沙，打在叶背上沙沙响。', delta: '健康-2' },
  ],
  heat: [
    { text: '日头还毒，土面晒得发白，根往深处又躲了一躲。', delta: '水分-4' },
    { text: '叶子边缘卷得更紧了，等着傍晚凉下来。', delta: '健康-2' },
    { text: '傍晚起了点风，叶子稍微松开了些。', delta: '健康+2' },
    { text: '热风吹了一整天，土里的湿气一点点往上散。', delta: '水分-3' },
    { text: '夜里暑气没退，根边存的水下去了一截。', delta: '水分-5' },
  ],
  frost: [
    { text: '霜还没化，背阴处的土面结着一层白。', delta: '健康-2' },
    { text: '刚冒头的芽又冻黑了几粒，只好把力气收回来等太阳。', delta: '健康-3' },
    { text: '中午太阳出来，霜慢慢化成水，渗进根边。', delta: '水分+4' },
    { text: '夜里又上了冻，叶子缩成一团。', delta: '健康-3', minAge: 5 },
  ],
  hail: [
    { text: '冰雹化了一地，被打落的叶子泡在泥水里。', delta: '养分+4' },
    { text: '枝上还在往下滴水，断口处凉得发疼。', delta: '健康-3' },
    { text: '残雹堆在墙角，慢慢化成了水。', delta: '水分+4' },
    { text: '被打掉叶子的地方露出光秃秃的枝，风一吹有点冷。', delta: '覆盖-2' },
  ],
  scorch: [
    { text: '焦掉的那半边还冒着淡淡的烟味。', delta: '健康-3' },
    { text: '雨水把焦黑的树皮冲下一层，露出里面发白的木茬。', delta: '健康-2' },
    { text: '烧焦的枝桠被风一吹就碎，落了一地。', delta: '覆盖-2' },
    { text: '被雷劈过的地方新长出一层嫩皮，把伤口慢慢裹住。', delta: '健康+3' },
  ],
  thunder: [
    { text: '雨还在下，闪电远远地劈在对面的楼顶上。', delta: '健康-2' },
    { text: '雷声滚过窗玻璃，窗里的人影挪了个位置。', delta: '水分+4' },
    { text: '雨点砸在窗台上，打湿了半个墙角。', delta: '水分+4' },
    { text: '雷声小了，雨顺着墙根淌下来。', delta: '水分+3' },
  ],
  warmwinter: [
    { text: '冬天没有一点霜，枝头的芽憋着没处落。', delta: '水分-3' },
    { text: '土还是干的，风里带着一点暖意。', delta: '水分-3' },
    { text: '日头照着，虫子在根边爬了一趟。', delta: '养分+3' },
    { text: '这个冬天没下雪，根边的土一直松着。', delta: '健康+2' },
  ],
  foulwater: [
    { text: '水面上的白沫还没散，散着一股腥甜味。', delta: '水分-3' },
    { text: '风向变了，那股甜腥味淡了一些。', delta: '水分+3' },
    { text: '根缩回土里，等那层白沫散一散。', delta: '健康+2' },
  ],
  crack: [
    { text: '裂缝里还在往外冒凉气，根贴着缝边慢慢探路。', delta: '深处+3' },
    { text: '土从缝口塌下去一小块，露出底下的湿土。', delta: '水分+4' },
    { text: '缝里透上来的凉气让根尖醒了醒。', delta: '深处+4' },
  ],
};

// 随机事件 → [环境语境, 持续拍数（含当前拍）]
export const CONTEXT_BY_EVENT = {
  R01: ['rain', 2], R02: ['wind', 2], R03: ['crack', 2], R04: ['heat', 3], R05: ['foulwater', 2],
  R09: ['warmwinter', 5], R13: ['frost', 3], R14: ['hail', 2], R15: ['scorch', 8],
};

// 环境语境只在自己对应的季节、地点生效（冬天没有雨，海边语境只在溪畔等）
export const CTX_SEASONS = {
  typhoon: ['夏', '秋'], aftermath: ['夏', '秋'], flood: ['夏', '秋'], flood2: ['夏', '秋'],
  rain: ['春', '夏', '秋'], wind: ['春', '夏', '秋'], heat: ['夏'], frost: ['春'],
  hail: ['春', '夏'], scorch: ['春', '夏', '秋'], thunder: ['春', '夏', '秋'],
  warmwinter: ['冬'], foulwater: ['春', '夏', '秋'], crack: ['春', '夏', '秋', '冬'],
};
export const CTX_PLACES = {
  typhoon: ['都市街角'], aftermath: ['都市街角'], flood: ['都市街角'], flood2: ['都市街角'],
  thunder: ['都市街角'],
};

export const PLACE_AUTO = {
  都市街角: [
    { text: '夜里的洒水车停在了路边，水顺着砖缝渗下来，根喝了个够。', delta: '水分+7', seasons: ['春', '夏', '秋'] },
    { text: '有人把喝剩的半瓶水倒进了花坛。', delta: '水分+5', seasons: ['春', '夏', '秋'] },
    { text: '头顶的灯亮了一整夜，叶子被照得有些发烫。', delta: '健康-3', minAge: 5 },
    { text: '一只塑料袋挂在枝上，风扯了三天才扯走。', delta: '覆盖-3', minAge: 10 },
    { text: '路过的孩子摸了摸你的树皮，留下一手温度。', delta: '健康+3', human: true },
    { text: '楼上的空调水一滴一滴落下来，正好滴在根边。', delta: '水分+5', seasons: ['夏'] },
    { text: '夜里落了雪，根边的土盖了一层白，雪化了慢慢渗下去。', delta: '水分+4', seasons: ['冬'] },
    { text: '街上的行人裹紧衣服匆匆走过，谁也没在树下停。', delta: '无变化', seasons: ['冬'] },
  ],
  山涧溪畔: [
    { text: '山雾漫过来，叶面挂满了细密的水珠。', delta: '水分+6', minAge: 5, seasons: ['春', '夏', '秋'] },
    { text: '溪水涨了一截，漫过卵石，润到了根边。', delta: '水分+7', seasons: ['春', '夏'] },
    { text: '一场山雨冲下不少松土，根松了松。', delta: '养分+5', seasons: ['春', '夏', '秋'] },
    { text: '石头缝里渗出的水带着凉意，根须探进去喝了一口。', delta: '深处+3，水分+4' },
    { text: '上游漂下来的腐叶堆在岸边，慢慢沉进了土里。', delta: '养分+6', seasons: ['春', '夏', '秋'] },
    { text: '夜里山风硬，扫掉了几朵刚冒头的新芽。', delta: '健康-4', seasons: ['春'] },
    { text: '溪面结了一层薄冰，冰下的水声轻了许多。', delta: '水分+3', seasons: ['冬'] },
    { text: '雪落在卵石上，白一块灰一块，溪水清得发蓝。', delta: '健康+2', seasons: ['冬'] },
  ],
  老宅庭院: [
    { text: '檐水顺着瓦槽淌下来，一滴不落地落进根边的土里。', delta: '水分+6', seasons: ['春', '夏', '秋'] },
    { text: '院里的鸡刨开一片土，把底下的细根翻了出来。', delta: '健康-4', seasons: ['春', '夏', '秋'] },
    { text: '灶房飘来的洗米水泼在墙根，根尝到了米香。', delta: '养分+6' },
    { text: '晒在院里的衣服滴下一排水，叶面洗得干干净净。', delta: '健康+3，水分+3', minAge: 5, seasons: ['春', '夏', '秋'] },
    { text: '墙角的青苔爬上了根，湿气一直没散。', delta: '水分+4，健康-2', seasons: ['春', '夏', '秋'] },
    { text: '扫院子的竹帚扫过墙根，扫走了厚厚一层落叶。', delta: '养分-5', minAge: 10, seasons: ['秋'] },
    { text: '院里落了雪，瓦檐下挂起一排冰凌，慢慢滴水。', delta: '水分+4', seasons: ['冬'] },
    { text: '灶房的烟从窗缝飘出来，在冷空气里散成一片白。', delta: '健康+2', seasons: ['冬'] },
  ],
  荒原公路: [
    { text: '夜里落了露水，叶尖亮了一层，天亮就干了。', delta: '水分+3', seasons: ['春', '夏', '秋'] },
    { text: '一场过路雨把路面冲得发亮，根追着水汽伸了一截。', delta: '水分+5，深处+3', seasons: ['春', '夏', '秋'] },
    { text: '风卷着沙粒打在叶上，叶子被打得千疮百孔。', delta: '健康-4', minAge: 10, seasons: ['春', '夏', '秋'] },
    { text: '一辆货车停在路边歇脚，司机往路基倒了半桶水。', delta: '水分+5' },
    { text: '飞来的草籽落在根边，长出一小丛，和根抢起了土里的养分。', delta: '养分-4', seasons: ['春', '夏', '秋'] },
    { text: '夜里的风很轻，根安静地往沙底探了探。', delta: '深处+4' },
    { text: '夜里下了场薄雪，沙地上白了一片，天亮就化了大半。', delta: '水分+4', seasons: ['冬'] },
    { text: '风像刀子一样刮过光秃秃的枝，嘎吱作响。', delta: '健康-2', seasons: ['冬'] },
  ],
};

// 结算六档（从上往下判，先命中先算）
export const TIERS = ['消亡', '异化', '共生', '扩张', '扩散', '存续'];

// 档位 → 各地结局卡（无卡即顺延下一档）
export const TIER_CARD = {
  都市街角: {
    消亡: 'reg:都市街角:消亡', 异化: 'reg:都市街角:异化', 共生: 'reg:都市街角:共生',
    扩张: 'reg:都市街角:向外', 扩散: 'reg:都市街角:向外', 存续: 'reg:都市街角:存续',
  },
  山涧溪畔: {
    消亡: 'reg:山涧溪畔:消亡', 扩张: 'reg:山涧溪畔:向外', 扩散: 'reg:山涧溪畔:向外', 存续: 'reg:山涧溪畔:存续',
  },
  老宅庭院: {
    消亡: 'reg:老宅庭院:消亡', 共生: 'reg:老宅庭院:共生', 存续: 'reg:老宅庭院:存续',
  },
  荒原公路: {
    消亡: 'reg:荒原公路:消亡', 共生: 'reg:荒原公路:存续', 扩张: 'reg:荒原公路:向外', 扩散: 'reg:荒原公路:向外', 存续: 'reg:荒原公路:存续',
  },
};

// 随机事件池（13 张：R01–R06、R09–R15）；R06 只在科研所附近单独排期
export const EVENT_BAG = ['R01', 'R02', 'R03', 'R04', 'R05', 'R09', 'R10', 'R11', 'R12', 'R13', 'R14', 'R15'];

// 末世母题 → 事件卡 id
export const DOOM_BY_MOTHER = { 病毒: 'E1', 气候: 'E2', 疯狂科学家: 'E3' };

// 生命之树许愿词
export const WISHES = [
  '盼一场雨',
  '盼病好',
  '盼走远的人平安回来',
  '盼今年的收成好一点',
  '盼迷路的人找到回家的路',
  '盼家里的人平平安安',
  '盼来年风调雨顺',
];

// 生命的另一种形式 · 画具与画法（随机）
export const DRAW_TOOLS = ['蜡笔', '铅笔', '水彩'];
export const DRAW_SEASONS = ['春天开花的你', '夏天撑开绿荫的你', '秋天落叶的你', '冬天只剩枝桠的你'];
