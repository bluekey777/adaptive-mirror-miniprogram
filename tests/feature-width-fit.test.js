const test=require('node:test'),assert=require('node:assert/strict');
const auto=require('../miniprogram/packageTryon3d/lib/auto-personal-fit');
const recipe={modelId:'eye-test',family:'eyewear',feature:'eyeOuter',designWearSpan:2,coverageRatio:1.65,revision:'asset-v1'};
test('feature proposal derives width from a comparable design span and preserves height, depth and item scale',()=>{
 const current={width:1,height:.94,depth:1.08},sample={ok:true,features:{eyeOuter:1.28,upperSide:2},distanceVerified:true};
 const proposal=auto.proposeFeature(sample,recipe,{scale:1.05},current);
 assert.equal(proposal.ok,true);assert.equal(proposal.profile.width,1.006);assert.equal(proposal.profile.height,.94);assert.equal(proposal.profile.depth,1.08);
 assert.equal(proposal.itemScale,1.05);
 assert.deepEqual(auto.proposeFeature(sample,recipe,{scale:1.05},proposal.profile).profile,proposal.profile);
});
test('feature proposals reject unverified distance, oversized targets and invalid design metadata without clamping',()=>{
 const sample={ok:true,features:{eyeOuter:1.28,upperSide:2},distanceVerified:true};
 assert.equal(auto.proposeFeature({...sample,distanceVerified:false},recipe,{scale:1},{width:1}).ok,false);
 assert.equal(auto.proposeFeature({...sample,features:{eyeOuter:2}},recipe,{scale:1},{width:1}).ok,false);
 assert.equal(auto.proposeFeature(sample,{...recipe,designWearSpan:0},{scale:1},{width:1}).ok,false);
});
test('near/far comparison rejects systematic distance bias despite perfectly stable windows',()=>{
 const near={ok:true,features:{eyeOuter:1.2,upperSide:2},projectedWidth:.6,cv:{eyeOuter:0,upperSide:0}};
 const far={ok:true,features:{eyeOuter:1.26,upperSide:2.1},projectedWidth:.45,cv:{eyeOuter:0,upperSide:0}};
 assert.equal(auto.combineDistances(near,far).ok,false);
 assert.equal(auto.combineDistances(near,{...far,features:{eyeOuter:1.21,upperSide:2.01}}).ok,true);
 assert.equal(auto.combineDistances(near,{...near,projectedWidth:.58}).ok,false);
});

