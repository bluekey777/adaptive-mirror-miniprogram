"""把烘焙在贴图里的白色镜片切掉：按 UV 采样基础色，纯白面片直接删除。

有些用户提供的镜框把镜片画进了同一张 512×512 贴图（没有独立镜片网格），
渲染出来就是两片不透明白块，眼睛完全看不见。删掉这些面片后镜片位置变成真正的
空洞，能透视，镜框和高光完好，且不新增任何贴图字节（Draco 后体积基本不变）。

用法：
  PID=charcoal-flat blender --background --python tools/cut_baked_lens.py
  环境变量 THRESH 控制阈值（默认 0.90，三副实测均可用）

注意：只对"镜片被烘焙进贴图"的资产使用；有独立镜片网格的（如 jeeliz、khronos）
不要跑这个脚本。
"""
import bpy, sys, os, bmesh
from mathutils import Vector

import os
PID=os.environ.get("PID","charcoal-flat")
REPO_ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
src=os.environ.get("SRC", os.path.join(REPO_ROOT, "miniprogram", "packageTryonModels", "assets", f"{PID}.glb"))
out=os.environ.get("OUT", f"/tmp/lens/{PID}-cut.glb")
THRESH=float(os.environ.get("THRESH","0.92"))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]
img=None
for m in ob.data.materials:
    if not (m and m.use_nodes): continue
    bsdf=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'), None)
    if not bsdf: continue
    link=bsdf.inputs['Base Color'].links
    if link and link[0].from_node.type=='TEX_IMAGE':
        img=link[0].from_node.image
    if img: break
print("IMG", img.name, img.size[:])
w,h=img.size
px=list(img.pixels)   # RGBA float

def sample(u,v):
    x=min(w-1,max(0,int(u*w))); y=min(h-1,max(0,int(v*h)))
    i=(y*w+x)*4
    return px[i],px[i+1],px[i+2]

bm=bmesh.new(); bm.from_mesh(ob.data)
uv_layer=bm.loops.layers.uv.active
dead=[]
for f in bm.faces:
    us=[l[uv_layer].uv for l in f.loops]
    cu=sum(u.x for u in us)/len(us); cv=sum(u.y for u in us)/len(us)
    r,g,b=sample(cu,cv)
    if min(r,g,b)>=THRESH: dead.append(f)
print("TOTAL",len(bm.faces),"WHITE",len(dead))
bmesh.ops.delete(bm, geom=dead, context='FACES')
bm.to_mesh(ob.data); bm.free()
ob.data.update()
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_draco_mesh_compression_enable=True,
                          export_draco_mesh_compression_level=6, export_image_format='JPEG', export_image_quality=85)
print("WROTE", out, os.path.getsize(out))
