// Local frontal hairpiece geometry; never transforms the source photograph.
const {facePixels,clamp}=require('./face-location')
const {cleanFit}=require('../data/hair-fit-config')
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
function rootV(spec,u){const l=spec.rootLeft,c=spec.rootCenter,r=spec.rootRight
  const a=u<c.u?l:c,b=u<c.u?c:r,t=clamp((u-a.u)/(b.u-a.u),0,1)
  return a.v+(b.v-a.v)*smooth(t)
}
function tipV(spec,u){const l=spec.tipLeft,c=spec.tipCenter,r=spec.tipRight,a=u<c.u?l:c,b=u<c.u?c:r
 const t=clamp((u-a.u)/(b.u-a.u),0,1);return a.v+(b.v-a.v)*smooth(t)
}
function buildFringeMesh(style,face,rect,adjustment,fitValue,spec){
 const f=facePixels(face,rect);if(!f)return null
 const fit=cleanFit(fitValue,style),a=adjustment||{},visible=spec.visible
 const w=f.box.width*spec.widthRatio/(visible.right-visible.left),h=w*style.aspect*spec.heightRatio
 const cx=f.forehead.x,left=cx-(visible.left+visible.right)/2*w,top=f.forehead.y+spec.rootHeight*f.box.height-spec.rootCenter.v*h
 const vertices=[]
 for(const v of spec.rows)for(const u of spec.columns){
  const base={x:left+u*w,y:top+v*h},rv=rootV(spec,u),side=clamp(Math.abs(u-spec.rootCenter.u)/.50,0,1)
  // Source root arc maps to a shallower head arc. Tips keep their texture's original curvature.
  const rootWeight=Math.exp(-Math.pow((v-rv)/.24,2)*2),tail=smooth((v-rv-.09)/Math.max(.18,tipV(spec,u)-rv-.09))
  const targetRoot=f.forehead.y+spec.rootHeight*f.box.height+side*side*.065*f.box.height
  const rootDelta=targetRoot-(top+rv*h)
  const temple=u<spec.rootCenter.u?f.imageLeft:f.imageRight
  const nominalTemple=u<spec.rootCenter.u?f.box.x:f.box.x+f.box.width
  const sideDelta=clamp(temple.x-nominalTemple,-.035*f.box.width,.035*f.box.width)
  const dx=(u<spec.rootCenter.u?1:-1)*fit.sideTuck*f.box.width*side
  const dy=fit.rootDepth*f.box.height*rootWeight+fit.fringeLength*f.box.height*tail
  vertices.push({u,v,base,shapeDelta:{x:sideDelta*side,y:rootDelta*rootWeight},delta:{x:dx,y:dy}})
 }
 const triangles=[],cols=spec.columns.length
 for(let j=0;j<spec.rows.length-1;j++)for(let i=0;i<cols-1;i++){
  const p=j*cols+i,layer=spec.rows[j+1]<=spec.rootCenter.v+spec.rootBand?'root':'front'
  triangles.push({indices:[p,p+1,p+cols],layer},{indices:[p+1,p+cols+1,p+cols],layer})
 }
 // All triangles share vertices. Decrease displacement until every triangle is valid.
 let blend=1,shapeBlend=1,points;const valid=ps=>triangles.every(t=>{const [x,y,z]=t.indices,ratio=cross(ps[x],ps[y],ps[z])/cross(vertices[x].base,vertices[y].base,vertices[z].base)
  return Number.isFinite(ratio)&&ratio>=spec.limits.areaMin&&ratio<=spec.limits.areaMax&&[[x,y],[y,z],[z,x]].every(([a,b])=>{const k=distance(ps[a],ps[b])/distance(vertices[a].base,vertices[b].base);return k>=spec.limits.edgeMin&&k<=spec.limits.edgeMax})})
 // First bound the neutral shape. Then bound micro adjustments independently: root motion cannot
 // change the neutral tail through a shared attenuation factor.
 for(let n=0;n<12;n++){points=vertices.map(p=>({x:p.base.x+p.shapeDelta.x*shapeBlend,y:p.base.y+p.shapeDelta.y*shapeBlend}));if(valid(points))break;shapeBlend*=.5}
 if(!valid(points)){shapeBlend=0;points=vertices.map(p=>({...p.base}))}
 const neutral=points
 for(let n=0;n<12;n++){points=vertices.map((p,i)=>({x:neutral[i].x+p.delta.x*blend,y:neutral[i].y+p.delta.y*blend}));if(valid(points))break;blend*=.5}
 if(!valid(points)){blend=0;points=neutral}
 const scale=Number.isFinite(a.scale)?clamp(a.scale,.35,2.4):1,angle=(Number.isFinite(a.rotation)?clamp(a.rotation,-35,35):0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),cy=top+h/2
 const ox=(Number.isFinite(a.offsetX)?clamp(a.offsetX,-1,1):0)*rect.width,oy=(Number.isFinite(a.offsetY)?clamp(a.offsetY,-1,1):0)*rect.height
 const transform=p=>{const x=(p.x-cx)*scale*(a.spriteFlip?-1:1),y=(p.y-cy)*scale;return {x:cx+ox+x*c-y*s,y:cy+oy+x*s+y*c}}
 return {version:spec.version,vertices:vertices.map((p,i)=>({...p,...transform(points[i])})),triangles,blend,shapeBlend,face:f,base:{x:left,y:top,width:w,height:h},spec,fit}
}
// Approximate hairline occlusion, anchored to manually confirmed geometry, entirely above forehead.
// Same rule for fictional and user images; no automatic hair/skin classification is claimed.
function rootOcclusion(f){const w=f.box.width,h=f.box.height,cx=f.forehead.x,y=f.forehead.y
 const edge=Array.from({length:13},(_,i)=>{const u=-1+i/6;return {x:cx+u*w*.52,y:y-.095*h+u*u*.045*h}})
 return [{x:edge[0].x,y:y-.16*h},{x:edge[edge.length-1].x,y:y-.16*h},...edge.reverse()]
}
module.exports={buildFringeMesh,rootV,rootOcclusion}
