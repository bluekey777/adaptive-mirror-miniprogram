// Column-major matrices, column vectors, +Y up, +Z face-forward.
// VK row matrices enter only through fromVKRow; filtered matrices are already column-major.
const {decomposeRowMatrix,composeColumnMatrix}=require('../../lib/pose-math')
const identity=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
const transpose=m=>Array.from({length:16},(_,i)=>m[(i%4)*4+Math.floor(i/4)])
function fromVKRow(m){const p=decomposeRowMatrix(m);return p?Array.from(composeColumnMatrix(p)):null}
function parts(m){return m&&m.length===16?decomposeRowMatrix(transpose(m)):null}
function validColumnPose(m){const p=parts(m);if(!p)return false;const cols=[m.slice(0,3),m.slice(4,7),m.slice(8,11)];for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)if(Math.abs(cols[a].reduce((s,x,i)=>s+x*cols[b][i],0)/(p.scale[a]*p.scale[b]))>.03)return false;return true}
function multiply(a,b){return Array.from({length:16},(_,n)=>{const r=n%4,c=Math.floor(n/4);let v=0;for(let k=0;k<4;k++)v+=a[r+4*k]*b[k+4*c];return v})}
function poseMatrix({translation=[0,0,0],scale=1,pitch=0,yaw=0,roll=0}={}){const r=Math.PI/360,cx=Math.cos(pitch*r),sx=Math.sin(pitch*r),cy=Math.cos(yaw*r),sy=Math.sin(yaw*r),cz=Math.cos(roll*r),sz=Math.sin(roll*r);return Array.from(composeColumnMatrix({translation,scale:Array.isArray(scale)?scale:[scale,scale,scale],quaternion:[sx*cy*cz+cx*sy*sz,cx*sy*cz-sx*cy*sz,cx*cy*sz+sx*sy*cz,cx*cy*cz-sx*sy*sz]}))}
function transformPoint(m,p){const v=[...p,1];return Array.from({length:3},(_,r)=>v.reduce((s,x,k)=>s+m[r+4*k]*x,0))}
function project(p,model,view,projection){if(![model,view,projection].every(m=>m&&m.length===16&&Array.from(m).every(Number.isFinite)))return null;const m=multiply(projection,multiply(view,model)),v=[...p,1],out=Array.from({length:4},(_,r)=>v.reduce((s,x,k)=>s+m[r+4*k]*x,0));if(out[3]<=1e-6)return null;return {x:(out[0]/out[3]+1)/2,y:(1-out[1]/out[3])/2,z:out[2]/out[3]}}
const mirrorDisplayPoint=(p,mirrored)=>p?{...p,x:mirrored?1-p.x:p.x}:null
module.exports={identity,transpose,fromVKRow,parts,validColumnPose,multiply,poseMatrix,transformPoint,project,mirrorDisplayPoint}
