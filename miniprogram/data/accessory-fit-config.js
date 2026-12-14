// Project data, NOT native WeChat fields. UVs measured on unchanged frontal PNGs.
const ASSET_REVISION = 'hat-frontal-1'
const PLACEMENT_VERSION = 'accessory-anchor-1'
const FIT = {
  'hat-curved-cap': {
    styleId: 'hat-curved-cap', assetRevision: ASSET_REVISION, rendererKind: 'sprite-2d',
    src2d: '/assets/hat-curved-cap-frontal-v2.png', sourceWidth: 480, sourceHeight: 352,
    visibleBounds: { x: 35, y: 22, width: 413, height: 312 },
    contactAnchorUV: { u: .5, v: .83 }, contactLeftUV: { u: .1, v: .83 }, contactRightUV: { u: .9, v: .83 },
    contactWidthRatio: .95, offsetFaceUnits: { x: 0, y: .18 },
    scaleLimits: [.4, 2], rotationLimits: [-35, 35],
    supportedPoseRange: { yawRad: .40, pitchRad: .32, rollRad: .65, validation: 'engineering-default-NOT-device-calibrated' },
    model3d: { src: '/packageHat3d/assets/models/baseball-cap-v1.glb', modelRevision: 'baseball-cap-v1',
      occluderSrc: '/packageHat3d/assets/models/face-proxy-canonical-v2.glb', occlusionVersion: 'ellipsoid-canonical-face-2',
      positionOffset: [0, 1.20, .05], rotationOffset: [0, 0, 0], scale: [1.10, .93, 1.05],
      poseConvention: 'vk-row-major-to-xr-column-major-1', units: 'VK canonical head units: reference face width 2.008744; mouth centre Y1.20, Y-up Z-front; requires wearer retest',
      description: '近似三维样帽；有体积帽壳、独立厚帽檐及帽口' }
  },
  'hat-light-bucket': {
    styleId: 'hat-light-bucket', assetRevision: ASSET_REVISION, rendererKind: 'sprite-2d',
    src2d: '/assets/hat-light-bucket-frontal-v2.png', sourceWidth: 480, sourceHeight: 329,
    visibleBounds: { x: 0, y: 36, width: 471, height: 274 },
    contactAnchorUV: { u: .5, v: .84 }, contactLeftUV: { u: .1, v: .84 }, contactRightUV: { u: .9, v: .84 },
    contactWidthRatio: 1.035, offsetFaceUnits: { x: 0, y: .21 },
    scaleLimits: [.4, 2], rotationLimits: [-35, 35],
    supportedPoseRange: { yawRad: .40, pitchRad: .32, rollRad: .65, validation: 'engineering-default-NOT-device-calibrated' }
  }
}
function getAccessoryFit(style) { return style && style.revision === ASSET_REVISION ? FIT[style.id] || null : null }
function currentStyle(style) {
  const c = style && FIT[style.id]
  return c ? { ...style, src: c.src2d, aspect: c.sourceHeight / c.sourceWidth, revision: ASSET_REVISION,
    placementVersion: PLACEMENT_VERSION, note: '正面搭配预览；可调整帽口位置、大小和角度。' } : style
}
module.exports = { ASSET_REVISION, PLACEMENT_VERSION, FIT, getAccessoryFit, currentStyle }
