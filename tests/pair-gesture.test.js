// 叠戴下双指旋转只作用在当前选中的那件，另一件的角度不能跟着动。
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), { createRequire } = require('node:module');
const R = path.resolve(__dirname, '..'), P = rel => path.join(R, 'miniprogram/packageTryon3d', rel);
const patient = require(P('logic/patient-session'));
const EYE = 'jeeliz-rectangle', HAT = 'baseball-dark';

function page() {
  const storage = {};
  const file = P('pages/live-ar/live-ar.js');
  const wx = {
    getStorageSync: key => storage[key],
    setStorageSync: (key, value) => { storage[key] = value; },
    removeStorageSync: key => { delete storage[key]; },
    getWindowInfo: () => ({ windowWidth: 375, pixelRatio: 2, windowHeight: 667 }),
    authorize: opts => opts.success(),
    showToast() {}, setNavigationBarColor() {}, navigateBack() {}, reLaunch() {},
  };
  let definition;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), { require: createRequire(file), Page: d => { definition = d; }, wx, setTimeout, clearTimeout, console });
  const p = Object.assign({}, definition, {
    data: structuredClone(definition.data),
    setData(patch, cb) { Object.assign(this.data, patch); if (cb) cb(); },
    selectComponent() { return null; },
  });
  p.onLoad({});
  return p;
}

function pairUp(p) {
  p.look = patient.create();
  p.look = patient.toggleCombo(p.look);
  p.look = patient.wear(p.look, EYE);
  p.look = patient.wear(p.look, HAT);
  p.mountPair(p.look);
  p.setData({ mounted: true, phase: 'try' });
  assert.equal(p.data.pair, true);
}

const fingers = (x, y = 200) => ([
  { clientX: x, clientY: y, identifier: 1 },
  { clientX: x + 90, clientY: y, identifier: 2 },
]);

test('a two-finger drag in pair mode rotates only the active SKU', () => {
  const p = page();
  pairUp(p);
  assert.equal(p.data.pairActive, 'hat', 'the cap is active right after mounting');

  p.onGestureStart({ touches: fingers(120), type: 'touchstart' });
  p.onGestureMove({ touches: fingers(180), type: 'touchmove' });
  p.onGestureEnd({ touches: fingers(180), type: 'touchend' });

  assert.ok(Math.abs(p.data.fit.yawOffset - 21) < 0.6, 'cap yaw should be ~21°, got ' + p.data.fit.yawOffset);
  assert.ok(Math.abs(p.data.pairHatFit.yaw - p.data.fit.yawOffset) < 1e-6, 'active fit must reach the cap');
  const eye = p.data.fits[EYE] || {};
  assert.ok(!eye.yawOffset, 'the glasses must not pick up the cap rotation');
  assert.equal(p.data.pairEyeFit.yaw, undefined, 'glasses keep their own (unrotated) fit');
});

test('switching the active SKU moves the rotation onto the other item', () => {
  const p = page();
  pairUp(p);
  p.onWornChip({ currentTarget: { dataset: { id: EYE } } });
  assert.equal(p.data.pairActive, 'eye');

  p.onGestureStart({ touches: fingers(120), type: 'touchstart' });
  p.onGestureMove({ touches: fingers(180), type: 'touchmove' });
  p.onGestureEnd({ touches: fingers(180), type: 'touchend' });

  assert.ok(Math.abs(p.data.fit.yawOffset - 21) < 0.6);
  const hat = p.data.fits[HAT] || {};
  assert.ok(!hat.yawOffset, 'the cap must stay where it was');
});

test('rotating never touches the saved store until the user saves', () => {
  const p = page();
  pairUp(p);
  p.onGestureStart({ touches: fingers(120), type: 'touchstart' });
  p.onGestureMove({ touches: fingers(180), type: 'touchmove' });
  p.onGestureEnd({ touches: fingers(180), type: 'touchend' });
  assert.equal(p.hatFitStore.read(HAT), null, 'a gesture is not a confirmation');
});
