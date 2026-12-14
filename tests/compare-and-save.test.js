// 第 5 项：显隐对比与本机存的闭环。
// 之前只有「保存会写一条记录、含两件」这一句断言；按住/轻点的时序、
// 重戴后两件的 fit 是否真的回来、删除与 20 条上限都没有覆盖。
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), { createRequire } = require('node:module');
const R = path.resolve(__dirname, '..');
const P = rel => path.join(R, 'miniprogram/packageTryon3d', rel);
const patient = require(P('logic/patient-session'));
const patientPath = require(path.join(R, 'miniprogram/lib/patient-path'));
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
  return { p, storage };
}

function pairLook(p) {
  p.look = patient.create();
  p.look = patient.toggleCombo(p.look);
  p.look = patient.wear(p.look, EYE);
  p.look = patient.wear(p.look, HAT);
  p.mountPair(p.look);
  p.setData({ mounted: true });
}

test('a tap latches the original frame, a second tap returns to the try-on', () => {
  const { p } = page();
  p.look = patient.create();
  p.setData({ mounted: true, phase: 'try' });

  p.onCompareStart();
  assert.equal(p.data.showOriginal, true, 'pressing shows the camera frame immediately');
  p._compareDownAt = Date.now() - 100;
  p.onCompareEnd();
  assert.equal(p.data.showOriginal, true, 'a short tap latches');
  assert.equal(p.look.compareLatch, true);

  p.onCompareStart();
  p._compareDownAt = Date.now() - 100;
  p.onCompareEnd();
  assert.equal(p.data.showOriginal, false, 'tapping again releases the latch');
  assert.equal(p.look.compareLatch, false);
});

test('a long press only holds while the finger is down', () => {
  const { p } = page();
  p.look = patient.create();
  p.setData({ mounted: true, phase: 'try' });

  p.onCompareStart();
  p._compareDownAt = Date.now() - 400;
  p.onCompareEnd();
  assert.equal(p.data.showOriginal, false, 'releasing after a hold returns to the try-on');
  assert.equal(p.look.compareLatch, false, 'a hold must not latch');
});

test('leaving the page drops the latch so the next visit starts on the try-on', () => {
  const { p } = page();
  p.look = patient.create();
  p.setData({ mounted: true, phase: 'try' });
  p.onCompareStart();
  p._compareDownAt = Date.now() - 100;
  p.onCompareEnd();
  assert.equal(p.data.showOriginal, true);
  p.stop();
  assert.equal(p.data.showOriginal, false);
  assert.equal(p.look.compareLatch, false);
});

test('a saved pair comes back with both SKU fits, not just the item ids', () => {
  const storage = {};
  const first = page(storage);
  pairLook(first.p);
  first.p.applyFit(Object.assign({}, first.p.data.fit, { offsetY: 0.06, scale: 1.05 }));
  assert.equal(first.p.data.pairActive, 'hat');
  first.p.confirmSave();
  const saved = storage[patientPath.SAVED_LOOKS_KEY];
  assert.equal(saved.length, 1);
  assert.equal(saved[0].items.length, 2);

  const second = page(storage);
  assert.equal(second.p.data.looks.length, 1);
  second.p.onApplySaved({ currentTarget: { dataset: { id: saved[0].id } } });
  assert.equal(second.p.data.pair, true, 'restoring a two-item look must mount the pair');
  assert.equal(second.p.look.worn.length, 2);
  const hat = second.p.data.pairHatFit;
  assert.equal(hat.y, -0.06, 'the cap residual must survive the round trip');
  assert.equal(hat.scale, 1.05);
  assert.ok(second.p.data.pairEyeFit.y === 0, 'the glasses must keep their own value');
});

