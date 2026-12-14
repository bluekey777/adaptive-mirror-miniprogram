// Patient-flow files are allowed to change on top of the verified renderer.
// Glasses, cap, pose3d and the official depth shell stay outside this list.
const SHELL = [
  'miniprogram/pages/index/index.js',
  'miniprogram/pages/index/index.wxml',
  'miniprogram/pages/index/index.wxss',
  'miniprogram/pages/index/index.json',
  'miniprogram/packageTryon3d/pages/home/home.js',
  'miniprogram/packageTryon3d/pages/home/home.wxml',
  'miniprogram/packageTryon3d/pages/home/home.wxss',
  'miniprogram/packageTryon3d/pages/home/home.json',
  'miniprogram/packageTryon3d/pages/live-ar/live-ar.js',
  'miniprogram/packageTryon3d/pages/live-ar/live-ar.wxml',
  'miniprogram/packageTryon3d/pages/live-ar/live-ar.wxss',
  'miniprogram/packageTryon3d/pages/live-ar/live-ar.json'
];
function absorb(set) {
  for (const file of SHELL) set.add(file);
  return set;
}
module.exports = { SHELL, absorb };
