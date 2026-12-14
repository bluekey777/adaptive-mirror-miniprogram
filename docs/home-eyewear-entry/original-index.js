const kumoTheme=require('../../lib/kumo-theme')
const { getPhotoSession } = require('../../lib/photo-session')
const { DEVELOPMENT_MODE } = require('../../data/runtime-mode')
const { openPage } = require('../../lib/navigation')
const { STYLES, CATEGORIES, getStyle } = require('../../data/styles')
const { getStore } = require('../../lib/demo-store')
const { BUILD_TAG } = require('../../data/build')

Page({
  data: {
    developmentMode:DEVELOPMENT_MODE, aboutOpen: false, catalogOpen: false, debugOpen: false, planCount: 0, hasDraft: false, editingPlan: false, categories: CATEGORIES, selectedCategory: 'all', visibleStyles: STYLES,
    selectedStyle: STYLES[0].id, selectedName: STYLES[0].name,
    selectedRegion: STYLES[0].region, selectedNote: STYLES[0].note,
    selectedSrc: STYLES[0].src, selectedCategoryLabel: `${STYLES[0].categoryLabel} / 全部`, buildTag: BUILD_TAG
  },
  onShow() { kumoTheme.apply(this);
    const store = getStore(), needs = store.getNeeds()
    this.setData({ editingPlan: Boolean(store.getEditingId()), planCount: store.getPlans().length, hasDraft: needs.concerns.length > 0 || Boolean(needs.scene) })
  },
  startSelection() { openPage('/pages/concern/concern') },
  openHat() { openPage('/packageTryon3d/pages/home/home') },
  startTrial() { openPage('/pages/preferences/preferences?exhibit=1') },
  startNew() { getPhotoSession().clear(); getStore().startNew(); openPage('/pages/concern/concern') },
  startDemo(e) { getPhotoSession().clear(); getStore().startDemo(e && e.currentTarget && e.currentTarget.dataset.case); openPage('/pages/concern/concern') },
  openPlans() { openPage('/packageTryon3d/pages/plans/plans') },
  toggleAbout() { this.setData({aboutOpen:!this.data.aboutOpen}) },
  toggleCatalog() { this.setData({ catalogOpen: !this.data.catalogOpen }) },
  toggleDiagnostics() { if(!DEVELOPMENT_MODE)return; this.setData({ debugOpen: !this.data.debugOpen }) },
  followUp() { wx.showModal({ title: '随访待接入', content: '本轮仅演示个体化选择和本地计划。尚未接入临床随访、正式量表或护理审核记录。', showCancel: false }) },
  chooseCategory(event) {
    const category = event.currentTarget.dataset.category
    if (!CATEGORIES.some(item => item.id === category)) return
    const visibleStyles = category === 'all' ? STYLES : STYLES.filter(item => item.category === category)
    const selected = visibleStyles.find(item => item.id === this.data.selectedStyle) || visibleStyles[0]
    const label = category === 'all' ? `${selected.categoryLabel} / 全部` : selected.categoryLabel
    this.setData({ selectedCategory: category, visibleStyles,
      selectedStyle: selected.id, selectedName: selected.name, selectedRegion: selected.region,
      selectedNote: selected.note, selectedSrc: selected.src, selectedCategoryLabel: label })
  },
  chooseStyle(event) {
    const id = event.currentTarget.dataset.style
    const style = STYLES.find(item => item.id === id)
    if (!style) return
    this.setData({ selectedStyle: style.id, selectedName: style.name, selectedRegion: style.region,
      selectedNote: style.note, selectedSrc: style.src,
      selectedCategoryLabel: this.data.selectedCategory === 'all' ? `${style.categoryLabel} / 全部` : style.categoryLabel })
  },
  openLive() { openPage('/packageTryon3d/pages/live-ar/live-ar') },
  openPhoto() {
    getStore().endEditing(); getStore().selectStyle(this.data.selectedStyle)
    openPage(`/pages/photo/photo?style=${encodeURIComponent(getStyle(this.data.selectedStyle).id)}`)
  }
})
