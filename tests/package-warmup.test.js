// 首屏挂载后把其余素材包预热掉，换素材时不再等这几秒。
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), { createRequire } = require('node:module');
const R = path.resolve(__dirname, '..');
const file = path.join(R, 'miniprogram/packageTryon3d/pages/live-ar/live-ar.js');

function page(calls, { throwOnLoad = false } = {}) {
  const actual = createRequire(file);
  const req = id => actual(id);
  req.async = id => {
    calls.push(id);
    if (throwOnLoad) throw Error('boom');
    return Promise.resolve({});
  };
  let definition;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    require: req, Page: d => { definition = d; },
    wx: {
      getStorageSync() {}, setStorageSync() {}, removeStorageSync() {},
      getWindowInfo: () => ({ windowWidth: 375, pixelRatio: 2, windowHeight: 667 }),
      authorize: o => o.success(), showToast() {}, setNavigationBarColor() {}, navigateBack() {}, reLaunch() {},
    },
    setTimeout, clearTimeout, console,
  });
  return Object.assign({}, definition, {
    data: structuredClone(definition.data),
    setData(patch, cb) { Object.assign(this.data, patch); if (cb) cb(); },
    selectComponent() { return null; },
  });
}

test('the first mount warms every asset package exactly once', () => {
  const calls = [];
  const p = page(calls);
  p.warmPackages();
  assert.deepEqual(calls.map(c => c.split('/')[3]).sort(),
    ['packageHeadwearA', 'packageHeadwearB', 'packageTryonModels', 'packageTryonTextures']);
  p.warmPackages();
  assert.equal(calls.length, 4, 'warm-up must not repeat');
});

test('a failing warm-up is silent and never blocks the page', () => {
  const calls = [];
  const p = page(calls, { throwOnLoad: true });
  assert.doesNotThrow(() => p.warmPackages());
  assert.equal(calls.length, 4, 'every package is attempted once, and the throw never escapes');
});
