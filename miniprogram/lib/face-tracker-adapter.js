const MAP = require('../data/face-landmark-map')
const {decomposeRowMatrix} = require('./pose-math')
const finite = Number.isFinite
function matrixCopy(v) { return v && v.length===16 && Array.from(v).every(finite) ? Array.from(v) : null }
function cloudRoll(points,viewport) {
  if (!points || points.length!==MAP.expectedCount || !viewport || !(viewport.width>0&&viewport.height>0)) return null
  let mx=0,my=0
  for (const p of points) { mx+=p.x*viewport.width;my+=p.y*viewport.height }
  mx/=points.length;my/=points.length
  let xx=0,yy=0,xy=0
  for (const p of points) { const x=p.x*viewport.width-mx,y=p.y*viewport.height-my;xx+=x*x;yy+=y*y;xy+=x*y }
  const disc=Math.hypot(xx-yy,2*xy)
  if (!(disc>(xx+yy)*.10)) return null
  const principal=.5*Math.atan2(2*xy,xx-yy)
  // Facial cloud major axis is normally vertical. Normalize its horizontal-axis roll.
  let roll=principal-Math.PI/2
  while(roll>Math.PI/2)roll-=Math.PI
  while(roll< -Math.PI/2)roll+=Math.PI
  return Math.abs(roll)<.9 ? roll : null
}
function adaptFaceAnchor(anchor,timestampMs,viewport) {
  const o=anchor&&anchor.origin,s=anchor&&anchor.size
  const hasBox=!!o&&!!s&&[o.x,o.y,s.width,s.height].every(finite)&&s.width>=.05&&s.height>=.05&&s.width<=.9&&s.height<=.9
  const inView=hasBox&&o.x>=-.03&&o.y>=-.03&&o.x+s.width<=1.03&&o.y+s.height<=1.03
  const raw=anchor&&anchor.points
  const landmarks2d=Array.isArray(raw)&&raw.length===106&&raw.every(p=>p&&[p.x,p.y].every(finite)&&p.x>=-.1&&p.x<=1.1&&p.y>=-.1&&p.y<=1.1)?raw.map(p=>({x:p.x,y:p.y})):null
  const transform3d=matrixCopy(anchor&&anchor.transform),decomposed=transform3d&&decomposeRowMatrix(transform3d)
  // `angle` unit and ordering are not specified by the checked types: unused.
  // confidence is a per-landmark array, never treated as a whole-face score.
  return { timestampMs:finite(timestampMs)?timestampMs:0,
    trackingId:anchor&&(typeof anchor.id==='number'||typeof anchor.id==='string')?String(anchor.id):null,
    box:hasBox?{x:o.x,y:o.y,width:s.width,height:s.height}:null,landmarks2d,
    rollRad:cloudRoll(landmarks2d,viewport),
    yawRad:decomposed?decomposed.euler.yaw:null,pitchRad:decomposed?decomposed.euler.pitch:null,
    transform3d:decomposed?transform3d:null,
    quality:{hasBox,hasLandmarks:!!landmarks2d,hasPose3d:!!decomposed,inView,rollMethod:landmarks2d?'principal-axis':'unavailable',coordinateSpace:MAP.coordinateSpace} }
}
function toLegacyAnchor(pose) { return pose&&pose.box?{origin:{x:pose.box.x,y:pose.box.y},size:{width:pose.box.width,height:pose.box.height},box:{...pose.box},rollRad:pose.rollRad}:null }
function createClock() {
  let api=null,last=0
  try { if(typeof wx!=='undefined'&&wx.getPerformance)api=wx.getPerformance();else if(typeof performance!=='undefined')api=performance } catch(_){}
  return () => { const now=api&&api.now?api.now():Date.now();last=Math.max(last+.001,now);return last }
}
module.exports={adaptFaceAnchor,toLegacyAnchor,cloudRoll,matrixCopy,createClock}
