const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const R=path.resolve(__dirname,'..'),profiles=require('../docs/fabric-sheen/profiles.json'),manifest=require('../docs/imported-headwear/manifest.json');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function parse(file){const b=fs.readFileSync(path.join(R,file)),jsonLength=b.readUInt32LE(12),binOffset=20+jsonLength,binLength=b.readUInt32LE(binOffset);
 return {bytes:b,doc:JSON.parse(b.toString('utf8',20,binOffset)),bin:b.subarray(binOffset+8,binOffset+8+binLength),binKind:b.toString('ascii',binOffset+4,binOffset+8)};}
test('soft-fabric headwear carries optional KHR_materials_sheen and nothing else changed',()=>{
 assert.deepEqual(Object.keys(profiles.items).sort(),['blue-headband','khaki-headband','rose-earmuffs']);
 for(const [id,p] of Object.entries(profiles.items)){
  const g=parse(p.asset);
  assert.equal(g.bytes.readUInt32LE(8),g.bytes.length);assert.equal(g.binKind,'BIN\0');
  assert.deepEqual(g.doc.extensionsRequired,['KHR_draco_mesh_compression'],id+': sheen must never be a required extension');
  assert.ok(g.doc.extensionsUsed.includes('KHR_materials_sheen'),id);
  assert.equal(g.doc.materials.length,1);
  const sheen=g.doc.materials[0].extensions.KHR_materials_sheen;
  assert.deepEqual(sheen,{sheenColorFactor:p.sheenColorFactor,sheenRoughnessFactor:p.sheenRoughnessFactor});
  assert.ok(sheen.sheenColorFactor.length===3&&sheen.sheenColorFactor.every(n=>n>0&&n<=1),id);
  assert.ok(sheen.sheenRoughnessFactor>0&&sheen.sheenRoughnessFactor<=1,id);
  assert.equal(sha(g.bin),p.binChunkSha256,id+': Draco meshes and textures must stay byte-identical');
  assert.ok(p.asset.startsWith('miniprogram/packageHeadwearB/'),id+': new material data stays in a subpackage');
  const item=manifest.items.find(x=>x.id===id);
  assert.equal(item.sha256,sha(g.bytes));assert.equal(item.bytes,g.bytes.length);assert.equal(item.materialPass.required,false);
  assert.ok(g.bytes.length-item.preSheenBytes<512,id+': sheen adds only a few hundred bytes');
  const stripped=structuredClone(g.doc);delete stripped.materials[0].extensions.KHR_materials_sheen;stripped.extensionsUsed=stripped.extensionsUsed.filter(x=>x!=='KHR_materials_sheen');
  assert.deepEqual(stripped.materials[0].extensions,{KHR_materials_specular:{specularColorFactor:[2,2,2]}},id+': specular, textures and render-relevant fields untouched');
 }
});
test('hats, glasses and every other model are not given sheen',()=>{
 const stack=[path.join(R,'miniprogram')],glbs=[];while(stack.length){const d=stack.pop();for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())stack.push(p);else if(e.name.endsWith('.glb'))glbs.push(p)}}
 const allowed=new Set(Object.values(profiles.items).map(x=>path.join(R,x.asset)));
 for(const f of glbs)assert.equal(fs.readFileSync(f).includes('KHR_materials_sheen'),allowed.has(f),path.relative(R,f));
});
test('no runtime file reads sheen settings, so mounts, depth shell and lighting are untouched',()=>{
 const stack=[path.join(R,'miniprogram')];while(stack.length){const d=stack.pop();for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())stack.push(p);else if(/\.(js|wxml)$/.test(e.name)){const s=fs.readFileSync(p,'utf8');assert.ok(!/sheen|env-data|xr-env/i.test(s),path.relative(R,p))}}}
});
