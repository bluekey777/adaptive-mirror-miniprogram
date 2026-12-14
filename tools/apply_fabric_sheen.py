#!/usr/bin/env python3
"""Add KHR_materials_sheen to the soft-fabric headwear GLBs (stdlib only).

Only the GLB JSON chunk is rewritten. The BIN chunk (Draco meshes and JPEG
textures) is copied byte for byte, so geometry, UVs, node transforms and
the verified mount/fit data cannot change. The extension goes into
extensionsUsed only, never extensionsRequired: a runtime that does not know it
ignores it, and Draco stays the single required extension.

  python3 tools/apply_fabric_sheen.py            # apply docs/fabric-sheen/profiles.json
  python3 tools/apply_fabric_sheen.py --remove   # strip sheen again (restore A side)
"""
import json, struct, sys, hashlib, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXT = "KHR_materials_sheen"


def split(data):
    magic, version, length = struct.unpack("<4sII", data[:12])
    if magic != b"glTF" or version != 2 or length != len(data):
        raise SystemExit("not a valid GLB 2.0")
    chunks, off = [], 12
    while off < len(data):
        size, kind = struct.unpack("<I4s", data[off:off + 8])
        chunks.append((kind, data[off + 8:off + 8 + size]))
        off += 8 + size
    if [k for k, _ in chunks] != [b"JSON", b"BIN\x00"]:
        raise SystemExit("unexpected chunk layout")
    return chunks


def join(doc, binary):
    body = json.dumps(doc, separators=(",", ":"), ensure_ascii=False).encode("utf8")
    body += b" " * (-len(body) % 4)
    total = 12 + 8 + len(body) + 8 + len(binary)
    return (struct.pack("<4sII", b"glTF", 2, total)
            + struct.pack("<I4s", len(body), b"JSON") + body
            + struct.pack("<I4s", len(binary), b"BIN\x00") + binary)


def rewrite(data, profile):
    (_, raw), (_, binary) = split(data)
    doc = json.loads(raw)
    used = [x for x in doc.get("extensionsUsed", []) if x != EXT]
    for material in doc["materials"]:
        extensions = material.get("extensions", {})
        extensions.pop(EXT, None)
        if profile:
            extensions[EXT] = {
                "sheenColorFactor": profile["sheenColorFactor"],
                "sheenRoughnessFactor": profile["sheenRoughnessFactor"],
            }
        if extensions:
            material["extensions"] = extensions
        else:
            material.pop("extensions", None)
    if profile:
        used.append(EXT)
    doc["extensionsUsed"] = used
    return join(doc, binary)


def main():
    remove = "--remove" in sys.argv
    profiles = json.loads((ROOT / "docs/fabric-sheen/profiles.json").read_text())["items"]
    for name, profile in profiles.items():
        path = ROOT / profile["asset"]
        before = path.read_bytes()
        after = rewrite(before, None if remove else profile)
        if split(before)[1][1] != split(after)[1][1]:
            raise SystemExit(name + ": BIN chunk changed")
        path.write_bytes(after)
        print(name, len(before), "->", len(after), hashlib.sha256(after).hexdigest())


if __name__ == "__main__":
    main()
