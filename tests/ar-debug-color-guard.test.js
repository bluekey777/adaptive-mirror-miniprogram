const test=require('node:test'),assert=require('node:assert/strict');
const core=require('../miniprogram/packageArDebug/lib/debug-core');
test('depth color guard preserves destination even when GPU ignores NONE mask; probe preserves same geometry depth',()=>{
 const d=core.guardedDepthStates(false),p=core.guardedDepthStates(true);
 assert.equal(d.blendOn,true);for(const channel of ['RGB','Alpha']){assert.equal(d['blendSrc'+channel],0);assert.equal(d['blendDst'+channel],1)}
 assert.equal(p.blendSrcRGB,1);assert.equal(p.blendDstRGB,0);assert.equal(p.colorWrite,15);
 for(const k of ['renderQueue','depthWrite','depthTestOn','depthTestComp','stencilTestOn','cullOn'])assert.equal(d[k],p[k]);
 assert.equal(d.depthWrite,true);assert.equal(d.renderQueue,1990);
});
test('material diagnostics read current selected mesh state after tracker reactivation, not cached initial no-op',()=>{
 const def=require('../miniprogram/packageArDebug/components/head-lab/definition')().methods;
 let queue=10,depthWrite=false;const m={get renderQueue(){return queue},getRenderState(k){return k==='depthWrite'?depthWrite:0}};
 const c={head:{gltf:{meshes:[{material:m}]}},test:{mesh:{material:m}},properties:{mode:'depth',showHead:true,materialPath:'official',depthColorProbe:false,objectRenderer:'native'}};
 const first=def.materialDiagnostics.call(c);assert.equal(first.objectStates.renderQueue,10);
 queue=2000;depthWrite=true;const current=def.materialDiagnostics.call(c);assert.equal(current.objectStates.renderQueue,2000);assert.equal(current.objectStates.depthWrite,true);assert.ok(current.materialSampleAt>=first.materialSampleAt);
});
test('copy diagnostic samples the live component instead of stale cached material state',()=>{
 const oldPage=global.Page,oldWx=global.wx;let def,clipboard;global.Page=d=>def=d;global.wx={setClipboardData(d){clipboard=JSON.parse(d.data)}};
 const file=require.resolve('../miniprogram/packageArDebug/pages/experiment/experiment');delete require.cache[file];require(file);global.Page=oldPage;
 const page={data:Object.assign({},def.data,{details:JSON.stringify({objectMaterialReadback:{renderQueue:10}})}),selectComponent(){return {readDiagnostics(){return {diagnosticSource:'copy-time',objectMaterialReadback:{renderQueue:2000,depthWrite:true}}}}}};
 try{def.copyDiagnostic.call(page);assert.equal(clipboard.diagnostic.objectMaterialReadback.renderQueue,2000);assert.equal(clipboard.diagnostic.diagnosticSource,'copy-time');}finally{global.wx=oldWx;}
});
