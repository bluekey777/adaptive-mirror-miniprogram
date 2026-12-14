const nativeSession = require('../../lib/verified-eyewear-session');
const headwearSession = require('../../lib/verified-headwear-session');
const { ITEMS, CATEGORIES, get } = require('../../data/catalog');
const { cleanFit } = require('../../lib/asset-calibration');
const eyewearFit = require('../../lib/native-eyewear/fit');
const headwearFit = require('../../lib/native-headwear/fit');
const { createStore } = require('../../lib/v37-store');
const patientPath = require('../../../lib/patient-path');
const patient = require('../../logic/patient-session');
const lookCard=require('../../logic/look-card');
const materials = require('../../logic/patient-materials');
const gesture = require('../../lib/tryon-gesture');
const { probeData, probeMethods } = require('../../lib/personal-fit-probe-page');
const { personalData, personalMethods } = require('../../lib/personal-fit-page');
const { autoData, autoMethods } = require('../../lib/auto-personal-fit-page');

function eyewearBinding(id) {
  const item = get(id);
  if (item?.category !== 'eyewear') return { eyewearSrc: '', eyewearAuthoring: null };
  const a = eyewearFit.authoring(item);
  return { eyewearSrc: a.src, eyewearAuthoring: a };
}
function headwearBinding(id) {
  const item = get(id);
  if (item?.verifiedPath !== 'verified-headwear') return { headwearSrc: '', headwearAuthoring: null };
  const a = headwearFit.authoring(item);
  return { headwearSrc: a.src, headwearAuthoring: a };
}
function readIntakeLine() {
  try { return materials.intakeLine(wx.getStorageSync(patientPath.INTAKE_KEY)); }
  catch (e) { return ''; }
}
function readLooks() {
  try {
    const value = wx.getStorageSync(patientPath.SAVED_LOOKS_KEY);
    return Array.isArray(value) ? value : [];
  } catch (e) {
    return [];
  }
}
function shellView(state) {
  const view = state ? patient.pageView(state) : {};
  if (Array.isArray(view.wornChips)) {
    view.wornChips = view.wornChips.map(chip => {
      const item = get(chip.id);
      const short = item && item.category === 'eyewear'
        ? '眼镜'
        : (item && item.verifiedPath === 'verified-headwear' ? '帽子' : chip.name);
      return Object.assign({}, chip, { short });
    });
  }
  return view;
}

const opening = patient.create();

