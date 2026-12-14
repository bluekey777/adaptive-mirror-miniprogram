const path = require('../../../lib/patient-path');
const materials = require('../../logic/patient-materials');
const flow = require('../../logic/soft-flow');
const preference = require('../../logic/preference-interpreter');
const { createClient } = require('../../services/preference-client');
const { openPage } = require('../../../lib/navigation');

function readList(key) {
  try {
    const value = wx.getStorageSync(key);
    return Array.isArray(value) ? value : [];
  } catch (e) {
    return [];
  }
}

function named(list, id) {
  return (list.find(item => item.id === id) || {}).name || '';
}

function dress(cards) {
  return cards.map((item, index) => Object.assign({}, item, {
    stagger: index < 6,
    delay: index < 6 ? index * 35 : 0
  }));
}

Page({
  data: {
    debug: false,
    step: 'concern',
    flowClass: '',
    segs: path.progressSegs(2),
    regions: materials.REGIONS.map(item => ({ id: item.id, name: item.name, on: false })),
    scenes: materials.SCENES.map(item => ({ id: item.id, name: item.name, icon: item.icon, on: false })),
    styles: materials.STYLES.map(item => ({ id: item.id, name: item.name, on: false })),
    regionIds: [],
    scene: '',
    style: '',
    prefText: '未选择',
    description: '',
    descriptionCount: 0,
    recommendationMode: 'structured',
    semanticBusy: false,
    semanticNotice: '',
    semanticTags: [],
    semanticMock: false,
    semanticSafety: '',
    cards: [],
    recommendationNotices: [],
    plannedOpen: false,
    plannedMaterials: materials.plannedItems(),
    canLoadMore: false,
    showAll: false,
    browseCategoryId: 'all',
    browseCategories: [],
    browseEmptyText: '',
    selectedId: '',
    selectedCard: null,
    tryMode: 'ar',
    photoPath: '',
    photoCompare: false,
    photoSheet: false,
    photoKind: '',
    photoSheetNote: '',
    plans: [],
    savedHint: ''
  },
  onLoad(query) {
    const allowed = ['concern', 'prefer', 'browse', 'photo', 'end'];
    const requested = query && query.step === 'mode' ? 'browse' : (query && query.step);
    const step = allowed.indexOf(requested) >= 0 ? requested : 'concern';
    let intake = {};
    try { intake = wx.getStorageSync(path.INTAKE_KEY) || {}; } catch (e) { intake = {}; }
    const regionIds = materials.REGIONS.filter(x => Array.isArray(intake.regions) && intake.regions.includes(x.id)).map(x => x.id);
    const scene = materials.SCENES.some(x => x.id === intake.scene) ? intake.scene : '';
    const style = materials.STYLES.some(x => x.id === intake.style) ? intake.style : '';
    const restored = materials.getMaterial(intake.materialId);
    const selectedId = restored && restored.tryOn ? restored.id : '';
    this._textSelection = preference.validateSelection(intake.textSelection);
    this.data.recommendationMode = intake.recommendationMode === 'text' ? 'text' : 'structured';
    this.data.regionIds = regionIds;
    this.data.scene = scene;
    this.data.style = style;
    this.data.selectedId = selectedId;
    this.data.browseCategoryId = materials.browseCategories().some(x=>x.id===intake.browseCategoryId) ? intake.browseCategoryId : 'all';
    this.ensureMotion();
    this.setData({
      debug: path.isDebug(query),
      plans: readList(path.PLAN_KEY),
      step,
      flowClass: '',
      recommendationMode: this.data.recommendationMode,
      regionIds,
      scene,
      style,
      selectedId,
      tryMode: 'ar',
      regions: materials.REGIONS.map(item => ({ id: item.id, name: item.name, on: regionIds.indexOf(item.id) >= 0 })),
      scenes: materials.SCENES.map(item => ({ id: item.id, name: item.name, icon: item.icon, on: item.id === scene })),
      styles: materials.STYLES.map(item => ({ id: item.id, name: item.name, on: item.id === style })),
      prefText: this.prefText(scene, style),
      segs: path.progressSegs(this.stepNo(step, false))
    });
    if (step === 'browse' || step === 'photo' || step === 'end') this.paintCards(intake.browseAll === true);
  },
  onShow() {
    wx.setNavigationBarColor({ frontColor: '#000000', backgroundColor: '#E7EEF4' });
    this._arLockUntil = 0;
    this.setData({ plans: readList(path.PLAN_KEY) });
  },
  onHide() { this.cancelSemantic(); },
  onUnload() {
    this.cancelSemantic();
    if (this._preferenceClient) this._preferenceClient.dispose();
    this._preferenceClient = null;
    if (this.motion) this.motion.dispose();
    this.motion = null;
  },
  ensureMotion() {
    if (this.motion) return;
    this.motion = flow.createController({
      onPhase: (flowClass) => this.setData({ flowClass })
    });
  },
  stepNo(step, photoCompare) {
    if (step === 'end') return 8;
    if (step === 'photo') return photoCompare ? 7 : 6;
    if (step === 'mode') return 4;
    return { concern: 2, prefer: 3, browse: 4 }[step] || 2;
  },
  currentNo() { return this.stepNo(this.data.step, this.data.photoCompare); },
  applyStep(step, extra) {
    const patch = Object.assign({}, extra || {});
    const photoCompare = Object.prototype.hasOwnProperty.call(patch, 'photoCompare')
      ? patch.photoCompare
      : (step === 'photo' ? this.data.photoCompare : false);
    if (step !== 'photo') patch.photoCompare = false;
    patch.step = step;
    patch.segs = path.progressSegs(this.stepNo(step, photoCompare));
    this.setData(patch);
  },
  showStep(step, extra) {
    if (step === 'mode') step = 'browse';
    this.applyStep(step, extra);
  },
  go(step, extra) {
    this.ensureMotion();
    if (this.motion.locked()) return false;
    const patch = Object.assign({}, extra || {});
    const photoCompare = Object.prototype.hasOwnProperty.call(patch, 'photoCompare')
      ? patch.photoCompare
      : (step === 'photo' ? this.data.photoCompare : false);
    const nextNo = this.stepNo(step, photoCompare);
    const dir = flow.direction(this.currentNo(), nextNo);
    this.setData({ segs: path.progressSegs(nextNo) });
    return this.motion.start(dir, (flowClass) => {
      patch.flowClass = flowClass;
      this.applyStep(step, patch);
    });
  },
  prefText(scene, style) {
    const parts = [named(materials.SCENES, scene), named(materials.STYLES, style)].filter(Boolean);
    return parts.length ? parts.join(' · ') : '未选择';
  },
  intake() {
    const value = { regions: this.data.regionIds, scene: this.data.scene, style: this.data.style, materialId: this.data.selectedId, browseAll: this.data.showAll, browseCategoryId: this.data.showAll ? this.data.browseCategoryId : 'all' };
    if (this.data.recommendationMode === 'text') {
      value.recommendationMode = 'text';
      value.textSelection = preference.validateSelection(this._textSelection);
    }
    return value;
  },
  saveIntake() {
    try { wx.setStorageSync(path.INTAKE_KEY, this.intake()); } catch (e) {}
  },
  cardPatch(all) {
    const choices = this.data.recommendationMode === 'text' ? preference.validateSelection(this._textSelection) : this.intake();
    const input = Object.assign({}, choices, { all: !!all, preference: this._acceptedPreference });
    const key = JSON.stringify({ regions: input.regions.slice().sort(), scene: input.scene, style: input.style,
      all: input.all, preference: this._acceptedPreference || null, version: materials.libraryVersion, rules: materials.rules });
    if (this._recommendationKey !== key) {
      this._recommendationKey = key;
      this._recommendation = materials.recommendDetailed(input);
    }
    const result = this._recommendation;
    const limit = all ? (this._browseLimit || 40) : 4;
    const categories = materials.browseCategories();
    const categoryId = all && categories.some(x=>x.id===this.data.browseCategoryId) ? this.data.browseCategoryId : 'all';
    const candidates = all && categoryId !== 'all' ? result.items.filter(x=>x.categoryId===categoryId) : result.items;
    const restored = materials.getMaterial(this.data.selectedId);
    const inCategory = item => item && result.items.some(x=>x.id===item.id) && !(this._acceptedPreference && this._acceptedPreference.confirmedExclusions.includes(item.categoryId)) && (categoryId === 'all' || item.categoryId === categoryId);
    const visible = candidates.slice(0, limit);
    if (all && restored && restored.tryOn && inCategory(restored) && !visible.some(x => x.id === restored.id)) visible.unshift(restored);
    const cards = dress(visible);
    const selectedCard = cards.find(item => item.id === this.data.selectedId) || (all && restored && restored.tryOn && inCategory(restored) ? restored : null);
    return {
      cards,
      recommendationNotices: this.data.recommendationMode === 'text' ? result.notices.filter(x=>!x.startsWith('选择尚未完成')) : result.notices,
      canLoadMore: !!all && candidates.length > limit,
      browseCategoryId: categoryId,
      browseCategories: categories.map(x=>({...x,on:x.id===categoryId,
        count:all?(x.id==='all'?result.items.length:result.items.filter(i=>i.categoryId===x.id).length):x.count,
        excluded:!!all&&!!this._acceptedPreference&&x.id!=='all'&&x.count>0&&!result.items.some(i=>i.categoryId===x.id)})),
      plannedMaterials: materials.plannedItems(categoryId),
      plannedOpen: this.data.plannedOpen || (!!all && categoryId !== 'all' && !cards.length),
      browseEmptyText: cards.length ? '' : all && this._acceptedPreference && (this._acceptedPreference.confirmedExclusions.includes(categoryId) || (categories.find(x=>x.id===categoryId)?.count>0 && !result.items.some(x=>x.categoryId===categoryId))) ? '已按描述排除此品类，可移除对应偏好标签后查看。' : all ? '这一品类正在准备中，可以查看下方筹备素材。' : '暂时没有匹配素材，可调整偏好或浏览全部。',
      showAll: !!all,
      selectedCard,
      selectedId: selectedCard ? selectedCard.id : '',
      prefText: this.data.recommendationMode === 'text' ? '文字需求 · ' + ([...input.regions.map(id=>named(materials.REGIONS,id)), named(materials.SCENES,input.scene), named(materials.STYLES,input.style)].filter(Boolean).join(' · ') || '未指定选项') : this.prefText(this.data.scene, this.data.style)
    };
  },
  paintCards(all) {
    this.setData(this.cardPatch(all));
  },
  toPrefer() {
    this.useStructuredPath(false);
    this.go('prefer');
  },
  skipConcern() {
    this.useStructuredPath(false);
    this.data.regionIds = [];
    this.go('prefer', {
      regionIds: [],
      regions: materials.REGIONS.map(item => ({ id: item.id, name: item.name, on: false }))
    });
  },
  cancelSemantic() {
    this._semanticGeneration = (this._semanticGeneration || 0) + 1;
    if (this._preferenceClient) this._preferenceClient.cancel();
    if (this.data.semanticBusy) this.setData({ semanticBusy: false });
  },
  invalidatePreference() {
    this.cancelSemantic();
    this._acceptedPreference = null;
    this.setData({ semanticTags: [], semanticNotice: '', semanticMock: false });
  },
  onDescriptionInput(e) {
    this.invalidatePreference();
    const description = Array.from(String(e.detail.value || '')).slice(0, 200).join('');
    this.setData({ description, descriptionCount: Array.from(description).length });
  },
  useStructuredPath(returnToConcern = true) {
    this.invalidatePreference();
    this._textSelection = preference.validateSelection(null);
    this.setData({ recommendationMode: 'structured', description: '', descriptionCount: 0, semanticSafety: '' });
    if (returnToConcern) this.go('concern');
  },
  toBrowse() {
    if (this.data.semanticBusy || (this.motion && this.motion.locked())) return;
    this.invalidatePreference();
    this._textSelection = preference.validateSelection(null);
    this.setData({ recommendationMode: 'structured', semanticSafety: '' });
    this.finishBrowse();
  },
  finishBrowse() { this.saveIntake(); this.go('browse', this.cardPatch(false)); },
  semanticModal(options) {
    return new Promise(resolve => {
      try { wx.showModal(Object.assign({}, options, { success: r => resolve(!!r.confirm), fail: () => resolve(false) })); }
      catch (e) { resolve(false); }
    });
  },
  currentSemanticTags() {
    return (this.data.recommendationMode === 'text' ? preference.selectionTags(this._textSelection) : [])
      .concat(this._acceptedPreference ? preference.tags(this._acceptedPreference) : []);
  },
  async generateFromDescription() {
    if (this.data.semanticBusy || (this.motion && this.motion.locked())) return;
    const text = preference.validateText(this.data.description);
    if (!text.ok) {
      wx.showToast({ title: text.reason === 'empty' ? '请先写下造型要求' : text.reason === 'personal-information' ? '请只填写部位和造型要求' : '请检查说明，最多200字', icon: 'none' });
      return;
    }
    this.cancelSemantic();
    this._acceptedPreference = null;
    this._textSelection = preference.validateSelection(null);
    const generation = this._semanticGeneration;
    const current = () => generation === this._semanticGeneration;
    this.setData({ recommendationMode: 'text', semanticBusy: true, semanticTags: [], semanticNotice: '', semanticMock: false,
      semanticSafety: preference.localEvidence(text.text).safety
        ? '如有皮肤破损、佩戴疼痛或贴饰过敏，请先向专业人员确认实体佩戴方式。虚拟试戴不代表实际佩戴安全。' : '' });
    try {
      if (!this._preferenceClient) this._preferenceClient = createClient();
      // The description path is independent: selected tiles are never sent or merged.
      const result = await this._preferenceClient.analyze({ description: text.text, regions: [], scene: '', style: '' });
      if (!current() || result.stale) return;
      const p = preference.validatePreference(result.preference);
      this._textSelection = preference.validateSelection(result.selection);
      if (p.interpretationStatus === 'confirmed') {
        if (p.excludedCategories.length) {
          const names = p.excludedCategories.map(id => materials.browseCategories().find(x => x.id === id).name).join('、');
          const accept = await this.semanticModal({ title: '确认排除品类', content: '说明中可能不希望使用' + names + '。是否从推荐中排除？',
            confirmText: '排除这些', cancelText: '先保留' });
          if (!current()) return;
          p.confirmedExclusions = accept ? p.excludedCategories.slice() : [];
        }
        if (p.excludedContacts.length) {
          const names = p.excludedContacts.map(x => x === 'ear-contact' ? '耳周' : '头部').join('、');
          const accept = await this.semanticModal({ title: '确认接触方式限制', content: '说明明确要求完全避免' + names + '接触。是否排除标记为需要这些接触方式的款式？',
            confirmText: '排除这些', cancelText: '先保留' });
          if (!current()) return;
          p.confirmedExcludedContacts = accept ? p.excludedContacts.slice() : [];
        }
        this._acceptedPreference = preference.tags(p).length ? p : null;
      }
      const tags = this.currentSemanticTags();
      const notice = p.interpretationStatus === 'unavailable' ? '说明暂不能识别，先展示可试戴素材。'
        : !tags.length ? '暂未识别明确需求，可以修改说明或改用选项。' : '已根据说明整理推荐。';
      this.setData({ semanticTags: tags, semanticMock: p.source === 'mock',
        semanticNotice: (p.source === 'mock' ? '模拟识别，仅用于开发验证。' : notice)
          + (result.ambiguities?.length ? ' ' + result.ambiguities.join(' ') : '') });
      this.finishBrowse();
    } catch (e) {
      if (!current()) return;
      this._acceptedPreference = null;
      this._textSelection = preference.validateSelection(null);
      this.setData({ semanticTags: [], semanticNotice: '说明暂不能识别，先展示可试戴素材。' });
      this.finishBrowse();
    } finally { if (current()) this.setData({ semanticBusy: false }); }
  },
  removeSemanticTag(e) {
    const { field, value } = e.currentTarget.dataset;
    if (typeof field !== 'string') return;
    if (field.startsWith('selection.')) {
      const s = preference.validateSelection(this._textSelection),key = field.slice(10);
      if (key === 'regions') s.regions = s.regions.filter(x => x !== value);
      else if (key === 'scene' || key === 'style') s[key] = '';
      else return;
      this._textSelection = s;
    } else {
      if (!this._acceptedPreference) return;
      this._acceptedPreference = preference.removeTag(this._acceptedPreference, field, value);
      if (!preference.tags(this._acceptedPreference).length) this._acceptedPreference = null;
    }
    const tags = this.currentSemanticTags();
    this.setData({ semanticTags: tags, semanticNotice: tags.length ? '已更新识别要求。' : '已移除识别要求，可以修改说明或改用选项。' });
    const patch = this.cardPatch(this.data.showAll);
    patch.cards = patch.cards.map(x => ({ ...x, stagger: false }));
    this.setData(patch);
    this.saveIntake();
  },
  clearSemantic() { this.useStructuredPath(); },
  editDescription() { this.go('concern'); },
  skipPrefer() {
    this.useStructuredPath(false);
    this.data.scene = '';
    this.data.style = '';
    this.go('browse', Object.assign({
      scene: '',
      style: '',
      prefText: '未选择',
      scenes: materials.SCENES.map(item => ({ id: item.id, name: item.name, icon: item.icon, on: false })),
      styles: materials.STYLES.map(item => ({ id: item.id, name: item.name, on: false }))
    }, this.cardPatch(false)));
  },
  back() {
    this.cancelSemantic();
    if (this.motion && this.motion.locked()) return;
    if (this.data.photoSheet) { this.closePhotoSheet(); return; }
    if (this.data.step === 'end') { this.go('photo', { photoCompare: true }); return; }
    if (this.data.step === 'photo' && this.data.photoCompare) { this.go('photo', { photoCompare: false }); return; }
    const prev = { prefer: 'concern', browse: this.data.recommendationMode === 'text' ? 'concern' : 'prefer', photo: 'browse' };
    if (this.data.step === 'concern') {
      wx.navigateBack({ fail() { wx.reLaunch({ url: '/pages/index/index' }); } });
      return;
    }
    const step = prev[this.data.step] || 'concern';
    const extra = step === 'browse' ? this.cardPatch(this.data.showAll) : {};
    this.go(step, extra);
  },
  onJump(e) {
    this.cancelSemantic();
    if (this.motion && this.motion.locked()) return;
    const n = Number(e.currentTarget.dataset.step);
    if (!n || n >= this.currentNo()) return;
    if (n === 1) {
      wx.navigateBack({ fail() { wx.reLaunch({ url: '/pages/index/index' }); } });
      return;
    }
    if (n === 6) { this.go('photo', { photoCompare: false }); return; }
    if (n === 7) { this.go('photo', { photoCompare: true }); return; }
    const map = { 2: 'concern', 3: 'prefer', 4: 'browse', 5: 'browse' };
    const step = this.data.recommendationMode === 'text' && n === 3 ? 'concern' : map[n];
    if (!step) return;
    const extra = step === 'browse' ? this.cardPatch(this.data.showAll) : {};
    this.go(step, extra);
  },
  toggleRegion(e) {
    const id = e.currentTarget.dataset.id;
    if (!materials.REGIONS.some(x => x.id === id)) return;
    this.invalidatePreference();
    const regionIds = this.data.regionIds.slice();
    const at = regionIds.indexOf(id);
    if (at >= 0) regionIds.splice(at, 1);
    else regionIds.push(id);
    this.setData({
      regionIds,
      regions: materials.REGIONS.map(item => ({ id: item.id, name: item.name, on: regionIds.indexOf(item.id) >= 0 }))
    });
  },
  chooseScene(e) {
    const id = e.currentTarget.dataset.id;
    if (!materials.SCENES.some(x => x.id === id)) return;
    this.invalidatePreference();
    const scene = this.data.scene === id ? '' : id;
    this.setData({
      scene,
      prefText: this.prefText(scene, this.data.style),
      scenes: materials.SCENES.map(item => ({ id: item.id, name: item.name, icon: item.icon, on: item.id === scene }))
    });
  },
  chooseStyle(e) {
    const id = e.currentTarget.dataset.id;
    if (!materials.STYLES.some(x => x.id === id)) return;
    this.invalidatePreference();
    const style = this.data.style === id ? '' : id;
    this.setData({
      style,
      prefText: this.prefText(this.data.scene, style),
      styles: materials.STYLES.map(item => ({ id: item.id, name: item.name, on: item.id === style }))
    });
  },
  toggleAll() { this._browseLimit = 40; this.data.browseCategoryId = 'all'; this.paintCards(!this.data.showAll); this.saveIntake(); },
  chooseBrowseCategory(e) {
    const id = e.currentTarget.dataset.id;
    if (!this.data.showAll || !materials.browseCategories().some(x=>x.id===id)) return;
    this._browseLimit = 40;
    this.data.browseCategoryId = id;
    this.paintCards(true);
    this.saveIntake();
  },
  onThumbnailError(e) {
    const { id, src } = e.currentTarget.dataset;
    const item = this.data.cards.find(x=>x.id===id);
    if (!item || item.thumbnail !== src) return;
    const cards = this.data.cards.map(x=>x.id===id ? {...x,thumbnailFailed:true} : x);
    this.setData({cards,selectedCard:this.data.selectedCard?.id===id ? {...this.data.selectedCard,thumbnailFailed:true} : this.data.selectedCard});
  },
  loadMoreMaterials() { this._browseLimit = (this._browseLimit || 40) + 40; this.paintCards(true); },
  togglePlanned() { this.setData({ plannedOpen: !this.data.plannedOpen }); },
  pickMaterial(e) {
    const id = e.currentTarget.dataset.id;
    const resolved = materials.getMaterial(id);
    const selectedCard = resolved && resolved.tryOn ? ((this.data.cards || []).find(item => item.id === resolved.id) || null) : null;
    this.setData({ selectedId: selectedCard ? selectedCard.id : '', selectedCard });
    if (!selectedCard) return;
    this.routeCard(selectedCard);
  },
  routeCard(card) {
    if (!card) {
      wx.showToast({ title: '先点一件造型', icon: 'none' });
      return;
    }
    if (card.route === 'ar' && card.tryOn && card.modelId) {
      this.startAr();
      return;
    }
    if (card.route === 'photo' && card.tryOn) {
      this.openMaterialRoute(card);
      return;
    }
    wx.showToast({ title: '这件暂可浏览，试戴稍后开放', icon: 'none' });
  },
  enterSelected() { this.routeCard(this.data.selectedCard); },
  enterExperience() { this.enterSelected(); },
  enterTryOn() { this.enterSelected(); },
  startAr() {
    const now = Date.now();
    if (this._arLockUntil && now < this._arLockUntil) return;
    const card = this.data.selectedCard;
    if (!card || card.route !== 'ar' || !card.tryOn || !card.modelId) {
      wx.showToast({ title: '这件暂可浏览，试戴稍后开放', icon: 'none' });
      return;
    }
    this._arLockUntil = now + 400;
    this.saveIntake();
    this.openMaterialRoute(card, true);
  },
  openMaterialRoute(card, fromAr) {
    const base = materials.routeUrl(card);
    if (!base) { wx.showToast({ title: '这件暂不可试戴，请重新选择。', icon: 'none' }); return; }
    const now = Date.now();
    if (!fromAr && this._arLockUntil && now < this._arLockUntil) return;
    this._arLockUntil = now + 400;
    this.saveIntake();
    openPage(base + (card.route === 'ar' && this.data.debug ? '&debug=1' : ''), wx);
  },
  openPhotoSheet() {
    const card = this.data.selectedCard;
    if (!card || card.route !== 'photo') return;
    this.saveIntake();
    const colored = !card.photoKind;
    this.setData({
      photoSheet: true,
      photoKind: card.photoKind || '',
      photoSheetNote: colored
        ? '发色分割还没有验收，不会在照片上着色。可以打开照片造型模块，只走已有的发型流程。'
        : '选一张照片，然后进入照片造型。关闭后回到这张列表，选择还在。'
    });
  },
  closePhotoSheet() {
    this.setData({ photoSheet: false });
  },
  chooseHairPhoto() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album'],
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0] && res.tempFiles[0].tempFilePath;
        if (file) this.setData({ photoPath: file });
      },
      fail: () => wx.showToast({ title: '没有选照片，可以稍后再试', icon: 'none' })
    });
  },
  openAiPhoto() {
    const card = this.data.selectedCard || {};
    const kind = card.photoKind === 'hairstyle' ? 'hairstyle' : 'bangs';
    let url = '/packageTryon3d/pages/ai-photo/ai-photo?kind=' + kind;
    if (card.route === 'photo' && !card.photoKind) url += '&from=hair-color';
    this.saveIntake();
    wx.navigateTo({ url });
  },
  choosePhoto() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album'],
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0] && res.tempFiles[0].tempFilePath;
        if (file) this.setData({ photoPath: file, photoCompare: false });
      },
      fail: () => wx.showToast({ title: '没有选照片，可以改用实时试戴', icon: 'none' })
    });
  },
  showPhotoRaw() { this.go('photo', { photoCompare: true }); },
  showPhotoStyled() { this.go('photo', { photoCompare: false }); },
  toFinish() { this.go('end', { savedHint: '' }); },
  savePlan() {
    const card = this.data.selectedCard;
    if (!card) {
      this.setData({ savedHint: '还没有点选素材，可以直接完成。' });
      return;
    }
    const plans = readList(path.PLAN_KEY);
    plans.unshift({
      id: String(Date.now()),
      savedAt: Date.now(),
      materialId: card.id,
      name: card.name,
      desc: card.desc,
      regions: this.data.regionIds.slice(),
      scene: this.data.scene,
      style: this.data.style
    });
    try {
      wx.setStorageSync(path.PLAN_KEY, plans.slice(0, 20));
      this.setData({ plans: plans.slice(0, 20), savedHint: '已留在这台手机上' });
    } catch (e) {
      this.setData({ savedHint: '没有保存成功。可以不保存，直接完成。' });
    }
  },
  finish() {
    wx.navigateBack({ fail() { wx.reLaunch({ url: '/pages/index/index' }); } });
  },
  noop() {}
});
