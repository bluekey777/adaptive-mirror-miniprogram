// 15 件头饰的挂载自查：参数接错行（比如把眼镜的 0.0083 抄给帽子）必须立刻红。
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const R = path.resolve(__dirname, '..'), P = rel => path.join(R, 'miniprogram/packageTryon3d', rel);
const { ITEMS, get } = require(P('data/catalog'));
const fit = require(P('lib/native-headwear/fit'));

const MIN_WORLD = 1.8, MAX_WORLD = 5.0;

function modelWidth(item) {
  const file = path.join(R, 'miniprogram', item.assetPath.replace(/^\//, ''));
  const b = fs.readFileSync(file);
  assert.equal(b.toString('ascii', 0, 4), 'glTF', item.name + ' 不是 GLB');
  const jsonLength = b.readUInt32LE(12);
  const doc = JSON.parse(b.toString('utf8', 20, 20 + jsonLength));
  let min = Infinity, max = -Infinity;
  for (const mesh of doc.meshes) for (const prim of mesh.primitives) {
    const accessor = doc.accessors[prim.attributes.POSITION];
    min = Math.min(min, accessor.min[0]);
    max = Math.max(max, accessor.max[0]);
  }
  return max - min;
}

const hats = ITEMS.filter(item => item.verifiedPath === 'verified-headwear');

test('every verified headwear item mounts at a plausible world width', () => {
  assert.ok(hats.length >= 11, '目录里的头饰件数不对: ' + hats.length);
  for (const item of hats) {
    if (!item.assetPath.endsWith('.glb')) continue;   // 非 GLB 的旧资产单独断言，见下一条
    const spec = fit.authoring(item);
    const placed = fit.transform({}, spec);
    assert.ok(Number.isFinite(placed.scale) && placed.scale > 0, item.name + ' 缩放非法');
    for (const value of placed.anchor.concat(placed.pivot)) {
      assert.ok(Number.isFinite(value), item.name + ' 挂点/枢轴出现非法值');
    }
    assert.ok(Math.max(...placed.pivot.map(Math.abs)) < 1.5, item.name + ' 枢轴量级不对: ' + placed.pivot);
    const width = modelWidth(item) * placed.scale;
    assert.ok(width > MIN_WORLD && width < MAX_WORLD,
      `${item.name} 世界宽 ${width.toFixed(2)} 超出 ${MIN_WORLD}–${MAX_WORLD}`);
  }
});

test('the plausible-width guard really rejects a copied eyewear scale', () => {
  const item = get('baseball-dark');
  const spec = fit.authoring(item);
  const copied = Object.assign({}, spec, { scale: 0.0083 });   // 眼镜的量级
  const width = modelWidth(item) * fit.transform({}, copied).scale;
  assert.ok(!(width > MIN_WORLD && width < MAX_WORLD), '抄错量级应当被判为不合理，实测 ' + width.toFixed(3));
});

test('every verified headwear item now ships as a self-contained GLB', () => {
  const legacy = hats.filter(item => !item.assetPath.endsWith('.glb')).map(item => item.id);
  assert.deepEqual(legacy, [], '占位的 glTF + 外置贴图资产应当已经清干净');
});
