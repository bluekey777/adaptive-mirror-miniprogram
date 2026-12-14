const config=require('../data/preference-config');
const interpreter=require('../logic/preference-interpreter');
// Per-page RAM only. Edits and exit invalidate the request; no storage, logs or per-keypress API calls.
function createClient({transport,settings=config.CLIENT,clock=Date.now}={}){
 const cache=new Map();let generation=0,active=null,closed=false;
 function cancel(){generation++;if(active){active.abort?.();active=null}}
 async function analyze(input,{enabled=true}={}){
  if(active)return {stale:true,reason:'already-pending'};
  const id=++generation,v=interpreter.validateText(input.description);
  const empty=reason=>({preference:interpreter.blank(),reason,stale:id!==generation||closed});
  if(closed||!settings.enabled||!enabled||!v.ok)return empty(!enabled?'local-only':v.reason||'disabled');
  const request={description:v.text,regions:input.regions.slice(),scene:input.scene,style:input.style,
   submitted:true,submissionVersion:settings.submissionVersion};
  const key=JSON.stringify(request);
  for(const [k,x]of cache)if(x.expires<=clock())cache.delete(k);
  if(cache.has(key))return {...cache.get(key).value,cached:true,stale:false};
  const start=clock();let timer,requestTask;
  try{
   if(settings.mode==='local'){
    requestTask={promise:Promise.resolve({preference:interpreter.interpretLocally(v.text)}),abort(){}};
   }else if(settings.mode==='mock'){
    requestTask={promise:Promise.resolve({preference:interpreter.mockInterpret(v.text)}),abort(){}};
   }else{
    const send=transport||((body,timeout)=>require('./tryon-client').requestPreference(body,timeout));
    requestTask=send(request,settings.timeoutMs);
   }
   active=requestTask;
   const r=await Promise.race([requestTask.promise,new Promise(resolve=>{
    timer=setTimeout(()=>{requestTask.abort?.();resolve({reason:'timeout',preference:interpreter.blank()})},settings.timeoutMs);
   })]);
   if(id!==generation||closed)return {stale:true};
   const p=interpreter.validatePreference(r?.preference);
   const value={preference:p,selection:interpreter.validateSelection(r?.preference?.selection),
    ambiguities:Array.isArray(r?.preference?.ambiguities)?r.preference.ambiguities.filter(x=>typeof x==='string').slice(0,3):[],reason:r?.reason||'',elapsedMs:Math.max(0,clock()-start),cached:!!r?.cached,stale:false};
   if(p.interpretationStatus!=='unavailable'){cache.set(key,{value,expires:clock()+settings.cacheMs});while(cache.size>settings.maxCache)cache.delete(cache.keys().next().value)}
   return value;
  }catch{return empty('network-unavailable')}
  finally{clearTimeout(timer);if(active===requestTask)active=null}
 }
 return {analyze,cancel,dispose(){cancel();closed=true;cache.clear()}};
}
module.exports={createClient};
