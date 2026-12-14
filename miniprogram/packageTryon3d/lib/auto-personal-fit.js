// Experimental relative geometry migration. No real-world head size is estimated.
const personal=require('./personal-fit');
const KEY='tryon-auto-reference-v1';
const BASIS='xr106-synced-world-to-official-head-v1';
const COUNT=106,FRAMES=20,MAX_CV=.02,MAX_CHANGE=.10;
const vector=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
function readFrame(c){
 try{
  if(!c||c.properties.bench||!c.scene||!c.sys||!c.head)return {ok:false,reason:'scene-not-ready'};
  const el=c.scene.getElementById('tracker'),sys=c.sys,tracker=el&&el.getComponent(sys.ARTracker);
  if(!tracker||!tracker.arActive)return {ok:false,reason:'tracking-lost'};
  const pose=el.getComponent(sys.Transform).rotation;
  if(!vector(pose)||[pose.x,pose.y,pose.z].some(v=>Math.abs(v)>12*Math.PI/180))return {ok:false,reason:'face-not-frontal'};
  const values=c.head.transform.worldMatrix.toArray().slice();
  if(values.length!==16||!values.every(Number.isFinite))return {ok:false,reason:'invalid-head-matrix'};
  const inverse=sys.Matrix4.createFromArray(values).inverse(),points=[];
  // The frozen scene lists its 106 auto-sync child nodes before head-mount.
  // Read their public world positions, avoiding getPosition's pose3d coordinate ambiguity.
  const tmp=sys.Vector3.createFromNumber(0,0,0);
  for(let i=0;i<COUNT;i++){
   const node=el.getChildAtIndex(i),t=node&&node.getComponent(sys.Transform),p=t&&t.worldPosition;
   if(!vector(p))return {ok:false,reason:'synced-points-unavailable'};
   tmp.x=p.x;tmp.y=p.y;tmp.z=p.z;
   const q=inverse.transformPoint(tmp);
   if(!vector(q))return {ok:false,reason:'invalid-point'};
   points.push([q.x,q.y,q.z]);
  }
  const span=axis=>{const a=points.map(p=>p[axis]);return Math.max(...a)-Math.min(...a)};
  const width=span(0),height=span(1);
  if(!(width>1e-6&&height>1e-6))return {ok:false,reason:'degenerate-points'};
  return {ok:true,width,height};
 }catch(e){return {ok:false,reason:'synced-api-unavailable'};}
}
function summarize(frames){
 if(!Array.isArray(frames)||frames.length<FRAMES||frames.some(f=>!f.ok||!(f.width>0&&f.height>0)))return {ok:false,reason:'insufficient-frames'};
 const result={ok:true,frames:frames.length};
 for(const key of ['width','height']){
  const a=frames.map(f=>f[key]),m=mean(a),cv=Math.sqrt(mean(a.map(v=>(v-m)**2)))/m;
  if(!Number.isFinite(m)||!Number.isFinite(cv)||cv>MAX_CV)return {ok:false,reason:'unstable-size'};
  result[key]=m;result[key+'Cv']=cv;
 }
 return result;
}
function reference(value){
 if(!value||value.version!==1||value.basis!==BASIS||![value.width,value.height].every(v=>Number.isFinite(v)&&v>0))return null;
 return {version:1,basis:BASIS,width:value.width,height:value.height,profiles:personal.profiles(value.profiles)};
}
function propose(ref,sample,current,family){
 const r=reference(ref);
 if(!r||!sample||!sample.ok||!['eyewear','headwear'].includes(family))return {ok:false,reason:'reference-or-sample-missing'};
 const ratios={width:sample.width/r.width,height:sample.height/r.height};
 if(Object.values(ratios).some(v=>!Number.isFinite(v)||Math.abs(v-1)>MAX_CHANGE+1e-9))return {ok:false,reason:'migration-out-of-range'};
 const p=personal.profiles(current),base=r.profiles[family];
 const width=base.width*ratios.width,height=base.height*ratios.height;
 if([width,height].some(v=>v<.75||v>1.25))return {ok:false,reason:'dimension-out-of-range'};
 p[family]=personal.clean({width,height,depth:p[family].depth});
 return {ok:true,profiles:p,ratios,depthEstimated:false};
}
function createStore(api){
 return {read(){try{return reference(api.getStorageSync(KEY))}catch(e){return null}},
 save(value){const r=reference(value);if(!r)return false;try{api.setStorageSync(KEY,r);return true}catch(e){return false}}};
}
module.exports={KEY,BASIS,FRAMES,MAX_CV,MAX_CHANGE,readFrame,summarize,reference,propose,createStore};

