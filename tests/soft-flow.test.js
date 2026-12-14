const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { mock } = require('node:test');
const flow = require('../miniprogram/packageTryon3d/logic/soft-flow');

test('soft switch leaves, prepares on the opposite side, then enters', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const phases = [];
  let applied = null;
  const motion = flow.createController({ onPhase: (name) => phases.push(name) });
  assert.equal(motion.start('forward', (prep) => { applied = prep; }), true);
  assert.equal(motion.start('back', () => {}), false);
  assert.equal(phases[0], 'flow-leave-forward');
  assert.equal(applied, null);
  mock.timers.tick(flow.LEAVE_MS);
  assert.equal(applied, 'flow-prep-forward');
  mock.timers.tick(flow.PREP_MS);
  assert.equal(phases.at(-1), 'flow-enter');
  assert.equal(motion.locked(), true);
  mock.timers.tick(flow.ENTER_MS);
  assert.equal(motion.locked(), false);
  assert.equal(phases.at(-1), '');
  assert.equal(flow.LEAVE_MS + flow.ENTER_MS, 310);
  assert.equal(flow.direction(4, 2), 'back');
  assert.equal(flow.direction(2, 4), 'forward');
  motion.dispose();
  mock.timers.reset();
});

test('home nav uses one controller, blocks re-entry, and keeps the browse selection', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const homeFile = path.join(__dirname, '../miniprogram/packageTryon3d/pages/home/home.js');
  const liveFile = path.join(__dirname, '../miniprogram/packageTryon3d/pages/live-ar/live-ar.js');
  let definition;
  vm.runInNewContext(fs.readFileSync(homeFile, 'utf8'), {
    require: createRequire(homeFile),
    Page: (page) => { definition = page; },
    setTimeout,
    clearTimeout,
    wx: {
      getStorageSync() { return ''; },
      setStorageSync() {},
      setNavigationBarColor() {},
      showToast() {},
      navigateTo() {},
      navigateBack() {},
      reLaunch() {}
    }
  });
  const p = {
    ...definition,
    data: structuredClone(definition.data),
    setData(v) { Object.assign(this.data, v); }
  };
  p.onLoad({});
  assert.equal(p.data.step, 'concern');
  assert.match(fs.readFileSync(homeFile.replace(/home\.js$/, 'home.wxml'), 'utf8'), /class="flow-body \{\{flowClass\}\}"/);
  assert.equal((fs.readFileSync(homeFile.replace(/home\.js$/, 'home.wxml'), 'utf8').match(/class="brand-row"/g) || []).length, 1);
  p.toPrefer();
  assert.equal(p.data.step, 'concern');
  assert.equal(p.data.flowClass, 'flow-leave-forward');
  assert.equal(p.data.segs.filter(item => item.fill).length, 3);
  p.toBrowse();
  assert.equal(p.data.step, 'concern');
  mock.timers.tick(flow.LEAVE_MS);
  assert.equal(p.data.step, 'prefer');
  assert.equal(p.data.flowClass, 'flow-prep-forward');
  mock.timers.tick(flow.PREP_MS);
  assert.equal(p.data.flowClass, 'flow-enter');
  mock.timers.tick(flow.ENTER_MS);
  assert.equal(p.data.flowClass, '');
  assert.equal(p.motion.locked(), false);
  p.back();
  assert.equal(p.data.flowClass, 'flow-leave-back');
  mock.timers.tick(flow.LEAVE_MS);
  assert.equal(p.data.step, 'concern');
  assert.equal(p.data.flowClass, 'flow-prep-back');
  p.onUnload();
  mock.timers.tick(flow.PREP_MS + flow.ENTER_MS);
  assert.equal(p.data.step, 'concern');
  assert.equal(p.data.flowClass, 'flow-prep-back');

  let live;
  vm.runInNewContext(fs.readFileSync(liveFile, 'utf8'), {
    require: createRequire(liveFile),
    Page: (page) => { live = page; },
    setTimeout,
    clearTimeout,
    wx: {
      authorize(o) { o.success(); },
      getWindowInfo() { return { windowWidth: 375, pixelRatio: 2, windowHeight: 667 }; },
      getStorageSync() {},
      setStorageSync() {},
      setNavigationBarColor() {},
      showToast() {},
      navigateBack() {},
      reLaunch() {},
      redirectTo() {}
    }
  });
  const ar = {
    ...live,
    data: structuredClone(live.data),
    setData(v) { Object.assign(this.data, v); },
    selectComponent() { return null }
  };
  ar.onLoad({});
  ar.setData({ mounted: true, showPrep: true, width: 180, height: 320, verifiedHeadwear: true });
  const before = { width: ar.data.width, height: ar.data.height, mounted: ar.data.mounted };
  ar.onStatus({ detail: { arReady: true, modelLoaded: true, trackerActive: false } });
  assert.equal(ar.data.ready, true);
  // 就绪后占位层立刻卸载，不留残影
  assert.equal(ar.data.showPrep, false);
  assert.equal(ar.data.mounted, true);
  // 追踪短暂掉线不立刻喊"请把脸放中间"：先保持可见，持续 900ms 才提示
  assert.equal(ar.data.faceVisible, true);
  ar._faceMissSince = Date.now() - 1000;   // 模拟已经掉线超过 900ms
  ar.onStatus({ detail: { arReady: true, modelLoaded: true, trackerActive: false } });
  assert.equal(ar.data.faceVisible, false);
  assert.equal(ar.data.status, '请把脸放在画面中间');
  ar.onStatus({ detail: { arReady: true, modelLoaded: true, trackerActive: true } });
  assert.equal(ar.data.faceVisible, true, '恢复跟踪后立刻清掉提示');
  assert.equal(ar.data.width, before.width);
  assert.equal(ar.data.height, before.height);
  ar.toCompare();
  assert.equal(ar.data.phase, 'compare');
  assert.equal(ar.data.mounted, before.mounted);
  ar.toFinish();
  assert.equal(ar.data.phase, 'save');
  assert.equal(ar.data.saveOpen, true);
  assert.equal(ar.data.mounted, true);
  assert.equal(ar.data.height, before.height);
  ar.look = Object.assign({}, ar.look, { worn: [] });
  ar.confirmSave();
  assert.equal(ar.data.phase, 'save');
  assert.equal(ar.data.saveOpen, true);
  assert.equal(ar.data.saveOk, false);
  ar.onFailure({ detail: { message: '相机没有打开', code: 'CAMERA' } });
  assert.equal(ar.data.error, 'CAMERA');
  assert.equal(ar.data.showPrep, true);
  assert.match(ar.data.status, /相机没有打开/);
  mock.timers.reset();
});
