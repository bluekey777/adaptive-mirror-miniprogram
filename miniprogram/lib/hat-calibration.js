const {getHatModel}=require('../data/hat-models')
const DEFAULT=getHatModel('hat-curved-cap')
function vector(v,def,min,max) {return Array.isArray(v)&&v.length===3?v.map((x,i)=>Number.isFinite(x)?Math.max(min,Math.min(max,x)):def[i]):def.slice()}
function cleanCalibration(v,styleId='hat-curved-cap') {
  const def=getHatModel(styleId)
  const legacy=v&&(v.version==='hat-calibration-1'||v.modelRevision&&v.modelRevision!==def.modelRevision);const c=legacy?{}:v||{}
  return {version:'hat-calibration-2',positionOffset:vector(c.positionOffset,def.positionOffset,-3,3),rotationOffset:vector(c.rotationOffset,def.rotationOffset,-45,45),scale:vector(c.scale,def.scale,.45,2.2),modelRevision:def.modelRevision,poseConvention:def.poseConvention,...(legacy||c.resetUserFit?{resetUserFit:true}:{})}
}
module.exports={cleanCalibration,DEFAULT}
