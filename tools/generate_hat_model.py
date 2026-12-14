#!/usr/bin/env python3
"""Reproducible original approximate 3D sample cap; standard-library-only GLB 2.0.
Model coordinates: Y up, Z front, hat-mouth centre at origin. Ellipse half-width 1.
No face image, remote texture or compressed glTF extension. Not a scanned real product.
"""
import math,struct,json,pathlib,argparse,hashlib
R=pathlib.Path(__file__).resolve().parents[1]
def mesh_grid(name,rows,cols,fn,material=0,flip=False):
 p=[];uv=[];indices=[]
 for j in range(rows+1):
  for i in range(cols+1):p.extend(fn(i/cols,j/rows));uv.extend([i/cols,j/rows])
 for j in range(rows):
  for i in range(cols):
   a=j*(cols+1)+i;b=a+1;c=a+cols+1;d=c+1
   tri=[a,b,c,b,d,c];indices.extend(sum(([tri[k],tri[k+2],tri[k+1]] for k in range(0,6,3)),[]) if flip else tri)
 # Drop zero-area triangles at parametric poles, keeping valid unit normals.
 clean=[]
 for k in range(0,len(indices),3):
  ids=indices[k:k+3];a,b,c=[p[i*3:i*3+3] for i in ids];u=[b[i]-a[i] for i in range(3)];v=[c[i]-a[i] for i in range(3)];cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  if sum(x*x for x in cross)>1e-15:clean.extend(ids)
 indices=clean
 n=[0.]*len(p)
 for k in range(0,len(indices),3):
  ids=indices[k:k+3];a,b,c=[p[i*3:i*3+3] for i in ids];u=[b[i]-a[i] for i in range(3)];v=[c[i]-a[i] for i in range(3)];cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  for idx in ids:
   for i in range(3):n[idx*3+i]+=cross[i]
 for i in range(0,len(n),3):
  l=math.sqrt(sum(x*x for x in n[i:i+3]));n[i:i+3]=[x/l for x in n[i:i+3]] if l>1e-8 else [0,1,0]
 return dict(name=name,positions=p,normals=n,uv=uv,indices=indices,material=material)
def cap_meshes():
 out=[]
 def dome(u,v,inside=False):
  t=u*math.tau;phi=v*math.pi/2;rad=math.sin(phi);k=.975 if inside else 1
  # lightly compressed front panels and six visible seam strips added separately
  return [k*rad*math.cos(t),(.99 if inside else 1.025)*math.cos(phi),k*1.12*rad*math.sin(t)]
 out.append(mesh_grid('cap-shell-outer',32,96,lambda u,v:dome(u,v)))
 out.append(mesh_grid('cap-shell-inner',32,96,lambda u,v:dome(u,v,True),1,True))
 # Front brim: curved across width, projects in +Z, thickness .035 with closed edges.
 def brim(u,v,bottom=False):
  x=(u-.5)*2*.99;back=1.12*math.sqrt(max(0,1-x*x));length=.98*math.sqrt(max(.05,1-(x/1.13)**2));z=back+v*length
  y=-.006-.15*(x/.99)**2*v-.04*v*v-(.035 if bottom else 0)
  return [x,y,z]
 out.append(mesh_grid('brim-top',8,64,lambda u,v:brim(u,v),flip=True))
 out.append(mesh_grid('brim-bottom',8,64,lambda u,v:brim(u,v,True),1))
 for edge in [0,1]:
  out.append(mesh_grid('brim-edge-'+str(edge),1,64,lambda u,v,e=edge:[brim(u,e)[0],brim(u,e)[1]-.035*v,brim(u,e)[2]],1,edge==0))
 for e in [0,1]:out.append(mesh_grid('brim-side-'+str(e),1,8,lambda u,v,e=e:[brim(e,u)[0],brim(e,u)[1]-.035*v,brim(e,u)[2]],1,e==1))
 out.append(mesh_grid('hat-mouth-inner-band',1,96,lambda u,v:[.982*math.cos(u*math.tau),-.035+.075*v,1.10*math.sin(u*math.tau)],1))
 # Six narrow panel seams lie on the curved cap, not on a billboard.
 for panel in range(6):
  out.append(mesh_grid('panel-seam-'+str(panel),32,2,lambda u,v,panel=panel:[p*1.003 for p in dome((panel/6+(u-.5)*.0018)%1,v*.97)],2))
 out.append(mesh_grid('top-button',8,24,lambda u,v:[.085*math.sin(v*math.pi)*math.cos(u*math.tau),1.018+.035*math.cos(v*math.pi),.085*math.sin(v*math.pi)*math.sin(u*math.tau)],2))
 return out
