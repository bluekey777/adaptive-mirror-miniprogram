const CFG=require('../data/tracking-config')
const {decomposeRowMatrix,slerp,composeColumnMatrix}=require('./pose-math')
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
const alpha=(dt,tau)=>1-Math.exp(-dt/tau)
function createPoseFilter(config=CFG) {
  let state=null,parts=null,reason='empty';const matrix=new Float32Array(16)
  function reset() {state=null;parts=null;reason='reset'}
  function update(p) {
    if(!p||!p.box||![p.timestampMs,p.box.x,p.box.y,p.box.width,p.box.height].every(Number.isFinite)||p.box.width<=0||p.box.height<=0||['rollRad','yawRad','pitchRad'].some(k=>p[k]!=null&&!Number.isFinite(p[k]))){reset();reason='invalid';return null}
    const dt=state?(p.timestampMs-state.timestampMs)/1000:0
    const jump=state&&(Math.hypot(p.box.x-state.box.x,p.box.y-state.box.y)>config.jumpPosition||Math.max(p.box.width/state.box.width,state.box.width/p.box.width,p.box.height/state.box.height,state.box.height/p.box.height)>config.jumpScaleRatio)
    const fresh=!state||dt<=0||dt*1000>config.maxGapMs||jump||p.trackingId!==state.trackingId
    const rawParts=p.transform3d&&decomposeRowMatrix(p.transform3d)
    if(fresh){state={...p,box:{...p.box},landmarks2d:null};parts=rawParts;reason=jump?'jump-reset':dt<=0?'time-reset':'acquired'}
    else {
      const speed=Math.hypot(p.box.x-state.box.x,p.box.y-state.box.y)/Math.max(dt,.001)
      const tau=speed>config.speedThreshold?config.tauFast:config.tauSlow,a=alpha(dt,tau),ang=alpha(dt,config.tauAngle)
      const box={x:state.box.x+a*(p.box.x-state.box.x),y:state.box.y+a*(p.box.y-state.box.y),width:Math.exp(Math.log(state.box.width)+a*Math.log(p.box.width/state.box.width)),height:Math.exp(Math.log(state.box.height)+a*Math.log(p.box.height/state.box.height))}
      const angles={};for(const k of ['rollRad','yawRad','pitchRad'])angles[k]=p[k]==null?null:state[k]==null?p[k]:wrap(state[k]+ang*wrap(p[k]-state[k]))
      if(rawParts&&parts){parts={translation:parts.translation.map((x,i)=>x+a*(rawParts.translation[i]-x)),scale:parts.scale.map((x,i)=>Math.exp(Math.log(x)+a*Math.log(rawParts.scale[i]/x))),quaternion:slerp(parts.quaternion,rawParts.quaternion,ang)}}else parts=rawParts
      state={...p,...angles,box,landmarks2d:null};reason=speed>config.speedThreshold?'fast':'smooth'
    }
    state.transform3d=parts?Array.from(composeColumnMatrix(parts,matrix)):null
    state.matrixConvention=parts?'column-major':null
    return state
  }
  return {update,reset,get:()=>state,diagnostics:()=>({version:config.version,state:reason})}
}
module.exports={createPoseFilter,alpha,wrap}
