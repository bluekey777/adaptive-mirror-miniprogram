const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');

const R = path.resolve(__dirname, '..');
const file = path.join(R, 'miniprogram/packageTryon3d/pages/live-ar/live-ar.js');
const wxmlPath = path.join(R, 'miniprogram/packageTryon3d/pages/live-ar/live-ar.wxml');
const wxssPath = path.join(R, 'miniprogram/packageTryon3d/pages/live-ar/live-ar.wxss');
const gesture = require('../miniprogram/packageTryon3d/lib/tryon-gesture');

function page() {
  let definition;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    require: createRequire(file),
    Page: value => { definition = value; },
    wx: {
      authorize(o) { o.success(); },
      getWindowInfo() { return { windowWidth: 375, pixelRatio: 2, windowHeight: 667 }; },
      getStorageSync() {},
      setStorageSync() {},
      setNavigationBarColor() {},
      showToast() {}
    }
  });
  const p = {
    ...definition,
    data: structuredClone(definition.data),
    setData(v) { Object.assign(this.data, v); },
    selectComponent() { return null }
  };
  return p;
}

function finger(x, y) {
  return { clientX: x, clientY: y };
}

test('try-on shell drops the fine-tune drawer and keeps a short size bar', () => {
  const wxml = fs.readFileSync(wxmlPath, 'utf8');
  const wxss = fs.readFileSync(wxssPath, 'utf8');
  assert.doesNotMatch(wxml, /drawer-title">微调|bindtap="onTune"|在这里拖动/);
  assert.equal((wxml.match(/class="db-drawer/g) || []).length, 1);
  assert.match(wxml, /drawer-title">更换素材/);
  assert.match(wxml, /class="tune-bar"/);
  assert.match(wxml, /data-step="-0\.02" bindtap="nudgeScale"/);
  assert.match(wxml, /data-step="0\.02" bindtap="nudgeScale"/);
  assert.match(wxml, /min="80" max="120"/);
  assert.match(wxml, /activeColor="#235B9A"/);
  assert.match(wxml, /精确位置/);
  assert.match(wxml, /wx:if="\{\{preciseOpen\}\}"/);
  assert.doesNotMatch(wxml, /cover-view/);
  assert.match(wxml, /<view[^>]*class="gesture-layer"/);
  assert.match(wxml, /catchtouchstart="onGestureStart"/);
  assert.match(wxml, /catchtouchmove="onGestureMove"/);
  assert.match(fs.readFileSync(file, 'utf8'), /scene\.event\.add\(name/);
  for (const rel of [
    'miniprogram/packageTryon3d/components/verified-eyewear/definition.js',
    'miniprogram/packageTryon3d/components/verified-eyewear/index.wxml',
    'miniprogram/packageTryon3d/components/verified-headwear/definition.js',
    'miniprogram/packageTryon3d/components/verified-headwear/index.wxml',
    'miniprogram/packageTryon3d/components/verified-pair/definition.js'
  ]) assert.doesNotMatch(fs.readFileSync(path.join(R, rel), 'utf8'), /touchstart|cover-view/);
  assert.match(wxss, /height:14vh/);
  const wear = wxml.slice(wxml.indexOf('正在试戴'), wxml.indexOf('比较搭配效果'));
  assert.match(wear, /onWornChip/);
  assert.match(wear, /更换素材/);
  assert.doesNotMatch(wear, /db-drawer/);
  assert.match(wxml, /verified-eyewear wx:if="\{\{verifiedEye && !inspect\}\}"/);
  assert.match(wxml, /verified-headwear wx:if="\{\{verifiedHeadwear && !inspect\}\}"/);
  const eyeScene = fs.readFileSync(path.join(R, 'miniprogram/packageTryon3d/components/verified-eyewear/index.wxml'), 'utf8');
  assert.match(eyeScene, /pose3d:true/);
  assert.match(eyeScene, /official-face/);
  assert.match(wxml, /颜色/);
  assert.match(wxml, /角度/);
  assert.doesNotMatch(wxml + wxss, /祛疤|变美|治疗效果|外观打分/);
});

test('one-finger drag translates and two-finger pinch only scales inside 80–120%', () => {
  const fit = { offsetX: 0.1, offsetY: -0.05, scale: 1, rotation: 12 };
  const drag = gesture.begin([finger(0, 0)], fit);
  const moved = gesture.step(drag, [finger(100, 50)]);
  assert.equal(moved.action, 'apply');
  assert.equal(moved.fit.scale, 1);
  assert.ok(Math.abs(moved.fit.offsetX - (0.1 + 100 * gesture.DRAG_PER_PX)) < 1e-9);
  assert.ok(Math.abs(moved.fit.offsetY - (-0.05 + 50 * gesture.DRAG_PER_PX)) < 1e-9);
  assert.equal(moved.fit.rotation, undefined);

  const pinch = gesture.begin([finger(0, 0), finger(100, 0)], fit);
  const wider = gesture.step(pinch, [finger(-10, 0), finger(110, 0)]);
  assert.equal(wider.action, 'apply');
  assert.equal(wider.fit.offsetX, 0.1);
  assert.equal(wider.fit.offsetY, -0.05);
  assert.equal(wider.fit.scale, 1.2);

  const huge = gesture.step(pinch, [finger(0, 0), finger(400, 0)]);
  assert.equal(huge.fit.scale, gesture.SCALE_MAX);
  const tiny = gesture.begin([finger(0, 0), finger(100, 0)], { offsetX: 0, offsetY: 0, scale: 0.9 });
  assert.equal(gesture.step(tiny, [finger(0, 0), finger(20, 0)]).fit.scale, gesture.SCALE_MIN);
  assert.equal(gesture.step(drag, [finger(0, 0), finger(80, 0)]).action, 'rebuild');
  assert.equal(gesture.clampScale(1.11), 1.11);
  assert.equal(gesture.clampScale(1.234), 1.2);
  assert.equal(gesture.clampScale(2), 1.2);
});

test('size controls and camera gestures work before any fine-tune tap and keep verified mounts', () => {
  const p = page();
  p.onLoad({});
  assert.equal(p.data.preciseOpen, false);
  assert.equal(p.data.tuneOpen, false);
  assert.equal(p.data.phase, 'try');
  assert.equal(p.data.scalePercent, 100);
  assert.equal(p.data.eyewearAuthoring.scale, 0.008964);
  assert.deepEqual(p.data.eyewearAuthoring.anchor, [0, 0.49, 1.43]);
  assert.deepEqual(p.data.eyewearAuthoring.rotation, [0, 0, 0]);

  p.nudgeScale({ currentTarget: { dataset: { step: '0.02' } } });
  assert.equal(p.data.fit.scale, 1.02);
  assert.equal(p.data.scalePercent, 102);
  assert.equal(p.data.fit.rotation, 0);
  p.nudgeScale({ currentTarget: { dataset: { step: '-1' } } });
  assert.equal(p.data.fit.scale, 0.8);
  p.onScale({ detail: { value: 108 } });
  assert.equal(p.data.fit.scale, 1.08);
  assert.equal(p.data.nativeFit.scale, 1.08);
  assert.equal(p.data.eyewearAuthoring.scale, 0.008964);

  p.setData({ mounted: true });
  assert.equal(p.gestureReady(), true);
  p.onGestureStart({ touches: [finger(0, 0)] });
  p.onGestureMove({ touches: [finger(100, -50)] });
  assert.equal(p.data.fit.offsetX, 0.12);
  assert.equal(p.data.fit.offsetY, -0.06);
  assert.equal(p.data.nativeFit.y, 0.06);
  assert.equal(p.data.fit.rotation, 0);
  assert.equal(p.data.fit.pitchOffset, 0);
  p.onGestureMove({ touches: [finger(5000, 0)] });
  assert.equal(p.data.fit.offsetX, 0.3);

  p.onGestureStart({ touches: [finger(0, 0), finger(100, 0)] });
  p.onGestureMove({ touches: [finger(0, 0), finger(110, 0)] });
  assert.equal(p.data.fit.scale, 1.19);
  assert.equal(p.data.eyewearAuthoring.rotation[0], 0);
  assert.equal(p.data.eyewearAuthoring.scale, 0.008964);

  p.onCombo();
  p.choose({ currentTarget: { dataset: { id: 'baseball-dark' } } });
  assert.equal(p.data.pair, true);
  assert.equal(p.data.pairEyeAuthoring.scale, 0.008964);
  assert.deepEqual(p.data.pairEyeAuthoring.anchor, [0, 0.49, 1.43]);
  assert.equal(p.data.pairHatAuthoring.scale, 2.64);
  assert.deepEqual(p.data.pairHatAuthoring.anchor, [0, 0.88, 0.12]);
  assert.deepEqual(p.data.pairHatAuthoring.rotation, [0, 0, 0]);
  const hat = p.data.wornChips.find(chip => chip.id === 'baseball-dark');
  const eye = p.data.wornChips.find(chip => chip.id === 'jeeliz-rectangle');
  assert.equal(hat.short, '帽子');
  assert.equal(eye.short, '眼镜');
  assert.equal(hat.on, true);
  const hatScale = p.data.pairHatFit.scale;
  p.onWornChip({ currentTarget: { dataset: { id: 'jeeliz-rectangle' } } });
  assert.equal(p.data.pairActive, 'eye');
  p.nudgeScale({ currentTarget: { dataset: { step: '0.04' } } });
  assert.equal(p.data.pairEyeFit.scale, 1.2);
  assert.equal(p.data.pairHatFit.scale, hatScale);
  assert.equal(p.data.pairHatAuthoring.scale, 2.64);

  p.togglePrecise();
  assert.equal(p.data.preciseOpen, true);
  p.toCompare();
  assert.equal(p.data.phase, 'compare');
  assert.equal(p.data.preciseOpen, false);
  assert.equal(p.gestureReady(), false);
});

test('xr-scene touch events move and scale when the overlay view receives nothing', () => {
  const p = page();
  p.onLoad({});
  p.setData({ mounted: true });
  const added = [];
  const removed = [];
  const scene = {
    event: {
      add(name, fn) { added.push([name, fn]); },
      remove(name, fn) { removed.push([name, fn]); }
    }
  };
  p.selectComponent = () => ({ scene });
  p.onStatus({ detail: { arReady: true, modelLoaded: true, trackerActive: true } });
  assert.deepEqual(added.map(item => item[0]).sort(), ['touchcancel', 'touchend', 'touchmove', 'touchstart']);
  const handler = (name) => added.find(item => item[0] === name)[1];
  handler('touchstart')({ touches: [{ x: 0, y: 0 }, { x: 100, y: 0 }] });
  handler('touchmove')({ touches: [{ x: 0, y: 0 }, { x: 110, y: 0 }] });
  assert.equal(p.data.fit.scale, 1.1);
  assert.equal(p.data.fit.offsetX, 0);
  assert.equal(p.data.fit.rotation, 0);
  assert.equal(p.data.eyewearAuthoring.scale, 0.008964);
  assert.deepEqual(p.data.eyewearAuthoring.anchor, [0, 0.49, 1.43]);
  p.onGestureMove({ touches: [finger(400, 0)] });
  assert.equal(p.data.fit.offsetX, 0);
  assert.equal(p.data.fit.scale, 1.1);
  handler('touchend')({ touches: [] });
  p.onGestureStart({ touches: [finger(0, 0)] });
  p.onGestureMove({ touches: [finger(100, 0)] });
  assert.equal(p.data.fit.offsetX, 0.12);
  assert.equal(p.data.fit.scale, 1.1);
  p.stop();
  assert.equal(removed.length, 4);
});
