// Headwear shares the official face.glb and Face/pose3d tracker with eyewear.
// It does not share the nose-bridge mount [0, .65, 1.25]. The anchor is the
// forehead–crown support: the cap opening sits on the head, and the brim
// projects forward of the forehead. Pivot and scale come from this model's
// measured opening, not from the Jeeliz or Khronos bridge numbers.
const {get}=require('../../data/catalog');
// Measured opening support. Catalog positionResidual and relativeScale seat the
// sweatband on the skull: 0.96 of this scale, then y -0.08 and z -0.10.
const MOUNT={anchor:[0,.96,.22]};
// Not a live clip. The phone shell is the full official face.glb, same
// guarded depth states as verified-eyewear. Discarding the forehead let the
// rear strap and crown interior draw over the eyes. Yaw stays 0.
const DEPTH_BAND={minY:.68,maxY:1.92,centralHalfWidth:1.05,centralFrontLimit:1.28,brimMaxY:1.42};
const CUBES={forehead:[0,1,1.2],crown:[0,1.68,.22]};
const FALLBACK={id:'baseball-dark',src:'/packageTryonModels/assets/baseball-dark.glb',catalogPath:'/packageTryonModels/assets/baseball-dark.glb',anchor:[0,.88,.12],pivot:[0,-.065,.116],scale:2.936,rotation:[0,0,0],shellBand:{minY:DEPTH_BAND.minY,maxY:DEPTH_BAND.maxY,centralHalfWidth:DEPTH_BAND.centralHalfWidth,centralFrontLimit:DEPTH_BAND.centralFrontLimit,brimMaxY:DEPTH_BAND.brimMaxY}};
function clean(v={}){const bound=(n,d,a,b)=>Number.isFinite(n)?Math.max(a,Math.min(b,n)):d;return {x:bound(v.x,0,-.3,.3),y:bound(v.y,0,-.3,.3),z:bound(v.z,0,-.3,.3),scale:bound(v.scale,1,.8,1.2)};}
function finiteVec(v,fallback){return Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)?v.map(Number):fallback.slice();}
function shellBand(item){const band=item?.occlusionProfile?.shellBand,keys=['minY','maxY','centralHalfWidth','centralFrontLimit','brimMaxY'];if(!band||!keys.every(k=>Number.isFinite(band[k])))return {minY:DEPTH_BAND.minY,maxY:DEPTH_BAND.maxY,centralHalfWidth:DEPTH_BAND.centralHalfWidth,centralFrontLimit:DEPTH_BAND.centralFrontLimit,brimMaxY:DEPTH_BAND.brimMaxY};return {minY:band.minY,maxY:band.maxY,centralHalfWidth:band.centralHalfWidth,centralFrontLimit:band.centralFrontLimit,brimMaxY:band.brimMaxY};}
function authoring(item){
 if(item?.verifiedPath!=='verified-headwear'||!item.assetCoordinateProfile?.pivot||!(item.normalizationProfile?.scale>0))throw Error('MISSING_HEADWEAR_PROFILE');
 const relative=item.fitProfile?.relativeScale>0?item.fitProfile.relativeScale:1;
 const rotation=finiteVec(item.normalizationProfile.rotation,[0,0,0]);
 const rotationResidual=finiteVec(item.fitProfile?.rotationResidual,[0,0,0]);
 const positionResidual=finiteVec(item.fitProfile?.positionResidual,[0,0,0]);
 return {
  id:item.id,
  src:item.assetPath,
  catalogPath:item.assetPath,
  anchor:MOUNT.anchor.map((n,i)=>n+positionResidual[i]),
  pitchCompensation:(function(){const g=Number(item.fitProfile?.pitchCompensation);return Number.isFinite(g)?Math.max(-1.2,Math.min(1.2,g)):0;})(),
  pivot:item.assetCoordinateProfile.pivot.map(n=>-n||0),
  scale:Number((item.normalizationProfile.scale*relative).toFixed(4)),
  rotation:rotation.map((n,i)=>n+rotationResidual[i]),
  shellBand:shellBand(item)
 };
}
function active(props={}){const given=props.authoring;if(given&&Array.isArray(given.pivot)&&given.pivot.length===3&&given.scale>0)return given;const item=get(props.modelId||'baseball-dark');return item?.verifiedPath==='verified-headwear'?authoring(item):FALLBACK;}
function transform(v,spec){const f=clean(v),s=spec&&Array.isArray(spec.pivot)&&spec.pivot.length===3&&spec.scale>0?spec:FALLBACK;return {anchor:finiteVec(s.anchor,MOUNT.anchor).map((n,i)=>n+[f.x,f.y,f.z][i]),pivot:s.pivot.slice(),scale:s.scale*f.scale,rotation:finiteVec(s.rotation,[0,0,0]),shellBand:s.shellBand||FALLBACK.shellBand};}
// 俯仰补偿：面部追踪绕鼻侧原点旋转，真人绕脖子，大角度俯仰时帽体会"飘"。
// gain 为 0 时完全不动（默认）；正 gain 表示抬头时把帽子往下拽。
function pitchShift(gain, pitchRad) {
  const g = Number.isFinite(gain) ? Math.max(-1.2, Math.min(1.2, gain)) : 0;
  const p = Number.isFinite(pitchRad) ? Math.max(-1.2, Math.min(1.2, pitchRad)) : 0;
  if (g === 0 || p === 0) return 0;
  return -g * Math.sin(p);
}

module.exports={pitchShift,MOUNT,DEPTH_BAND,CUBES,FALLBACK,clean,shellBand,authoring,active,transform};
