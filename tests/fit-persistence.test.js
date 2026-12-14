// 第 4 条验收里「确认前后持久性 / per-SKU 隔离」的行为测试。
// 之前只有「两个 session 的 KEY 不相等」这一条断言，saveFit 本身没有任何覆盖。
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), { createRequire } = require('node:module');
const R = path.resolve(__dirname, '..');
const P = rel => path.join(R, 'miniprogram/packageTryon3d', rel);
const patient = require(P('logic/patient-session'));
const EYE = 'jeeliz-rectangle', HAT = 'baseball-dark';

function page(storage = {}) {
  const file = P('pages/live-ar/live-ar.js');
  const wx = {
    getStorageSync: key => storage[key],
    setStorageSync: (key, value) => { storage[key] = value; },
    removeStorageSync: key => { delete storage[key]; },
    getWindowInfo: () => ({ windowWidth: 375, pixelRatio: 2, windowHeight: 667 }),
    authorize: opts => opts.success(),
    showToast: () => {},
    setNavigationBarColor: () => {},
    navigateBack: () => {},
    reLaunch: () => {}
  };
  let definition;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), { require: createRequire(file), Page: d => { definition = d; }, wx, setTimeout, clearTimeout, console });
  const p = Object.assign({}, definition, {
    data: structuredClone(definition.data),
    setData(patch, cb) { Object.assign(this.data, patch); if (cb) cb(); },
    selectComponent() { return null; }
  });
  p.onLoad({});
  return { p, storage, wx };
}

test('long-pressing the AR badge unlocks diagnostics without a debug launch flag', () => {
  const { p } = page();
  assert.equal(p.data.developer, false, 'a normal launch stays non-developer');
  p.onUnlockDeveloper();
  assert.equal(p.data.developer, true);
  assert.equal(p.data.cubeDebug, true, 'the shell probe needs cubeDebug too');
  assert.equal(p.data.debugOpen, true);
});

test('tuning never reaches storage until the save button is pressed', () => {
  const { p } = page();
  const before = p.fitStore.read(EYE);
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.12, offsetY: 0.04, scale: 1.08 }));
  assert.equal(p.fitStore.read(EYE), before, 'an unconfirmed tweak must not be written');
  assert.equal(p.data.fit.offsetX, 0.12, 'the preview still has to move');
  p.saveFit();
  const stored = p.fitStore.read(EYE);
  assert.equal(stored.offsetX, 0.12);
  assert.equal(stored.offsetY, 0.04);
  assert.equal(stored.scale, 1.08);
});

test('tuning again after a save does not silently overwrite it', () => {
  const { p } = page();
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.1 }));
  p.saveFit();
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.25 }));
  assert.equal(p.fitStore.read(EYE).offsetX, 0.1);
  assert.equal(p.data.fit.offsetX, 0.25);
  p.saveFit();
  assert.equal(p.fitStore.read(EYE).offsetX, 0.25);
});

test('glasses and cap keep separate residual stores', () => {
  const { p } = page();
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.08 }));
  p.saveFit();
  const eye = p.fitStore.read(EYE);
  p.select(HAT);
  p.applyFit(Object.assign({}, p.data.fit, { offsetY: 0.06, scale: 1.04 }));
  p.saveFit();
  const hat = p.hatFitStore.read(HAT);
  assert.equal(eye.offsetX, 0.08);
  assert.equal(hat.offsetY, 0.06);
  assert.equal(p.fitStore.read(EYE).offsetX, 0.08, 'saving the cap must not touch the glasses store');
  assert.equal(p.hatFitStore.read(EYE), null);
  assert.equal(p.fitStore.read(HAT), null);
});

test('in pair mode a save writes only the SKU that is being tuned', () => {
  const { p } = page();
  p.look = patient.create();
  p.look = patient.toggleCombo(p.look);
  p.look = patient.wear(p.look, EYE);
  p.look = patient.wear(p.look, HAT);
  p.mountPair(p.look);
  assert.equal(p.data.pair, true);
  assert.equal(p.data.pairActive, 'hat');

  p.applyFit(Object.assign({}, p.data.fit, { offsetY: 0.03 }));
  p.saveFit();
  assert.equal(p.hatFitStore.read(HAT).offsetY, 0.03);
  assert.equal(p.fitStore.read(EYE), null, 'the cap save must not create a glasses record');

  p.onWornChip({ currentTarget: { dataset: { id: EYE } } });
  assert.equal(p.data.pairActive, 'eye');
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.07 }));
  p.saveFit();
  assert.equal(p.fitStore.read(EYE).offsetX, 0.07);
  assert.equal(p.hatFitStore.read(HAT).offsetY, 0.03, 'the glasses save must not rewrite the cap record');
});

test('a saved value is what the next mount starts from', () => {
  const storage = {};
  const first = page(storage);
  first.p.applyFit(Object.assign({}, first.p.data.fit, { offsetZ: 0.09, scale: 1.06 }));
  first.p.saveFit();
  assert.equal(first.p.fitStore.read(EYE).offsetZ, 0.09);

  const second = page(storage);
  second.p.select(EYE);
  assert.equal(second.p.data.fit.offsetZ, 0.09);
  assert.equal(second.p.data.fit.scale, 1.06);
});

test('switching between two eyewear items keeps each one\'s own fit', () => {
  const { p } = page();
  p.select(EYE);
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.1 }));
  assert.equal(p.data.fit.offsetX, 0.1);
  p.select('khronos-metal');
  assert.equal(p.data.fit.offsetX, 0, 'the next item starts from its own default');
  p.select(EYE);
  assert.equal(p.data.fit.offsetX, 0.1, 'coming back restores the tuned value');
});

