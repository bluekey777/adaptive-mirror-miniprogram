const test=require('node:test'),assert=require('node:assert/strict');
const auto=require('../miniprogram/packageTryon3d/lib/auto-personal-fit');
const stable=(w=2,h=1.8)=>Array.from({length:20},()=>({ok:true,width:w,height:h}));
test('automatic relative fit uses a frozen reference, changes only the active family and preserves depth',()=>{
 const reference={version:1,basis:auto.BASIS,width:2,height:1.8,profiles:{eyewear:{width:1.05,height:.95,depth:1.12},headwear:{width:1,height:1,depth:1.08}}};
 const current={eyewear:{width:1.05,height:.95,depth:1.11},headwear:{width:1,height:1,depth:1.03}};
 const p=auto.propose(reference,auto.summarize(stable(2.1,1.89)),current,'headwear');
 assert.equal(p.ok,true);assert.equal(p.profiles.headwear.width,1.05);assert.equal(p.profiles.headwear.height,1.05);
 assert.equal(p.profiles.headwear.depth,1.03);assert.deepEqual(p.profiles.eyewear,current.eyewear);
 const second=auto.propose(reference,auto.summarize(stable(2.1,1.89)),p.profiles,'headwear');
 assert.deepEqual(second.profiles,p.profiles);
});
test('unstable windows, unsupported reference basis and large migrations do not become dimensions',()=>{
 assert.equal(auto.summarize(stable().slice(1)).ok,false);
 assert.equal(auto.summarize(stable().map((p,i)=>({...p,width:i%2?1:3}))).ok,false);
 const ref={version:1,basis:auto.BASIS,width:2,height:1.8,profiles:{}};
 assert.equal(auto.propose(ref,auto.summarize(stable(3,1.8)),{},'headwear').ok,false);
 assert.equal(auto.propose({...ref,basis:'old'},auto.summarize(stable()),{},'headwear').ok,false);
});
test('reference storage excludes raw landmarks and refuses unrelated or incompatible data',()=>{
 const data={},api={getStorageSync:k=>data[k],setStorageSync:(k,v)=>data[k]=v};
 const store=auto.createStore(api);assert.equal(store.read(),null);
 assert.equal(store.save({version:1,basis:auto.BASIS,width:2,height:1.8,profiles:{},points:[['private']],photo:'private'}),true);
 assert.equal(JSON.stringify(data).includes('private'),false);assert.equal(store.read().width,2);
 data[auto.KEY].basis='old';assert.equal(store.read(),null);
});
test('capture reads already synchronized point nodes in official head coordinates without mutating the scene',()=>{
 const points=Array.from({length:106},(_,i)=>({x:(i%11)/5+4,y:Math.floor(i/11)/5+6,z:.5+8}));
 const sys={ARTracker:'ar',Transform:'t',Vector3:{createFromNumber:(x,y,z)=>({x,y,z})},Matrix4:{createFromArray:()=>({inverse(){return this},transformPoint:p=>({x:p.x-4,y:p.y-6,z:p.z-8})})}};
 const trackerElement={getComponent:type=>type==='ar'?{arActive:true}:{rotation:{x:0,y:0,z:0}},getChildAtIndex:i=>({getComponent:()=>({worldPosition:points[i]})})};
 const c={properties:{bench:false},sys,scene:{getElementById:()=>trackerElement},head:{transform:{worldMatrix:{toArray:()=>[1,0,0,0,0,1,0,0,0,0,1,0,4,6,8,1],inverse(){throw Error('read-only matrix')}}}}};
 const f=auto.readFrame(c);assert.equal(f.ok,true);assert.equal(f.width,2);assert.ok(Math.abs(f.height-1.8)<1e-9);
 trackerElement.getComponent=type=>type==='ar'?{arActive:true}:{rotation:{x:0,y:.5,z:0}};
 assert.equal(auto.readFrame(c).reason,'face-not-frontal');
});

