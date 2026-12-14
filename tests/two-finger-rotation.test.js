const test=require('node:test'),assert=require('node:assert/strict');
const gesture=require('../miniprogram/packageTryon3d/lib/tryon-gesture');
const finger=(x,y,id)=>({clientX:x,clientY:y,identifier:id});
test('parallel two-finger drag rotates without translating or scaling',()=>{
 const start=gesture.begin([finger(10,10,1),finger(110,10,2)],{offsetX:.1,offsetY:-.05,scale:1});
 const next=gesture.step(start,[finger(90,50,1),finger(190,50,2)]);
 assert.ok(next.fit.yawOffset>0);
 assert.ok(next.fit.pitchOffset>0);
 assert.equal(next.fit.offsetX,.1);assert.equal(next.fit.offsetY,-.05);assert.equal(next.fit.scale,1);
});

const rotation=require('../miniprogram/packageTryon3d/lib/tryon-rotation');
test('pinch drift stays scale-only and touch replacement rebases the gesture',()=>{
 const start=gesture.begin([finger(0,0,1),finger(100,0,2)],{offsetX:0,offsetY:0,scale:1,yawOffset:40,pitchOffset:10});
 let next=gesture.step(start,[finger(0,0,1),finger(110,0,2)]);
 assert.equal(next.fit.scale,1.1);assert.equal(next.fit.yawOffset,undefined);
 next=gesture.step(start,[finger(60,80,2),finger(-60,80,1)]);
 assert.equal(next.fit.yawOffset,undefined);
 assert.equal(gesture.step(start,[finger(0,0,1),finger(110,0,3)]).action,'rebuild');
 assert.equal(gesture.step(start,[finger(0,0,1)]).action,'rebuild');
 assert.equal(gesture.step(start,[finger(0,0,1),finger(110,0,2),finger(200,0,3)]).action,'rebuild');
 assert.equal(gesture.begin([finger(NaN,0,1),finger(110,0,2)],{offsetX:0,offsetY:0,scale:1}),null);
});
test('rotation handles reversed touch order, yaw wrap and pitch limits',()=>{
 const start=gesture.begin([finger(0,0,1),finger(100,0,2)],{offsetX:0,offsetY:0,scale:1,yawOffset:170,pitchOffset:80});
 const next=gesture.step(start,[finger(200,100,2),finger(100,100,1)]);
 assert.equal(next.fit.yawOffset,-155);assert.equal(next.fit.pitchOffset,90);assert.equal(next.fit.scale,1);
});
test('per-model calibrations and saved plans retain angles beyond legacy fine-tune limits',()=>{
 for(const name of ['eyewear','headwear']){
  const s=require('../miniprogram/packageTryon3d/lib/verified-'+name+'-session'),data={};
  const api={getStorageSync:k=>data[k],setStorageSync:(k,v)=>data[k]=v};
  api.setStorageSync(s.KEY,{modelId:s.DEFAULT_MODEL,assetRevision:s.REVISION,fit:{offsetZ:.1,scale:1.1}});
  const store=s.createCalibrationStore(api);assert.equal(store.read().yawOffset,0);
  assert.equal(store.save({pitchOffset:40,yawOffset:140,scale:1.1,photo:'private'},'one'),true);
  const fit=store.read('one');assert.equal(fit.pitchOffset,40);assert.equal(fit.yawOffset,140);
  assert.equal(s.adapt(fit).pitch,40);assert.equal(s.adapt(fit).yaw,140);
  assert.equal(JSON.stringify(data).includes('private'),false);
 }
 const data={},plans=require('../miniprogram/packageTryon3d/lib/v37-store').createStore({getStorageSync:k=>data[k],setStorageSync:(k,v)=>data[k]=v});
 plans.save({mode:'live',modelId:'khaki-bucket',fit:{pitchOffset:40,yawOffset:140}});
 assert.equal(plans.get()[0].fit.pitchOffset,40);assert.equal(plans.get()[0].fit.yawOffset,140);
 assert.deepEqual(rotation.clean({pitchOffset:Infinity,yawOffset:NaN}),{pitchOffset:0,yawOffset:0});
});
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module');
function page(){
 const file=path.join(__dirname,'../miniprogram/packageTryon3d/pages/live-ar/live-ar.js'),data={};let d;
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:createRequire(file),Page:v=>d=v,setTimeout,clearTimeout,wx:{authorize(o){o.success()},getWindowInfo(){return {windowWidth:375,pixelRatio:2}},getStorageSync:k=>data[k],setStorageSync:(k,v)=>data[k]=v,setNavigationBarColor(){},showToast(){}}});
 const p={...d,data:structuredClone(d.data),setData(v,cb){Object.assign(this.data,v);if(cb)cb()},selectComponent(){return null}};p.onLoad({});return {p,data};
}
test('combination rotates only the selected item and save/reopen/reset preserve each item independently',()=>{
 const {p,data}=page();p.onCombo();p.choose({currentTarget:{dataset:{id:'khaki-bucket'}}});assert.equal(p.data.pair,true);
 p.setData({mounted:true,showPrep:false});
 p.onGestureStart({touches:[finger(0,0,1),finger(100,0,2)]});
 p.onGestureMove({touches:[finger(80,40,1),finger(180,40,2)]});
 assert.equal(p.data.pairHatFit.yaw,28);assert.equal(p.data.pairHatFit.pitch,14);
 assert.equal(p.data.pairEyeFit.yaw,undefined);assert.deepEqual(p.data.pairHatAuthoring.rotation,[0,0,0]);
 p.onGestureEnd({touches:[]});p.onWornChip({currentTarget:{dataset:{id:'jeeliz-rectangle'}}});
 p.onGestureStart({touches:[finger(0,0,1),finger(100,0,2)]});p.onGestureMove({touches:[finger(-40,20,1),finger(60,20,2)]});
 assert.equal(p.data.pairEyeFit.yaw,-14);assert.equal(p.data.pairEyeFit.pitch,7);assert.equal(p.data.pairHatFit.yaw,28);
 p.confirmSave();assert.equal(p.data.saveOk,true);const record=p.data.looks[0];
 const hat=record.items.find(x=>x.id==='khaki-bucket'),eye=record.items.find(x=>x.id==='jeeliz-rectangle');
 assert.equal(hat.yawOffset,28);assert.equal(eye.yawOffset,-14);
 p.reset();assert.equal(p.data.nativeFit.yaw,undefined);assert.equal(p.data.pairHatFit.yaw,28);
 p.onApplySaved({currentTarget:{dataset:{id:record.id}}});
 assert.equal(p.data.pairEyeFit.yaw,-14);assert.equal(p.data.pairHatFit.yaw,28);
 assert.equal(Object.keys(data).length>0,true);
});
test('cancel and compare clear rotation gestures; the scene-event fallback also rotates',()=>{
 const {p}=page();p.setData({mounted:true,showPrep:false});const handlers={};
 p.selectComponent=()=>({scene:{event:{add:(n,f)=>handlers[n]=f,remove(){}}}});
 p.bindSceneGestures();
 handlers.touchstart({touches:[finger(0,0,1),finger(100,0,2)]});
 handlers.touchmove({touches:[finger(40,20,1),finger(140,20,2)]});
 assert.equal(p.data.nativeFit.yaw,14);assert.equal(p.data.nativeFit.pitch,7);
 handlers.touchcancel({changedTouches:[finger(40,20,1)]});
 assert.equal(p._gesture,null);assert.equal(p._gestureLock,null);
 p.onGestureStart({touches:[finger(0,0,1),finger(100,0,2)]});p.toCompare();
 p.onGestureMove({touches:[finger(100,100,1),finger(200,100,2)]});
 assert.equal(p.data.nativeFit.yaw,14);assert.equal(p._gesture,null);p.stop();
});
test('renderer rotates the user mount while preserving model normalization and pivot',()=>{
 const {get}=require('../miniprogram/packageTryon3d/data/catalog');
 for(const [name,id] of [['eyewear','rose-gold-round'],['headwear','khaki-bucket']]){
  const spec=require('../miniprogram/packageTryon3d/lib/native-'+name+'/fit').authoring(get(id));
  const def=require('../miniprogram/packageTryon3d/components/verified-'+name+'/definition')();
  const mat={setRenderStates(){}};const placed={};
  const ctx={properties:{bench:true,showOriginal:false,fit:{x:0,y:0,z:0,scale:1,pitch:14,yaw:28},authoring:spec,modelId:id},sys:{ARTracker:'ar'},scene:{getElementById(){return {getComponent(){return {arActive:true}}}}},mount:{setData:v=>placed.mount=v},normalize:{setData:v=>placed.normalize=v},pivot:{setData:v=>placed.pivot=v}};
  ctx[name]={gltf:{meshes:[{material:mat}]},originalMaterials:[mat]};
  def.methods.applyObjectSettings.call(ctx);
  assert.deepEqual(placed.mount.rotation,[14,28,0]);assert.deepEqual(placed.mount.position,spec.anchor);
  assert.deepEqual(placed.normalize.rotation,spec.rotation);assert.deepEqual(placed.pivot.position,spec.pivot);
 }
});
