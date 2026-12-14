// 自动定标的换算逻辑。常数（ratio）等真机 landmarks 回来再填，这里只锁行为。
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const auto = require(path.resolve(__dirname, '../miniprogram/packageTryon3d/lib/auto-scale'));

test('a ratio plus a face width gives the world width the asset should have', () => {
  assert.equal(auto.ratioFrom({ measuredWorldWidth: 2.06, faceWidth: 1.2 }), 1.7167);
  assert.ok(Math.abs(auto.worldWidth(0.701, 2.936) - 2.0581) < 1e-3);
});

test('no measurement, no suggestion', () => {
  assert.equal(auto.suggest({ faceWidth: 0, modelWidth: 0.7, scale: 2.9, ratio: 1.7 }), null);
  assert.equal(auto.suggest({ faceWidth: 1.2, modelWidth: 0, scale: 2.9, ratio: 1.7 }), null);
  assert.equal(auto.suggest({ faceWidth: 1.2, modelWidth: 0.7, scale: 2.9, ratio: null }), null);
  assert.equal(auto.ratioFrom({ measuredWorldWidth: 0, faceWidth: 1.2 }), null);
});

test('a small deviation is ignored so the model does not jitter', () => {
  const scale = 2.9;
  const current = auto.worldWidth(0.7, scale);            // 2.03
  const ratio = (current * 1.02) / 1.2;                   // 只差 2%
  const out = auto.suggest({ faceWidth: 1.2, modelWidth: 0.7, scale, ratio });
  assert.equal(out.changed, false);
  assert.equal(out.scale, scale);
  assert.equal(out.reason, 'within-tolerance');
});

test('a real deviation moves the scale, but never more than 15% at a time', () => {
  const scale = 2.9;
  const ratio = 3;                                        // 远大于当前世界宽
  const out = auto.suggest({ faceWidth: 1.2, modelWidth: 0.7, scale, ratio });
  assert.equal(out.changed, true);
  assert.equal(out.reason, 'enlarge');
  assert.ok(out.scale <= scale * 1.15 + 1e-9, 'clamped up to +15%');
  assert.ok(out.scale > scale, 'still moves toward the target');
});

test('shrinking clamps the same way', () => {
  const scale = 2.9;
  const out = auto.suggest({ faceWidth: 0.2, modelWidth: 0.7, scale, ratio: 1.7 });
  assert.equal(out.changed, true);
  assert.equal(out.reason, 'shrink');
  assert.ok(out.scale >= scale * 0.85 - 1e-9);
});

test('a face width that already matches leaves the scale alone', () => {
  const scale = 2.9, modelWidth = 0.7, ratio = 1.7;
  const faceWidth = auto.worldWidth(modelWidth, scale) / ratio;
  const out = auto.suggest({ faceWidth, modelWidth, scale, ratio });
  assert.equal(out.changed, false);
});
