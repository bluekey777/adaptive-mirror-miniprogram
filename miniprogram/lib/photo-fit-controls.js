const {cleanFace,defaultFace,moveHandle}=require('./face-location')
const {cleanFit,getFitConfig,getFitLimits}=require('../data/hair-fit-config')
const {DEMO_PHOTOS,getPreset}=require('../data/face-presets')
const {getStyle}=require('../data/styles')
const copy=v=>JSON.parse(JSON.stringify(v))
const fitData={photoDemo:false,faceReady:false,locating:false,faceHandle:'box',faceOverlay:[],faceFrame:'',eyeLine:'',fitOpen:false,fitError:false,fitSupported:false,legacyProjection:false,demoChoices:DEMO_PHOTOS.map(p=>({id:p.id,label:p.label})),demoChoicesOpen:false,fitValues:cleanFit(),fitBoundary:false,layeredHair:false,layerReview:'{}'}
const controls={
  initFaceFit(saved,restore) {
    // Historical projection follows its selected material, never another style's preview.
    if(saved && saved.styleIds && saved.styleIds[0] !== this.selectedStyle.id)saved=null
    this.renderVersion=saved&&saved.mode==='photo'?(saved.renderVersion||'flat-1'):this.selectedStyle.revision==='d23a'?'flat-1':'face-fit-1'
    this.pendingDemoId=saved&&saved.imageKind==='demo'?(saved.demoId||'tied'):'tied'
    this.pendingFaceLocation=restore&&saved&&saved.imageKind==='demo'?cleanFace(saved.faceLocation):null
    this.pendingFitAdjust=saved&&saved.fitAdjustments?saved.fitAdjustments[this.selectedStyle.id]:null
    this.fitAdjustmentCache={};this.fitAdjust=cleanFit(this.pendingFitAdjust,this.selectedStyle)
    this.setData({legacyProjection:this.renderVersion==='flat-1',fitSupported:!!getFitConfig(this.selectedStyle),fitValues:this.fitAdjust,localFringe:this.fitAdjust.version==='local-fringe-mesh-1',layeredHair:this.selectedStyle.renderKind==='layered-hair'})
  },
  onPhotoSwapped(isDemo,demoId) {
    this.demoId=isDemo?(demoId||'tied'):''
    this.fitReviewOptions={};this.setData({layerReview:'{}'})
    this.fitAdjustmentCache={};this.fitAdjust=cleanFit(this.pendingFitAdjust,this.selectedStyle);this.pendingFitAdjust=null
    this.faceLocation=isDemo?(this.pendingFaceLocation&&this.pendingDemoId===this.demoId?cleanFace(this.pendingFaceLocation):getPreset(this.demoId)):null
    this.pendingFaceLocation=null;this.faceDraft=null;this.fitFailure=false
    this.setData({faceReady:!!this.faceLocation,locating:false,faceOverlay:[],fitValues:this.fitAdjust,fitError:false,fitBoundary:false,localFringe:this.fitAdjust.version==='local-fringe-mesh-1',layeredHair:this.selectedStyle.renderKind==='layered-hair'})
  },
  updateCanvasScreenBox() {
    if(typeof wx==='undefined'||!wx.createSelectorQuery)return
    const selection=wx.createSelectorQuery().select('#photoCanvas');if(!selection.boundingClientRect)return
    selection.boundingClientRect().exec(r=>{if(r&&r[0])this.canvasScreenBox=r[0]})
  },
  locateFace() {
    if(!this.data.hasPhoto||this.photoSelecting)return
    this.faceDraft=copy(this.faceLocation||defaultFace());this.faceDraft.confirmed=false
    this.setData({locating:true,faceHandle:'box',showOriginal:false,status:'拖动框的中心和右下角调整大小，再核对额部线、眼线；颞部点可按需微调。'})
    this.updateCanvasScreenBox();this.refreshFaceOverlay();this.draw()
  },
  selectFaceHandle(e) {this.setData({faceHandle:e.currentTarget.dataset.id})},
  refreshFaceOverlay() {
    const f=this.faceDraft,rect=this.getDisplayRect();if(!f||!rect)return
    const point=(id,label,x,y)=>({id,label,style:`left:${rect.x+x*rect.width}px;top:${rect.y+y*rect.height}px;`})
    const b=f.box
    this.setData({faceFrame:`left:${rect.x+b.x*rect.width}px;top:${rect.y+b.y*rect.height}px;width:${b.width*rect.width}px;height:${b.height*rect.height}px;`,
      eyeLine:`left:${rect.x+b.x*rect.width}px;top:${rect.y+f.eyeY*rect.height}px;width:${b.width*rect.width}px;`,
      faceOverlay:[point('box','框',b.x+b.width/2,b.y+b.height*.6),point('corner','大小',b.x+b.width,b.y+b.height),point('forehead','额部',b.x+b.width/2,f.foreheadY),point('eye','眼线',b.x+b.width/2,f.eyeY),point('imageLeft','颞部',f.temples.imageLeft.x,f.temples.imageLeft.y),point('imageRight','颞部',f.temples.imageRight.x,f.temples.imageRight.y)]})
  },
  faceTouchStart(e) {
    if(!this.data.locating)return false
    const id=e.currentTarget&&e.currentTarget.dataset&&e.currentTarget.dataset.point
    if(id)this.setData({faceHandle:id})
    const t=(e.touches||[])[0];this.faceTouch=t?{x:t.clientX,y:t.clientY}:null
    return true
  },
  faceTouchMove(e) {
    if(!this.data.locating)return false
    const t=(e.touches||[])[0],rect=this.getDisplayRect();if(!t||!this.faceTouch||!rect)return true
    // Delta uses the image's actual display rectangle, never the canvas letterbox or page.
    const moved=moveHandle(this.faceDraft,this.data.faceHandle,(t.clientX-this.faceTouch.x)/rect.width,(t.clientY-this.faceTouch.y)/rect.height)
    if(moved)this.faceDraft=moved
    this.faceTouch={x:t.clientX,y:t.clientY};this.refreshFaceOverlay();return true
  },
  nudgeFace(e) {
    if(!this.data.locating)return
    const {axis,step}=e.currentTarget.dataset,amount=Number(step)
    if(!['x','y'].includes(axis)||!Number.isFinite(amount))return
    const next=moveHandle(this.faceDraft,this.data.faceHandle,axis==='x'?amount:0,axis==='y'?amount:0)
    if(next){this.faceDraft=next;this.refreshFaceOverlay()}
  },
  confirmFace() {
    const f=cleanFace({...this.faceDraft,confirmed:true});if(!f){this.setData({status:'定位未完成，请核对面部框、眼线与额部位置。'});return}
    this.faceLocation=f;this.faceDraft=null;this.faceTouch=null
    this.setData({faceReady:true,locating:false,faceOverlay:[],status:'定位已确认。可调整刘海与侧发，再按住查看原图。'})
    this.draw();this.rememberPreview()
  },
  cancelFace() { this.faceDraft=null;this.faceTouch=null;this.setData({locating:false,faceOverlay:[],status:this.faceLocation?'保留原来的面部定位。':'尚未确认定位，照片仍保留。'});this.draw() },
  useFaceFit() {
    if(this.selectedStyle.revision==='d23a') {this.selectedStyle=getStyle(this.selectedStyle.id);this.loadFringe();this.setData({legacyMaterial:false,styleNote:this.selectedStyle.note})}
    this.renderVersion='face-fit-1';this.fitAdjust=cleanFit(null,this.selectedStyle);this.resetAdjust()
    if(this.photoIsDemo&&!this.faceLocation)this.faceLocation=getPreset(this.demoId||'tied')
    this.setData({legacyProjection:false,fitSupported:!!getFitConfig(this.selectedStyle),faceReady:!!this.faceLocation,fitValues:this.fitAdjust,status:'已改用面部定位贴合，请核对定位和比例。'})
    if(!this.faceLocation)this.locateFace();else this.draw()
  },
  useFlatPreview() {this.renderVersion='flat-1';this.fitFailure=false;if(this.fringe){this.fringeReady=true;this.setData({materialReady:true})};this.setData({legacyProjection:true,locating:false,faceOverlay:[],fitError:false,status:'已切换整体贴图调整；此方式不做面部形变。'});this.draw()},
  toggleFit() {this.setData({fitOpen:!this.data.fitOpen})},
  adjustFit(e) {
    const {field,step}=e.currentTarget.dataset;if(!getFitLimits(this.selectedStyle)[field]||!Number.isFinite(Number(step))||!this.faceLocation)return
    this.fitAdjust=cleanFit({...this.fitAdjust,[field]:this.fitAdjust[field]+Number(step)},this.selectedStyle)
    this.setData({fitValues:this.fitAdjust,localFringe:this.fitAdjust.version==='local-fringe-mesh-1',layeredHair:this.selectedStyle.renderKind==='layered-hair'});this.draw()
  },
  resetFit() {this.fitAdjust=cleanFit(null,this.selectedStyle);this.setData({fitValues:this.fitAdjust,localFringe:this.fitAdjust.version==='local-fringe-mesh-1',layeredHair:this.selectedStyle.renderKind==='layered-hair'});this.draw()},
  toggleDemoChoices() {this.setData({demoChoicesOpen:!this.data.demoChoicesOpen})},
  releaseFaceFit() {
    if(this.fitFrame!==undefined&&this.fitFrame!==null&&this.canvas&&this.canvas.cancelAnimationFrame)this.canvas.cancelAnimationFrame(this.fitFrame)
    this.fitFrame=null;this.faceLocation=null;this.faceDraft=null;this.faceTouch=null;this.canvasScreenBox=null
  },
  scheduleFitDraw() {
    if(this.renderVersion!=='face-fit-1'||!getFitConfig(this.selectedStyle)||!this.canvas||typeof this.canvas.requestAnimationFrame!=='function'){this.draw();return}
    if(this.fitFrame!==undefined&&this.fitFrame!==null)return
    const generation=this.photoGeneration
    this.fitFrame=this.canvas.requestAnimationFrame(()=>{this.fitFrame=null;if(this.isCurrentPhoto(generation))this.draw()})
  }
}
module.exports={fitData,controls}
