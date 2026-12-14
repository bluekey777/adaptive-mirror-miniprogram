// Extend frozen V5 factory in same subpackage; V5 component is untouched.
const factory=require('../head-lab/definition'),core=require('../../lib/debug-core'),{material}=require('../../lib/materials'),fit=require('../../lib/eyewear-fit');
module.exports=function(){const d=factory(),baseProjection=d.methods.projectionDiag,baseDetached=d.lifetimes.detached,baseDiag=d.methods.readDiagnostics;
 d.properties.fit={type:Object,value:{x:0,y:0,z:0,scale:1}};
 d.observers['fit']=function(){if(this.head)this.applyObjectSettings();};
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
  clearTimeout(this.watchdog);this.applySettings();this.report({modelLoaded:true,eyewearLoaded:true,eyewearMeshes:g.meshes.length,error:''});
 };
 d.methods.applyObjectSettings=function(){if(!this.eyewear)return;const trackerEl=this.scene.getElementById('tracker'),tracker=trackerEl&&trackerEl.getComponent(this.sys.ARTracker),active=this.properties.bench||!!(tracker&&tracker.arActive),p=fit.transform(this.properties.fit);
  this.mount.setData({position:p.anchor,visible:active});this.normalize.setData({scale:[p.scale,p.scale,p.scale]});this.pivot.setData({position:p.pivot});
  this.eyewear.gltf.meshes.forEach((mesh,i)=>{const lens=i===1,m=this.eyewear.originalMaterials[i];const s=active?{renderQueue:lens?3000:2000,cullOn:false,depthTestOn:true,depthTestComp:2,depthWrite:!lens,colorWrite:15,blendOn:lens,blendFunc:0,blendSrcRGB:4,blendDstRGB:5,blendSrcAlpha:1,blendDstAlpha:5,stencilTestOn:false}:core.renderStates('off','head');
   m.alphaMode=lens?'BLEND':'OPAQUE';m.renderQueue=s.renderQueue;m.setRenderStates(s);mesh.material=m;});this.lastObjectActive=active;
 };
 d.methods.projectionDiag=function(){const p=baseProjection.call(this);return Object.assign({},p,{fit:fit.clean(this.properties.fit),assetScale:fit.transform(this.properties.fit).scale,bridgeAnchor:fit.transform(this.properties.fit).anchor});};
 d.methods.readDiagnostics=function(){const p=baseDiag.call(this);p.eyewear={model:'jeeliz-rectangle',revision:'d37-import-1',fit:fit.clean(this.properties.fit),transform:fit.transform(this.properties.fit),meshStates:this.eyewear?this.eyewear.gltf.meshes.map(mesh=>({queue:mesh.material.renderQueue,colorWrite:mesh.material.getRenderState('colorWrite'),depthWrite:mesh.material.getRenderState('depthWrite'),blendOn:mesh.material.getRenderState('blendOn')})):null};return p;};
 return d;};
