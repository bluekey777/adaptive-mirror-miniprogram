const test=require('node:test'),assert=require('node:assert/strict');
const core=require('../miniprogram/packageArDebug/lib/debug-core');
test('native depth proxy writes depth in normal geometry interval before cube, probe only changes color mask',()=>{
 const depth=core.nativeDepthStates(false),probe=core.nativeDepthStates(true);
 assert.ok(depth.renderQueue>=1000);assert.ok(depth.renderQueue<core.renderStates('depth','object-native').renderQueue);
 assert.equal(depth.colorWrite,16);assert.equal(depth.depthWrite,true);assert.equal(depth.blendOn,false);
 assert.deepEqual(probe,Object.assign({},depth,{colorWrite:15}));
});
test('depth path uses actual visible native PBR, resets opaque alpha, does not replace off/translucent logic',()=>{
 const method=require('../miniprogram/packageArDebug/components/head-lab/definition')().methods.applyDepthSettings;
 let states;const original={setVector(){},setRenderStates(s){states=s}},mesh={material:'custom'};
 const c={properties:{mode:'depth',showHead:true,materialPath:'official',depthColorProbe:false},head:{gltf:{meshes:[mesh]},originalMaterials:[original]},sys:{Vector4:{createFromNumber(...n){return n}}}};
 method.call(c);assert.equal(mesh.material,original);assert.equal(original.alphaMode,'OPAQUE');assert.equal(original.renderQueue,1990);assert.equal(states.colorWrite,16);
 c.properties.depthColorProbe=true;method.call(c);assert.equal(states.colorWrite,15);
 for(const mode of ['off','translucent']){c.properties.mode=mode;mesh.material='unchanged';method.call(c);assert.equal(mesh.material,'unchanged');}
 c.properties.mode='depth';c.properties.materialPath='custom';mesh.material='old-comparison';method.call(c);assert.equal(mesh.material,'old-comparison');
});
