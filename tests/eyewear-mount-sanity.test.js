// 5 件眼镜的挂载自查：量级接错（比如把 khronos 的 13 抄给别的款）必须立刻红。
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const R = path.resolve(__dirname, '..'), P = rel => path.join(R, 'miniprogram/packageTryon3d', rel);
const { ITEMS, get } = require(P('data/catalog'));
const fit = require(P('lib/native-eyewear/fit'));

const MIN_WORLD = 1.8, MAX_WORLD = 2.6;
const SHARED_ANCHOR = [0, 0.65, 1.25];
const TESTED_ANCHOR = [0, 0.65, 1.43];

function modelWidth(item) {
  const file = path.join(R, 'miniprogram', item.assetPath.replace(/^\//, ''));
  const bytes = fs.readFileSync(file);
  const doc = bytes.toString('ascii', 0, 4) === 'glTF'
    ? JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
    : JSON.parse(bytes.toString('utf8'));
  let min = Infinity, max = -Infinity;
  for (const mesh of doc.meshes) for (const prim of mesh.primitives) {
    const accessor = doc.accessors[prim.attributes.POSITION];
    min = Math.min(min, accessor.min[0]);
    max = Math.max(max, accessor.max[0]);
  }
  return max - min;
}

const glasses = ITEMS.filter(item => item.category === 'eyewear');

test('every eyewear item mounts at a plausible world width', () => {
  assert.equal(glasses.length, 8, '眼镜件数不对: ' + glasses.length);
  for (const item of glasses) {
    const spec = fit.authoring(item);
    const placed = fit.transform({}, spec);
    assert.ok(Number.isFinite(placed.scale) && placed.scale > 0, item.name + ' 缩放非法');
    for (const value of placed.anchor.concat(placed.pivot)) {
      assert.ok(Number.isFinite(value), item.name + ' 挂点/枢轴出现非法值');
    }
    assert.ok(Math.max(...placed.pivot.map(Math.abs)) < 60, item.name + ' 枢轴量级不对: ' + placed.pivot);
    const width = modelWidth(item) * placed.scale;
    assert.ok(width > MIN_WORLD && width < MAX_WORLD,
      `${item.name} 世界宽 ${width.toFixed(2)} 超出 ${MIN_WORLD}–${MAX_WORLD}`);
  }
});

test('every eyewear item shares the verified depth and its own bridge height', () => {
  // 前后统一 1.43（真机验过的修正）；Y 各自不同，是为了让镜梁落在同一高度
  const EXPECTED_Y = {
    'jeeliz-rectangle': 0.49, 'jeeliz-haze': 0.49, 'jeeliz-champagne': 0.49, 'jeeliz-amber': 0.49,
    'khronos-metal': 0.395, 'rose-gold-round': 0.534, 'charcoal-flat': 0.522, 'black-bold': 0.581,
  };
  for (const item of glasses) {
    const anchor = fit.authoring(item).anchor;
    assert.equal(anchor[0], 0, item.name + ' 左右应居中');
    assert.equal(anchor[2], 1.43, item.name + ' 前后应统一到已验证值');
    assert.equal(anchor[1], EXPECTED_Y[item.id], item.name + ' 镜梁高度基准变了');
  }
});

test('the plausible-width guard rejects a scale copied from another frame', () => {
  const item = get('rose-gold-round');
  const spec = fit.authoring(item);
  const copied = Object.assign({}, spec, { scale: 13 });   // khronos 的量级
  const width = modelWidth(item) * fit.transform({}, copied).scale;
  assert.ok(!(width > MIN_WORLD && width < MAX_WORLD), '抄错量级应当被判为不合理，实测 ' + width.toFixed(2));
});

test('a frame without a pivot profile is refused instead of mounted at zero', () => {
  assert.throws(() => fit.authoring({ id: 'x', normalizationProfile: { scale: 1 } }), /MISSING_EYEWEAR_PROFILE/);
});
