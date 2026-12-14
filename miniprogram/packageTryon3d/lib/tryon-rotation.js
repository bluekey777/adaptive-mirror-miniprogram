// User rotation is separate from per-model author-space calibration.
const finite=(n,min,max)=>Number.isFinite(n)?Number(Math.max(min,Math.min(max,n)).toFixed(1)):0;
function clean(v={}){return {pitchOffset:finite(v.pitchOffset,-90,90),yawOffset:finite(v.yawOffset,-180,180)};}
function optional(v){const r=clean(v||{});return r.pitchOffset||r.yawOffset?r:{};}
function native(v){const r=clean(v||{});return r.pitchOffset||r.yawOffset?{pitch:r.pitchOffset,yaw:r.yawOffset}:{};}
function mount(v={}){return [finite(v.pitch,-90,90),finite(v.yaw,-180,180),0];}
function wrapYaw(v){return Number((((v+180)%360+360)%360-180).toFixed(1));}
module.exports={clean,optional,native,mount,wrapYaw};
