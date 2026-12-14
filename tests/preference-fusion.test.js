const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('../miniprogram/packageTryon3d/logic/recommendation-engine'),cfg=require('../miniprogram/packageTryon3d/data/recommendation-config');
const fusion=require('../miniprogram/packageTryon3d/logic/preference-fusion'),p=require('../miniprogram/packageTryon3d/logic/preference-interpreter');
const library=require('../miniprogram/packageTryon3d/logic/material-library');
const preference=(patch={})=>({...p.blank('confirmed','mock'),...patch});
for(const region of cfg.REGIONS)for(const scene of cfg.SCENES)for(const style of cfg.STYLES){
 test('V1 unchanged without interpreted text: '+[region.id,scene.id,style.id].join('/'),()=>{
  const input={regions:[region.id],scene:scene.id,style:style.id};
  const base=library.recommend(input);
  assert.deepEqual(library.recommend({...input,description:''}),base);
  assert.deepEqual(library.recommend({...input,preference:p.blank()}),base);
  assert.deepEqual(library.recommend({...input,preference:p.blank('uncertain')}),base);
  const enhanced=library.recommend({...input,preference:preference({visibilityPreference:'subtle',avoidEarPressure:true})});
  assert.deepEqual(enhanced,library.recommend({...input,preference:preference({visibilityPreference:'subtle',avoidEarPressure:true})}));
  const cats={},variants=new Set();for(const x of enhanced.items){
   assert.ok(x.score>=0&&x.score<=100);assert.equal(x.finalScore,x.score);assert.ok(x.preferenceAdjustment>=-18&&x.preferenceAdjustment<=18);
   assert.ok(x.scoreDetails.regionFit>=30);assert.equal(library.available(x),true);assert.ok(library.routeUrl(x));
   cats[x.categoryId]=(cats[x.categoryId]||0)+1;assert.ok(cats[x.categoryId]<=2);assert.equal(variants.has(x.variantGroupId),false);variants.add(x.variantGroupId);
  }
 });
}
test('V2 adjustment happens before ranking, is clamped and carries an audit trail',()=>{
 const item=library.get('baseball-dark');
 const p1=preference({primaryGoal:'coverage',visibilityPreference:'subtle',preferredColors:['black','dark']});
 const result=fusion.apply(item,p1,['forehead'],80);
 assert.equal(result.preferenceAdjustment,18);assert.equal(result.finalScore,98);assert.equal(result.baseScore,80);
 assert.equal(result.preferenceDetails.filter(x=>x.rule==='preferred-color').length,1);
 assert.equal(fusion.apply(item,p1,['eye'],80).preferenceDetails.some(x=>x.rule==='coverage'),false);
 const results=library.recommend({regions:['forehead'],scene:'daily',style:'natural',preference:p1});
 for(let i=1;i<results.ranked.length;i++)assert.ok(results.ranked[i-1].score>=results.ranked[i].score);
 assert.ok(results.ranked.some(x=>x.preferenceAdjustment!==0));
});
test('whole category exclusion requires confirmation; uncertain preferences never filter',()=>{
 const input={regions:['eye'],scene:'daily',style:'natural',all:true};
 const proposal=preference({excludedCategories:['C02']});
 assert.ok(library.recommend({...input,preference:proposal}).ranked.some(x=>x.categoryId==='C02'));
 const confirmed={...proposal,confirmedExclusions:['C02']};
 assert.equal(library.recommend({...input,preference:confirmed}).ranked.some(x=>x.categoryId==='C02'),false);
 assert.ok(library.recommend({...input,preference:{...confirmed,interpretationStatus:'uncertain'}}).ranked.some(x=>x.categoryId==='C02'));
});
test('multi-region semantic scoring preserves max-any-selected and validates missing scores',()=>{
 const result=library.recommend({regions:['forehead','temple'],scene:'daily',style:'natural',preference:preference({primaryGoal:'coverage'})});
 for(const x of result.ranked)assert.equal(x.scoreDetails.regionFit,Math.max(x.regionFit.forehead,x.regionFit.temple));
 const item={...library.get('baseball-dark'),regionFit:{},colorTags:null};
 const result2=engine.recommend({regions:['forehead'],preference:preference({primaryGoal:'coverage'})},[item],cfg.RULES,library.library.context);
 assert.equal(result2.items.length,0);
});
test('ear/head contact preferences are soft penalties, not guarantees of real wearing safety',()=>{
 const eye=library.get('jeeliz-rectangle'),hat=library.get('baseball-dark');
 assert.equal(fusion.adjust(eye,preference({avoidEarPressure:true}),['eye']).preferenceAdjustment,-10);
 assert.equal(fusion.adjust(hat,preference({avoidHeadPressure:true}),['forehead']).preferenceAdjustment,-10);
 assert.equal(fusion.adjust(eye,preference({avoidHeadPressure:true}),['eye']).preferenceAdjustment,0);
});

test('malformed future item attributes cannot crash scoring and explicit contact filtering needs confirmation',()=>{
 const item={...library.get('baseball-dark'),preferenceAttributes:{visibilityTags:'bad',contactTags:'bad'},coverageRegions:'bad'};
 assert.equal(Number.isFinite(fusion.apply(item,preference({primaryGoal:'coverage'}),['forehead'],70).finalScore),true);
 const p1=interpreterForContacts();
 const all={all:true,regions:['eye'],scene:'daily',style:'natural',preference:p1};
 assert.ok(library.recommend(all).ranked.some(x=>x.categoryId==='C02'));
 p1.confirmedExcludedContacts=['ear-contact'];
 assert.equal(library.recommend(all).ranked.some(x=>x.categoryId==='C02'),false);
 assert.ok(library.recommend(all).ranked.some(x=>x.categoryId==='C01'));
});
function interpreterForContacts(){return p.mockInterpret('不要有任何东西接触耳朵');}
