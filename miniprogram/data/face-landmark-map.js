// VKFaceAnchor points: 106 viewport-normalized {x,y}, official API typings.
// No semantic index table is supplied by the checked official source. Do NOT invent
// eye/temple indexes or substitute MediaPipe indices. This version therefore uses a
// robust geometric principal-axis estimate on the copied point cloud. Named forehead
// and temple coordinates are used only on manually confirmed photos.
module.exports = {
  source:'https://github.com/wechat-miniprogram/api-typings/blob/6092df9100c73b84e140c20b9a42a8e8799e0660/types/wx/lib.wx.api.d.ts#L13919',
  pointCoordinateEvidence:'https://github.com/wechat-miniprogram/miniprogram-demo/blob/0fe5c7df8e90582dd0b89e283df7fe32e04413f9/miniprogram/packageAPI/pages/ar/face-detect/face-detect.js#L97',
  expectedCount:106, coordinateSpace:'VK output viewport normalized, x right, y down',
  semanticIndices:{eyeLeft:null,eyeRight:null,templeLeft:null,templeRight:null,forehead:null},
  rollMethod:'106-point principal axis in display pixels; geometric estimate, not anatomically labelled eye line',
  mediaPipeIndices:null
}
