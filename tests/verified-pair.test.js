// Invariants for the stacked try-on scene. The verified-* sources are byte-frozen by
// docs/imported-headwear/protected-git-blobs.json, so these tests assert the behaviour of the
// shipped implementation — one head shell, one writer, per-SKU residuals — rather than a rewrite.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const R = path.resolve(__dirname, '..'), P = rel => path.join(R, 'miniprogram/packageTryon3d', rel);
const { get } = require(P('data/catalog'));
const eyeFit = require(P('lib/native-eyewear/fit'));
const hatFit = require(P('lib/native-headwear/fit'));
const personal = require(P('lib/personal-fit'));

// Headless stand-in for the XR scene: enough surface for the pair component to run its real
// methods, plus a ledger of every depth-shell material write so "one shell, one writer" can
// be asserted as behaviour instead of as source text.
function scene({ eye = true, hat = true } = {}) {
  const shellWrites = [];
  const mat = tag => ({
    tag, renderQueue: 0, alphaMode: 'OPAQUE', states: null,
    setRenderStates(states) { this.states = states; if (tag === 'shell') shellWrites.push(this); return true; },
    setVector(name, value) { (this.vectors = this.vectors || []).push([name, value]); },
    getRenderState(key) { return this.states ? this.states[key] : undefined; }
  });
  const transform = () => ({
    visible: false, position: { x: 0, y: 0, z: 0 }, calls: 0,
    setData(data) {
      this.calls++;
      if (Array.isArray(data.position)) this.position = { x: data.position[0], y: data.position[1], z: data.position[2] };
      if (Array.isArray(data.scale)) this.scale = data.scale;
      if (data.visible !== undefined) this.visible = data.visible;
    }
  });
  const head = { meshes: [{ material: mat('shell') }, { material: mat('shell') }] };
  const els = { face: { getComponent: kind => (kind === 'GLTF' ? head : transform()) } };
  const rig = (suffix, gltf) => {
    if (!gltf) return null;
    const mount = transform(), normalize = transform(), pivot = transform();
    els[suffix + '-model'] = { getComponent: kind => (kind === 'GLTF' ? gltf : null) };
    els[suffix + '-mount'] = { getComponent: () => mount };
    els[suffix + '-normalize'] = { getComponent: () => normalize };
    els[suffix + '-pivot'] = { getComponent: () => pivot };
    return { gltf, mount, normalize, pivot };
  };
  const eyeRig = rig('eyewear', eye ? { meshes: [{ material: mat('eye') }, { material: mat('lens') }] } : null);
  const hatRig = rig('headwear', hat ? { meshes: [{ material: mat('hat') }] } : null);
  const tracker = { arActive: true, getPosition: () => ({ x: 0, y: 0, z: 0 }) };
  els.tracker = { getComponent: kind => (kind === 'AT' ? tracker : transform()) };
  const scene = { getElementById: id => els[id] || null, createEffect: () => ({}), createMaterial: () => mat('scene') };
  return { scene, shellWrites, eyeRig, hatRig, head, tracker };
}

function mount(options) {
  const pair = require(P('components/verified-pair/definition'))();
  const s = scene(options);
  const ctx = Object.assign({}, pair.methods, {
    dead: false, scene: s.scene, data: { loaded: true, arReady: true }, axes: [], materials: {},
    fps: { tick: () => null }, reports: [],
    report(extra) { if (extra && extra.error !== undefined) this.lastError = extra.error; this.reports.push(extra); },
    triggerEvent() {},
    sys: { GLTF: 'GLTF', Transform: 'TR', ARTracker: 'AT', Vector4: { createFromNumber: (...v) => v } },
    properties: {
      mode: 'depth', showHead: true, materialPath: 'official', depthColorProbe: false, bench: true,
      showOriginal: false, showCubes: false,
      eyeFit: { x: 0, y: 0, z: 0, scale: 1 }, hatFit: { x: 0, y: 0, z: 0, scale: 1 },
      eyeAuthoring: eyeFit.authoring(get('jeeliz-rectangle')), hatAuthoring: hatFit.authoring(get('baseball-dark')),
      eyeModelId: 'jeeliz-rectangle', hatModelId: 'baseball-dark',
      fit: { x: 0, y: 0, z: 0, scale: 1 }, authoring: null, modelId: '',
      eyePersonalFit: personal.clean(), hatPersonalFit: personal.clean()
    }
  });
  ctx.tracker = s.tracker;
  return { pair, ctx, ...s };
}

