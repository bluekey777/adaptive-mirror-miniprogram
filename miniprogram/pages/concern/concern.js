const kumoTheme=require('../../lib/kumo-theme')
const { getPhotoSession } = require('../../lib/photo-session')
const { PORTRAIT } = require('../../data/demo-person')
const { openPage } = require('../../lib/navigation')
const { REGIONS } = require('../../data/needs')
const { getStore } = require('../../lib/demo-store')
const { fittedRect, pointFromDisplay, pointToDisplay } = require('../../lib/concern-coordinates')
Page({
  data: { photoToolsOpen: false, regionsOpen: false, helpOpen: false, needs: {}, regions: [], records: [], activeRegion: '', activeLabel: '', imageSrc: '', imageStyle: '', pins: [], imageReady: false, picking: false, message: '', isDemo: false },
  onLoad() { this.store = getStore(); this.visible = true; this.generation = 0; this.session = getPhotoSession(); this.unsubscribe = this.session.subscribe(() => { this.generation++; this.setData({picking:false}); this.releaseImage() }) },
  onShow() { kumoTheme.apply(this);
    this.visible = true
    const needs = this.store.getNeeds()
    this.setData({ needs, isDemo: needs.origin === 'demo' })
    const photo = this.session.get()
    if (photo && ((needs.imageKind === 'demo') === photo.isDemo)) { this.natural = {width:photo.width,height:photo.height}; this.setData({ imageSrc:photo.path,imageReady:true,photoDemo:photo.isDemo }); this.sessionId = photo.id }
    else if (needs.imageKind === 'demo' && !this.data.imageSrc) this.setData({ imageSrc: PORTRAIT.src,photoDemo:true })
    this.refresh()
  },
  onReady() { this.measure() },
  onResize() { this.measure() },
  onHide() { if (this.nativePickerOpen) return; this.setData({picking:false}); this.visible = false; this.generation++; this.releaseImage() },
  onUnload() { this.visible = false; this.generation++; this.releaseImage(); if (this.unsubscribe) this.unsubscribe() },
  releaseImage() { this.natural = null; this.setData({ imageSrc: '', imageReady: false, pins: [], imageStyle: '' }) },
  refresh() {
    const needs = this.data.needs
    const regions = REGIONS.map(r => ({ ...r, chosen: needs.concerns.some(c => c.id === r.id) }))
    const records = needs.concerns.slice().sort((a, b) => b.intensity - a.intensity).map(c => ({ ...c, label: REGIONS.find(r => r.id === c.id).label, locationLabel: c.point ? '已标记图片位置' : '待点按图片定位' }))
    const active = REGIONS.find(r => r.id === this.data.activeRegion)
    this.setData({ regions, records, activeLabel: active ? active.label : '' })
    this.layoutImage()
  },
  commit(needs) {
    this.setData({ needs, isDemo: needs.origin === 'demo' })
    if (!this.store.updateNeeds(needs)) this.setData({ message: '当前修改已保留在本次会话，本地缓存写入失败。' })
    this.refresh()
  },
  toggleRegion(e) {
    const id = e.currentTarget.dataset.id, region = REGIONS.find(r => r.id === id)
    if (!region) return
    const needs = this.store.getNeeds(), exists = needs.concerns.some(c => c.id === id)
    if (exists) needs.concerns = needs.concerns.filter(c => c.id !== id)
    else needs.concerns.push({ id, intensity: 5, point: needs.imageKind === 'demo' ? { x: region.x, y: region.y } : null })
    this.setData({ activeRegion: exists ? '' : id })
    this.commit(needs)
  },
  editRegion(e) { this.setData({ activeRegion: e.currentTarget.dataset.id }); this.refresh() },
  setIntensity(e) {
    const needs = this.store.getNeeds(), record = needs.concerns.find(c => c.id === e.currentTarget.dataset.id)
    if (!record) return
    record.intensity = Number(e.detail.value); this.commit(needs)
  },
  onImageLoad(e) {
    if (!this.visible || !this.data.imageSrc) return
    this.natural = this.natural || { width: e.detail.width, height: e.detail.height }
    if(this.data.imageSrc===PORTRAIT.src && !this.session.get())this.sessionId=this.session.replace({path:PORTRAIT.src,width:PORTRAIT.width,height:PORTRAIT.height,isDemo:true,demoId:'tied',rotation:this.data.needs.imageRotation}).id
    this.setData({ imageReady: true }); this.measure()
  },
  onImageError() { this.natural = null; this.setData({ imageReady: false, pins: [], message: '图片未能载入。可重新选图，或只在列表中表达关注区域。' }) },
  measure() {
    wx.createSelectorQuery().select('#concernStage').boundingClientRect().exec(result => {
      if (!this.visible || !result || !result[0]) return
      this.box = result[0]; this.layoutImage()
    })
  },
  layoutImage() {
    if (!this.data.imageReady || !this.natural || !this.box) return
    const rotation = this.data.needs.imageRotation, rect = fittedRect(this.natural, this.box, rotation)
    if (!rect) return
    const width = this.natural.width * rect.scale, height = this.natural.height * rect.scale
    const imageStyle = `width:${width}px;height:${height}px;left:${(this.box.width - width) / 2}px;top:${(this.box.height - height) / 2}px;transform:rotate(${rotation}deg);`
    const pins = this.data.needs.concerns.filter(c => c.point).map(c => {
      const p = pointToDisplay(c.point, rect, rotation)
      return { id: c.id, short: REGIONS.find(r => r.id === c.id).label, intensity: c.intensity, style: `left:${p.x}px;top:${p.y}px;` }
    })
    this.setData({ imageStyle, pins })
  },
  markPoint(e) {
    if (!this.data.imageReady || !this.data.activeRegion) { this.setData({ message: '先选择下方一个关注区域，再点按图片中对应的位置。' }); return }
    wx.createSelectorQuery().select('#concernStage').boundingClientRect().exec(result => {
      if (!this.visible || !result || !result[0] || !this.natural) return
      this.box = result[0]
      const touch = (e.changedTouches || [])[0] || e.detail
      const x = touch.clientX === undefined ? touch.x : touch.clientX, y = touch.clientY === undefined ? touch.y : touch.clientY
      const needs = this.store.getNeeds(), rect = fittedRect(this.natural, this.box, needs.imageRotation)
      const point = pointFromDisplay(x - this.box.left, y - this.box.top, rect, needs.imageRotation)
      if (!point) { this.setData({ message: '这里是图片外的留白，请点按图片内部。' }); return }
      const record = needs.concerns.find(c => c.id === this.data.activeRegion)
      if (!record) return
      record.point = point; this.setData({ message: '位置已更新，可在下方列表核对。' }); this.commit(needs)
    })
  },
  rotateImage() { if (!this.data.imageReady) return; const needs = this.store.getNeeds(); needs.imageRotation = (needs.imageRotation + 90) % 360; this.session.rotate(needs.imageRotation); this.commit(needs) },
  toggleMirror() { const needs = this.store.getNeeds(); needs.mirrored = !needs.mirrored; this.commit(needs) },
  useAvatar() {
    if (this.data.imageSrc === PORTRAIT.src && this.data.imageReady) { const needs = this.store.getNeeds(); needs.imageRotation = 0; needs.mirrored = false; if (this.session.get() && this.session.get().rotation) this.session.rotate(0); this.commit(needs); return }
    this.generation++; this.natural = null
    this.session.replace({path:PORTRAIT.src,width:PORTRAIT.width,height:PORTRAIT.height,isDemo:true,demoId:'tied'})
    const needs = this.store.getNeeds(); needs.imageKind = 'demo'; needs.imageRotation = 0; needs.mirrored = false
    needs.concerns.forEach(c => { const r = REGIONS.find(r => r.id === c.id); c.point = { x: r.x, y: r.y } })
    this.setData({ imageSrc: PORTRAIT.src, photoDemo:true, imageReady: false, imageStyle: '', message: '已换为示例人像，请核对关注位置。' }); this.commit(needs)
  },
  async choosePhoto() {
    if (this.data.picking) return
    const generation = ++this.generation; this.session.beginPicker(); this.setData({ picking: true, message: '' })
    try {
      this.nativePickerOpen=true
      if (wx.requirePrivacyAuthorize) await new Promise((resolve, reject) => wx.requirePrivacyAuthorize({ success: resolve, fail: reject }))
      const res = await new Promise((resolve, reject) => wx.chooseMedia({ count: 1, mediaType: ['image'], sourceType: ['album'], success: resolve, fail: reject }))
      if (!this.visible || generation !== this.generation) return
      const path = res.tempFiles && res.tempFiles[0] && res.tempFiles[0].tempFilePath
      if (!path) throw new Error('empty')
      this.nativePickerOpen=false
      const info = await new Promise((resolve,reject) => wx.getImageInfo({src:path,success:resolve,fail:reject}))
      if (!this.visible || generation !== this.generation) return
      if (!(info.width > 0 && info.height > 0)) throw new Error('dimensions')
      const photo=this.session.replace({path:path,width:info.width,height:info.height,isDemo:false})
      this.sessionId=photo.id
      const needs = this.store.getNeeds(); needs.imageKind = 'user'; needs.imageRotation = 0; needs.mirrored = false; needs.origin = 'user'
      needs.concerns.forEach(c => { c.point = null })
      this.natural = {width:info.width,height:info.height}
      this.setData({ imageSrc: photo.path, photoDemo:false, imageStyle: '', imageReady: true, pins: [], message: '照片已选择。请确认方向，再标记关注位置。' }); this.commit(needs)
    } catch (e) {
      if (generation === this.generation) this.setData({ message: /cancel/.test(e.errMsg || '') ? '已取消，保留原有选择。' : '没有读到照片或未获授权。可重试，或使用示例人像。' })
    } finally { this.nativePickerOpen=false; this.session.endPicker(); if (generation === this.generation) this.setData({ picking: false }) }
  },
  toggleRegions() { this.setData({regionsOpen:!this.data.regionsOpen}) },
  togglePhotoTools() { this.setData({photoToolsOpen:!this.data.photoToolsOpen}) },
  toggleHelp() { this.setData({helpOpen:!this.data.helpOpen}) },
  next() { openPage('/pages/preferences/preferences') },
  skip() { const needs = this.store.getNeeds(); needs.concerns = []; this.setData({ activeRegion: '' }); this.commit(needs); this.next() }
})
