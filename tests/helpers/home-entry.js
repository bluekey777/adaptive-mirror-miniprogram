// Compare historical bytes after removing only the exact authorized additive entry.
// Every other byte, including the trial button/handler and all CSS, stays covered.
const assert=require('node:assert/strict');
const BUTTON=" <button id=\"eyewearTest\" class=\"button-primary with-icon\" bindtap=\"openEyewearTest\"><text>眼镜测试</text><image class=\"ui-icon\" src=\"/assets/ui-icons/arrow-right-white.png\"/></button>\n";
const METHOD="  openEyewearTest() { openPage('/packageArDebug/pages/eyewear/eyewear') },\n";
function withoutHomeEntry(file,bytes){
 bytes=require('./two-finger-rotation').withoutTwoFingerRotation(file,bytes);
 if(file==='miniprogram/app.json'){
  const app=JSON.parse(bytes),roots=['packageHeadwearA','packageHeadwearB'];
  for(const root of roots){const entry=app.subPackages.find(p=>p.root===root);if(entry)assert.deepEqual(entry,{name:root,root,pages:['pages/ready/ready']});}
  app.subPackages=app.subPackages.filter(p=>!roots.includes(p.root));
  return Buffer.from(JSON.stringify(app,null,2)+'\n');
 }
 const addition=file==='miniprogram/pages/index/index.wxml'?BUTTON:file==='miniprogram/pages/index/index.js'?METHOD:null;
 if(!addition)return bytes;
 const s=bytes.toString('utf8');
 const count=s.split(addition).length-1;
 assert.ok(count<=1,'duplicate home eyewear entry');
 return count?Buffer.from(s.replace(addition,'')):bytes;
}
module.exports={BUTTON,METHOD,withoutHomeEntry};
