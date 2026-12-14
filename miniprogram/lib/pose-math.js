// Column-major internal matrices, column vectors. VK source row-major per official
// face-detect-3d-glasses sample; translate row indices 3,7,11, transpose once.
function normalizeQ(q) { const l=Math.hypot(...q);return l>1e-8?q.map(x=>x/l):null }
function slerp(a,b,t) {
  let dot=a.reduce((v,x,i)=>v+x*b[i],0),q=b.slice()
  if(dot<0){q=q.map(x=>-x);dot=-dot}
  if(dot>.9995)return normalizeQ(a.map((x,i)=>x+t*(q[i]-x)))
  const theta=Math.acos(Math.max(-1,Math.min(1,dot))),s=Math.sin(theta)
  return a.map((x,i)=>(Math.sin((1-t)*theta)*x+Math.sin(t*theta)*q[i])/s)
}
function decomposeRowMatrix(m) {
  if(!m||m.length!==16||!Array.from(m).every(Number.isFinite)||Math.abs(m[15]-1)>.01||Math.abs(m[12])+Math.abs(m[13])+Math.abs(m[14])>.01)return null
  const scale=[Math.hypot(m[0],m[4],m[8]),Math.hypot(m[1],m[5],m[9]),Math.hypot(m[2],m[6],m[10])]
  if(scale.some(s=>s<1e-6||s>100))return null
  const r=[m[0]/scale[0],m[1]/scale[1],m[2]/scale[2],m[4]/scale[0],m[5]/scale[1],m[6]/scale[2],m[8]/scale[0],m[9]/scale[1],m[10]/scale[2]]
  const det=r[0]*(r[4]*r[8]-r[5]*r[7])-r[1]*(r[3]*r[8]-r[5]*r[6])+r[2]*(r[3]*r[7]-r[4]*r[6])
  if(Math.abs(det-1)>.08)return null
  let q;const trace=r[0]+r[4]+r[8]
  if(trace>0){const s=Math.sqrt(trace+1)*2;q=[(r[7]-r[5])/s,(r[2]-r[6])/s,(r[3]-r[1])/s,.25*s]}
  else if(r[0]>r[4]&&r[0]>r[8]){const s=Math.sqrt(1+r[0]-r[4]-r[8])*2;q=[.25*s,(r[1]+r[3])/s,(r[2]+r[6])/s,(r[7]-r[5])/s]}
  else if(r[4]>r[8]){const s=Math.sqrt(1+r[4]-r[0]-r[8])*2;q=[(r[1]+r[3])/s,.25*s,(r[5]+r[7])/s,(r[2]-r[6])/s]}
  else{const s=Math.sqrt(1+r[8]-r[0]-r[4])*2;q=[(r[2]+r[6])/s,(r[5]+r[7])/s,.25*s,(r[3]-r[1])/s]}
  return {translation:[m[3],m[7],m[11]],scale,quaternion:normalizeQ(q),euler:{yaw:Math.asin(Math.max(-1,Math.min(1,-r[6]))),pitch:Math.atan2(r[7],r[8]),roll:Math.atan2(r[3],r[0])}}
}
function composeColumnMatrix(p,out=new Float32Array(16)) {
  const [x,y,z,w]=p.quaternion,[sx,sy,sz]=p.scale
  out.set([(1-2*y*y-2*z*z)*sx,(2*x*y+2*z*w)*sx,(2*x*z-2*y*w)*sx,0,
    (2*x*y-2*z*w)*sy,(1-2*x*x-2*z*z)*sy,(2*y*z+2*x*w)*sy,0,
    (2*x*z+2*y*w)*sz,(2*y*z-2*x*w)*sz,(1-2*x*x-2*y*y)*sz,0,...p.translation,1])
  return out
}
module.exports={normalizeQ,slerp,decomposeRowMatrix,composeColumnMatrix}