test('an unsaved tweak on one item never leaks into another', () => {
  const { p } = page();
  p.select(EYE);
  p.applyFit(Object.assign({}, p.data.fit, { scale: 1.15 }));
  p.select('khronos-metal');
  assert.equal(p.data.fit.scale, 1, 'the neighbour must not inherit 1.15');
  p.saveFit();
  assert.equal(p.fitStore.read('khronos-metal'), null, 'an untouched item has nothing to save');
  assert.equal(p.fitStore.read(EYE), null, 'the untouched item was never written');
});

test('the developer gain knob steps, clamps, and never touches the saved fit', () => {
  const { p } = page();
  p.select(EYE);
  p.nudgePitchGain({ currentTarget: { dataset: { step: 0.02 } } });
  assert.equal(p.data.devPitchGain, 0.02);
  assert.equal(p.data.devPitchGainText, '+0.02');
  p.nudgePitchGain({ currentTarget: { dataset: { step: 10 } } });
  assert.equal(p.data.devPitchGain, 1.2, 'clamped to +1.2');
  p.nudgePitchGain({ currentTarget: { dataset: { step: -10 } } });
  assert.equal(p.data.devPitchGain, -1.2, 'clamped to -1.2');
  assert.equal(p.fitStore.read(EYE), null, 'tuning gain is not a save');
});

test('every shelf item carries a coverage level, and headwear is never "light"', () => {
  const ps = require('../miniprogram/packageTryon3d/logic/patient-session');
  let st = ps.setCategory(ps.create(), 'headwear');
  const hats = ps.pageView(st).shelf;
  assert.ok(hats.length >= 10);
  for (const item of hats) {
    assert.ok(['light', 'medium', 'full'].includes(item.coverage), item.id);
    assert.ok(item.coverageLabel, item.id + ' 缺少中文标签');
  }
  const visor = hats.find(h => h.id === 'lavender-visor');
  assert.equal(visor.coverage, 'medium', '空顶帽只遮一条，不该算全遮盖');
  const cap = hats.find(h => h.id === 'baseball-dark');
  assert.equal(cap.coverage, 'full');
});

test('eyewear is always light coverage; unknown ids fall back by category', () => {
  const ps = require('../miniprogram/packageTryon3d/logic/patient-session');
  const glasses = ps.pageView(ps.setCategory(ps.create(), 'eyewear')).shelf;
  for (const g of glasses) assert.equal(g.coverage, 'light', g.id);
  assert.equal(ps.coverageOf({ id: 'brand-new-hat', category: 'headwear' }), 'full');
  assert.equal(ps.coverageOf({ id: 'brand-new-glasses', category: 'eyewear' }), 'light');
});

test('the shelf can be filtered by how much it covers', () => {
  const ps = require('../miniprogram/packageTryon3d/logic/patient-session');
  let st = ps.setCategory(ps.create(), 'headwear');
  assert.equal(ps.pageView(st).shelf.length, 11, '全部时 11 件');
  st = ps.setCoverage(st, 'full');
  const full = ps.pageView(st).shelf;
  assert.equal(full.length, 7);
  assert.ok(full.every(x => x.coverage === 'full'));
  st = ps.setCoverage(st, 'medium');
  assert.equal(ps.pageView(st).shelf.length, 4);
  st = ps.setCoverage(st, 'light');
  assert.equal(ps.pageView(st).shelf.length, 0, '头饰里没有轻遮盖');
  st = ps.setCoverage(st, '不存在的值');
  assert.equal(st.coverage, 'all', '非法值退回全部');
  const filters = ps.pageView(st).coverageFilters;
  assert.deepEqual(filters.map(f => f.id), ['all', 'full', 'medium', 'light']);
  assert.equal(filters[0].on, true);
});

test('switching category resets the coverage filter', () => {
  const ps = require('../miniprogram/packageTryon3d/logic/patient-session');
  let st = ps.setCategory(ps.create(), 'headwear');
  st = ps.setCoverage(st, 'full');
  st = ps.setCategory(st, 'eyewear');
  assert.equal(st.coverage, 'all', '换品类要回到全部');
});

test('discard returns to the last saved fit', () => {
  const { p } = page();
  p.select(EYE);
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.08 }));
  p.saveFit();
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.2, scale: 1.12 }));
  assert.equal(p.fitDirty(), true);
  p.discardFit();
  assert.equal(p.data.fit.offsetX, 0.08, 'back to the stored value');
  assert.equal(p.data.fit.scale, 1);
  assert.equal(p.fitDirty(), false);
});

test('discard with nothing stored falls back to the factory fit', () => {
  const { p } = page();
  p.select(EYE);
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.3 }));
  p.discardFit();
  assert.equal(p.data.fit.offsetX, 0);
  assert.equal(p.fitStore.read(EYE), null, 'discard must never write');
});

test('saving again without changes does not touch storage', () => {
  const { p } = page();
  p.select(EYE);
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.05 }));
  p.saveFit();
  const stored = p.fitStore.read(EYE);
  p.saveFit();
  assert.deepEqual(p.fitStore.read(EYE), stored);
  assert.equal(p.data.fitDirty, false);
});

test('the save button tracks the SKU you switched to, not the one you left', () => {
  const { p } = page();
  p.select(EYE);
  p.applyFit(Object.assign({}, p.data.fit, { offsetX: 0.09 }));
  assert.equal(p.data.fitDirty, true);
  p.select('khronos-metal');
  assert.equal(p.data.fitDirty, false, 'a fresh item starts clean even after tuning the previous one');
});
