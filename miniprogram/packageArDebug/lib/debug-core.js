// Independent lab; no production calibration or storage dependencies.
const HEAD_URL='https://mmbizwxaminiprogram-1258344707.cos.ap-guangzhou.myqcloud.com/xr-frame/demo/face.glb';
const BOUNDS={min:[-1.004372,-.848122,-1.016646],max:[1.004372,1.890516,1.483029]};
const HEAD_TRANSFORM={position:[0,0,0],rotation:[0,0,0],scale:[1,1,1]};
const PRESETS={front:[0,.5,2.3],back:[0,.5,-1.5]};
const POINTS=Array.from({length:106},(_,i)=>i);
function modeState(mode){if(!['translucent','depth','off','stencil'].includes(mode))mode='translucent';return {mode,headVisible:mode!=='off',depthAware:mode==='depth'};}
function renderStates(mode,role){
 const base={renderQueue:role==='head'?10:20,cullOn:false,depthTestOn:true,depthTestComp:2,depthWrite:true,colorWrite:15,blendOn:false,stencilTestOn:false};
 if(role==='head'){
  if(mode==='translucent')Object.assign(base,{renderQueue:3000,depthWrite:false,blendOn:true,blendSrcRGB:4,blendDstRGB:5,blendSrcAlpha:1,blendDstAlpha:5});
  if(mode==='off')Object.assign(base,{depthWrite:false,colorWrite:16,blendOn:true,blendSrcRGB:0,blendDstRGB:1,blendSrcAlpha:0,blendDstAlpha:1});
  if(mode==='depth')Object.assign(base,{colorWrite:16,blendOn:true,blendSrcRGB:0,blendDstRGB:1,blendSrcAlpha:0,blendDstAlpha:1});
  if(mode==='stencil')Object.assign(base,{depthWrite:false,colorWrite:16,stencilTestOn:true,stencilComp:7,stencilRef:1,stencilReadMask:1,stencilWriteMask:1,stencilPass:1,stencilFail:2,stencilZFail:1});
 }else if(role.startsWith('axis'))Object.assign(base,{renderQueue:4000,depthWrite:false,depthTestOn:false});
 else if(mode==='stencil')Object.assign(base,{stencilTestOn:true,stencilComp:6,stencilRef:1,stencilReadMask:1,stencilWriteMask:0,stencilPass:1,stencilFail:1,stencilZFail:1});
 if(role==='object-native')base.renderQueue=2000;
 return base;
}
// Keep native depth pass in the ordinary geometry interval, before cube2000.
// AR-background interference is a hypothesis until phone confirmation.
function nativeDepthStates(colorProbe){return {renderQueue:1990,cullOn:false,depthTestOn:true,depthTestComp:2,depthWrite:true,colorWrite:colorProbe?15:16,blendOn:false,stencilTestOn:false};}
function guardedDepthStates(colorProbe){return Object.assign({},nativeDepthStates(colorProbe),{blendOn:true,blendFunc:0,blendSrcRGB:colorProbe?1:0,blendDstRGB:colorProbe?0:1,blendSrcAlpha:colorProbe?1:0,blendDstAlpha:colorProbe?0:1});}
function cleanPosition(a){return [0,.5,0].map((d,i)=>{const n=Number(a&&a[i]);return Math.max([-2,-1.5,-3][i],Math.min([2,2.5,3][i],Number.isFinite(n)?n:d))});}
function cleanScale(s){const n=Number(s);return Number.isFinite(n)?Math.max(.5,Math.min(1.4,n)):1;}
function createFpsMeter(){let start=null,count=0,last=null;return {tick(now){if(!Number.isFinite(now))return null;if(start===null||now<last){start=now;count=0;last=now;return null}if(now===last)return null;last=now;count++;if(now-start<600)return null;const fps=Math.round(count*1000/(now-start));start=now;count=0;return fps},reset(){start=null;last=null;count=0}};}
function clipStatus(p){const available=Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);return {available,point:available?p:null,inside:available&&Math.abs(p[0])<=1&&Math.abs(p[1])<=1&&p[2]>=-1&&p[2]<=1};}
module.exports={guardedDepthStates,nativeDepthStates,clipStatus,HEAD_URL,BOUNDS,HEAD_TRANSFORM,PRESETS,POINTS,modeState,renderStates,cleanPosition,cleanScale,createFpsMeter};

