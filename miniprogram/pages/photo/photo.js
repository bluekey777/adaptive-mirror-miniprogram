const kumoTheme=require('../../lib/kumo-theme')
const {getAccessoryFit} = require('../../data/accessory-fit-config')
const {computeAccessoryTransform,paintAccessory} = require('../../lib/accessory-transform')
const presentation = require('../../lib/presentation-demo')
const { getPhotoSession } = require('../../lib/photo-session')
const { drawPhoto } = require('../../lib/photo-orientation')
const { drawFaceGuide } = require('../../lib/photo-guide')
const { DEVELOPMENT_MODE } = require('../../data/runtime-mode')
const { openPage } = require('../../lib/navigation')
const { getStore, cleanAdjust } = require('../../lib/demo-store')
const { previewItems: basePreviewItems, snapshot, savePlan } = require('../../lib/preview-workflow')
function previewItems(all,mode) { return basePreviewItems(all,mode).map(presentation.displayStyle) }
const { STYLES } = require('../../data/styles')
const { getPhotoStyle: baseStyle } = require('../../data/photo-styles')
function getStyle(id,revision) { return presentation.displayStyle(baseStyle(id,revision)) }
const { computePlacement, readAdjustStep } = require('../../lib/placement')
const {
  touchPair, beginGesture, stepGesture,
  createCounters, recordCounter, formatCounters
} = require('../../lib/gestures')
const { isUserCancel, errorDetail } = require('../../lib/diagnostics')
const THEME = require('../../data/theme')
const { BUILD_TAG } = require('../../data/build')
const { PORTRAIT, demoLayout } = require('../../data/demo-person')
const { facePixels } = require('../../lib/face-location')
const { getFitConfig, cleanFit } = require('../../data/hair-fit-config')
const { prepareHairTexture } = require('../../lib/hair-texture')
const { paintWarp } = require('../../lib/hair-warp')
const { DEMO_PHOTOS } = require('../../data/face-presets')
const { fitData, controls } = require('../../lib/photo-fit-controls')
const MAX_PREVIEW_EDGE = 1280
const ADJUST_LIMITS = { offsetX: 1, offsetY: 1, scaleMin: 0.35, scaleMax: 2.4, rotation: 35 }
// Drawing follows every touch, but the text labels do not: a move stream can be hundreds
// of events per second and setData per event is what makes a page feel sticky.
const LABEL_FLUSH_MS = 50
// Shown as soon as a photo is on screen. The sticker starts at the style's preset position
// and the user adjusts from there: this page has no automatic face location at all.
const READY_HINT = '照片已就绪，请先定位面部。'

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)) }

function boundedSize(width, height, maxEdge, maxPixels = maxEdge * maxEdge) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null
  const scale = Math.min(1, maxEdge / Math.max(width, height), Math.sqrt(maxPixels / (width * height)))
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) }
}

