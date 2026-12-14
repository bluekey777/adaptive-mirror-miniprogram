// Extend frozen V5 factory in same subpackage; V5 component is untouched.
// Face tracking stays XR-Frame Face. Front/back cubes only mark the calibrated mount.
const factory=require('../v5-head-core/definition'),core=require('../../lib/native-eyewear/core'),{material}=require('../../lib/native-eyewear/materials'),fit=require('../../lib/native-eyewear/fit');
const rotation=require('../../lib/tryon-rotation');
// 没有专属色值的镜片用这层极淡的玻璃色，避免渲染成不透明灰块。

const personal=require('../../lib/personal-fit');
const autoScale=require('../../lib/auto-scale');
module.exports=function(){const d=factory(),baseProjection=d.methods.projectionDiag,baseDetached=d.lifetimes.detached,baseDiag=d.methods.readDiagnostics;
 d.properties.personalFit={type:Object,value:personal.clean()};
 d.properties.showOriginal={type:Boolean,value:false};
 d.properties.showCubes={type:Boolean,value:false};
 d.properties.modelId={type:String,value:'jeeliz-rectangle'};
 d.properties.modelSrc={type:String,value:fit.STAGED['jeeliz-rectangle']};
 d.properties.authoring={type:Object,value:null};
 d.properties.fit={type:Object,value:{x:0,y:0,z:0,scale:1}};
 d.data.cubeFront=core.PRESETS.front.join(' ');d.data.cubeBack=core.PRESETS.back.join(' ');
 d.observers['showOriginal']=function(){if(this.head)this.applySettings();};
 d.observers['fit,authoring,modelId,personalFit']=function(){if(this.head)this.applyObjectSettings();};
 d.lifetimes.detached=function(){baseDetached.call(this);this.eyewear=null;this.mount=null;this.normalize=null;this.pivot=null;};
 d.methods.initRig=function(){
  const face=this.scene.getElementById('face'),eye=this.scene.getElementById('eyewear-model');if(!face||!eye)return;
  const h=face.getComponent(this.sys.GLTF),g=eye.getComponent(this.sys.GLTF);if(!h||!g||!h.meshes.length||!g.meshes.length)return;
  if(this.properties.bench)this.scene.getElementById('camera').getComponent(this.sys.Camera).setData({target:this.scene.getElementById('camera-target').getComponent(this.sys.Transform)});
  this.head={el:face,gltf:h,transform:face.getComponent(this.sys.Transform),originalMaterials:h.meshes.map(m=>m.material)};
  this.eyewear={gltf:g,originalMaterials:g.meshes.map(m=>m.material)};this.mount=this.scene.getElementById('eyewear-mount').getComponent(this.sys.Transform);
  this.normalize=this.scene.getElementById('eyewear-normalize').getComponent(this.sys.Transform);this.pivot=this.scene.getElementById('eyewear-pivot').getComponent(this.sys.Transform);
  this.test={el:eye,mesh:g.meshes[0],transform:this.mount};this.stockTest=this.test;this.axes=[];
  this.materials={};for(const mode of ['translucent','depth','off','stencil'])this.materials[mode]={head:material(this.scene,mode,'head')};
  clearTimeout(this.watchdog);this.applySettings();this.report({modelLoaded:true,eyewearLoaded:true,eyewearMeshes:g.meshes.length,modelId:fit.active(this.properties).id,error:''});
 };
 d.methods.applyObjectSettings=function(){if(!this.eyewear)return;const trackerEl=this.scene.getElementById('tracker'),tracker=trackerEl&&trackerEl.getComponent(this.sys.ARTracker),tracking=this.properties.bench||!!(tracker&&tracker.arActive),active=tracking&&!this.properties.showOriginal,spec=fit.active(this.properties),p=fit.transform(this.properties.fit,spec),lenses=new Set(p.lenses);
  this.mount.setData({position:p.anchor,rotation:rotation.mount(this.properties.fit),scale:personal.scale(this.properties.personalFit).map(v=>Number((v*(this.faceFactor?this.faceFactor():1)).toFixed(4))),visible:active});this.normalize.setData({scale:[p.scale,p.scale,p.scale],rotation:p.rotation});this.pivot.setData({position:p.pivot,rotation:[0,0,0],scale:[1,1,1]});
  this.eyewear.gltf.meshes.forEach((mesh,i)=>{const lens=lenses.has(i),m=this.eyewear.originalMaterials[i];
   // 镜片只有显式给了色值（如墨镜）才画；普通镜框的镜片完全透明，不画，避免一层白膜糊在脸上。
   const drawLens=lens&&!!spec.lensTint;
   const s=active?{renderQueue:lens?3000:2000,cullOn:false,depthTestOn:true,depthTestComp:2,depthWrite:!lens,colorWrite:lens&&!drawLens?0:15,blendOn:lens,blendFunc:0,blendSrcRGB:4,blendDstRGB:5,blendSrcAlpha:1,blendDstAlpha:5,stencilTestOn:false}:core.renderStates('off','head');
   m.alphaMode=lens?'BLEND':'OPAQUE';m.renderQueue=s.renderQueue;m.setRenderStates(s);if(drawLens&&this.sys&&this.sys.Vector4){const t=spec.lensTint;m.setVector('u_baseColorFactor',this.sys.Vector4.createFromNumber(t[0],t[1],t[2],t[3]));}else if(!lens&&spec.frameTint&&this.sys&&this.sys.Vector4){const t=spec.frameTint;m.setVector('u_baseColorFactor',this.sys.Vector4.createFromNumber(t[0],t[1],t[2],t[3]));}mesh.material=m;});this.lastObjectActive=tracking;
 };
 d.methods.projectionDiag=function(){const spec=fit.active(this.properties),p=baseProjection.call(this),placed=fit.transform(this.properties.fit,spec);return Object.assign({},p,{fit:fit.clean(this.properties.fit),assetScale:placed.scale,bridgeAnchor:placed.anchor,modelId:spec.id});};
 d.methods.readDiagnostics=function(){const spec=fit.active(this.properties),p=baseDiag.call(this),placed=fit.transform(this.properties.fit,spec);p.eyewear={model:spec.id,src:spec.src,catalogPath:spec.catalogPath,revision:'d37-import-1',fit:fit.clean(this.properties.fit),transform:placed,lenses:placed.lenses.slice(),positionResidual:spec.positionResidual||null,meshStates:this.eyewear?this.eyewear.gltf.meshes.map((mesh,i)=>({index:i,lens:placed.lenses.includes(i),queue:mesh.material.renderQueue,colorWrite:mesh.material.getRenderState('colorWrite'),depthWrite:mesh.material.getRenderState('depthWrite'),blendOn:mesh.material.getRenderState('blendOn')})):null};return p;};
 return d;};
