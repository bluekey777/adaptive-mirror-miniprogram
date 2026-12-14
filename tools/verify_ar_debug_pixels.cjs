// Compare actual native XR screenshot pixels; does not verify phone tracking.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),sharp=require('../server/node_modules/sharp');
const D=path.resolve(__dirname,'../docs/ar-debug');
async function count(name){const img=sharp(path.join(D,name+'.png')),meta=await img.metadata();const region={left:Math.floor(meta.width*.06),top:Math.floor(meta.height*.21),width:Math.floor(meta.width*.88),height:Math.floor(meta.height*.40)};const {data,info}=await img.extract(region).removeAlpha().raw().toBuffer({resolveWithObject:true});let red=0,white=0,blue=0;for(let i=0;i<data.length;i+=info.channels){const [r,g,b]=[data[i],data[i+1],data[i+2]];if(r>180&&g<90&&b<70)red++;if(r>225&&g>225&&b>225)white++;if(b>75&&g>40&&r<100)blue++;}return {name,image:[meta.width,meta.height],region,redObjectPixels:red,whiteProxyPixels:white,blueProxyPixels:blue};}
(async()=>{const results={};for(const n of ['bench-translucent-front','bench-depth-front','bench-depth-back','bench-off-back','bench-off-front','bench-stencil-front','bench-stencil-back'])results[n]=await count(n);const r=n=>results[n].redObjectPixels,w=n=>results[n].whiteProxyPixels;const checks=[];function check(label,f){f();checks.push(label)}try{
check('foreground object visible with depth enabled',()=>assert.ok(r('bench-depth-front')>100));
check('foreground comparable to occlusion-off control',()=>assert.ok(r('bench-depth-front')/r('bench-off-front')>.9));
check('behind-head control visible with occlusion off',()=>assert.ok(r('bench-off-back')>60));
check('behind-head object suppressed by depth',()=>assert.ok(r('bench-depth-back')/r('bench-off-back')<.02));
check('depth-only proxy leaves no white color silhouette',()=>assert.equal(w('bench-depth-back'),0));
check('translucent head has real rendered blue pixels',()=>assert.ok(results['bench-translucent-front'].blueProxyPixels>100));
check('stencil cuts foreground too, proving silhouette-only limitation',()=>assert.ok(r('bench-stencil-front')/r('bench-off-front')<.02));
check('stencil back object is suppressed',()=>assert.ok(r('bench-stencil-back')/r('bench-off-back')<.02));
fs.writeFileSync(path.join(D,'pixel-verification.json'),JSON.stringify({status:'PASS',scope:'Native DevTools fixed-camera XR pixels only; no phone/Face fit acceptance',checks,results},null,2)+'\n');console.log(JSON.stringify({status:'PASS',checks,results},null,2));
}catch(e){fs.writeFileSync(path.join(D,'pixel-verification.json'),JSON.stringify({status:'FAILED',reason:e.message,checks,results},null,2)+'\n');throw e}})().catch(e=>{console.error(e.message);process.exit(1)});
