// Development-only synthetic validation; never invokes a real JEV endpoint.
const fs=require('node:fs'),path=require('node:path'),{performance}=require('node:perf_hooks');
const cfg=require('../miniprogram/packageTryon3d/data/recommendation-config');
const library=require('../miniprogram/packageTryon3d/logic/material-library');
const interpreter=require('../miniprogram/packageTryon3d/logic/preference-interpreter');
const engine=require('../miniprogram/packageTryon3d/logic/recommendation-engine');
const cases=require('../tests/fixtures/preference-zh-cases');
const assert=require('node:assert/strict');
let combinations=0;
for(const region of cfg.REGIONS)for(const scene of cfg.SCENES)for(const style of cfg.STYLES){
 const input={regions:[region.id],scene:scene.id,style:style.id},original=library.recommend(input);
 assert.deepEqual(library.recommend({...input,description:'',preference:interpreter.blank()}),original);combinations++;
}
let chinesePassed=0,localPassed=0;
for(const c of cases){
 const p=interpreter.mockInterpret(c.text);
 for(const [k,v]of Object.entries(c.expected))assert.deepEqual(p[k],v);
 if(c.conflict)assert.deepEqual(interpreter.conflicts(c.text,{regions:c.regions,style:'natural'}).regions,c.conflict);
 if(c.safety)assert.equal(interpreter.localEvidence(c.text).safety,true);
 chinesePassed++;
 const local=interpreter.interpretLocally(c.text);
 for(const [k,v]of Object.entries(c.expected))assert.deepEqual(local[k],v);
 assert.equal(local.source,'local');localPassed++;
}
const ready=library.library.items.filter(library.available),input={regions:['forehead','temple'],scene:'daily',style:'natural'};
const preference={...interpreter.mockInterpret('希望遮住太阳穴，喜欢自然简单的浅色饰品，不希望压着耳朵'),confirmedExclusions:[]};
function benchmark(items,semantic){
 const durations=[],params={...input,...(semantic?{preference}:{})};
 for(let i=0;i<5;i++)engine.recommend(params,items,cfg.RULES,library.library.context);
 for(let i=0;i<50;i++){const start=performance.now();engine.recommend(params,items,cfg.RULES,library.library.context);durations.push(performance.now()-start)}
 durations.sort((a,b)=>a-b);const round=n=>Math.round(n*1000)/1000;
 return {medianMs:round(durations[25]),p95Ms:round(durations[47]),runs:50};
}
const synthetic=Array.from({length:1000},(_,i)=>({...ready[i%ready.length],id:'bench-'+i,variantGroupId:'bench-'+i}));
const localTimings=[];
for(let i=0;i<100;i++){const start=performance.now();interpreter.interpretLocally('希望遮住右边太阳穴，日常用，喜欢自然简单的浅色饰品，不希望有东西压着耳朵');localTimings.push(performance.now()-start)}
localTimings.sort((a,b)=>a-b);
const report={requirementPaths:['structured','local-text'],localChinese:{tested:cases.length,passed:localPassed},
 localInterpretation:{runs:100,medianMs:Math.round(localTimings[50]*1000)/1000,p95Ms:Math.round(localTimings[95]*1000)/1000},
 engine:'preference-v2.0.0',libraryVersion:cfg.LIBRARY_VERSION,baseCombinations:{tested:combinations,passed:combinations},
 chinese:{mode:'local-rules/mock',tested:cases.length,passed:chinesePassed,realJEVAccuracy:null},
 ready:ready.length,modes:Object.fromEntries(['LIVE_AR','PHOTO_TRYON','FACE_DECAL'].map(x=>[x,ready.filter(i=>i.renderMode===x).length])),
 performance:{currentCatalogV1:benchmark(ready,false),currentCatalogV2:benchmark(ready,true),
 synthetic1000V1:benchmark(synthetic,false),synthetic1000V2:benchmark(synthetic,true)},
 realJEVIntegration:'not-executed',deviceValidation:'not-executed',notice:'Synthetic Mock labels and stub HTTP responses do not establish Chinese JEV accuracy or real-device try-on quality.'};
const out=path.join(__dirname,'../docs/recommendation-v2/validation-report.json');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
