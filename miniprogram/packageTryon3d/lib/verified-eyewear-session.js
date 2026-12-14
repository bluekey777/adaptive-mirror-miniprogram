const {cleanFit}=require('./asset-calibration');
const rotation=require('./tryon-rotation');
const REVISION='verified-native-eyewear-e2',KEY='scar-mirror-verified-eyewear-fit-1',TEST_FIT={offsetX:0,offsetY:0,offsetZ:0,scale:1},DEFAULT_MODEL='jeeliz-rectangle';
function clean(f){const a=cleanFit(f),n=(v,min,max)=>Number(Math.max(min,Math.min(max,v)).toFixed(2));return {...a,offsetX:n(a.offsetX,-.3,.3),offsetY:n(a.offsetY,-.3,.3),offsetZ:n(a.offsetZ,-.3,.3),scale:n(a.scale,.8,1.2),rotation:0,...rotation.clean(f||{}),rollOffset:0};}
function adapt(f){const a=clean(f);return {x:a.offsetX,y:-a.offsetY,z:a.offsetZ,scale:a.scale,...rotation.native(a)};}
function text(f){const a=adapt(f);return Object.fromEntries(Object.entries(a).map(([k,v])=>[k,v.toFixed(2)]));}
function storedFits(p){if(!p||p.assetRevision!==REVISION)return {};const fits={...(p.fits||{})};if(p.modelId&&p.fit&&!fits[p.modelId])fits[p.modelId]=p.fit;return fits;}
function createCalibrationStore(wx){return {read(modelId=DEFAULT_MODEL){try{const fit=storedFits(wx.getStorageSync(KEY))[modelId];return fit?clean(fit):null}catch{return null}},save(f,modelId=DEFAULT_MODEL){try{const a=clean(f),fits=storedFits(wx.getStorageSync(KEY));fits[modelId]={offsetX:a.offsetX,offsetY:a.offsetY,offsetZ:a.offsetZ,scale:a.scale,...rotation.optional(a)};wx.setStorageSync(KEY,{assetRevision:REVISION,fits});return true}catch{return false}},remove(){try{wx.removeStorageSync(KEY);return true}catch{return false}}};}
module.exports={REVISION,KEY,TEST_FIT,DEFAULT_MODEL,clean,adapt,text,createCalibrationStore};
