const kumoTheme=require('../../lib/kumo-theme')
const presentation = require('../../lib/presentation-demo')
const { DEVELOPMENT_MODE } = require('../../data/runtime-mode')
const { openPage } = require('../../lib/navigation')
const { getStore } = require('../../lib/demo-store')
const { SCENES, INTENTS, REGIONS, TYPES, labelFor } = require('../../data/needs')
Page({
  data: { exhibit:false, shownCandidates:[], developmentMode:DEVELOPMENT_MODE, candidates: [], notices: [], summary: '', isDemo: false, expandedId: '', explanationOpen: false, moreOpen: false },
  onLoad() { this.store = getStore() },
  onShow() { presentation.applyChrome('recommendations'); kumoTheme.apply(this);
    const needs = this.store.getNeeds(), result = this.store.recommendations(), selected = this.store.getPreview()
    this.setData({ exhibit:presentation.isActive(), exhibitRegion:needs.concerns.map(c=>labelFor(REGIONS,c.id)).join("、")||"未指定", exhibitScene:labelFor(SCENES,needs.scene), exhibitTypes:needs.types.map(t=>labelFor(TYPES,t)).join("、"), ...result, candidates: result.candidates.map(c => ({ ...presentation.displayStyle(c), chosen:!!(selected && selected.styleIds.includes(c.id)), matchedSummary: c.matchedRegions.join('、'), keyReasons: c.reasons.slice(0,2), exampleCover:needs.origin==='demo' && needs.imageKind==='demo' && c.id==='side-fringe' })), isDemo: needs.origin === 'demo', summary: `${labelFor(SCENES, needs.scene)} · ${labelFor(INTENTS, needs.intent)}`, regionSummary: needs.concerns.length ? needs.concerns.slice().sort((a, b) => b.intensity - a.intensity).map(c => `${labelFor(REGIONS, c.id)} ${c.intensity}/10`).join('、') : '未指定关注区域' })
    this.setData({shownCandidates:this.data.moreOpen?this.data.candidates:this.data.candidates.slice(0,2)})
  },
  toggleMore() { const moreOpen=!this.data.moreOpen;this.setData({moreOpen,shownCandidates:moreOpen?this.data.candidates:this.data.candidates.slice(0,2)}) },
  toggleDetails(e) { const id = e.currentTarget.dataset.id; this.setData({ expandedId: this.data.expandedId === id ? '' : id }) },
  toggleExplanation() { this.setData({ explanationOpen: !this.data.explanationOpen }) },
  preview(e) { const id = e.currentTarget.dataset.id; this.store.selectStyle(id); openPage(`/pages/photo/photo?style=${encodeURIComponent(id)}&workflow=1`) },
  editConcerns() { openPage('/pages/concern/concern') },
  editPreferences() { openPage('/pages/preferences/preferences') },
  browse() { openPage('/pages/photo/photo?browse=1') }
})
