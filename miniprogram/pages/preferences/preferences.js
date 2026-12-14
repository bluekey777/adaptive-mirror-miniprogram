const kumoTheme=require('../../lib/kumo-theme')
const presentation = require('../../lib/presentation-demo')
const { openPage } = require('../../lib/navigation')
const { SCENES, CHANGES, TYPES, INTENTS } = require('../../data/needs')
const { getStore } = require('../../lib/demo-store')
Page({
  data: { exhibit:false, detailsOpen:false, photoSrc:presentation.PHOTO.src, source:presentation.SOURCE, concernLabel:'', needs: {}, scenes: SCENES.map(s => ({...s,icon:({daily:"house",work:"briefcase",social:"users",formal:"calendar"})[s.id]})), changes: CHANGES.map(c => ({...c,shortLabel:c.id===3?"明显改变":c.label})), types: [], intents: INTENTS.map(i => ({...i,hint:({cover:"比较关注区域的外观呈现",coordinate:"探索整体形象的变化",explore:"比较不同线条与配色",unsure:"保留开放的选择"})[i.id]})), message: '' },
  onLoad(options={}) { this.store=getStore();if(options.exhibit==='1')presentation.start() },
  startPresentation() { presentation.start();this.refresh() },
  toggleDetails() { this.setData({detailsOpen:!this.data.detailsOpen}) },
  onShow() { presentation.applyChrome('preferences'); kumoTheme.apply(this); this.refresh() },
  refresh() { const needs = this.store.getNeeds(); this.setData({ exhibit:presentation.isActive(), concernLabel:needs.concerns.length?'额部（示例设置）':'未指定关注区域', needs, types: TYPES.map(t => ({ ...t, chosen: needs.types.indexOf(t.id) >= 0 })) }) },
  choose(e) {
    const { field, id } = e.currentTarget.dataset
    if (['scene', 'change', 'intent'].indexOf(field) < 0) return
    const needs = this.store.getNeeds(); needs[field] = field === 'change' ? Number(id) : id
    if (!this.store.updateNeeds(needs)) this.setData({ message: '本地缓存写入失败，当前选择保留在本次会话。' })
    this.refresh()
  },
  toggleType(e) {
    const needs = this.store.getNeeds(), id = e.currentTarget.dataset.id
    needs.types = needs.types.indexOf(id) >= 0 ? needs.types.filter(t => t !== id) : needs.types.concat(id)
    if (!this.store.updateNeeds(needs)) this.setData({ message: '本地缓存写入失败，当前选择保留在本次会话。' }); this.refresh()
  },
  clearOptional() { const needs = this.store.getNeeds(); needs.scene = ''; needs.change = 0; needs.intent = 'unsure'; if (!this.store.updateNeeds(needs)) this.setData({ message: '本地缓存写入失败，当前选择保留在本次会话。' }); this.refresh() },
  next() { openPage('/pages/recommendations/recommendations') }
})