Page({
  data: Object.assign({}, autoData, personalData, probeData, {
    verifiedEye: true,
    verifiedHeadwear: false,
    pair: false,
    pairActive: 'eye',
    pairEyeId: '',
    pairHatId: '',
    pairEyeSrc: '',
    pairHatSrc: '',
    pairEyeAuthoring: null,
    pairHatAuthoring: null,
    pairEyeFit: { x: 0, y: 0, z: 0, scale: 1 },
    pairHatFit: { x: 0, y: 0, z: 0, scale: 1 },
    nativeFit: { x: 0, y: 0, z: 0, scale: 1 },
    nativeFitText: { x: '0.00', y: '0.00', z: '0.00', scale: '1.00' },
    nativeStatus: {},
    nativeRotation: '0 0 0',
    categories: CATEGORIES,
    category: 'eyewear',
    items: [],
    selected: 'jeeliz-rectangle',
    name: '深灰矩形眼镜',
    eyewearSrc: '/packageTryon3d/assets/eyewear/jeeliz-rectangle.glb',
    eyewearAuthoring: null,
    headwearSrc: '',
    headwearAuthoring: null,
    showCubes: false,
    cubeDebug: false,
    mounted: false,
    starting: false,
    ready: false,
    faceVisible: false,
    status: '正面开始，轻微转头查看镜框和镜腿。',
    showOriginal: false,
    fineOpen: false,
    fit: cleanFit(),
    fits: {},
    inspect: false,
    yaw: 0,
    pitch: 0,
    debugOpen: false,
    fps: 0,
    developer: false,
    occlusionMode: 'full',
    proxyDebug: false,
    axesDebug: false,
    proxyScale: 1,
    diagnostic: null,
    diagnosticText: '',
    roll: 0,
    error: '',
    width: 0,
    height: 0,
    pixelWidth: 0,
    pixelHeight: 0,
    showTip: false,
    saveOpen: false,
    looks: [],
    scalePercent: 100,
    preciseOpen: false,
    colorChoices: materials.colorChoices('jeeliz-rectangle'),
    colorEmptyText: '这副还没有其他颜色。',
    intakeLine: '',
    phase: 'try',
    swapOpen: false,
    savedHint: '',
    cardOpen: false, card: null, devPitchGain: 0, devPitchGainText: '0.00',
    saveOk: false,
    showPrep: false,
    prepOut: false,
    segs: patientPath.progressSegs(5)
  }, shellView(opening)),
  onLoad(o = {}) {
    this.visible = true;
    this.generation = 0;
    this.store = createStore(wx);
    this.fitStore = nativeSession.createCalibrationStore(wx);
    this.hatFitStore = headwearSession.createCalibrationStore(wx);
    this.initPersonalFit(wx);
    this.initAutoFit(wx);
    this.look = patient.create();
    this._shownStep = 5;
    const initial = eyewearBinding('jeeliz-rectangle');
    let tipAck = false;
    try { tipAck = !!wx.getStorageSync(patientPath.TIP_ACK_KEY); } catch (e) { tipAck = false; }
    this.setData(Object.assign({
      verifiedEye: true,
      verifiedHeadwear: false,
      pair: false,
      showCubes: false,
      cubeDebug: o.debug === '1',
      showTip: !tipAck,
      looks: readLooks(),
      intakeLine: readIntakeLine()
    }, initial, headwearBinding(null), shellView(this.look)));
    this.applyFit(this.fitStore.read('jeeliz-rectangle') || cleanFit());
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    const width = info.windowWidth;
    const dpr = info.pixelRatio || 2;
    const windowHeight = info.windowHeight || Math.round(width * 1.78);
    const w = Math.round(width - width * 128 / 750);
    // Leave the lower portion of the screen for the always-visible size bar
    // (~12–15% tall) so a drawer does not cover the face.
    const h = Math.max(240, Math.round(windowHeight * 0.46));
    this.setData({
      items: ITEMS.filter(x => x.category === 'eyewear'),
      width: w,
      height: h,
      pixelWidth: Math.round(w * dpr),
      pixelHeight: Math.round(h * dpr),
      inspect: o.inspect === '1',
      developer: o.debug === '1' || o.inspect === '1',
      debugOpen: o.debug === '1'
    });
    if (o.fitTest === '1' && o.inspect !== '1') this.setData({ fitProbeOpen: true });
    if (o.plan) {
      const p = this.store.get().find(x => x.id === o.plan);
      if (p && get(p.modelId)?.assetPath) this.select(p.modelId, p.fit);
    }
    if (o.model && get(o.model)?.assetPath) this.select(o.model);
    if (o.testFit === '1' && this.data.verifiedEye && this.data.selected === 'jeeliz-rectangle' && !o.plan) this.useTestFit();
    if (o.inspect === '1') this.start();
  },
  onShow() {
    this.visible = true;
    wx.setNavigationBarColor({ frontColor: '#000000', backgroundColor: '#E7EEF4' });
    this.setData({ intakeLine: readIntakeLine() });
    if (!this.data.inspect && !this.data.mounted && !this.data.starting && this.data.phase !== 'save') this.start();
  },
  onHide() { this.visible = false; this.stop(); },
  onUnload() {
    this.visible = false;
    this.clearPrep();
    this.stop();
    this._fitProbeSamples = null;
  },
  clearPrep() {
    if (!this._prepTimer) return;
    clearTimeout(this._prepTimer);
    this._prepTimer = null;
  },
  component() { return this.selectComponent('#accessory'); },
  async start() {
    if (this.data.starting || this.data.mounted) return;
    const g = ++this.generation;
    this.setData({ starting: true, error: '', status: '准备素材…', showPrep: true, prepOut: false });
    try {
      if (!this.data.inspect) await new Promise((resolve, reject) => wx.authorize({ scope: 'scope.camera', success: resolve, fail: reject }));
      const outside = this.data.verifiedEye && String(this.data.eyewearSrc || '').indexOf('/packageTryonModels/') === 0;
      if (!this.data.verifiedEye || outside) {
        if (typeof require.async !== 'function') throw Error('ASYNC_PACKAGE_UNSUPPORTED');
        await Promise.all([require.async('../../../packageTryonModels/ready.js'), require.async('../../../packageTryonTextures/ready.js')]);
      }
      // Static cross-package imports let WeChat fetch the new asset packs.
      // Keep the existing models/textures preparation above unchanged.
      const packSources = this.data.pair ? [this.data.pairEyeSrc, this.data.pairHatSrc] : [this.data.eyewearSrc, this.data.headwearSrc];
      if (packSources.some(src => String(src || '').indexOf('/packageHeadwearA/') === 0)) {
        if (typeof require.async !== 'function') throw Error('ASYNC_PACKAGE_UNSUPPORTED');
        await require.async('../../../packageHeadwearA/ready.js');
      }
      if (packSources.some(src => String(src || '').indexOf('/packageHeadwearB/') === 0)) {
        if (typeof require.async !== 'function') throw Error('ASYNC_PACKAGE_UNSUPPORTED');
        await require.async('../../../packageHeadwearB/ready.js');
      }
      if (this.visible && g === this.generation) {
        this.setData({ mounted: true, starting: false, status: '正在准备三维画面…' });
        this.bindSceneGestures();
        this.warmPackages();
      }
    } catch {
      if (g === this.generation) this.setData({ starting: false, status: '无法准备相机或素材，请检查权限及网络后重试。', error: 'PREPARATION_FAILED', showPrep: true, prepOut: false });
    }
  },
  // 首屏挂载完成后，用空闲时间把其余素材包拉下来；换素材时 start() 就不用再等这几秒。
  // 失败不影响主流程，start() 里仍会重新 await 一次。
  warmPackages() {
    if (this._warmed || typeof require.async !== 'function') return;
    this._warmed = true;
    for (const pack of ['packageTryonModels', 'packageTryonTextures', 'packageHeadwearA', 'packageHeadwearB']) {
      try {
        const p = require.async('../../../' + pack + '/ready.js');
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (e) {}
    }
  },
  stop() {
    this.cancelAutoFit();
    this.cancelFitProbe();
    this.generation++;
    this.clearPrep();
    this.unbindSceneGestures();
    this._gesture = null;
    this._gestureLock = null;
    try { this.component()?.pause(); } catch (e) {}
    if (this.look) this.look = patient.setLatch(patient.setHold(this.look, false), false);
    this.setData(Object.assign({
      mounted: false,
      starting: false,
      ready: false,
      faceVisible: false,
      showOriginal: false,
      showPrep: false,
      prepOut: false
    }, this.look ? shellView(this.look) : {}));
  },
  stepFor(data) {
    const d = data || this.data;
    if (d.phase === 'save' || d.saveOpen) return 8;
    if (d.phase === 'compare') return 7;
    if (!d.ready) return 5;
    return 6;
  },
  rememberStep(patch) {
    const n = this.stepFor(Object.assign({}, this.data, patch));
    if (n !== this._shownStep) {
      this._shownStep = n;
      patch.segs = patientPath.progressSegs(n);
    }
    return patch;
  },
  armPrepHide() {
    if (this._prepTimer) return;
    this._prepTimer = setTimeout(() => {
      this._prepTimer = null;
      if (this.visible && this.data.ready && !this.data.error) this.setData({ showPrep: false, prepOut: false });
    }, 220);
  },
  decoratePrep(patch) {
    const merged = Object.assign({}, this.data, patch);
    const pending = !!merged.error || !merged.ready;
    if (pending) {
      patch.showPrep = true;
      patch.prepOut = false;
      this.clearPrep();
      return patch;
    }
    if (this.data.showPrep) {
      // 就绪后立刻卸掉占位层：慢一帧就会在相机画面上留下"正在准备…"的残影。
      this.clearPrep();
      patch.showPrep = false;
      patch.prepOut = false;
    }
    return patch;
  },
  retryStart() {
    this.stop();
    this.setData({ error: '', status: '准备素材…', showPrep: true, prepOut: false, ready: false, mounted: false, starting: false });
    this.start();
  },
  applyFit(f) {
    const hatActive = this.data.verifiedHeadwear || (this.data.pair && this.data.pairActive === 'hat');
    const session = hatActive ? headwearSession : nativeSession;
    const useNative = this.data.verifiedEye || this.data.verifiedHeadwear || this.data.pair;
    const a = useNative ? session.clean(f || {}) : cleanFit(f || {});
    const native = session.adapt(a);
    const patch = { fit: a, nativeFit: native, nativeFitText: session.text(a), scalePercent: Math.round(Number(a.scale) * 100) };
    if (this.data.pair) {
      const id = hatActive ? this.data.pairHatId : this.data.pairEyeId;
      patch.fits = Object.assign({}, this.data.fits, { [id]: a });
      if (hatActive) patch.pairHatFit = native;
      else patch.pairEyeFit = native;
    }
    this.setData(patch);
    const key = this.data.pair ? (this.data.pairActive === 'hat' ? this.data.pairHatId : this.data.pairEyeId) : this.data.selected;
    if (this._dirtyKey !== key) { this._dirtyKey = key; this.setData({ fitDirty: this.fitDirty() }); }
    else if (!this.data.fitDirty) this.setData({ fitDirty: this.fitDirty() });
    this.refreshPersonalFit();
  },
  useTestFit() { if (this.data.verifiedEye && this.data.selected === 'jeeliz-rectangle') this.applyFit(nativeSession.TEST_FIT); },
  // 当前正在调的那一件上次保存的位置（叠戴按 pairActive 取），没有就返回 null。
  storedFit() {
    if (this.data.pair) {
      const hat = this.data.pairActive === 'hat';
      return (hat ? this.hatFitStore : this.fitStore).read(hat ? this.data.pairHatId : this.data.pairEyeId);
    }
    if (this.data.verifiedHeadwear) return this.hatFitStore.read(this.data.selected);
    if (this.data.verifiedEye) return this.fitStore.read(this.data.selected);
    return null;
  },
  // 与上次保存的差异是否超过千分之一；没有存档时视为"有改动"（允许把出厂位置钉成存档）。
  fitDirty() {
    const stored = this.storedFit();
    const base = stored || cleanFit();
    const now = nativeSession.clean(this.data.fit);
    return ['offsetX', 'offsetY', 'offsetZ', 'scale', 'pitchOffset', 'yawOffset']
      .some(k => Math.abs((now[k] || 0) - (base[k] || 0)) > 0.001);
  },
  // 撤销到上次保存；从没存过就回到出厂位置。
  // 搭配卡：把一条本机记录变成能带走的东西（缩略图 + 名称 + 调整值 + 可复制文字）。
  showCard(e) {
    const id = e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.id : '';
    const record = (this.data.looks || []).find(l => l.id === id);
    const card = lookCard.buildCard(record);
    if (!card) { wx.showToast({ title: '这条记录读不出来', icon: 'none' }); return; }
    this.setData({ cardOpen: true, card });
  },
  closeCard() { this.setData({ cardOpen: false, card: null }); },
  copyCard() {
    const card = this.data.card;
    if (!card) return;
    try {
      wx.setClipboardData({ data: card.text, success: () => wx.showToast({ title: '已复制，可直接发给医生', icon: 'none' }) });
    } catch (err) {
      wx.showToast({ title: '复制失败，可长按选择文字', icon: 'none' });
    }
  },
  // 开发态：逐档试俯仰补偿，只影响当前会话，不写存档。
  nudgePitchGain(e) {
    const step = Number(e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.step : 0) || 0;
    const next = Math.max(-1.2, Math.min(1.2, Number(this.data.devPitchGain || 0) + step));
    this.setData({ devPitchGain: next, devPitchGainText: (next >= 0 ? '+' : '') + next.toFixed(2) });
  },
  discardFit() {
    const stored = this.storedFit();
    this.applyFit(stored || cleanFit());
    wx.showToast({ title: stored ? '已回到上次保存' : '已恢复默认位置', icon: 'none' });
  },
  saveFit() {
    if (!this.fitDirty()) { wx.showToast({ title: '没有改动', icon: 'none' }); return; }
    if (this.data.pair) {
      const hat = this.data.pairActive === 'hat';
      const store = hat ? this.hatFitStore : this.fitStore;
      const id = hat ? this.data.pairHatId : this.data.pairEyeId;
      const ok = store.save(this.data.fit, id); if (ok) this.setData({ fitDirty: false });
      wx.showToast({ title: ok ? '位置已保存' : '保存失败', icon: 'none' });
      return;
    }
    if (this.data.verifiedHeadwear) {
      const ok = this.hatFitStore.save(this.data.fit, this.data.selected); if (ok) this.setData({ fitDirty: false });
      wx.showToast({ title: ok ? '位置已保存' : '保存失败', icon: 'none' });
      return;
    }
    if (!this.data.verifiedEye) return;
    const ok = this.fitStore.save(this.data.fit, this.data.selected); if (ok) this.setData({ fitDirty: false });
    wx.showToast({ title: ok ? '位置已保存' : '保存失败', icon: 'none' });
  },
  select(id, fitValue) {
    const item = get(id);
    if (!item?.assetPath) return;
    this._gesture = null;
    const verifiedEye=item.category==='eyewear',verifiedHeadwear=item.verifiedPath==='verified-headwear';
    const restart = (this.data.mounted || this.data.starting) && (this.data.pair || verifiedEye !== this.data.verifiedEye || verifiedHeadwear !== this.data.verifiedHeadwear || ((verifiedEye || verifiedHeadwear) && id !== this.data.selected));
    const fits = Object.assign({}, this.data.fits, { [this.data.selected]: this.data.fit });
    if (restart) this.stop();
    if (this.look) this.look = patient.forceSingle(this.look, id);
    const status = verifiedHeadwear ? '正面开始，轻微转头查看帽檐和帽口。' : (this.data.verifiedHeadwear && verifiedEye ? '正面开始，轻微转头查看镜框和镜腿。' : this.data.status);
    this.setData(Object.assign({
      selected: id,
      name: item.name,
      category: item.category,
      items: ITEMS.filter(x => x.category === item.category),
      verifiedEye,
      verifiedHeadwear,
      pair: false,
      fits,
      faceVisible: false,
      nativeStatus: {},
      status,
      colorChoices: materials.colorChoices(id),
      colorEmptyText: '这件还没有其他颜色。'
    }, eyewearBinding(verifiedEye ? id : null), headwearBinding(verifiedHeadwear ? id : null), this.look ? shellView(this.look) : {}));
    this.applyFit(fitValue || fits[id] || (verifiedHeadwear ? this.hatFitStore.read(id) : verifiedEye ? this.fitStore.read(id) : null));
    if (restart && this.visible) return this.start();
  },
  mountPair(state) {
    this._gesture = null;
    const eye = state.worn.map(w => get(w.id)).find(item => item && item.category === 'eyewear');
    const hat = state.worn.map(w => get(w.id)).find(item => item && item.verifiedPath === 'verified-headwear');
    if (!eye || !hat) return this.select(state.activeId);
    const eyeB = eyewearBinding(eye.id);
    const hatB = headwearBinding(hat.id);
    const restart = this.data.mounted || this.data.starting;
    const fits = Object.assign({}, this.data.fits, { [this.data.selected]: this.data.fit });
    if (restart) this.stop();
    const eyeFit = fits[eye.id] || this.fitStore.read(eye.id) || cleanFit();
    const hatFit = fits[hat.id] || this.hatFitStore.read(hat.id) || cleanFit();
    const activeHat = state.activeId === hat.id;
    const activeSession = activeHat ? headwearSession : nativeSession;
    const cleaned = activeSession.clean(activeHat ? hatFit : eyeFit);
    this.look = state;
    this.setData(Object.assign({
      pair: true,
      verifiedEye: false,
      verifiedHeadwear: false,
      selected: state.activeId,
      name: get(state.activeId).name,
      category: get(state.activeId).category,
      items: ITEMS.filter(x => x.category === get(state.activeId).category),
      fits,
      pairActive: activeHat ? 'hat' : 'eye',
      pairEyeId: eye.id,
      pairHatId: hat.id,
      pairEyeSrc: eyeB.eyewearSrc,
      pairHatSrc: hatB.headwearSrc,
      pairEyeAuthoring: eyeB.eyewearAuthoring,
      pairHatAuthoring: hatB.headwearAuthoring,
      pairEyeFit: nativeSession.adapt(eyeFit),
      pairHatFit: headwearSession.adapt(hatFit),
      eyewearSrc: eyeB.eyewearSrc,
      eyewearAuthoring: eyeB.eyewearAuthoring,
      headwearSrc: hatB.headwearSrc,
      headwearAuthoring: hatB.headwearAuthoring,
      fit: cleaned,
      nativeFit: activeSession.adapt(cleaned),
      nativeFitText: activeSession.text(cleaned),
      scalePercent: Math.round(cleaned.scale * 100),
      faceVisible: false,
      status: '正面开始。帽子和眼镜一起戴。',
      colorChoices: materials.colorChoices(state.activeId),
      colorEmptyText: '这件还没有其他颜色。'
    }, shellView(state)));
    this.refreshPersonalFit();
    if (restart && this.visible) return this.start();
  },
  onCoverage(e) {
    const level = e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.id : 'all';
    this.look = patient.setCoverage(this.look, level);
    this.setData(shellView(this.look));
  },
  category(e) {
    const category = e.currentTarget.dataset.id;
    const items = ITEMS.filter(x => x.category === category);
    const first = items.find(x => x.assetPath);
    if (first) this.select(first.id);
    else {
      this.stop();
      this.setData({ category, items, verifiedEye: false, verifiedHeadwear: false, pair: false, name: (CATEGORIES.find(x => x.id === category)?.name || '此类素材') + ' · 暂未开放', status: items[0]?.reason || '此类资源尚未集成' });
    }
  },
  choose(e) {
    const id = e.currentTarget.dataset.id;
    const item = get(id);
    if (!item?.assetPath) { wx.showToast({ title: '此款尚未完成资源集成', icon: 'none' }); return; }
    if (!this.look) this.look = patient.create();
    if (!patient.ready(item)) {
      this.look = patient.forceSingle(this.look, id);
      this.look.combo = false;
      this.select(id);
      return;
    }
    const next = patient.wear(this.look, id);
    this.look = next;
    if (patient.needsPair(next)) this.mountPair(next);
    else this.select(id);
  },
  onPatientCat(e) {
    const id = e.currentTarget.dataset.id;
    const cat = patient.categoryById(id);
    if (!cat || !this.look) return;
    this.look = patient.setCategory(this.look, id);
    this.setData(shellView(this.look));
    if (!cat.ready) wx.showToast({ title: cat.reason, icon: 'none' });
  },
  onRegion(e) {
    if (!this.look) return;
    this.look = patient.setRegion(this.look, e.currentTarget.dataset.id);
    this.setData(shellView(this.look));
  },
  onColor(e) {
    const id = e.currentTarget.dataset.id;
    if (!id || id === this.data.selected) return;
    this.choose({ currentTarget: { dataset: { id } } });
  },
  onCombo() {
    if (!this.look) return;
    const wasPair = patient.needsPair(this.look);
    this.look = patient.toggleCombo(this.look);
    if (!this.look.combo && wasPair) { this.select(this.look.activeId || this.data.selected); return; }
    this.setData(shellView(this.look));
  },
  onTune() { this.togglePrecise(); },
  togglePrecise() {
    this._gesture = null;
    this.setData({ preciseOpen: !this.data.preciseOpen, swapOpen: false, fineOpen: false });
  },
  onSwap() {
    this._gesture = null;
    this.setData({ swapOpen: !this.data.swapOpen, fineOpen: false });
    if (this.look && this.look.tuneOpen) { this.look = patient.setTune(this.look, false); this.setData(shellView(this.look)); }
  },
  closeDrawers() {
    this._gesture = null;
    if (this.data.saveOpen || this.data.phase === 'save') { this.onSkipSave(); return; }
    if (this.look && this.look.tuneOpen) this.look = patient.setTune(this.look, false);
    this.setData(Object.assign({ swapOpen: false, fineOpen: false }, this.look ? shellView(this.look) : {}));
  },
  phaseNo() { return this.stepFor(this.data); },
  toTry() {
    if (this.look) this.look = patient.setLatch(patient.setHold(this.look, false), false);
    const patch = Object.assign({ phase: 'try', showOriginal: false, saveOpen: false }, this.look ? shellView(this.look) : {});
    this.setData(this.rememberStep(patch));
  },
  toCompare() {
    this._gesture = null;
    if (this.look) this.look = patient.setTune(patient.setLatch(patient.setHold(this.look, false), true), false);
    const patch = Object.assign({ phase: 'compare', showOriginal: true, swapOpen: false, fineOpen: false, preciseOpen: false, saveOpen: false }, this.look ? shellView(this.look) : {});
    this.setData(this.rememberStep(patch));
  },
  showRaw() {
    if (this.look) this.look = patient.setLatch(this.look, true);
    this.setData(Object.assign({ showOriginal: true }, this.look ? shellView(this.look) : {}));
  },
  showStyled() {
    if (this.look) this.look = patient.setLatch(patient.setHold(this.look, false), false);
    this.setData(Object.assign({ showOriginal: false }, this.look ? shellView(this.look) : {}));
  },
  toFinish() {
    if (this.data.phase !== 'save') this._phaseBack = this.data.phase;
    const patch = { phase: 'save', saveOpen: true, swapOpen: false, looks: readLooks(), savedHint: '', saveOk: false };
    this.setData(this.rememberStep(patch));
  },
  // 现场没带 debug 参数时的兜底：长按「实时 AR」徽标两秒开启诊断。
  onUnlockDeveloper() {
    if (this.data.developer) return;
    this.setData({ developer: true, cubeDebug: true, debugOpen: true });
    try { wx.showToast({ title: '诊断已开启', icon: 'none' }); } catch (e) {}
  },
  onJump(e) {
    const n = Number(e.currentTarget.dataset.step);
    if (!n || n >= this.phaseNo()) return;
    if (n === 7) { this.toCompare(); return; }
    if (n === 6) { this.toTry(); return; }
    const names = { 2: 'concern', 3: 'prefer', 4: 'browse', 5: 'browse' };
    if (n === 1) { wx.reLaunch({ url: '/pages/index/index' }); return; }
    wx.redirectTo({ url: '/packageTryon3d/pages/home/home?step=' + (names[n] || 'browse') });
  },
  onBackStep() {
    if (this.data.phase === 'save' || this.data.saveOpen) { this.onSkipSave(); return; }
    if (this.data.phase === 'compare') { this.toTry(); return; }
    wx.navigateBack({ fail() { wx.redirectTo({ url: '/packageTryon3d/pages/home/home?step=browse' }); } });
  },
  finishWithoutSave() { this.onSkipSave(); this.onEnd(); },
  onCompareStart() {
    if (!this.data.mounted || !this.look) return;
    this._compareDownAt = Date.now();
    this.look = patient.setHold(this.look, true);
    this.setData(Object.assign({ showOriginal: true }, shellView(this.look)));
  },
  onCompareEnd() {
    if (!this._compareDownAt || !this.look) return;
    const held = Date.now() - this._compareDownAt;
    this._compareDownAt = 0;
    let next = patient.setHold(this.look, false);
    if (held < 280) next = patient.toggleLatch(next);
    this.look = next;
    this.setData(Object.assign({ showOriginal: patient.isComparing(next) }, shellView(next)));
  },
  gestureReady() {
    return this.data.phase === 'try' && !!this.data.mounted && !this.data.showOriginal && !this.data.swapOpen && !this.data.saveOpen && !this.data.showPrep && this.data.canTune !== false;
  },
  claimGesture(e) {
    const source = (e && e._gestureSource) || 'view';
    if (this._gestureLock && this._gestureLock !== source) return false;
    this._gestureLock = source;
    return true;
  },
  onGestureStart(e) {
    if (this.data.autoBusy) return;
    if (!this.gestureReady()) { this._gesture = null; this._gestureLock = null; return; }
    if (!this.claimGesture(e)) return;
    this._gesture = gesture.begin(gesture.eventTouches(e), this.data.fit);
  },
  onGestureMove(e) {
    if (this.data.autoBusy) return;
    if (!this.gestureReady()) { this._gesture = null; this._gestureLock = null; return; }
    if (!this.claimGesture(e)) return;
    const touches = gesture.eventTouches(e);
    const next = gesture.step(this._gesture, touches);
    if (next.action === 'rebuild' || !this._gesture) {
      this._gesture = gesture.begin(touches, this.data.fit);
      return;
    }
    if (next.action !== 'apply') return;
    this.applyFit(Object.assign({}, this.data.fit, next.fit));
  },
  onGestureEnd(e) {
    if (e && (e.type === 'touchcancel' || e._gestureCancelled)) { this._gesture = null; this._gestureLock = null; return; }
    const source = (e && e._gestureSource) || 'view';
    if (this._gestureLock && source !== this._gestureLock) return;
    const touches = gesture.eventTouches(e);
    if (this.gestureReady() && touches.length) this._gesture = gesture.begin(touches, this.data.fit);
    else { this._gesture = null; this._gestureLock = null; }
  },
  bindSceneGestures() {
    let host = null;
    try { host = this.component(); } catch (e) { host = null; }
    const scene = host && host.scene;
    if (!scene || !scene.event || typeof scene.event.add !== 'function') return;
    if (this._gestureScene === scene) return;
    this.unbindSceneGestures();
    const listen = (kind) => (evt) => {
      const payload = { touches: gesture.eventTouches(evt), _gestureSource: 'scene', _gestureCancelled: kind === 'cancel' };
      if (kind === 'start') this.onGestureStart(payload);
      else if (kind === 'move') this.onGestureMove(payload);
      else this.onGestureEnd(payload);
    };
    this._sceneTouch = {
      touchstart: listen('start'),
      touchmove: listen('move'),
      touchend: listen('end'),
      touchcancel: listen('cancel')
    };
    this._gestureScene = scene;
    for (const name of Object.keys(this._sceneTouch)) {
      try { scene.event.add(name, this._sceneTouch[name]); }
      catch (e) { this.unbindSceneGestures(); return; }
    }
  },
  unbindSceneGestures() {
    const scene = this._gestureScene;
    const handlers = this._sceneTouch;
    this._gestureScene = null;
    this._sceneTouch = null;
    if (!scene || !scene.event || !handlers || typeof scene.event.remove !== 'function') return;
    for (const name of Object.keys(handlers)) {
      try { scene.event.remove(name, handlers[name]); } catch (e) {}
    }
  },
  nudgeScale(e) {
    if (this.data.canTune === false) return;
    const step = Number(e.currentTarget.dataset.step);
    if (!Number.isFinite(step) || !step) return;
    this.applyFit(Object.assign({}, this.data.fit, { scale: gesture.clampScale(Number(this.data.fit.scale) + step) }));
  },
  onScale(e) {
    if (this.data.canTune === false) return;
    const raw = Number(e.detail && e.detail.value);
    if (!Number.isFinite(raw)) return;
    this.applyFit(Object.assign({}, this.data.fit, { scale: gesture.clampScale(raw / 100) }));
  },
  onWornChip(e) {
    const id = e.currentTarget.dataset.id;
    const item = get(id);
    if (!item || !this.look || !this.look.worn.some(w => w.id === id)) return;
    this._gesture = null;
    this.look = Object.assign({}, this.look, { activeId: id });
    const hat = item.verifiedPath === 'verified-headwear';
    const stored = (this.data.fits || {})[id] || (hat ? this.hatFitStore.read(id) : this.fitStore.read(id)) || cleanFit();
    this.setData(Object.assign({
      pairActive: hat ? 'hat' : 'eye',
      selected: id,
      name: item.name,
      category: item.category,
      colorChoices: materials.colorChoices(id)
    }, shellView(this.look)));
    this.applyFit(stored);
  },
  onStatus(e) {
    this.bindSceneGestures();
    let patch;
    if (this.data.pair || this.data.verifiedHeadwear || this.data.verifiedEye) {
      const n = Object.assign({}, this.data.nativeStatus, e.detail);
      const ready = !!(n.arReady && n.modelLoaded);
      let status;
      if (this.data.inspect) status = '模拟姿态检查 · 未开启相机';
      else if (this.data.showOriginal) status = '正在看原来的画面';
      else if (!ready) status = this.data.pair ? '正在准备眼镜和帽子…' : (this.data.verifiedHeadwear ? '正在准备帽子…' : '正在准备眼镜…');
      else if (n.trackerActive) status = '可以试戴了';
      else status = '请把脸放在画面中间';
      // 追踪在切素材/瞬间遮挡时会短暂掉线，不能立刻喊"请把脸放中间"。
      const now = Date.now();
      if (n.trackerActive) { this._faceMissSince = 0; }
      else if (!this._faceMissSince) { this._faceMissSince = now; }
      const missed = !n.trackerActive && this._faceMissSince && now - this._faceMissSince > 900;
      const faceVisible = this.data.inspect ? true : (!!n.trackerActive || !missed);
      if (!n.trackerActive && !missed) status = this.data.status || '正在跟随你的脸…';
      patch = { nativeStatus: n, ready: this.data.inspect ? !!n.modelLoaded : ready, faceVisible, status: missed ? '请把脸放在画面中间' : status, error: n.error || '', fps: n.fps || 0 };
    } else {
      patch = { status: this.data.inspect ? '模拟姿态检查 · 未开启相机' : e.detail.message, error: e.detail.error || '', ready: e.detail.ready, faceVisible: e.detail.faceVisible };
    }
    this.rememberStep(patch);
    this.decoratePrep(patch);
    this.setData(patch);
    if ((this.data.pair || this.data.verifiedHeadwear || this.data.verifiedEye) && this.data.developer) {
      const c = this.component();
      if (c?.readDiagnostics) this.setData({ diagnosticText: JSON.stringify(c.readDiagnostics(), null, 2) });
    }
  },
  onFailure(e) {
    const patch = { mounted: false, starting: false, faceVisible: false, ready: false, status: e.detail.message, error: e.detail.code, showPrep: true, prepOut: false };
    this.clearPrep();
    this.setData(patch);
  },
  onMetrics(e) { this.setData({ fps: e.detail.fps }); },
  onDiagnostics(e) { if (!this.data.developer) return; const d = e.detail; this.setData({ diagnostic: d, diagnosticText: JSON.stringify(d, null, 2) }); },
  occlusion(e) { if (this.data.developer) this.setData({ occlusionMode: e.currentTarget.dataset.mode, proxyDebug: false, axesDebug: false }); },
  adjustProxy(e) { if (this.data.developer) this.setData({ proxyScale: Math.max(.85, Math.min(1.08, this.data.proxyScale + Number(e.currentTarget.dataset.step))) }); },
  toggleProxy() { if (this.data.developer) this.setData({ proxyDebug: !this.data.proxyDebug }); },
  toggleAxes() { if (this.data.developer) this.setData({ axesDebug: !this.data.axesDebug }); },
  toggleCubes() { if (this.data.cubeDebug) this.setData({ showCubes: !this.data.showCubes }); },
  originalStart() { this.setData({ showOriginal: true }); },
  originalEnd() { this.setData({ showOriginal: false }); },
  toggleFine() { this.onTune(); },
  toggleDebug() { if (this.data.debugOpen) this.cancelFitProbe(); this.setData({ debugOpen: !this.data.debugOpen, ...(this.data.debugOpen ? { proxyDebug: false, axesDebug: false } : {}) }); },
  adjust(e) {
    const axis = e.currentTarget.dataset.axis;
    const step = Number(e.currentTarget.dataset.step);
    if (!['offsetX', 'offsetY', 'offsetZ', 'scale', 'rotation', 'pitchOffset', 'yawOffset', 'rollOffset'].includes(axis) || !Number.isFinite(step)) return;
    if ((this.data.verifiedEye || this.data.verifiedHeadwear || this.data.pair) && !['offsetX', 'offsetY', 'offsetZ', 'scale'].includes(axis)) return;
    const value = this.data.fit[axis] + step;
    this.applyFit(Object.assign({}, this.data.fit, { [axis]: axis === 'scale' ? gesture.clampScale(value) : value }));
  },
  reset() { this.applyFit(cleanFit()); },
  inspectAngle(e) {
    if (this.data.inspect) this.setData({
      yaw: Number(e.currentTarget.dataset.yaw) || 0,
      pitch: Number(e.currentTarget.dataset.pitch) || 0,
      roll: Number(e.currentTarget.dataset.roll) || 0,
      nativeRotation: [Number(e.currentTarget.dataset.pitch) || 0, Number(e.currentTarget.dataset.yaw) || 0, Number(e.currentTarget.dataset.roll) || 0].join(' ')
    });
  },
  save() {
    if (this.data.inspect || !this.data.faceVisible || !this.data.ready || this.data.showOriginal) return;
    const item = get(this.data.selected);
    const p = this.store.save({
      mode: 'live',
      name: item.name,
      modelId: item.id,
      assetRevision: this.data.verifiedHeadwear ? headwearSession.REVISION : this.data.verifiedEye ? nativeSession.REVISION : item.assetRevision,
      provider: 'local-xr',
      fit: this.data.fit
    });
    if (!p) { wx.showToast({ title: '保存失败，请检查本机空间', icon: 'none' }); return; }
    wx.showToast({ title: '选择已保存', icon: 'success' });
  },
  onAskSave() {
    if (this.data.phase !== 'save') this._phaseBack = this.data.phase;
    this.setData(this.rememberStep({ saveOpen: true, phase: 'save', swapOpen: false, looks: readLooks(), saveOk: false }));
  },
  onSkipSave() {
    const phase = this._phaseBack === 'compare' ? 'compare' : 'try';
    const patch = { saveOpen: false, phase };
    this.setData(this.rememberStep(patch));
  },
  confirmSave() {
    const fits = Object.assign({}, this.data.fits, { [this.data.selected]: this.data.fit });
    if (this.data.pair) {
      if (this.data.pairActive === 'eye') fits[this.data.pairEyeId] = this.data.fit;
      if (this.data.pairActive === 'hat') fits[this.data.pairHatId] = this.data.fit;
    }
    const record = patient.buildSaveRecord(this.look, fits, Date.now());
    if (!record) { this.setData({ saveOpen: true, phase: 'save', saveOk: false, savedHint: '还没有戴上东西。可以不保存，直接完成。' }); return; }
    const looks = readLooks();
    looks.unshift(record);
    const trimmed = looks.slice(0, 20);
    try {
      wx.setStorageSync(patientPath.SAVED_LOOKS_KEY, trimmed);
      record.items.forEach(item => {
        const known = get(item.id);
        if (!known) return;
        this.store.save({
          mode: 'live',
          name: known.name,
          modelId: known.id,
          assetRevision: known.verifiedPath === 'verified-headwear' ? headwearSession.REVISION : (known.category === 'eyewear' ? nativeSession.REVISION : known.assetRevision),
          provider: 'local-xr',
          fit: item
        });
      });
      this.setData({ looks: trimmed, saveOpen: true, phase: 'save', saveOk: true, savedHint: '已留在这台手机上', status: '已留在这台手机上' });
    } catch (e) {
      this.setData({ saveOpen: true, phase: 'save', saveOk: false, savedHint: '没有保存成功。可以稍后再试，也可以不保存。', status: '没有保存成功。可以稍后再试，也可以不保存。' });
    }
  },
  onApplySaved(e) {
    const id = e.currentTarget.dataset.id;
    const record = (this.data.looks || []).find(item => item.id === id);
    if (!record) return;
    const fits = Object.assign({}, this.data.fits);
    record.items.forEach(item => { fits[item.id] = { offsetX: item.offsetX, offsetY: item.offsetY, offsetZ: item.offsetZ, scale: item.scale, pitchOffset: item.pitchOffset, yawOffset: item.yawOffset }; });
    this.look = patient.applySaved(this.look, record);
    // Seed the restored active fit before mountPair snapshots the current item.
    // Otherwise its pre-restore/reset fit overwrites the saved fit for that id.
    this.setData(this.rememberStep({ fits, selected: this.look.activeId, fit: fits[this.look.activeId] || cleanFit(), saveOpen: false, phase: 'try' }));
    if (patient.needsPair(this.look)) this.mountPair(this.look);
    else this.select(this.look.activeId, fits[this.look.activeId]);
  },
  onDeleteSaved(e) {
    const id = e.currentTarget.dataset.id;
    const looks = (this.data.looks || []).filter(item => item.id !== id);
    try { wx.setStorageSync(patientPath.SAVED_LOOKS_KEY, looks); } catch (err) {}
    this.setData({ looks });
  },
  onClear() {
    if (this.look) this.look = patient.clearWorn(this.look);
    this.stop();
    this.setData(Object.assign({ status: '先不戴了。可以再选一件。' }, this.look ? shellView(this.look) : {}));
  },
  dismissTip() {
    try { wx.setStorageSync(patientPath.TIP_ACK_KEY, 1); } catch (e) {}
    this.setData({ showTip: false });
  },
  onEnd() {
    wx.navigateBack({ fail() { wx.reLaunch({ url: '/pages/index/index' }); } });
  },
  settings() { wx.openSetting({}); },
  noop() {},
  ...probeMethods,
  ...personalMethods,
  ...autoMethods
});
