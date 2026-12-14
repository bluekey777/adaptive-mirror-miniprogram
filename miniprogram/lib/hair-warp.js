const { drawPhoto } = require('./photo-orientation')
const {paintLayeredHair}=require('./layered-hair-renderer')
const {buildSharedHairMesh}=require('./portrait-overlay-geometry')
const { facePixels,clamp } = require('./face-location')
const { getFitConfig,cleanFit } = require('../data/hair-fit-config')
const {buildFringeMesh,rootOcclusion}=require('./fringe-geometry')
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const gaussian=(value,center,width)=>Math.exp(-Math.pow((value-center)/width,2)*2)
function buildMesh(style,face,rect,adjustment,fitValue) {
  const spec=getFitConfig(style),f=facePixels(face,rect);if(!spec||!f)return null
  if(spec.kind==='layered-hair')return buildSharedHairMesh(style,face,rect,adjustment,spec,fitValue)
  if(spec.kind==='local-fringe')return buildFringeMesh(style,face,rect,adjustment,fitValue,spec)
  const fit=cleanFit(fitValue),a=adjustment||{},w=f.box.width*spec.baseWidthRatio,h=w*style.aspect,
    cx=f.forehead.x,top=f.forehead.y-spec.forehead.v*h,left=cx-w/2
  const base=(u,v)=>({x:left+u*w,y:top+v*h})
  const targets=[['imageLeft',spec.imageLeft],['imageRight',spec.imageRight]].map(([name,uv])=>{
    const src=base(uv.u,uv.v);return {uv,dx:clamp(f[name].x-src.x,-.11*f.box.width,.11*f.box.width),dy:clamp(f[name].y-src.y,-.08*f.box.height,.08*f.box.height)}
  })
  const vertices=[]
  for(const v of spec.rows)for(const u of spec.columns){const original=base(u,v);let dx=0,dy=0
    for(const target of targets){const weight=gaussian(u,target.uv.u,.17)*gaussian(v,target.uv.v,.23);dx+=weight*target.dx;dy+=weight*target.dy}
    const side=clamp(Math.abs(u-.5)/.23,0,1),tail=clamp((v-.58)/.42,0,1)
    dx+=(u<.5?-1:1)*fit.sideSpread*f.box.width*side*tail
    dy+=fit.sideLength*f.box.height*side*tail*tail
    dy+=fit.fringe*f.box.height*gaussian(u,.5,.25)*gaussian(v,.46,.16)
    if(v<spec.forehead.v)dy+=(v-spec.forehead.v)*h*(fit.crown-1)
    vertices.push({u,v,base:original,delta:{x:dx,y:dy}})
  }
  const triangles=[],cols=spec.columns.length
  for(let j=0;j<spec.rows.length-1;j++)for(let i=0;i<cols-1;i++){
    const p=j*cols+i;const back=spec.rows[j]>=spec.back.fromV&&(spec.columns[i+1]<=spec.back.outerU||spec.columns[i]>=1-spec.back.outerU)
    triangles.push({indices:[p,p+1,p+cols],layer:back?'back':'front'},{indices:[p+1,p+cols+1,p+cols],layer:back?'back':'front'})
  }
  let blend=1,points
  for(let attempt=0;attempt<10;attempt++){
    points=vertices.map(p=>({x:p.base.x+p.delta.x*blend,y:p.base.y+p.delta.y*blend}))
    const ok=triangles.every(t=>{const [a,b,c]=t.indices,area=cross(points[a],points[b],points[c])/cross(vertices[a].base,vertices[b].base,vertices[c].base)
      if(area<spec.limits.areaMin||area>spec.limits.areaMax)return false
      return [[a,b],[b,c],[c,a]].every(([x,y])=>{const ratio=distance(points[x],points[y])/distance(vertices[x].base,vertices[y].base);return ratio>=spec.limits.edgeMin&&ratio<=spec.limits.edgeMax})})
    if(ok)break;blend*=.5
  }
  const scale=Number.isFinite(a.scale)?clamp(a.scale,.35,2.4):1,angle=(Number.isFinite(a.rotation)?clamp(a.rotation,-35,35):0)*Math.PI/180,
    c=Math.cos(angle),s=Math.sin(angle),cy=top+h/2,ox=(Number.isFinite(a.offsetX)?clamp(a.offsetX,-1,1):0)*rect.width,oy=(Number.isFinite(a.offsetY)?clamp(a.offsetY,-1,1):0)*rect.height
  const transformed=points.map(p=>{const x=(p.x-cx)*scale*(a.spriteFlip?-1:1),y=(p.y-cy)*scale;return {x:cx+ox+x*c-y*s,y:cy+oy+x*s+y*c}})
  return {version:spec.version,vertices:vertices.map((p,i)=>({...p,...transformed[i]})),triangles,blend,face:f,base:{x:left,y:top,width:w,height:h},spec}
}
// Shared vertices + a 0.25 CSS pixel clip overlap avoid cracks; no full-image blur.
function drawTriangle(ctx,image,vertices,indices,style) {
  const srcW=image.width||640,srcH=image.height||srcW*style.aspect
  const p=indices.map(i=>vertices[i]),src=p.map(v=>({x:v.u*srcW,y:v.v*srcH})),det=cross(...src)
  if(Math.abs(det)<1e-8)return
  const x1=src[1].x-src[0].x,y1=src[1].y-src[0].y,x2=src[2].x-src[0].x,y2=src[2].y-src[0].y
  const dx1=p[1].x-p[0].x,dy1=p[1].y-p[0].y,dx2=p[2].x-p[0].x,dy2=p[2].y-p[0].y
  const A=(dx1*y2-dx2*y1)/det,B=(dy1*y2-dy2*y1)/det,C=(dx2*x1-dx1*x2)/det,D=(dy2*x1-dy1*x2)/det
  const E=p[0].x-A*src[0].x-C*src[0].y,F=p[0].y-B*src[0].x-D*src[0].y
  const center={x:(p[0].x+p[1].x+p[2].x)/3,y:(p[0].y+p[1].y+p[2].y)/3}
  ctx.save();ctx.beginPath()
  p.forEach((v,i)=>{const d=distance(v,center),r=1+.25/Math.max(d,1),x=center.x+(v.x-center.x)*r,y=center.y+(v.y-center.y)*r;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)})
  try {ctx.closePath();ctx.clip();ctx.transform(A,B,C,D,E,F);ctx.drawImage(image,0,0,srcW,srcH)} finally {ctx.restore()}
}
function polygon(ctx,points){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()}
function originalThroughMask(ctx,photo,rect,points,alpha=1,rotation=0){ctx.save();try {polygon(ctx,points);ctx.clip();ctx.globalAlpha=alpha;drawPhoto(ctx,photo,rect,rotation)} finally {ctx.restore()}}
function masks(f) {
  const b=f.box,x=b.x,y=b.y,w=b.width,h=b.height,eye=f.eyeY
  return { // Manual approximations, not skin/ear segmentation. Never warp the photo.
    back:[{x:x-.07*w,y:eye-.10*h},{x:x+1.07*w,y:eye-.10*h},{x:x+1.06*w,y:eye+.26*h},{x:x+.83*w,y:y+.96*h},{x:x+.17*w,y:y+.96*h},{x:x-.06*w,y:eye+.26*h}],
    core:[{x:x+.18*w,y:eye-.06*h},{x:x+.82*w,y:eye-.06*h},{x:x+.84*w,y:eye+.14*h},{x:x+.72*w,y:y+.95*h},{x:x+.28*w,y:y+.95*h},{x:x+.16*w,y:eye+.14*h}]
  }
}
function paintWarp(ctx,photo,image,style,face,rect,adjustment,fit,options={}) {
  const spec=getFitConfig(style)
  if(spec&&spec.kind==='layered-hair')return paintLayeredHair(ctx,photo,image,style,face,rect,adjustment,fit,spec,options,drawTriangle)
  const mesh=buildMesh(style,face,rect,adjustment,fit);if(!mesh)return null
  if(mesh.spec.kind==='local-fringe'){
    const f=mesh.face,b=f.box
    ctx.save();try{polygon(ctx,[{x:rect.x,y:rect.y},{x:rect.x+rect.width,y:rect.y},{x:rect.x+rect.width,y:f.eyeY-.09*b.height},{x:rect.x,y:f.eyeY-.09*b.height}]);ctx.clip()
    // Two disjoint sets of triangles from the same mesh: root first, then hanging strands.
    for(const t of mesh.triangles)if(t.layer==='root')drawTriangle(ctx,image,mesh.vertices,t.indices,style)
    for(const t of mesh.triangles)if(t.layer==='front')drawTriangle(ctx,image,mesh.vertices,t.indices,style)
    if(options.rootMask!==false){
      const mask=rootOcclusion(mesh.face)
      // Original hair overlaps the hairpiece root, with a narrow 3.6 CSS px transition, never full-hair fading.
      for(const [shift,alpha] of [[0,.16],[.8,.24],[1.6,.4],[2.5,.7],[3.6,1]])originalThroughMask(ctx,photo,rect,mask.map(p=>({...p,y:p.y-shift})),alpha,options.photoRotation)
    }
    }finally{ctx.restore()}
    // Hair is clipped above the eyes. Protected photo pixels are never repainted/resampled.
    return mesh
  }
  const mask=masks(mesh.face)
  for(const t of mesh.triangles)if(t.layer==='back')drawTriangle(ctx,image,mesh.vertices,t.indices,style)
  if(options.backMask!==false)originalThroughMask(ctx,photo,rect,mask.back,1,options.photoRotation)
  for(const t of mesh.triangles)if(t.layer==='front')drawTriangle(ctx,image,mesh.vertices,t.indices,style)
  // A one-pixel transition only on the protected central boundary. The strict interior is original pixels.
  const center=mask.core.reduce((a,p)=>({x:a.x+p.x/mask.core.length,y:a.y+p.y/mask.core.length}),{x:0,y:0})
  const outer=mask.core.map(p=>{const d=distance(center,p),r=1+1/Math.max(d,1);return {x:center.x+(p.x-center.x)*r,y:center.y+(p.y-center.y)*r}})
  originalThroughMask(ctx,photo,rect,outer,.45,options.photoRotation);originalThroughMask(ctx,photo,rect,mask.core,1,options.photoRotation)
  return mesh
}
module.exports={buildMesh,drawTriangle,paintWarp,masks,originalThroughMask,cross,distance}
