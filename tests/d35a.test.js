const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm')
const root=path.resolve(__dirname,'..'),m=n=>require(path.join(root,'miniprogram',n))
const {cleanCalibration}=m('lib/hat-calibration'),{createStore,cleanPreview}=m('lib/demo-store')
const config=(id='hat-curved-cap')=>({styleIds:[id],mode:'live',imageKind:'user',assetRevision:'hat-frontal-1',rendererBackend:'xr-hat-3d',adjustments:{[id]:{scale:1.1,offsetX:.03}},modelCalibration:null,needs:{}})
function harness(wxOverrides={}){
 let d,serial=0;const timers=new Map(),events=[]
 const file=path.join(root,'miniprogram/packageHat3d/components/hat-tryon-3d/index.js')
 const set=(fn,ms)=>{const id=++serial;timers.set(id,{fn,ms});return id}
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:require('module').createRequire(file),Component:x=>d=x,wx:{getPerformance:()=>({now:()=>100}),...wxOverrides},setTimeout:set,setInterval:set,clearTimeout:id=>timers.delete(id),clearInterval:id=>timers.delete(id),WeakSet,Float32Array,Date,console})
 const c={...d.methods,properties:{inspect:false,showOriginal:false,adjustment:{},calibration:{}},triggerEvent:(type,detail)=>events.push({type,detail})}
 d.lifetimes.attached.call(c);return{c,events,timers,definition:d}
}
test('bucket calibration restores its own model instead of the cap',()=>{
 const c=cleanCalibration(null,'hat-light-bucket');assert.equal(c.modelRevision,'bucket-hat-v1');assert.ok(c.positionOffset[1]>1)
 const p=cleanPreview(config('hat-light-bucket'));assert.equal(p.rendererBackend,'xr-hat-3d');assert.equal(p.modelCalibration.modelRevision,'bucket-hat-v1')
})
test('comparison saves and restores both styles with independent whitelisted configs',()=>{
 let persisted;const api={getStorageSync:()=>persisted,setStorageSync:(_k,v)=>{persisted=JSON.parse(JSON.stringify(v))}}
 const store=createStore(api),primary={...config(),photoPath:'private-photo',transform3d:[9],landmarks2d:[8]},backup=config('hat-light-bucket');backup.adjustments['hat-light-bucket'].scale=.9
 const result=store.saveComparison?.(primary,backup,'愿意试试帽型',1000);assert.equal(result?.ok,true)
 const fresh=createStore(api),plan=fresh.getPlans()[0];assert.equal(plan.comparison.primary.styleIds[0],'hat-curved-cap');assert.equal(plan.comparison.backup.adjustments['hat-light-bucket'].scale,.9)
 assert.equal(fresh.restore(plan.id,'backup').preview.styleIds[0],'hat-light-bucket');assert.ok(!JSON.stringify(persisted).includes('private-photo'));assert.ok(!JSON.stringify(persisted).includes('transform3d'))
})
test('comparison rejects duplicate choices and failed write preserves earlier plan',()=>{
 let fail=false,persisted;const store=createStore({getStorageSync:()=>persisted,setStorageSync:(_k,v)=>{if(fail)throw Error('full');persisted=v}})
 assert.equal(store.saveComparison?.(config(),config(),'',1)?.ok,false)
 assert.equal(store.saveComparison?.(config(),null,'',2)?.ok,true);fail=true
 assert.equal(store.saveComparison?.(config('hat-light-bucket'),null,'',3)?.ok,false);assert.equal(store.getPlans().length,1)
})
test('missing 3D pose never reports a rendered follow state',()=>{
 const h=harness();h.c.applyTracking({state:'TRACKING',pose:{transform3d:null},opacity:1})
 const e=h.events.at(-1).detail;assert.equal(e.faceVisible,false);assert.equal(e.poseReady,false);assert.ok(!e.status.includes('正在跟随'))
})
test('selecting another loaded model keeps camera and hides former model',()=>{
 const h=harness(),c=h.c;const trs=()=>({visible:false,setData(){}});const cap=trs(),bucket=trs()
 c.models={'hat-curved-cap':{hatTransform:cap,hatNode:{},calibrationTransform:trs(),userTransform:trs()},'hat-light-bucket':{hatTransform:bucket,hatNode:{},calibrationTransform:trs(),userTransform:trs()}}
 c.session={marker:'same-camera'};c.running=true;c.lastVisible=true;c.selectModel?.('hat-curved-cap');c.selectModel?.('hat-light-bucket')
 assert.equal(bucket.visible,true);assert.equal(cap.visible,false);assert.equal(c.session.marker,'same-camera');assert.equal(c.running,true)
})
test('trace is opt-in, bounded and excludes arbitrary image/matrix data',()=>{
 let time=100;let factory;try{factory=m('packageHat3d/lib/tracking-trace').createTrace}catch(_){}
 assert.equal(typeof factory,'function');const trace=factory(()=>time)
 trace.add({event:'anchor',trackingId:'one'});assert.equal(trace.get().samples.length,0)
 trace.start();for(let i=0;i<650;i++){time++;trace.add({event:'anchor',trackingId:String(i),rawQuaternion:[0,0,0,1],photoPath:'private',transform3d:[99]})}
 assert.equal(trace.get().samples.length,600);assert.ok(!JSON.stringify(trace.get()).includes('private'));assert.ok(!JSON.stringify(trace.get()).includes('transform3d'))
 time=11000;trace.add({event:'anchor'});assert.equal(trace.get().active,false)
})
test('3D page restores separate per-style adjustment after A/B switching',()=>{
 let d;const file=path.join(root,'miniprogram/packageHat3d/pages/hat3d/hat3d.js')
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:require('module').createRequire(file),Page:x=>d=x,wx:{getSystemInfoSync:()=>({windowWidth:400,pixelRatio:2}),showToast(){}}})
 const p={...d,data:JSON.parse(JSON.stringify(d.data)),setData(v){Object.assign(this.data,v)},selectComponent(){return null}}
 p.onLoad({});p.setAdjustment({offsetX:.07,offsetY:0,scale:1.15,rotation:5});p.changeStyle?.({currentTarget:{dataset:{id:'hat-light-bucket'}}});p.setAdjustment({offsetX:-.04,offsetY:0,scale:.95,rotation:0});p.changeStyle?.({currentTarget:{dataset:{id:'hat-curved-cap'}}})
 assert.equal(p.data.scale,1.15);assert.equal(p.data.offsetX,.07);assert.equal(p.selectedStyle.id,'hat-curved-cap')
})
test('editing a saved comparison reason is retained on reopening comparison',()=>{
 const store=createStore({setStorageSync(){}});const r=store.saveComparison(config(),config('hat-light-bucket'),'old',1)
 assert.equal(store.updatePlanDetails(r.id,{choiceNote:'new'},2).ok,true)
 assert.equal(store.restore(r.id).comparison.choiceNote,'new')
})
test('bucket outer crown and roof have outward normals for stable PBR lighting',()=>{
 const b=fs.readFileSync(path.join(root,'miniprogram/packageHat3d/assets/models/bucket-hat-v1.glb')),n=b.readUInt32LE(12),doc=JSON.parse(b.toString('utf8',20,20+n)),start=20+n+8
 function read(index){const a=doc.accessors[index],v=doc.bufferViews[a.bufferView],out=[];for(let i=0;i<a.count*3;i++)out.push(b.readFloatLE(start+v.byteOffset+(a.byteOffset||0)+i*4));return out}
 const wall=doc.meshes.find(x=>x.name==='bucket-crown-outer').primitives[0],positions=read(wall.attributes.POSITION),normals=read(wall.attributes.NORMAL)
 const i=Array.from({length:positions.length/3},(_,i)=>i).find(i=>positions[i*3]>.5&&Math.abs(positions[i*3+2])<.05&&positions[i*3+1]>.3&&positions[i*3+1]<.5)
 assert.ok(normals[i*3]>0)
 const roof=read(doc.meshes.find(x=>x.name==='bucket-top').primitives[0].attributes.NORMAL),ny=roof.filter((_,i)=>i%3===1)
 assert.ok(ny.reduce((a,b)=>a+b,0)/ny.length>.8)
})
test('restoring diagnostic occlusion publishes current selection eligibility',()=>{
 const h=harness(),c=h.c;c.models={};c.lastVisible=true;c.properties.occlusionOff=true
 h.definition.observers.occlusionOff.call(c)
 c.properties.occlusionOff=false;h.definition.observers.occlusionOff.call(c)
 assert.equal(h.events.at(-1)?.detail.occlusionReady,true)
})
test('backend residuals survive config roundtrip independently and drop unlisted data',()=>{
 const p={...config(),rendererBackend:'sprite-2d',adjustments:{'hat-curved-cap':{scale:1.7}},backendAdjustments:{'sprite-2d':{scale:1.7},'xr-hat-3d':{scale:.9,offsetX:.04,photoPath:'private'},unknown:{transform3d:[1]}}}
 const clean=cleanPreview(p);assert.equal(clean.backendAdjustments?.['xr-hat-3d'].scale,.9);assert.equal(clean.backendAdjustments?.['sprite-2d'].scale,1.7);assert.ok(!JSON.stringify(clean).includes('private'));assert.ok(!JSON.stringify(clean).includes('unknown'))
})
test('synthetic pitch passes through the actual tracker and column-major renderer matrix',()=>{
 const h=harness(),c=h.c;let matrix;c.properties.inspect=true;c.sys={Matrix4:class{setArray(v){this.values=Array.from(v)}}};c.faceTransform={setLocalMatrix(m){matrix=m.values}}
 c.applyInspectionPose(0,20)
 assert.ok(Math.abs(matrix[6]-.023941410)<1e-6);assert.ok(Math.abs(matrix[9]+.023941410)<1e-6)
})
test('normal face loss after successful pose does not tear down a healthy camera',()=>{
 let now=100;const listeners={},session={on(k,fn){listeners[k]=fn},start(fn){fn(null)},update3DMode(){},requestAnimationFrame(){return 1},cancelAnimationFrame(){},stop(){},destroy(){}}
 const h=harness({createVKSession:()=>session}),c=h.c;c.clock=()=>now;c.startSession(0)
 const a={id:1,origin:{x:.3,y:.2},size:{width:.4,height:.5},transform:[.07,0,0,0,0,.07,0,0,0,0,.07,0,0,0,0,1]}
 for(let i=0;i<3;i++){now+=33;listeners.addAnchors([a])}
 now=9000;c.lastFrameAt=now;listeners.removeAnchors()
 Array.from(h.timers.values()).find(x=>x.ms===500).fn()
 assert.equal(c.running,true);assert.equal(c.session,session);assert.equal(c.lastVisible,false);assert.ok(!h.events.some(x=>x.type==='failure'));c.pause()
})
