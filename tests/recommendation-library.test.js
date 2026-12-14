const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const engine=require('../miniprogram/packageTryon3d/logic/recommendation-engine'),library=require('../miniprogram/packageTryon3d/logic/material-library'),
 cfg=require('../miniprogram/packageTryon3d/data/recommendation-config'),materials=require('../miniprogram/packageTryon3d/logic/patient-materials');
const root=path.resolve(__dirname,'..');
test('existing six regions, four scenes and four style names and order remain exact',()=>{
 assert.deepEqual(materials.REGIONS.map(x=>[x.id,x.name]),[['forehead','额头'],['temple','太阳穴'],['eye','眼周'],['side','侧脸'],['jaw','下颌'],['neck','颈部']]);
 assert.deepEqual(materials.SCENES.map(x=>[x.id,x.name]),[['daily','日常生活'],['work','工作通勤'],['social','朋友聚会'],['leisure','外出休闲']]);
 assert.deepEqual(materials.STYLES.map(x=>[x.id,x.name]),[['natural','自然简约'],['neat','清爽利落'],['bold','柔和优雅'],['easy','休闲轻松']]);
});
for(const region of cfg.REGIONS)for(const scene of cfg.SCENES)for(const style of cfg.STYLES){
 test('V1 combination '+region.id+'/'+scene.id+'/'+style.id,()=>{
  const input={regions:[region.id],scene:scene.id,style:style.id},r=library.recommend(input);
  assert.equal(r.complete,true);assert.ok(r.items.length<=4);
  assert.deepEqual(library.recommend(input),r);
  const cats={},variants=new Set();
  for(const x of r.items){
   assert.equal(x.assetStatus,'ready');assert.equal(x.tryOn,true);assert.ok(library.routeUrl(x));
   assert.ok(x.scoreDetails.regionFit>=30);assert.equal(Number(x.score.toFixed(2)),x.score);
   assert.equal(x.score,Math.round((.55*x.scoreDetails.regionFit+.25*x.scoreDetails.sceneFit+.2*x.scoreDetails.styleFit+Number.EPSILON)*100)/100);
   cats[x.categoryId]=(cats[x.categoryId]||0)+1;assert.ok(cats[x.categoryId]<=2);assert.ok(!variants.has(x.variantGroupId));variants.add(x.variantGroupId);
  }
  for(let i=1;i<r.items.length;i++)assert.ok(r.items[i-1].score>=r.items[i].score);
  if(region.id==='neck'){assert.equal(r.items.length,0);assert.ok(r.notices.length);}
 });
}
test('all 63 nonempty multi-region subsets preserve maximum-of-selected semantics across 16 preferences',()=>{
 let combinations=0;
 for(let mask=1;mask<64;mask++){
  const regions=cfg.REGIONS.filter((x,i)=>mask&(1<<i)).map(x=>x.id);
  for(const scene of cfg.SCENES)for(const style of cfg.STYLES){
   const input={regions,scene:scene.id,style:style.id},r=library.recommend(input);
   assert.deepEqual(library.recommend({...input,regions:regions.slice().reverse().concat(regions[0])}),r);
   for(const x of r.ranked)assert.equal(x.scoreDetails.regionFit,Math.max(...regions.map(id=>x.regionFit[id])));
   combinations++;
  }
 }
 assert.equal(combinations,1008);
});
test('resource snapshot is current; 19 AR and 9 actual PNG photo items have real routes',()=>{
 const manifest=require('../miniprogram/packageTryon3d/data/recommendation-resources');
 const snapshot=require('../tools/recommendation-report').inventory();assert.deepEqual(snapshot,manifest);
 const ready=library.library.items.filter(x=>library.available(x));
 assert.ok(ready.filter(x=>x.renderMode==='LIVE_AR').length>=19);assert.ok(ready.filter(x=>x.renderMode==='PHOTO_TRYON').length>=9);
 for(const id of ['baseball-dark','jeeliz-rectangle','khronos-metal','rose-gold-round','charcoal-flat','black-bold',...Object.keys(cfg.ITEM_OVERRIDES).filter(id=>cfg.ITEM_OVERRIDES[id].assetStatus==='ready')])assert.ok(ready.some(x=>x.id===id),'known ready item: '+id);
 for(const x of ready){
  assert.equal(x.validationErrors.length,0);
  assert.ok(fs.existsSync(path.join(root,'miniprogram',x.assetPath)));
  for(const p of x.requiredAssets||[])assert.ok(fs.existsSync(path.join(root,'miniprogram',p)));
 }
 const types=new Set(library.library.items.map(x=>x.categoryId));for(let i=1;i<=9;i++)assert.ok(types.has('C0'+i));
});
test('future records join through source metadata without changing the scorer; incomplete model contracts stay unavailable',()=>{
 const catalog=require('../miniprogram/packageTryon3d/data/catalog'),base=catalog.get('baseball-dark');
 const future={...base,id:'future-cap-test',name:'未来帽',recommendation:{categoryId:'C01',subtype:'C01-S01',assetStatus:'ready',colorTags:['灰']}};
 catalog.ITEMS.push(future);
 try{
  const next=library.createLibrary();assert.ok(next.items.some(x=>x.id===future.id&&engine.usable(x,next.context)));
  assert.ok(engine.recommend({regions:['forehead'],scene:'daily',style:'neat'},next.items,cfg.RULES,next.context).ranked.some(x=>x.id===future.id));
  future.normalizationProfile={scale:NaN};assert.equal(library.createLibrary().items.find(x=>x.id===future.id).routeAvailable,false);
 }finally{catalog.ITEMS.pop()}
});
test('every current and future item has the full three-dimensional integer score schema',()=>{
 const ids=new Set();
 for(const x of library.library.items){
  assert.ok(!ids.has(x.id));ids.add(x.id);
  assert.equal(x.schemaVersion,1);assert.ok(x.name&&x.categoryId&&x.subtype&&x.variantGroupId);
  for(const [field,list] of [['regionFit',cfg.REGIONS],['sceneFit',cfg.SCENES],['styleFit',cfg.STYLES]]){
   assert.deepEqual(Object.keys(x[field]),list.map(x=>x.id));
   for(const value of Object.values(x[field]))assert.ok(Number.isInteger(value)&&value>=0&&value<=100);
  }
  if(x.assetStatus!=='ready')assert.equal(library.routeUrl(x),'');
 }
 assert.ok(materials.plannedItems().every(x=>x.assetStatus==='planned'&&!x.tryOn));
});
test('recommendation never runs in any AR frame renderer, and preview routes remain actual project modules',()=>{
 const mini=path.join(root,'miniprogram/packageTryon3d');
 for(const dir of ['components','lib/native-eyewear','lib/native-headwear']){
  for(const relative of fs.readdirSync(path.join(mini,dir),{recursive:true})){
   const file=path.join(mini,dir,relative);
   if(!file.endsWith('.js')||!fs.statSync(file).isFile())continue;
   assert.doesNotMatch(fs.readFileSync(file,'utf8'),/recommendation-engine|material-library|recommendDetailed/);
  }
 }
 const photo=fs.readFileSync(path.join(root,'miniprogram/pages/photo/photo.js'),'utf8');assert.match(photo,/loadFringe/);assert.match(photo,/getPhotoSession/);
 const live=fs.readFileSync(path.join(mini,'pages/live-ar/live-ar.js'),'utf8');assert.doesNotMatch(live,/recommendDetailed|materials\.recommend/);
});
