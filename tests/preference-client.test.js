const test=require('node:test'),assert=require('node:assert/strict');
const {createClient}=require('../miniprogram/packageTryon3d/services/preference-client');
const cfg=require('../miniprogram/packageTryon3d/data/preference-config'),p=require('../miniprogram/packageTryon3d/logic/preference-interpreter');
const input={description:'我喜欢黑色',regions:['eye'],scene:'daily',style:'natural'};
function client(transport,patch={}){return createClient({transport,settings:{...cfg.CLIENT,mode:'remote',...patch}})}
test('local-only, blank, oversized and identifiable input never requests JEV',async()=>{
 let calls=0;const c=client(()=>{calls++;return {promise:Promise.resolve({})}});
 for(const x of [{...input,description:''},{...input,description:'字'.repeat(201)},{...input,description:'身份证12345'}])await c.analyze(x);
 await c.analyze(input,{enabled:false});assert.equal(calls,0);c.dispose();
});
test('success is validated, cached within the page and repeated submit is deduplicated',async()=>{
 let resolve,calls=0;const c=client(()=>{calls++;return {promise:new Promise(r=>resolve=r),abort(){}}});
 const first=c.analyze(input);assert.equal((await c.analyze(input)).stale,true);assert.equal(calls,1);
 resolve({preference:p.mockInterpret(input.description)});assert.equal((await first).preference.interpretationStatus,'confirmed');
 assert.equal((await c.analyze(input)).cached,true);assert.equal(calls,1);c.dispose();
});
test('timeout, malformed response, thrown network error and missing server configuration degrade',async()=>{
 const slow=client(()=>({promise:new Promise(()=>{}),abort(){}}),{timeoutMs:10});
 assert.equal((await slow.analyze(input)).reason,'timeout');slow.dispose();
 const bad=client(()=>({promise:Promise.resolve({preference:{primaryGoal:'anything'}}),abort(){}}));
 assert.equal((await bad.analyze(input)).preference.interpretationStatus,'unavailable');bad.dispose();
 const offline=client(()=>{throw Error('offline')});assert.equal((await offline.analyze(input)).preference.interpretationStatus,'unavailable');offline.dispose();
 const missing=client(()=>({promise:Promise.resolve({reason:'not-configured'}),abort(){}}));
 assert.equal((await missing.analyze(input)).preference.interpretationStatus,'unavailable');missing.dispose();
});
test('editing and exiting invalidate previous responses; cache is bounded/temporary',async()=>{
 let resolve,aborted=0;const c=client(()=>({promise:new Promise(r=>resolve=r),abort(){aborted++}}));
 const old=c.analyze(input);c.cancel();resolve({preference:p.mockInterpret(input.description)});
 assert.equal((await old).stale,true);assert.equal(aborted,1);
 const late=c.analyze({...input,description:'我喜欢粉色'});c.dispose();resolve({preference:p.mockInterpret('我喜欢粉色')});assert.equal((await late).stale,true);
 let calls=0,now=0;const ttl=createClient({clock:()=>now,transport:()=>{calls++;return {promise:Promise.resolve({preference:p.mockInterpret(input.description)})}},settings:{...cfg.CLIENT,mode:'remote',maxCache:1,cacheMs:5}});
 await ttl.analyze(input);await ttl.analyze({...input,description:'我喜欢粉色'});await ttl.analyze(input);assert.equal(calls,3);now=10;await ttl.analyze(input);assert.equal(calls,4);ttl.dispose();
});
test('Mock is explicit and never invokes a real API',async()=>{
 let called=false;const c=client(()=>{called=true},{mode:'mock'});
 assert.equal((await c.analyze(input)).preference.source,'mock');assert.equal(called,false);c.dispose();
});

test('production local mode infers text choices and never calls the network transport',async()=>{
 let calls=0;const c=createClient({transport:()=>{calls++;throw Error('must never be called')}});
 const out=await c.analyze({...input,description:'希望遮住太阳穴，日常用，喜欢自然简单'});
 assert.equal(calls,0);assert.equal(out.preference.source,'local');
 assert.deepEqual(out.selection,{regions:['temple'],scene:'daily',style:'natural'});
 assert.equal(out.preference.modelVersion,'');c.dispose();
});
