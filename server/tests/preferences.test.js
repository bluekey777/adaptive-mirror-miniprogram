import test from 'node:test';
import assert from 'node:assert/strict';
import {buildApp} from '../src/app.js';
import {createJEVService,parseResponse,questions} from '../src/jev-service.js';
import cfg from '../../miniprogram/packageTryon3d/data/preference-config.js';
const input={description:'希望遮住太阳穴，喜欢自然造型，不希望有东西压着耳朵',regions:['temple'],scene:'daily',style:'natural',
 submitted:true,submissionVersion:cfg.CLIENT.submissionVersion};
const env={AI_PROVIDER:'mock',JEV_ENABLED:'true',JEV_PROVIDER:'typesafe',TYPESAFE_API_KEY:'fake-test-key',D37_ACCESS_TOKEN:'pilot',JEV_PRIVACY_APPROVED:'true'};
function choice(value,options,confidence=.9){return {type:'choice',choice:value,confidence,probabilities:Object.fromEntries(options.map(x=>[x,x===value?.91:.03]))}}
function response(patch={}){
 const answers={primaryGoal:choice('coverage',cfg.GOALS),visibilityPreference:choice('subtle',cfg.VISIBILITY),
 rejectFaceDecal:{type:'noul',noul:.01},avoidEarPressure:{type:'noul',noul:.97},
 avoidHeadPressure:{type:'noul',noul:.01},rejectExpressive:{type:'noul',noul:.01},...patch};
 return {model:'jev-1.13.0',answers,usage:{input_tokens:20,output_tokens:10}};
}
const http=body=>new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json'}});
async function setup(options={}){
 const app=await buildApp({env:{AI_PROVIDER:'mock',JEV_ENABLED:'true',JEV_PROVIDER:'mock',...options.env},
 demo:Buffer.from('synthetic-not-used'),result:Buffer.from('synthetic-not-used'),jevFetch:options.fetch});
 const session=await app.inject({method:'POST',url:'/v1/tryon/session',payload:{accessToken:'pilot'}});
 assert.equal(session.statusCode,200);
 return {app,headers:{Authorization:'Bearer '+session.json().token},post(payload=input){return app.inject({method:'POST',url:'/v1/recommendation/interpret',headers:this.headers,payload})}};
}
test('official request has one System One call, six independent typed questions and actual response model',async()=>{
 let calls=0;const service=createJEVService({env,fetchImpl:async(url,o)=>{
  calls++;assert.equal(url,'https://api.typesafe.ai/v1/systemone');assert.equal(o.headers.Authorization,'Bearer fake-test-key');
  const body=JSON.parse(o.body);assert.equal(body.model,'jev-latest');assert.equal(Object.keys(body.questions).length,6);
  assert.deepEqual(Object.keys(body.questions.primaryGoal.criteria),cfg.GOALS);
  assert.equal(body.questions.avoidEarPressure.type,'noul');assert.ok(body.questions.avoidEarPressure.criteria.false);
  assert.deepEqual(Object.keys(body.state),['regions','scene','style','description']);
  return http(response());
 }});
 const r=await service.interpret(input);assert.equal(calls,1);assert.equal(r.preference.primaryGoal,'coverage');assert.equal(r.preference.avoidEarPressure,true);
 assert.equal(r.preference.modelVersion,'jev-1.13.0');assert.equal(r.preference.source,'jev');assert.ok(!('description'in r.preference));
 await service.interpret(input);assert.equal(calls,1);service.close();
});
test('uncertain confidence/noul does not imply refusal; positive refusal still needs confirmation',()=>{
 const a=parseResponse(response({primaryGoal:choice('coverage',cfg.GOALS,.2),visibilityPreference:choice('subtle',cfg.VISIBILITY,.2),
  rejectFaceDecal:{type:'noul',noul:.5},avoidEarPressure:{type:'noul',noul:.5}}),'以前没用过贴饰');
 assert.equal(a.interpretationStatus,'uncertain');assert.equal(a.primaryGoal,'unspecified');assert.equal(a.avoidEarPressure,false);assert.deepEqual(a.excludedCategories,[]);
 const b=parseResponse(response({rejectFaceDecal:{type:'noul',noul:.99}}),'不喜欢贴脸的东西');
 assert.deepEqual(b.excludedCategories,['C06']);assert.deepEqual(b.confirmedExclusions,[]);
 const c=parseResponse(response(),'不要有任何东西接触耳朵');
 assert.deepEqual(c.excludedContacts,['ear-contact']);assert.deepEqual(c.confirmedExcludedContacts,[]);
});
test('invalid question types, probabilities, unknown enums and unknown model produce fallback',async()=>{
 const bad=[
 {...response(),model:'../../route'},response({primaryGoal:{...choice('coverage',cfg.GOALS),choice:'made-up'}}),
 response({primaryGoal:{...choice('coverage',cfg.GOALS),probabilities:{coverage:1}}}),
 response({avoidEarPressure:{type:'noul',noul:2}}),response({avoidEarPressure:{type:'score',score:1}})
 ];
 for(const body of bad){const service=createJEVService({env,fetchImpl:async()=>http(body)});const r=await service.interpret(input);assert.equal(r.preference.interpretationStatus,'unavailable');service.close()}
});
test('missing key, disabled service and non-submitted/sensitive descriptions make zero vendor calls',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;return http(response())};
 for(const e of [{...env,TYPESAFE_API_KEY:''},{...env,JEV_ENABLED:'false'},{...env,JEV_PRIVACY_APPROVED:'false'},{...env,D37_ACCESS_TOKEN:''}]){
  const service=createJEVService({env:e,fetchImpl});assert.equal((await service.interpret(input)).preference.interpretationStatus,'unavailable');service.close();
 }
 const s=createJEVService({env,fetchImpl});
 for(const i of [{...input,submitted:false},{...input,description:'字'.repeat(201)},{...input,description:'病历号1234'}])assert.equal((await s.interpret(i)).preference.interpretationStatus,'unavailable');
 assert.equal(calls,0);s.close();
});
test('bounded timeout/HTTP failure/oversized answer and concurrent dedup are handled without retries',async()=>{
 let aborted=false;const slow=createJEVService({env:{...env,JEV_TIMEOUT_MS:'20'},fetchImpl:async(_,o)=>{
 o.signal.addEventListener('abort',()=>aborted=true);return new Promise(()=>{});
 }});
 const r=await slow.interpret(input);assert.equal(r.reason,'timeout');assert.equal(aborted,true);slow.close();
 for(const fetchImpl of [async()=>new Response('',{status:429}),async()=>{throw Error('offline')},async()=>http({padding:'x'.repeat(40000)})]){
 const s=createJEVService({env,fetchImpl});assert.equal((await s.interpret(input)).preference.interpretationStatus,'unavailable');s.close();}
 let resolve,calls=0;const s=createJEVService({env,fetchImpl:()=>{calls++;return new Promise(r=>resolve=r)}});
 const first=s.interpret(input,'owner');const second=s.interpret(input,'owner');resolve(http(response()));await Promise.all([first,second]);assert.equal(calls,1);s.close();
});
test('server route reuses session auth, enforces small schemas and returns explicit Mock',async()=>{
 const ctx=await setup();try{
 const no=await ctx.app.inject({method:'POST',url:'/v1/recommendation/interpret',payload:input});assert.equal(no.statusCode,401);
 const good=await ctx.post();assert.equal(good.statusCode,200);assert.equal(good.json().preference.source,'mock');assert.equal(good.headers['cache-control'],'no-store');
 for(const patch of [{submitted:false},{regions:['fake']},{description:'字'.repeat(401)},{photo:'no'}]){
  assert.equal((await ctx.post({...input,...patch})).statusCode,400);
 }
 assert.equal((await ctx.post({...input,description:'字'.repeat(5000)})).statusCode,413);
 }finally{await ctx.app.close()}
});
test('owner rate limit is independent of photo routes and real JEV sessions require private credential',async()=>{
 const ctx=await setup({env:{JEV_RATE_PER_MINUTE:'1'}});try{
 assert.equal((await ctx.post()).statusCode,200);assert.equal((await ctx.post()).statusCode,429);
 assert.equal((await ctx.app.inject({url:'/v1/tryon/catalog',headers:ctx.headers})).statusCode,200);
 }finally{await ctx.app.close()}
 const live=await setup({env,fetch:async()=>http(response())});try{
 const no=await live.app.inject({method:'POST',url:'/v1/tryon/session',payload:{}});assert.equal(no.statusCode,401);
 assert.equal((await live.post()).json().preference.source,'jev');
 }finally{await live.app.close()}
});
test('mock/real semantic failures leave the existing photo catalog and health functional',async()=>{
 const ctx=await setup({env:{...env,TYPESAFE_API_KEY:''},fetch:()=>{throw Error('must not call')}});
 try{assert.equal((await ctx.post()).json().preference.interpretationStatus,'unavailable');
 assert.equal((await ctx.app.inject({url:'/health'})).statusCode,200);
 assert.equal((await ctx.app.inject({url:'/v1/tryon/catalog',headers:ctx.headers})).statusCode,200);
 }finally{await ctx.app.close()}
});
