const test=require('node:test'),assert=require('node:assert/strict');
const probe=require('../miniprogram/packageTryon3d/lib/personal-fit-probe');
const cloud=()=>Array.from({length:106},(_,i)=>[Math.cos(i*.37)*(1+i%5/10),Math.sin(i*.23)*1.4,(i%11)/15]);
const move=(points,s,yaw,t)=>points.map(([x,y,z])=>[s*(x*Math.cos(yaw)+z*Math.sin(yaw))+t[0],s*y+t[1],s*(-x*Math.sin(yaw)+z*Math.cos(yaw))+t[2]]);
function near(a,b){assert.ok(Math.abs(a-b)<1e-9,a+' / '+b)}
test('shape evidence ignores camera translation, rigid rotation and uniform scale',()=>{
 const a=probe.measure(cloud()),b=probe.measure(move(cloud(),3.5,1.2,[4,-2,-8]));
 assert.equal(a.ok,true);assert.equal(b.ok,true);
 near(probe.shapeDifference(a.profile,b.profile),0);
 const altered=probe.measure(cloud().map(([x,y,z])=>[x*.75,y*1.2,z]));
 assert.ok(probe.shapeDifference(a.profile,altered.profile)>.02);
});
test('fixed canonical face stays identical across people with different pose/scale',()=>{
 const a=probe.summarize(Array.from({length:20},(_,i)=>probe.measure(move(cloud(),1+i/100,.1,[1,2,3]))));
 const b=probe.summarize(Array.from({length:20},()=>probe.measure(move(cloud(),2,.8,[4,5,6]))));
 near(probe.compare(a,b).shapeDifference,0);
 assert.equal(probe.compare(a,b).verdict,undefined);
});
test('incomplete, collapsed and nonfinite clouds cannot become usable evidence',()=>{
 for(const points of [cloud().slice(1),Array.from({length:106},()=>[0,0,0]),cloud().map((p,i)=>i===5?[NaN,0,0]:p)])assert.equal(probe.measure(points).ok,false);
 assert.throws(()=>probe.summarize([]));
});
test('sampling copies the world matrix and all indexed points without touching render state',()=>{
 const points=cloud(),frozen=Object.freeze([2,0,0,0,0,2,0,0,0,0,2,0,4,6,8,1]);
 let read=0,inverted=0;const tracker={arActive:true,getPosition(i,out,relative){assert.equal(relative,false);read++;return {x:points[i][0]*2+4,y:points[i][1]*2+6,z:points[i][2]*2+8}}};
 const matrix={toArray:()=>frozen,inverse(){throw Error('runtime matrix was mutated')}};
 const sys={ARTracker:'tracker',Vector3:{createFromNumber:(x,y,z)=>({x,y,z})},Matrix4:{createFromArray(values){assert.notEqual(values,frozen);assert.deepEqual(values,frozen);return {inverse(){inverted++;return this},transformPoint(v){return {x:(v.x-4)/2,y:(v.y-6)/2,z:(v.z-8)/2}}}}}};
 const c={properties:{bench:false},sys,scene:{getElementById(){return {getComponent:()=>tracker}}},head:{transform:{worldMatrix:matrix,worldScale:{x:2,y:2,z:2}}}};
 const result=probe.readFrame(c);assert.equal(result.ok,true);assert.equal(read,106);assert.equal(inverted,1);
 const base=probe.measure(points);near(result.ratios.heightToWidth,base.ratios.heightToWidth);
 assert.equal(probe.readFrame({...c,properties:{bench:true}}).ok,false);
 tracker.arActive=false;assert.equal(probe.readFrame(c).ok,false);
});
test('reports retain statistics only; no point coordinates or distance signature is exported',()=>{
 const window=probe.summarize(Array.from({length:20},()=>probe.measure(cloud())));
 const report=probe.report({A1:window,A2:window,A3:window,B1:window});
 assert.equal(report.status,'needs-device-interpretation');assert.equal(report.samples.A1.frames,20);
 near(report.comparisons.samePersonDistance.shapeDifference,0);
 near(report.comparisons.differentPeople.shapeDifference,0);
 assert.equal(JSON.stringify(report).includes('profile'),false);assert.equal(JSON.stringify(report).includes('points'),false);
});

