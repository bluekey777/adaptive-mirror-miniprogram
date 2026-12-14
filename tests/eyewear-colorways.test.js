// 颜色变体：同一份 GLB 换框色，包体零成本。
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const R = path.resolve(__dirname, '..'), P = rel => path.join(R, 'miniprogram/packageTryon3d', rel);
const { get, ITEMS } = require(P('data/catalog'));
const fit = require(P('lib/native-eyewear/fit'));
const thumbs = require(P('data/material-thumbnails'));

const BASE = 'jeeliz-rectangle';
const VARIANTS = ['jeeliz-haze', 'jeeliz-champagne', 'jeeliz-amber'];

test('colourways reuse the very same GLB, so they cost no package space', () => {
  const base = get(BASE);
  for (const id of VARIANTS) {
    const item = get(id);
    assert.ok(item, id + ' 不在目录里');
    assert.equal(item.assetPath, base.assetPath, id + ' 必须复用同一份文件');
    assert.equal(item.category, 'eyewear');
    assert.equal(item.availability, 'integrated-awaiting-phone-fit');
  }
  const eyewear = ITEMS.filter(i => i.category === 'eyewear');
  const files = new Set(eyewear.map(i => i.assetPath));
  assert.equal(files.size, 5, '八件眼镜仍应只对应五份文件（变体不新增文件）: ' + [...files].join(', '));
  assert.equal(eyewear.length, 8, '目录里现在应有八件眼镜');
  const jeelizFamily = eyewear.filter(i => i.assetPath.endsWith('jeeliz-rectangle.glb'));
  assert.equal(jeelizFamily.length, 4, '基准款 + 三个颜色变体共用一份 GLB');
});

test('each colourway carries its own frame tint and the base frame stays untinted', () => {
  assert.equal(fit.authoring(get(BASE)).frameTint, null, '基准款不该被染色');
  const tints = VARIANTS.map(id => fit.authoring(get(id)).frameTint);
  for (const t of tints) {
    assert.equal(t.length, 4);
    assert.ok(t.every(v => Number.isFinite(v) && v >= 0 && v <= 1), '颜色必须是 0–1 分量');
    assert.equal(t[3], 1, '框是不透明的');
  }
  assert.equal(new Set(tints.map(t => t.join(','))).size, VARIANTS.length, '三个颜色必须互不相同');
});

test('a colourway mounts exactly like the frame it copies', () => {
  const base = fit.transform({}, fit.authoring(get(BASE)));
  for (const id of VARIANTS) {
    const placed = fit.transform({}, fit.authoring(get(id)));
    assert.deepEqual(placed.anchor, base.anchor);
    assert.equal(placed.scale, base.scale);
    assert.deepEqual(placed.pivot, base.pivot);
    assert.deepEqual(placed.lenses, base.lenses);
  }
});

test('colourways keep the shared lens glass instead of inventing a tint', () => {
  for (const id of VARIANTS) {
    const spec = fit.authoring(get(id));
    assert.equal(spec.lensTint, null, '变体没有专属镜片色，应落到默认玻璃色');
    assert.deepEqual(spec.lenses, [1]);
  }
});

test('each colourway ships its own thumbnail so the shelf shows the colour', () => {
  const seen = new Set([thumbs[BASE]]);
  for (const id of VARIANTS) {
    const file = thumbs[id];
    assert.ok(file, id + ' 缺少缩略图');
    assert.ok(!seen.has(file), id + ' 不该和别的颜色共用同一张图');
    seen.add(file);
    assert.ok(fs.existsSync(path.join(R, 'miniprogram', file.replace(/^\//, ''))), file);
  }
});

test('a colourway may be selected end to end without touching the mount maths', () => {
  const state = require(P('logic/patient-session'));
  const worn = state.wear(state.create('eyewear'), 'jeeliz-champagne');
  assert.deepEqual(worn.worn.map(w => w.id), ['jeeliz-champagne']);
  const view = state.pageView(worn);
  const entry = view.shelf.find(x => x.id === 'jeeliz-champagne');
  assert.equal(entry.ready, true, '颜色变体必须立刻可试戴');
  assert.ok(entry.thumb);
});
