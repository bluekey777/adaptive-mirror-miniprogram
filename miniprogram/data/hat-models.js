const {FIT}=require('./accessory-fit-config')
// Original approximate sample models. Fit ranges remain engineering defaults,
// not a claim of wearer/device validation or real-product sizing.
const MODELS={
 'hat-curved-cap':{...FIT['hat-curved-cap'].model3d,styleId:'hat-curved-cap',label:'棒球帽',assetId:'d34-cap'},
 'hat-light-bucket':{styleId:'hat-light-bucket',label:'渔夫帽',assetId:'d35-bucket',modelRevision:'bucket-hat-v1',src:'/packageHat3d/assets/models/bucket-hat-v1.glb',occluderSrc:FIT['hat-curved-cap'].model3d.occluderSrc,positionOffset:[0,1.20,.05],rotationOffset:[0,0,0],scale:[1.10,.98,1.05],poseConvention:FIT['hat-curved-cap'].model3d.poseConvention}
}
const isHatModel=id=>Object.prototype.hasOwnProperty.call(MODELS,id)
const getHatModel=id=>MODELS[id]||MODELS['hat-curved-cap']
module.exports={MODELS,isHatModel,getHatModel}
