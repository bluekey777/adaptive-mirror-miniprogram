// Author-space bridge measured in existing Jeeliz source; no mesh edits.
const BASE={anchor:[0,.65,1.25],pivot:[0,-44.8,-19],scale:.0083};
function clean(v={}){const bound=(n,d,a,b)=>Number.isFinite(n)?Math.max(a,Math.min(b,n)):d;return {x:bound(v.x,0,-.3,.3),y:bound(v.y,0,-.3,.3),z:bound(v.z,0,-.3,.3),scale:bound(v.scale,1,.8,1.2)};}
function transform(v){const f=clean(v);return {anchor:BASE.anchor.map((n,i)=>n+[f.x,f.y,f.z][i]),pivot:BASE.pivot.slice(),scale:BASE.scale*f.scale};}
module.exports={BASE,clean,transform};
