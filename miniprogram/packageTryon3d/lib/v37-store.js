const KEY='scar-mirror-v37-plans-1'
function clean(p){if(!p||!['live','static'].includes(p.mode))return null;const out={id:String(p.id||'d37-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)),name:String(p.name||'我的造型').slice(0,100),mode:p.mode,kind:['bangs','hairstyle'].includes(p.kind)?p.kind:'',savedAt:Number.isFinite(p.savedAt)?p.savedAt:Date.now(),modelId:String(p.modelId||'').slice(0,100),assetRevision:String(p.assetRevision||'').slice(0,100),provider:String(p.provider||'').slice(0,40),templateId:String(p.templateId||'').slice(0,200),jobId:String(p.jobId||'').slice(0,100),hasResult:!!p.hasResult,cloudDeletion:String(p.cloudDeletion||'not-requested').slice(0,50)};if(p.mode==='live')out.fit={...require('./asset-calibration').cleanFit(p.fit),...require('./tryon-rotation').optional(p.fit)};return out}
function createStore(storage){
 const read=()=>{try{const a=storage.getStorageSync(KEY);return Array.isArray(a)?a.map(clean).filter(Boolean):[]}catch{return []}}
 return {get:read,save(p){const v=clean(p);if(!v)return false;try{storage.setStorageSync(KEY,[v,...read().filter(x=>x.id!==v.id)].slice(0,50));return v}catch{return false}},remove(id){try{storage.setStorageSync(KEY,read().filter(x=>x.id!==id));return true}catch{return false}}}
}
module.exports={KEY,clean,createStore}