const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module'),personal=require('../miniprogram/packageTryon3d/lib/personal-fit');
function pageFixture(storage={}){
 let time=0,seq=0,eye=1.28,side=2,projected=.6;const listeners=new Set(),timers=new Map(),copies=[];
 const points=()=>{const p=Array.from({length:106},()=>({x:4,y:6.7,z:9}));p[0]={x:4-side/2,y:6.8,z:9};p[32]={x:4+side/2,y:6.8,z:9};p[52]={x:4-eye/2,y:6.7,z:9};p[61]={x:4+eye/2,y:6.7,z:9};return p};
 const pose={x:0,y:0,z:0},sys={ARTracker:'ar',Transform:'t',Camera:'cam',Vector3:{createFromNumber:(x,y,z)=>({x,y,z})},
  Matrix4:{createFromArray:()=>({inverse(){return this},transformPoint:p=>({x:p.x-4,y:p.y-6,z:p.z-8})})}};
 const trackerElement={getComponent:type=>type==='ar'?{arActive:true}:{rotation:pose},getChildAtIndex:i=>({getComponent:()=>({worldPosition:points()[i]})})};
 const component={properties:{bench:false},sys,head:{transform:{worldMatrix:{toArray:()=>[1,0,0,0,0,1,0,0,0,0,1,0,4,6,8,1],inverse(){throw Error('head matrix is read-only')}}}},
  scene:{getElementById:id=>id==='tracker'?trackerElement:{getComponent:()=>({convertWorldPositionToClip:p=>({x:(p.x-4)*projected/side*2,y:.2,z:.5})})},
   event:{add:(n,f)=>listeners.add(f),remove:(n,f)=>listeners.delete(f)}}};
 const api={getStorageSync:k=>storage[k],setStorageSync:(k,v)=>storage[k]=structuredClone(v),setClipboardData:o=>copies.push(o.data),
  getDeviceInfo:()=>({model:'test-phone',platform:'test'}),getAppBaseInfo:()=>({SDKVersion:'3.17.3'})};
 const module={exports:{}},file=path.join(__dirname,'../miniprogram/packageTryon3d/lib/auto-personal-fit-page.js'),req=createRequire(file);
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{module,exports:module.exports,require:req,Date:{now:()=>time},
  setTimeout:f=>{timers.set(++seq,f);return seq},clearTimeout:id=>timers.delete(id)});
 const d=module.exports,pp=require('../miniprogram/packageTryon3d/lib/personal-fit-page');
 const p={...pp.personalMethods,...d.autoMethods,data:{...structuredClone(pp.personalData),...structuredClone(d.autoData),mounted:true,inspect:false,
  fitProbeBusy:false,verifiedEye:true,verifiedHeadwear:false,pair:false,selected:'jeeliz-rectangle',nativeFit:{scale:1},showOriginal:false},
  visible:true,component:()=>component,setData:v=>Object.assign(p.data,v)};
 p.initPersonalFit(api);p.initAutoFit(api);
 return {p,api,storage,copies,listeners,timers,pose,component,size(e,s){eye=e;side=s},projection(v){projected=v},
  tick(n=20){for(let i=0;i<n;i++){time+=100;for(const f of [...listeners])f()}},capture(){this.projection(.6);this.tick();this.projection(.45);this.tick()}};
}
test('feature capture needs two different distances, previews width only and never saves by itself',()=>{
 const f=pageFixture();f.p.data.personalProfiles.eyewear={width:1,height:.94,depth:1.08};f.p.refreshPersonalFit();
 f.p.startAutoFit();f.tick();assert.equal(f.p.data.autoBusy,true);assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1);
 f.projection(.45);f.tick();
 assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1.061);
 assert.equal(f.p.data.personalRenderProfiles.eyewear.height,.94);assert.equal(f.p.data.personalRenderProfiles.eyewear.depth,1.08);
 assert.equal(f.p.data.nativeFit.scale,1);assert.equal(f.storage[auto.FEATURE_KEY],undefined);assert.equal(f.storage[personal.KEY],undefined);
 assert.equal(f.listeners.size,0);assert.equal(f.timers.size,0);
 f.p.copyAutoFitReport();const report=JSON.parse(f.copies[0]);assert.equal(report.sample.distanceVerified,true);assert.equal(report.proposal.heightEstimated,false);assert.equal(report.proposal.depthEstimated,false);
});
test('repeated captures do not compound width and undo restores the original manual profile',()=>{
 const f=pageFixture();f.p.startAutoFit();f.capture();const first=f.p.data.personalRenderProfiles.eyewear.width;
 f.p.startAutoFit();f.capture();assert.equal(f.p.data.personalRenderProfiles.eyewear.width,first);
 f.p.undoAutoFit();assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1);assert.equal(f.p.data.personalDirty,false);
});
test('saving an automatic preview requires visible point confirmation and restores per-item fit after reopening',()=>{
 const f=pageFixture();f.p.startAutoFit();f.capture();f.p.savePersonalFit();assert.equal(f.storage[auto.FEATURE_KEY],undefined);
 f.p.confirmFeaturePoints({detail:{value:['yes']}});f.p.savePersonalFit();
 assert.equal(f.storage[auto.FEATURE_KEY].items['jeeliz-rectangle'].width,1.061);
 assert.equal(f.storage[personal.KEY].profiles.eyewear.width,1);
 const reopened=pageFixture(f.storage);assert.equal(reopened.p.data.personalRenderProfiles.eyewear.width,1.061);
 assert.equal(reopened.p.data.personalDirty,false);
 reopened.p.data.selected='charcoal-flat';reopened.p.refreshPersonalFit();
 assert.equal(reopened.p.data.personalRenderProfiles.eyewear.width,1.061);assert.equal(reopened.p.data.personalDirty,true);
 assert.equal(f.storage[auto.FEATURE_KEY].items['charcoal-flat'],undefined);
});
test('distance-biased or out-of-range windows preserve existing widths',()=>{
 const f=pageFixture();f.p.startAutoFit();f.tick();f.size(1.36,2.12);f.projection(.45);f.tick();
 assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1);assert.equal(f.p.data.autoBusy,false);
 assert.equal(JSON.parse(f.p.data.autoReportText).sample.reason,'distance-bias');
 f.size(1.5,2);f.p.startAutoFit();f.capture();assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1);
});
test('timeout, material switch, manual scale change and stale callbacks cannot apply a proposal',()=>{
 for(const event of ['timeout','switch','scale']){
  const f=pageFixture();f.p.startAutoFit();const stale=[...f.listeners][0];
  if(event==='timeout')[...f.timers.values()][0]();
  if(event==='switch'){f.p.data.selected='charcoal-flat';f.tick(1)}
  if(event==='scale'){f.p.data.nativeFit={scale:1.1};f.tick(1)}
  stale();assert.equal(f.p.data.autoBusy,false);assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1);assert.equal(f.listeners.size,0);
 }
});
test('a saved width becomes inactive after overall size changes without resetting the original slider',()=>{
 const f=pageFixture();f.p.startAutoFit();f.capture();f.p.confirmFeaturePoints({detail:{value:['yes']}});f.p.savePersonalFit();
 f.p.data.nativeFit={scale:1.1};f.p.refreshPersonalFit();
 assert.equal(f.p.data.nativeFit.scale,1.1);assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1);
});
test('changing an auto-fitted item by hand remains per-item and does not replace other material widths',()=>{
 const f=pageFixture();f.p.startAutoFit();f.capture();
 f.p.onPersonalDimension({currentTarget:{dataset:{axis:'width'}},detail:{value:115}});
 assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1.15);assert.equal(f.p.data.personalProfiles.eyewear.width,1);
 f.p.discardPersonalFit();assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1);
});
test('confirmed references are a separate explicit fallback, preserve depth and survive clearing the current person',()=>{
 const f=pageFixture();f.size(1.2,2);f.p.startAutoReference();f.capture();
 assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1);assert.equal(f.storage[auto.FEATURE_REFERENCE_KEY],undefined);
 f.p.confirmFeaturePoints({detail:{value:['yes']}});f.p.startAutoReference();
 assert.ok(f.storage[auto.FEATURE_REFERENCE_KEY].families.eyewear);
 f.p.clearPersonalFit();assert.equal(f.storage[auto.FEATURE_KEY].sample,null);
 assert.ok(f.storage[auto.FEATURE_REFERENCE_KEY].families.eyewear);
 f.size(1.26,2.1);f.p.startAutoMigration();f.capture();assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1.05);
 assert.equal(f.p.data.personalRenderProfiles.eyewear.height,1);assert.equal(f.p.data.personalRenderProfiles.eyewear.depth,1);
});
test('resetting a family to 100 percent suppresses cached fitting until explicitly requested again',()=>{
 const f=pageFixture();f.p.startAutoFit();f.capture();f.p.confirmFeaturePoints({detail:{value:['yes']}});f.p.savePersonalFit();
 f.p.resetPersonalFamily();assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1);
 f.p.savePersonalFit();const reopened=pageFixture(f.storage);assert.equal(reopened.p.data.personalRenderProfiles.eyewear.width,1);
});
test('unsupported headwear keeps manual try-on available without starting sampling',()=>{
 const f=pageFixture();f.p.data.verifiedEye=false;f.p.data.verifiedHeadwear=true;f.p.data.selected='rose-earmuffs';f.p.refreshPersonalFit();
 f.p.startAutoFit();assert.equal(f.listeners.size,0);assert.equal(f.p.data.personalRenderProfiles.headwear.width,1);
});
test('feature extraction reads four existing synced nodes and never writes the face or tracker',()=>{
 const f=pageFixture(),frame=auto.readFeatureFrame(f.component);
 assert.equal(frame.ok,true);assert.ok(Math.abs(frame.features.eyeOuter-1.28)<1e-9);assert.equal(frame.features.upperSide,2);assert.equal(frame.markers.length,4);
 f.pose.y=.4;assert.equal(auto.readFeatureFrame(f.component).reason,'face-not-frontal');
});

