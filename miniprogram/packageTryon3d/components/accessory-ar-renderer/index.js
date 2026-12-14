const yuv=require('../../lib/xr-yuv-camera')
const {createFaceDepthMaterial}=require('../../lib/face-depth-material')
const {get}=require('../../data/catalog')
const {HEAD_PROFILE,createHeadSolver,proxyTransform}=require('../../lib/head-proxy-solver')
const {resolveOcclusion}=require('../../lib/occlusion-controller')
const {node,createAccessoryRig,applyAccessoryFit,createDebugAxes}=require('../../lib/ar-scene-rig')
const M=require('../../lib/head-space')
const {adaptFaceAnchor,createClock}=require('../../../lib/face-tracker-adapter')
const {createTrackingState}=require('../../../lib/tracking-state')
Component({
 properties:{frameWidth:Number,frameHeight:Number,modelId:{type:String,value:'jeeliz-rectangle'},fit:Object,showOriginal:Boolean,inspect:Boolean,inspectYaw:Number,inspectPitch:Number,inspectRoll:Number,occlusionMode:{type:String,value:'full'},proxyDebug:Boolean,axesDebug:Boolean,diagnosticEnabled:Boolean,proxyScale:{type:Number,value:1}},
 observers:{'modelId':function(id){if(this.scene)this.selectModel(id)},'fit':function(){this.applyFit()},'showOriginal':function(){this.visibility(this.lastVisible)},'occlusionMode,proxyDebug,axesDebug,proxyScale':function(){if(this.scene)this.applyOcclusion()},'inspectYaw,inspectPitch,inspectRoll':function(){if(this.properties.inspect&&this.scene)this.inspectPose()}},
 lifetimes:{attached(){this.alive=true;this.epoch=0;this.selection=0;this.clock=createClock();this.tracker=createTrackingState();this.headSolver=createHeadSolver();this.assets=[];this.models={};this.pending={};this.proxies={};this.materials={};this.destroyedSessions=new WeakSet();this.lastVisible=false;this.sceneTimer=setTimeout(()=>this.fail('XR_SCENE_TIMEOUT','设备未能准备三维画面'),12000)},detached(){this.alive=false;this.dispose()}},
 methods:{...yuv,
  status(message,error=''){if(error)this.lastError=error;if(this.alive)this.triggerEvent('status',{message,error,ready:!!this.currentModel,faceVisible:!!this.lastVisible&&!this.properties.inspect,inspect:!!this.properties.inspect})},
  valid(e){return this.alive&&this.epoch===e},
  async handleReady({detail}){
   if(!this.alive)return;if(this.scene)this.dispose();clearTimeout(this.sceneTimer);const epoch=++this.epoch,scene=detail.value;this.scene=this.xrScene=scene;this.sys=wx.getXrFrameSystem();this.xrCamera=scene.getElementById('camera').getComponent(this.sys.Camera);
   const root=node(scene,this.sys,scene.rootShadow);this.wrap=root.el;this.faceTransform=root.transform;this.faceTransform.visible=false;
   const fit=node(scene,this.sys,this.wrap);this.fitRoot=fit.el;this.headFitTransform=fit.transform;this.debugAxes=null;
   await Promise.all([
    this.loadProxy('face','/packageTryonModels/assets/mediapipe-canonical-face.glb',{position:[0,.4428,-.7773],scale:[.13,.13,.13],rotation:[0,0,0]},epoch),
    this.loadProxy('full',HEAD_PROFILE.assetPath,HEAD_PROFILE,epoch)
   ]);if(!this.valid(epoch))return;
   await this.selectModel(this.properties.modelId);if(!this.valid(epoch))return;this.applyOcclusion();
   if(this.properties.inspect){this.inspectPose();this.status('模型检查 · 模拟姿态，未开启相机');return}
   try{this.initXRYUVCamera();this.startCamera(epoch)}catch{this.fail('CAMERA_INITIALIZATION','相机背景准备失败，请重试')}
  },
  async loadProxy(kind,src,profile,epoch){
   const scene=this.scene,id='d37r1-proxy-'+kind;
   try{await scene.assets.loadAsset({type:'gltf',assetId:id,src});if(!this.valid(epoch)){try{scene.assets.releaseAsset('gltf',id)}catch{}return false}this.assets.push(id);const mount=node(scene,this.sys,this.fitRoot),el=scene.createElement(this.sys.XRGLTF,{model:id});mount.el.addChild(el);mount.transform.setData({position:profile.position,rotation:profile.rotation,scale:profile.scale});const transform=el.getComponent(this.sys.Transform);transform.visible=false;this.proxies[kind]={el,transform,meshes:el.getComponent(this.sys.GLTF).meshes,mount:mount.transform};return true}
   catch{if(this.valid(epoch)){this.status(kind==='full'?'完整头部遮挡读取失败，降级到标准脸':'标准脸遮挡读取失败','PROXY_'+kind.toUpperCase()+'_LOAD_FAILED')}return false}
  },
  async selectModel(id){
   const def=get(id);if(!def?.assetPath){this.status('此素材尚未完成集成','ASSET_UNAVAILABLE');return}
   const selection=++this.selection,epoch=this.epoch,scene=this.scene,pending=this.pending;this.currentModel=null;this.visibility(false);this.status('正在读取'+def.name);
   try{let item=this.models[id];if(!item){
    if(!pending[id])pending[id]=(async()=>{const assetId='d37-'+id;await scene.assets.loadAsset({type:'gltf',assetId,src:def.assetPath});if(!this.valid(epoch)){try{scene.assets.releaseAsset('gltf',assetId)}catch{}return null}this.assets.push(assetId);const result=createAccessoryRig(scene,this.sys,this.fitRoot||this.wrap,def,assetId);this.models[id]=result;return result})();
    try{item=await pending[id]}finally{delete pending[id]}
   }if(!item||selection!==this.selection||!this.valid(epoch))return;this.currentModel=item;this.applyFit();this.applyOcclusion();this.visibility(false);if(this.properties.inspect)this.inspectPose();this.status('模型已准备，请保持正面')}
   catch{if(selection===this.selection&&this.valid(epoch))this.status('这款模型读取失败，可重试或选择其他款式','MODEL_LOAD_FAILED')}
  },
  referenceHead(){return this.headSolver.update({pose:{transform3d:M.identity(),matrixConvention:'column-major'},opacity:1},{})},
  applyFit(){if(!this.currentModel||!this.headSolver)return;this.anchorState=applyAccessoryFit(this.currentModel,this.headState||this.referenceHead(),this.properties.fit)},
  applyOcclusion(){
   if(!this.scene||!this.sys)return;if(this.properties.axesDebug&&!this.debugAxes)this.debugAxes=createDebugAxes(this.scene,this.sys,this.fitRoot);const category=this.currentModel?.def.category||'eyewear',strategy=resolveOcclusion(this.properties.occlusionMode,category,!!this.proxies?.full,this.currentModel?.def.occlusionProfile);if(strategy.effective==='face'&&!this.proxies?.face){strategy.effective='none';strategy.fallback=strategy.requested!=='none';strategy.reason='NO_PROXY_AVAILABLE'}this.occlusionState=strategy;if(this.proxies?.full)this.proxies.full.mount.setData(proxyTransform(HEAD_PROFILE,this.properties.proxyScale));
   for(const kind of ['face','full']){const proxy=this.proxies?.[kind];if(!proxy)continue;const debug=!!this.properties.proxyDebug,key=[kind,category,debug,strategy.zone.minY,strategy.zone.maxY,strategy.zone.centralFrontLimit].join('-');let material=this.materials[key];if(!material){material=this.materials[key]=createFaceDepthMaterial(this.scene,{zone:kind==='full'?strategy.zone:null,debug})}for(const mesh of proxy.meshes)mesh.material=material}
   this.visibility(this.lastVisible);this.diagnostics(true);
  },
  visibility(v){this.lastVisible=!!v&&!!this.currentModel;const visible=this.lastVisible&&!this.properties.showOriginal;for(const item of Object.values(this.models||{}))try{item.visible.visible=visible&&item===this.currentModel}catch{}
   for(const [kind,p] of Object.entries(this.proxies||{}))try{p.transform.visible=visible&&kind===this.occlusionState?.effective}catch{}
   // Compatibility cleanup reference for older tests; never dereference released GLTF.
   if(this.proxyTransform)try{this.proxyTransform.visible=false}catch{}
   const axes=this.debugAxes,showAxes=visible&&!!this.properties.axesDebug;if(axes?.root&&this.fitRoot){try{if(showAxes&&!axes.attached){this.fitRoot.addChild(axes.root);axes.attached=true}else if(!showAxes&&axes.attached){this.fitRoot.removeChild(axes.root);axes.attached=false}}catch{}}for(const t of axes?.elements||[])try{t.visible=showAxes}catch{}
  },
  applyPose(tracking){
   const wasVisible=this.lastVisible,head=this.headSolver?.update(tracking,this.lastObservation||{},this.cameraGeometry||{}),v=!!head?.valid&&tracking.opacity>0;this.headState=head;this.trackingSnapshot=tracking;
   if(this.faceTransform){this.faceTransform.visible=v;if(v){if(!this.matrix)this.matrix=new this.sys.Matrix4();this.matrix.setArray(head.matrix);this.faceTransform.setLocalMatrix(this.matrix);this.headFitTransform?.setData(head.fitTransform);this.applyFit()}}
   this.visibility(v);const message=v?'正在跟随人脸':tracking.state==='TRACKING'?'已识别人脸，等待三维姿态':'请保持面部在画面内';if(message!==this.lastStatus||wasVisible!==this.lastVisible){this.lastStatus=message;this.status(message)}this.diagnostics();
  },
  diagnostics(force=false){if(!this.alive||!this.properties.inspect&&!this.properties.diagnosticEnabled)return;const n=this.clock();if(!force&&n-(this.lastDiagnosticAt||0)<500)return;this.lastDiagnosticAt=n;const h=this.headState,a=this.anchorState,d=this.currentModel?.def;this.triggerEvent('diagnostics',{tracking:this.trackingSnapshot?.state||'IDLE',model:d?.id||'',yaw:h?.yaw||0,pitch:h?.pitch||0,roll:h?.roll||0,poseScale:h?.poseScale||[],fitScale:h?.scaleRatio||1,normalizationScale:d?.normalizationProfile.scale||0,anchorType:a?.anchorType||'',anchor:a?.position||[],fitBasis:a?.basis||'',fittingConfidence:a?.fittingConfidence||0,pointCount:h?.pointCount||0,headProxy:!!this.proxies?.full,proxyScale:this.properties.proxyScale||1,occlusion:this.occlusionState?.effective||'none',fallback:!!this.occlusionState?.fallback,axesAvailable:!!this.debugAxes?.available,error:this.lastError||'',frame:this.frameGeometry||null,synthetic:!!this.properties.inspect})},
  inspectPose(){const n=this.clock(),m=M.poseMatrix({scale:.07,pitch:this.properties.inspectPitch||0,yaw:this.properties.inspectYaw||0,roll:this.properties.inspectRoll||0}),anchor={id:'inspection',origin:{x:.3,y:.2},size:{width:.4,height:.5},transform:M.transpose(m)};this.lastObservation=null;this.tracker.reset();let t;for(let i=0;i<3;i++)t=this.tracker.accept([adaptFaceAnchor(anchor,n-66+i*33,{width:this.properties.frameWidth,height:this.properties.frameHeight})],n-66+i*33);this.applyPose(t);this.diagnostics(true)},
  startCamera(epoch){let session;try{session=this.session=wx.createVKSession({track:{face:{mode:1}},cameraPosition:1,version:'v1'});
   const accept=anchors=>{if(!this.valid(epoch)||!this.running)return;const n=this.clock(),poses=Array.isArray(anchors)?anchors.map(a=>adaptFaceAnchor(a,n,{width:this.properties.frameWidth,height:this.properties.frameHeight})):[];this.lastObservation=poses.length===1?poses[0]:null;const t=this.tracker.accept(poses,n);if(t.pose?.transform3d)this.hadPose=true;this.applyPose(t)};
   session.on('addAnchors',accept);session.on('updateAnchors',accept);session.on('removeAnchors',()=>accept([]));this.startTimer=setTimeout(()=>{if(this.valid(epoch)&&!this.running)this.fail('CAMERA_TIMEOUT','相机启动超时，请重试')},10000);
   session.start(err=>{if(!this.valid(epoch)){this.releaseSession(session);return}clearTimeout(this.startTimer);if(err){this.fail('CAMERA_START','无法启动相机，请检查权限');return}try{session.update3DMode({open3d:true})}catch{this.fail('POSE_UNSUPPORTED','设备未提供三维人脸姿态');return}this.running=true;this.frames=0;this.at=this.clock();this.started=this.at;this.lastFrame=this.at;this.watchdog=setInterval(()=>{if(this.valid(epoch)){const n=this.clock();if(n-this.lastFrame>4000)this.fail('FRAME_TIMEOUT','相机画面中断，请重试');else if(!this.hadPose&&n-this.started>10000)this.fail('POSE_TIMEOUT','未取得三维人脸姿态，请重试')}},500);this.schedule(epoch)})
  }catch{this.fail('CAMERA_CREATE','此设备暂无法启动实时三维试戴')}},
  schedule(epoch){if(!this.valid(epoch)||!this.running)return;try{this.raf=this.session.requestAnimationFrame(()=>{this.raf=null;this.frame(epoch)})}catch{this.fail('CAMERA_REFRESH','相机刷新失败')}},
  frame(epoch){if(!this.valid(epoch)||!this.running)return;try{const frame=this.session.getVKFrame(this.properties.frameWidth,this.properties.frameHeight);if(frame){this.updataXRYUV(frame);this.updataXRCameraMatrix(frame.camera,.01,10);this.cameraGeometry={view:Array.from(frame.camera.viewMatrix),projection:Array.from(frame.camera.getProjectionMatrix(.01,10))};this.frameGeometry={requestedWidth:this.properties.frameWidth,requestedHeight:this.properties.frameHeight,yuvWidth:this.yuvWidth,yuvHeight:this.yuvHeight,displayTransform:Array.from(frame.getDisplayTransform()),projectionX:this.cameraGeometry.projection[0],projectionY:this.cameraGeometry.projection[5],mirroring:'VK projection + display transform, no extra model reflection'};const n=this.clock();this.lastFrame=n;this.frames++;this.applyPose(this.tracker.sample(n));if(n-this.at>1000){this.triggerEvent('metrics',{fps:Math.round(this.frames*1000/(n-this.at)),modelId:this.currentModel?.id||'',tracking:this.tracker.sample(n).state});this.at=n;this.frames=0}}}catch{this.fail('FRAME_ERROR','实时画面读取失败');return}this.schedule(epoch)},
  fail(code,message){this.dispose();this.status(message,code);if(this.alive)this.triggerEvent('failure',{code,message})},
  releaseSession(session){if(!session)return;if(!this.destroyedSessions)this.destroyedSessions=new WeakSet();if(this.destroyedSessions.has(session))return;this.destroyedSessions.add(session);try{if(this.raf!=null&&session.cancelAnimationFrame)session.cancelAnimationFrame(this.raf)}catch{}try{session.stop()}catch{}try{session.destroy()}catch{}},
  pause(){this.dispose()},
  dispose(){this.epoch++;this.selection++;this.running=false;for(const k of ['sceneTimer','startTimer','watchdog']){clearTimeout(this[k]);clearInterval(this[k]);this[k]=null}if(this.session){this.releaseSession(this.session);this.session=null}this.raf=null;this.visibility(false);
   if(this.debugAxes?.root){try{if(this.debugAxes.attached)this.fitRoot?.removeChild(this.debugAxes.root);this.debugAxes.root.release()}catch{}}
   if(this.scene){for(const el of [this.wrap,this.yuvNode])if(el)try{this.scene.rootShadow.removeChild(el);el.release()}catch{};for(const id of this.assets||[])try{this.scene.assets.releaseAsset('gltf',id)}catch{}}
   for(const m of [...Object.values(this.materials||{}),...(this.debugAxes?.materials||[])])try{m.release()}catch{};
   if(this.cameraTexures)for(const t of Object.values(this.cameraTexures))try{t.release()}catch{};try{this.yuvMat?.release();this.proxyMaterial?.release()}catch{};
   this.cameraTexures=null;this.yuvMat=null;this.proxy=null;this.proxyTransform=null;this.proxyMaterial=null;this.yuvNode=null;this.wrap=null;this.scene=null;this.xrScene=null;this.assets=[];this.models={};this.pending={};this.proxies={};this.materials={};this.currentModel=null;this.tracker?.reset();this.headSolver?.reset();this.faceTransform=null;this.headFitTransform=null;this.fitRoot=null;this.debugAxes=null;this.headState=null;this.anchorState=null;this.cameraGeometry=null;this.lastObservation=null;this.hadPose=false;
  }
 }
})
