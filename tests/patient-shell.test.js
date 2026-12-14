const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');

const R = path.resolve(__dirname, '..');
const file = path.join(R, 'miniprogram/packageTryon3d/pages/live-ar/live-ar.js');
const session = require('../miniprogram/packageTryon3d/logic/patient-session');
const patientPath = require('../miniprogram/lib/patient-path');

function page(storage) {
  const data = storage || {};
  let d;
  const wx = {
    authorize(o) { o.success(); },
    getWindowInfo() { return { windowWidth: 375, pixelRatio: 2 }; },
    getStorageSync: k => data[k],
    setStorageSync: (k, v) => { data[k] = v; },
    setNavigationBarColor() {},
    showToast() {},
    navigateBack() {},
    reLaunch() {}
  };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), { require: createRequire(file), Page: p => d = p, wx });
  const p = {
    ...d,
    data: structuredClone(d.data),
    setData(v, cb) { Object.assign(this.data, v); if (cb) cb(); },
    selectComponent() { return null }
  };
  return { p, data };
}

test('patient home opens try-on and hides the glasses test unless debug=1', () => {
  const w = fs.readFileSync(path.join(R, 'miniprogram/pages/index/index.wxml'), 'utf8');
  const js = fs.readFileSync(path.join(R, 'miniprogram/pages/index/index.js'), 'utf8');
  const home = fs.readFileSync(path.join(R, 'miniprogram/packageTryon3d/pages/home/home.wxml'), 'utf8');
  assert.match(w, /进入外观管理/);
  assert.match(w, /从自己的样子出发/);
  assert.match(w, /\{\{redline\}\}/);
  assert.match(w, /相机仅在选择实时试戴后申请权限。/);
  assert.match(w, /01 \/ 08/);
  assert.match(w, /wx:if="\{\{debug\}\}"/);
  assert.match(w, /openEyewearTest/);
  assert.match(home, /02 \/ 08/);
  assert.match(home, /想从哪里开始？/);
  assert.match(home, /找到适合你的风格/);
  assert.match(home, /看看有哪些选择/);
  assert.match(home, /可试戴/);
  assert.match(home, /稍后开放/);
  assert.match(home, /已选择/);
  assert.match(home, /实时 AR 试戴/);
  assert.match(home, /照片试戴/);
  assert.match(home, /看原来/);
  assert.match(home, /08 \/ 08/);
  assert.match(home, /进入试戴体验/);
  assert.match(home, /保存在本机/);
  assert.match(home, /先不保存，完成/);
  assert.doesNotMatch(w + home + js, /祛疤|变美|治疗效果/);
  const colors = [
    fs.readFileSync(path.join(R, 'miniprogram/pages/index/index.wxss'), 'utf8'),
    fs.readFileSync(path.join(R, 'miniprogram/packageTryon3d/pages/home/home.wxss'), 'utf8'),
    fs.readFileSync(path.join(R, 'miniprogram/packageTryon3d/pages/live-ar/live-ar.wxss'), 'utf8'),
    fs.readFileSync(path.join(R, 'miniprogram/packageTryon3d/pages/live-ar/live-ar.wxml'), 'utf8')
  ].join('\n');
  assert.doesNotMatch(colors, /#215c4a|#5e6f68|#3a342f|#e4ddd4|#faf9f6/);
  const live = fs.readFileSync(path.join(R, 'miniprogram/packageTryon3d/pages/live-ar/live-ar.wxml'), 'utf8');
  assert.match(live, /06 \/ 08/);
  assert.match(live, /07 \/ 08/);
  assert.match(live, /08 \/ 08/);
  assert.match(live, /颜色/);
  assert.match(live, /角度/);
  assert.match(live, /实时 AR/);
  assert.match(live, /比较搭配效果/);
  assert.match(live, /原始画面/);
  assert.match(live, /搭配效果/);
  assert.match(live, /保存在本机/);
  assert.match(live, /activeColor="#235B9A"/);
  assert.doesNotMatch(colors, /#2457E6|#1942BB/);
  assert.equal(patientPath.progressSegs(1).filter(item => item.fill).length, 1);
  assert.equal(patientPath.progressSegs(4).filter(item => item.hot).length, 3);
  assert.equal(patientPath.progressSegs(8).length, 8);
  assert.match(js, /startTrial\(\) \{ openPage\('\/pages\/preferences\/preferences\?exhibit=1'\) \}/);
  assert.match(js, /openEyewearTest\(\) \{ openPage\('\/packageArDebug\/pages\/eyewear\/eyewear'\) \}/);
  assert.equal(patientPath.liveArUrl(), '/packageTryon3d/pages/live-ar/live-ar');
  assert.equal(patientPath.liveArUrl({ debug: true }), '/packageTryon3d/pages/live-ar/live-ar?debug=1');
  assert.equal(patientPath.ALWAYS_LINE, '不评分外貌 · 不以遮瘢为目标 · 保存自愿');
  assert.equal(patientPath.NOTICE_LINES, undefined);
});

test('nurse trial keeps one opening redline and drops the defensive essays', () => {
  const read = rel => fs.readFileSync(path.join(R, rel), 'utf8');
  const files = [
    'miniprogram/pages/index/index.wxml',
    'miniprogram/pages/index/index.js',
    'miniprogram/lib/patient-path.js',
    'miniprogram/pages/recommendations/recommendations.wxml',
    'miniprogram/pages/plans/plans.wxml',
    'miniprogram/pages/concern/concern.wxml',
    'miniprogram/pages/live/live.wxml',
    'miniprogram/packageTryon3d/logic/patient-materials.js',
    'miniprogram/packageTryon3d/pages/home/home.wxml',
    'miniprogram/packageTryon3d/pages/live-ar/live-ar.wxml'
  ].map(read).join('\n');
  assert.match(read('miniprogram/pages/index/index.js'), /redline: path\.ALWAYS_LINE/);
  assert.match(read('miniprogram/app.json'), /仅用于本机实时预览与单人脸贴图；不录制或上传画面。/);
  assert.doesNotMatch(files, /不是治疗|也不会让疤痕变淡|这里不给外观打分|搭配参考未经临床验证|护理审核尚未开展|演示配置 · 临床适用性待专业审核|不是临床量表|推荐如何形成|标记与照片说明|试戴方式已并入|不是单独的方式页|二维仅供正面搭配参考|你的隐私与选择|不计算遮盖/);
  assert.equal((read('miniprogram/packageTryon3d/pages/live-ar/live-ar.wxml').match(/保存是自愿的/g) || []).length, 1);
  assert.equal((read('miniprogram/packageTryon3d/pages/home/home.wxml').match(/保存是自愿的/g) || []).length, 1);
  assert.match(read('miniprogram/packageTryon3d/pages/ai-photo/ai-photo.wxml'), /Perfect Corp/);
});

test('deep blue steps request the camera only after realtime try-on', () => {
  const homeFile = path.join(R, 'miniprogram/packageTryon3d/pages/home/home.js');
  const homeSrc = fs.readFileSync(homeFile, 'utf8');
  assert.doesNotMatch(homeSrc, /authorize|scope\.camera|chooseMedia\(\{[^}]*camera/);
  assert.match(fs.readFileSync(file, 'utf8'), /scope\.camera/);
  let definition;
  const urls = [];
  const toasts = [];
  vm.runInNewContext(fs.readFileSync(homeFile, 'utf8'), {
    require: createRequire(homeFile),
    Page: page => { definition = page; },
    wx: {
      getStorageSync() { return ''; },
      setStorageSync() {},
      setNavigationBarColor() {},
      showToast(o) { toasts.push(o.title); },
      navigateTo(o) { urls.push(o.url); },
      navigateBack() {},
      reLaunch() {}
    }
  });
  const p = { ...definition, data: structuredClone(definition.data), setData(v) { Object.assign(this.data, v); } };
  p.onLoad({});
  p.paintCards(true);
  p.pickMaterial({ currentTarget: { dataset: { id: 'side-ornament' } } });
  p.enterExperience();
  assert.deepEqual(urls, []);
  assert.match(toasts[0], /先点一件/);
  assert.equal(p.data.photoSheet, false);
  p.showStep('browse');
  p.pickMaterial({ currentTarget: { dataset: { id: 'bangs' } } });
  assert.equal(p.data.step, 'browse');
  assert.equal(p.data.photoSheet, false);
  assert.equal(p.data.selectedId, 'short-crop');
  assert.equal(urls[0], '/pages/photo/photo?style=short-crop');
  p._arLockUntil = 0;
  p.pickMaterial({ currentTarget: { dataset: { id: 'hair-color' } } });
  assert.equal(p.data.photoSheet, false);
  assert.equal(urls.length, 1);
  p.showStep('mode');
  assert.equal(p.data.step, 'browse');
  p.pickMaterial({ currentTarget: { dataset: { id: 'cap-baseball' } } });
  assert.equal(urls[1], '/packageTryon3d/pages/live-ar/live-ar?model=baseball-dark');
  const { p: live } = page();
  live.onLoad({ model: 'baseball-dark' });
  const before = { width: live.data.width, height: live.data.height, verifiedHeadwear: live.data.verifiedHeadwear };
  live.toCompare();
  assert.equal(live.data.phase, 'compare');
  assert.equal(live.data.showOriginal, true);
  assert.equal(live.data.width, before.width);
  assert.equal(live.data.height, before.height);
  assert.equal(live.data.verifiedHeadwear, true);
  live.showStyled();
  assert.equal(live.data.showOriginal, false);
  live.toTry();
  assert.equal(live.data.phase, 'try');
  assert.equal(live.data.showOriginal, false);
  assert.equal(live.data.developer, false);
});

test('categories follow the opening list and unverified kinds do not invent models', () => {
  assert.deepEqual(session.CATEGORIES.map(c => c.name), ['发型', '眼镜', '头饰', '衣领', '围巾']);
  const hair = session.setCategory(session.create(), 'hair');
  const view = session.pageView(hair);
  assert.equal(view.shelf.length, 0);
  assert.match(view.emptyShelf, /发型/);
  assert.equal(session.ready({ category: 'eyewear', assetPath: '/x' }), true);
  assert.equal(session.ready({ category: 'headwear', assetPath: '/x', verifiedPath: 'verified-headwear' }), true);
  assert.equal(session.ready({ category: 'headwear', assetPath: '/x' }), false);
  const eye = session.pageView(session.create());
  assert.ok(eye.regionFilters.some(r => r.id === 'eye'));
  assert.equal(eye.regionFilters.some(r => r.id === 'jaw'), false);
  const hat = session.pageView(session.setCategory(session.create(), 'headwear'));
  assert.equal(hat.shelf.length, 11);
  assert.ok(hat.shelf.every(item => item.ready));
  assert.ok(hat.shelf.some(item => item.id === 'baseball-dark' && item.ready));
  assert.ok(hat.shelf.some(item => item.id === 'khaki-bucket' && item.ready));
});

test('combo wears verified glasses and the baseball cap without placeholder models', () => {
  let state = session.create();
  state = session.toggleCombo(state);
  state = session.wear(state, 'baseball-dark');
  assert.equal(session.needsPair(state), true);
  assert.deepEqual(state.worn.map(w => w.id), ['jeeliz-rectangle', 'baseball-dark']);
  state = session.wear(state, 'rose-gold-round');
  assert.deepEqual(state.worn.map(w => w.id), ['baseball-dark', 'rose-gold-round']);
  state = session.wear(state, 'khaki-bucket');
  assert.deepEqual(state.worn.map(w => w.id), ['rose-gold-round', 'khaki-bucket']);
  assert.equal(session.needsPair(state), true);
  assert.equal(session.wear(state, 'missing-hat'), state);
  const record = session.buildSaveRecord(state, { 'rose-gold-round': { offsetX: 0.1, scale: 1.1 }, 'baseball-dark': { offsetY: -0.08, scale: 0.96 } }, 5);
  assert.equal(record.items.length, 2);
  const again = session.applySaved(session.create(), record);
  assert.equal(again.combo, true);
  assert.equal(session.needsPair(again), true);
});

test('live page keeps verified single-item mounts and adds pair only for hat plus glasses', () => {
  const { p, data } = page();
  p.onLoad({});
  assert.equal(p.data.verifiedEye, true);
  assert.equal(p.data.verifiedHeadwear, false);
  assert.equal(p.data.pair, false);
  assert.equal(p.data.selected, 'jeeliz-rectangle');
  assert.equal(p.data.developer, false);
  assert.equal(p.data.showCubes, false);
  p.onPatientCat({ currentTarget: { dataset: { id: 'hair' } } });
  assert.equal(p.data.verifiedEye, true);
  assert.equal(p.data.selected, 'jeeliz-rectangle');
  p.onCombo();
  p.choose({ currentTarget: { dataset: { id: 'baseball-dark' } } });
  assert.equal(p.data.pair, true);
  assert.equal(p.data.verifiedEye, false);
  assert.equal(p.data.verifiedHeadwear, false);
  assert.equal(p.data.pairEyeId, 'jeeliz-rectangle');
  assert.equal(p.data.pairHatId, 'baseball-dark');
  assert.equal(p.data.pairHatSrc, '/packageTryonModels/assets/baseball-dark.glb');
  assert.equal(p.data.pairEyeAuthoring.scale, 0.008964);
  assert.deepEqual(p.data.pairEyeAuthoring.anchor, [0, 0.49, 1.43]);
  assert.equal(p.data.pairHatAuthoring.scale, 2.64);
  assert.deepEqual(p.data.pairHatAuthoring.anchor, [0, 0.88, 0.12]);
  assert.deepEqual(p.data.pairHatAuthoring.rotation, [0, 0, 0]);
  p.onAskSave();
  p.onSkipSave();
  assert.equal(data[patientPath.SAVED_LOOKS_KEY], undefined);
  p.onAskSave();
  p.confirmSave();
  assert.equal(data[patientPath.SAVED_LOOKS_KEY].length, 1);
  assert.equal(data[patientPath.SAVED_LOOKS_KEY][0].items.length, 2);
  p.select('rose-gold-round');
  assert.equal(p.data.pair, false);
  assert.equal(p.data.verifiedEye, true);
  assert.equal(p.data.selected, 'rose-gold-round');
  const wxml = fs.readFileSync(file.replace(/live-ar\.js$/, 'live-ar.wxml'), 'utf8');
  const pair = fs.readFileSync(path.join(R, 'miniprogram/packageTryon3d/components/verified-pair/index.wxml'), 'utf8');
  assert.match(wxml, /accessory-ar-renderer wx:if="\{\{!verifiedEye\}\}"/);
  assert.match(wxml, /verified-eyewear wx:if="\{\{verifiedEye && !inspect\}\}"/);
  assert.match(wxml, /verified-headwear wx:if="\{\{verifiedHeadwear && !inspect\}\}"/);
  assert.match(wxml, /<block wx:if="\{\{!verifiedHeadwear\}\}">/);
  assert.match(wxml, /model-src="\{\{eyewearSrc\}\}"/);
  assert.doesNotMatch(wxml + pair, /ar-stage|glasses-round|hat-baseball\.glb/);
  assert.match(pair, /pose3d:true/);
  assert.match(pair, /asset-id="official-face"/);
});

test('pair scene places both mounts and reuses the cap depth tick', () => {
  const eyeFit = require('../miniprogram/packageTryon3d/lib/native-eyewear/fit');
  const hatFit = require('../miniprogram/packageTryon3d/lib/native-headwear/fit');
  const { get } = require('../miniprogram/packageTryon3d/data/catalog');
  const def = require('../miniprogram/packageTryon3d/components/verified-pair/definition')();
  const hatDef = require('../miniprogram/packageTryon3d/components/verified-headwear/definition')();
  assert.equal(def.methods.applyDepthSettings.toString(), hatDef.methods.applyDepthSettings.toString());
  assert.equal(def.methods.tick.toString(), hatDef.methods.tick.toString());
  assert.equal(def.methods.shellIntact.toString(), hatDef.methods.shellIntact.toString());
  const eyeSpec = eyeFit.authoring(get('jeeliz-rectangle'));
  const hatSpec = hatFit.authoring(get('baseball-dark'));
  const eyeMats = Array.from({ length: 2 }, () => ({ alphaMode: 'OPAQUE', renderQueue: 0, setRenderStates() {}, setVector() {} }));
  const hatMats = [{ alphaMode: 'OPAQUE', renderQueue: 0, setRenderStates() {}, setVector() {} }];
  const placed = [];
  const ctx = {
    properties: {
      bench: true,
      showOriginal: false,
      showCubes: false,
      eyeFit: { x: 0, y: 0, z: 0, scale: 1 },
      hatFit: { x: 0, y: 0, z: 0, scale: 1 },
      eyeAuthoring: eyeSpec,
      hatAuthoring: hatSpec,
      eyeModelId: 'jeeliz-rectangle',
      hatModelId: 'baseball-dark',
      fit: { x: 0, y: 0, z: 0, scale: 1 },
      authoring: null,
      modelId: ''
    },
    scene: { getElementById() { return { getComponent() { return { arActive: true }; } }; } },
    sys: { ARTracker: 'ARTracker', Vector4: { createFromNumber: (...v) => v } },
    eyeRig: {
      eyewear: { gltf: { meshes: eyeMats.map(material => ({ material })) }, originalMaterials: eyeMats },
      mount: { setData: d => placed.push(['eye-mount', d]) },
      normalize: { setData: d => placed.push(['eye-normalize', d]) },
      pivot: { setData: d => placed.push(['eye-pivot', d]) }
    },
    hatRig: {
      headwear: { gltf: { meshes: hatMats.map(material => ({ material })) }, originalMaterials: hatMats },
      mount: { setData: d => placed.push(['hat-mount', d]) },
      normalize: { setData: d => placed.push(['hat-normalize', d]) },
      pivot: { setData: d => placed.push(['hat-pivot', d]) }
    }
  };
  ctx._place = def.methods._place;
  def.methods.applyObjectSettings.call(ctx);
  assert.deepEqual(placed.find(x => x[0] === 'eye-mount')[1].position, [0, 0.49, 1.43]);
  assert.deepEqual(placed.find(x => x[0] === 'eye-normalize')[1].scale, [0.008964, 0.008964, 0.008964]);
  assert.deepEqual(placed.find(x => x[0] === 'eye-normalize')[1].rotation, [0, 0, 0]);
  assert.deepEqual(placed.find(x => x[0] === 'hat-mount')[1].position, [0, 0.88, 0.12]);
  assert.deepEqual(placed.find(x => x[0] === 'hat-normalize')[1].scale, [2.64, 2.64, 2.64]);
  assert.deepEqual(placed.find(x => x[0] === 'hat-pivot')[1].position, [0, -0.065, 0.116]);
  assert.deepEqual(placed.find(x => x[0] === 'hat-normalize')[1].rotation, [0, 0, 0]);
  assert.equal(eyeMats[1].alphaMode, 'BLEND');
  assert.equal(hatMats[0].renderQueue, 2000);
});
