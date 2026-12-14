// Format conversion ONLY. No authored vertices, remeshing, decimation or shape edits.
// Requires three@0.180.0 in an external development directory; not a runtime dependency.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
const threeRoot=process.env.D37_THREE_ROOT;
if(!threeRoot)throw Error('Set D37_THREE_ROOT to an external node_modules/three directory containing three@0.180.0');
const THREE=await import(pathToFileURL(path.join(threeRoot,'build/three.module.js')));
const {GLTFExporter}=await import(pathToFileURL(path.join(threeRoot,'examples/jsm/exporters/GLTFExporter.js')));
const {OBJLoader}=await import(pathToFileURL(path.join(threeRoot,'examples/jsm/loaders/OBJLoader.js')));
globalThis.FileReader=class {
 readAsArrayBuffer(blob){blob.arrayBuffer().then(v=>{this.result=v;this.onloadend?.()})}
 readAsDataURL(blob){blob.arrayBuffer().then(v=>{this.result='data:'+blob.type+';base64,'+Buffer.from(v).toString('base64');this.onloadend?.()})}
};
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),src=path.join(root,'docs/d37/sources'),dest=path.join(root,'miniprogram/packageTryonModels/assets');
const sources=[];
const group=new THREE.Group();
for(const [filename,label,lens] of [['jeeliz-frame.json','jeeliz-frame',false],['jeeliz-lenses.json','jeeliz-lenses',true]]){
 const raw=JSON.parse(fs.readFileSync(path.join(src,filename))),g=new THREE.BufferGeometryLoader().parse(raw);
 const before=Array.from(g.attributes.position.array),index=Array.from(g.index.array);
 g.computeVertexNormals(); // Source supplies positions/indices only; normals for export.
 assert.deepEqual(Array.from(g.attributes.position.array),before);assert.deepEqual(Array.from(g.index.array),index);
 const material=new THREE.MeshStandardMaterial({color:lens?0xffffff:0x262b33,roughness:lens?.08:.4,metalness:lens?0:.1,transparent:lens,opacity:lens?.10:1,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(g,material);mesh.name=label;group.add(mesh);
 sources.push({file:filename,vertices:before.length/3,triangles:index.length/3,positionsUnchanged:true,indicesUnchanged:true});
}
const face=new OBJLoader().parse(fs.readFileSync(path.join(src,'mediapipe-face.obj'),'utf8'));
for(const [object,name] of [[group,'jeeliz-rectangle.glb'],[face,'mediapipe-canonical-face.glb']]){
 const buffer=await new GLTFExporter().parseAsync(object,{binary:true});fs.writeFileSync(path.join(dest,name),Buffer.from(buffer));
}
fs.writeFileSync(path.join(root,'docs/d37/format-conversion.json'),JSON.stringify({tool:'three@0.180.0 GLTFExporter/OBJLoader',processing:'lossless geometry format conversion; computed normals only; configured plain frame and alpha lens materials; no model creation',sources,outputs:['jeeliz-rectangle.glb','mediapipe-canonical-face.glb'].map(name=>({name,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(dest,name))).digest('hex')}))},null,2));
console.log('Existing geometry converted without position/index edits.');
