// Shared head-form mount, plus per-model author space from the catalog.
// The mount [0, .65, 1.25] is the official face.glb bridge seat checked with the
// front/back calibration cubes. It is the same for every glasses model.
// Pivot, scale, rotation and lens indices come from that model's catalog profile.
// Do not reuse the Jeeliz author-space numbers for Khronos.
const {get}=require('../../data/catalog');
const MOUNT={anchor:[0,.65,1.25]};
const STAGED={
 'jeeliz-rectangle':'/packageTryon3d/assets/eyewear/jeeliz-rectangle.glb',
 'khronos-metal':'/packageTryon3d/assets/eyewear/SunglassesKhronos.glb'
};
// 兜底值必须与真机验收过的基线一致，否则 spec 一旦非法就悄悄退回旧位置。
const FALLBACK={id:'jeeliz-rectangle',src:STAGED['jeeliz-rectangle'],catalogPath:'/packageTryonModels/assets/jeeliz-rectangle.glb',anchor:[0,.65,1.43],pivot:[0,-44.8,-19],scale:.008964,rotation:[0,0,0],lenses:[1],lensTint:null,positionResidual:[0,0,.015]};
// Verified-eyewear loads glTF meshes in file order. Khronos mesh 4 is Nosepads;
// 6 and 7 are LensesInterior / LensesExterior, whose factors are near-black with alpha 1.
// Catalog lensMeshIndices [4,6,7] stays the accessory-renderer list and is not rewritten.
const VERIFIED_LENS={'khronos-metal':{lenses:[6,7],lensTint:[.94,.97,1,.12]}};
function clean(v={}){const bound=(n,d,a,b)=>Number.isFinite(n)?Math.max(a,Math.min(b,n)):d;return {x:bound(v.x,0,-.3,.3),y:bound(v.y,0,-.3,.3),z:bound(v.z,0,-.3,.3),scale:bound(v.scale,1,.8,1.2)};}
function finiteVec(v,fallback){return Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)?v.map(Number):fallback.slice();}
function authoring(item){
 if(!item?.assetCoordinateProfile?.pivot||!item.normalizationProfile||!(item.normalizationProfile.scale>0))throw Error('MISSING_EYEWEAR_PROFILE');
 const relative=item.fitProfile?.relativeScale>0?item.fitProfile.relativeScale:1;
 const rotation=finiteVec(item.normalizationProfile.rotation,[0,0,0]);
 const rotationResidual=finiteVec(item.fitProfile?.rotationResidual,[0,0,0]);
 return {
  id:item.id,
  src:STAGED[item.id]||item.assetPath,
  catalogPath:item.assetPath,
  anchor:(item.mountAnchor?finiteVec(item.mountAnchor,MOUNT.anchor):MOUNT.anchor).slice(),
  pivot:item.assetCoordinateProfile.pivot.map(n=>-n||0),
  scale:item.normalizationProfile.scale*relative,
  rotation:rotation.map((n,i)=>n+rotationResidual[i]),
  lenses:(VERIFIED_LENS[item.id]?VERIFIED_LENS[item.id].lenses:(item.occlusionProfile?.lensMeshIndices||[])).filter(n=>Number.isInteger(n)&&n>=0),
  lensTint:VERIFIED_LENS[item.id]?VERIFIED_LENS[item.id].lensTint.slice():null,
  // 颜色变体：同一份 GLB 换框色，包体零成本。
  frameTint:(function(){const t=item.appearance&&item.appearance.tint;return Array.isArray(t)&&t.length===4&&t.every(Number.isFinite)?t.map(Number):null;})(),
  // Canonical-face residual used by the accessory solver. A different frame from this mount.
  positionResidual:finiteVec(item.fitProfile?.positionResidual,[0,0,0])
 };
}
function active(props={}){const given=props.authoring;if(given&&Array.isArray(given.pivot)&&given.pivot.length===3&&given.scale>0)return given;const item=get(props.modelId||'jeeliz-rectangle');return item?.category==='eyewear'?authoring(item):FALLBACK;}
function transform(v,spec){const f=clean(v),s=spec&&Array.isArray(spec.pivot)&&spec.pivot.length===3&&spec.scale>0?spec:FALLBACK;return {anchor:finiteVec(s.anchor,MOUNT.anchor).map((n,i)=>n+[f.x,f.y,f.z][i]),pivot:s.pivot.slice(),scale:s.scale*f.scale,rotation:finiteVec(s.rotation,[0,0,0]),lenses:Array.isArray(s.lenses)?s.lenses.slice():FALLBACK.lenses.slice()};}
module.exports={MOUNT,BASE:FALLBACK,STAGED,FALLBACK,VERIFIED_LENS,clean,authoring,active,transform};