test('combination fitting only changes the selected accessory, including during point confirmation',()=>{
 const f=pageFixture();Object.assign(f.p.data,{pair:true,pairActive:'eye',pairEyeId:'jeeliz-rectangle',pairHatId:'baseball-dark',pairEyeFit:{scale:1},pairHatFit:{scale:1},verifiedEye:false});
 f.p.refreshPersonalFit();f.p.startAutoFit();f.capture();
 f.p.confirmFeaturePoints({detail:{value:['yes']}});
 assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1.061);assert.equal(f.p.data.personalRenderProfiles.headwear.width,1);
 f.p.data.pairActive='hat';f.p.data.selected='baseball-dark';f.p.refreshPersonalFit();
 const eyeWidth=f.p.data.personalRenderProfiles.eyewear.width;
 f.size(1.2,2.02);f.p.startAutoFit();f.capture();
 assert.equal(f.p.data.personalRenderProfiles.eyewear.width,eyeWidth);
 assert.equal(f.p.data.personalRenderProfiles.headwear.width,1.033);
});
test('copied result reflects subsequent confirmation and save state without persisting projection points',()=>{
 const f=pageFixture();f.p.startAutoFit();f.capture();f.p.confirmFeaturePoints({detail:{value:['yes']}});f.p.savePersonalFit();
 f.p.copyAutoFitReport();const report=JSON.parse(f.copies[0]);
 assert.equal(report.pointMapConfirmed,true);assert.equal(report.currentDraftSaved,true);assert.equal(report.currentPreview.width,1.061);
 assert.ok(!JSON.stringify(f.storage[auto.FEATURE_KEY]).includes('markers'));
});