const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function fixture(){
 let time=0,clockId=0,definition;const timers=new Map(),listeners=new Set(),copied=[],points=cloud();
 const tracker={arActive:true,getPosition(i,out){Object.assign(out,{x:points[i][0],y:points[i][1],z:points[i][2]});return out}};
 const component={properties:Object.freeze({bench:false}),sys:{ARTracker:'tracker',Vector3:{createFromNumber:(x,y,z)=>({x,y,z})},Matrix4:{createFromArray(){return {inverse(){return this},transformPoint:p=>p}}}},
  scene:{getElementById:()=>({getComponent:()=>tracker}),event:{add:(name,fn)=>listeners.add(fn),remove:(name,fn)=>listeners.delete(fn)}},
  head:{transform:Object.freeze({worldMatrix:{toArray:()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},worldScale:Object.freeze({x:1,y:1,z:1})})}};
 const file=path.join(__dirname,'../miniprogram/packageTryon3d/lib/personal-fit-probe-page.js');
 const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{module,exports:module.exports,require:()=>probe,Date:{now:()=>time},
  setTimeout(fn){timers.set(++clockId,fn);return clockId},clearTimeout:id=>timers.delete(id),wx:{setClipboardData:o=>copied.push(o.data),setStorageSync(){throw Error('probe must not persist')}}});
 const mixin=module.exports,p={...mixin.probeMethods,data:{...mixin.probeData,developer:true,inspect:false,mounted:true,fitProbeOpen:true,fit:{scale:1.07}},visible:true,
  setData(v){Object.assign(this.data,v)},component:()=>component};
 return {p,tracker,listeners,timers,copied,record:key=>p.onFitProbeRecord({currentTarget:{dataset:{sample:key}}}),
  tick(n=1){for(let i=0;i<n;i++){time+=100;for(const fn of [...listeners])fn()}}};
}
test('diagnostic capture is opt-in and simulation cannot produce device evidence',()=>{
 for(const patch of [{fitProbeOpen:false},{inspect:true},{mounted:false}]){
  const f=fixture();Object.assign(f.p.data,patch);f.record('A1');assert.equal(f.listeners.size,0);
 }
 const f=fixture();f.p.visible=false;f.record('A1');assert.equal(f.listeners.size,0);
});
test('20-frame window exports only statistics and preserves current accessory fit',()=>{
 const f=fixture();f.record('A1');f.tick(19);assert.equal(f.p.data.fitProbeBusy,true);f.tick();
 assert.equal(f.listeners.size,0);assert.equal(f.timers.size,0);assert.equal(f.p.data.fitProbeBusy,false);
 assert.equal(f.p.data.fit.scale,1.07);assert.equal(f.p._fitProbeSamples.A1.frames,20);
 f.p.onFitProbeCopy();assert.equal(f.copied.length,1);assert.equal(f.copied[0].includes('profile'),false);
 f.p.onFitProbeClear();assert.equal(Object.keys(f.p._fitProbeSamples).length,0);
});
test('tracking loss resets a partial window and timeout/cancel cannot leave sampling active',()=>{
 const f=fixture();f.record('A1');f.tick(10);f.tracker.arActive=false;f.tick();f.tracker.arActive=true;f.tick(19);
 assert.equal(f.p.data.fitProbeBusy,true);f.tick();assert.equal(f.p._fitProbeSamples.A1.rejected,1);
 f.record('A2');const stale=[...f.listeners][0];f.p.cancelFitProbe();stale();assert.equal(f.listeners.size,0);assert.equal(f.timers.size,0);assert.equal(f.p._fitProbeSamples.A2,undefined);
 f.record('B1');[...f.timers.values()][0]();assert.equal(f.p.data.fitProbeBusy,false);assert.equal(f.listeners.size,0);assert.equal(f.p._fitProbeSamples.B1,undefined);
});

