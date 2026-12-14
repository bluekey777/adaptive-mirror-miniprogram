const CFG=require('../data/tracking-config')
const {createPoseFilter}=require('./pose-filter')
const STATES={IDLE:'IDLE',ACQUIRING:'ACQUIRING',TRACKING:'TRACKING',BRIEF_LOSS:'BRIEF_LOSS',LOST:'LOST'}
function createTrackingState(config=CFG) {
  const filter=createPoseFilter(config)
  let state=STATES.IDLE,count=0,last=null,candidate=null,id=null,lastDataAt=0,lastValidAt=0,lastRenderAt=0,idStreak=0,received=0,valid=0,idChanges=0,reason='idle'
  function reset(next=STATES.IDLE){state=next;count=0;last=null;candidate=null;id=null;idStreak=0;filter.reset()}
  function sample(now){
    if(last&&now-lastValidAt>config.briefLossMs){reset(STATES.LOST)}
    if(last&&now-lastValidAt>config.fadeStartMs)state=STATES.BRIEF_LOSS
    const opacity=last?state===STATES.BRIEF_LOSS?Math.max(0,1-(now-lastValidAt-config.fadeStartMs)/(config.briefLossMs-config.fadeStartMs)):1:0
    return {state,pose:last,opacity,lastDataAt,lastValidAt,lastRenderAt,filter:filter.diagnostics(),acquisition:{samples:count,idStreak,received,valid,idChanges,reason}}
  }
  function accept(poses,now){
    received++;const backwards=now<lastDataAt;lastDataAt=now
    if(backwards){reset(STATES.ACQUIRING);reason='clock-backwards'}
    if(!Array.isArray(poses)||poses.length>1){reset(STATES.LOST);reason='multiple-or-invalid-event';return sample(now)}
    const p=poses[0]
    if(!p||!p.quality.hasBox||!p.quality.inView){reason=p?'box-outside-or-invalid':'no-face';if(last)state=STATES.BRIEF_LOSS;else{count=0;candidate=null;state=STATES.LOST};return sample(now)}
    const jump=last&&Math.hypot(last.box.x-p.box.x,last.box.y-p.box.y)>config.jumpPosition
    // A detector label must first demonstrate continuity. Initial acquisition is
    // geometric; a per-detection ID rollover must not reset it on every sample.
    const changed=id!==null&&p.trackingId!==id
    if(changed)idChanges++
    if(last&&changed&&idStreak>=config.acquireSamples||jump){reset(STATES.ACQUIRING);reason=jump?'position-jump':'confirmed-id-change'}
    idStreak=p.trackingId!=null&&p.trackingId===id?idStreak+1:p.trackingId!=null?1:0
    id=p.trackingId;valid++
    if(!last){
      const stable=candidate&&Math.hypot(candidate.x-p.box.x,candidate.y-p.box.y)<.12&&Math.abs(p.box.width/candidate.width-1)<.25&&Math.abs(p.box.height/candidate.height-1)<.25
      count=stable?count+1:1;candidate={...p.box};state=STATES.ACQUIRING
      if(count<config.acquireSamples){reason=stable?'confirming':'new-or-moving-candidate';return sample(now)}
    }
    const next=filter.update({...p,trackingId:idStreak>=config.acquireSamples?id:null})
    if(!next){reset(STATES.LOST);return sample(now)}
    last=next;lastValidAt=now;state=STATES.TRACKING;reason='tracked';return sample(now)
  }
  return {accept,sample,reset,markRendered(now){lastRenderAt=now},filter}
}
module.exports={createTrackingState,STATES}