test('a head turn between near and far invalidates the whole calibration instead of reusing a stale near window',()=>{
 const f=pageFixture();f.p.startAutoFit();f.tick();f.pose.y=.4;f.projection(.45);f.tick(1);
 assert.equal(f.p.data.autoBusy,false);assert.equal(f.listeners.size,0);assert.equal(f.p.data.personalRenderProfiles.eyewear.width,1);
 assert.equal(JSON.parse(f.p.data.autoReportText).reason,'face-not-frontal');
});

test('confirmed wide reference survives reopening and replays from defaults without changing position or overall scale',()=>{
 const f=pageFixture();f.size(1.247755765914917,1.915998786687851);
 f.p.data.personalProfiles.eyewear={width:1.12,height:.94,depth:.99};f.p.data.nativeFit={x:-.01,y:-.06,z:.04,scale:1};
 f.p.refreshPersonalFit();f.p.savePersonalFit();f.p.startAutoReference();f.capture();
 f.p.copyAutoFitReport();const pending=JSON.parse(f.copies.at(-1));assert.equal(pending.referenceSaved,false);
 assert.deepEqual(pending.capture.fit,{x:-.01,y:-.06,z:.04,scale:1});assert.equal(pending.capture.effectiveWidth,1.12);
 f.p.confirmFeaturePoints({detail:{value:['yes']}});f.p.startAutoReference();f.p.copyAutoFitReport();
 assert.equal(JSON.parse(f.copies.at(-1)).referenceSaved,true);
 const reopened=pageFixture(f.storage);reopened.p.clearPersonalFit();reopened.size(1.247755765914917,1.915998786687851);
 reopened.p.data.nativeFit={x:-.01,y:-.06,z:.04,scale:1};reopened.p.startAutoMigration();reopened.capture();
 assert.equal(reopened.p.data.personalRenderProfiles.eyewear.width,1.12);
 assert.deepEqual(reopened.p.data.nativeFit,{x:-.01,y:-.06,z:.04,scale:1});
 assert.equal(reopened.p.data.personalRenderProfiles.eyewear.height,1);assert.equal(reopened.p.data.personalRenderProfiles.eyewear.depth,1);
});
test('copied reference report distinguishes captured effective size from later changes and failed reference persistence',()=>{
 const f=pageFixture();f.p.data.nativeFit={x:0,y:-.06,z:.04,scale:1.05};f.p.data.personalProfiles.eyewear.width=1.12;f.p.refreshPersonalFit();f.p.savePersonalFit();
 f.p.startAutoReference();f.capture();f.p.confirmFeaturePoints({detail:{value:['yes']}});
 f.api.setStorageSync=()=>{throw Error('disk full')};f.p.startAutoReference();f.p.copyAutoFitReport();
 let r=JSON.parse(f.copies.at(-1));assert.equal(r.referenceSaved,false);assert.equal(r.capture.effectiveWidth,1.176);
 f.p.data.nativeFit={x:0,y:-.09,z:.08,scale:1};f.p.refreshPersonalFit();f.p.copyAutoFitReport();r=JSON.parse(f.copies.at(-1));
 assert.equal(r.currentEffectiveWidth,1.12);assert.deepEqual(r.currentFit,{x:0,y:-.09,z:.08,scale:1});
 assert.equal(r.capture.effectiveWidth,1.176);assert.equal(r.capture.fit.scale,1.05);
});

