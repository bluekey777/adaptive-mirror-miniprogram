const {buildSharedHairMesh}=require('./portrait-overlay-geometry')
const MASK=require('../data/person-occlusion')
function appendPolygon(ctx,points,rect){points.forEach(([x,y],i)=>i?ctx.lineTo(rect.x+x*rect.width,rect.y+y*rect.height):ctx.moveTo(rect.x+x*rect.width,rect.y+y*rect.height));ctx.closePath()}
// One union clip, one original-photo sampling: no destination-in on the main Canvas.
function drawMaskedPhoto(ctx,photo,rect,contours){ctx.save();try{ctx.beginPath();for(const points of Object.values(contours))appendPolygon(ctx,points,rect);ctx.clip();ctx.drawImage(photo,rect.x,rect.y,rect.width,rect.height)}finally{ctx.restore()}}
function matchedMask(options){return options.photoIsDemo===true&&options.demoId===MASK.photoId}
function paintLayeredHair(ctx,photo,textures,style,face,rect,adjust,fit,spec,options,drawTriangle){
 const mesh=buildSharedHairMesh(style,face,rect,adjust,spec,fit);if(!mesh)return null
 for(const key of ['back','crown','front'])if(!textures||!textures[key])throw Error('layer texture missing: '+key)
 const only=options.layerOnly,occlusion=matchedMask(options)&&options.occlusion!==false&&!only
 const draw=image=>{
  if(mesh.affine){const tl=mesh.transform({x:mesh.base.x,y:mesh.base.y}),tr=mesh.transform({x:mesh.base.x+mesh.base.width,y:mesh.base.y}),bl=mesh.transform({x:mesh.base.x,y:mesh.base.y+mesh.base.height})
   ctx.save();try{ctx.transform((tr.x-tl.x)/image.width,(tr.y-tl.y)/image.width,(bl.x-tl.x)/image.height,(bl.y-tl.y)/image.height,tl.x,tl.y);ctx.drawImage(image,0,0)}finally{ctx.restore()}
  }else for(const t of mesh.triangles)drawTriangle(ctx,image,mesh.vertices,t.indices,style)
 }
 if(!only||only==='back')draw(textures.back)
 if(occlusion)drawMaskedPhoto(ctx,photo,rect,MASK.contours)
 if(!only||only==='crown')draw(textures.crown)
 if(!only||only==='front')draw(textures.front)
 // No final central-face recovery: ear-front and face-side locks remain above the photo.
 if(options.showMask&&matchedMask(options)){ctx.save();try{ctx.beginPath();for(const points of Object.values(MASK.contours))appendPolygon(ctx,points,rect);ctx.fillStyle='rgba(35,126,238,.32)';ctx.fill()}finally{ctx.restore()}}
 if(options.showMesh){ctx.save();try{ctx.strokeStyle='#39a8a1';ctx.lineWidth=.65;ctx.beginPath();for(const t of mesh.triangles){const points=t.indices.map(i=>mesh.vertices[i]);ctx.moveTo(points[0].x,points[0].y);ctx.lineTo(points[1].x,points[1].y);ctx.lineTo(points[2].x,points[2].y);ctx.closePath()}ctx.stroke()}finally{ctx.restore()}}
 mesh.occlusionVersion=occlusion?MASK.version:null;mesh.occlusionApplied=occlusion;return mesh
}
module.exports={paintLayeredHair,drawMaskedPhoto,matchedMask}