test('pair keeps one official face shell and one write path', () => {
  const wxml = fs.readFileSync(P('components/verified-pair/index.wxml'), 'utf8');
  assert.equal((wxml.match(/asset-id="official-face"/g) || []).length, 1);
  assert.equal((wxml.match(/<xr-gltf[^>]*\sid="face"/g) || []).length, 1);
  assert.equal((wxml.match(/<xr-ar-tracker\b/g) || []).length, 1);
  assert.match(wxml, /pose3d:true/);
  const eyewear = fs.readFileSync(P('components/verified-eyewear/definition.js'), 'utf8');
  assert.doesNotMatch(eyewear, /applyDepthSettings\s*=/, 'eyewear must never grow a second depth shell');
  const pair = require(P('components/verified-pair/definition'))(), hat = require(P('components/verified-headwear/definition'))();
  for (const name of ['applyDepthSettings', 'shellIntact', 'tick']) assert.equal(pair.methods[name].toString(), hat.methods[name].toString(), name);
});

test('the shell is written once at init and stays untouched by idle frames', () => {
  const { ctx, shellWrites } = mount();
  ctx.initRig();
  const round = ctx.head.gltf.meshes.length;
  assert.equal(shellWrites.length, round);
  assert.equal(ctx.shellIntact(), true);
  ctx.tick(); ctx.tick(); ctx.tick();
  assert.equal(shellWrites.length, round);
  assert.equal(ctx.shellIntact(), true);
});

test('a clobbered shell is restored exactly once, then left alone', () => {
  const { ctx, shellWrites } = mount();
  ctx.initRig();
  const round = ctx.head.gltf.meshes.length, intact = shellWrites.length;
  ctx.head.gltf.meshes[0].material = { renderQueue: 3000 };
  assert.equal(ctx.shellIntact(), false);
  ctx.tick();
  assert.equal(shellWrites.length, intact + round);
  assert.equal(ctx.head.gltf.meshes[0].material, ctx.head.originalMaterials[0]);
  ctx.tick(); ctx.tick();
  assert.equal(shellWrites.length, intact + round);
  assert.equal(ctx.shellIntact(), true);
});

test('an untinted lens is not drawn at all, so no white film sits on the face', () => {
  const { ctx } = mount();
  ctx.initRig();
  const lensMaterial = ctx.eyeRig.eyewear.gltf.meshes[1].material;
  assert.equal(lensMaterial.states.colorWrite, 0, 'untinted lens must be skipped, not tinted');
  const written = (lensMaterial.vectors || []).find(([name]) => name === 'u_baseColorFactor');
  assert.equal(written, undefined, 'nothing should be written over the lens material');
  assert.equal(ctx.eyeRig.eyewear.gltf.meshes[0].material.states.colorWrite, 15, 'the frame still draws');
});


test('pitch compensation is off by default and never moves the cap', () => {
  const { ctx } = mount();
  ctx.initRig();
  const before = JSON.stringify(ctx.hatRig.mount.position);
  ctx.tracker.getPosition = () => ({ x: 0, y: 0, z: 0 });
  ctx.pitchGain = 0;
  ctx.tick();
  assert.equal(JSON.stringify(ctx.hatRig.mount.position), before, 'gain 0 must be a no-op');
});

test('a positive gain pulls the cap down when the head pitches back', () => {
  const fit = require('../miniprogram/packageTryon3d/lib/native-headwear/fit');
  assert.equal(fit.pitchShift(0, 0.6), 0, 'zero gain stays zero');
  assert.ok(fit.pitchShift(0.2, 0.6) < 0, 'positive gain moves the cap down when pitching back');
  assert.ok(fit.pitchShift(-0.2, 0.6) > 0, 'negative gain moves it the other way');
  assert.equal(fit.pitchShift(0.2, 0), 0, 'no pitch, no shift');
  assert.ok(Math.abs(fit.pitchShift(9, 9)) <= 1.2, 'gain is clamped');
});

test('diagnostics can measure the face from the 106 tracker points', () => {
  const { ctx } = mount();
  ctx.initRig();
  ctx.tracker.getPosition = i => ({ x: i, y: i * 2, z: -i });
  const d = ctx.readDiagnostics();
  assert.deepEqual(d.landmarks, { count: 106, units: 'tracker', width: 105, height: 210, depth: 105 });
});

test('a lost tracker yields no landmark measurement', () => {
  const { ctx } = mount();
  ctx.initRig();
  ctx.tracker.arActive = false;
  assert.equal(ctx.readDiagnostics().landmarks, null);
});

test('pair diagnostics report both rigs, not just the primary one', () => {
  const { ctx } = mount();
  ctx.initRig();
  ctx.properties.hatFit = { x: 0, y: 0.02, z: 0, scale: 1 };
  ctx.applySettings();
  const d = ctx.readDiagnostics();
  assert.ok(d.pair, 'pair block is present');
  assert.equal(d.pair.eye.meshes, 2);
  assert.equal(d.pair.hat.meshes, 1);
  assert.equal(d.pair.hat.anchor[2], 0.12, 'cap anchor reported separately');
  assert.equal(d.pair.eye.anchor[2], 1.43, 'glasses keep their own tested mount');
  assert.equal(d.pair.shellMeshes, 2);
  assert.equal(d.pair.shellIntact, true);
});