test('normal try-on can open the test without enabling developer rendering controls',()=>{
 const f=fixture();Object.assign(f.p.data,{developer:false,debugOpen:false,fitProbeOpen:false,showCubes:false});
 f.p.onFitProbeToggle();assert.equal(f.p.data.fitProbeOpen,true);assert.equal(f.p.data.developer,false);assert.equal(f.p.data.showCubes,false);
 f.p.onFitProbeRecord();f.tick(20);assert.equal(f.p.data.fitProbeCount,1);assert.equal(f.p.data.fitProbeIndex,1);
 assert.equal(f.p.data.fitProbeText,'');assert.equal(f.p.data.fit.scale,1.07);
});
test('six one-click windows advance through anonymous groups and generate a complete total report',()=>{
 const f=fixture();
 for(let i=0;i<6;i++){f.p.onFitProbeRecord();f.tick(20)}
 assert.equal(f.p.data.fitProbeCount,6);assert.equal(Object.keys(f.p._fitProbeSamples).length,6);
 f.p.onFitProbeGenerate();const report=JSON.parse(f.p.data.fitProbeText);
 assert.equal(report.recordedGroups,6);assert.equal(report.complete,true);assert.equal(report.missingGroups.length,0);
 assert.ok(report.comparisons.differentPeopleRepeat);assert.equal(f.p.data.fitProbeSummary.length>3,true);
 f.p.onFitProbeCopy();assert.equal(f.copied[0],f.p.data.fitProbeText);assert.equal(f.copied[0].includes('profile'),false);
});
test('partial totals name missing groups and rerecording replaces only the selected group',()=>{
 const f=fixture();f.p.onFitProbeRecord();f.tick(20);f.p.onFitProbeGenerate();
 let report=JSON.parse(f.p.data.fitProbeText);assert.equal(report.complete,false);assert.equal(report.missingGroups.length,5);
 f.p.onFitProbeSelect({detail:{value:'0'}});f.p.onFitProbeRecord();f.tick(20);
 assert.equal(f.p.data.fitProbeCount,1);assert.equal(f.p.data.fitProbeText,'');
 f.p.onFitProbeSelect({detail:{value:'NaN'}});assert.equal(f.p.data.fitProbeIndex,1);
 f.p.onFitProbeSelect({detail:{value:'99'}});assert.equal(f.p.data.fitProbeIndex,1);
});
test('busy capture cannot be retargeted or exported as a completed total',()=>{
 const f=fixture();f.p.onFitProbeRecord();f.tick(5);
 f.p.onFitProbeSelect({detail:{value:'3'}});assert.equal(f.p.data.fitProbeIndex,0);
 f.p.onFitProbeGenerate();f.p.onFitProbeCopy();assert.equal(f.copied.length,0);
 f.p.onFitProbeToggle();assert.equal(f.listeners.size,0);assert.equal(f.p.data.fitProbeOpen,false);
 f.tick(20);assert.equal(f.p.data.fitProbeCount,0);
});
test('home test navigation opens the live camera route without debug query flags',()=>{
 let definition,target;
 const source=fs.readFileSync(path.join(__dirname,'../miniprogram/pages/index/index.js'),'utf8');
 vm.runInNewContext(source,{Page:d=>definition=d,require:id=>id.includes('navigation')?{openPage:url=>target=url}:{NOTICE_LINES:[],progressSegs:()=>[]}});
 definition.openPersonalFitTest();assert.equal(target,'/packageTryon3d/pages/live-ar/live-ar?fitTest=1');
});

test('failed attempts can still produce an exportable diagnostic total',()=>{
 const f=fixture();f.tracker.arActive=false;f.p.onFitProbeRecord();f.tick(3);[...f.timers.values()][0]();
 f.p.onFitProbeGenerate();const report=JSON.parse(f.p.data.fitProbeText);
 assert.equal(report.recordedGroups,0);assert.equal(report.complete,false);assert.equal(report.attempts[0].reason,'tracking-lost');
 f.p.onFitProbeCopy();assert.equal(f.copied.length,1);assert.equal(f.copied[0].includes('profile'),false);
});
