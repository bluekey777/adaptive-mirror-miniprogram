"""Offline previews from original GLBs. Runs in GitHub Actions/Blender; never in the mini program."""
import bpy, json, math, sys, hashlib
from pathlib import Path
from mathutils import Vector, Matrix, Euler
from PIL import Image, ImageDraw
root=Path.cwd()
jobs=json.loads(Path(sys.argv[sys.argv.index("--")+1]).read_text())
out=root/"miniprogram/packageTryon3d/assets/material-thumbnails"
out.mkdir(parents=True,exist_ok=True)
manifest={}
basis=Matrix(((1,0,0),(0,0,-1),(0,1,0)))
for job in jobs:
    source=root/"miniprogram"/job["assetPath"].lstrip("/")
    before=hashlib.sha256(source.read_bytes()).hexdigest()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=job.get("decodedPath",str(source)))
    roots=[o for o in bpy.context.scene.objects if o.parent is None]
    rot=Euler([math.radians(n) for n in job["rotation"]],"XYZ").to_matrix()
    correction=(basis@rot@basis.inverted()).to_4x4()
    for obj in roots: obj.matrix_world=correction@obj.matrix_world
    bpy.context.view_layer.update()
    meshes=[o for o in bpy.context.scene.objects if o.type=="MESH"]
    if not meshes: raise RuntimeError("No meshes: "+job["id"])
    points=[o.matrix_world@Vector(p) for o in meshes for p in o.bound_box]
    lo=Vector([min(p[i] for p in points) for i in range(3)])
    hi=Vector([max(p[i] for p in points) for i in range(3)])
    center=(lo+hi)/2
    extent=max(hi-lo)
    if extent<=0: raise RuntimeError("Empty geometry: "+job["id"])
    normalized=Matrix.Diagonal((2/extent,2/extent,2/extent,1))@Matrix.Translation(-center)
    for obj in roots: obj.matrix_world=normalized@obj.matrix_world
    bpy.context.view_layer.update()
    scene=bpy.context.scene
    scene.render.engine="CYCLES"
    scene.cycles.samples=32
    scene.cycles.use_denoising=False
    scene.render.resolution_x=320
    scene.render.resolution_y=240
    scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.render.image_settings.file_format="PNG"
    scene.render.image_settings.color_mode="RGBA"
    scene.render.image_settings.color_depth="8"
    scene.view_settings.view_transform="Standard"
    scene.world=bpy.data.worlds.new("Preview world")
    scene.world.use_nodes=True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value=(1,1,1,1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value=.45
    camera=bpy.data.cameras.new("Preview camera")
    camera.type="ORTHO"
    cam=bpy.data.objects.new("Preview camera",camera)
    scene.collection.objects.link(cam)
    cam.location=Vector((2.1,-6,2.4))
    cam.rotation_euler=(-cam.location).to_track_quat("-Z","Y").to_euler()
    scene.camera=cam
    bpy.context.view_layer.update()
    points=[o.matrix_world@Vector(p) for o in meshes for p in o.bound_box]
    projected=[cam.matrix_world.inverted()@p for p in points]
    x=[p.x for p in projected];y=[p.y for p in projected]
    camera.ortho_scale=max(max(y)-min(y),(max(x)-min(x))*240/320)*1.22
    cam.location+=cam.rotation_euler.to_matrix()@Vector(((max(x)+min(x))/2,(max(y)+min(y))/2,0))
    for name,loc,power,size in [("Key",(-3,-4,5),450,4),("Fill",(4,-1,2),220,3),("Rim",(0,3,4),350,3)]:
        light=bpy.data.lights.new(name,"AREA");light.energy=power;light.shape="DISK";light.size=size
        obj=bpy.data.objects.new(name,light);scene.collection.objects.link(obj);obj.location=loc
        obj.rotation_euler=(-obj.location).to_track_quat("-Z","Y").to_euler()
    dest=out/(job["id"]+".png")
    scene.render.filepath=str(dest)
    bpy.ops.render.render(write_still=True)
    image=Image.open(dest).convert("RGBA")
    box=image.getchannel("A").getbbox()
    if not box or (box[2]-box[0])<60 or (box[3]-box[1])<15: raise RuntimeError("Blank preview: "+job["id"])
    image.quantize(colors=128,method=Image.Quantize.FASTOCTREE).save(dest,optimize=True)
    if hashlib.sha256(source.read_bytes()).hexdigest()!=before: raise RuntimeError("Source changed")
    manifest[job["id"]]={"thumbnail":"/packageTryon3d/assets/material-thumbnails/"+dest.name,"source":job["assetPath"],"sourceSha256":before,"bytes":dest.stat().st_size}
doc=root/"docs/material-browse"
doc.mkdir(parents=True,exist_ok=True)
(doc/"thumbnail-manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
mapping={key:value["thumbnail"] for key,value in manifest.items()}
(root/"miniprogram/packageTryon3d/data/material-thumbnails.js").write_text("// Generated from original model geometry; see docs/material-browse/thumbnail-manifest.json.\nmodule.exports="+json.dumps(mapping,indent=2)+";\n")
sheet=Image.new("RGB",(5*240,math.ceil(len(jobs)/5)*205),(244,248,251))
draw=ImageDraw.Draw(sheet)
for i,job in enumerate(jobs):
    im=Image.open(out/(job["id"]+".png")).convert("RGBA")
    im.thumbnail((225,170))
    x=(i%5)*240+(240-im.width)//2;y=(i//5)*205+8
    sheet.paste(im,(x,y),im)
    draw.text(((i%5)*240+10,(i//5)*205+180),job["id"],fill=(14,39,68))
sheet.save(doc/"thumbnail-contact-sheet.png",optimize=True)
print("PREVIEWS_COMPLETE "+str(len(manifest)))
