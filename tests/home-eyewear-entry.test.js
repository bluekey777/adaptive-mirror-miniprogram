const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {withoutHomeEntry}=require('./helpers/home-entry');
const {absorb}=require('./helpers/patient-shell');
test('patient home keeps the glasses-test handler and the exhibit trial handler',()=>{
 const js=fs.readFileSync('miniprogram/pages/index/index.js','utf8');
 const w=fs.readFileSync('miniprogram/pages/index/index.wxml','utf8');
 assert.match(js,/openEyewearTest\(\) \{ openPage\('\/packageArDebug\/pages\/eyewear\/eyewear'\) \}/);
 assert.match(js,/startTrial\(\) \{ openPage\('\/pages\/preferences\/preferences\?exhibit=1'\) \}/);
 assert.match(w,/进入外观管理/);
 assert.match(w,/wx:if="\{\{debug\}\}"/);
});
test('every pre-existing FE1 mini program/server byte remains unchanged except exact home addition and the unified eyewear path',()=>{
 const base=JSON.parse(fs.readFileSync('docs/home-eyewear-entry/FE1-BASELINE-SHA256.json'));
 const unified=absorb(new Set(['miniprogram/packageTryon3d/pages/live-ar/live-ar.js','miniprogram/packageTryon3d/pages/live-ar/live-ar.wxml','miniprogram/packageTryon3d/pages/live-ar/live-ar.json','miniprogram/packageTryon3d/data/catalog.js','miniprogram/packageTryon3d/components/verified-eyewear/definition.js','miniprogram/packageTryon3d/components/verified-eyewear/index.wxml','miniprogram/packageTryon3d/components/verified-eyewear-bench/index.wxml','miniprogram/packageTryon3d/lib/verified-eyewear-session.js','miniprogram/packageTryon3d/lib/native-eyewear/fit.js']));
 for(const [f,sha]of Object.entries(base))if(!unified.has(f))assert.equal(crypto.createHash('sha256').update(withoutHomeEntry(f,fs.readFileSync(f))).digest('hex'),sha,f);
});
test('new home click goes to existing E1 page; original trial still goes to exhibit branch',()=>{
 let def;const oldPage=global.Page,oldWx=global.wx;const urls=[];
 try{global.Page=p=>def=p;global.wx={navigateTo:o=>urls.push(o.url)};const file=require.resolve('../miniprogram/pages/index/index');delete require.cache[file];require(file);def.openEyewearTest();def.startTrial();
 assert.deepEqual(urls,['/packageArDebug/pages/eyewear/eyewear','/pages/preferences/preferences?exhibit=1']);
 const app=JSON.parse(fs.readFileSync('miniprogram/app.json')),pack=app.subPackages.find(x=>x.root==='packageArDebug');assert.ok(pack.pages.includes('pages/eyewear/eyewear'));
 }finally{global.Page=oldPage;global.wx=oldWx;}
});