test('feature windows reject motion and missing landmarks, and do not estimate head height',()=>{
 const stable=Array.from({length:20},()=>({ok:true,features:{eyeOuter:1.2,upperSide:2},projectedWidth:.6}));
 assert.equal(auto.summarizeFeatures(stable).ok,true);
 assert.equal(auto.summarizeFeatures(stable.slice(1)).ok,false);
 assert.equal(auto.summarizeFeatures(stable.map((f,i)=>({...f,features:{...f.features,eyeOuter:i%2?1:1.4}}))).ok,false);
 const result=auto.summarizeFeatures(stable);assert.equal(result.height,undefined);assert.equal(result.depth,undefined);
});
test('reference fallback uses feature-compatible confirmed wear spans and stays width-only',()=>{
 const sample={ok:true,distanceVerified:true,features:{eyeOuter:1.26,upperSide:2.1}};
 const ref={basis:auto.featureConfig.BASIS,family:'eyewear',feature:'eyeOuter',featureSpan:1.2,wearSpan:2,designWearSpan:2};
 const p=auto.proposeFeature(sample,recipe,{scale:1},{width:1,height:.96,depth:1.04},ref);
 assert.equal(p.ok,true);assert.deepEqual(p.profile,{width:1.05,height:.96,depth:1.04});
 assert.equal(auto.proposeFeature(sample,recipe,{scale:1},{width:1},{...ref,feature:'upperSide'}).ok,false);
});
test('feature persistence excludes images, raw points, projection markers and old coordinate versions',()=>{
 const data={},api={getStorageSync:k=>data[k],setStorageSync:(k,v)=>data[k]=v},store=auto.createFeatureStore(api);
 const state={...auto.emptyFeatureState(),device:'test',pointMapConfirmed:true,sample:{ok:true,distanceVerified:true,features:{eyeOuter:1.2,upperSide:2}},
  items:{'eye-test':{family:'eyewear',width:1.05,itemScale:1,revision:'v1',source:'feature-auto'}},photo:'private',rawPoints:['private'],markers:['private']};
 assert.equal(store.save(state),true);assert.equal(JSON.stringify(data).includes('private'),false);
 assert.equal(store.read().items['eye-test'].width,1.05);
 data[auto.FEATURE_KEY].basis='older-coordinate-hypothesis';assert.equal(Object.keys(store.read().items).length,0);
 const blocked=auto.featureState({...state,items:JSON.parse('{"__proto__":{"family":"eyewear","width":1,"itemScale":1,"revision":"v1"}}')});
 assert.equal(Object.keys(blocked.items).length,0);assert.equal({}.width,undefined);
});
test('source asset recipes expose 15 measurable spans without treating scarf openings or earmuffs as hat mouths',()=>{
 const catalog=require('../miniprogram/packageTryon3d/data/catalog'),cfg=auto.featureConfig;
 assert.ok(cfg.recipe(catalog.get('jeeliz-rectangle')));
 assert.ok(cfg.recipe(catalog.get('baseball-dark')));
 assert.equal(cfg.recipe(catalog.get('rose-earmuffs')),null);assert.equal(cfg.recipe(catalog.get('straw-navy-bow')),null);
 assert.equal(cfg.recipe({...catalog.get('baseball-dark'),assetRevision:'changed'}),null);
 const a=auto.proposeFeature({ok:true,distanceVerified:true,features:{eyeOuter:1.2,upperSide:2}},cfg.recipe(catalog.get('jeeliz-rectangle')),{scale:1},{width:1});
 assert.equal(a.profile.width,.995);
});

test('confirmed 112 percent reference replays itself after person reset and compensates current overall scale',()=>{
 const r=auto.featureConfig.RECIPES['jeeliz-rectangle'],sample={ok:true,distanceVerified:true,features:{eyeOuter:1.247755765914917,upperSide:1.915998786687851}};
 const ref={basis:auto.featureConfig.BASIS,family:'eyewear',feature:'eyeOuter',featureSpan:1.247755765914917,wearSpan:2.2292088000000003,designWearSpan:1.990365};
 const p=auto.proposeFeature(sample,r,{scale:1},{width:1,height:.94,depth:.99},ref);
 assert.equal(p.ok,true);assert.deepEqual(p.profile,{width:1.12,height:.94,depth:.99});
 assert.deepEqual(auto.proposeFeature(sample,r,{scale:1},p.profile,ref).profile,p.profile);
 assert.equal(auto.proposeFeature(sample,r,{scale:1.05},{width:1},ref).profile.width,1.067);
 assert.equal(auto.proposeFeature({...sample,features:{...sample.features,eyeOuter:1.3725313425064087}},r,{scale:1},{width:1},ref).profile.width,1.232);
});
test('reference migration keeps relative change and manual limits while template proposals keep their narrower guard',()=>{
 const sample={ok:true,distanceVerified:true,features:{eyeOuter:1.26,upperSide:2}},ref={basis:auto.featureConfig.BASIS,family:'eyewear',feature:'eyeOuter',featureSpan:1.2,wearSpan:2.3,designWearSpan:2};
 assert.equal(auto.proposeFeature(sample,recipe,{scale:1},{width:1},ref).profile.width,1.208);
 assert.equal(auto.proposeFeature({...sample,features:{eyeOuter:1.332,upperSide:2}},recipe,{scale:1},{width:1},ref).ok,false);
 assert.equal(auto.proposeFeature({...sample,features:{eyeOuter:1.308,upperSide:2}},recipe,{scale:1},{width:1},ref).ok,false);
 assert.equal(auto.proposeFeature(sample,recipe,{scale:.8},{width:1},ref).ok,false);
 assert.equal(auto.proposeFeature({ok:true,distanceVerified:true,features:{eyeOuter:1.4,upperSide:2}},recipe,{scale:1},{width:1}).ok,false);
});
