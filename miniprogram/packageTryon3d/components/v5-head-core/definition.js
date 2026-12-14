const core=require('../../lib/native-eyewear/core');
const {material}=require('../../lib/native-eyewear/materials');
const autoScale=require('../../lib/auto-scale');
function vec(v){return v?[v.x,v.y,v.z].map(n=>Number.isFinite(n)?Number(n.toFixed(5)):null):null;}
module.exports=function(){return {
 properties:{depthColorProbe:{type:Boolean,value:false},bench:{type:Boolean,value:false},mode:{type:String,value:'translucent'},materialPath:{type:String,value:'official'},objectRenderer:{type:String,value:'native'},showPoints:{type:Boolean,value:false},showAxes:{type:Boolean,value:false},showHead:{type:Boolean,value:true},objectPosition:{type:Array,value:[0,.5,2.3]},headScale:{type:Number,value:1},benchRotation:{type:String,value:'0 0 0'}},
 data:{arSystem:'',headSource:core.HEAD_URL,arReady:false,loaded:false,points:core.POINTS,syncStr:core.POINTS.join(' ')},
 observers:{'mode,materialPath,objectRenderer,depthColorProbe,showAxes,showHead,objectPosition,headScale':function(){if(this.scene)this.applySettings();}},
 lifetimes:{attached(){this.dead=false;this.fps=core.createFpsMeter();this.setData({arSystem:this.properties.bench?'':'modes:Face;camera:Front;pose3d:true;',arReady:this.properties.bench});},detached(){this.dead=true;if(this.scene&&this.tickCallback)this.scene.event.remove('tick',this.tickCallback);clearTimeout(this.watchdog);this.scene=null;this.pendingHead=null;this.head=null;this.test=null;this.stockTest=null;this.legacyTest=null;this.axes=null;this.materials=null;}},
 methods:{
  report(extra){if(this.dead)return;if(extra&&extra.error!==undefined)this.lastError=extra.error;this.triggerEvent('status',Object.assign({arReady:!this.properties.bench&&this.data.arReady,modelLoaded:!!this.head,modelSource:'official remote face.glb',mode:this.properties.mode,bench:this.properties.bench},extra));},
  onReady({detail}){this.scene=detail.value;this.sys=wx.getXrFrameSystem();this.tickCallback=this.tick.bind(this);this.scene.event.add('tick',this.tickCallback);this.report({sceneReady:true});this.watchdog=setTimeout(()=>{if(!this.head&&!this.lastError)this.report({error:'头模未就绪：检查网络、downloadFile合法域名及模型加载错误。'})},20000);},
  // 只读：从 106 个跟踪点量出脸的宽/高/深，供自动定标换算。按需调用，不进每帧路径。
  measureLandmarks(tracker){if(!tracker||!tracker.arActive)return null;const mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];let n=0;
   for(let i=0;i<106;i++){const v=tracker.getPosition(i);if(!v||![v.x,v.y,v.z].every(Number.isFinite))continue;n++;const a=[v.x,v.y,v.z];for(let k=0;k<3;k++){if(a[k]<mn[k])mn[k]=a[k];if(a[k]>mx[k])mx[k]=a[k];}}
   return n?{count:n,units:'tracker',width:Number((mx[0]-mn[0]).toFixed(4)),height:Number((mx[1]-mn[1]).toFixed(4)),depth:Number((mx[2]-mn[2]).toFixed(4))}:null;},
  // 按脸的大小等比缩放挂件：以真机标定过的脸宽为 1.0，1 秒缓存一次测量。
  // 只在 106 点齐全且宽度落在合理区间时才采纳，避免跟踪抖动锁进一个坏值。
  faceFactor(){
   const now=Date.now();
   if(this._faceAt&&now-this._faceAt<1000)return autoScale.faceFactor(this.faceWidth);
   this._faceAt=now;
   const el=this.scene&&this.scene.getElementById('tracker'),tracker=el&&el.getComponent(this.sys.ARTracker);
   const lm=this.measureLandmarks?this.measureLandmarks(tracker):null;
   if(lm&&lm.count===106&&lm.width>1.5&&lm.width<2.6)this.faceWidth=lm.width;
   return autoScale.faceFactor(this.faceWidth);
  },
  onARReady(){this.setData({arReady:true});this.report({arReady:true});},
  onAssetsLoaded(){this.setData({loaded:true});this.report({assetDownloaded:true});},
  onAssetError({detail}){this.report({error:'模型加载失败：'+String(detail&&detail.message||'查看开发者工具资源日志')});},
  createMesh(parent,id,position,scale,m){const el=this.scene.createElement(this.sys.XRNode,{id});parent.addChild(el);el.getComponent(this.sys.Transform).setData({position,scale});const mesh=el.addComponent(this.sys.Mesh,{geometry:this.scene.assets.getAsset('geometry','cube'),material:m});return {el,mesh,transform:el.getComponent(this.sys.Transform)};},
  initRig(){
   const parent=this.scene.getElementById(this.properties.bench?'bench-rig':'rig');if(!parent)return;
   if(this.properties.bench){const camera=this.scene.getElementById('camera'),target=this.scene.getElementById('camera-target');if(!camera||!target)return;camera.getComponent(this.sys.Camera).setData({target:target.getComponent(this.sys.Transform)});}
   const face=this.scene.getElementById('face');if(!face)return;const gltf=face.getComponent(this.sys.GLTF);if(!gltf||!gltf.meshes.length)return;
   this.head={el:face,gltf,transform:face.getComponent(this.sys.Transform),originalMaterials:gltf.meshes.map(mesh=>mesh.material)};
   this.materials={};for(const mode of ['translucent','depth','off','stencil'])this.materials[mode]={head:material(this.scene,mode,'head'),object:material(this.scene,mode,'object',[1,.1,.04,1])};
   const nativeEl=this.scene.getElementById('native-test');if(!nativeEl)throw Error('原生方块节点未创建');this.stockTest={el:nativeEl,mesh:nativeEl.getComponent(this.sys.Mesh),transform:nativeEl.getComponent(this.sys.Transform)};this.stockMaterial=this.stockTest.mesh.material;
   this.legacyTest=this.createMesh(parent,'test-object',core.PRESETS.front,[.5,.5,.5],this.materials.depth.object.material);this.test=this.properties.objectRenderer==='legacy'?this.legacyTest:this.stockTest;
   const axisColors=[[1,.12,.12,1],[.12,1,.12,1],[.12,.4,1,1]];
   this.axes=axisColors.map((color,i)=>{const pos=[0,0,0],scale=[.015,.015,.015];pos[i]=.5;scale[i]=1;return this.createMesh(parent,'axis-'+i,pos,scale,material(this.scene,'off','axis'+i,color).material)});
   clearTimeout(this.watchdog);this.applySettings();this.report({modelLoaded:true,meshCount:gltf.meshes.length,error:''});
  },
  applySettings(){if(!this.head||!this.test)return;const state=core.modeState(this.properties.mode),m=this.materials[state.mode],active=state.headVisible&&this.properties.showHead,headMaterial=active?m.head:this.materials.off.head;
   this.head.transform.setData({scale:Array(3).fill(core.cleanScale(this.properties.headScale)),visible:state.headVisible&&this.properties.showHead});
   for(let i=0;i<this.head.gltf.meshes.length;i++){const mesh=this.head.gltf.meshes[i];if(active&&state.mode==='translucent'&&this.properties.materialPath!=='custom'){const original=this.head.originalMaterials[i];original.alphaMode='BLEND';original.renderQueue=3000;original.setVector('u_baseColorFactor',this.sys.Vector4.createFromNumber(.15,.65,1,.4));original.setRenderStates(core.renderStates('translucent','head'));mesh.material=original;}else mesh.material=headMaterial.material;}
   this.applyObjectSettings();if(this.applyDepthSettings)this.applyDepthSettings();
   this.axes.forEach(a=>a.transform.visible=this.properties.showAxes);if(this.materialDiagnostics)this.report(this.materialDiagnostics());
  },
  applyDepthSettings(){
   if(!this.head||this.properties.mode!=='depth'||!this.properties.showHead||this.properties.materialPath==='custom')return;
   const states=core.guardedDepthStates(this.properties.depthColorProbe);
   this.head.gltf.meshes.forEach((mesh,i)=>{const original=this.head.originalMaterials[i];original.alphaMode='OPAQUE';original.renderQueue=states.renderQueue;original.setVector('u_baseColorFactor',this.sys.Vector4.createFromNumber(.15,.65,1,1));original.setRenderStates(states);mesh.material=original;});
  },
  applyObjectSettings(){
   if(!this.stockTest){if(this.test){this.test.mesh.material=this.materials[this.properties.mode].object.material;this.test.transform.setData({position:core.cleanPosition(this.properties.objectPosition)});}return;}
   const legacy=this.properties.objectRenderer==='legacy';this.test=legacy?this.legacyTest:this.stockTest;
   const trackerEl=this.scene.getElementById('tracker'),tracker=trackerEl&&trackerEl.getComponent(this.sys.ARTracker);const active=this.properties.bench||!!(tracker&&tracker.arActive);
   const position=core.cleanPosition(this.properties.objectPosition);
   const stockStates=!legacy&&active?core.renderStates(this.properties.mode,'object-native'):core.renderStates('off','head');
   this.stockMaterial.setRenderStates(stockStates);this.stockMaterial.renderQueue=stockStates.renderQueue;this.stockTest.mesh.material=this.stockMaterial;
   this.stockTest.transform.setData({position,scale:[.5,.5,.5],visible:!legacy&&active});
   this.legacyTest.mesh.material=this.materials[this.properties.mode].object.material;this.legacyTest.transform.setData({position,scale:[.5,.5,.5],visible:legacy&&active});
   this.lastObjectActive=active;
  },
  materialDiagnostics(){
   const nativeDepth=this.properties.mode==='depth'&&this.properties.showHead&&this.properties.materialPath!=='custom';
   const headMode=this.properties.showHead?this.properties.mode:'off';
   const submittedHeadStates=nativeDepth?core.guardedDepthStates(this.properties.depthColorProbe):core.renderStates(headMode,'head');
   const keys=['renderQueue','cullOn','depthTestOn','depthTestComp','depthWrite','colorWrite','blendOn','blendFunc','blendSrcRGB','blendDstRGB','blendSrcAlpha','blendDstAlpha','stencilTestOn'];
   const read=m=>m?keys.reduce((r,k)=>{const value=k==='renderQueue'?m.renderQueue:m.getRenderState(k);r[k]=value===undefined?null:value;return r;},{}):null;
   const hm=this.head&&this.head.gltf.meshes[0].material,om=this.test&&this.test.mesh.material;
   return {materialSampleAt:Date.now(),materialPath:this.properties.materialPath,headPipeline:nativeDepth?'native-pbr-depth-color-guard':'custom-or-translucent',headAlphaMode:hm&&hm.alphaMode||null,depthColorProbe:!!this.properties.depthColorProbe,submittedHeadStates,renderStates:read(hm),objectStates:read(om),objectRenderer:this.properties.objectRenderer,depthAware:this.properties.mode==='depth'};
  },
  readDiagnostics(){
   const el=this.scene&&this.scene.getElementById('tracker'),tracker=el&&el.getComponent(this.sys.ARTracker),t=el&&el.getComponent(this.sys.Transform),h=this.head&&this.head.transform,m=this.materialDiagnostics();
   return {diagnosticSource:'copy-time',landmarks:this.measureLandmarks(tracker),faceScale:{faceWidth:this.faceWidth||null,factor:this.faceFactor?this.faceFactor():null},materialSampleAt:m.materialSampleAt,componentControls:{mode:this.properties.mode,depthColorProbe:this.properties.depthColorProbe,materialPath:this.properties.materialPath,objectRenderer:this.properties.objectRenderer,showHead:this.properties.showHead},trackerActiveNow:!!(tracker&&tracker.arActive),trackerLocalPosition:vec(t&&t.position),trackerRotationRad:vec(t&&t.rotation),trackerLocalScale:vec(t&&t.scale),trackerWorldPosition:vec(t&&t.worldPosition),headLocal:h?{position:vec(h.position),scale:vec(h.scale),rotationRad:vec(h.rotation)}:null,headWorldPosition:vec(h&&h.worldPosition),objectLocal:vec(this.test&&this.test.transform.position),projection:this.projectionDiag(),materialPath:m.materialPath,headPipeline:m.headPipeline,headAlphaMode:m.headAlphaMode,depthColorProbe:m.depthColorProbe,submittedHeadStates:m.submittedHeadStates,headMaterialReadback:m.renderStates,objectMaterialReadback:m.objectStates};
  },
  projectionDiag(){try{const cameraEl=this.scene.getElementById('camera'),camera=cameraEl&&cameraEl.getComponent(this.sys.Camera);if(!camera||!this.head)return null;const trackerEl=this.scene.getElementById('tracker'),tracker=trackerEl&&trackerEl.getComponent(this.sys.Transform);const head=this.head.transform,clip=vec(camera.convertWorldPositionToClip(head.worldPosition));return {headOriginClip:core.clipStatus(clip),headWorldScale:vec(head.worldScale),objectWorldPosition:vec(this.test&&this.test.transform.worldPosition),objectWorldScale:vec(this.test&&this.test.transform.worldScale),objectOriginClip:this.test?core.clipStatus(vec(camera.convertWorldPositionToClip(this.test.transform.worldPosition))):null,stockOriginClip:this.stockTest?core.clipStatus(vec(camera.convertWorldPositionToClip(this.stockTest.transform.worldPosition))):null,legacyOriginClip:this.legacyTest?core.clipStatus(vec(camera.convertWorldPositionToClip(this.legacyTest.transform.worldPosition))):null,objectVisible:!!(this.test&&this.test.transform.visible),objectRenderer:this.properties.objectRenderer,headVisible:head.visible,trackerVisible:tracker?tracker.visible:null,trackerWorldScale:vec(tracker&&tracker.worldScale),cameraNear:camera.near,cameraFar:camera.far};}catch(e){return {error:e.message}}},
  tick(){if(this.dead||!this.scene)return;
   try{if(this.data.loaded&&this.data.arReady&&!this.head)this.initRig();
    const trackedEl=this.scene.getElementById('tracker'),tracked=trackedEl&&trackedEl.getComponent(this.sys.ARTracker),active=this.properties.bench||!!(tracked&&tracked.arActive);if(this.stockTest&&active!==this.lastObjectActive)this.applyObjectSettings();
    const fps=this.fps.tick(Date.now());if(fps===null)return;
    const el=this.scene.getElementById('tracker'),tracker=el&&el.getComponent(this.sys.ARTracker),t=el&&el.getComponent(this.sys.Transform),rig=this.head&&this.head.transform;
    let pointCount=0;if(tracker&&tracker.arActive){for(let i=0;i<106;i++){const v=tracker.getPosition(i);if(v&&[v.x,v.y,v.z].every(Number.isFinite))pointCount++;}}
    if(tracker&&tracker.arActive&&!tracker.errorMessage)this.lastError='';this.report(Object.assign({projection:this.projectionDiag(),materialPath:this.properties.materialPath,fps,trackerActive:!!(tracker&&tracker.arActive),trackerState:tracker?tracker.state:null,pointCount,error:tracker&&tracker.errorMessage||this.lastError||'',trackerPosition:vec(t&&t.position),trackerScale:vec(t&&t.scale),trackerRotationRad:vec(t&&t.rotation),trackerWorldPosition:vec(t&&t.worldPosition),headLocal:rig?{position:vec(rig.position),scale:vec(rig.scale),rotationRad:vec(rig.rotation)}:null,headWorldPosition:vec(rig&&rig.worldPosition),objectLocal:vec(this.test&&this.test.transform.position)},this.materialDiagnostics()));
   }catch(e){this.report({error:'XR实验异常：'+e.message});}
  },
  snapshot(){return {projection:this.projectionDiag(),materialPath:this.properties.materialPath,bench:this.properties.bench,headLoaded:!!this.head,meshes:this.head?this.head.gltf.meshes.length:0,mode:this.properties.mode,headVisible:!!(this.head&&this.head.transform.visible),objectPosition:vec(this.test&&this.test.transform.position),headScale:vec(this.head&&this.head.transform.scale),headRenderStates:this.properties.mode==='depth'&&this.properties.showHead&&this.properties.materialPath!=='custom'?core.guardedDepthStates(this.properties.depthColorProbe):core.renderStates(this.properties.mode,'head'),objectRenderStates:core.renderStates(this.properties.mode,this.properties.objectRenderer==='legacy'?'object':'object-native'),actualHeadStates:this.head?['colorWrite','depthWrite','depthTestOn','blendOn','stencilTestOn','stencilComp'].reduce((a,k)=>{a[k]=this.head.gltf.meshes[0].material.getRenderState(k);return a},{}):null};}
 }
};};
