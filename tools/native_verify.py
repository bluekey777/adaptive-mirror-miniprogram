#!/usr/bin/env python3
"""Local DevTools verification. No upload, publish, phone-preview or real camera use."""
import json,pathlib,subprocess
R=pathlib.Path(__file__).resolve().parents[1];D=R/'docs/d34a';D.mkdir(parents=True,exist_ok=True);results=[]
def call(name,**kw):
 args=['wechatide','-c','Codex',name,'--project',str(R)]
 for k,v in kw.items():args.extend(['--'+k.replace('_','-'),str(v)])
 try:
  r=subprocess.run(args,text=True,capture_output=True,timeout=55);out=r.stdout;start=out.find('{');data=json.loads(out[start:])
 except Exception as e:data={'ok':False,'error':str(e)}
 results.append({'tool':name,'args':{k:str(v) for k,v in kw.items()},'result':data});(D/'native-checks.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n');print(name,data.get('ok'),flush=True);return data
SUMMARY='function(){const p=getCurrentPages().slice(-1)[0],c=p.selectComponent&&p.selectComponent("#hat3d"),t=c&&c.tracker&&c.tracker.filter.get();return {route:p.route,status:p.data.status,error:p.data.errorCode,sceneReady:!!(c&&c.xrScene),modelReady:!!(c&&c.hatNode),materialReady:p.data.materialReady,hasPhoto:p.data.hasPhoto,faceReady:p.data.faceReady,asset:p.selectedStyle&&p.selectedStyle.src,rotation:p.data.rotation,renderer:p.data.rendererBackend,syntheticMatrixConvention:t&&t.matrixConvention,hasSyntheticMatrix:!!(t&&t.transform3d)}}'
def nav(url):call('automation_navigate',action='reLaunch',url=url,wait=2);call('automation_evaluate',fn_source=SUMMARY)
def shot(name):call('simulator_screenshot',path=D/'screenshots'/name,wait=1)
if __name__=='__main__':
 app=json.loads((R/'miniprogram/app.json').read_text())
 for page in app['pages']+['packageHat3d/pages/hat3d/hat3d','packageHat3d/components/hat-tryon-3d/index']:
  for ext in ['wxml','wxss']:call('compile_'+ext,file_path=page+'.'+ext)
 nav('/pages/index/index');shot('native-home.jpg')
 nav('/pages/preferences/preferences?exhibit=1')
 nav('/pages/photo/photo?style=hat-curved-cap&workflow=1');shot('native-2d-cap.jpg')
 call('automation_evaluate',fn_source='function(){const p=getCurrentPages().slice(-1)[0];p.changeStyle({currentTarget:{dataset:{id:"hat-light-bucket"}}});return {route:p.route}}');shot('native-2d-bucket.jpg')
 nav('/pages/live/live?style=hat-curved-cap');shot('native-live-controls.jpg')
 # Native WebGL + simulated numeric anchor, not a camera tracking claim.
 for sign in [-1,1]:
  call('automation_evaluate',fn_source='function(){const p=getCurrentPages().slice(-1)[0];p.stopCamera();p.trackingOpacity=1;const error=p.renderSprite({origin:{x:.3,y:.28},size:{width:.4,height:.5},rollRad:'+str(sign*.3)+'});return {route:p.route,simulatedRollRad:'+str(sign*.3)+',drawError:error,asset:p.selectedStyle.src}}');shot('native-synthetic-roll-'+('negative' if sign<0 else 'positive')+'.jpg')
 nav('/packageHat3d/pages/hat3d/hat3d?inspect=1');shot('native-3d-front.jpg')
 call('automation_evaluate',fn_source='function(){const p=getCurrentPages().slice(-1)[0];p.inspectAngle({currentTarget:{dataset:{yaw:55}}});return {route:p.route,yaw:p.data.inspectYaw}}');shot('native-3d-side.jpg')
 call('automation_evaluate',fn_source=SUMMARY)
 # Use actual page methods: DevTools evaluate can coerce foreign nested array values
 # to numeric-key objects, so direct foreign-array setData is not valid calibration proof.
 call('automation_evaluate',fn_source='function(){const p=getCurrentPages().slice(-1)[0],c=p.selectComponent("#hat3d");p.inspectAngle({currentTarget:{dataset:{yaw:0}}});p.reset();p.calibrate({currentTarget:{dataset:{index:1,step:-.108}}});p.calibrate({currentTarget:{dataset:{index:2,step:-.044}}});return {calibration:c.properties.calibration,occluderMeshes:c.occluder.getComponent(c.sys.GLTF).meshes.length,queue:c.occluder.getComponent(c.sys.GLTF).meshes[0].material.renderQueue}}')
 shot('native-synthetic-occlusion-on.jpg')
 call('automation_evaluate',fn_source='function(){const c=getCurrentPages().slice(-1)[0].selectComponent("#hat3d");c.occluder.getComponent(c.sys.Transform).visible=false;return {proxyVisible:c.occluder.getComponent(c.sys.Transform).visible}}')
 shot('native-synthetic-occlusion-off.jpg')
 call('automation_evaluate',fn_source='function(){const p=getCurrentPages().slice(-1)[0],c=p.selectComponent("#hat3d");p.stop();return {route:p.route,mounted:p.data.mounted,starting:p.data.starting,session:!!c.session,assets:c.loadedAssets.length,faceNode:!!c.faceWrap,raf:c.raf,modelTimer:c.initTimer,sceneTimer:c.sceneTimer,inspectTimer:c.inspectTimer}}')
 nav('/packageHat3d/pages/hat3d/hat3d')
 call('automation_evaluate',fn_source='function(){const p=getCurrentPages().slice(-1)[0];p.reset();p.adjust({currentTarget:{dataset:{axis:"rotation",step:15}}});p.calibrate({currentTarget:{dataset:{index:1,step:.02}}});p.back2D();return {beforeRoute:p.route,rotation:p.data.rotation,calibration:p.modelCalibration.positionOffset[1]}}')
 call('automation_evaluate',fn_source='function(){const p=getCurrentPages().slice(-1)[0];return {route:p.route,rotation:p.data.rotation,backend:p.data.rendererBackend,asset:p.selectedStyle.src,calibration:p.modelCalibration.positionOffset[1],cameraRunning:p.running}}')
 call('get_simulator_console',command='grep -n .')
 nav('/pages/index/index')