test('headwear reference saves the exact captured hat span on the second click without resampling',()=>{
 const f=pageFixture();Object.assign(f.p.data,{verifiedEye:false,verifiedHeadwear:true,selected:'baseball-dark',nativeFit:{x:-.01,y:-.1,z:0,scale:1.11}});
 f.size(1.2339317500591278,1.9144014120101929);f.p.refreshPersonalFit();f.p.savePersonalFit();
 f.p.startAutoReference();f.capture();f.p.confirmFeaturePoints({detail:{value:['yes']}});f.p.savePersonalFit();
 f.p.startAutoReference();f.p.copyAutoFitReport();
 const report=JSON.parse(f.copies.at(-1));assert.equal(report.referenceSaved,true);assert.equal(f.p.data.autoBusy,false);assert.equal(f.listeners.size,0);
 assert.equal(f.storage[auto.FEATURE_REFERENCE_KEY].families.headwear.wearSpan,2.25845928);
});

test('reference UI and copied result distinguish a pending new hat capture from an existing saved reference',()=>{
 const f=pageFixture();Object.assign(f.p.data,{verifiedEye:false,verifiedHeadwear:true,selected:'baseball-dark',nativeFit:{x:-.01,y:-.1,z:0,scale:1.11}});
 f.size(1.2339,1.9144);f.p.refreshPersonalFit();const initialLabel=f.p.data.autoReferenceLabel;
 f.p.startAutoReference();f.capture();assert.equal(f.p.data.featureReferencePending,true);
 assert.ok(f.p.data.autoReferenceLabel!==initialLabel);
 f.p.confirmFeaturePoints({detail:{value:['yes']}});f.p.startAutoReference();f.p.savePersonalFit();
 const savedLabel=f.p.data.autoReferenceLabel;assert.equal(f.p.data.featureReferencePending,false);assert.ok(savedLabel!==initialLabel);
 f.p.copyAutoFitReport();let r=JSON.parse(f.copies.at(-1));assert.equal(r.referenceSaved,true);assert.equal(r.storedReferenceAvailable,true);assert.equal(r.referencePending,false);
 f.size(1.2208,1.9125);f.p.startAutoReference();f.capture();f.p.copyAutoFitReport();r=JSON.parse(f.copies.at(-1));
 assert.equal(r.referenceSaved,false);assert.equal(r.storedReferenceAvailable,true);assert.equal(r.referencePending,true);
 assert.ok(Math.abs(r.storedReference.featureSpan-1.9144)<1e-9);
});
test('a failed reference save keeps the pending action available without claiming a stored reference',()=>{
 const f=pageFixture();f.p.startAutoReference();f.capture();f.p.confirmFeaturePoints({detail:{value:['yes']}});
 f.api.setStorageSync=()=>{throw Error('disk full')};f.p.startAutoReference();f.p.copyAutoFitReport();
 const r=JSON.parse(f.copies.at(-1));assert.equal(f.p.data.featureReferencePending,true);assert.equal(r.referenceSaved,false);assert.equal(r.storedReferenceAvailable,false);assert.equal(r.referencePending,true);
});
