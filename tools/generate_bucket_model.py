"""Original approximate bucket sample; no downloaded product/texture or face data."""
import math,json,struct,hashlib
from generate_hat_model import mesh_grid,write_glb,R

def meshes():
 out=[]
 def wall(u,v,inner=False):
  a=u*math.tau;r=1-.19*v+.035*math.sin(math.pi*v)-(0.025 if inner else 0)
  return [r*math.cos(a),.86*v,1.12*r*math.sin(a)]
 out.append(mesh_grid('bucket-crown-outer',20,96,lambda u,v:wall(u,v),flip=True))
 out.append(mesh_grid('bucket-crown-inner',20,96,lambda u,v:wall(u,v,True),1))
 out.append(mesh_grid('bucket-top',8,96,lambda u,v:[.81*v*math.cos(u*math.tau),.86+.018*(1-v*v),.9072*v*math.sin(u*math.tau)]))
 def brim(u,v,bottom=False):
  a=u*math.tau;r=1+.40*v;drop=.16+.035*max(0,math.sin(a))
  return [r*math.cos(a),-drop*v*v-(.028 if bottom else 0),1.12*r*math.sin(a)]
 out.append(mesh_grid('bucket-brim-top',8,96,lambda u,v:brim(u,v)))
 out.append(mesh_grid('bucket-brim-bottom',8,96,lambda u,v:brim(u,v,True),1,True))
 out.append(mesh_grid('bucket-brim-edge',1,96,lambda u,v:[brim(u,1)[0],brim(u,1)[1]-.028*v,brim(u,1)[2]],2))
 out.append(mesh_grid('bucket-mouth-band',2,96,lambda u,v:[.973*math.cos(u*math.tau),.07*v,1.08976*math.sin(u*math.tau)],1))
 for n in range(3):
  out.append(mesh_grid('bucket-brim-stitch-'+str(n),1,96,lambda u,v,n=n:brim(u,.24+n*.25+v*.002),2))
 return out

if __name__=='__main__':
 target=R/'miniprogram/packageHat3d/assets/models/bucket-hat-v1.glb'
 result=write_glb(meshes(),target)
 blob=target.read_bytes();length=struct.unpack_from('<I',blob,12)[0];doc=json.loads(blob[20:20+length]);bin_start=20+length;data=blob[bin_start+8:]
 palettes=[('sand-cloth',[.62,.57,.49,1]),('sand-inner',[.33,.30,.26,1]),('sand-stitch',[.51,.46,.39,1])]
 for mat,(name,color) in zip(doc['materials'],palettes):mat['name']=name;mat['pbrMetallicRoughness']['baseColorFactor']=color
 doc['asset']['generator']='Scar Mirror d35a original bucket generator';doc['extras']['classification']='approximate 3D sample bucket hat'
 js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
 target.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(data))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(data),b'BIN\x00')+data)
 result.update(bytes=target.stat().st_size,sha256=hashlib.sha256(target.read_bytes()).hexdigest(),license='CC0-1.0',source='original procedural geometry; not scanned/purchased',fitValidation='pending physical-device retest')
 (R/'docs/d35a/bucket-generation.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
