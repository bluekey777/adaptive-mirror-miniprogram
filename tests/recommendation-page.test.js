const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');
const materials=require('../miniprogram/packageTryon3d/logic/patient-materials'),patientPath=require('../miniprogram/lib/patient-path');
function page(storage={}){
 const file=path.join(__dirname,'../miniprogram/packageTryon3d/pages/home/home.js'),urls=[],toasts=[];let definition;
 const api={getStorageSync:k=>storage[k],setStorageSync:(k,v)=>storage[k]=v,setNavigationBarColor(){},showToast:o=>toasts.push(o.title),navigateTo:o=>urls.push(o.url),redirectTo:o=>urls.push(o.url)};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:createRequire(file),Page:d=>definition=d,wx:api});
 const p={...definition,data:structuredClone(definition.data),setData(v){Object.assign(this.data,v)}};
 return {p,urls,toasts,storage};
}
test('normal unified browse routes AR and local-photo items directly with rapid-tap protection',()=>{
 const {p,urls}=page();p.onLoad({step:'browse'});p.paintCards(true);
 p.pickMaterial({currentTarget:{dataset:{id:'baseball-dark'}}});assert.equal(urls[0],'/packageTryon3d/pages/live-ar/live-ar?model=baseball-dark');
 p.enterSelected();assert.equal(urls.length,1);
 p.onShow();p.pickMaterial({currentTarget:{dataset:{id:'short-crop'}}});assert.equal(urls[1],'/pages/photo/photo?style=short-crop');
 assert.equal(p.data.step,'browse');assert.equal(p.data.photoSheet,false);
 p.onShow();p.pickMaterial({currentTarget:{dataset:{id:'planned-C06-S01'}}});p.enterSelected();assert.equal(urls.length,2);
 p.onUnload();
});
test('return/reentry restores canonical material selection and browse-all state from the same intake key',()=>{
 const storage={[patientPath.INTAKE_KEY]:{regions:['forehead','bad','forehead'],scene:'daily',style:'natural',materialId:'cap-baseball',browseAll:true}};
 const {p}=page(storage);p.onLoad({step:'browse'});
 assert.deepEqual(Array.from(p.data.regionIds),['forehead']);assert.equal(p.data.selectedId,'baseball-dark');assert.equal(p.data.showAll,true);
 p.saveIntake();assert.equal(storage[patientPath.INTAKE_KEY].materialId,'baseball-dark');
 const second=page(storage).p;second.onLoad({step:'browse'});assert.equal(second.data.selectedId,'baseball-dark');assert.equal(second.data.showAll,true);
 p.onUnload();second.onUnload();
});
test('unchanged choices reuse a page cache while new preferences invalidate recommendations',()=>{
 const {p}=page();p.onLoad({});
 p.data.regionIds=['eye'];p.data.scene='work';p.data.style='natural';p.paintCards(false);
 const first=p._recommendation;
 p.paintCards(false);assert.equal(p._recommendation,first);
 p.chooseStyle({currentTarget:{dataset:{id:'bold'}}});p.paintCards(false);assert.notEqual(p._recommendation,first);
 p.chooseStyle({currentTarget:{dataset:{id:'unknown'}}});assert.equal(p.data.style,'bold');
 p.toggleRegion({currentTarget:{dataset:{id:'side'}}});p.paintCards(false);
 assert.deepEqual(Array.from(p.data.regionIds),['eye','side']);
 p.onUnload();
});
test('empty neck recommendations stay usable and planned buttons are disabled outside the scored list',()=>{
 const {p}=page();p.onLoad({});
 p.data.regionIds=['neck'];p.data.scene='work';p.data.style='neat';p.paintCards(false);
 assert.equal(p.data.cards.length,0);assert.ok(p.data.recommendationNotices.length);
 p.toggleAll();assert.ok(p.data.cards.length>0);assert.ok(p.data.cards.every(x=>x.assetStatus==='ready'));
 p.togglePlanned();assert.equal(p.data.plannedOpen,true);assert.ok(p.data.plannedMaterials.length);
 const w=fs.readFileSync(path.join(__dirname,'../miniprogram/packageTryon3d/pages/home/home.wxml'),'utf8');
 assert.match(w,/disabled="\{\{true\}\}"/);assert.doesNotMatch(w,/item\.score|匹配分|外观评分/);
 p.onUnload();
});

