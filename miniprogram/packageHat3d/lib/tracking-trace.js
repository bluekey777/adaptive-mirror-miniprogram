// Explicit, ephemeral engineering trace. Never writes storage or image data.
function createTrace(clock){
 let active=false,started=0,records=[]
 const vec=(v,n=4)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)?v.slice():null
 return {
  start(){started=clock();records=[];active=true},stop(){active=false},isActive(){if(active&&clock()-started>10000)active=false;return active},
  add(v){
   const now=clock();if(!active)return;if(now-started>10000){active=false;return}
   const box=v.box&&['x','y','width','height'].every(k=>Number.isFinite(v.box[k]))?{x:v.box.x,y:v.box.y,width:v.box.width,height:v.box.height}:null
   records.push({elapsedMs:Math.round(now-started),event:String(v.event||'').slice(0,12),trackingId:v.trackingId==null?null:String(v.trackingId).slice(0,30),modelId:String(v.modelId||'').slice(0,30),state:String(v.state||'').slice(0,30),reason:String(v.reason||'').slice(0,40),visible:!!v.visible,box,rawQuaternion:vec(v.rawQuaternion),filteredQuaternion:vec(v.filteredQuaternion),rawScale:vec(v.rawScale,3),filteredScale:vec(v.filteredScale,3),rawTranslation:vec(v.rawTranslation,3),filteredTranslation:vec(v.filteredTranslation,3)})
   if(records.length>600)records.shift()
  },
  get(){return JSON.parse(JSON.stringify({version:1,active,durationLimitMs:10000,samples:records}))}
 }
}
module.exports={createTrace}
