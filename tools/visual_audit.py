#!/usr/bin/env python3
"""Offline evidence only. Read GLB triangles, audit normals/areas, rasterize with depth.
Requires pinned development-only Pillow/numpy; never runs in the mini program.
"""
import pathlib,json,struct,hashlib,math
import numpy as np
from PIL import Image,ImageDraw
R=pathlib.Path(__file__).resolve().parents[1]; D=R/'docs/d34a'; S=D/'screenshots'; S.mkdir(parents=True,exist_ok=True)
def read_model(path):
 b=path.read_bytes(); n=struct.unpack_from('<I',b,12)[0]; doc=json.loads(b[20:20+n]); binary=b[28+n:]
 def accessor(i):
  a=doc['accessors'][i]; v=doc['bufferViews'][a['bufferView']]; dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]; dim={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
  return np.frombuffer(binary,dtype=dtype,count=a['count']*dim,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,dim)
 meshes=[]
 for m in doc['meshes']:
  for p in m['primitives']:meshes.append((m['name'],accessor(p['attributes']['POSITION']),accessor(p['attributes']['NORMAL']),accessor(p['attributes']['TEXCOORD_0']),accessor(p['indices']).reshape(-1,3),doc['materials'][p.get('material',0)]))
 return meshes
def audit(path):
 meshes=read_model(path); errors=[]; rows=[]
 for name,p,n,uv,idx,mat in meshes:
  area=np.linalg.norm(np.cross(p[idx[:,1]]-p[idx[:,0]],p[idx[:,2]]-p[idx[:,0]]),axis=1)/2
  if not np.isfinite(p).all() or not np.isfinite(n).all():errors.append(name+':nonfinite')
  if np.any(np.abs(np.linalg.norm(n,axis=1)-1)>.001):errors.append(name+':normal not unit')
  if np.any(area<=1e-10):errors.append(name+':degenerate triangle')
  if idx.max()>=len(p):errors.append(name+':index out of bounds')
  if np.any(uv<0) or np.any(uv>1):errors.append(name+':UV out of range')
  rows.append({'name':name,'triangles':len(idx),'minArea':float(area.min()),'bounds':[p.min(axis=0).tolist(),p.max(axis=0).tolist()]})
 return {'file':str(path.relative_to(R)),'status':'FAIL' if errors else 'PASS','errors':errors,'meshes':rows}
def render(angle,name):
 meshes=read_model(R/'miniprogram/packageHat3d/assets/models/baseball-cap-v1.glb'); size=700
 a=math.radians(angle); tilt=math.radians(25); ry=np.array([[math.cos(a),0,math.sin(a)],[0,1,0],[-math.sin(a),0,math.cos(a)]]); rx=np.array([[1,0,0],[0,math.cos(tilt),-math.sin(tilt)],[0,math.sin(tilt),math.cos(tilt)]]); rot=rx@ry
 canvas=np.full((size,size,3),[244,246,247],dtype=np.uint8); zbuf=np.full((size,size),-np.inf); light=np.array([-.35,.65,1.]); light/=np.linalg.norm(light)
 for _,pos,norm,uv,idx,mat in meshes:
  p=pos@rot.T; n=norm@rot.T; coords=np.column_stack((size*.5+p[:,0]*160,size*.61-p[:,1]*160)); base=np.array(mat['pbrMetallicRoughness']['baseColorFactor'][:3]); base=np.power(base,1/2.2)*255
  for t in idx:
   q=coords[t];lo=np.maximum(np.floor(q.min(axis=0)).astype(int),0);hi=np.minimum(np.ceil(q.max(axis=0)).astype(int),size-1)
   if np.any(hi<lo):continue
   x,y=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5); x0,y0=q[0];x1,y1=q[1];x2,y2=q[2];den=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2)
   if abs(den)<1e-8:continue
   u=((y1-y2)*(x-x2)+(x2-x1)*(y-y2))/den;v=((y2-y0)*(x-x2)+(x0-x2)*(y-y2))/den;w=1-u-v; z=u*p[t[0],2]+v*p[t[1],2]+w*p[t[2],2]
   sub=zbuf[lo[1]:hi[1]+1,lo[0]:hi[0]+1]; mask=(u>=-1e-7)&(v>=-1e-7)&(w>=-1e-7)&(z>sub)
   normal=(n[t].mean(axis=0));normal/=max(np.linalg.norm(normal),1e-8); diffuse=.36+.64*max(0,float(normal@light)); color=np.clip(base*diffuse,0,255).astype(np.uint8)
   sub[mask]=z[mask];canvas[lo[1]:hi[1]+1,lo[0]:hi[0]+1][mask]=color
 im=Image.fromarray(canvas);draw=ImageDraw.Draw(im);draw.text((24,24),f'OFFLINE GLB RENDER | yaw={angle} deg | NO CAMERA',fill=(38,54,68));im.save(S/name)
def assets():
 result=[]
 for filename in ['hat-curved-cap-frontal-v2.png','hat-light-bucket-frontal-v2.png']:
  path=R/'miniprogram/assets'/filename;im=Image.open(path).convert('RGBA');alpha=im.getchannel('A');box=alpha.getbbox();w,h=im.size
  row={'file':str(path.relative_to(R)),'size':[w,h],'alphaBounds':box,'transparentPixels':int((np.array(alpha)==0).sum()),'partialAlphaPixels':int(((np.array(alpha)>0)&(np.array(alpha)<255)).sum()),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'action':'unchanged original; no colour threshold deletion; contact anchor is engineering calibration'};result.append(row)
  checker=Image.new('RGBA',im.size);d=ImageDraw.Draw(checker)
  for y in range(0,h,16):
   for x in range(0,w,16):d.rectangle((x,y,x+15,y+15),fill=(235,238,242,255) if (x//16+y//16)%2 else (255,255,255,255))
  checker.alpha_composite(im);d=ImageDraw.Draw(checker);d.rectangle(box,outline=(233,87,75),width=2);v=.83 if 'cap' in filename else .84;d.line((w*.1,h*v,w*.9,h*v),fill=(58,182,147),width=3);d.ellipse((w*.5-5,h*v-5,w*.5+5,h*v+5),fill=(58,182,147));checker.convert('RGB').save(S/('asset-audit-'+filename))
 (D/'asset-audit.json').write_text(json.dumps(result,indent=2)+'\n')
if __name__=='__main__':
 models=[audit(p) for p in (R/'miniprogram/packageHat3d/assets/models').glob('*.glb')];(D/'model-geometry.json').write_text(json.dumps(models,indent=2)+'\n');assets();render(0,'offline-3d-front.png');render(55,'offline-3d-side.png')
 on=S/'native-synthetic-occlusion-on.jpg';off=S/'native-synthetic-occlusion-off.jpg'
 if on.exists() and off.exists():
  a=np.array(Image.open(on))[300:830,40:535].astype(float);b=np.array(Image.open(off))[300:830,40:535].astype(float);changed=int((np.max(np.abs(a-b),axis=2)>30).sum())
  (D/'occlusion-metrics.json').write_text(json.dumps({'type':'native XR-frame, deliberately simulated overlap; no camera; ellipsoid proxy','changedPixelsOver30':changed,'crop':[40,300,535,830],'on':'screenshots/native-synthetic-occlusion-on.jpg','off':'screenshots/native-synthetic-occlusion-off.jpg','physicalFaceFit':'NOT TESTED'},indent=2)+'\n')
 if any(x['status']=='FAIL' for x in models):raise SystemExit(1)
