const {withoutHomeEntry}=require('./helpers/home-entry');
const {absorb}=require('./helpers/patient-shell');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),crypto=require('crypto')
const root=path.resolve(__dirname,'..'),base=JSON.parse(fs.readFileSync(path.join(root,'docs/d37/BASELINE-SHA256.json')))
test('all frozen trial assets, shared logic and page branches retain D36A bytes',()=>{
 const allowed=absorb(new Set(['miniprogram/app.json','miniprogram/pages/index/index.js','miniprogram/pages/live/live.js']));
 for(const rel of Object.keys(base).filter(x=>!allowed.has(x)))assert.equal(crypto.createHash('sha256').update(withoutHomeEntry(rel,fs.readFileSync(path.join(root,rel)))).digest('hex'),base[rel],rel);
 const home=fs.readFileSync(path.join(root,'miniprogram/pages/index/index.js'),'utf8');assert.ok(home.includes("startTrial() { openPage('/pages/preferences/preferences?exhibit=1') }"))
})
test('formal catalog contains imported models only; original hats are excluded from app and build',()=>{
 const {ITEMS}=require('../miniprogram/packageTryon3d/data/catalog');for(const item of ITEMS.filter(x=>x.assetPath)){assert.ok(!/baseball-cap-v1|bucket-hat-v1|\.png$/.test(item.assetPath));assert.ok(fs.existsSync(path.join(root,'miniprogram',item.assetPath)))}
 const app=JSON.parse(fs.readFileSync(path.join(root,'miniprogram/app.json'))),config=JSON.parse(fs.readFileSync(path.join(root,'project.config.json')));assert.ok(!app.subPackages.some(x=>x.root==='packageHat3d'));assert.ok(config.packOptions.ignore.some(x=>x.type==='folder'&&x.value==='packageHat3d'))
})
test('D37 plan storage rejects images, matrices and secrets and never writes the legacy key',()=>{
 const data={},storage={getStorageSync:k=>data[k],setStorageSync:(k,v)=>data[k]=v};const s=require('../miniprogram/packageTryon3d/lib/v37-store').createStore(storage);assert.ok(s.save({mode:'live',modelId:'jeeliz-rectangle',fit:{scale:999},photo:'private-path',landmarks:[1,2],API_KEY:'secret'}));const serialized=JSON.stringify(data);assert.ok(!/private-path|landmarks|API_KEY|secret/.test(serialized));assert.ok(!Object.keys(data).includes('scar-mirror-demo-v1'));assert.equal(s.get()[0].fit.scale,1.5)
})
test('explicit local mock supports lifecycle, failure, timeout, idempotency and deletion without uploading',async()=>{
 let now=0;const m=require('../miniprogram/packageTryon3d/services/local-mock').createMock(()=>now),body={kind:'bangs',templateId:'mock-bangs',input:{type:'photo'},consent:{upload:true,aiPreview:true}};const j=await m.create(body,'key1');now=500;assert.equal((await m.get(j.id)).state,'queued');now=2300;assert.equal((await m.get(j.id)).state,'succeeded');assert.equal(await m.result(j.id),'/packageTryon3d/assets/mock-result.jpg');assert.equal((await m.create(body,'key1')).id,j.id);await m.remove(j.id);assert.equal((await m.get(j.id)).state,'deleted');await assert.rejects(()=>m.result(j.id));const f=await m.create({...body,simulation:'failure'},'key2');now+=2300;assert.equal((await m.get(f.id)).state,'failed');const t=await m.create({...body,simulation:'timeout'},'key3');now+=16000;assert.equal((await m.get(t.id)).error,'MOCK_TIMEOUT')
})
test('hair color core preserves pixels outside real masks; no model means feature unavailable',()=>{
 const c=require('../miniprogram/packageTryon3d/lib/hair-color'),rgb=new Uint8ClampedArray([120,100,80,255,170,130,100,255]),out=c.recolor(rgb,new Float32Array([1,0]));assert.deepEqual(Array.from(out.slice(4)),Array.from(rgb.slice(4)));assert.deepEqual(Array.from(c.recolor(rgb,new Float32Array([1,1]),c.COLORS[0],new Float32Array([1,1]))),Array.from(rgb));assert.equal(c.capability({createInferenceSession(){}}).available,false)
})
test('manual position correction remains in head coordinates across disparate model scales',()=>{const {transforms}=require('../miniprogram/packageTryon3d/lib/asset-calibration');for(const scale of [.0083,13,8.2]){const t=transforms({positionOffset:[0,.5,.6],rotationOffset:[0,0,0],scale:[scale,scale,scale]},{offsetX:.03,offsetY:.04});assert.equal(t.calibration.position[0],.03);assert.equal(t.calibration.position[1],.46);assert.deepEqual(t.user.position,[0,0,0])}})
test('unknown local Mock result never masquerades as a successful generated fixture',async()=>{const m=require('../miniprogram/packageTryon3d/services/local-mock').createMock();await assert.rejects(()=>m.result('absent-job'),e=>e.code==='JOB_NOT_FOUND');await assert.rejects(()=>m.get('absent-job'),e=>e.code==='JOB_NOT_FOUND')});