Page({
  ...controls,
  data: {
    ...fitData, exhibit:false, developmentMode: DEVELOPMENT_MODE,
    hasPhoto: false,
    selectingPhoto: false,
    showOriginal: false,
    status: '尚未选择照片',
    styleName: '', styleNote: '', styleRegion: '',
    offsetX: 0, offsetY: 0, scale: 1, rotation: 0, spriteFlip: false,
    offsetXLabel: '0%', offsetYLabel: '0%', scaleLabel: '100%', rotationLabel: '0°',
    fineOpen: false, materialsOpen: false, helpOpen: false, catalogAll: true, previewItems: [], selectedId: '', editingPlan: false, materialReady: false, debugOpen: false, gestureCountLabel: '—', errorCode: '',
    canvasSizeLabel: '—', lifecycleLabel: '—', buildTag: BUILD_TAG,
    tapLabel: '（还没有收到任何点击）'
  },

  // A tap-reach probe. When every button on the page appears dead, the only thing that
  // tells the two possible causes apart is whether the tap arrives at all: a shell-level
  // count without a button count means an overlay is swallowing touches, while a
  // shell-level count together with button counts means a handler is returning early.
  // Counts only; no coordinates, no photo path, no face data.
  countTap(name) {
    if (!DEVELOPMENT_MODE) return
    this.tapCounts = this.tapCounts || {}
    this.tapCounts[name] = (this.tapCounts[name] || 0) + 1
    const order = ['触摸', '抬手', '页面', '底栏', '左右', '上下', '缩放', '角度', '翻转', '重置', '对比', '清空', '重选', '示例', '诊断', '复制']
    const parts = order.filter(key => this.tapCounts[key]).map(key => `${key}×${this.tapCounts[key]}`)
    this.setData({ tapLabel: parts.length ? parts.join(' ') : '（还没有收到任何点击）' })
  },

  onShellTap() { this.countTap('页面') },
  onBarTap() { this.countTap('底栏') },

  // Raw touch, counted separately from taps. A raw touch without a matching tap is the
  // signature of the page treating the gesture as a scroll, which kills every bindtap on
  // the page at once — a different fault from a tap that never arrives at all.
  onShellTouch() { this.countTap('触摸') },
  onShellTouchEnd() { this.countTap('抬手') },

  // Stage-scoped failure code. The stage name is what a device report needs; the detail
  // is an exception type or a platform errCode, never an image, a path or a coordinate.
  reportStageError(stage, detail) {
    const code = detail ? `${stage}_${detail}` : stage
    this.setData({ errorCode: code })
    // Category only. console.warn is the single log site on this page.
    console.warn('[photo-stage]', code)
    return code
  },

  clearStageError() {
    if (this.data.errorCode) this.setData({ errorCode: '' })
  },

  // Transcription of a long code from a phone screen is error-prone, so the code shown on
  // screen can be copied verbatim. Clipboard only; the code never contains media, a path
  // or a coordinate.
  copyErrorCode() {
    this.countTap('复制')
    const code = this.data.errorCode
    if (!code || typeof wx.setClipboardData !== 'function') return
    try { wx.setClipboardData({ data: code, success: () => {}, fail: () => {} }) } catch (_err) {}
  },

  onLoad(options = {}) {
    this.setData({exhibit:presentation.isActive(),fineOpen:presentation.isActive()});
    this.session = getPhotoSession(); this.restorePlan = Boolean(options.restore); this.allowSession = !options.restore || this.session.matchesPlan(getStore().getEditingId())
    this.unsubscribe = this.session.subscribe(() => { this.photoGeneration++; this.photoSelecting=false; this.releasePhotoObjects(); this.setData({selectingPhoto:false,hasPhoto:false,faceReady:false,locating:false,faceOverlay:[],status:'本次照片会话已结束，请重新选图。'}); this.draw() })
    this.selectedStyle = getStyle(options.style, (() => { const p = getStore().getPreview(); return p && p.styleIds[0] === options.style ? p.assetRevision : undefined })())
    this.setData({ styleName: this.selectedStyle.name, styleNote: this.selectedStyle.note,
      styleRegion: this.selectedStyle.region, legacyMaterial: this.selectedStyle.revision === 'd23a' || (this.selectedStyle.revision !== getStyle(this.selectedStyle.id).revision) })
    this.adjustmentCache = {}
    const saved = getStore().getPreview()
    this.initFaceFit(saved,Boolean(options.restore))
    this.pendingAdjustment = saved && saved.mode === 'photo' && saved.styleIds[0] === this.selectedStyle.id ? saved.adjustments[this.selectedStyle.id] : null
    this.autoDemo = Boolean((options.workflow || options.restore) && getStore().getNeeds().imageKind === 'demo')
    if (options.restore && saved) this.autoDemo = saved.imageKind === 'demo'
    this.setData({ selectedId: this.selectedStyle.id, catalogAll: !options.workflow && !options.restore,
      previewItems: previewItems(!options.workflow && !options.restore, 'photo'), editingPlan: Boolean(getStore().getEditingId()) })
    if (options.restore && !this.autoDemo) this.setData({ status: '计划参数已恢复，照片未保存。请重新选图、重新定位面部并核对贴合。' })
    this.pageVisible = true
    this.photoGeneration = 0
    this.photoSelecting = false
    this.gestureCounters = createCounters()
    this.labelFlushAt = 0
  },

  onPageScroll() { if(this.data.locating)this.updateCanvasScreenBox() },

  // Layout changes resize the backing buffer, not normalized photo/face coordinates.
  // Skip suspended pages so an asynchronous measurement cannot recreate released buffers.
  onResize() {
    if (!this.pageVisible || !this.photoReady || !this.canvas || this.canvasSuspended) return
    wx.createSelectorQuery().select('#photoCanvas').fields({ size: true, rect: true }).exec(result => {
      if (!this.pageVisible || !this.canvas || this.canvasSuspended) return
      const item = result && result[0]
      if (!item || !(item.width > 0) || !(item.height > 0)) return
      this.canvasScreenBox = item
      if (item.width === this.cssWidth && item.height === this.cssHeight) return
      this.cssWidth = item.width; this.cssHeight = item.height
      this.canvas.width = Math.round(item.width * this.pixelRatio)
      this.canvas.height = Math.round(item.height * this.pixelRatio)
      this.context.scale(this.pixelRatio, this.pixelRatio)
      this.gestureStart = null; this.faceTouch = null
      if (this.data.locating) this.refreshFaceOverlay()
      this.draw()
    })
  },

  onShow() { presentation.applyChrome('photo'); kumoTheme.apply(this);
    this.pageVisible = true
    this.noteLifecycle('回到页面')
    if(this.canvasSuspended && this.canvas){this.canvas.width=Math.round(this.cssWidth*this.pixelRatio);this.canvas.height=Math.round(this.cssHeight*this.pixelRatio);if(this.context.scale)this.context.scale(this.pixelRatio,this.pixelRatio);this.canvasSuspended=false}
    if (this.photoReady && !this.data.hasPhoto) this.resumeSession()
    if (this.photoReady && !this.fringeReady) this.loadFringe()
    this.setData({ editingPlan: Boolean(getStore().getEditingId()), previewItems: previewItems(this.data.catalogAll, 'photo') })
    if (!getStore().getPreview() && !this.session.get()) { this.pendingAdjustment = null; this.adjustmentCache = {} }
  },

  // The native album picker backgrounds the mini program on Android, so onHide fires while
  // wx.chooseMedia is still pending and onShow fires before the picked file comes back.
  // That hide belongs to our own picker — treating it as "the user left" cleared the page
  // and dropped the picked photo with no error, which is exactly what the device reported.
  onHide() {
    if (this.nativePickerOpen) {
      this.noteLifecycle('选图期间切后台（保留会话）')
      return
    }
    this.pageVisible = false
    this.noteLifecycle('离开页面（保留照片会话）')
    if (this.data.hasPhoto) { this.rememberPreview(); this.captureSession() }
    this.photoGeneration++; this.photoSelecting=false; this.releasePhotoObjects(); this.releaseMaterialObjects()
    if(this.canvas){this.canvas.width=1;this.canvas.height=1;this.canvasSuspended=true}
    this.setData({selectingPhoto:false,hasPhoto:false,showOriginal:false,faceReady:false,locating:false,faceOverlay:[]})

  },

  // A short, non-sensitive trace of what the page actually did. It is what turns a device
  // report of "nothing shows up" into a diagnosable sequence, and it never contains a
  // path, a coordinate or any image content.
  noteLifecycle(event) {
    this.lifecycleTrace = (this.lifecycleTrace || []).concat(event).slice(-5)
    this.setData({ lifecycleLabel: this.lifecycleTrace.join(' › ') })
  },

  onReady() {
    wx.createSelectorQuery().select('#photoCanvas').fields({ node: true, size: true, rect: true }).exec(result => {
      const item = result && result[0]
      if (!item || !item.node) {
        this.setData({ status: '当前运行环境不支持 Canvas 2D；可退出后重试。' })
        return
      }
      // A zero-sized canvas paints nothing and throws nothing, which looks exactly like
      // "the photo did not show up". Name it instead of leaving a silent blank.
      if (!(item.width > 0) || !(item.height > 0)) {
        this.reportStageError('PHOTO_CANVAS', 'SIZE_INVALID')
        this.setData({ status: '照片画布未能准备好，请退出页面后重试。' })
        return
      }
      this.canvasScreenBox = item
      this.canvas = item.node
      this.context = this.canvas.getContext('2d')
      const info = wx.getSystemInfoSync()
      this.pixelRatio = info.pixelRatio || 1
      this.cssWidth = item.width
      this.cssHeight = item.height
      this.canvas.width = Math.round(item.width * this.pixelRatio)
      this.canvas.height = Math.round(item.height * this.pixelRatio)
      this.context.scale(this.pixelRatio, this.pixelRatio)
      this.photoReady = true
      // Diagnostics only: the drawn size of the canvas, which is the first thing to check
      // when a photo "does not show up".
      this.setData({ canvasSizeLabel: `${Math.round(item.width)}×${Math.round(item.height)} @${this.pixelRatio}x` })
      this.loadFringe()
      this.draw()
      if (this.allowSession && this.session.get()) this.resumeSession()
      else if (this.autoDemo) { this.autoDemo = false; this.openDemoPhoto() }
    })
  },

  loadFringe() {
    if (!this.canvas) return
    if (this.fringe) { this.fringe.onload = null; this.fringe.onerror = null }
    this.fringeReady = false
    this.hairTexture = null
    this.layerTextures = null
    for(const image of this.layerImages||[]){image.onload=null;image.onerror=null}
    this.layerImages = []
    this.fitReviewOptions = {}
    this.setData({ materialReady: false })
    this.draw()
    this.fringe = this.canvas.createImage()
    const fringe = this.fringe
    fringe.onload = async () => {
      if (this.fringe !== fringe || this.pageVisible === false) return
      try {
        this.hairTexture=prepareHairTexture(fringe,this.selectedStyle,typeof wx.createOffscreenCanvas==='function'?(width,height)=>wx.createOffscreenCanvas({type:'2d',width,height}):null)
      }catch(_){this.hairTexture=fringe;this.setData({status:'已载入原素材，当前环境未启用发色色调协调。可继续手动调整。'})}
      if(this.selectedStyle.renderKind==='layered-hair'){
        try{
          const textures={}
          await Promise.all(Object.entries(this.selectedStyle.layers).map(([key,src])=>new Promise((resolve,reject)=>{
            const image=this.canvas.createImage();this.layerImages.push(image)
            image.onload=()=>{image.onload=null;image.onerror=null;if(image.width!==535||image.height!==560){reject(Error('layer dimensions'));return};textures[key]=image;resolve()}
            image.onerror=()=>{image.onload=null;image.onerror=null;reject(Error('layer decode'))};image.src=src
          })))
          if(this.fringe!==fringe||this.pageVisible===false)return
          this.layerTextures=textures
        }catch(_){if(this.fringe===fringe&&this.pageVisible!==false)this.setData({materialReady:false,status:'分层素材未能完整载入，照片仍保留。可重试素材，或改用整体手动调整。',fitError:true});return}
      }
      this.fringeReady = true
      this.setData({ materialReady: true })
      this.draw()
    }
    fringe.onerror = () => {
      if (this.fringe === fringe) { this.fringeReady = false; this.setData({ materialReady: false, status: '素材加载失败。可切换另一款，或点“重试素材”；照片仍可查看。' }) }
    }
    fringe.src = this.selectedStyle.src
  },

  isCurrentPhoto(generation) {
    return generation === this.photoGeneration && this.pageVisible !== false
  },

  async chooseAlbum() {
    this.countTap('重选')
    const generation = this.beginPhotoSelection('正在打开相册…')
    if (generation === null) return
    try {
      this.nativePickerOpen=true
      if (typeof wx.requirePrivacyAuthorize === 'function') {
        try {
          await new Promise((resolve, reject) => wx.requirePrivacyAuthorize({ success: resolve, fail: reject }))
        } catch (error) {
          if (!this.isCurrentPhoto(generation)) return
          this.reportStageError('PHOTO_PRIVACY', errorDetail(error))
          this.handlePhotoLoadError(generation, '未获得隐私授权，暂时无法打开相册。可重试，或先用示例人像体验手动贴合。')
          return
        }
      }
      if (!this.isCurrentPhoto(generation)) return
      let selected = null
      try {
        selected = await new Promise((resolve, reject) => wx.chooseMedia({
          count: 1, mediaType: ['image'], sourceType: ['album'], success: resolve, fail: reject
        }))
      } catch (error) {
        if (!this.isCurrentPhoto(generation)) return
        if (isUserCancel(error)) {
          this.reportStageError('PHOTO_PICK', 'CANCEL')
          this.handlePhotoLoadError(generation, '已取消选择，未更改当前照片。')
        } else {
          this.reportStageError('PHOTO_PICK', errorDetail(error))
          this.handlePhotoLoadError(generation, '相册没有打开成功。可重试，或先用示例人像体验手动贴合。')
        }
        return
      }
      if (!this.isCurrentPhoto(generation)) return
      const originalPath = selected.tempFiles && selected.tempFiles[0] && selected.tempFiles[0].tempFilePath
      if (!originalPath) {
        this.reportStageError('PHOTO_PICK', 'EMPTY')
        this.handlePhotoLoadError(generation, '没有取到照片文件，可重新选择。')
        return
      }
      this.nativePickerOpen=false
      await this.loadPhotoPath(originalPath, generation)
    } catch (error) {
      if (!this.isCurrentPhoto(generation)) return
      this.reportStageError('PHOTO_DECODE', errorDetail(error))
      this.handlePhotoLoadError(generation, '照片读取或缩放失败。可换一张，或先用示例人像体验。')
    } finally {
      this.nativePickerOpen=false
      this.endPhotoSelection(generation)
    }
  },

  async openDemoPhoto(event) {
    this.countTap('示例')
    const generation = this.beginPhotoSelection('正在打开示例人像…')
    if (generation === null) return
    try {
      const id = event && event.currentTarget && event.currentTarget.dataset.id || this.pendingDemoId || 'tied'
      const example = DEMO_PHOTOS.find(p => p.id === id) || DEMO_PHOTOS[0]
      await this.loadPhotoPath(example.src, generation, { width: example.width, height: example.height, isDemo: true, demoId: example.id })
    } catch (_err) {
      this.handlePhotoLoadError(generation, '示例图未能载入，请退出后重试。')
    } finally {
      this.endPhotoSelection(generation)
    }
  },

  beginPhotoSelection(status) {
    if (this.photoSelecting) return null
    if (!this.canvas || !this.photoReady) {
      this.setData({ status: '照片画布尚未就绪，请稍候再选。' })
      return null
    }
    this.photoSelecting = true
    // The generation advances now so any in-flight work for the previous photo can no
    // longer write to this page. The photo itself is deliberately left on screen: opening
    // the picker must not throw away what the user is already working with.
    const generation = ++this.photoGeneration
    this.session.beginPicker()
    this.setData({ selectingPhoto: true, status, errorCode: '' })
    this.noteLifecycle('打开相册')
    return generation
  },

  endPhotoSelection(generation) {
    if (this.pickerEndedGeneration !== generation) { this.session.endPicker(); this.pickerEndedGeneration = generation }
    if (!this.isCurrentPhoto(generation)) return
    this.photoSelecting = false
    this.setData({ selectingPhoto: false })
  },

  // A cancelled or failed re-selection keeps the current photo and its manual placement.
  handlePhotoLoadError(generation, status) {
    if (!this.isCurrentPhoto(generation)) return
    const keepsPhoto = Boolean(this.photoImage && this.photoDimensions)
    if (!keepsPhoto) this.releasePhotoObjects()
    this.setData({ hasPhoto: keepsPhoto, showOriginal: false, status })
    this.draw()
  },

  async loadPhotoPath(originalPath, generation, knownInfo) {
    const originalInfo = knownInfo || await new Promise((resolve, reject) => wx.getImageInfo({ src: originalPath, success: resolve, fail: reject }))
    if (!this.isCurrentPhoto(generation)) return
    const displaySource = await this.prepareDisplaySource(originalPath, originalInfo, generation)
    if (!displaySource || !this.isCurrentPhoto(generation)) return
    // Decode into a fresh image first. Until it is ready the previous photo stays on
    // screen untouched, so anything that fails below leaves the user where they were.
    const image = this.canvas.createImage()
    const loadedImage = await new Promise(resolve => {
      const finish = result => {
        image.onload = null
        image.onerror = null
        if (this.cancelPhotoImageLoad === cancel) this.cancelPhotoImageLoad = null
        resolve(result)
      }
      const cancel = () => finish(null)
      this.cancelPhotoImageLoad = cancel
      image.onload = () => finish(image)
      image.onerror = () => finish(null)
      image.src = displaySource.path
    })
    if (!this.isCurrentPhoto(generation)) return
    if (!loadedImage) throw new Error('PHOTO_DECODE_FAILED')
    if (knownInfo && knownInfo.sessionId && (!this.session.get() || this.session.get().id !== knownInfo.sessionId)) return
    // Swap point: only now is the previous photo released.
    this.releasePhotoObjects()
    this.resetPhotoAdjustments()
    this.adjustmentCache = {}
    this.photoPath = displaySource.path
    this.photoRotation = knownInfo && knownInfo.rotation || 0
    const sideways = this.photoRotation === 90 || this.photoRotation === 270
    this.photoDimensions = { width: sideways ? displaySource.info.height : displaySource.info.width, height: sideways ? displaySource.info.width : displaySource.info.height }
    this.photoImage = image
    // The bundled demo is flagged by the caller, not inferred from the path string, so a
    // user photo is never mistaken for the built-in sample.
    const isDemo = Boolean(knownInfo && knownInfo.isDemo)
    this.photoIsDemo = isDemo
    this.setData({photoDemo:isDemo});this.onPhotoSwapped(isDemo, knownInfo && knownInfo.demoId)
    if (isDemo) this.layout = demoLayout(this.selectedStyle || getStyle())
    this.setData({
      hasPhoto: true, showOriginal: false, errorCode: '',
      status: isDemo ? '示例人像 · 可直接比较，按需微调。' : this.renderVersion === 'flat-1' ? '旧版整体参数已恢复；可试用面部定位贴合。' : READY_HINT,
      offsetX: 0, offsetY: 0, scale: 1, rotation: 0, spriteFlip: false,
      offsetXLabel: '0%', offsetYLabel: '0%', scaleLabel: '100%', rotationLabel: '0°'
    })
    if (knownInfo && knownInfo.sessionId) this.sessionId = knownInfo.sessionId
    else {
      const photo=this.session.replace({path:displaySource.path,width:displaySource.info.width,height:displaySource.info.height,isDemo,demoId:this.demoId})
      this.sessionId=photo.id
      const store=getStore(), needs=store.getNeeds(), previousKind=needs.imageKind
      if (!this.restorePlan || !isDemo) { needs.imageKind=isDemo?'demo':'user'; needs.imageRotation=0; needs.mirrored=false; if(!isDemo)needs.origin='user'; if(!isDemo || previousKind!=='demo')needs.concerns.forEach(c=>{c.point=null}); store.updateNeeds(needs) }
    }
    if (this.pendingAdjustment) { this.applyAdjustments(this.pendingAdjustment); this.pendingAdjustment = null }
    this.setData({exhibit:presentation.isActive()});
    this.draw()
    this.endPhotoSelection(generation)
    // This page has no automatic face location at all. It used to start a VisionKit
    // static-detection session right here, and on the target Honor phone that killed the
    // page's JS layer: the photo was drawn, the status stayed on the pre-detection
    // wording, native scrolling still worked, and no handler ever ran again. Manual
    // face geometry is explicit and patient-confirmed; no automatic detector is used.
    this.noteLifecycle('照片已显示')
  },

  async prepareDisplaySource(originalPath, originalInfo, generation) {
    const target = boundedSize(originalInfo.width, originalInfo.height, MAX_PREVIEW_EDGE)
    if (!target) throw new Error('PHOTO_DIMENSIONS_INVALID')
    if (target.width === originalInfo.width && target.height === originalInfo.height) {
      return { path: originalPath, info: originalInfo }
    }
    if (typeof wx.compressImage !== 'function') throw new Error('PHOTO_DOWNSCALE_UNAVAILABLE')
    const compressed = await new Promise((resolve, reject) => wx.compressImage({
      src: originalPath,
      compressedWidth: target.width,
      compressedHeight: target.height,
      quality: 85,
      success: resolve,
      fail: reject
    }))
    if (!this.isCurrentPhoto(generation)) return null
    if (!compressed.tempFilePath) throw new Error('PHOTO_DOWNSCALE_FAILED')
    const info = await new Promise((resolve, reject) => wx.getImageInfo({ src: compressed.tempFilePath, success: resolve, fail: reject }))
    if (!this.isCurrentPhoto(generation)) return null
    if (Math.max(info.width, info.height) > MAX_PREVIEW_EDGE) throw new Error('PHOTO_PREVIEW_LIMIT_EXCEEDED')
    return { path: compressed.tempFilePath, info }
  },

  // Fit the decoded photo into the actual canvas; margins never enter placement coordinates.
  getDisplayRect() {
    if (!this.photoImage || !this.cssWidth || !this.cssHeight || !this.photoDimensions) return null
    const natural = this.photoDimensions
    if(this.data.exhibit && !this.photoRotation){const r=presentation.displayRect(this.cssWidth,this.cssHeight,natural);if(r)return r}
    const scale = Math.min(this.cssWidth / natural.width, this.cssHeight / natural.height)
    const width = natural.width * scale
    const height = natural.height * scale
    return { x: (this.cssWidth - width) / 2, y: (this.cssHeight - height) / 2, width, height }
  },

  // Shared geometry with the live page: the rectangle is computed in pixels against the
  // photo's fitted display rect, so the PNG aspect cannot stretch with the photo ratio.
  getHairPlacement() {
    const rect = this.getDisplayRect()
    if (!rect) return null
    const style = this.selectedStyle || getStyle()
    if(getAccessoryFit(style) && this.faceLocation && this.renderVersion==='face-fit-1'){
      const t=computeAccessoryTransform(style,this.faceLocation,rect,this.data);if(!t)return null
      return {x:t.anchor.x,y:t.anchor.y,width:t.width,height:t.height,accessoryTransform:t}
    }
    if(this.renderVersion==='face-fit-1' && style.photoAnchor){
      const f=facePixels(this.faceLocation,rect);if(!f)return null
      const k=style.photoAnchor,span=k.brimRight.u-k.brimLeft.u,w=f.box.width*k.contactWidth/span*this.data.scale,h=w*style.aspect
      const brimV=k.brimLeft.v+(k.brimCenterU-k.brimLeft.u)/span*(k.brimRight.v-k.brimLeft.v)
      return {x:f.forehead.x+(.5-k.brimCenterU)*w+this.data.offsetX*rect.width,
        y:f.forehead.y+k.contactHeight*f.box.height+(.5-brimV)*h+this.data.offsetY*rect.height,width:w,height:h}
    }
    let source = this.layout || { centerX: 0.5, topY: style.manualTop, width: style.manualWidth }, resolvedStyle = style
    let offsetX = this.data.offsetX, offsetY = this.data.offsetY
    if (this.renderVersion === 'face-fit-1') {
      const f = facePixels(this.faceLocation,rect); if (!f) return null
      const preset = demoLayout(style), b = this.faceLocation.box
      source = { origin: { x: b.x + (preset.centerX - .5) * b.width / .475, y: this.faceLocation.foreheadY }, size: { width: b.width, height: b.height } }
      resolvedStyle = { ...style, widthRatio: preset.width / .475, topFaceWidth: (preset.topY - .208) / (.475 * PORTRAIT.width / PORTRAIT.height) }
      offsetX /= b.width; offsetY /= b.height
    }
    const placement = computePlacement(resolvedStyle, source, rect, { offsetX, offsetY, scale: this.data.scale, flip: this.data.spriteFlip })
    if (!placement) return null
    const pixel = placement.pixel
    // draw() translates to the rectangle centre before rotating/scaling the overlay.
    return { x: pixel.centerX, y: pixel.centerY, width: pixel.width, height: pixel.height }
  },

  draw() {
    if (!this.photoReady || !this.context) return
    try {
      this.paint()
      if (this.data.locating && !this.data.showOriginal) drawFaceGuide(this.context, this.data)
    } catch (error) {
      // A draw failure must not leave the page stuck: report the stage and say what to do.
      this.reportStageError('PHOTO_DRAW', errorDetail(error))
      this.fitFailure = true
      this.setData({ fitError: true, status: '贴合绘制失败，可切换整体贴图调整，或重新选择照片。' })
      try { const r=this.getDisplayRect(); this.context.clearRect(0,0,this.cssWidth,this.cssHeight); if(r&&this.photoImage)drawPhoto(this.context,this.photoImage,r,this.photoRotation) } catch (_) {}
    }
  },

  paint() {
    const ctx = this.context
    ctx.clearRect(0, 0, this.cssWidth, this.cssHeight)
    ctx.fillStyle = this.data.exhibit ? '#517DBB' : THEME.image // matches --warm-2 behind the canvas before a photo loads
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight)
    const rect = this.getDisplayRect()
    if (!rect || !this.photoImage) return
    drawPhoto(ctx,this.photoImage,rect,this.photoRotation)
    if (!this.fringeReady || this.data.showOriginal || this.data.locating) return
    if (this.renderVersion === 'face-fit-1' && getFitConfig(this.selectedStyle)) {
      if (!this.faceLocation) return
      this.lastMesh = paintWarp(ctx,this.photoImage,this.selectedStyle.renderKind==='layered-hair'?this.layerTextures:this.hairTexture||this.fringe,this.selectedStyle,this.faceLocation,rect,this.data,this.fitAdjust,{...(this.fitReviewOptions||{}),photoIsDemo:this.photoIsDemo&&this.photoRotation===0,demoId:this.demoId,photoRotation:this.photoRotation})
      if (this.lastMesh) { this.fitFailure = false; if (this.data.fitError) this.setData({fitError:false}); const limited = this.lastMesh.blend < 1; if (limited !== this.data.fitBoundary) this.setData({fitBoundary:limited}) }
      return
    }
    const hair = this.getHairPlacement()
    if (!hair) return
    if(hair.accessoryTransform){paintAccessory(ctx,this.fringe,hair.accessoryTransform);return}
    ctx.save()
    ctx.translate(hair.x, hair.y)
    ctx.rotate(this.data.rotation * Math.PI / 180)
    if (this.data.spriteFlip) ctx.scale(-1, 1)
    try {ctx.drawImage(this.fringe, -hair.width / 2, -hair.height / 2, hair.width, hair.height)} finally {ctx.restore()}
  },

  adjustSlider(event) { const axis=event.currentTarget.dataset.axis,value=Number(event.detail.value);if(!['scale','rotation'].includes(axis)||!Number.isFinite(value))return;const target=axis==='scale'?value/100:value;this.adjust({currentTarget:{dataset:{axis,step:target-this.data[axis]}}}) },

  adjust(event) {
    const axis = event.currentTarget.dataset.axis
    this.countTap(axis === 'x' ? '左右' : axis === 'y' ? '上下' : axis === 'scale' ? '缩放' : '角度')
    // Recorded before any early return: a count without an effect means the handler ran but
    // refused, which is a different fault from the tap never arriving.
    if (!this.data.hasPhoto || this.data.showOriginal) return
    const guard = readAdjustStep(event.currentTarget.dataset.axis, event.currentTarget.dataset.step)
    if (!guard) return
    const next = { offsetX: this.data.offsetX, offsetY: this.data.offsetY, scale: this.data.scale, rotation: this.data.rotation }
    if (guard.axis === 'x') next.offsetX = clamp(next.offsetX + guard.step, -ADJUST_LIMITS.offsetX, ADJUST_LIMITS.offsetX)
    else if (guard.axis === 'y') next.offsetY = clamp(next.offsetY + guard.step, -ADJUST_LIMITS.offsetY, ADJUST_LIMITS.offsetY)
    else if (guard.axis === 'scale') next.scale = clamp(next.scale + guard.step, ADJUST_LIMITS.scaleMin, ADJUST_LIMITS.scaleMax)
    else if (guard.axis === 'rotation') next.rotation = clamp(next.rotation + guard.step, -ADJUST_LIMITS.rotation, ADJUST_LIMITS.rotation)
    else return
    this.userAdjusted = true
    this.applyAdjustments(next)
  },

  applyAdjustments(next) {
    this.setData({ ...next,
      offsetXLabel: `${Math.round(next.offsetX * 100)}%`,
      offsetYLabel: `${Math.round(next.offsetY * 100)}%`,
      scaleLabel: `${Math.round(next.scale * 100)}%`,
      rotationLabel: `${Math.round(next.rotation)}°`
    })
    this.draw()
  },

  toggleSpriteFlip() {
    this.countTap('翻转')
    if (!this.data.hasPhoto || this.data.showOriginal) return
    this.userAdjusted = true
    this.setData({ spriteFlip: !this.data.spriteFlip })
    this.draw()
  },

  resetAdjust() {
    this.fitAdjust = cleanFit(null,this.selectedStyle); this.setData({fitValues:this.fitAdjust,localFringe:this.fitAdjust.version==='local-fringe-mesh-1',layeredHair:this.selectedStyle.renderKind==='layered-hair'})
    this.countTap('重置')
    this.userAdjusted = true
    this.resetPhotoAdjustments()
    this.setData({ offsetX: 0, offsetY: 0, scale: 1, rotation: 0, spriteFlip: false,
      offsetXLabel: '0%', offsetYLabel: '0%', scaleLabel: '100%', rotationLabel: '0°' })
    this.draw()
  },

  resetPhotoAdjustments() {
    this.data.offsetX = 0
    this.data.offsetY = 0
    this.data.scale = 1
    this.data.rotation = 0
    this.data.spriteFlip = false
    this.data.showOriginal = false
    this.gestureStart = null
  },

  onCanvasTouchStart(event) {
    if(this.faceTouchStart(event))return
    const touches = (event && event.touches) || []
    this.gestureCounters = recordCounter(this.gestureCounters, 'start', touches.length)
    if (!this.data.hasPhoto || this.data.showOriginal) { this.startGesture(null); return }
    this.startGesture(touches)
  },

  startGesture(touches) {
    const pair = touchPair(touches)
    if (!pair || !this.getDisplayRect()) { this.gestureStart = null; return }
    this.gestureStart = beginGesture(pair, this.data)
  },

  onCanvasTouchMove(event) {
    if(this.faceTouchMove(event))return
    const touches = (event && event.touches) || []
    this.gestureCounters = recordCounter(this.gestureCounters, 'move', touches.length)
    try {
      this.applyTouchMove(touches)
    } catch (error) {
      // Never leave the page stuck mid-gesture; the buttons below remain the fallback.
      this.gestureStart = null
      this.reportStageError('PHOTO_TOUCH', errorDetail(error))
      this.setData({ status: '手势处理出错，请改用下方按钮调整位置。' })
    }
  },

  applyTouchMove(touches) {
    const pair = touchPair(touches)
    const rect = this.getDisplayRect()
    if (!pair || !rect || this.data.showOriginal || !this.data.hasPhoto) return
    const accessory=getAccessoryFit(this.selectedStyle)&&this.faceLocation&&this.renderVersion==='face-fit-1'
    const gestureRect=accessory?{...rect,width:rect.width*this.faceLocation.box.width,height:rect.height*this.faceLocation.box.height}:rect
    const step = stepGesture(this.gestureStart, pair, gestureRect, ADJUST_LIMITS)
    if (step.action === 'rebuild' || !this.gestureStart) {
      // A finger joined or left: the old baseline is meaningless, re-measure from here.
      this.gestureCounters = recordCounter(this.gestureCounters, 'rebuild', touches.length)
      this.startGesture(touches)
      return
    }
    if (step.action !== 'apply') return
    this.gestureCounters = recordCounter(this.gestureCounters, 'apply', touches.length, true)
    this.userAdjusted = true
    this.applyGestureTransform(step.transform)
  },

  onCanvasTouchEnd(event) {
    if(this.data.locating){this.faceTouch=null;return}
    const touches = (event && event.touches) || []
    this.gestureCounters = recordCounter(this.gestureCounters, 'end', touches.length)
    if (touches.length) this.startGesture(touches)
    else { this.gestureStart = null; this.flushLabels() }
  },

  onCanvasTouchCancel(event) {
    if(this.data.locating){this.faceTouch=null;return}
    const touches = (event && event.touches) || []
    this.gestureCounters = recordCounter(this.gestureCounters, 'cancel', touches.length)
    this.gestureStart = null
    this.flushLabels()
  },

  // Every move redraws, but only the label patch is rate-limited: setData per touchmove
  // is what makes the page lag behind the finger on a mid-range phone.
  applyGestureTransform(next) {
    this.data.offsetX = next.offsetX
    this.data.offsetY = next.offsetY
    this.data.scale = next.scale
    this.data.rotation = next.rotation
    this.scheduleFitDraw()
    const now = Date.now()
    if (!this.labelFlushAt || now - this.labelFlushAt >= LABEL_FLUSH_MS) this.flushLabels()
  },

  flushLabels() {
    this.labelFlushAt = Date.now()
    const patch = {
      offsetX: this.data.offsetX, offsetY: this.data.offsetY,
      scale: this.data.scale, rotation: this.data.rotation,
      offsetXLabel: `${Math.round(this.data.offsetX * 100)}%`,
      offsetYLabel: `${Math.round(this.data.offsetY * 100)}%`,
      scaleLabel: `${Math.round(this.data.scale * 100)}%`,
      rotationLabel: `${Math.round(this.data.rotation)}°`
    }
    if (this.data.debugOpen) patch.gestureCountLabel = formatCounters(this.gestureCounters)
    this.setData(patch)
  },

  // Event counters only: no coordinates, no photo path, no face data. Shown solely when
  // the development panel is opened on purpose.
  toggleGestureDebug() {
    if (!DEVELOPMENT_MODE) return
    this.countTap('诊断')
    this.setData({
      debugOpen: !this.data.debugOpen,
      gestureCountLabel: formatCounters(this.gestureCounters)
    })
  },

  onCompareStart() {
    this.countTap('对比')
    if (!this.data.hasPhoto) return
    this.data.showOriginal = true
    this.setData({ showOriginal: true })
    this.draw()
  },

  onCompareEnd() {
    if (!this.data.showOriginal) return
    this.data.showOriginal = false
    this.setData({ showOriginal: false })
    this.draw()
  },

  releaseMaterialObjects() {
    if(this.fringe){this.fringe.onload=null;this.fringe.onerror=null}
    for(const image of this.layerImages||[]){image.onload=null;image.onerror=null}
    this.layerImages=[];this.layerTextures=null;this.fringe=null;this.hairTexture=null;this.fringeReady=false
    this.setData({materialReady:false})
  },
  releasePhotoObjects() {
    this.releaseFaceFit()
    if (this.cancelPhotoImageLoad) this.cancelPhotoImageLoad()
    this.cancelPhotoImageLoad = null
    if (this.photoImage) { this.photoImage.onload = null; this.photoImage.onerror = null }
    this.photoPath = null
    this.photoImage = null
    this.photoDimensions = null
    this.lastMesh = null
    this.layout = null
    this.userAdjusted = false
    this.gestureStart = null
    if (this.context && this.cssWidth && this.cssHeight) {
      try { this.context.clearRect(0, 0, this.cssWidth, this.cssHeight) } catch (_err) {}
    }
  },

  clearPhoto() {
    this.session.clear()
    this.countTap('清空')
    this.photoGeneration = (this.photoGeneration || 0) + 1
    this.photoSelecting = false
    this.adjustmentCache = {}
    this.releasePhotoObjects()
    this.resetPhotoAdjustments()
    this.setData({
      hasPhoto: false, selectingPhoto: false, showOriginal: false, faceReady:false,locating:false,faceOverlay:[],
      status: '本次照片会话已结束。计划仍保留，重新预览时需选图。',
      offsetX: 0, offsetY: 0, scale: 1, rotation: 0, spriteFlip: false,
      offsetXLabel: '0%', offsetYLabel: '0%', scaleLabel: '100%', rotationLabel: '0°'
    })
    this.draw()
  },


  captureSession() {
    if (!this.data.hasPhoto || !this.sessionId) return
    this.session.update(this.sessionId,{face:this.faceLocation,selectedId:this.selectedStyle.id,adjustments:{...this.adjustmentCache,[this.selectedStyle.id]:cleanAdjust(this.data)},fits:{...this.fitAdjustmentCache,[this.selectedStyle.id]:cleanFit(this.fitAdjust,this.selectedStyle)}})
  },
  async resumeSession() {
    if (!this.allowSession || this.photoSelecting || this.data.hasPhoto) return
    const photo=this.session.get(); if(!photo) return
    const generation=this.beginPhotoSelection('继续使用本次照片…'); if(generation===null)return
    try {
      await this.loadPhotoPath(photo.path,generation,{width:photo.width,height:photo.height,isDemo:photo.isDemo,demoId:photo.demoId,rotation:photo.rotation,sessionId:photo.id})
      if(!this.isCurrentPhoto(generation)||!this.data.hasPhoto)return
      this.faceLocation=photo.face || (photo.isDemo && !photo.rotation ? this.faceLocation : null); this.adjustmentCache=photo.adjustments||{}; this.fitAdjustmentCache=photo.fits||{}
      if(!this.restorePlan){this.fitAdjust=cleanFit(this.fitAdjustmentCache[this.selectedStyle.id],this.selectedStyle);this.applyAdjustments(this.adjustmentCache[this.selectedStyle.id]||cleanAdjust())}
      this.setData({faceReady:!!this.faceLocation,fitValues:this.fitAdjust,status:this.faceLocation?'已继续本次照片和定位，可切换款式或比较原图。':READY_HINT}); this.draw()
    } catch (_) { this.handlePhotoLoadError(generation,'临时照片已不可读取，请重新选图。'); if(this.session.get()&&this.session.get().id===photo.id)this.session.clear() }
    finally {this.endPhotoSelection(generation)}
  },
  toggleMaterials() { this.setData({materialsOpen: !this.data.materialsOpen}) },
  toggleHelp() { this.setData({helpOpen: !this.data.helpOpen}) },
  toggleFine() { this.setData({ fineOpen: !this.data.fineOpen }) },
  toggleCatalog() { this.setData({ catalogAll: !this.data.catalogAll, previewItems: previewItems(!this.data.catalogAll, 'photo') }) },
  changeStyle(e) {
    const entry = STYLES.find(s => s.id === e.currentTarget.dataset.id)
    const style = entry && getStyle(entry.id)
    if (!style || (style.id === this.selectedStyle.id && this.selectedStyle.src === style.src && this.selectedStyle.revision === style.revision) || this.photoSelecting) return
    this.fitAdjustmentCache = this.fitAdjustmentCache || {}
    this.fitAdjustmentCache[this.selectedStyle.id] = cleanFit(this.fitAdjust,this.selectedStyle)
    this.adjustmentCache[this.selectedStyle.id] = cleanAdjust(this.data)
    const upgrading = style.id === this.selectedStyle.id
    if (upgrading) { delete this.adjustmentCache[style.id]; delete this.fitAdjustmentCache[style.id] }
    this.selectedStyle = style
    this.fitAdjust = cleanFit(this.fitAdjustmentCache[style.id],style)
    this.setData({fitSupported:!!getFitConfig(style),fitValues:this.fitAdjust,localFringe:this.fitAdjust.version==='local-fringe-mesh-1',layeredHair:this.selectedStyle.renderKind==='layered-hair'})
    this.setData({ legacyMaterial: false })
    this.layout = this.photoIsDemo ? demoLayout(this.selectedStyle || getStyle()) : null
    this.gestureStart = null
    this.setData({ selectedId: style.id, styleName: style.name, styleNote: style.note, styleRegion: style.region, showOriginal: false, status: '素材已切换，可继续手动调整。' })
    const adjustment = this.adjustmentCache[style.id] || cleanAdjust()
    this.loadFringe()
    this.applyAdjustments(adjustment)
    if (!this.data.hasPhoto) this.pendingAdjustment = adjustment
    this.rememberPreview()
  },
  useCurrentMaterial() { this.changeStyle({ currentTarget: { dataset: { id: this.selectedStyle.id } } }) },
  toggleLayerDebug(e) {
    if (!DEVELOPMENT_MODE) return
    const id=e.currentTarget.dataset.id,o=this.fitReviewOptions||{}
    if(['back','crown','front'].includes(id))o.layerOnly=o.layerOnly===id?null:id
    else if(id==='mask')o.showMask=!o.showMask
    else if(id==='mesh')o.showMesh=!o.showMesh
    else if(id==='occlusion')o.occlusion=o.occlusion===false
    else if(id==='reset')this.fitReviewOptions={}
    if(id!=='reset')this.fitReviewOptions=o
    this.setData({layerReview:JSON.stringify(this.fitReviewOptions)});this.draw()
  },
  retryMaterial() { this.loadFringe() },
  rememberPreview() { getStore().setPreview(snapshot(this, 'photo')); this.captureSession() },
  savePlan() { if((this.fitReviewOptions||{}).layerOnly||(this.fitReviewOptions||{}).showMask||(this.fitReviewOptions||{}).showMesh||(this.fitReviewOptions||{}).occlusion===false){wx.showToast({title:'请先重置分层检查，再保存计划',icon:'none'});return}; if (!this.data.hasPhoto || !this.fringeReady || this.fitFailure) return; if(this.renderVersion === 'face-fit-1' && (!this.faceLocation || this.data.locating)){this.setData({status:'请先确认面部定位，再保存个人计划。'});return}; this.rememberPreview(); savePlan(this, 'photo') },
  openLive() { openPage(`/pages/live/live?style=${encodeURIComponent(this.selectedStyle.id)}&workflow=1`) },
  openPlans() { openPage('/pages/plans/plans') },
  onUnload() {
    this.pageVisible = false
    if (this.data.hasPhoto) this.captureSession()
    this.photoGeneration++; this.releasePhotoObjects()
    if (this.unsubscribe) this.unsubscribe()
    if (this.fringe) { this.fringe.onload = null; this.fringe.onerror = null }
    for(const image of this.layerImages||[]){image.onload=null;image.onerror=null}
    this.layerImages=[];this.layerTextures=null
    this.fringe = null
    this.hairTexture = null
    this.canvas = null
    this.context = null
  }
})
