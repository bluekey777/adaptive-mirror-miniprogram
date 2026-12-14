"""把外部 GLB（混元/下载件）压成仓库能用的形态：Draco 压缩 + JPEG 贴图 + 贴图上限。

在 Blender 里跑，不进小程序运行时：

  blender --background --python tools/convert_glb.py -- <in.glb> <out.glb> [--max-texture 512] [--quality 82]

为什么需要它：混元一次 Normal+PBR 出的是 6000 面、4K PNG、无 Draco 的 27MB 文件，
直接进包会让主包/子包瞬间超限。这里只做三件事——网格 Draco、贴图转 JPEG 并限尺寸、
保留节点变换——不改几何、不改 UV。
"""
import sys, os
import bpy

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if len(argv) < 2:
    raise SystemExit("usage: convert_glb.py -- <in.glb> <out.glb> [--max-texture 512] [--quality 82]")

source, target = os.path.abspath(argv[0]), os.path.abspath(argv[1])
max_texture = int(argv[argv.index("--max-texture") + 1]) if "--max-texture" in argv else 512
quality = int(argv[argv.index("--quality") + 1]) if "--quality" in argv else 82

before = os.path.getsize(source)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)

scaled = []
for image in list(bpy.data.images):
    if image.size[0] == 0 or image.size[1] == 0:
        continue
    longest = max(image.size)
    if longest <= max_texture:
        continue
    factor = max_texture / longest
    size = (max(1, round(image.size[0] * factor)), max(1, round(image.size[1] * factor)))
    image.scale(size[0], size[1])
    scaled.append((image.name, size))

os.makedirs(os.path.dirname(target) or ".", exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=target,
    export_format="GLB",
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_image_format="JPEG",
    export_image_quality=quality,
    export_texcoords=True,
    export_normals=True,
    export_apply=True,
)

after = os.path.getsize(target)
print(
    "CONVERTED "
    + str(
        {
            "source": os.path.basename(source),
            "bytes_before": before,
            "bytes_after": after,
            "ratio": round(after / before, 3) if before else None,
            "textures_scaled": scaled,
            "max_texture": max_texture,
            "quality": quality,
        }
    )
)
