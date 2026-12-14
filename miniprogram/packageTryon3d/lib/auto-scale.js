// 自动定标：把「脸宽 → 素材世界宽」的换算集中在一处。
//
// 已知量：模型自身的宽度（GLB 包围盒）与它当前的挂载缩放；
// 待定：一张脸对应的素材世界宽应当是多少（RATIO）。这个比值只能从真机上来——
// 在已验证对的姿态下同时记录 landmarks.width 与当时的模型世界宽，两者相除即为 RATIO。
// 填进来之前，本模块不改变任何现有行为。

const MIN_CHANGE = 0.03;     // 差异小于 3% 不动，避免每帧微抖
const MAX_RELATIVE = 0.15;   // 单次最多调整 ±15%，防止异常测量把模型甩飞

// 真机标定：2026-10-18，深灰矩形眼镜在验收通过的状态下量到的脸宽（tracker 单位）。
// 这个数**不是**用来统一定尺寸的——每款镜框/帽子的出厂尺寸要保留，只按脸的大小等比缩放。
const REF_FACE_WIDTH = 1.9137;
const MIN_FACTOR = 0.85;
const MAX_FACTOR = 1.18;

function worldWidth(modelWidth, scale) {
  return modelWidth > 0 && scale > 0 ? modelWidth * scale : null;
}

/**
 * @param {object} input
 * @param {number} input.faceWidth   真机 landmarks.width（tracker 单位）
 * @param {number} input.modelWidth  模型自身宽度（与 faceWidth 同单位换算后的模型单位）
 * @param {number} input.scale      当前挂载缩放
 * @param {number} input.ratio      目标：素材世界宽 / 脸宽
 * @returns {{scale:number, changed:boolean, reason:string}|null}
 */
function suggest({ faceWidth, modelWidth, scale, ratio }) {
  if (!(faceWidth > 0) || !(modelWidth > 0) || !(scale > 0)) return null;
  if (!(ratio > 0)) return null;
  const current = worldWidth(modelWidth, scale);
  const target = ratio * faceWidth;
  if (!current || !Number.isFinite(target)) return null;
  const desired = target / modelWidth;
  const relative = desired / scale;
  if (Math.abs(relative - 1) < MIN_CHANGE) {
    return { scale, changed: false, reason: 'within-tolerance' };
  }
  const clamped = scale * Math.max(1 - MAX_RELATIVE, Math.min(1 + MAX_RELATIVE, relative));
  return {
    scale: Number(clamped.toFixed(6)),
    changed: true,
    reason: relative > 1 ? 'enlarge' : 'shrink',
  };
}

/** 一次真机记录就够定出 RATIO：已知正确的素材世界宽 / 当时的脸宽。 */
function ratioFrom({ measuredWorldWidth, faceWidth }) {
  if (!(measuredWorldWidth > 0) || !(faceWidth > 0)) return null;
  return Number((measuredWorldWidth / faceWidth).toFixed(4));
}

/** 同一张脸的缩放系数：与标定脸一样宽 → 1.0；更宽的脸 → 略大，反之略小。 */
function faceFactor(faceWidth, ref = REF_FACE_WIDTH) {
  if (!(faceWidth > 0) || !(ref > 0)) return 1;
  return Math.max(MIN_FACTOR, Math.min(MAX_FACTOR, faceWidth / ref));
}

module.exports = { suggest, ratioFrom, worldWidth, faceFactor, REF_FACE_WIDTH, MIN_CHANGE, MAX_RELATIVE };