def legacy_face_meshes():
 # Smooth ellipsoid proxy only: no patient geometry, no hair segmentation.
 return [mesh_grid('approximate-face-occluder',24,48,lambda u,v:[.077*math.sin(v*math.pi)*math.cos(u*math.tau),.108*math.cos(v*math.pi)-.008,.073*math.sin(v*math.pi)*math.sin(u*math.tau)],0)]
def face_meshes():
 # Approximate canonical head, not biometric geometry. Matches the coordinate
 # range of the official sample head: X+-1.004, Y-.848..1.891, Z front.
 return [mesh_grid('canonical-head-occluder',24,48,lambda u,v:[.98*math.sin(v*math.pi)*math.cos(u*math.tau),1.36*math.cos(v*math.pi)+.52,1.04*math.sin(v*math.pi)*math.sin(u*math.tau)+.10],0)]
def write_glb(meshes,path,face=False):
 mats=[{'name':'navy-cloth','pbrMetallicRoughness':{'baseColorFactor':[.047,.065,.108,1],'metallicFactor':0,'roughnessFactor':.92},'doubleSided':True},{'name':'dark-inner-band','pbrMetallicRoughness':{'baseColorFactor':[.025,.034,.055,1],'metallicFactor':0,'roughnessFactor':1},'doubleSided':True},{'name':'navy-seam','pbrMetallicRoughness':{'baseColorFactor':[.085,.109,.155,1],'metallicFactor':0,'roughnessFactor':.95},'doubleSided':True}]
 doc={'asset':{'version':'2.0','generator':'Scar Mirror d34a reproducible approximate cap generator'},'scene':0,'scenes':[{'nodes':list(range(len(meshes)))}],'nodes':[],'meshes':[],'materials':mats,'buffers':[{'byteLength':0}],'bufferViews':[],'accessors':[],'extras':{'classification':'approximate face proxy' if face else 'approximate 3D sample cap','license':'CC0-1.0','coordinates':'Y up, Z front, cap mouth origin','noExternalAssets':True}}
 data=bytearray()
 def acc(values,typ,comp,target):
  while len(data)%4:data.append(0)
  offset=len(data);fmt='H' if comp==5123 else 'f';data.extend(struct.pack('<'+fmt*len(values),*values));view=len(doc['bufferViews']);doc['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':len(data)-offset,'target':target});dims={'VEC3':3,'VEC2':2,'SCALAR':1}[typ]
  a={'bufferView':view,'componentType':comp,'count':len(values)//dims,'type':typ}
  if typ=='VEC3':a.update(min=[min(values[i::3]) for i in range(3)],max=[max(values[i::3]) for i in range(3)])
  idx=len(doc['accessors']);doc['accessors'].append(a);return idx
 for m in meshes:
  pos=acc(m['positions'],'VEC3',5126,34962);normal=acc(m['normals'],'VEC3',5126,34962);uv=acc(m['uv'],'VEC2',5126,34962);inds=acc(m['indices'],'SCALAR',5123,34963)
  doc['nodes'].append({'mesh':len(doc['meshes']),'name':m['name']});doc['meshes'].append({'name':m['name'],'primitives':[{'attributes':{'POSITION':pos,'NORMAL':normal,'TEXCOORD_0':uv},'indices':inds,'material':m['material']}]})
 doc['buffers'][0]['byteLength']=len(data);js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*((-len(js))%4);data+=b'\x00'*((-len(data))%4)
 binary=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(data))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(data),b'BIN\x00')+data
 path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(binary)
 return {'file':str(path.relative_to(R)),'triangles':sum(len(m['indices'])//3 for m in meshes),'vertices':sum(len(m['positions'])//3 for m in meshes),'bytes':len(binary),'sha256':hashlib.sha256(binary).hexdigest(),'externalTextures':False}
if __name__=='__main__':
 result=[write_glb(cap_meshes(),R/'miniprogram/packageHat3d/assets/models/baseball-cap-v1.glb'),write_glb(face_meshes(),R/'miniprogram/packageHat3d/assets/models/face-proxy-canonical-v2.glb',True)]
 out=R/'docs/d34a/model-generation.json';out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
