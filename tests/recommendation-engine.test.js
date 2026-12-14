const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('../miniprogram/packageTryon3d/logic/recommendation-engine');
const config={version:'test-v1',weights:{region:.55,scene:.25,style:.20},regionThreshold:30,limit:4,maxPerCategory:2,
 regions:[{id:'a',name:'A区'},{id:'b',name:'B区'}],scenes:[{id:'s',name:'场景'}],styles:[{id:'t',name:'风格'}]};
const context={modes:['LIVE_AR','PHOTO_TRYON'],resources:['/a.glb','/b.png']};
function item(id,patch={}){return Object.assign({id,name:id,categoryId:'C01',subtype:'cap',variantGroupId:id,assetPath:'/a.glb',assetType:'GLB',assetStatus:'ready',renderMode:'LIVE_AR',regionFit:{a:80,b:0},sceneFit:{s:60},styleFit:{t:40},effectType:'direct-cover',schemaVersion:1,routeAvailable:true},patch)}
test('weighted score and all dimension details are correct and bounded',()=>{
 const r=engine.recommend({regions:['a'],scene:'s',style:'t'},[item('a')],config,context);
 assert.equal(r.items[0].score,67);assert.equal(r.items[0].scoreDetails.regionFit,80);
 assert.equal(r.items[0].scoreDetails.sceneFit,60);assert.equal(r.items[0].scoreDetails.styleFit,40);
 assert.equal(r.complete,true);
});
test('multi-region selection preserves any-selected semantics and stable id ordering',()=>{
 const items=[item('z'),item('a')],input={regions:['b','a','a'],scene:'s',style:'t'};
 const r=engine.recommend(input,items,config,context);assert.deepEqual(r.items.map(x=>x.id),['a','z']);
 assert.deepEqual(engine.recommend({...input,regions:['a','b']},items.slice().reverse(),config,context).items,r.items);
 assert.equal(r.items[0].scoreDetails.regionFit,80);
});
test('formal eligibility excludes missing resources, unfinished assets, unsupported modes and duplicate ids',()=>{
 const records=[item('good'),item('planned',{assetStatus:'planned'}),item('disabled',{assetStatus:'disabled'}),
 item('missing',{assetPath:'/missing.glb'}),item('decal',{renderMode:'FACE_DECAL'}),item('route',{routeAvailable:false}),item('dup'),item('dup')];
 const r=engine.recommend({regions:['a'],scene:'s',style:'t'},records,config,context);
 assert.deepEqual(r.items.map(x=>x.id),['good']);
 const simulation=engine.recommend({regions:['a'],scene:'s',style:'t'},records,config,{...context,simulate:true});
 assert.ok(simulation.ranked.some(x=>x.id==='planned'&&!x.tryOn));assert.ok(!simulation.ranked.some(x=>x.id==='disabled'));
});
test('threshold, category and variant limits never fill with unrelated candidates',()=>{
 const r=engine.recommend({regions:['a'],scene:'s',style:'t'},[
 item('a'),item('b',{variantGroupId:'a'}),item('c'),item('d'),item('e',{categoryId:'C02'}),
 item('f',{categoryId:'C03',effectType:'visual-decoration'}),item('bad',{regionFit:{a:29,b:0}})
 ],config,context);
 assert.equal(r.items.length,4);assert.equal(r.items.filter(x=>x.categoryId==='C01').length,2);
 assert.equal(new Set(r.items.map(x=>x.variantGroupId)).size,4);
 assert.ok(!r.ranked.some(x=>x.id==='bad'));
 assert.equal(engine.recommend({regions:['b'],scene:'s',style:'t'},[item('a')],config,context).items.length,0);
});
test('inheritance resolves every score; invalid fields and weights never produce NaN',()=>{
 const resolved=engine.resolveItem({id:'a',name:'A',categoryId:'C01',subtype:'cap',styleFit:{t:90}},
 {C01:{regionFit:{a:70},sceneFit:{s:20}}},{cap:{sceneFit:{s:60}}},config);
 assert.deepEqual(resolved.regionFit,{a:70,b:0});assert.equal(resolved.sceneFit.s,60);assert.equal(resolved.styleFit.t,90);
 assert.throws(()=>engine.validateConfig({...config,weights:{region:.5,scene:.25,style:.2}}));
 const bad=engine.recommend({},[item('x',{regionFit:{a:NaN}})],config,context);
 assert.ok(bad.items.every(x=>Number.isFinite(x.score)));
 assert.equal(engine.recommend({},[item('x')],{...config,weights:{region:2,scene:1,style:1}},context).items.length,0);
});
test('partial input stays usable, marks missing choices, and does not invent personal reasons',()=>{
 const r=engine.recommend({},[item('x')],config,context);
 assert.equal(r.complete,false);assert.equal(r.items.length,1);assert.ok(r.notices.length);
 assert.ok(!r.items[0].reason.includes('A区'));
});

test('malformed availability context or asset requirements never create a broken route',()=>{
 assert.equal(engine.recommend({},[item('x')],config,null).items.length,0);
 assert.equal(engine.recommend({},[item('x')],config,{modes:'LIVE_AR',resources:null}).items.length,0);
 assert.equal(engine.recommend({},[item('x',{requiredAssets:'bad'})],config,context).items.length,0);
});