test('compare copy is one language across the badge, the button and the panel', () => {
  const wxml = require('node:fs').readFileSync(path.join(R, 'miniprogram/packageTryon3d/pages/live-ar/live-ar.wxml'), 'utf8');
  assert.match(wxml, /\{\{showOriginal \? '原始画面'/, 'the badge follows the state');
  assert.match(wxml, /按住看原来 · 轻点锁定/);
  assert.match(wxml, /按住「看原来」看相机原画面；轻点可以锁定，再点一下解除。/);
  assert.doesNotMatch(wxml, /看原来，或返回试戴。按住画面上的/);
});

test('the save step states the record stays on this phone', () => {
  const { p } = page();
  p.look = patient.create();
  p.setData({ mounted: true });
  p.confirmSave();
  assert.equal(p.data.savedHint, '已留在这台手机上');
  assert.equal(p.data.status, '已留在这台手机上');
});

test('the shelf shows thumbnails in a two-column grid, not a vertical list', () => {
  const wxml = require('node:fs').readFileSync(path.join(R, 'miniprogram/packageTryon3d/pages/live-ar/live-ar.wxml'), 'utf8');
  assert.match(wxml, /class="shelf-grid"/);
  assert.match(wxml, /class="shelf-thumb"/);
  assert.match(wxml, /src="\{\{item\.thumb\}\}"/);
  const view = patient.pageView(patient.wear(patient.create('eyewear'), EYE));
  const item = view.shelf.find(x => x.id === EYE);
  assert.equal(item.thumb, '/packageTryon3d/assets/material-thumbnails/' + EYE + '.png');
});

test('new look records carry a schema version, and v1 records still restore', () => {
  const storage = {};
  const first = page(storage);
  first.p.look = patient.create();
  first.p.setData({ mounted: true });
  first.p.confirmSave();
  const [record] = storage[patientPath.SAVED_LOOKS_KEY];
  assert.equal(record.v, 2, 'new records are versioned');

  const legacy = { id: '999', savedAt: 999, items: [{ id: EYE, name: '深灰方框', offsetX: 0.05, offsetY: 0, offsetZ: 0.02, scale: 1 }] };
  const second = page({ [patientPath.SAVED_LOOKS_KEY]: [legacy] });
  second.p.onApplySaved({ currentTarget: { dataset: { id: '999' } } });
  assert.equal(second.p.data.selected, EYE, 'a v1 record without a version still restores');
  assert.equal(second.p.data.fit.offsetX, 0.05);
});

test('deleting a saved look removes it from the device list', () => {
  const { p, storage } = page();
  p.look = patient.create();
  p.setData({ mounted: true });
  p.confirmSave();
  const [record] = storage[patientPath.SAVED_LOOKS_KEY];
  assert.ok(record);
  p.setData({ looks: storage[patientPath.SAVED_LOOKS_KEY] });
  p.onDeleteSaved({ currentTarget: { dataset: { id: record.id } } });
  assert.equal(storage[patientPath.SAVED_LOOKS_KEY].length, 0);
  assert.equal(p.data.looks.length, 0);
});

test('the device list keeps the newest twenty looks', () => {
  const seeded = Array.from({ length: 20 }, (_, i) => ({ id: String(2000 - i), savedAt: 2000 - i, items: [{ id: EYE, name: '深灰方框', offsetX: 0, offsetY: 0, offsetZ: 0, scale: 1 }] }));
  const storage = { [patientPath.SAVED_LOOKS_KEY]: seeded };
  const newestBefore = seeded[0].id, oldest = seeded[seeded.length - 1].id;
  const { p } = page(storage);
  p.look = patient.create();
  p.setData({ mounted: true });
  p.confirmSave();
  const list = storage[patientPath.SAVED_LOOKS_KEY];
  assert.equal(list.length, 20, 'the list is capped at twenty');
  assert.ok(list[0].id !== newestBefore, 'the newest look is first');
  assert.equal(list[1].id, newestBefore, 'older looks keep their order behind it');
  assert.ok(!list.some(entry => entry.id === oldest), 'the oldest look falls off');
});