test('diagnostics expose the face width and the factor actually applied', () => {
  const { ctx } = mount();
  ctx.initRig();
  assert.deepEqual(ctx.readDiagnostics().faceScale, { faceWidth: null, factor: 1 });

  const wide = mount();
  wide.ctx.tracker.getPosition = i => ({ x: i % 2 ? 2.05 : 0, y: 0, z: 0 });
  wide.ctx.initRig();
  const scale = wide.ctx.readDiagnostics().faceScale;
  assert.equal(scale.faceWidth, 2.05);
  assert.ok(scale.factor > 1.05 && scale.factor < 1.1, 'factor should reflect the wider face');
});

test('a wider face scales the mount proportionally to the measured width', () => {
  const ref = mount();
  ref.ctx.initRig();
  const atRef = ref.ctx.eyeRig.mount.scale;

  const wide = mount();
  wide.ctx.tracker.getPosition = i => ({ x: i % 2 ? 2.05 : 0, y: 0, z: 0 });   // 脸宽 2.05
  wide.ctx.initRig();
  const scaled = wide.ctx.eyeRig.mount.scale;
  const factor = 2.05 / 1.9137;
  assert.ok(Math.abs(scaled[0] - atRef[0] * factor) < 1e-3, 'mount scale should follow the face width');
});

test('an implausible face width is ignored instead of locking in a bad scale', () => {
  const { ctx } = mount();
  ctx.initRig();
  const atRef = ctx.eyeRig.mount.scale[0];
  ctx.tracker.getPosition = () => ({ x: 0.2, y: 0, z: 0 });   // 太窄，不合理
  ctx._faceAt = 0;                                            // 跳过 1 秒缓存
  ctx.applySettings();
  assert.equal(ctx.eyeRig.mount.scale[0], atRef, 'keep the calibration when the measurement is out of range');
});

test('fit residuals stay per SKU and never leak through the shared property swap', () => {
  const { ctx, eyeRig, hatRig } = mount();
  ctx.initRig();
  const hatAnchor = Object.assign({}, hatRig.mount.position);
  ctx.properties.eyeFit = { x: 0.05, y: 0, z: 0, scale: 1 };
  ctx.applySettings();
  assert.equal(eyeRig.mount.position.x, 0.05);
  assert.deepEqual(hatRig.mount.position, hatAnchor);
  assert.equal(ctx.properties.eyeModelId, 'jeeliz-rectangle');
  assert.equal(ctx.properties.hatModelId, 'baseball-dark');
  assert.deepEqual(ctx.properties.hatFit, { x: 0, y: 0, z: 0, scale: 1 });
  ctx.properties.hatFit = { x: 0, y: 0.02, z: 0, scale: 1 };
  ctx.applySettings();
  assert.equal(hatRig.mount.position.y, 0.9);
  assert.equal(eyeRig.mount.position.x, 0.05);
});

test('one missing accessory degrades alone instead of taking the shell down', () => {
  for (const missing of ['eyewear', 'headwear']) {
    const { ctx } = mount({ eye: missing !== 'eyewear', hat: missing !== 'headwear' });
    assert.doesNotThrow(() => ctx.initRig());
    assert.ok(ctx.head, `${missing}: head must still initialise`);
    assert.equal(ctx.shellIntact(), true, `${missing}: the one shell must still be written`);
    assert.equal(!!ctx.eyeRig, missing !== 'eyewear');
    assert.equal(!!ctx.hatRig, missing !== 'headwear');
    const survivor = missing === 'eyewear' ? ctx.hatRig : ctx.eyeRig;
    assert.ok(survivor.mount.calls > 0, `${missing}: the surviving accessory must still be placed`);
  }
  const none = mount({ eye: false, hat: false });
  none.ctx.initRig();
  assert.ok(!none.ctx.head, 'with no accessory at all the rig must keep retrying, not half-initialise');
});

test('a healthy tracker clears a stale error instead of pinning the prep overlay', () => {
  const { ctx } = mount();
  ctx.initRig();
  ctx.fps = { tick: () => 30 };
  ctx.lastError = '模型加载失败：x';
  ctx.tracker.errorMessage = 'boom';
  ctx.tick();
  assert.equal(ctx.reports.at(-1).error, 'boom');
  delete ctx.tracker.errorMessage;
  ctx.tick();
  assert.equal(ctx.lastError, '');
  assert.equal(ctx.reports.at(-1).error, '');
});

test('the 20s watchdog never overwrites a more specific failure', () => {
  const src = fs.readFileSync(P('components/v5-head-core/definition.js'), 'utf8');
  assert.match(src, /if\(!this\.head&&!this\.lastError\)/);
});
