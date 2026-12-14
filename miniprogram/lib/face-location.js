// Geometric landmarks in the DECODED upright image, independent of Concern Map.
const FACE_VERSION = 'manual-face-1'
const clamp = (v,a,b) => Math.max(a,Math.min(b,v))
const finite = v => typeof v === 'number' && Number.isFinite(v)
function cleanFace(value, allowDraft = false) {
  if (!value || value.version !== FACE_VERSION || (!allowDraft && value.confirmed !== true)) return null
  const b=value.box, t=value.temples
  if (!b || !t || !t.imageLeft || !t.imageRight) return null
  const numbers=[b.x,b.y,b.width,b.height,value.foreheadY,value.eyeY,t.imageLeft.x,t.imageLeft.y,t.imageRight.x,t.imageRight.y]
  if (!numbers.every(finite) || b.width<.12 || b.height<.18 || b.width>.85 || b.height>.85 || b.x<0 || b.y<0 || b.x+b.width>1.000001 || b.y+b.height>1.000001) return null
  if (value.foreheadY<b.y-.08*b.height || value.foreheadY>b.y+.2*b.height || value.eyeY<b.y+.2*b.height || value.eyeY>b.y+.55*b.height) return null
  const left=t.imageLeft,right=t.imageRight
  if(left.x<b.x-.07*b.width || left.x>b.x+.2*b.width || right.x<b.x+.8*b.width || right.x>b.x+1.07*b.width) return null
  if (![left.y,right.y].every(y => y>=value.foreheadY+.05*b.height && y<=value.eyeY+.08*b.height) || Math.abs(left.y-right.y)>.15*b.height) return null
  return { version:FACE_VERSION, box:{x:b.x,y:b.y,width:b.width,height:b.height}, foreheadY:value.foreheadY, eyeY:value.eyeY,
    temples:{imageLeft:{x:left.x,y:left.y},imageRight:{x:right.x,y:right.y}}, confirmed:value.confirmed === true, origin:value.origin === 'demo' ? 'demo' : 'manual' }
}
function defaultFace() {
  return { version:FACE_VERSION,box:{x:.27,y:.20,width:.46,height:.51},foreheadY:.208,eyeY:.4,
    temples:{imageLeft:{x:.28,y:.37},imageRight:{x:.72,y:.37}},confirmed:false,origin:'manual' }
}
function imagePoint(client,screen,rect) {
  if (!client || !screen || !rect || !(rect.width>0&&rect.height>0) || ![client.x,client.y,screen.left,screen.top].every(finite)) return null
  return {x:(client.x-screen.left-rect.x)/rect.width,y:(client.y-screen.top-rect.y)/rect.height}
}
function changeBox(face,nextBox) {
  const old=face.box, b={...nextBox}
  b.width=clamp(b.width,.12,.85);b.height=clamp(b.height,.18,.85);b.x=clamp(b.x,0,1-b.width);b.y=clamp(b.y,0,1-b.height)
  const x=v => b.x+(v-old.x)/old.width*b.width, y=v => b.y+(v-old.y)/old.height*b.height
  return {...face,box:b,foreheadY:y(face.foreheadY),eyeY:y(face.eyeY),temples:{imageLeft:{x:x(face.temples.imageLeft.x),y:y(face.temples.imageLeft.y)},imageRight:{x:x(face.temples.imageRight.x),y:y(face.temples.imageRight.y)}} }
}
function moveHandle(face,kind,dx,dy) {
  if (!cleanFace(face,true) || !finite(dx) || !finite(dy)) return null
  const f=JSON.parse(JSON.stringify(face)),b=f.box
  if (kind==='box') return cleanFace(changeBox({...f,confirmed:false,origin:'manual'},{...b,x:b.x+dx,y:b.y+dy}),true)
  if (kind==='corner') return cleanFace(changeBox({...f,confirmed:false,origin:'manual'},{...b,width:b.width+dx,height:b.height+dy}),true)
  if (kind==='forehead') f.foreheadY=clamp(f.foreheadY+dy,b.y-.08*b.height,b.y+.2*b.height)
  else if (kind==='eye') f.eyeY=clamp(f.eyeY+dy,b.y+.2*b.height,b.y+.55*b.height)
  else if (kind==='imageLeft'||kind==='imageRight') {
    const p=f.temples[kind], left=kind==='imageLeft',other=f.temples[left?'imageRight':'imageLeft']
    p.x=clamp(p.x+dx,b.x+(left?-.07:.8)*b.width,b.x+(left?.2:1.07)*b.width)
    p.y=clamp(p.y+dy,Math.max(f.foreheadY+.05*b.height,other.y-.15*b.height),Math.min(f.eyeY+.08*b.height,other.y+.15*b.height))
  } else return null
  for(const p of Object.values(f.temples))p.y=clamp(p.y,f.foreheadY+.05*b.height,f.eyeY+.08*b.height)
  f.confirmed=false;f.origin='manual'
  return cleanFace(f,true)
}
function facePixels(face,rect) {
  const f=cleanFace(face);if(!f || !rect || ![rect.x,rect.y,rect.width,rect.height].every(finite) || !(rect.width>0&&rect.height>0))return null
  const point=p=>({x:rect.x+p.x*rect.width,y:rect.y+p.y*rect.height})
  return {box:{x:rect.x+f.box.x*rect.width,y:rect.y+f.box.y*rect.height,width:f.box.width*rect.width,height:f.box.height*rect.height},
    forehead:point({x:f.box.x+f.box.width/2,y:f.foreheadY}),eyeY:rect.y+f.eyeY*rect.height,
    imageLeft:point(f.temples.imageLeft),imageRight:point(f.temples.imageRight)}
}
module.exports={FACE_VERSION,cleanFace,defaultFace,imagePoint,moveHandle,changeBox,facePixels,clamp}
