const { getAccessoryFit } = require('../data/accessory-fit-config')
const { computePlacement, readViewport } = require('./placement')
const finite = Number.isFinite
function rotate(p, a) { const c = Math.cos(a), s = Math.sin(a); return { x: c*p.x-s*p.y, y: s*p.x+c*p.y } }
// All geometry is in display pixels, image-left/image-right. Camera displayTransform
// belongs ONLY to the camera pass; VK points/box are viewport normalized already.
function faceGeometry(source, vp) {
  const box = source && (source.box || (source.origin && source.size && { ...source.origin, ...source.size }))
  if (!box || ![box.x,box.y,box.width,box.height].every(finite) || box.width <= 0 || box.height <= 0) return null
  const width = box.width*vp.width, height = box.height*vp.height
  let roll = finite(source.rollRad) ? source.rollRad : 0
  let span = width, cx = vp.x+(box.x+box.width/2)*vp.width
  if (source.temples && source.temples.imageLeft && source.temples.imageRight) {
    const l = source.temples.imageLeft, r = source.temples.imageRight
    if ([l.x,l.y,r.x,r.y].every(finite) && r.x > l.x) {
      span = Math.hypot((r.x-l.x)*vp.width,(r.y-l.y)*vp.height)
      cx = vp.x+(l.x+r.x)/2*vp.width
      if (!finite(source.rollRad)) roll = Math.atan2((r.y-l.y)*vp.height,(r.x-l.x)*vp.width)
    }
  }
  return { width, height, span, roll, anchor: { x: cx, y: vp.y+(finite(source.foreheadY)?source.foreheadY:box.y)*vp.height } }
}
function computeAccessoryTransform(style, source, viewport, adjustment) {
  const vp = readViewport(viewport), a = adjustment || {}
  if (!vp || ![a.offsetX===undefined?0:a.offsetX,a.offsetY===undefined?0:a.offsetY,a.scale===undefined?1:a.scale,a.rotation===undefined?0:a.rotation].every(finite)) return null
  const fit = getAccessoryFit(style), face = faceGeometry(source,vp)
  let width, height, anchor, uv, autoRoll
  if (fit && face) {
    width = face.span * fit.contactWidthRatio / (fit.contactRightUV.u-fit.contactLeftUV.u) * (a.scale===undefined?1:a.scale)
    height = width*fit.sourceHeight/fit.sourceWidth
    const local = rotate({ x: (fit.offsetFaceUnits.x+(a.offsetX||0))*face.width, y: (fit.offsetFaceUnits.y+(a.offsetY||0))*face.height },face.roll)
    anchor = { x: face.anchor.x+local.x, y: face.anchor.y+local.y }; uv = fit.contactAnchorUV; autoRoll = face.roll
  } else {
    const p = computePlacement(style,source,vp,a)
    if (!p) return null
    width = p.pixel.width; height = p.pixel.height; uv = {u:.5,v:.5}; autoRoll = face ? face.roll : 0
    anchor = { x:p.pixel.centerX, y:p.pixel.centerY }
    // Legacy placement stays exactly axis-aligned at zero roll. For head tilt, its
    // user offsets also rotate in the face-local frame rather than screen axes.
    if (face && autoRoll) {
      const local = { x:(a.offsetX||0)*face.width, y:(a.offsetY||0)*face.height }, r = rotate(local,autoRoll)
      anchor.x += r.x-local.x; anchor.y += r.y-local.y
    }
  }
  if (!(width > 0) || !(height > 0)) return null
  const flip = Boolean(a.spriteFlip || a.flip), anchorU = flip ? 1-uv.u : uv.u
  const angle = autoRoll+(a.rotation||0)*Math.PI/180
  const corners = [[0,0],[1,0],[0,1],[1,1]].map(([u,v]) => {
    const p = rotate({x:(u-anchorU)*width,y:(v-uv.v)*height},angle)
    return { x:anchor.x+p.x,y:anchor.y+p.y,u:flip?1-u:u,v }
  })
  return { anchor, anchorUV:{u:anchorU,v:uv.v}, width,height,angle,autoRoll,flip,corners,
    placementVersion: fit?'accessory-anchor-1':'legacy-rotated-1' }
}
function writeNdcVertices(transform,viewport,out) {
  if (!transform || !viewport || !out || out.length !== 16) return null
  transform.corners.forEach((p,i) => { out[i*4]=(p.x/viewport.width)*2-1;out[i*4+1]=1-(p.y/viewport.height)*2;out[i*4+2]=p.u;out[i*4+3]=p.v })
  return out
}
function paintAccessory(ctx,image,transform) {
  if (!transform) return false
  ctx.save()
  try {
    ctx.translate(transform.anchor.x,transform.anchor.y);ctx.rotate(transform.angle)
    if (transform.flip) ctx.scale(-1,1)
    const u = transform.flip ? 1-transform.anchorUV.u : transform.anchorUV.u
    ctx.drawImage(image,-u*transform.width,-transform.anchorUV.v*transform.height,transform.width,transform.height)
  } finally { ctx.restore() }
  return true
}
function poseSupported(style,pose) {
  const f = getAccessoryFit(style)
  if (!f || !pose) return true
  return ['yawRad','pitchRad','rollRad'].every(k => !finite(pose[k]) || Math.abs(pose[k])<=f.supportedPoseRange[k])
}
module.exports = { rotate,faceGeometry,computeAccessoryTransform,writeNdcVertices,paintAccessory,poseSupported }
