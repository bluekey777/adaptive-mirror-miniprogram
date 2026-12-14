#!/usr/bin/env node
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto')
const root=path.resolve(__dirname,'..'),mini=path.join(root,'miniprogram'),fail=[],counts={js:0,requires:0,assets:0,pages:0,components:0}
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)])}
const files=walk(mini),project=JSON.parse(fs.readFileSync(path.join(root,'project.config.json'))),app=JSON.parse(fs.readFileSync(path.join(mini,'app.json')))
for(const file of files){
 if(file.endsWith('.js')){
  counts.js++;const check=cp.spawnSync(process.execPath,['--check',file],{encoding:'utf8'});if(check.status)fail.push({file:path.relative(root,file),error:check.stderr})
  const s=fs.readFileSync(file,'utf8');for(const m of s.matchAll(/require\(['"](\.[^'"]+)['"]\)/g)){counts.requires++;const target=path.resolve(path.dirname(file),m[1]);if(!fs.existsSync(target)&&!fs.existsSync(target+'.js')&&!fs.existsSync(path.join(target,'index.js')))fail.push({file:path.relative(root,file),missingRequire:m[1]})}
 }
 if(/\.(js|wxml|json|wxss)$/.test(file)){
  const s=fs.readFileSync(file,'utf8');for(const m of s.matchAll(/['"](\/(?:assets|packageHat3d\/assets)\/[^'"{}]+)['"]/g)){
   const asset=m[1];if(!/\.(png|jpg|jpeg|glb|bin|json|webp)$/.test(asset))continue;if(/fringe-strands\.png|fringe3d\.bin/.test(asset)){continue}counts.assets++;if(!fs.existsSync(path.join(mini,asset)))fail.push({file:path.relative(root,file),missingAsset:asset})
  }
 }
 if(file.endsWith('.json')){try{JSON.parse(fs.readFileSync(file))}catch(e){fail.push({file:path.relative(root,file),error:e.message})}}
}
const pages=app.pages.concat((app.subPackages||[]).flatMap(p=>p.pages.map(s=>p.root+'/'+s)))
for(const page of pages){counts.pages++;for(const ext of ['.js','.wxml','.wxss','.json'])if(!fs.existsSync(path.join(mini,page+ext)))fail.push({page,missing:ext})}
for(const file of files.filter(f=>f.endsWith('.json'))){const j=JSON.parse(fs.readFileSync(file));for(const [id,ref] of Object.entries(j.usingComponents||{})){counts.components++;if(/^(plugin|wx):/.test(ref))continue;const target=ref.startsWith('/')?path.join(mini,ref):path.resolve(path.dirname(file),ref);for(const ext of ['.js','.wxml','.wxss','.json'])if(!fs.existsSync(target+ext))fail.push({file:path.relative(root,file),component:id,missing:ref+ext})}}
const ignores=project.packOptions.ignore||[]
function ignored(relative){return ignores.some(i=>i.type==='suffix'&&relative.endsWith(i.value)||i.type==='file'&&relative===i.value||i.type==='folder'&&(relative===i.value||relative.startsWith(i.value+'/')))}
// Enumerate dynamic styles and scene icons as well as literal paths. Historical assets
// must stay packageable even if absent from the current candidate list.
const {STYLES,getStyle}=require('../miniprogram/data/styles'),{getPhotoStyle}=require('../miniprogram/data/photo-styles')
const refs=new Set(['/assets/hat-curved-cap-frontal-v2.png','/assets/hat-light-bucket-frontal-v2.png',...['house','briefcase','users','calendar'].map(n=>'/assets/ui-icons/'+n+'.png')])
for(const s of STYLES)for(const revision of [undefined,'d23a','d24a','d26a','d27a','d29a','hat-frontal-1'])for(const resolved of [getStyle(s.id,revision),getPhotoStyle(s.id,revision)])if(resolved.src)refs.add(resolved.src)
for(const file of files.filter(f=>/\.(js|wxml|wxss)$/.test(f)))for(const m of fs.readFileSync(file,'utf8').matchAll(/['"](\/assets\/[^'"{}]+\.(?:png|jpe?g|webp))['"]/g))refs.add(m[1])
for(const ref of refs){if(/glasses|fringe-strands/.test(ref))continue;counts.assets++;const relative=ref.replace(/^\//,'');if(!fs.existsSync(path.join(mini,relative)))fail.push({missingDynamicAsset:ref});if(ignored(relative))fail.push({referencedAssetIgnored:ref})}
const packed=files.filter(f=>!ignored(path.relative(mini,f))),sizes={main:0,subpackage:0,total:0,kind:'uncompressed-source conservative estimate; not uploaded package size'}
for(const f of packed){const n=fs.statSync(f).size;sizes.total+=n;const rel=path.relative(mini,f),sub=(app.subPackages||[]).find(p=>rel.startsWith(p.root+'/'));if(sub){sizes.subpackages=sizes.subpackages||{};sizes.subpackages[sub.root]=(sizes.subpackages[sub.root]||0)+n;sizes.subpackage+=n}else sizes.main+=n}
if(sizes.main>2*1024*1024||Object.values(sizes.subpackages||{}).some(n=>n>2*1024*1024))fail.push({packageBudget:'source estimate exceeds conservative 2 MiB per package'})
// Confirm downloaded/generated model is self-contained, valid glTF2, with normals.
const modelResults=[]
for(const f of files.filter(f=>f.endsWith('.glb'))){const b=fs.readFileSync(f),length=b.readUInt32LE(8),jslen=b.readUInt32LE(12);if(b.toString('ascii',0,4)!=='glTF'||b.readUInt32LE(4)!==2||length!==b.length)fail.push({model:path.relative(root,f),error:'invalid GLB header'});const doc=JSON.parse(b.toString('utf8',20,20+jslen));const external=[...(doc.images||[]),...(doc.buffers||[])].some(x=>x.uri);if(external)fail.push({model:path.relative(root,f),error:'external resource'});const required=doc.extensionsRequired||[],relModel=path.relative(root,f),userDraco=(relModel.startsWith('miniprogram/packageTryonModels/assets/')&&['rose-gold-round.glb','charcoal-flat.glb','black-bold.glb','baseball-dark.glb'].some(name=>relModel.endsWith(name)))||require('../miniprogram/packageTryon3d/data/imported-headwear').ITEMS.some(item=>relModel==='miniprogram'+item.assetPath);if(required.length&&!(userDraco&&required.length===1&&required[0]==='KHR_draco_mesh_compression'))fail.push({model:relModel,error:'unverified required extension'});let triangles=0;for(const mesh of doc.meshes)for(const p of mesh.primitives){triangles+=doc.accessors[p.indices??p.attributes.POSITION].count/3;if(!p.attributes.NORMAL)fail.push({model:f,error:'normals absent'})}modelResults.push({file:path.relative(root,f),triangles,bytes:b.length,external,sha256:crypto.createHash('sha256').update(b).digest('hex')})}
const result={status:fail.length?'FAIL':'PASS',counts,packageSizes:sizes,models:modelResults,failures:fail,ignoredRetiredEyewear:ignores.filter(i=>/glasses/.test(i.value)),unchangedAppId:project.appid==='touristappid',runtimeDependencies:[]}
fs.mkdirSync(path.join(root,'docs/d34a'),{recursive:true});fs.writeFileSync(path.join(root,'docs/d34a/static-checks.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));process.exitCode=fail.length?1:0
