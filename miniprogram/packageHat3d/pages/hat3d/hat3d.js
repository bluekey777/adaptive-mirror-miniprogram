const kumoTheme=require('../../../lib/kumo-theme')
const {getStyle}=require('../../../data/styles')
const {MODELS,isHatModel}=require('../../../data/hat-models')
const {getStore,cleanAdjust}=require('../../../lib/demo-store')
const {snapshot}=require('../../../lib/preview-workflow')
const {cleanCalibration}=require('../../../lib/hat-calibration')
const {openPage}=require('../../../lib/navigation')
const {BUILD_TAG}=require('../../../data/build')
Page({
 data:{mounted:false,starting:false,status:'开启相机后，保持正面开始试戴。',fineOpen:false,debugOpen:false,helpOpen:true,showOriginal:false,
 rendererBackend:'xr-hat-3d',rendererStatus:'pending',errorCode:'',faceVisible:false,occlusionReady:true,occlusionOff:false,inspect:false,inspectYaw:0,inspectPitch:0,
 selectedId:'hat-curved-cap',styleName:'深蓝弯檐棒球帽',modelRevision:'baseball-cap-v1',models:Object.keys(MODELS).map(id=>({id,label:MODELS[id].label,name:getStyle(id).name,src:getStyle(id).src})),
 primaryId:'',backupId:'',primaryName:'未选择',backupName:'未选择',choiceNote:'',
 cssWidth:320,cssHeight:345,pixelWidth:640,pixelHeight:690,adjustment:{},calibration:{},
 offsetX:0,offsetY:0,scale:1,rotation:0,xLabel:'0%',yLabel:'0%',scaleLabel:'100%',rotationLabel:'0°',
 fps:0,validPercent:0,tracking:'IDLE',filter:'—',poseLabel:'等待人脸',modelFitLabel:'',acquisitionLabel:'等待识别结果',traceActive:false,traceLabel:'尚未记录',buildTag:BUILD_TAG},
 onLoad(options={}){
  this.visible=true;this.epoch=0;this.configs={};this.choices={}
  const store=getStore(),p=store.getPreview(),old=store.getPlans().find(x=>x.id===store.getEditingId())
  if(old&&old.comparison){for(const c of [old.comparison.primary,old.comparison.backup].filter(Boolean)){this.configs[c.styleIds[0]]=c;this.choices[c.styleIds[0]]=c};this.setData({primaryId:old.comparison.primary.styleIds[0],backupId:old.comparison.backup?old.comparison.backup.styleIds[0]:'',choiceNote:old.comparison.choiceNote||''})}
  if(p&&p.mode==='live'&&isHatModel(p.styleIds[0])){const id=p.styleIds[0],a=p.rendererBackend==='xr-hat-3d'?p.adjustments[id]:(p.backendAdjustments||{})['xr-hat-3d'];this.configs[id]={...p,adjustments:{[id]:a||cleanAdjust(null,'live')}}}
  const id=isHatModel(options.style)?options.style:p&&p.rendererBackend==='xr-hat-3d'&&isHatModel(p.styleIds[0])?p.styleIds[0]:'hat-curved-cap'
  const info=wx.getSystemInfoSync(),width=info.windowWidth-40,height=Math.round(width*1.08)
  this.setData({cssWidth:width,cssHeight:height,pixelWidth:Math.round(width*(info.pixelRatio||1)),pixelHeight:Math.round(height*(info.pixelRatio||1)),inspect:options.inspect==='1'})
  this.selectStyle(id);this.refreshChoices()
  if(this.data.inspect)this.setData({mounted:true,helpOpen:false,status:'模型查看：模拟姿态，未开启相机'})
 },
 onShow(){kumoTheme.apply(this);this.visible=true},
 setAdjustment(a){this.setData({...a,adjustment:a,xLabel:Math.round(a.offsetX*100)+'%',yLabel:Math.round(a.offsetY*100)+'%',scaleLabel:Math.round(a.scale*100)+'%',rotationLabel:Math.round(a.rotation)+'°'})},
 capture(){if(this.selectedStyle){const c=snapshot(this,'live');this.configs[this.selectedStyle.id]=c;return c}},
 selectStyle(id){
  if(!isHatModel(id))return
  this.selectedStyle=getStyle(id);const c=this.configs[id];this.backendAdjustments=c&&c.backendAdjustments||{}
  this.modelCalibration=cleanCalibration(c&&c.modelCalibration,id)
  let a=cleanAdjust(c&&c.adjustments[id],'live');if(this.modelCalibration.resetUserFit){a=cleanAdjust(null,'live');delete this.modelCalibration.resetUserFit}
  this.setData({selectedId:id,styleName:this.selectedStyle.name,modelRevision:MODELS[id].modelRevision,calibration:this.modelCalibration,showOriginal:false});this.setAdjustment(a)
 },
 changeStyle(e){const id=e.currentTarget.dataset.id;if(!isHatModel(id)||id===this.data.selectedId)return;this.capture();this.selectStyle(id)},
 refreshChoices(){this.setData({primaryName:this.data.primaryId?getStyle(this.data.primaryId).name:'未选择',backupName:this.data.backupId?getStyle(this.data.backupId).name:'未选择'})},
 invalidateChoice(){const id=this.selectedStyle.id;delete this.choices[id];this.setData({primaryId:this.data.primaryId===id?'':this.data.primaryId,backupId:this.data.backupId===id?'':this.data.backupId});this.refreshChoices()},
 canChoose(){return !this.data.inspect&&this.data.faceVisible&&this.data.occlusionReady&&!this.data.occlusionOff&&!this.data.showOriginal},
 choosePrimary(){if(!this.canChoose())return;const id=this.selectedStyle.id;this.choices[id]=this.capture();this.setData({primaryId:id,backupId:this.data.backupId===id?'':this.data.backupId});this.refreshChoices()},
 chooseBackup(){if(!this.canChoose())return;const id=this.selectedStyle.id;if(id===this.data.primaryId){wx.showToast({title:'备用请选择另一款',icon:'none'});return};this.choices[id]=this.capture();this.setData({backupId:id});this.refreshChoices()},
 clearBackup(){this.setData({backupId:''});this.refreshChoices()},
 inputNote(e){this.setData({choiceNote:e.detail.value.slice(0,400)})},
 async start(){
  if(this.data.starting||this.data.mounted||!this.visible)return
  const epoch=++this.epoch;this.setData({starting:true,status:'正在申请相机权限…',errorCode:''})
  const current=()=>this.visible&&this.epoch===epoch&&this.data.starting
  try{
   if(wx.requirePrivacyAuthorize)await new Promise((resolve,reject)=>wx.requirePrivacyAuthorize({success:resolve,fail:reject}))
   if(!current())return
   const settings=await new Promise((resolve,reject)=>wx.getSetting({success:resolve,fail:reject}));if(!current())return
   if(settings.authSetting&&settings.authSetting['scope.camera']===false)throw Error('denied')
   if(!settings.authSetting||!settings.authSetting['scope.camera'])await new Promise((resolve,reject)=>wx.authorize({scope:'scope.camera',success:resolve,fail:reject}))
   if(!current())return
   if(!wx.createVKSession||!wx.getXrFrameSystem)throw Error('unsupported')
   this.setData({starting:false,mounted:true,helpOpen:false,rendererStatus:'pending',status:'正在准备两款帽饰…'})
  }catch(_){if(current())this.setData({starting:false,mounted:false,rendererStatus:'fallback',status:'相机或三维能力暂不可用，请重试或查看二维试戴。',errorCode:'XR_PERMISSION_OR_CAPABILITY_UNAVAILABLE'})}
 },
 component(){try{return this.selectComponent('#hat3d')}catch(_){return null}},
 stop(){this.epoch++;const c=this.component();if(c){if(c.getTrace)this.lastTrace=c.getTrace();if(c.pause)c.pause()};this.setData({mounted:false,starting:false,faceVisible:false,showOriginal:false,traceActive:false,status:'相机已停止。'})},
 onStatus({detail}){const ready=!!detail.poseReady&&!!detail.faceVisible;this.setData({status:detail.status,errorCode:detail.code,tracking:detail.tracking,faceVisible:ready,occlusionReady:detail.occlusionReady!==false,rendererStatus:ready?'ready':'pending'})},
 onFailure({detail}){const c=this.component();if(c&&c.getTrace)this.lastTrace=c.getTrace();this.setData({mounted:false,starting:false,faceVisible:false,traceActive:false,rendererStatus:'fallback',status:detail.status,errorCode:detail.code})},
 onMetrics({detail}){
  this.setData({fps:detail.fps,validPercent:detail.validPercent,tracking:detail.tracking,filter:detail.filter,modelFitLabel:detail.modelFitLabel||'',poseLabel:detail.poseAvailable?'当前三维姿态可用':'当前三维姿态缺失',acquisitionLabel:detail.acquisition?'识别 '+detail.acquisition.valid+'/'+detail.acquisition.received+' · 编号变化 '+detail.acquisition.idChanges+' · 间隔 '+(detail.eventIntervalMs||0)+'ms · '+detail.acquisition.reason:'等待识别结果'})
  if(this.data.traceActive){const c=this.component(),t=c&&c.getTrace();if(t)this.setData({traceActive:t.active,traceLabel:'已记录 '+t.samples.length+' 条'+(t.active?'':' · 已停止')})}
 },
 adjust(e){const k=e.currentTarget.dataset.axis,step=Number(e.currentTarget.dataset.step);if(!['offsetX','offsetY','scale','rotation'].includes(k)||!Number.isFinite(step))return;this.invalidateChoice();this.setAdjustment(cleanAdjust({...this.data,[k]:this.data[k]+step},'live'))},
 calibrate(e){const i=Number(e.currentTarget.dataset.index),step=Number(e.currentTarget.dataset.step);if(![0,1,2].includes(i)||!Number.isFinite(step))return;this.invalidateChoice();const c=cleanCalibration(this.modelCalibration,this.selectedStyle.id);c.positionOffset[i]+=step;this.modelCalibration=cleanCalibration(c,this.selectedStyle.id);this.setData({calibration:this.modelCalibration})},
 reset(){this.invalidateChoice();this.modelCalibration=cleanCalibration(null,this.selectedStyle.id);this.setData({calibration:this.modelCalibration});this.setAdjustment(cleanAdjust(null,'live'))},
 toggleFine(){this.setData({fineOpen:!this.data.fineOpen})},toggleDebug(){this.setData({debugOpen:!this.data.debugOpen})},toggleHelp(){this.setData({helpOpen:!this.data.helpOpen})},
 compareStart(){this.setData({showOriginal:true})},compareEnd(){this.setData({showOriginal:false})},
 inspectAngle(e){this.setData({inspectYaw:Number(e.currentTarget.dataset.yaw)||0,inspectPitch:Number(e.currentTarget.dataset.pitch)||0})},
 toggleOcclusion(){this.setData({occlusionOff:!this.data.occlusionOff});if(this.data.occlusionOff)this.invalidateChoice()},
 startTrace(){const c=this.component();if(c){c.startTrace();this.setData({traceActive:true,traceLabel:'正在记录 · 最长10秒'})}},
 copyTrace(){const c=this.component();if(c){c.stopTrace();this.lastTrace=c.getTrace()};this.setData({traceActive:false});const t=this.lastTrace;if(!t||!t.samples.length){wx.showToast({title:'还没有诊断记录',icon:'none'});return};wx.setClipboardData({data:JSON.stringify({build:BUILD_TAG,...t}),success:()=>wx.showToast({title:'诊断已复制',icon:'none'})})},
 remember(){if(!this.data.inspect&&this.selectedStyle)getStore().setPreview(this.capture())},
 savePlan(){
  if(!this.canChoose()||!this.data.primaryId)return
  const primary=this.choices[this.data.primaryId],backup=this.data.backupId?this.choices[this.data.backupId]:null
  const r=getStore().saveComparison(primary,backup,this.data.choiceNote);if(!r.ok){wx.showToast({title:r.message,icon:'none'});return}
  this.saved=true;openPage('/pages/plans/plans?plan='+encodeURIComponent(r.id))
 },
 back2D(){const config=this.capture();config.rendererBackend='sprite-2d';config.rendererStatus='fallback';config.adjustments[this.selectedStyle.id]=cleanAdjust(config.backendAdjustments['sprite-2d'],'live');getStore().setPreview(config);this.returning2D=true;this.stop();openPage('/pages/live/live?style='+encodeURIComponent(this.selectedStyle.id)+'&restore=1')},
 onHide(){this.visible=false;if(!this.returning2D&&!this.saved)this.remember();this.stop()},onUnload(){this.visible=false;if(!this.returning2D&&!this.saved)this.remember();this.stop()}
})
