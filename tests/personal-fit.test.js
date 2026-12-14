const test=require('node:test'),assert=require('node:assert/strict');
const personal=require('../miniprogram/packageTryon3d/lib/personal-fit');
test('personal dimensions default to identity and stay bounded without absorbing extra data',()=>{
 assert.deepEqual(personal.scale(),[1,1,1]);
 assert.deepEqual(personal.scale({width:1.1,height:.9,depth:1.02}),[1.1,.9,1.02]);
 assert.deepEqual(personal.clean({width:10,height:-3,depth:NaN,photo:'private'}),{width:1.25,height:.75,depth:1});
 assert.deepEqual(personal.clean({width:'1.1',height:null}),{width:1,height:1,depth:1});
});
test('confirmed personal settings survive reopening and cannot overwrite legacy item calibration',()=>{
 const data={'legacy-item-fit':{scale:1.1,x:.1}},api={getStorageSync:k=>data[k],setStorageSync:(k,v)=>data[k]=v};
 const store=personal.createStore(api);assert.deepEqual(store.read(),personal.profiles());
 assert.equal(store.save({eyewear:{width:1.06,photo:'private'},headwear:{depth:1.12}}),true);
 const reopened=personal.createStore(api).read();assert.equal(reopened.eyewear.width,1.06);assert.equal(reopened.headwear.depth,1.12);
 assert.equal(JSON.stringify(data).includes('private'),false);assert.deepEqual(data['legacy-item-fit'],{scale:1.1,x:.1});
 data[personal.KEY].version=999;assert.deepEqual(store.read(),personal.profiles());
 assert.equal(personal.createStore({getStorageSync(){throw Error('read')},setStorageSync(){throw Error('write')}}).save({}),false);
});

const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');
function personalPage(){
 const data={};let d;const file=path.join(__dirname,'../miniprogram/packageTryon3d/pages/live-ar/live-ar.js');
 const wx={getStorageSync:k=>data[k],setStorageSync:(k,v)=>data[k]=v,getWindowInfo:()=>({windowWidth:375,pixelRatio:2}),showToast(){}};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:createRequire(file),Page:v=>d=v,wx,setTimeout,clearTimeout});
 const p={...d,data:structuredClone(d.data),setData(v){Object.assign(this.data,v)},selectComponent:()=>null};
 p.onLoad({});return {p,data};
}
test('draft proportions stay category-specific and require explicit save to survive reopening',()=>{
 const {p,data}=personalPage();
 p.togglePersonalFit();assert.equal(p.data.personalOpen,true);assert.equal(p.data.fitProbeOpen,false);
 p.onPersonalDimension({currentTarget:{dataset:{axis:'width'}},detail:{value:108}});
 assert.equal(p.data.personalProfiles.eyewear.width,1.08);assert.equal(p.data.personalProfiles.headwear.width,1);
 assert.equal(p.data.personalDirty,true);assert.equal(data[personal.KEY],undefined);
 p.select('baseball-dark');assert.equal(p.data.personalRows[0].percent,100);
 p.onPersonalDimension({currentTarget:{dataset:{axis:'depth'}},detail:{value:113}});
 p.savePersonalFit();assert.equal(p.data.personalDirty,false);
 assert.equal(personal.createStore({getStorageSync:k=>data[k]}).read().headwear.depth,1.13);
 p.onPersonalDimension({currentTarget:{dataset:{axis:'height'}},detail:{value:120}});
 p.discardPersonalFit();assert.equal(p.data.personalProfiles.headwear.height,1);assert.equal(p.data.personalProfiles.headwear.depth,1.13);
 p.resetPersonalFamily();assert.equal(p.data.personalProfiles.headwear.depth,1);assert.equal(p.data.personalProfiles.eyewear.width,1.08);
 p.clearPersonalFit();assert.deepEqual(JSON.parse(JSON.stringify(p.data.personalProfiles)),personal.profiles());
 assert.equal(p.data.personalDirty,false);
});
test('combination personal sliders affect only the selected family and never rewrite item fit',()=>{
 const {p}=personalPage();p.onCombo();p.choose({currentTarget:{dataset:{id:'khaki-bucket'}}});
 const before=JSON.stringify({eye:p.data.pairEyeFit,hat:p.data.pairHatFit});
 p.onPersonalDimension({currentTarget:{dataset:{axis:'width'}},detail:{value:110}});
 assert.equal(p.data.personalProfiles.headwear.width,1.1);assert.equal(p.data.personalProfiles.eyewear.width,1);
 p.onWornChip({currentTarget:{dataset:{id:p.data.pairEyeId}}});
 assert.equal(p.data.personalRows[0].percent,100);
 p.onPersonalDimension({currentTarget:{dataset:{axis:'height'}},detail:{value:94}});
 assert.equal(p.data.personalProfiles.eyewear.height,.94);
 assert.equal(JSON.stringify({eye:p.data.pairEyeFit,hat:p.data.pairHatFit}),before);
});
test('accessory proportions leave the verified cap support and author rotation intact',()=>{
 const fit=require('../miniprogram/packageTryon3d/lib/native-headwear/fit'),catalog=require('../miniprogram/packageTryon3d/data/catalog');
 const def=require('../miniprogram/packageTryon3d/components/verified-headwear/definition')();
 for(const id of ['baseball-dark','khaki-bucket']){
  const spec=fit.authoring(catalog.get(id)),writes={},mat={setRenderStates(){}};
  const ctx={properties:{bench:true,mode:'depth',showOriginal:false,authoring:spec,modelId:id,fit:{scale:1},personalFit:{width:1.1,height:.9,depth:1.04}},
   scene:{getElementById:()=>({getComponent:()=>({arActive:true})})},sys:{ARTracker:'tracker'},
   headwear:{gltf:{meshes:[{}]},originalMaterials:[mat]},head:{transform:{setData(){throw Error('head must stay fixed')}}},
   mount:{setData:d=>writes.mount=d},normalize:{setData:d=>writes.normalize=d},pivot:{setData:d=>writes.pivot=d}};
  def.methods.applyObjectSettings.call(ctx);
  assert.deepEqual(writes.mount.scale,[1.1,.9,1.04]);assert.deepEqual(writes.mount.position,spec.anchor);
  assert.deepEqual(writes.normalize.rotation,spec.rotation);assert.deepEqual(writes.normalize.scale,[spec.scale,spec.scale,spec.scale]);
  ctx.properties.personalFit=undefined;def.methods.applyObjectSettings.call(ctx);assert.deepEqual(writes.mount.scale,[1,1,1]);
 }
});
test('pair renderer routes separate personal profiles into the existing eye and hat mounts',()=>{
 const def=require('../miniprogram/packageTryon3d/components/verified-pair/definition')(),calls=[];
 const ctx={eyeRig:{},hatRig:{},properties:{eyeFit:{},hatFit:{},eyePersonalFit:{width:1.02},hatPersonalFit:{depth:1.12}},
  _place(d,rig,p){calls.push({rig,p})}};
 def.methods.applyObjectSettings.call(ctx);
 assert.equal(calls[0].p.personalFit,ctx.properties.eyePersonalFit);assert.equal(calls[1].p.personalFit,ctx.properties.hatPersonalFit);
});
