const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');
const R=path.resolve(__dirname,'..'),file=path.join(R,'miniprogram/packageTryon3d/pages/live-ar/live-ar.js');
const PACK=[
 ['rose-gold-round','玫瑰金圆框',2.3072,[0,.203,.146],1],
 ['charcoal-flat','深灰扁框',2.2696,[0,.183,.171],1],
 ['black-bold','黑色大框',2.2998,[0,.206,.184],1]
];
function page(){let d;vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:createRequire(file),Page:p=>d=p,wx:{authorize(o){o.success()},getWindowInfo(){return {windowWidth:375,pixelRatio:2}},getStorageSync(){},setStorageSync(){},setNavigationBarColor(){},showToast(){}}});const p={...d,data:structuredClone(d.data),setData(v,cb){Object.assign(this.data,v);if(cb)cb()},selectComponent(){return null}};return p;}
function glb(id){const bytes=fs.readFileSync(path.join(R,'miniprogram/packageTryonModels/assets',id+'.glb'));const n=bytes.readUInt32LE(12);return {bytes,doc:JSON.parse(bytes.toString('utf8',20,20+n))};}
test('three user eyewear frames stay on the verified mount with empty lens indices',()=>{
 const fit=require('../miniprogram/packageTryon3d/lib/native-eyewear/fit'),cal=require('../miniprogram/packageTryon3d/lib/asset-calibration'),math=require('../miniprogram/packageTryon3d/lib/head-space'),{get}=require('../miniprogram/packageTryon3d/data/catalog');
 const {p}=(()=>{const pageObj=page();pageObj.onLoad({});return {p:pageObj};})();
 assert.equal(p.data.showCubes,false);
 for(const [id,name,scale,pivot,prims] of PACK){
  const item=get(id),spec=fit.authoring(item),{bytes,doc}=glb(id);
  assert.equal(item.category,'eyewear');assert.equal(item.name,name);assert.equal(item.thumbnail,null);assert.equal(item.source,'user-provided project asset');
  assert.deepEqual(item.occlusionProfile.lensMeshIndices,[]);assert.deepEqual(item.calibrationProfile.lensMeshIndices,[]);
  assert.equal(item.normalizationProfile.scale,scale);assert.deepEqual(item.assetCoordinateProfile.pivot,pivot);
  assert.equal(spec.src,'/packageTryonModels/assets/'+id+'.glb');assert.equal(spec.anchor[0],0);assert.equal(spec.anchor[2],1.43);assert.ok(spec.anchor[1]>0.5&&spec.anchor[1]<0.8,'镜梁高度应在合理区间，实测 '+spec.anchor[1]);
  assert.deepEqual(spec.pivot,pivot.map(n=>-n||0));assert.equal(spec.scale,scale);assert.deepEqual(spec.lenses,[]);assert.equal(spec.lensTint,null);
  assert.equal(fit.VERIFIED_LENS[id],undefined);assert.deepEqual(fit.transform({},spec).anchor,spec.anchor);
  const placed=math.transformPoint(cal.normalizationTransforms(item).matrix,pivot);assert.ok(placed.every(n=>Math.abs(n)<1e-6));
  assert.equal(doc.meshes.length,1);assert.equal(doc.meshes[0].primitives.length,prims);
  assert.deepEqual(doc.extensionsRequired,['KHR_draco_mesh_compression']);assert.equal(bytes.includes(Buffer.from('EXT_texture_webp')),false);
  for(const prim of doc.meshes[0].primitives)assert.equal(prim.material,0);
  for(const image of doc.images)assert.equal(image.mimeType,'image/jpeg');
  p.select(id);assert.equal(p.data.verifiedEye,true);assert.equal(p.data.selected,id);assert.equal(p.data.eyewearSrc,spec.src);
  assert.deepEqual(p.data.eyewearAuthoring.lenses,[]);assert.equal(p.data.eyewearAuthoring.lensTint,null);assert.equal(p.data.showCubes,false);
 }
 assert.equal(get('khaki-bucket').category,'headwear');assert.deepEqual(fit.authoring(get('khronos-metal')).lenses,[6,7]);
 assert.equal(get('tortoise-cream'),undefined);assert.equal(fs.existsSync(path.join(R,'miniprogram/packageTryonModels/assets/tortoise-cream.glb')),false);
 const models=path.join(R,'miniprogram/packageTryonModels'),bytes=fs.readdirSync(models,{recursive:true}).reduce((n,rel)=>{const p=path.join(models,rel);return n+(fs.statSync(p).isFile()?fs.statSync(p).size:0)},0);
 assert.ok(bytes<2*1024*1024,bytes);
 const def=require('../miniprogram/packageTryon3d/components/verified-eyewear/definition')();
 const materials=Array.from({length:2},()=>({alphaMode:'OPAQUE',renderQueue:0,setRenderStates(){},setVector(name,v){this.tint={name,v}}}));
 const ctx={properties:{bench:true,showOriginal:false,fit:{x:0,y:0,z:0,scale:1},authoring:fit.authoring(get('black-bold')),modelId:'black-bold'},sys:{ARTracker:'ARTracker',Vector4:{createFromNumber:(...v)=>v}},scene:{getElementById(){return {getComponent(){return {arActive:true}}}}},eyewear:{gltf:{meshes:materials.map(material=>({material}))},originalMaterials:materials},mount:{setData(){}},normalize:{setData(){}},pivot:{setData(){}}};
 def.methods.applyObjectSettings.call(ctx);
 assert.equal(materials[0].alphaMode,'OPAQUE');assert.equal(materials[1].alphaMode,'OPAQUE');
 assert.equal(materials[0].tint,undefined);assert.equal(materials[1].tint,undefined);
});
