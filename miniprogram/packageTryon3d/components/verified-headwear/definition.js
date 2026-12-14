// Same XR-Frame Face tracker, pose3d and official depth head shell as verified-eyewear.
// The hat hangs from the cap opening on the forehead–crown support, not the nose bridge.
const factory=require('../v5-head-core/definition'),core=require('../../lib/native-eyewear/core'),{material}=require('../../lib/native-eyewear/materials'),fit=require('../../lib/native-headwear/fit');
const rotation=require('../../lib/tryon-rotation');
const personal=require('../../lib/personal-fit');
const autoScale=require('../../lib/auto-scale');
module.exports=function(){const d=factory(),baseProjection=d.methods.projectionDiag,baseDetached=d.lifetimes.detached,baseDiag=d.methods.readDiagnostics;
 d.properties.personalFit={type:Object,value:personal.clean()};
 d.properties.showOriginal={type:Boolean,value:false};
 d.properties.showCubes={type:Boolean,value:false};
 d.properties.modelId={type:String,value:'baseball-dark'};
 d.properties.pitchGainOverride={type:Number,value:0};
 d.properties.modelSrc={type:String,value:fit.FALLBACK.src};
 d.properties.authoring={type:Object,value:null};
 d.properties.fit={type:Object,value:{x:0,y:0,z:0,scale:1}};
 d.data.cubeForehead=fit.CUBES.forehead.join(' ');d.data.cubeCrown=fit.CUBES.crown.join(' ');
 d.observers['showOriginal,showCubes']=function(){if(this.head)this.applySettings();};
 d.observers['fit,authoring,modelId,personalFit']=function(){if(this.head)this.applyObjectSettings();};
 d.lifetimes.detached=function(){baseDetached.call(this);this.headwear=null;this.mount=null;this.normalize=null;this.pivot=null;};
 d.methods.initRig=function(){
  const face=this.scene.getElementById('face'),hat=this.scene.getElementById('headwear-model');if(!face||!hat)return;
  const h=face.getComponent(this.sys.GLTF),g=hat.getComponent(this.sys.GLTF);if(!h||!g||!h.meshes.length||!g.meshes.length)return;
  if(this.properties.bench)this.scene.getElementById('camera').getComponent(this.sys.Camera).setData({target:this.scene.getElementById('camera-target').getComponent(this.sys.Transform)});
  this.head={el:face,gltf:h,transform:face.getComponent(this.sys.Transform),originalMaterials:h.meshes.map(m=>m.material)};
  this.headwear={gltf:g,originalMaterials:g.meshes.map(m=>m.material)};this.mount=this.scene.getElementById('headwear-mount').getComponent(this.sys.Transform);
  this.normalize=this.scene.getElementById('headwear-normalize').getComponent(this.sys.Transform);this.pivot=this.scene.getElementById('headwear-pivot').getComponent(this.sys.Transform);
  this.test={el:hat,mesh:g.meshes[0],transform:this.mount};this.stockTest=this.test;this.axes=[];
  this.materials={};for(const mode of ['translucent','depth','off','stencil'])this.materials[mode]={head:material(this.scene,mode,'head')};
  clearTimeout(this.watchdog);this.applySettings();this.report({modelLoaded:true,headwearLoaded:true,headwearMeshes:g.meshes.length,modelId:fit.active(this.properties).id,error:''});
 };
 d.methods.applyObjectSettings=function(){if(!this.headwear)return;const trackerEl=this.scene.getElementById('tracker'),tracker=trackerEl&&trackerEl.getComponent(this.sys.ARTracker),tracking=this.properties.bench||!!(tracker&&tracker.arActive),active=tracking&&!this.properties.showOriginal,spec=fit.active(this.properties),p=fit.transform(this.properties.fit,spec);
  this.mountAnchor=p.anchor.slice();this.pitchGain=Number(this.properties.pitchGainOverride)||Number(spec.pitchCompensation)||0;this._pitchShift=0;this._pitchApplied=false;
  this.mount.setData({position:p.anchor,rotation:rotation.mount(this.properties.fit),scale:personal.scale(this.properties.personalFit).map(v=>Number((v*(this.faceFactor?this.faceFactor():1)).toFixed(4))),visible:active});this.normalize.setData({scale:[p.scale,p.scale,p.scale],rotation:p.rotation});this.pivot.setData({position:p.pivot,rotation:[0,0,0],scale:[1,1,1]});
  this.headwear.gltf.meshes.forEach((mesh,i)=>{const m=this.headwear.originalMaterials[i];const s=active?{renderQueue:2000,cullOn:false,depthTestOn:true,depthTestComp:2,depthWrite:true,colorWrite:15,blendOn:false,stencilTestOn:false}:core.renderStates('off','head');
   m.alphaMode='OPAQUE';m.renderQueue=s.renderQueue;m.setRenderStates(s);mesh.material=m;});this.lastObjectActive=tracking;
 };
 d.methods.applyDepthSettings=function(){
  // Same phone-verified shell as verified-eyewear: the official face material
  // writes depth (colorWrite 16, src 0 / dst 1, queue 1990) for the whole head.
  // Clipping the brow and eyes let the rear strap and crown interior draw over
  // the face. Show-cubes turns this same shell visible for a phone check.
  if(!this.head||this.properties.mode!=='depth'||!this.properties.showHead||this.properties.materialPath==='custom')return;
  const probe=!!(this.properties.depthColorProbe||this.properties.showCubes),states=core.guardedDepthStates(probe);
  this.headShellProbe=probe;
  this.head.gltf.meshes.forEach((mesh,i)=>{const original=this.head.originalMaterials[i];original.alphaMode='OPAQUE';original.renderQueue=states.renderQueue;if(this.sys&&this.sys.Vector4)original.setVector('u_baseColorFactor',this.sys.Vector4.createFromNumber(.15,.65,1,1));original.setRenderStates(states);mesh.material=original;});
 };
 d.methods.shellIntact=function(){
  if(!this.head||!this.head.originalMaterials)return false;
  const probe=!!(this.properties.depthColorProbe||this.properties.showCubes);
  if(this.headShellProbe!==probe)return false;
  return this.head.gltf.meshes.every((mesh,i)=>mesh.material===this.head.originalMaterials[i]);
 };
 d.methods.projectionDiag=function(){const spec=fit.active(this.properties),p=baseProjection.call(this),placed=fit.transform(this.properties.fit,spec);return Object.assign({},p,{fit:fit.clean(this.properties.fit),assetScale:placed.scale,openingAnchor:placed.anchor,modelId:spec.id,depthBand:placed.shellBand});};
 d.methods.readDiagnostics=function(){const spec=fit.active(this.properties),p=baseDiag.call(this),placed=fit.transform(this.properties.fit,spec);p.headwear={model:spec.id,src:spec.src,catalogPath:spec.catalogPath,revision:'verified-headwear-v4',fit:fit.clean(this.properties.fit),transform:placed,shell:'official-face-depth',shellVisible:!!(this.properties.depthColorProbe||this.properties.showCubes),meshStates:this.headwear?this.headwear.gltf.meshes.map((mesh,i)=>({index:i,queue:mesh.material.renderQueue,colorWrite:mesh.material.getRenderState('colorWrite'),depthWrite:mesh.material.getRenderState('depthWrite'),blendOn:mesh.material.getRenderState('blendOn')})):null,headShell:this.head?this.head.gltf.meshes.map(mesh=>({queue:mesh.material.renderQueue,colorWrite:mesh.material.getRenderState('colorWrite'),depthWrite:mesh.material.getRenderState('depthWrite'),blendOn:mesh.material.getRenderState('blendOn'),blendSrcRGB:mesh.material.getRenderState('blendSrcRGB'),blendDstRGB:mesh.material.getRenderState('blendDstRGB')})):null};return p;};
 const baseTick=d.methods.tick;
 d.methods.tick=function(){baseTick.call(this);
  // 俯仰补偿：默认 gain 为 0 时完全不动，只改挂点高度，不碰层级与旋转。
  try{const el=this.scene.getElementById('tracker'),tf=el&&el.getComponent(this.sys.Transform);
   const gain=this.pitchGain||0;
   if(this.mount&&this.mountAnchor){
    if(!gain){if(this._pitchApplied){this.mount.setData({position:this.mountAnchor});this._pitchApplied=false;this._pitchShift=0;}}
    else{const shift=fit.pitchShift(gain,tf&&tf.rotation?tf.rotation.x:0);
     if(Math.abs(shift-(this._pitchShift||0))>0.0008){this._pitchShift=shift;this._pitchApplied=true;
      this.mount.setData({position:[this.mountAnchor[0],this.mountAnchor[1]+shift,this.mountAnchor[2]]});}}
   }}catch(e){}
 if(!this.head||this.properties.mode!=='depth'||!this.properties.showHead||this.properties.materialPath==='custom'||this.shellIntact())return;try{this.applyDepthSettings();}catch(e){this.report({error:'头壳深度未保持：'+e.message});}};
 return d;};
