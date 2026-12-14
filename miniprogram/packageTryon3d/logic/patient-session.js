const { ITEMS, get } = require('../data/catalog');
const rotation = require('../lib/tryon-rotation');

const CATEGORIES = [
  { id: 'hair', name: '发型', source: null, ready: false, reason: '发型还没有验收过的素材' },
  { id: 'eyewear', name: '眼镜', source: 'eyewear', ready: true, reason: '' },
  { id: 'headwear', name: '头饰', source: 'headwear', ready: true, reason: '' },
  { id: 'collar', name: '衣领', source: null, ready: false, reason: '衣领还没有验收过的素材' },
  { id: 'scarf', name: '围巾', source: null, ready: false, reason: '围巾还没有验收过的素材' }
];

const REGION_ORDER = [
  { id: 'forehead', name: '额' },
  { id: 'eye', name: '眼周' },
  { id: 'side', name: '侧脸' },
  { id: 'jaw', name: '下颌颈' }
];

const ITEM_REGIONS = {
  'jeeliz-rectangle': ['eye'],
  'khronos-metal': ['eye'],
  'rose-gold-round': ['eye'],
  'charcoal-flat': ['eye'],
  'black-bold': ['eye'],
  'baseball-dark': ['forehead'],
  'fishermans-hat': ['forehead']
};

const SWATCH = {
  'jeeliz-rectangle': '#5c6670',
  'khronos-metal': '#8d8f93',
  'rose-gold-round': '#b76e79',
  'charcoal-flat': '#4a4e51',
  'black-bold': '#1c1c1c',
  'baseball-dark': '#2a2624',
  'fishermans-hat': '#c2b280'
};

function ready(item) {
  if (!item || !item.assetPath) return false;
  if (item.category === 'eyewear') return true;
  return item.verifiedPath === 'verified-headwear';
}

function create() {
  return {
    category: 'eyewear',
    region: 'all',
    coverage: 'all',
    combo: false,
    compareHold: false,
    compareLatch: false,
    tuneOpen: false,
    activeId: 'jeeliz-rectangle',
    worn: [{ id: 'jeeliz-rectangle', category: 'eyewear' }]
  };
}

function categoryById(id) {
  return CATEGORIES.find(c => c.id === id) || null;
}

function setCategory(state, id) {
  if (!categoryById(id)) return state;
  return Object.assign({}, state, { category: id, region: 'all', coverage: 'all' });
}

function regionsFor(categoryId) {
  const cat = categoryById(categoryId);
  if (!cat || !cat.source) return [];
  const present = {};
  ITEMS.forEach(item => {
    if (item.category !== cat.source) return;
    (ITEM_REGIONS[item.id] || item.regions || []).forEach(region => { present[region] = true; });
  });
  return REGION_ORDER.filter(region => present[region.id]);
}

function setRegion(state, region) {
  if (region === 'all') return Object.assign({}, state, { region: 'all' });
  if (!regionsFor(state.category).some(r => r.id === region)) return state;
  return Object.assign({}, state, { region });
}

function setCoverage(state, level) {
  const L = ['all', 'light', 'medium', 'full'];
  return Object.assign({}, state, { coverage: L.indexOf(level) >= 0 ? level : 'all' });
}

function patientCategory(item) {
  if (item.category === 'eyewear') return 'eyewear';
  if (item.category === 'headwear') return 'headwear';
  return item.category;
}

function wear(state, id) {
  const item = get(id);
  if (!ready(item)) return state;
  const entry = { id: item.id, category: item.category };
  let worn;
  if (state.combo) {
    worn = state.worn.filter(w => w.category !== item.category).concat([entry]);
    if (worn.length > 2) worn = worn.slice(worn.length - 2);
  } else worn = [entry];
  return Object.assign({}, state, {
    worn,
    activeId: item.id,
    category: patientCategory(item),
    region: state.category === patientCategory(item) ? state.region : 'all'
  });
}

function forceSingle(state, id) {
  const item = get(id);
  if (!item) return state;
  return Object.assign({}, state, {
    worn: item.assetPath ? [{ id: item.id, category: item.category }] : [],
    activeId: item.id,
    category: item.assetPath ? patientCategory(item) : state.category,
    combo: state.combo
  });
}

function needsPair(state) {
  let eye = false;
  let hat = false;
  state.worn.forEach(w => {
    const item = get(w.id);
    if (item && item.category === 'eyewear') eye = true;
    if (item && item.verifiedPath === 'verified-headwear') hat = true;
  });
  return eye && hat;
}

function toggleCombo(state) {
  return Object.assign({}, state, { combo: !state.combo });
}

function setTune(state, open) {
  return Object.assign({}, state, { tuneOpen: !!open });
}

function setHold(state, on) {
  return Object.assign({}, state, { compareHold: !!on });
}

function setLatch(state, on) {
  return Object.assign({}, state, { compareLatch: !!on });
}

function toggleLatch(state) {
  return setLatch(state, !state.compareLatch);
}

function isComparing(state) {
  return !!(state && (state.compareHold || state.compareLatch));
}

function compareLabel(state) {
  if (state.compareHold) return '松开回到试戴';
  if (state.compareLatch) return '正在看原来 · 点一下返回';
  return '看原来';
}

function compareHint(state) {
  if (isComparing(state)) return '现在是相机里原来的画面';
  return '按住对比，点一下可以保持';
}

function clearWorn(state) {
  return Object.assign({}, state, { worn: [], activeId: '', compareHold: false, compareLatch: false });
}

