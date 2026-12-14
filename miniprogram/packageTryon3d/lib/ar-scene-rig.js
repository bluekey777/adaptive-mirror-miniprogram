const {normalizationTransforms,fineTuneTransform}=require('./asset-calibration')
const {solveAnchor}=require('./accessory-anchor-solver')
function node(scene,sys,parent){const el=scene.createElement(sys.XRNode);parent.addChild(el);return {el,transform:el.getComponent(sys.Transform)}}
function createAccessoryRig(scene,sys,parent,def,assetId){
 const anchor=node(scene,sys,parent),user=node(scene,sys,anchor.el),normalization=node(scene,sys,user.el),pivot=node(scene,sys,normalization.el),model=scene.createElement(sys.XRGLTF,{model:assetId});pivot.el.addChild(model)
 const norm=normalizationTransforms(def);normalization.transform.setData(norm.normalization);pivot.transform.setData(norm.pivot)
 const visible=model.getComponent(sys.Transform);visible.visible=false;
 const meshes=model.getComponent(sys.GLTF).meshes,lenses=def.occlusionProfile.lensMeshIndices;
 meshes.forEach((mesh,i)=>{const lens=lenses.includes(i),m=mesh.material;if(lens){m.alphaMode='BLEND';m.setVector('u_baseColorFactor',sys.Vector4.createFromNumber(.94,.97,1,.12))}m.setRenderStates({renderQueue:lens?30:20,depthTestOn:true,depthWrite:!lens,colorWrite:15});m.renderQueue=lens?30:20})
 return {id:def.id,def,node:model,anchor:anchor.transform,user:user.transform,normalization:normalization.transform,pivot:pivot.transform,visible,root:anchor.el,normalizationState:norm}
}
function applyAccessoryFit(item,head,fit){const anchor=solveAnchor(item.def,head);if(!anchor.available){item.visible.visible=false;return anchor}item.anchor.setData({position:anchor.position,rotation:anchor.rotation,scale:anchor.scale});item.user.setData(fineTuneTransform(fit));return anchor}
function createDebugAxes(scene,sys,parent,at=[0,.89,.03]){
 const geometry=scene.assets.getAsset('geometry','cube');if(!geometry)return {available:false,materials:[],elements:[]};const materials=[],elements=[],root=scene.createElement(sys.XRNode);
 for(let axis=0;axis<3;axis++){
  const color=[[1,.15,.15],[.12,.8,.18],[.15,.45,1]][axis],effect=scene.createEffect({name:'head-axis-r1-'+axis,defaultRenderQueue:40,passes:[{lightMode:'ForwardBase',useMaterialRenderStates:false,shaders:[0,1],renderStates:{cullOn:false,depthTestOn:false,depthWrite:false}}],shaders:[`#version 100\nprecision highp float;attribute vec3 a_position;uniform mat4 u_world;uniform mat4 u_view;uniform mat4 u_projection;void main(){gl_Position=u_projection*u_view*u_world*vec4(a_position,1.0);}`,`#version 100\nprecision mediump float;void main(){gl_FragColor=vec4(${color.join(',')},1.0);}`]});
  const material=scene.createMaterial(effect);material.renderQueue=40;materials.push(material);const n=node(scene,sys,root),position=at.slice(),scale=[.012,.012,.012];position[axis]+=.2;scale[axis]=.4;n.transform.setData({position,scale});n.transform.visible=false;n.el.addComponent(sys.Mesh,{geometry,material});elements.push(n.transform)
 }return {available:true,materials,elements,root,attached:false}
}
module.exports={node,createAccessoryRig,applyAccessoryFit,createDebugAxes}
