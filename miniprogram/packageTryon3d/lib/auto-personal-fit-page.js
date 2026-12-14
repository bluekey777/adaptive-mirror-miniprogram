const auto=require('./auto-personal-fit');
const personal=require('./personal-fit');
const catalog=require('../data/catalog');
const cfg=auto.featureConfig;
const autoData={autoBusy:false,autoHasReference:false,autoMessage:'自动给出宽度建议；高度、深度及整体大小保持原值。',autoReportText:'',
 featureMarkers:[],featureHasSample:false,featurePointsConfirmed:false,featureReferencePending:false,autoReferenceLabel:'采集参考',autoReferenceStatus:'',personalRenderProfiles:personal.profiles()};
function family(page){return page.data.verifiedHeadwear||(page.data.pair&&page.data.pairActive==='hat')?'headwear':'eyewear';}
function modelFor(page,key){return page.data.pair?(key==='eyewear'?page.data.pairEyeId:page.data.pairHatId):(family(page)===key?page.data.selected:'');}
function fitFor(page,key){return page.data.pair?(key==='eyewear'?page.data.pairEyeFit:page.data.pairHatFit):page.data.nativeFit||{scale:1};}
function context(page){const key=family(page),id=modelFor(page,key),item=catalog.get(id);return {key,id,item,recipe:cfg.recipe(item),fit:fitFor(page,key)};}
function device(api){
 try{const d=api.getDeviceInfo?api.getDeviceInfo():{},a=api.getAppBaseInfo?api.getAppBaseInfo():{};return [d.model||'',d.platform||'',a.SDKVersion||''].join('|')||'unknown';}catch(e){return 'unknown';}
}
const reasons={
 'scene-not-ready':'相机场景未就绪','tracking-lost':'没有稳定追踪到人脸','face-not-frontal':'请正对镜头',
 'synced-points-unavailable':'量尺点未就绪','invalid-head-matrix':'头模坐标不可用','invalid-point':'量尺点无效',
 'feature-geometry-invalid':'量尺位置不可靠','projection-unavailable':'无法检查远近距离','face-out-of-view':'请让脸完整留在画面中',
 'feature-api-unavailable':'量尺读取失败','unstable-feature':'采样不稳定','insufficient-frames':'有效采样不足',
 'move-farther':'请稍退远一些再保持稳定','distance-bias':'远近读数不一致，保留原尺寸',
 'distance-not-verified':'远近采样尚未通过','unsupported-material':'这件素材的量尺尚未校准，请继续手动调节',
 'width-out-of-range':'建议超出保守范围，保留原尺寸','invalid-item-scale':'当前整体大小无效',
 'reference-incompatible':'参考不兼容','material-rotated':'素材已手动旋转，请回到正面后重试',
 'timeout':'采样超时，请保持正面后重试'
};
const message=reason=>reasons[reason]||'未能生成可靠建议，保留原尺寸';
const autoMethods={
 initAutoFit(api){
  this._autoApi=api;this._featureDevice=device(api);
  this._featureStore=auto.createFeatureStore(api);
  this._featureReferenceStore=auto.createFeatureStore(api,auto.FEATURE_REFERENCE_KEY);
  let saved=this._featureStore.read(),refs=this._featureReferenceStore.read();
  if(saved.device!==this._featureDevice)saved=auto.emptyFeatureState();
  if(refs.device!==this._featureDevice)refs=auto.referenceState();
  saved.device=this._featureDevice;refs.device=this._featureDevice;
  this._featureSaved=auto.featureState(saved);this._featureDraft=auto.clone(this._featureSaved);this._featureReferences=refs;
  this.refreshPersonalFit();
 },
 renderFeatureProfiles(base){
  const profiles=personal.profiles(base),state=this._featureDraft;
  if(!state)return profiles;
  for(const key of ['eyewear','headwear']){
   const id=modelFor(this,key),item=catalog.get(id),recipe=cfg.recipe(item),fit=fitFor(this,key);
   if(!id||!item||!recipe||!fit||state.disabledFamilies.includes(key))continue;
   let record=state.items[id];
   // An existing item override becomes inactive when its revision or overall scale changes.
   if(record){if(record.revision===item.assetRevision&&Math.abs(record.itemScale-fit.scale)<1e-9)profiles[key].width=record.width;continue;}
   if(key===family(this)&&state.pointMapConfirmed&&auto.validSample(state.sample)){
    const p=auto.proposeFeature(state.sample,recipe,fit,profiles[key],state.calibrationReferences[key]||null);
    if(p.ok){record={family:key,width:p.profile.width,itemScale:fit.scale,revision:item.assetRevision,source:'feature-auto'};state.items[id]=record;profiles[key].width=record.width;}
   }
  }
  return profiles;
 },
 featureDirty(){return !!(this._featureDraft&&JSON.stringify(auto.featureState(this._featureDraft))!==JSON.stringify(this._featureSaved));},
 updateFeatureView(){
  const state=this._featureDraft||auto.emptyFeatureState(),key=family(this),ref=this._featureReferences&&this._featureReferences.families[key];
  const pending=this._pendingFeatureReference,c=context(this),activePending=!!(pending&&pending.modelId===c.id&&pending.reference.family===key);
  this.setData({featureHasSample:auto.validSample(state.sample)||!!pending,featurePointsConfirmed:state.pointMapConfirmed===true,autoHasReference:!!ref,
   featureReferencePending:activePending,autoReferenceLabel:activePending?'保存本次参考':ref?'重新采集参考':'采集参考',
   autoReferenceStatus:activePending?'本次量尺已完成，核对后保存。':ref?'此品类已有本机参考。':''});
 },
 editFeatureWidth(axis,value){
  const c=context(this),state=this._featureDraft,record=state&&state.items[c.id];
  if(axis!=='width'||!record||!c.item)return false;
  state.items[c.id]={family:c.key,width:personal.clean({width:value}).width,itemScale:c.fit.scale,revision:c.item.assetRevision,source:'manual-item'};
  return true;
 },
 featureSaveError(){
  const state=this._featureDraft;
  if(this.featureDirty()&&state&&Object.values(state.items).some(x=>x.source==='feature-auto')&&!state.pointMapConfirmed)return '请先核对绿色外眼角和紫色侧脸量尺，并勾选确认位置。';
  return '';
 },
 saveFeatureFit(){
  if(!this.featureDirty())return true;
  if(this.featureSaveError()||!this._featureStore)return false;
  const state=auto.featureState(this._featureDraft);
  if(!this._featureStore.save(state))return false;
  this._featureSaved=auto.clone(state);this._featureDraft=auto.clone(state);this._autoBefore=null;return true;
 },
 discardFeatureFit(){
  if(this._featureSaved)this._featureDraft=auto.clone(this._featureSaved);
  this._autoBefore=null;this._pendingFeatureReference=null;this.setData({featureMarkers:[]});
 },
 resetFeatureFamily(key){
  const state=this._featureDraft;if(!state)return;
  for(const id of Object.keys(state.items))if(state.items[id].family===key)delete state.items[id];
  if(!state.disabledFamilies.includes(key))state.disabledFamilies.push(key);
  this._autoBefore=null;this._pendingFeatureReference=null;this.setData({featureMarkers:[]});
 },
 clearFeatureFit(){
  const state=auto.emptyFeatureState();state.device=this._featureDevice||'';
  if(this._featureStore&&!this._featureStore.save(state))return false;
  this._featureSaved=auto.clone(state);this._featureDraft=auto.clone(state);this._autoBefore=null;this._pendingFeatureReference=null;
  this.setData({featureMarkers:[],autoMessage:'已清空这位使用者的量尺及单件宽度；已确认的参考保留。'});return true;
 },
 confirmFeaturePoints(e){
  const yes=e&&e.detail&&Array.isArray(e.detail.value)&&e.detail.value.includes('yes');
  if(!this._featureDraft||this.data.autoBusy)return;
  if(yes&&(!(auto.validSample(this._featureDraft.sample)||this._pendingFeatureReference)||this.data.featureMarkers.length!==4))return;
  this._featureDraft.pointMapConfirmed=!!yes;this.refreshPersonalFit();
 },
 cancelAutoFit(){
  const run=this._autoRun;if(run){this._autoRun=null;clearTimeout(run.timer);try{run.scene.event.remove('tick',run.tick)}catch(e){}}
  this.setData({autoBusy:false});
 },
 startAutoReference(){
  const c=context(this),pending=this._pendingFeatureReference;
  if(pending&&pending.modelId===c.id&&pending.itemScale===c.fit.scale){
   const rendered=this.data.personalRenderProfiles||personal.profiles(this.data.personalProfiles);
   if(!c.recipe||pending.reference.revision!==c.item.assetRevision||Math.abs(c.recipe.designWearSpan*c.fit.scale*rendered[c.key].width-pending.reference.wearSpan)>1e-6){this._pendingFeatureReference=null;this.setData({autoMessage:'宽度条件已变化，请先保存校准，再重新采样参考。'});return;}
   if(!this._featureDraft.pointMapConfirmed){this.setData({autoMessage:'先核对量尺位置并勾选确认，再点“保存本次参考”。'});return;}
   const refs=auto.clone(this._featureReferences);refs.families[c.key]=pending.reference;
   if(this._featureReferenceStore.save(refs)){this._featureReferences=refs;this._pendingFeatureReference=null;this.setData({autoMessage:'参考已保存，可用“按参考适配”迁移宽度。'});this.updateFeatureView();}
   else this.setData({autoMessage:'参考保存失败，请重试。'});
   return;
  }
  if(this.data.personalDirty){this.setData({autoMessage:'请先保存并确认当前个人校准，再设为参考。'});return;}
  this.collectAutoFit('reference');
 },
 startAutoFit(){this.collectAutoFit('feature');},
 startAutoMigration(){this.collectAutoFit('migration');},
 collectAutoFit(mode){
  if(this.data.autoBusy||this.data.inspect||this.visible===false||!this.data.mounted||this.data.fitProbeBusy||this.data.showOriginal)return;
  const c=context(this),ref=this._featureReferences&&this._featureReferences.families[c.key];
  if(!c.recipe){this.setData({autoMessage:message('unsupported-material')});return;}
  if(Math.abs(c.fit.yaw||0)>10||Math.abs(c.fit.pitch||0)>10){this.setData({autoMessage:message('material-rotated')});return;}
  if(mode==='migration'&&!ref){this.setData({autoMessage:'当前品类尚无已确认参考，可先使用自动宽度建议。'});return;}
  const component=this.component();
  if(!component||!component.scene||!component.scene.event){this.setData({autoMessage:message('scene-not-ready')});return;}
  this._gesture=null;this._gestureLock=null;this._pendingFeatureReference=null;
  const captureProfile=personal.clean((this.data.personalRenderProfiles||personal.profiles(this.data.personalProfiles))[c.key]);
  const run={mode,component,scene:component.scene,context:c,captureProfile,fitSignature:JSON.stringify(c.fit),near:null,stage:'near',frames:[],last:-Infinity,rejected:0,started:Date.now()};
  this._autoRun=run;
  this.setData({autoBusy:true,featureMarkers:[],autoReportText:'',autoMessage:'第 1 段：保持当前距离，正对镜头约 2 秒。'});
  const finish=far=>{
   const sample=auto.combineDistances(run.near,far);
   this.cancelAutoFit();
   const report={version:1,experimental:true,basis:cfg.BASIS,templateVersion:cfg.VERSION,device:this._featureDevice,mode,modelId:c.id,
    near:run.near,far,sample,rejectedReads:run.rejected,elapsedMs:Date.now()-run.started,pointMapConfirmed:false,
    capture:{fit:auto.clone(c.fit),profile:run.captureProfile,effectiveWidth:Number((c.fit.scale*run.captureProfile.width).toFixed(6))}};
   if(!sample.ok){report.reason=sample.reason;this.setData({autoMessage:message(sample.reason),autoReportText:JSON.stringify(report,null,2)});return;}
   const old=this._featureDraft||auto.emptyFeatureState();
   const state=auto.clone(old);state.device=this._featureDevice;
   if(mode==='reference'){
    const rendered=this.data.personalRenderProfiles||personal.profiles(this.data.personalProfiles);
    const reference={basis:cfg.BASIS,family:c.key,feature:c.recipe.feature,featureSpan:sample.features[c.recipe.feature],
     wearSpan:c.recipe.designWearSpan*c.fit.scale*rendered[c.key].width,designWearSpan:c.recipe.designWearSpan,modelId:c.id,revision:c.item.assetRevision};
    this._pendingFeatureReference={modelId:c.id,itemScale:c.fit.scale,reference,sample};
    this.updateFeatureView();
    report.reference=reference;this.setData({autoMessage:'量尺已完成。核对点位并勾选确认，再点“保存本次参考”。'});
   }else{
    const current=(this.data.personalRenderProfiles||personal.profiles(this.data.personalProfiles))[c.key];
    const p=auto.proposeFeature(sample,c.recipe,c.fit,current,mode==='migration'?ref:null);report.proposal=p;
    if(p.ok){
     if(!this._autoBefore)this._autoBefore=auto.clone(old);
     state.sample=sample;state.disabledFamilies=state.disabledFamilies.filter(k=>k!==c.key);
     for(const id of Object.keys(state.items))if(state.items[id].family===c.key&&state.items[id].source!=='manual-item')delete state.items[id];
     if(mode==='migration')state.calibrationReferences[c.key]=auto.clone(ref);else delete state.calibrationReferences[c.key];
     state.items[c.id]={family:c.key,width:p.profile.width,itemScale:c.fit.scale,revision:c.item.assetRevision,source:'feature-auto'};
     this._featureDraft=state;this.refreshPersonalFit();
     this.setData({personalMessage:'正在预览单件宽度建议，尚未保存。',autoMessage:'宽度建议已预览。核对量尺，转头检查效果后保存，或撤销。'});
    }else this.setData({autoMessage:message(p.reason)});
   }
   this.setData({autoReportText:JSON.stringify(report,null,2)});
  };
  run.tick=()=>{
   if(this._autoRun!==run)return;
   const now=Date.now();if(now-run.last<cfg.RULES.sampleIntervalMs)return;run.last=now;
   const active=context(this);
   if(this.component()!==component||active.id!==c.id||active.key!==c.key||JSON.stringify(active.fit)!==run.fitSignature||this.data.showOriginal||this.visible===false){this.cancelAutoFit();this.setData({featureMarkers:[],autoMessage:'采样条件已变化，保留原尺寸。'});return;}
   const f=auto.readFeatureFrame(component);
   if(!f.ok){
    const hadSample=!!run.near||run.frames.length>0;run.frames=[];run.rejected++;run.lastReason=f.reason;
    if(hadSample&&['tracking-lost','face-not-frontal','face-out-of-view'].includes(f.reason)){
     this.cancelAutoFit();this.setData({featureMarkers:[],autoMessage:message(f.reason)+'，本次采样已取消。',
      autoReportText:JSON.stringify({version:1,mode,modelId:c.id,basis:cfg.BASIS,reason:f.reason,stage:run.stage,rejectedReads:run.rejected},null,2)});
    }
    return;
   }
   this.setData({featureMarkers:f.markers});
   if(run.stage==='far'&&f.projectedWidth/run.near.projectedWidth>cfg.RULES.farProjectedRatio){run.frames=[];run.lastReason='move-farther';return;}
   run.frames.push(f);
   if(run.frames.length<cfg.RULES.frames)return;
   const s=auto.summarizeFeatures(run.frames);
   if(!s.ok){run.frames=[];run.lastReason=s.reason;return;}
   if(run.stage==='near'){run.near=s;run.stage='far';run.frames=[];run.lastReason='move-farther';this.setData({autoMessage:'第 2 段：稍退远，让脸在画面中变小，再保持正面约 2 秒。'});return;}
   finish(s);
  };
  run.timer=setTimeout(()=>{
   if(this._autoRun!==run)return;this.cancelAutoFit();
   this.setData({featureMarkers:[],autoMessage:message(run.lastReason||'timeout'),autoReportText:JSON.stringify({version:1,mode,modelId:c.id,basis:cfg.BASIS,reason:run.lastReason||'timeout',stage:run.stage,validFrames:run.frames.length,rejectedReads:run.rejected},null,2)});
  },cfg.RULES.timeoutMs);
  try{run.scene.event.add('tick',run.tick)}catch(e){this.cancelAutoFit();this.setData({autoMessage:'采样未启动，保留原尺寸。'});}
 },
 undoAutoFit(){
  this.cancelAutoFit();
  if(this._autoBefore)this._featureDraft=auto.clone(this._autoBefore);
  this._autoBefore=null;this._pendingFeatureReference=null;
  this.setData({featureMarkers:[],autoMessage:'已撤销未保存的自动建议，手动参数保持原值。'});this.refreshPersonalFit();
 },
 copyAutoFitReport(){
  if(!this.data.autoReportText||!this._autoApi)return;
  try{
   const report=JSON.parse(this.data.autoReportText),c=context(this);
   report.pointMapConfirmed=!!(this._featureDraft&&this._featureDraft.pointMapConfirmed);
   report.pointIds=cfg.POINTS;
   report.currentMaterial=c.id;
   report.currentPreview=(this.data.personalRenderProfiles||personal.profiles(this.data.personalProfiles))[c.key];
   report.currentDraftSaved=!this.featureDirty();
   const stored=this._featureReferences&&this._featureReferences.families[c.key],pending=this._pendingFeatureReference;
   report.storedReferenceAvailable=!!stored;
   report.storedReference=stored?auto.clone(stored):null;
   report.referencePending=!!(pending&&pending.modelId===c.id&&pending.reference.family===c.key);
   report.currentFit=auto.clone(c.fit);
   report.currentEffectiveWidth=Number((c.fit.scale*report.currentPreview.width).toFixed(6));
   if(report.mode==='reference'&&report.reference){
    const saved=this._featureReferences&&this._featureReferences.families[report.reference.family];
    report.referenceSaved=!!saved&&Object.entries(report.reference).every(([k,v])=>saved[k]===v);
   }
   this._autoApi.setClipboardData({data:JSON.stringify(report,null,2)});
  }catch(e){this._autoApi.setClipboardData({data:this.data.autoReportText});}
 }
};
module.exports={autoData,autoMethods};