test('browse-all exposes stable category buttons and each filter contains every ready item of that category',()=>{
 const {p}=page();p.onLoad({step:'browse'});p.paintCards(true);
 assert.equal(p.data.browseCategoryId,'all');assert.ok(p.data.browseCategories.some(x=>x.id==='C01'));assert.ok(p.data.browseCategories.some(x=>x.id==='C02'));
 const allIds=p.data.cards.map(x=>x.id);
 p.chooseBrowseCategory({currentTarget:{dataset:{id:'C01'}}});
 assert.ok(p.data.cards.length>2);assert.ok(p.data.cards.every(x=>x.categoryId==='C01'));
 assert.deepEqual(p.data.cards.map(x=>x.id).sort(),allIds.filter(id=>materials.getMaterial(id).categoryId==='C01').sort());
 p.chooseBrowseCategory({currentTarget:{dataset:{id:'C02'}}});assert.equal(p.data.cards.length,8);  /* 5 款眼镜 + 3 个颜色变体 */assert.ok(p.data.cards.every(x=>x.categoryId==='C02'));
 const cached=p._recommendation;p.chooseBrowseCategory({currentTarget:{dataset:{id:'C03'}}});assert.equal(p._recommendation,cached);
 p.chooseBrowseCategory({currentTarget:{dataset:{id:'invalid'}}});assert.equal(p.data.browseCategoryId,'C03');p.onUnload();
});
test('category browse keeps its filter on reentry and never injects a selected item from another category',()=>{
 const storage={[patientPath.INTAKE_KEY]:{regions:['eye'],scene:'daily',style:'natural',browseAll:true,browseCategoryId:'C01',materialId:'jeeliz-rectangle'}};
 const {p}=page(storage);p.onLoad({step:'browse'});assert.equal(p.data.browseCategoryId,'C01');assert.ok(p.data.cards.every(x=>x.categoryId==='C01'));assert.equal(p.data.selectedId,'');
 p.saveIntake();const next=page(storage).p;next.onLoad({step:'browse'});assert.equal(next.data.browseCategoryId,'C01');
 p.onUnload();next.onUnload();
});
test('planned-only categories show an empty state and matching disabled future items without creating routes',()=>{
 const {p,urls}=page();p.onLoad({step:'browse'});p.paintCards(true);p.chooseBrowseCategory({currentTarget:{dataset:{id:'C06'}}});
 assert.equal(p.data.cards.length,0);assert.ok(p.data.browseEmptyText);assert.equal(p.data.plannedOpen,true);
 assert.ok(p.data.plannedMaterials.length>0);assert.ok(p.data.plannedMaterials.every(x=>x.categoryId==='C06'));
 p.pickMaterial({currentTarget:{dataset:{id:'planned-C06-S01'}}});assert.equal(urls.length,0);
 p.toggleAll();assert.equal(p.data.showAll,false);assert.equal(p.data.browseCategoryId,'all');p.onUnload();
});
test('failed thumbnail loads fall back visually while the existing try-on route stays usable',()=>{
 const {p,urls}=page();p.onLoad({step:'browse'});p.paintCards(true);
 const card=p.data.cards.find(x=>x.id==='baseball-dark');assert.ok(card.thumbnail);
 p.onThumbnailError({currentTarget:{dataset:{id:card.id,src:card.thumbnail}}});
 assert.equal(p.data.cards.find(x=>x.id===card.id).thumbnailFailed,true);
 p.pickMaterial({currentTarget:{dataset:{id:card.id}}});assert.equal(urls[0],'/packageTryon3d/pages/live-ar/live-ar?model=baseball-dark');p.onUnload();
});
