const core=require('../../lib/debug-core'),fit=require('../../lib/eyewear-fit');
Page({
 data:{running:false,authorized:false,permission:'尚未确认',bench:false,version:'EYE-LAB-v1',fit:{x:0,y:0,z:0,scale:1},materialPath:'official',depthColorProbe:false,objectRenderer:'native',mode:'depth',showPoints:false,showAxes:false,showHead:true,headScale:1,position:core.PRESETS.front.slice(),positionText:'0, 0.5, 2.3',benchRotation:'0 0 0',status:{arReady:false,modelLoaded:false,trackerActive:false,fps:'—'},details:'等待场景初始化',modeNote:'先看鼻梁、双眼和镜腿，再轻轻转头。',error:''},
 onLoad(q){const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();const width=info.windowWidth-24,height=info.windowWidth*700/750;this.setData({bench:q.bench==='1',width,height,pixelWidth:Math.round(width*info.pixelRatio),pixelHeight:Math.round(height*info.pixelRatio)});this.epoch=0;},
 onShow(){this.alive=true;this.start();},onHide(){this.alive=false;this.epoch++;this.setData({running:false});},onUnload(){this.alive=false;this.epoch++;},
 async start(){const epoch=++this.epoch;this.setData({error:'',status:{arReady:false,modelLoaded:false,trackerActive:false,fps:'—'}});if(this.data.bench){if(this.alive&&epoch===this.epoch)this.setData({running:true,permission:'固定相机台架：不启动相机'});return}
  try{await new Promise((resolve,reject)=>wx.authorize({scope:'scope.camera',success:resolve,fail:reject}));if(this.alive&&epoch===this.epoch)this.setData({authorized:true,permission:'已授权',running:true});}catch(e){if(this.alive&&epoch===this.epoch)this.setData({permission:'未授权',error:'请允许相机权限后重启。实验只在本机处理画面。'});}},
 restart(){this.epoch++;this.setData({running:false},()=>this.start());},
 settings(){wx.openSetting({success:()=>this.restart()});},
 onStatus({detail}){if(!this.alive||!this.data.running)return;const status=Object.assign({},this.data.status,detail);this.setData({status,error:detail.error===undefined?this.data.error:detail.error,details:JSON.stringify({trackerLocalPosition:status.trackerPosition,trackerRotationRad:status.trackerRotationRad,trackerLocalScale:status.trackerScale,trackerWorldPosition:status.trackerWorldPosition,headLocal:status.headLocal,headWorldPosition:status.headWorldPosition,objectLocal:status.objectLocal,projection:status.projection,materialPath:status.materialPath,materialSampleAt:status.materialSampleAt,headPipeline:status.headPipeline,headAlphaMode:status.headAlphaMode,depthColorProbe:status.depthColorProbe,submittedHeadStates:status.submittedHeadStates,headMaterialReadback:status.renderStates,objectMaterialReadback:status.objectStates},null,2)});},
 useObjectRenderer(e){this.setData({objectRenderer:e.currentTarget.dataset.path});},
 useMaterial(e){this.setData({materialPath:e.currentTarget.dataset.path});},
 copyDiagnostic(){const lab=this.selectComponent('#headLab');const diagnostic=lab&&lab.readDiagnostics?lab.readDiagnostics():{diagnosticSource:'unavailable',error:'当前场景尚未就绪，无法读取实时材质。'};wx.setClipboardData({data:JSON.stringify({version:this.data.version,mode:this.data.mode,materialPath:this.data.materialPath,depthColorProbe:this.data.depthColorProbe,objectRenderer:this.data.objectRenderer,bench:this.data.bench,arReady:this.data.status.arReady,modelLoaded:this.data.status.modelLoaded,trackerActive:diagnostic.trackerActiveNow===undefined?this.data.status.trackerActive:diagnostic.trackerActiveNow,error:this.data.error,diagnostic},null,2)});},
 chooseMode(e){const mode=core.modeState(e.currentTarget.dataset.mode).mode;this.setData({mode,modeNote:{translucent:'观察蓝色头模与真人的重合。此模式不写头模深度。',depth:'头模不显示颜色，但写深度；头前方物体应显示，头后方应按几何隐藏。',off:'头模退出渲染；用于对照同一位置物体是否恢复显示。',stencil:'官方模板对照：按头模屏幕轮廓裁剪，头前方物体也可能被隐藏。'}[mode]});},
 toggle(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});},
 preset(e){const position=core.PRESETS[e.currentTarget.dataset.where].slice();this.setData({position,positionText:position.join(', ')});},
 move(e){const position=this.data.position.slice(),i=Number(e.currentTarget.dataset.axis);position[i]+=Number(e.currentTarget.dataset.delta);const p=core.cleanPosition(position);this.setData({position:p,positionText:p.map(n=>n.toFixed(2)).join(', ')});},
 scale(e){this.setData({headScale:core.cleanScale(this.data.headScale+Number(e.currentTarget.dataset.delta))});},
 adjustFit(e){const a=Object.assign({},this.data.fit),k=e.currentTarget.dataset.key;a[k]+=Number(e.currentTarget.dataset.delta);this.setData({fit:fit.clean(a)});},
 reset(){this.setData({fit:{x:0,y:0,z:0,scale:1},depthColorProbe:false,materialPath:'official',headScale:1,position:core.PRESETS.front.slice(),positionText:core.PRESETS.front.join(', '),benchRotation:'0 0 0',showPoints:false,showAxes:false,showHead:true});},
 rotateBench(e){this.setData({benchRotation:e.currentTarget.dataset.rotation});},
 bench(){wx.redirectTo({url:'/packageArDebug/pages/eyewear/eyewear?bench=1'});},
 live(){wx.redirectTo({url:'/packageArDebug/pages/eyewear/eyewear'});},
 baseline(){wx.redirectTo({url:'/packageArDebug/pages/experiment/experiment'});},
 home(){wx.reLaunch({url:'/pages/index/index'});}
});