// 遮盖度：轻=只遮一条线，中=遮住一侧轮廓，全=遮住整片头顶/半脸。
// 依据：Kundu 2021（瘢痕面积越大 QoL 越差）、Wakeda 2020（暴露部位使用意愿更强）。
const COVERAGE = {
  'jeeliz-rectangle': 'light', 'jeeliz-haze': 'light', 'jeeliz-champagne': 'light', 'jeeliz-amber': 'light',
  'khronos-metal': 'light', 'rose-gold-round': 'light', 'charcoal-flat': 'light', 'black-bold': 'light',
  'baseball-dark': 'full', 'navy-baseball': 'full', 'khaki-bucket': 'full', 'straw-navy-bow': 'full',
  'olive-sunhat': 'full', 'gray-pillbox': 'full', 'black-newsboy': 'full',
  'lavender-visor': 'medium', 'khaki-headband': 'medium', 'blue-headband': 'medium',
  'rose-earmuffs': 'medium',
};
const COVERAGE_LABEL = { light: '轻遮盖', medium: '中遮盖', full: '全遮盖' };

function coverageOf(item) {
  if (!item) return 'light';
  return COVERAGE[item.id] || (item.category === 'headwear' ? 'full' : 'light');
}

function pageView(state) {
  const THUMBS = require('../data/material-thumbnails');
  const cat = categoryById(state.category) || CATEGORIES[1];
  const regions = regionsFor(state.category);
  const wornIds = {};
  state.worn.forEach(w => { wornIds[w.id] = true; });
  const shelf = cat.source ? ITEMS.filter(item => item.category === cat.source).filter(item => {
    if (state.region !== 'all' && (ITEM_REGIONS[item.id] || item.regions || []).indexOf(state.region) < 0) return false;
    if (state.coverage && state.coverage !== 'all' && coverageOf(item) !== state.coverage) return false;
    return true;
  }).map(item => ({
    id: item.id,
    name: item.name,
    ready: ready(item),
    wearing: !!wornIds[item.id],
    swatch: SWATCH[item.id] || item.swatch || '#d9d3cc',
    note: ready(item) ? '可以戴上' : '尚未验收',
    coverage: coverageOf(item),
    coverageLabel: COVERAGE_LABEL[coverageOf(item)],
    thumb: THUMBS[item.id] || ''
  })) : [];
  const active = get(state.activeId);
  return {
    patientCategories: CATEGORIES.map(c => ({
      id: c.id,
      name: c.name,
      on: c.id === state.category,
      ready: c.ready,
      dot: ITEMS.some(item => item.category === c.source && wornIds[item.id])
    })),
    coverageFilters: [
      { id: 'all', name: '全部遮盖', on: (state.coverage || 'all') === 'all' },
      { id: 'full', name: '全遮盖', on: state.coverage === 'full' },
      { id: 'medium', name: '中遮盖', on: state.coverage === 'medium' },
      { id: 'light', name: '轻遮盖', on: state.coverage === 'light' }
    ],
    regionFilters: regions.length ? [{ id: 'all', name: '全部' }].concat(regions).map(r => ({
      id: r.id,
      name: r.name,
      on: r.id === state.region
    })) : [],
    shelf,
    emptyShelf: !cat.ready ? cat.reason : (shelf.length ? '' : '这一区域暂时没有这类饰品。'),
    wornChips: state.worn.map(w => ({
      id: w.id,
      name: (get(w.id) && get(w.id).name) || w.id,
      on: w.id === state.activeId
    })),
    activeName: active ? active.name : '',
    canTune: !!(active && active.assetPath),
    combo: !!state.combo,
    tuneOpen: !!state.tuneOpen,
    comparing: isComparing(state),
    compareLabel: compareLabel(state),
    compareHint: compareHint(state),
    patientCategory: state.category
  };
}

function buildSaveRecord(state, fits, now) {
  if (!state.worn.length) return null;
  const stamp = now || Date.now();
  return {
    id: String(stamp),
    v: 2,                      // 2 = 眼镜基线 e2 之后的坐标；v1 及更早的记录仍可读
    savedAt: stamp,
    items: state.worn.map(w => {
      const item = get(w.id);
      const fit = fits && fits[w.id] ? fits[w.id] : {};
      return {
        id: w.id,
        name: item ? item.name : w.id,
        offsetX: Number(fit.offsetX) || 0,
        offsetY: Number(fit.offsetY) || 0,
        offsetZ: Number(fit.offsetZ) || 0,
        scale: Number(fit.scale) || 1,
        ...rotation.optional(fit)
      };
    })
  };
}

function applySaved(state, record) {
  if (!record || !Array.isArray(record.items) || !record.items.length) return state;
  const worn = [];
  record.items.forEach(item => {
    const known = get(item.id);
    if (!known || !known.assetPath) return;
    worn.push({ id: known.id, category: known.category });
  });
  if (!worn.length) return state;
  const last = worn[worn.length - 1];
  return Object.assign({}, state, {
    worn: worn.slice(-2),
    activeId: last.id,
    category: patientCategory(get(last.id)),
    combo: worn.length > 1,
    compareHold: false,
    compareLatch: false,
    region: 'all'
  });
}

module.exports = {
  CATEGORIES,
  COVERAGE, COVERAGE_LABEL, coverageOf,
  REGION_ORDER,
  ready,
  create,
  categoryById,
  setCategory,
  setRegion,
  setCoverage,
  regionsFor,
  wear,
  forceSingle,
  needsPair,
  toggleCombo,
  setTune,
  setHold,
  setLatch,
  toggleLatch,
  isComparing,
  compareLabel,
  clearWorn,
  pageView,
  buildSaveRecord,
  applySaved
};
