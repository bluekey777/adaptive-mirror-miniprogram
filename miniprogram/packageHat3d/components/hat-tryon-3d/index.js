const yuv = require('../../lib/xr-yuv-camera')
const {createFaceDepthMaterial}=require('../../lib/face-depth-material')
const {FIT} = require('../../../data/accessory-fit-config')
const {cleanCalibration} = require('../../../lib/hat-calibration')
const {adaptFaceAnchor,createClock} = require('../../../lib/face-tracker-adapter')
const {createTrackingState} = require('../../../lib/tracking-state')
const DEF = FIT['hat-curved-cap'].model3d
const {MODELS,getHatModel}=require('../../../data/hat-models')
const {createTrace}=require('../../lib/tracking-trace')
const {decomposeRowMatrix}=require('../../../lib/pose-math')
function transformParts(p,column=false){if(!p)return null;const row=column?Array.from({length:16},(_,i)=>p[(i%4)*4+Math.floor(i/4)]):p;return decomposeRowMatrix(row)}

Component({
  properties: { frameWidth:Number,frameHeight:Number,adjustment:Object,calibration:Object,showOriginal:Boolean,modelId:{type:String,value:'hat-curved-cap'},occlusionOff:{type:Boolean,value:false},
    inspect:{type:Boolean,value:false},inspectYaw:{type:Number,value:0},inspectPitch:{type:Number,value:0} },
  observers: {
    'modelId,adjustment,calibration': function(){if(this.models)this.selectModel(this.properties.modelId)},
    occlusionOff:function(){if(this.models){this.setModelVisible(this.lastVisible);this.report(this.lastStatus||'正在确认人脸位置…')}},
    showOriginal: function(){if(this.hatTransform)this.setModelVisible(this.lastVisible)},
    'inspectYaw,inspectPitch': function(yaw,pitch){
      if(this.inspectTimer!=null)clearTimeout(this.inspectTimer)
      this.inspectTimer=setTimeout(()=>{this.inspectTimer=null;if(this.alive&&this.properties.inspect&&this.faceTransform)this.applyInspectionPose(yaw,pitch)},0)
    }
  },
  lifetimes: {
    attached(){this.epoch=0;this.alive=true;this.destroyedSessions=new WeakSet();this.clock=createClock();this.trace=createTrace(this.clock);this.tracker=createTrackingState();this.loadedAssets=[];this.lastVisible=false;this.sceneTimer=setTimeout(()=>{if(this.alive&&!this.xrScene)this.fail('三维画面暂不可用，可以改用二维试戴','XR_SCENE_NOT_READY')},12000)},
    detached(){this.alive=false;this.dispose()}
  },
  methods: {
    // Necessary camera shader/texture/matrix dependencies adapted from official behavior.
    registerYUVEffect:yuv.registerYUVEffect,initXRYUVCamera:yuv.initXRYUVCamera,
    updataXRYUV:yuv.updataXRYUV,updataXRCameraMatrix:yuv.updataXRCameraMatrix,
    report(status,code=''){
      if(!this.alive)return
      this.triggerEvent('status',{status,code,backend:'xr-hat-3d',modelRevision:getHatModel(this.activeModelId).modelRevision,occlusionReady:!this.occlusionDisabled&&!this.properties.occlusionOff,poseReady:this.properties.inspect?false:!!this.lastVisible,faceVisible:this.properties.inspect?false:!!this.lastVisible,tracking:this.tracker.sample(this.clock()).state})
    },
    async handleReady({detail}) {
      if(!this.alive)return
      const epoch=++this.epoch
      clearTimeout(this.sceneTimer);this.sceneTimer=null
      this.xrScene=detail.value
      this.report("正在读取三维模型…")
      this.initTimer=setTimeout(()=>{if(this.current(epoch))this.fail('模型准备时间较长，可以改用二维试戴','XR_MODEL_TIMEOUT')},12000)
      try {
        const sys=this.sys=wx.getXrFrameSystem(),scene=this.xrScene
        this.xrCamera=scene.getElementById('camera').getComponent(sys.Camera)
        const wrap=this.faceWrap=scene.createElement(sys.XRNode)
        this.faceTransform=wrap.getComponent(sys.Transform);scene.rootShadow.addChild(wrap)
        this.faceTransform.visible=false
        for(const [assetId,src] of [...Object.values(MODELS).map(m=>[m.assetId,m.src]),['d34-face',DEF.occluderSrc]]){
          await scene.assets.loadAsset({type:'gltf',assetId,src})
          if(!this.current(epoch)){try{scene.assets.releaseAsset('gltf',assetId)}catch(_){};return}
          this.loadedAssets.push(assetId)
        }
        this.occluder=scene.createElement(sys.XRGLTF,{model:'d34-face'})
        wrap.addChild(this.occluder)
        // Keep the proxy hidden until its dedicated non-colour material is ready.
        this.occluder.getComponent(sys.Transform).visible=false
        try{
          this.occluderMaterial=createFaceDepthMaterial(scene)
          for(const mesh of this.occluder.getComponent(sys.GLTF).meshes)mesh.material=this.occluderMaterial
          this.occlusionDisabled=false
        }catch(_){
          // Fail safely: camera and hat stay usable, never show the source cloth proxy.
          this.occlusionDisabled=true
        }
        this.models={}
        for(const model of Object.values(MODELS)){
          const calibration=scene.createElement(sys.XRNode),user=scene.createElement(sys.XRNode),hatNode=scene.createElement(sys.XRGLTF,{model:model.assetId})
          wrap.addChild(calibration);calibration.addChild(user);user.addChild(hatNode)
          const item={hatNode,hatTransform:hatNode.getComponent(sys.Transform),calibrationTransform:calibration.getComponent(sys.Transform),userTransform:user.getComponent(sys.Transform)}
          item.hatTransform.visible=false;this.models[model.styleId]=item
          for(const mesh of hatNode.getComponent(sys.GLTF).meshes){mesh.material.setRenderStates({renderQueue:20,depthTestOn:true,depthWrite:true,colorWrite:15,blendOn:false,cullOn:false});mesh.material.renderQueue=20}
        }
        this.selectModel(this.properties.modelId)
        clearTimeout(this.initTimer);this.initTimer=null
        if(this.properties.inspect){this.faceTransform.visible=true;this.setModelVisible(true);this.applyInspectionPose(this.properties.inspectYaw,this.properties.inspectPitch);this.report('模型查看：模拟姿态，未开启相机');return}
        this.initXRYUVCamera()
        this.startSession(epoch)
      } catch(_error){if(this.current(epoch))this.fail('三维试戴准备失败，可以改用二维','XR_INITIALIZATION_FAILED')}
    },
    current(epoch){return this.alive&&this.epoch===epoch},
    startSession(epoch){
      if(!this.current(epoch)||this.session)return
      let session
      try{
        // Official XR-frame face example uses raw YUV addresses uploaded into scene
        // textures. No second canvas/camera is created; `gl` is optional in VKConfig.
        session=this.session=wx.createVKSession({track:{face:{mode:1}},cameraPosition:1,version:'v1'})
        const accept=anchors=>{
          if(!this.current(epoch)||this.session!==session||!this.running)return
          const now=this.clock(),poses=Array.isArray(anchors)?anchors.map(a=>adaptFaceAnchor(a,now,{width:this.properties.frameWidth,height:this.properties.frameHeight})):null
          this.eventIntervalMs=this.lastDataAt?Math.round(now-this.lastDataAt):0;this.lastDataAt=now;const tracking=this.tracker.accept(poses,now)
          if(tracking.pose&&tracking.pose.transform3d){this.lastPoseAt=now;this.hasEverPose=true}
          if(this.trace.isActive()){const raw=poses&&poses.length===1?poses[0]:null,r=raw&&transformParts(raw.transform3d),f=tracking.pose&&transformParts(tracking.pose.transform3d,true);this.trace.add({event:'anchor',trackingId:raw&&raw.trackingId,modelId:this.activeModelId,state:tracking.state,reason:tracking.acquisition.reason,box:raw&&raw.box,rawQuaternion:r&&r.quaternion,filteredQuaternion:f&&f.quaternion,rawScale:r&&r.scale,filteredScale:f&&f.scale,rawTranslation:r&&r.translation,filteredTranslation:f&&f.translation,visible:!!(tracking.pose&&tracking.pose.transform3d)})}
          this.applyTracking(tracking)
        }
        session.on('addAnchors',accept);session.on('updateAnchors',accept);session.on('removeAnchors',()=>accept([]))
        this.startTimer=setTimeout(()=>{if(this.current(epoch))this.fail('相机暂时无法启动，可以改用二维','XR_VK_START_TIMEOUT')},10000)
        session.start(err=>{
          if(!this.current(epoch)||this.session!==session){this.releaseSession(session);return}
          if(this.running)return
          clearTimeout(this.startTimer);this.startTimer=null
          if(err){this.fail('三维相机未能启动，可以改用二维','XR_VK_START_FAILED');return}
          try{if(typeof session.update3DMode!=='function')throw Error('missing');session.update3DMode({open3d:true})}catch(_){this.fail('此设备暂不支持三维姿态，可改用二维','XR_POSE_UNSUPPORTED');return}
          this.lastPoseAt=0;this.lastDataAt=0;this.hasEverPose=false
          this.running=true;this.lastFrameAt=this.clock();this.startedAt=this.lastFrameAt;this.frames=0;this.validFrames=0;this.metricAt=this.lastFrameAt;this.report('请保持正面，正在确认人脸…')
          this.watchdog=setInterval(()=>{
            if(!this.current(epoch))return
            const now=this.clock()
            if(now-this.lastFrameAt>4000)this.fail('相机画面中断，可以重新开始或改用二维','XR_FRAME_TIMEOUT')
            else if(!this.hasEverPose&&now-this.startedAt>6000)this.fail('未取得三维姿态，请重试或改用二维试戴','XR_POSE_NOT_AVAILABLE')
          },500)
          this.schedule(epoch,session)
        })
      }catch(_){if(this.current(epoch))this.fail('设备暂时无法使用三维试戴，可以改用二维','XR_VK_CREATE_FAILED');else this.releaseSession(session)}
    },
    applyInspectionPose(yaw,pitch=0){
      if(!this.properties.inspect||!this.faceTransform)return
      // Deterministic diagnostic only: exercises adapter -> filter -> actual XR matrix.
      // No camera, captured face or claimed device tracking is involved.
      const a=(Number(yaw)||0)*Math.PI/180,b=(Number(pitch)||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),cp=Math.cos(b),sp=Math.sin(b),now=this.clock(),k=.07
      const anchor={id:'model-inspection',origin:{x:.3,y:.2},size:{width:.4,height:.5},transform:[c*k,s*sp*k,s*cp*k,0,0,cp*k,-sp*k,0,-s*k,c*sp*k,c*cp*k,0,0,0,0,1]}
      this.tracker.reset();let tracking
      for(let i=0;i<3;i++)tracking=this.tracker.accept([adaptFaceAnchor(anchor,now-66+i*33,{width:this.properties.frameWidth,height:this.properties.frameHeight})],now-66+i*33)
      this.applyTracking(tracking)
      this.report('模型查看：模拟姿态，未开启相机')
    },
    selectModel(id){
      const def=getHatModel(id),item=this.models&&this.models[def.styleId];if(!item)return
      this.activeModelId=def.styleId;Object.assign(this,item);this.applyCalibration();this.setModelVisible(this.lastVisible)
    },
    applyCalibration(){
      const c=cleanCalibration(this.properties.calibration,this.activeModelId),a=this.properties.adjustment||{}
      // M_accessory = M_face × M_assetCalibration × M_userAdjustment.
      // Root is filtered column-major pose. XR transform rotations use DEGREES.
      this.calibrationTransform.setData({position:c.positionOffset,rotation:c.rotationOffset,scale:c.scale})
      this.userTransform.setData({position:[(a.offsetX||0)*2,-(a.offsetY||0)*2,0],rotation:[0,0,-(a.rotation||0)],scale:[a.scale||1,a.scale||1,a.scale||1]})
    },
    setModelVisible(visible){
      this.lastVisible=!!visible
      if(this.models){for(const [id,m] of Object.entries(this.models))m.hatTransform.visible=!!visible&&!this.properties.showOriginal&&id===this.activeModelId}
      else if(this.hatTransform)this.hatTransform.visible=!!visible&&!this.properties.showOriginal
      // Original comparison also hides the depth-only face proxy.
      if(this.occluder)this.occluder.getComponent(this.sys.Transform).visible=!!visible&&!this.properties.showOriginal&&!this.occlusionDisabled&&!this.properties.occlusionOff
    },
    applyTracking(tracking){
      const visible=!!(tracking.pose&&tracking.pose.transform3d&&tracking.opacity>0)
      if(this.faceTransform){
        this.faceTransform.visible=visible
        if(visible){
          if(!this.poseMatrix)this.poseMatrix=new this.sys.Matrix4()
          // Filter produces column-major, so no second transpose here.
          this.poseMatrix.setArray(tracking.pose.transform3d);this.faceTransform.setLocalMatrix(this.poseMatrix)
        }
      }
      const visibilityChanged = visible !== this.lastVisible
      this.setModelVisible(visible)
      // Preserve correct depth sorting; hide 3D on sustained loss rather than changing
      // opaque cloth to an unverified alpha blending mode just to fade it.
      const label=tracking.state==='TRACKING'?(visible?'正在跟随人脸':'已识别人脸，等待三维位置…'):tracking.state==='ACQUIRING'?'正在确认人脸位置…':tracking.state==='BRIEF_LOSS'?'请保持面部在画面内':'请回到画面中央'
      if(label!==this.lastStatus || visibilityChanged){this.lastStatus=label;this.report(label)}
    },
    schedule(epoch,session){
      if(!this.current(epoch)||!this.running||this.session!==session)return
      try{this.raf=session.requestAnimationFrame(()=>{this.raf=null;this.frame(epoch,session)})}catch(_){this.fail('相机刷新失败，可改用二维','XR_RAF_FAILED')}
    },
    frame(epoch,session){
      if(!this.current(epoch)||!this.running||this.session!==session)return
      try{
        const frame=session.getVKFrame(this.properties.frameWidth,this.properties.frameHeight)
        if(frame){
          if(typeof frame.getCameraRawTextureData!=='function')throw Error('raw-texture-unavailable')
          this.updataXRYUV(frame);this.updataXRCameraMatrix(frame.camera,.01,10)
          const now=this.clock();this.lastFrameAt=now;this.frames++
          const tracking=this.tracker.sample(now);this.applyTracking(tracking)
          if(tracking.pose&&tracking.pose.transform3d)this.validFrames++
          this.tracker.markRendered(now)
          if(this.trace.isActive()){const f=tracking.pose&&transformParts(tracking.pose.transform3d,true);this.trace.add({event:'render',modelId:this.activeModelId,state:tracking.state,visible:this.lastVisible,filteredQuaternion:f&&f.quaternion,filteredScale:f&&f.scale,filteredTranslation:f&&f.translation})}
          if(now-this.metricAt>=1000){
            const calibration=cleanCalibration(this.properties.calibration,this.activeModelId)
            this.triggerEvent('metrics',{fps:Math.round(this.frames*1000/(now-this.metricAt)),validPercent:this.frames?Math.round(100*this.validFrames/this.frames):0,tracking:tracking.state,filter:tracking.filter.state,poseAvailable:!!(tracking.pose&&tracking.pose.transform3d),acquisition:tracking.acquisition,eventIntervalMs:this.eventIntervalMs||0,occlusionMode:this.occlusionDisabled?'disabled-safe':this.properties.occlusionOff?'disabled-diagnostic':'depth-only-transparent',modelFitLabel:`帽口高度 ${calibration.positionOffset[1].toFixed(2)} · 模型尺度 ${calibration.scale.map(x=>x.toFixed(2)).join('/')}`})
            this.frames=0;this.validFrames=0;this.metricAt=now
          }
        }
      }catch(_){this.fail('三维画面未能显示，可以改用二维','XR_FRAME_OR_TEXTURE_FAILED');return}
      this.schedule(epoch,session)
    },
    releaseSession(session){
      if(!session||this.destroyedSessions.has(session))return
      this.destroyedSessions.add(session)
      if(this.raf!=null&&session.cancelAnimationFrame){try{session.cancelAnimationFrame(this.raf)}catch(_){};this.raf=null}
      try{session.stop()}catch(_){};try{session.destroy()}catch(_){}
    },
    pause(){this.dispose()},
    startTrace(){this.trace.start()},stopTrace(){this.trace.stop()},getTrace(){return this.trace.get()},
    fail(status,code){this.dispose();this.report(status,code);if(this.alive)this.triggerEvent('failure',{status,code})},
    dispose(){
      this.epoch=(this.epoch||0)+1;this.running=false
      if(this.trace)this.trace.stop()
      for(const key of ['sceneTimer','initTimer','startTimer','watchdog','inspectTimer']){if(this[key]){clearTimeout(this[key]);clearInterval(this[key]);this[key]=null}}
      this.releaseSession(this.session);this.session=null;if(this.tracker)this.tracker.reset()
      this.setModelVisible(false)
      if(this.faceWrap&&this.xrScene){try{this.xrScene.rootShadow.removeChild(this.faceWrap);this.faceWrap.release()}catch(_){};this.faceWrap=null}
      if(this.yuvNode&&this.xrScene){try{this.xrScene.rootShadow.removeChild(this.yuvNode);this.yuvNode.release()}catch(_){};this.yuvNode=null}
      if(this.yuvMat){try{this.yuvMat.release()}catch(_){};this.yuvMat=null}
      if(this.cameraTexures){for(const texture of Object.values(this.cameraTexures)){try{texture.release()}catch(_){}};this.cameraTexures=null}
      if(this.xrScene&&this.loadedAssets){for(const id of this.loadedAssets){try{this.xrScene.assets.releaseAsset('gltf',id)}catch(_){}};this.loadedAssets=[]}
      this.faceTransform=null;this.hatTransform=null;this.occluder=null;this.poseMatrix=null;this.occluderMaterial=null;this.models=null
    }
  }
})
