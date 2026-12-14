// 搭配卡：把本机保存的一条记录变成能带走、能复制的说明。
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), { createRequire } = require('node:module');
const R = path.resolve(__dirname, '..'), P = rel => path.join(R, 'miniprogram/packageTryon3d', rel);
const { buildCard } = require(P('logic/look-card'));
const patient = require(P('logic/patient-session'));
const EYE = 'jeeliz-rectangle', HAT = 'baseball-dark';

const record = {
  id: '1', v: 2, savedAt: new Date(2026, 9, 18, 18, 25).getTime(),
  items: [
    { id: EYE, name: '深灰矩形眼镜', offsetX: 0, offsetY: 0, offsetZ: 0.06, scale: 1 },
    { id: HAT, name: '深色棒球帽', offsetX: 0, offsetY: 0.02, offsetZ: 0, scale: 1.08 },
  ],
};

test('a pair record becomes one line per item plus a header', () => {
  const card = buildCard(record);
  assert.equal(card.label, '深灰矩形眼镜 + 深色棒球帽');
  assert.equal(card.savedAtText, '2026-10-18 18:25');
  assert.deepEqual(card.items.map(i => i.scale), ['100%', '108%']);
  assert.deepEqual(card.items.map(i => i.z), ['0.06', '0.00']);
  const lines = card.text.split('\n');
  assert.equal(lines[0], '搭配：深灰矩形眼镜 + 深色棒球帽');
  assert.equal(lines[1], '保存时间：2026-10-18 18:25');
  assert.ok(lines.includes('深灰矩形眼镜｜大小 100%｜左右 0.00 上下 0.00 前后 0.06'));
  assert.ok(lines[card.text.split('\n').length - 1] === '仅保存在本机 · 未上传');
});

test('items carry the shelf thumbnail, and an unknown id simply has none', () => {
  const card = buildCard({ savedAt: 0, items: [{ id: EYE }, { id: 'not-a-thing' }] });
  assert.equal(card.items[0].thumb, '/packageTryon3d/assets/material-thumbnails/' + EYE + '.png');
  assert.equal(card.items[1].thumb, '');
  assert.equal(card.items[1].name, 'not-a-thing', 'falls back to the id');
});

test('an empty or broken record produces no card', () => {
  assert.equal(buildCard(null), null);
  assert.equal(buildCard({}), null);
  assert.equal(buildCard({ items: [] }), null);
  assert.equal(buildCard({ items: [null] }), null);
});

test('a missing scale reads as 100%, not as NaN', () => {
  const card = buildCard({ items: [{ id: EYE, name: '框' }] });
  assert.equal(card.items[0].scale, '100%');
  assert.equal(card.items[0].x, '0.00');
});

function page(store) {
  const calls = { clipboard: [] };
  const wx = {
    getStorageSync: k => store[k],
    setStorageSync: (k, v) => { store[k] = v; },
    removeStorageSync: k => { delete store[k]; },
    getWindowInfo: () => ({ windowWidth: 375, pixelRatio: 2, windowHeight: 667 }),
    authorize: o => o.success(), showToast() {}, setNavigationBarColor() {}, navigateBack() {}, reLaunch() {},
    setClipboardData: o => { calls.clipboard.push(o.data); if (o.success) o.success(); },
  };
  const file = P('pages/live-ar/live-ar.js');
  let definition;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), { require: createRequire(file), Page: d => { definition = d; }, wx, setTimeout, clearTimeout, console });
  const p = Object.assign({}, definition, {
    data: structuredClone(definition.data),
    setData(patch, cb) { Object.assign(this.data, patch); if (cb) cb(); },
    selectComponent() { return null; },
  });
  return { p, calls };
}

test('the page opens a card for the tapped record and copies its text', () => {
  const { p, calls } = page({});
  p.data.looks = [record];
  p.showCard({ currentTarget: { dataset: { id: '1' } } });
  assert.equal(p.data.cardOpen, true);
  assert.equal(p.data.card.label, '深灰矩形眼镜 + 深色棒球帽');
  p.copyCard();
  assert.equal(calls.clipboard.length, 1);
  assert.match(calls.clipboard[0], /仅保存在本机 · 未上传/);
  p.closeCard();
  assert.equal(p.data.cardOpen, false);
  assert.equal(p.data.card, null);
});

test('a record that cannot be read shows a toast instead of an empty card', () => {
  const { p } = page({});
  p.data.looks = [{ id: 'x', items: [] }];
  p.showCard({ currentTarget: { dataset: { id: 'x' } } });
  assert.equal(p.data.cardOpen, false);
});

test('the card text mirrors what the app actually stored', () => {
  const state = patient.toggleCombo(patient.create('eyewear'));
  const worn = patient.wear(patient.wear(state, EYE), HAT);
  const built = patient.buildSaveRecord(worn, { [EYE]: { offsetZ: 0.06, scale: 1 }, [HAT]: { offsetY: 0.02, scale: 1.08 } }, record.savedAt);
  const card = buildCard(built);
  assert.equal(card.label, '深灰矩形眼镜 + 深色棒球帽');
  assert.ok(card.text.includes('深色棒球帽｜大小 108%'));
});
