const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const library=require('../miniprogram/packageTryon3d/logic/material-library');
const previews=require('../miniprogram/packageTryon3d/data/material-thumbnails');
const root=path.join(__dirname,'..'),mini=path.join(root,'miniprogram');
test('every usable material has a packaged thumbnail and each GLB preview matches the unmodified source',()=>{
 const audit=JSON.parse(fs.readFileSync(path.join(root,'docs/material-browse/thumbnail-manifest.json'),'utf8'));
 const items=library.library.items.filter(library.available);assert.equal(items.length,28);
 for(const item of items){
  assert.ok(item.thumbnail,item.id);assert.ok(fs.existsSync(path.join(mini,item.thumbnail)),item.id);
  if(item.renderMode==='LIVE_AR'){
   assert.equal(item.thumbnail,previews[item.id]);assert.equal(audit[item.id].source,item.assetPath);
   const source=fs.readFileSync(path.join(mini,item.assetPath));
   assert.equal(crypto.createHash('sha256').update(source).digest('hex'),audit[item.id].sourceSha256);
   const png=fs.readFileSync(path.join(mini,item.thumbnail));assert.equal(png.readUInt32BE(16),320);assert.equal(png.readUInt32BE(20),240);
   assert.ok(png.length<40000,'lightweight preview '+item.id);
  }else assert.equal(item.thumbnail,item.assetPath);
 }
 assert.equal(Object.keys(audit).length,19);
});
