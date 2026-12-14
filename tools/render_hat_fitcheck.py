"""把 14 件头饰按应用里同一套挂载数学摆到标准头模上，逐件渲正/斜两个视角。

用途：批量眼睛筛查——翻转、量级抄错、明显错位能一眼看出来。**不能代替真机**：
标准头模只有一张脸皮（mediapipe canonical face，无颅骨、无耳），所以"帽冠浮在头上方"
是正常投影，不能当缺陷看。

用法：
  1. node -e "…" 生成 /tmp/fitcheck/hats.json（每条含 id/name/path/anchor/pivot/scale，
     直接取 lib/native-headwear/fit 的 authoring→transform 结果）
  2. blender --background --python tools/render_hat_fitcheck.py
  3. 输出 /tmp/fitcheck/<id>_{0,35}.png
"""
import bpy, json, os, math
from mathutils import Vector, Matrix

ROOT=os.environ.get("MINIPROGRAM_ROOT", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "miniprogram")))
FACE=os.path.join(ROOT,"packageTryonModels/assets/mediapipe-canonical-face.glb")
TRACKER_FACE_WIDTH=1.9137
OUT="/tmp/fitcheck/old"
hats=json.load(open('/tmp/fitcheck/hats.json'))
only=os.environ.get("ONLY")

def gltf_to_blender(v):
    return Vector((v[0], -v[2], v[1]))

def fresh_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=FACE)
    xs=[(ob.matrix_world@v.co).x for ob in bpy.context.scene.objects if ob.type=='MESH' for v in ob.data.vertices]
    k=TRACKER_FACE_WIDTH/(max(xs)-min(xs))
    for ob in list(bpy.context.scene.objects):
        if ob.parent is None:
            ob.scale=(ob.scale[0]*k, ob.scale[1]*k, ob.scale[2]*k)
    return k

def frame_camera(scn, angle_deg):
    pts=[]
    for ob in scn.objects:
        if ob.type=='MESH':
            for v in ob.data.vertices: pts.append(ob.matrix_world@v.co)
    mn=Vector((min(p.x for p in pts),min(p.y for p in pts),min(p.z for p in pts)))
    mx=Vector((max(p.x for p in pts),max(p.y for p in pts),max(p.z for p in pts)))
    c=(mn+mx)/2; size=max(mx.x-mn.x, mx.z-mn.z)*1.15
    cam_data=bpy.data.cameras.new("C")
    cam_data.type='ORTHO'; cam_data.ortho_scale=size
    cam=bpy.data.objects.new("C",cam_data); scn.collection.objects.link(cam); scn.camera=cam
    dist=4.0
    a=math.radians(angle_deg)
    cam.location=(c.x+math.sin(a)*dist, c.y-math.cos(a)*dist, c.z)
    cam.rotation_euler=(math.radians(90),0,a)

def lights(scn):
    for (loc,rot,energy) in [((2,-3,3),(math.radians(50),0,math.radians(35)),400),
                             ((-3,-2,1),(math.radians(75),0,math.radians(-50)),200)]:
        d=bpy.data.lights.new("L",'AREA'); d.energy=energy; d.size=4
        o=bpy.data.objects.new("L",d); scn.collection.objects.link(o); o.location=loc; o.rotation_euler=rot

def render(hat):
    fresh_scene()
    path=os.path.join(ROOT, hat['path'].lstrip('/'))
    before=set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new=[o for o in bpy.context.scene.objects if o not in before]
    anchor=gltf_to_blender(hat['anchor']); pivot=gltf_to_blender(hat['pivot']); s=hat['scale']
    M=Matrix.Translation(anchor) @ Matrix.Diagonal((s,s,s,1)) @ Matrix.Translation(pivot)
    for o in new:
        if o.parent is None: o.matrix_world = M @ o.matrix_world
    scn=bpy.context.scene
    scn.render.engine='BLENDER_EEVEE'
    scn.render.resolution_x=320; scn.render.resolution_y=400; scn.render.film_transparent=False
    scn.world=bpy.data.worlds.new("W"); scn.world.use_nodes=True
    scn.world.node_tree.nodes["Background"].inputs[0].default_value=(0.86,0.88,0.91,1)
    lights(scn)
    outs=[]
    for angle in (0,35):
        frame_camera(scn,angle)
        p=os.path.join(OUT, f"{hat['id']}_{angle}.png")
        scn.render.filepath=p; bpy.ops.render.render(write_still=True); outs.append(p)
    return outs

for h in hats:
    if only and h['id']!=only: continue
    print("OK", h['id'], render(h))
