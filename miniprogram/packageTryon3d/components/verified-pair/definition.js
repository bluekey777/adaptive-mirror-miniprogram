// Combo only. Glasses-only stays on verified-eyewear. Cap-only stays on verified-headwear.
// This scene reuses those two mount functions and the cap's depth tick, with one pose3d tracker and one official face.glb.
const factory = require('../v5-head-core/definition');
const eyeDef = require('../verified-eyewear/definition')();
const hatDef = require('../verified-headwear/definition')();
const core = require('../../lib/native-eyewear/core');
const { material } = require('../../lib/native-eyewear/materials');
const hatFit = require('../../lib/native-headwear/fit');
const personal = require('../../lib/personal-fit');

module.exports = function () {
  const d = factory();
  d.properties.personalFit = { type: Object, value: personal.clean() };
  d.properties.eyePersonalFit = { type: Object, value: personal.clean() };
  d.properties.hatPersonalFit = { type: Object, value: personal.clean() };
  d.properties.showOriginal = { type: Boolean, value: false };
  d.properties.showCubes = { type: Boolean, value: false };
  d.properties.eyeModelId = { type: String, value: 'jeeliz-rectangle' };
  d.properties.hatModelId = { type: String, value: 'baseball-dark' };
  d.properties.eyeSrc = { type: String, value: '' };
  d.properties.hatSrc = { type: String, value: '' };
  d.properties.eyeAuthoring = { type: Object, value: null };
  d.properties.hatAuthoring = { type: Object, value: null };
  d.properties.eyeFit = { type: Object, value: { x: 0, y: 0, z: 0, scale: 1 } };
  d.properties.hatFit = { type: Object, value: { x: 0, y: 0, z: 0, scale: 1 } };
  d.properties.fit = { type: Object, value: { x: 0, y: 0, z: 0, scale: 1 } };
  d.properties.authoring = { type: Object, value: null };
  d.properties.modelId = { type: String, value: '' };
  d.data.cubeFront = core.PRESETS.front.join(' ');
  d.data.cubeBack = core.PRESETS.back.join(' ');
  d.data.cubeForehead = hatFit.CUBES.forehead.join(' ');
  d.data.cubeCrown = hatFit.CUBES.crown.join(' ');
  d.methods.applyDepthSettings = hatDef.methods.applyDepthSettings;
  d.methods.shellIntact = hatDef.methods.shellIntact;
  d.methods.tick = hatDef.methods.tick;
  d.observers['showOriginal,showCubes,eyeFit,hatFit,eyeAuthoring,hatAuthoring,eyeModelId,hatModelId,eyePersonalFit,hatPersonalFit'] = function () {
    if (this.head) this.applySettings();
  };
  // The head is the one part the pair cannot run without: it carries the pose and it is the
  // only source of depth occlusion. Each accessory degrades on its own, so one missing or
  // empty GLB no longer takes the other accessory — or the single head shell — down with it.
  d.methods._rig = function (suffix) {
    const model = this.scene.getElementById(suffix + '-model');
    const gltf = model && model.getComponent(this.sys.GLTF);
    if (!gltf || !gltf.meshes.length) return null;
    const part = name => this.scene.getElementById(suffix + '-' + name).getComponent(this.sys.Transform);
    return { el: model, [suffix]: { gltf, originalMaterials: gltf.meshes.map(mesh => mesh.material) }, mount: part('mount'), normalize: part('normalize'), pivot: part('pivot') };
  };
  d.methods.initRig = function () {
    const face = this.scene.getElementById('face');
    const h = face && face.getComponent(this.sys.GLTF);
    if (!h || !h.meshes.length) return;
    const head = { el: face, gltf: h, transform: face.getComponent(this.sys.Transform), originalMaterials: h.meshes.map(mesh => mesh.material) };
    this.eyeRig = this._rig('eyewear');
    this.hatRig = this._rig('headwear');
    const primary = this.eyeRig ? { el: this.eyeRig.el, mesh: this.eyeRig.eyewear.gltf.meshes[0], transform: this.eyeRig.mount } : this.hatRig ? { el: this.hatRig.el, mesh: this.hatRig.headwear.gltf.meshes[0], transform: this.hatRig.mount } : null;
    if (!primary) return;
    this.head = head;
    this.test = primary;
    this.stockTest = primary;
    this.axes = [];
    this.materials = {};
    for (const mode of ['translucent', 'depth', 'off', 'stencil']) this.materials[mode] = { head: material(this.scene, mode, 'head') };
    clearTimeout(this.watchdog);
    this.applySettings();
    this.report({ modelLoaded: true, eyewearLoaded: !!this.eyeRig, headwearLoaded: !!this.hatRig, error: '' });
  };
  d.methods._place = function (def, rig, props) {
    const saved = { eyewear: this.eyewear, headwear: this.headwear, mount: this.mount, normalize: this.normalize, pivot: this.pivot };
    const savedProps = {};
    Object.keys(props).forEach(key => { savedProps[key] = this.properties[key]; this.properties[key] = props[key]; });
    this.eyewear = rig.eyewear || null;
    this.headwear = rig.headwear || null;
    this.mount = rig.mount;
    this.normalize = rig.normalize;
    this.pivot = rig.pivot;
    def.methods.applyObjectSettings.call(this);
    this.eyewear = saved.eyewear;
    this.headwear = saved.headwear;
    this.mount = saved.mount;
    this.normalize = saved.normalize;
    this.pivot = saved.pivot;
    Object.keys(savedProps).forEach(key => { this.properties[key] = savedProps[key]; });
  };
  d.methods.applyObjectSettings = function () {
    if (this.eyeRig) this._place(eyeDef, this.eyeRig, { fit: this.properties.eyeFit, personalFit: this.properties.eyePersonalFit, authoring: this.properties.eyeAuthoring, modelId: this.properties.eyeModelId, showOriginal: this.properties.showOriginal });
    if (this.hatRig) this._place(hatDef, this.hatRig, { fit: this.properties.hatFit, personalFit: this.properties.hatPersonalFit, authoring: this.properties.hatAuthoring, modelId: this.properties.hatModelId, showOriginal: this.properties.showOriginal });
  };
  // 叠戴时分别报告两件的挂点与可见性：core 的 readDiagnostics 只描述主件（眼镜），
  // 帽子在哪、有没有被挂上，从那一份里看不出来。
  const baseDiag = d.methods.readDiagnostics;
  const rigDiag = (rig, key, fit) => {
    if (!rig) return null;
    const mount = rig.mount, normalize = rig.normalize;
    const num = (v, digits) => (Number.isFinite(v) ? Number(v.toFixed(digits)) : null);
    const vec = (o, digits) => (o ? [num(o.x, digits), num(o.y, digits), num(o.z, digits)] : null);
    return {
      active: !!(mount && mount.visible),
      fit,
      anchor: mount ? vec(mount.position, 4) : null,
      scale: normalize ? vec(normalize.scale, 5) : null,
      meshes: rig[key] ? rig[key].gltf.meshes.length : 0,
    };
  };
  d.methods.readDiagnostics = function () {
    const p = baseDiag.call(this);
    p.pair = {
      eye: rigDiag(this.eyeRig, 'eyewear', this.properties.eyeFit),
      hat: rigDiag(this.hatRig, 'headwear', this.properties.hatFit),
      shellMeshes: this.head ? this.head.gltf.meshes.length : 0,
      shellIntact: this.shellIntact ? this.shellIntact() : null,
    };
    return p;
  };
  return d;
};
