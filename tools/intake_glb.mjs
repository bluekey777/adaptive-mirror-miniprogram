#!/usr/bin/env node
// 混元生3D 等外部 GLB 的入仓体检：只读，不改文件。
// 用法: node tools/intake_glb.mjs <目录或文件...>
// 输出每件的三角形、贴图、体积，以及与已验收棒球帽对齐所需的归一化尺度建议。
import fs from 'node:fs';
import path from 'node:path';

const REF_WIDTH = 0.701;      // baseball-dark 的模型宽度
const REF_SCALE = 3.0583;     // 它的 normalizationProfile.scale
const REF_WORLD_WIDTH = REF_WIDTH * REF_SCALE * 0.96;  // 真机验收过的世界宽

function readGlb(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'glTF') throw Error('不是 GLB');
  const total = b.readUInt32LE(8);
  if (total !== b.length) throw Error('文件长度与头不一致');
  const jsonLen = b.readUInt32LE(12);
  const doc = JSON.parse(b.toString('utf8', 20, 20 + jsonLen));
  return { doc, bytes: b.length };
}

function bbox(doc) {
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const m of doc.meshes || []) for (const p of m.primitives || []) {
    const a = doc.accessors?.[p.attributes?.POSITION];
    if (!a?.min || !a?.max) continue;
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], a.min[i]); max[i] = Math.max(max[i], a.max[i]); }
  }
  return { min, max, size: max.map((v, i) => +(v - min[i]).toFixed(4)) };
}

function triangles(doc) {
  let tris = 0;
  for (const m of doc.meshes || []) for (const p of m.primitives || []) {
    if (p.indices != null) tris += Math.floor((doc.accessors[p.indices]?.count || 0) / 3);
    else tris += Math.floor((doc.accessors[p.attributes.POSITION]?.count || 0) / 3);
  }
  return tris;
}

function report(file) {
  const { doc, bytes } = readGlb(file);
  const ext = doc.extensionsRequired || [];
  const images = doc.images || [];
  const external = images.some(i => i.uri) || (doc.buffers || []).some(b => b.uri);
  const draco = ext.includes('KHR_draco_mesh_compression');
  const box = bbox(doc);
  const w = box.size[0];
  const suggestedScale = w > 0 ? +(REF_WORLD_WIDTH / (w * 0.96)).toFixed(4) : null;
  const issues = [];
  if (!draco) issues.push('缺 Draco');
  if (external) issues.push('有外置资源');
  if (ext.includes('EXT_texture_webp')) issues.push('必须 WebP');
  if (images.some(i => (i.mimeType || '') !== 'image/jpeg') && images.length) issues.push('贴图非 JPEG');
  if (bytes > 400 * 1024) issues.push('体积 >400KB');
  if (triangles(doc) > 20000) issues.push('三角形 >20k');

  return {
    file: path.relative(process.cwd(), file),
    kb: +(bytes / 1024).toFixed(0),
    triangles: triangles(doc),
    images: images.length,
    embedded: !external,
    draco,
    size: box.size,
    suggested: {
      normalizationProfile: { scale: suggestedScale, rotation: [0, 0, 0] },
      assetCoordinateProfile: { pivot: [0, +box.min[1].toFixed(4), +((box.min[2] + box.max[2]) / 2).toFixed(4)] },
      fitProfile: { relativeScale: 1, positionResidual: [0, 0, 0] },
    },
    issues,
  };
}

const targets = [];
for (const arg of process.argv.slice(2)) {
  const st = fs.statSync(arg);
  if (st.isDirectory()) {
    for (const f of fs.readdirSync(arg)) if (f.toLowerCase().endsWith('.glb')) targets.push(path.join(arg, f));
  } else targets.push(arg);
}
if (!targets.length) { console.error('没有找到 .glb'); process.exit(1); }

let bad = 0;
for (const t of targets) {
  try {
    const r = report(t);
    if (r.issues.length) bad++;
    console.log(JSON.stringify(r, null, 1));
  } catch (e) {
    bad++;
    console.log(JSON.stringify({ file: t, error: e.message }));
  }
}
console.log(`\n${targets.length} 个文件，${bad} 个需要处理`);
process.exitCode = bad ? 2 : 0;
