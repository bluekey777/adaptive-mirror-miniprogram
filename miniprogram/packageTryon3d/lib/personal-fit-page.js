const personal = require('./personal-fit');
const personalData = { personalOpen: false, personalProfiles: personal.profiles(), personalRows: [],
  personalFamilyLabel: '眼镜', personalDirty: false, personalMessage: '' };
function family(page) {
  return page.data.verifiedHeadwear || (page.data.pair && page.data.pairActive === 'hat') ? 'headwear' : 'eyewear';
}
const personalMethods = {
  initPersonalFit(api) {
    this._personalStore = personal.createStore(api);
    this._savedPersonal = this._personalStore.read();
    this.setData({ personalProfiles: personal.profiles(this._savedPersonal) });
    this.refreshPersonalFit();
  },
  refreshPersonalFit() {
    const key = family(this), profile = personal.profiles(this.data.personalProfiles);
    const rendered = this.renderFeatureProfiles(profile);
    const labels = { width: '宽度', height: '高度', depth: '深度' };
    this.setData({ personalRenderProfiles: rendered, personalFamilyLabel: key === 'headwear' ? '头部素材' : '眼镜',
      personalRows: personal.AXES.map(axis => ({ axis, label: labels[axis], percent: Math.round(rendered[key][axis] * 100) })),
      personalDirty: JSON.stringify(profile) !== JSON.stringify(personal.profiles(this._savedPersonal)) || this.featureDirty() });
    this.updateFeatureView();
  },
  togglePersonalFit() {
    this.cancelAutoFit();
    if (this.data.fitProbeBusy) this.cancelFitProbe();
    this.setData({ personalOpen: !this.data.personalOpen, fitProbeOpen: false });
    this.refreshPersonalFit();
  },
  onPersonalDimension(e) {
    if (!(this.data.verifiedEye || this.data.verifiedHeadwear || this.data.pair) || this.data.fitProbeBusy || this.data.autoBusy) return;
    const axis = e.currentTarget.dataset.axis, value = Number(e.detail.value);
    if (!personal.AXES.includes(axis) || !Number.isFinite(value)) return;
    const key = family(this), profiles = personal.profiles(this.data.personalProfiles);
    if (!this.editFeatureWidth(axis, value / 100)) profiles[key] = personal.clean(Object.assign({}, profiles[key], { [axis]: value / 100 }));
    this.setData({ personalProfiles: profiles, personalMessage: '当前为预览，满意后点击“保存个人校准”。' });
    this.refreshPersonalFit();
  },
  savePersonalFit() {
    if (this.data.autoBusy) return;
    if (!this._personalStore) return;
    const featureError = this.featureSaveError();
    if (featureError) { this.setData({ personalMessage: featureError }); return; }
    const profiles = personal.profiles(this.data.personalProfiles);
    const baseOk = this._personalStore.save(profiles);
    const ok = baseOk && this.saveFeatureFit();
    if (baseOk) this._savedPersonal = personal.profiles(profiles);
    this.setData({ personalMessage: ok ? '个人校准已保存在本机；量尺会按素材分别生成宽度建议。' : '尚未全部保存，当前预览仍在；请重试。' });
    this.refreshPersonalFit();
  },
  discardPersonalFit() {
    this.cancelAutoFit();
    this.discardFeatureFit();
    this.setData({ personalProfiles: personal.profiles(this._savedPersonal), personalMessage: '已回到上次保存的个人校准。' });
    this.refreshPersonalFit();
  },
  resetPersonalFamily() {
    this.cancelAutoFit();
    const profiles = personal.profiles(this.data.personalProfiles);
    this.resetFeatureFamily(family(this));
    profiles[family(this)] = personal.clean();
    this.setData({ personalProfiles: profiles, personalMessage: '当前这类已恢复 100%；点击保存后下次也会保持默认。' });
    this.refreshPersonalFit();
  },
  clearPersonalFit() {
    this.cancelAutoFit();
    if (!this._personalStore) return;
    const defaults = personal.profiles();
    if (!this.clearFeatureFit()) { this.setData({ personalMessage: '个人量尺未清空，请重试后再换人。' }); return; }
    if (!this._personalStore.save(defaults)) { this.setData({ personalMessage: '清空未成功，请重试。' }); return; }
    this._savedPersonal = defaults;
    this.setData({ personalProfiles: personal.profiles(), personalMessage: '已清空两类个人校准；可以为下一位体验者重新调整。' });
    this.refreshPersonalFit();
  }
};
module.exports = { personalData, personalMethods };
