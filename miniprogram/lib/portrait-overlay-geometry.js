// Shared UV mesh for all three textures. Photo and its masks are never transformed.
const {facePixels,clamp}=require('./face-location')
const {cleanFit}=require('../data/hair-fit-config')
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const bump=(v,c,w)=>Math.exp(-2*Math.pow((v-c)/w,2))
function buildSharedHairMesh(style,face,rect,adjust,spec,fitValue){
 const f=facePixels(face,rect);if(!f)return null
 const fit=cleanFit(fitValue,style),a=adjust||{},w=f.box.width*spec.widthRatio,h=w*style.aspect*(spec.heightRatio||1),
 cx=f.forehead.x+spec.centerOffset*f.box.width,top=f.forehead.y+spec.topFromForehead*f.box.height,cy=top+h/2,left=cx-w/2
 const templeY=f.forehead.y+(.375-.208)/.504*f.box.height
 const targets=[{uv:spec.rootLeft,dx:clamp(f.imageLeft.x-(f.box.x+(.282-.267)/.475*f.box.width),-.06*f.box.width,.06*f.box.width),dy:clamp(f.imageLeft.y-templeY,-.04*f.box.height,.04*f.box.height)},
  {uv:spec.rootRight,dx:clamp(f.imageRight.x-(f.box.x+(.735-.267)/.475*f.box.width),-.06*f.box.width,.06*f.box.width),dy:clamp(f.imageRight.y-templeY,-.04*f.box.height,.04*f.box.height)}]
 const vertices=[];for(const v of spec.rows)for(const u of spec.columns){
  const base={x:left+u*w,y:top+v*h},side=u<.5?smooth((.5-u)/(.5-spec.rootLeft.u)):smooth((u-.5)/(spec.rootRight.u-.5)),tail=smooth((v-.58)/((u<.5?spec.tipLeft.v:spec.tipRight.v)-.58))
  const crownWeight=1-smooth(v/.36),rootWeight=bump(v,spec.rootCenter.v,.13)*bump(u,spec.rootCenter.u,.40),tipWeight=tail*side
  const delta={x:Math.sign(u-.5)*fit.sideSpread*f.box.width*side*smooth((v-.28)/.5),
   y:(fit.crown-1)*(v-.36)*h*crownWeight+fit.rootDepth*f.box.height*rootWeight+
    fit.fringe*f.box.height*bump(u,spec.tipCenter.u,.28)*bump(v,spec.tipCenter.v,.15)+fit.sideLength*f.box.height*tipWeight}
  for(const t of targets){const weight=bump(u,t.uv.u,.18)*bump(v,t.uv.v+.22,.22);delta.x+=t.dx*weight;delta.y+=t.dy*weight}
  vertices.push({u,v,base,delta,weights:{crown:crownWeight,root:rootWeight,side,tip:tipWeight}})
 }
 const triangles=[],cols=spec.columns.length
 for(let j=0;j<spec.rows.length-1;j++)for(let i=0;i<cols-1;i++){const p=j*cols+i;triangles.push({indices:[p,p+1,p+cols]},{indices:[p+1,p+cols+1,p+cols]})}
 let blend=1,points,valid=false
 for(let k=0;k<12;k++){
  points=vertices.map(p=>({x:p.base.x+p.delta.x*blend,y:p.base.y+p.delta.y*blend}))
  valid=triangles.every(t=>{const [i,j,k]=t.indices,ratio=cross(points[i],points[j],points[k])/cross(vertices[i].base,vertices[j].base,vertices[k].base)
   return ratio>=spec.limits.areaMin&&ratio<=spec.limits.areaMax&&[[i,j],[j,k],[k,i]].every(([i,j])=>{const r=distance(points[i],points[j])/distance(vertices[i].base,vertices[j].base);return r>=spec.limits.edgeMin&&r<=spec.limits.edgeMax})})
  if(valid)break;blend*=.5
 }
 if(!valid){blend=0;points=vertices.map(p=>({...p.base}))}
 const scale=Number.isFinite(a.scale)?clamp(a.scale,.35,2.4):1,angle=(Number.isFinite(a.rotation)?clamp(a.rotation,-35,35):0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),
 ox=(Number.isFinite(a.offsetX)?clamp(a.offsetX,-1,1):0)*rect.width,oy=(Number.isFinite(a.offsetY)?clamp(a.offsetY,-1,1):0)*rect.height
 const transform=p=>{const x=(p.x-cx)*scale*(a.spriteFlip?-1:1),y=(p.y-cy)*scale;return{x:cx+ox+x*c-y*s,y:cy+oy+x*s+y*c}}
 return{version:spec.version,vertices:vertices.map((v,i)=>({...v,...transform(points[i])})),triangles,blend,spec,face:f,
  affine:vertices.every(p=>Math.abs(p.delta.x)+Math.abs(p.delta.y)<1e-10)||blend===0,transform,base:{x:left,y:top,width:w,height:h}}
}
module.exports={buildSharedHairMesh,cross,distance}