// Feature-width V1: only UI-triggered sampling; the renderer/official head is never written.
const featureConfig=require('../data/auto-fit-config');
const FEATURE_KEY='tryon-feature-calibration-v1',FEATURE_REFERENCE_KEY='tryon-feature-reference-v1';
const featureKeys=['eyeOuter','upperSide'];
const clone=value=>JSON.parse(JSON.stringify(value));
const positive=n=>Number.isFinite(n)&&n>0;
function readFeatureFrame(c){
 try{
  if(!c||c.properties.bench||!c.scene||!c.sys||!c.head)return {ok:false,reason:'scene-not-ready'};
  const sys=c.sys,el=c.scene.getElementById('tracker'),tracker=el&&el.getComponent(sys.ARTracker);
  if(!tracker||!tracker.arActive)return {ok:false,reason:'tracking-lost'};
  const pose=el.getComponent(sys.Transform).rotation;
  if(!vector(pose)||[pose.x,pose.y,pose.z].some(n=>Math.abs(n)>featureConfig.RULES.maxPoseDeg*Math.PI/180))return {ok:false,reason:'face-not-frontal'};
  const values=c.head.transform.worldMatrix.toArray().slice();
  if(values.length!==16||!values.every(Number.isFinite))return {ok:false,reason:'invalid-head-matrix'};
  const inverse=sys.Matrix4.createFromArray(values).inverse(),local={},world={};
  for(const id of [...featureConfig.POINTS.eyeOuter,...featureConfig.POINTS.upperSide]){
   const node=el.getChildAtIndex(id),t=node&&node.getComponent(sys.Transform),p=t&&t.worldPosition;
   if(!vector(p))return {ok:false,reason:'synced-points-unavailable'};
   const v=sys.Vector3.createFromNumber(p.x,p.y,p.z),q=inverse.transformPoint(v);
   if(!vector(q))return {ok:false,reason:'invalid-point'};
   world[id]=v;local[id]={x:q.x,y:q.y,z:q.z};
  }
  const features={};
  for(const key of featureKeys){
   const pair=featureConfig.POINTS[key],a=local[pair[0]],b=local[pair[1]],span=Math.abs(a.x-b.x);
   if(!positive(span)||a.x*b.x>=0||Math.abs(a.y-b.y)>span*.25)return {ok:false,reason:'feature-geometry-invalid'};
   features[key]=span;
  }
  const ratio=features.eyeOuter/features.upperSide;
  if(ratio<.4||ratio>.85)return {ok:false,reason:'feature-geometry-invalid'};
  const cameraEl=c.scene.getElementById('camera'),camera=cameraEl&&cameraEl.getComponent(sys.Camera);
  if(!camera||typeof camera.convertWorldPositionToClip!=='function')return {ok:false,reason:'projection-unavailable'};
  const markers=[];
  for(const key of featureKeys)for(const id of featureConfig.POINTS[key]){
   const p=camera.convertWorldPositionToClip(world[id]);
   if(!vector(p)||Math.abs(p.x)>.95||Math.abs(p.y)>.95||p.z< -1||p.z>1)return {ok:false,reason:'face-out-of-view'};
   markers.push({id,key,left:Number(((p.x+1)*50).toFixed(2)),top:Number(((1-p.y)*50).toFixed(2))});
  }
  const a=markers.find(p=>p.id===featureConfig.POINTS.upperSide[0]),b=markers.find(p=>p.id===featureConfig.POINTS.upperSide[1]);
  const projectedWidth=Math.abs(a.left-b.left)/100;
  if(projectedWidth<.12||projectedWidth>.9)return {ok:false,reason:'face-out-of-view'};
  return {ok:true,features,projectedWidth,markers};
 }catch(e){return {ok:false,reason:'feature-api-unavailable'};}
}
function summarizeFeatures(frames){
 if(!Array.isArray(frames)||frames.length<featureConfig.RULES.frames||frames.some(f=>!f||!f.ok||!positive(f.projectedWidth)||featureKeys.some(k=>!positive(f.features&&f.features[k]))))return {ok:false,reason:'insufficient-frames'};
 const result={ok:true,frames:frames.length,features:{},cv:{}};
 for(const key of [...featureKeys,'projectedWidth']){
  const a=frames.map(f=>key==='projectedWidth'?f.projectedWidth:f.features[key]),m=mean(a),cv=Math.sqrt(mean(a.map(v=>(v-m)**2)))/m;
  if(!Number.isFinite(cv)||cv>featureConfig.RULES.maxCv)return {ok:false,reason:'unstable-feature'};
  const sorted=a.slice().sort((a,b)=>a-b),median=(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
  if(key==='projectedWidth')result.projectedWidth=median;else{result.features[key]=median;result.cv[key]=cv;}
 }
 return result;
}
function combineDistances(near,far){
 if(!near||!far||!near.ok||!far.ok||!positive(near.projectedWidth)||!positive(far.projectedWidth))return {ok:false,reason:'distance-samples-missing'};
 if(far.projectedWidth/near.projectedWidth>featureConfig.RULES.farProjectedRatio)return {ok:false,reason:'move-farther'};
 const differences={},features={};
 for(const key of featureKeys){
  const a=near.features&&near.features[key],b=far.features&&far.features[key];
  if(!positive(a)||!positive(b))return {ok:false,reason:'invalid-feature'};
  differences[key]=Math.abs(a-b)/((a+b)/2);features[key]=(a+b)/2;
  if(differences[key]>featureConfig.RULES.maxDistanceDifference)return {ok:false,reason:'distance-bias'};
 }
 return {ok:true,distanceVerified:true,features,differences,nearProjectedWidth:near.projectedWidth,farProjectedWidth:far.projectedWidth};
}
function validSample(s){return !!(s&&s.ok===true&&s.distanceVerified===true&&featureKeys.every(k=>positive(s.features&&s.features[k])));}
function validRecipe(r){return !!(r&&typeof r.modelId==='string'&&typeof r.revision==='string'&&['eyewear','headwear'].includes(r.family)&&r.feature===(r.family==='eyewear'?'eyeOuter':'upperSide')&&positive(r.designWearSpan)&&positive(r.coverageRatio));}
function proposeFeature(sample,recipe,itemFit,current,ref){
 if(!validSample(sample))return {ok:false,reason:'distance-not-verified'};
 if(!validRecipe(recipe))return {ok:false,reason:'unsupported-material'};
 const itemScale=itemFit&&itemFit.scale===undefined?1:itemFit&&itemFit.scale;
 if(!positive(itemScale))return {ok:false,reason:'invalid-item-scale'};
 const base=personal.clean(current),feature=sample.features[recipe.feature];
 let coverage=recipe.coverageRatio,source='feature-template';
 if(ref){
  if(ref.basis!==featureConfig.BASIS||ref.family!==recipe.family||ref.feature!==recipe.feature||!positive(ref.featureSpan)||!positive(ref.wearSpan)||!positive(ref.designWearSpan))return {ok:false,reason:'reference-incompatible'};
  // Preserve each model's authored design width when transferring a confirmed reference.
  coverage=ref.wearSpan/ref.featureSpan*recipe.designWearSpan/ref.designWearSpan;source='feature-reference';
 }
 const targetWearSpan=feature*coverage,width=targetWearSpan/(recipe.designWearSpan*itemScale);
 // A confirmed manual reference is the size baseline; a reset-to-100% profile is not.
 // Template guesses keep the original narrow range. Reference migration changes
 // the confirmed feature span by at most 10%, within the existing manual limits.
 const minWidth=ref ? .75 : featureConfig.RULES.minWidth,maxWidth=ref?1.25:featureConfig.RULES.maxWidth;
 const excessiveChange=ref?Math.abs(feature/ref.featureSpan-1)>.10+1e-9:Math.abs(width/base.width-1)>.10+1e-9;
 if(!Number.isFinite(width)||width<minWidth-1e-9||width>maxWidth+1e-9||excessiveChange)return {ok:false,reason:'width-out-of-range',suggestedWidth:width};
 return {ok:true,profile:{...base,width:Math.round(width*1000)/1000},itemScale,feature:recipe.feature,targetWearSpan,designWearSpan:recipe.designWearSpan,source,heightEstimated:false,depthEstimated:false};
}
function emptyFeatureState(){return {version:1,basis:featureConfig.BASIS,templateVersion:featureConfig.VERSION,device:'',pointMapConfirmed:false,sample:null,items:{},calibrationReferences:{},disabledFamilies:[]};}
function featureState(value){
 const out=emptyFeatureState();
 if(!value||value.version!==1||value.basis!==out.basis||value.templateVersion!==out.templateVersion)return out;
 out.device=typeof value.device==='string'?value.device:'';out.pointMapConfirmed=value.pointMapConfirmed===true;
 if(validSample(value.sample))out.sample={ok:true,distanceVerified:true,features:{eyeOuter:value.sample.features.eyeOuter,upperSide:value.sample.features.upperSide},
  differences:Object.fromEntries(featureKeys.map(k=>[k,positive(value.sample.differences&&value.sample.differences[k])?value.sample.differences[k]:0]))};
 out.calibrationReferences=referenceState({version:1,basis:featureConfig.BASIS,templateVersion:featureConfig.VERSION,families:value.calibrationReferences||{}}).families;
 out.disabledFamilies=(Array.isArray(value.disabledFamilies)?value.disabledFamilies:[]).filter(k=>['eyewear','headwear'].includes(k));
 for(const [id,r]of Object.entries(value.items||{}).slice(-200)){
  if(!/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(id)||['__proto__','constructor','prototype'].includes(id)||!r||!['eyewear','headwear'].includes(r.family)||!positive(r.width)||r.width<.75||r.width>1.25||!positive(r.itemScale)||typeof r.revision!=='string')continue;
  out.items[id]={family:r.family,width:Math.round(r.width*1000)/1000,itemScale:r.itemScale,revision:r.revision,source:r.source==='manual-item'?'manual-item':'feature-auto'};
 }
 return out;
}
function referenceState(v){
 const out={version:1,basis:featureConfig.BASIS,templateVersion:featureConfig.VERSION,device:'',families:{}};
 if(!v||v.version!==1||v.basis!==out.basis||v.templateVersion!==out.templateVersion)return out;
 out.device=typeof v.device==='string'?v.device:'';
 for(const family of ['eyewear','headwear']){
  const r=v.families&&v.families[family];
  if(!r||r.family!==family||r.feature!==(family==='eyewear'?'eyeOuter':'upperSide')||![r.featureSpan,r.wearSpan,r.designWearSpan].every(positive))continue;
  out.families[family]={basis:out.basis,family,feature:r.feature,featureSpan:r.featureSpan,wearSpan:r.wearSpan,designWearSpan:r.designWearSpan,modelId:String(r.modelId||''),revision:String(r.revision||'')};
 }
 return out;
}
function createFeatureStore(api,key=FEATURE_KEY){
 const normalize=key===FEATURE_REFERENCE_KEY?referenceState:featureState;
 return {read(){try{return normalize(api.getStorageSync(key))}catch(e){return normalize()}},
 save(value){try{api.setStorageSync(key,normalize(value));return true}catch(e){return false}}};
}
Object.assign(module.exports,{featureConfig,FEATURE_KEY,FEATURE_REFERENCE_KEY,readFeatureFrame,summarizeFeatures,combineDistances,proposeFeature,validSample,emptyFeatureState,featureState,referenceState,createFeatureStore,clone});
