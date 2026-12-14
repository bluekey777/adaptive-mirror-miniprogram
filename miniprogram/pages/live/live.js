const kumoTheme=require('../../lib/kumo-theme')
const {createTrackingState} = require('../../lib/tracking-state')
const {isHatModel}=require('../../data/hat-models')
const {adaptFaceAnchor,toLegacyAnchor,createClock} = require('../../lib/face-tracker-adapter')
const {computeAccessoryTransform,writeNdcVertices,poseSupported} = require('../../lib/accessory-transform')
const { DEVELOPMENT_MODE } = require('../../data/runtime-mode')
const { openPage } = require('../../lib/navigation')
const { getStore, cleanAdjust } = require('../../lib/demo-store')
const { previewItems, snapshot, savePlan } = require('../../lib/preview-workflow')
const { getStyle, STYLES } = require('../../data/styles')
const { computePlacement, toNdc, readAdjustStep } = require('../../lib/placement')
// Archived experiment: these assets are deliberately outside the active package.
// tools/pack_fringe_for_wechat.py can rebuild them if this route is resumed.
const FRINGE_3D_TEXTURE_SRC = '/assets/fringe-strands.png'
const FRINGE_3D_MESH_SRC = 'assets/fringe3d.bin'

// Single shared source: it is how a phone screen proves which build is running.
const { BUILD_TAG } = require('../../data/build')
const ENABLE_3D_EXPERIMENTS = false

const CAMERA_VERTEX = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
uniform mat3 u_displayTransform;
varying vec2 v_texCoord;
void main() {
  vec3 p = u_displayTransform * vec3(a_position, 0.0);
  gl_Position = vec4(p, 1.0);
  v_texCoord = a_texCoord;
}`
const CAMERA_FRAGMENT = `
precision highp float;
uniform sampler2D u_y;
uniform sampler2D u_uv;
varying vec2 v_texCoord;
void main() {
  vec4 yColor = texture2D(u_y, v_texCoord);
  vec4 uvColor = texture2D(u_uv, v_texCoord);
  float y = yColor.r;
  float u = uvColor.r - 0.5;
  float v = uvColor.a - 0.5;
  gl_FragColor = vec4(y + 1.402*v, y - 0.344*u - 0.714*v, y + 1.772*u, 1.0);
}`
const SPRITE_VERTEX = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
varying vec2 v_texCoord;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); v_texCoord = a_texCoord; }`
const SPRITE_FRAGMENT = `
precision mediump float;
uniform sampler2D u_sprite;
varying vec2 v_texCoord;
uniform float u_opacity;
void main() { vec4 c = texture2D(u_sprite, v_texCoord); gl_FragColor = vec4(c.rgb,c.a*u_opacity); }`
const CURVED_HAIR_VERTEX = `
attribute vec3 a_position;
attribute vec2 a_texCoord;
uniform mat4 u_projection;
uniform mat4 u_view;
uniform mat4 u_head;
uniform float u_scale;
uniform float u_flipX;
uniform vec2 u_offset;
varying vec2 v_texCoord;
void main() {
  vec3 local = vec3(a_position.x * u_flipX, a_position.yz) * u_scale + vec3(u_offset, 0.0);
  gl_Position = u_projection * u_view * u_head * vec4(local, 1.0);
  v_texCoord = a_texCoord;
}`

const NO_RENDERED_FRAME_TIMEOUT_MS = 4000
const STALE_ANCHOR_TIMEOUT_MS = 1000
const STABLE_ANCHOR_SAMPLES = 3

// Adjustment ranges remain wide until fit is checked across multiple poses and testers.
const ADJUST_LIMITS = { offsetX: 0.8, offsetY: 1.5, scaleMin: 0.4, scaleMax: 2.0 }

function clampNumber(value, min, max) { return Math.max(min, Math.min(max, value)) }

function inspectFaceAnchor(anchor) {
  if (!anchor || !anchor.origin || !anchor.size) return { ok: false, reason: 'ANCHOR_GEOMETRY_MISSING' }
  const { x, y } = anchor.origin
  const { width, height } = anchor.size
  if (![x, y, width, height].every(Number.isFinite) || width < 0.05 || height < 0.05 || width > 0.9 || height > 0.9) {
    return { ok: false, reason: 'ANCHOR_GEOMETRY_INVALID' }
  }
  if (x < -0.03 || y < -0.03 || x + width > 1.03 || y + height > 1.03) {
    return { ok: false, reason: 'ANCHOR_OUT_OF_VIEW' }
  }
  return {
    ok: true,
    box: { centerX: x + width / 2, centerY: y + height / 2, width, height },
    // Plain numeric copy for rendering. The original object remained readable in the
    // d5 probe, so we do not claim object recycling as the earlier failure's cause.
    snapshot: { origin: { x, y }, size: { width, height } }
  }
}

function fieldShape(value) {
  if (value == null) return '无'
  if (Array.isArray(value) || ArrayBuffer.isView(value)) return `数组${value.length}`
  return typeof value
}

function anchorDiagnostics(anchor) {
  return anchor ? `角度:${fieldShape(anchor.angle)} 置信度:${fieldShape(anchor.confidence)}` : '锚点为空'
}

// Inspect only whether an in-memory 3D face pose is present. Never log or persist its
// values. The official 3D face demo reads a 16-element anchor.transform after
// update3DMode({ open3d: true }); availability on this Honor device remains untested.
function finitePoseMatrix(anchor) {
  const matrix = anchor && anchor.transform
  if (!matrix || matrix.length !== 16) return null
  for (let i = 0; i < 16; i += 1) if (!Number.isFinite(matrix[i])) return null
  return matrix
}

function rotationPart(matrix) {
  return [matrix[0], matrix[1], matrix[2], matrix[4], matrix[5], matrix[6], matrix[8], matrix[9], matrix[10]]
}

// VK's face transform is row-major in the official 3D face example. WebGL's
// uniformMatrix4fv consumes column-major storage, so transpose its memory layout.
function rowToColumnMatrix(source) {
  const result = new Float32Array(16)
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) result[column * 4 + row] = source[row * 4 + column]
  }
  return result
}

// Technical geometry only: a textured convex shell around a generic face. The PNG
// contains no true side/back hair data, so this cannot be graded as a natural 3D wig.
function curvedHairGeometry() {
  const columns = 28
  const rows = 32
  const vertices = []
  const point = (u, v) => {
    const x = (u - 0.5) * 2.15
    const y = 1.78 - 2.45 * v
    const side = Math.sqrt(Math.max(0, 1 - (x / 1.28) ** 2))
    const crownToFace = 0.25 + 0.95 * Math.sin(Math.PI * Math.min(1, v * 0.85 + 0.12))
    const z = 0.15 + crownToFace * side
    return [x, y, z, u, v]
  }
  const emit = (a, b, c) => { vertices.push(...a, ...b, ...c) }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const u0 = column / columns
      const u1 = (column + 1) / columns
      const v0 = row / rows
      const v1 = (row + 1) / rows
      const topLeft = point(u0, v0)
      const topRight = point(u1, v0)
      const bottomLeft = point(u0, v1)
      const bottomRight = point(u1, v1)
      emit(topLeft, topRight, bottomLeft)
      emit(bottomLeft, topRight, bottomRight)
    }
  }
  return new Float32Array(vertices)
}

// Fixed local binary format produced by tools/pack_fringe_for_wechat.py:
// 8-byte marker, uint32 version, uint32 vertex count, then x/y/z/u/v float32.
function decodeLayeredHair(data) {
  if (!(data instanceof ArrayBuffer) || data.byteLength < 16 || (data.byteLength - 16) % 20 !== 0) return null
  const view = new DataView(data)
  const magic = 'YJHAIR3D'
  for (let i = 0; i < magic.length; i += 1) if (view.getUint8(i) !== magic.charCodeAt(i)) return null
  const version = view.getUint32(8, true)
  const count = view.getUint32(12, true)
  if (version !== 1 || count < 3 || count > 100000 || count % 3 !== 0 || data.byteLength !== 16 + count * 20) return null
  const vertices = new Float32Array(data, 16, count * 5)
  for (let i = 0; i < vertices.length; i += 1) if (!Number.isFinite(vertices[i])) return null
  return vertices
}

function safeErrorCode(error, fallback) {
  const candidate = error && (error.errCode !== undefined ? error.errCode : error.code)
  if ((typeof candidate === 'string' || typeof candidate === 'number') && String(candidate).length <= 48) {
    return `${fallback}:${String(candidate).replace(/[^a-zA-Z0-9_.-]/g, '_')}`
  }
  return fallback
}

// Numeric WebGL error codes carry no user data; the symbolic name is for readability.
const GL_ERROR_NAMES = {
  1280: 'INVALID_ENUM',
  1281: 'INVALID_VALUE',
  1282: 'INVALID_OPERATION',
  1285: 'OUT_OF_MEMORY',
  1286: 'INVALID_FRAMEBUFFER_OPERATION',
  37442: 'CONTEXT_LOST_WEBGL'
}

// Only the exception *type* is kept. Messages, stacks and values may carry paths,
// pixel data or face coordinates and are deliberately never recorded.
function safeErrorType(error) {
  const name = error && error.name
  if (typeof name === 'string' && /^[A-Za-z]{1,24}$/.test(name)) return name
  return typeof error
}

function glErrorTag(gl) {
  let code = 0
  try { code = gl.getError() } catch (_err) { return 'GLQUERY_THROW' }
  if (!code) return ''
  return `${GL_ERROR_NAMES[code] || 'GL_UNKNOWN'}${code}`
}

// GL error flags are sticky. Clear anything pending so each stage reports its own error
// instead of an error left behind by an earlier stage.
function clearGlErrors(gl) {
  try { for (let i = 0; i < 8; i += 1) { if (gl.getError() === 0) break } } catch (_err) {}
}

// Texture *shape* only (which planes exist), never pixel content.
function textureShapeTag(texture) {
  if (!texture) return 'null'
  return `${texture.yTexture ? 'y1' : 'y0'}${texture.uvTexture ? 'uv1' : 'uv0'}${texture.texture ? 'rgb1' : 'rgb0'}`
}

function stageFailureCode(stage, failure) {
  if (!failure) return `${stage}_UNKNOWN`
  return failure.detail ? `${stage}_${failure.code}_${failure.detail}` : `${stage}_${failure.code}`
}

function makeProgram(gl, vertexSource, fragmentSource) {
  const compile = (type, source) => {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader)
      throw new Error('shader-compile')
    }
    return shader
  }
  const vertex = compile(gl.VERTEX_SHADER, vertexSource)
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource)
  const program = gl.createProgram()
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    throw new Error('program-link')
  }
  return program
}

Page({
  data: {
    active: false, starting: false, faceVisible: false, cameraDenied: false, cameraError: false,
    cameraStatus: '未启动', faceStatus: '等待单人脸', fps: 0, trackPercentLabel: '—',
    stickerPercentLabel: '—', lostFrameLabel: '0', poseRejectLabel: '0', anchorInfoLabel: '等待锚点', errorCode: '', showOriginal: false,
    diagnosticCameraOnly: false, textureFormLabel: '—', anchorRefLabel: '—', buildTag: BUILD_TAG + " · d34d-face-visible", spriteFlip: false,
    developmentMode:DEVELOPMENT_MODE, fineOpen: false, catalogAll: true, previewItems: [], selectedId: '', editingPlan: false, materialReady: false, debugOpen: false,
    poseProbeLabel: '未检测', poseProbeEnabled: false, poseReady: false, experimental3D: false,
    styleName: '', styleNote: '', styleRegion: '',
    curvedStatus: '未开启', layered3D: false, layeredStatus: '素材加载中',
    canvasWidth: 320, canvasHeight: 560,
    offsetX: 0, offsetY: 0, scale: 1, rotation:0,rotationLabel:'0°',rendererBackend:'sprite-2d',rendererStatus:'pending',trackingLabel:'IDLE',filterLabel:'—',poseCapability:'等待人脸',
    offsetXLabel: '0%', offsetYLabel: '0%', scaleLabel: '100%'
  },

  onLoad(options = {}) {
    this.pageDestroyed = false
    this.selectedStyle = getStyle(options.style, (() => { const p = getStore().getPreview(); return p && p.styleIds[0] === options.style ? p.assetRevision : undefined })())
    this.setData({ styleName: this.selectedStyle.name, styleNote: this.selectedStyle.note,
      styleRegion: this.selectedStyle.region })
    this.clock = createClock();this.tracker=createTrackingState();this.spriteVertices=new Float32Array(16)
    this.adjustmentCache = {};this.backendAdjustmentCache={};this.calibrationCache={}
    this.setData({ selectedId: this.selectedStyle.id, catalogAll: !options.workflow && !options.restore,
      previewItems: previewItems(!options.workflow && !options.restore), editingPlan: Boolean(getStore().getEditingId()) })
    const saved = getStore().getPreview()
    const same=saved&&saved.mode==='live'&&saved.styleIds[0]===this.selectedStyle.id
    this.modelCalibration=same?saved.modelCalibration:null;this.backendAdjustments=same?saved.backendAdjustments||{}:{}
    this.pending3D = !!(same && saved.rendererBackend==='xr-hat-3d')
    if(same)this.applySavedAdjustment(this.pending3D?this.backendAdjustments['sprite-2d']:saved.adjustments[this.selectedStyle.id])
    if(this.pending3D)this.setData({faceStatus:'此计划保存了三维帽饰，可点三维试戴继续。'})
    this.pageVisible = true
    this.sessionEpoch = 0
    this.destroyedSessions = new WeakSet()
    this.starting = false
    this.running = false
    this.poseRejected = 0
    let info = {}
    try { info = wx.getSystemInfoSync() } catch (_err) {}
    let sdkVersion = '未知'
    try { sdkVersion = wx.getAppBaseInfo().SDKVersion || '未知' } catch (_err) { sdkVersion = info.SDKVersion || '未知' }
    this.setData({ deviceLabel: `${info.brand || ''} ${info.model || ''} / ${info.system || ''}`.trim() || '未知', sdkVersion })
  },

  onShow() { kumoTheme.apply(this); this.pageVisible = true; this.setData({ editingPlan: Boolean(getStore().getEditingId()), previewItems: previewItems(this.data.catalogAll) }) },

  onReady() {
    wx.createSelectorQuery().select('#liveCanvas').fields({ node: true, size: true }).exec(result => {
      if (this.pageDestroyed) return
      const item = result && result[0]
      if (!item || !item.node) return
      this.canvas = item.node
      const info = wx.getSystemInfoSync()
      this.pixelRatio = info.pixelRatio || 1
      this.cssWidth = item.width
      this.cssHeight = item.height
      this.canvas.width = Math.round(item.width * this.pixelRatio)
      this.canvas.height = Math.round(item.height * this.pixelRatio)
      this.gl = this.canvas.getContext('webgl', { alpha: false, antialias: false })
      if (!this.gl) {
        this.setData({ cameraError: true, cameraStatus: 'WebGL 不可用' })
        return
      }
      try {
        this.initRenderer()
        this.setData({ canvasWidth: item.width, canvasHeight: item.height, cameraStatus: '待启动' })
      } catch (_err) {
        this.setData({ cameraError: true, cameraStatus: '渲染初始化失败' })
      }
    })
  },

  initRenderer() {
    const gl = this.gl
    this.cameraProgram = makeProgram(gl, CAMERA_VERTEX, CAMERA_FRAGMENT)
    this.spriteProgram = makeProgram(gl, SPRITE_VERTEX, SPRITE_FRAGMENT)
    this.cameraBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cameraBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      1,1, 1,1,  -1,1, 0,1,  1,-1, 1,0,  -1,-1, 0,0
    ]), gl.STATIC_DRAW)
    this.spriteBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1,1, 1,1,  1,1, 0,1,  -1,-1, 1,0,  1,-1, 0,0
    ]), gl.DYNAMIC_DRAW)
    this.spriteTexture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.spriteTexture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.spriteLocations={p:gl.getAttribLocation(this.spriteProgram,'a_position'),t:gl.getAttribLocation(this.spriteProgram,'a_texCoord'),sprite:gl.getUniformLocation(this.spriteProgram,'u_sprite'),opacity:gl.getUniformLocation(this.spriteProgram,'u_opacity')}
    this.cameraLocations={p:gl.getAttribLocation(this.cameraProgram,'a_position'),t:gl.getAttribLocation(this.cameraProgram,'a_texCoord'),matrix:gl.getUniformLocation(this.cameraProgram,'u_displayTransform'),y:gl.getUniformLocation(this.cameraProgram,'u_y'),uv:gl.getUniformLocation(this.cameraProgram,'u_uv')}
    this.loadSprite()
    // The 3D study is paused. Keep its code for reproducibility but do not
    // allocate or upload an unused texture on the patient's camera path.
    if (!ENABLE_3D_EXPERIMENTS) return
    // Optional local 3D hair texture; failure leaves the proven 2D path intact.
    try {
      this.strandTexture = gl.createTexture()
      if (!this.strandTexture) throw new Error('texture-unavailable')
      gl.bindTexture(gl.TEXTURE_2D, this.strandTexture)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      this.strandImage = this.canvas.createImage()
      const strandImage = this.strandImage
      strandImage.onload = () => {
        if (!this.gl || this.strandImage !== strandImage) return
        try {
          clearGlErrors(gl)
          gl.bindTexture(gl.TEXTURE_2D, this.strandTexture)
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, strandImage)
          const glTag = glErrorTag(gl)
          if (glTag) throw new Error('texture-upload')
          this.strandReady = true
          this.setData({ layeredStatus: '素材就绪，可开启实验' })
        } catch (_err) {
          this.setData({ layeredStatus: '局部刘海纹理不可用，二维模式仍可使用' })
        }
      }
      strandImage.onerror = () => {
        if (this.strandImage === strandImage) this.setData({ layeredStatus: '局部刘海纹理读取失败，二维模式仍可使用' })
      }
      strandImage.src = FRINGE_3D_TEXTURE_SRC
    } catch (_err) {
      this.setData({ layeredStatus: '局部刘海纹理初始化失败，二维模式仍可使用' })
    }
  },

  async startCamera() {
    if (this.starting || this.running || this.data.active) return
    if (!this.gl || !this.cameraProgram || !this.spriteReady) {
      this.reportCameraError('渲染或刘海素材未就绪', 'RENDERER_NOT_READY')
      return
    }
    this.starting = true
    const epoch = ++this.sessionEpoch
    this.setData({ starting: true, cameraDenied: false, cameraError: false, cameraStatus: '正在申请相机权限…', errorCode: '' })
    const isCurrentStart = () => this.starting && this.sessionEpoch === epoch && this.pageVisible !== false
    try {
      if (typeof wx.requirePrivacyAuthorize === 'function') {
        await new Promise((resolve, reject) => wx.requirePrivacyAuthorize({ success: resolve, fail: reject }))
      }
      if (!isCurrentStart()) return
      const settings = await new Promise(resolve => wx.getSetting({ success: resolve, fail: () => resolve({ authSetting: {} }) }))
      if (!isCurrentStart()) return
      if (settings.authSetting && settings.authSetting['scope.camera'] === false) {
        this.starting = false
        this.setData({ starting: false, cameraDenied: true, cameraStatus: '相机权限已拒绝', errorCode: 'CAMERA_PERMISSION_DENIED' })
        return
      }
      if (!settings.authSetting || settings.authSetting['scope.camera'] !== true) {
        await new Promise((resolve, reject) => wx.authorize({ scope: 'scope.camera', success: resolve, fail: reject }))
      }
      if (!isCurrentStart()) return
    } catch (error) {
      if (!isCurrentStart()) return
      this.starting = false
      this.reportCameraError('相机权限未允许', safeErrorCode(error, 'CAMERA_PERMISSION_DENIED'), true)
      return
    }

    let session = null
    try {
      this.tracker.reset();this.lastTrackerDataAt=0;this.trackerEventIntervalMs=0;this.trackingPose=null;this.trackingOpacity=0
      this.faceAnchor = null
      this.anchorCandidate = null
      this.anchorStreak = 0
      this.lastAnchorAt = 0
      this.cameraTextureForm = null
      this.cameraTextureProbe = ''
      this.faceAnchorRef = null
      this.anchorRefChecked = false
      this.poseProbeEnabled = false
      this.poseProbeBasis = null
      this.poseMatrix = null
      if (this.poseProbeTimer) clearTimeout(this.poseProbeTimer)
      this.poseProbeTimer = null
      this.setData({ poseProbeLabel: '未检测', poseProbeEnabled: false, poseReady: false, experimental3D: false, curvedStatus: '未开启', layered3D: false, layeredStatus: this.strandReady ? '素材就绪，可开启实验' : '素材加载中' })
      session = wx.createVKSession({
        track: { face: { mode: 1 } },
        cameraPosition: 1,
        version: 'v1',
        gl: this.gl
      })
      this.session = session
      session.on('addAnchors', anchors => this.acceptAnchors(anchors, epoch, session))
      session.on('updateAnchors', anchors => this.acceptAnchors(anchors, epoch, session))
      session.on('removeAnchors', () => this.acceptAnchors([], epoch, session))
      const startupTimer = setTimeout(() => {
        if (this.starting && this.sessionEpoch === epoch && this.session === session) {
          this.failSession('VisionKit 启动超时', 'VK_START_TIMEOUT', epoch, session)
        }
      }, 10000)
      this.startupTimer = startupTimer
      session.start(error => {
        clearTimeout(startupTimer)
        if (this.startupTimer === startupTimer) this.startupTimer = null
        const stillCurrent = this.sessionEpoch === epoch && this.session === session && this.pageVisible !== false
        if (!stillCurrent) {
          if (this.session !== session) this.destroySession(session)
          return
        }
        // Ignore an unexpected duplicate success callback for the already-running session.
        if (this.running && this.session === session) return
        if (!this.starting) return
        if (error) {
          this.failSession('VisionKit 启动失败', safeErrorCode(error, 'VK_START_FAILED'), epoch, session)
          return
        }
        this.starting = false
        this.running = true
        try{if(session.update3DMode)session.update3DMode({open3d:true})}catch(_){}
        this.resetMetrics()
        this.lastRenderedFrameAt = Date.now()
        this.frameWatchdog = setInterval(() => this.checkFrameHealth(epoch, session), 500)
        this.setData({ active: true, starting: false, cameraDenied: false, cameraError: false, cameraStatus: '相机已启动', errorCode: '' })
        this.scheduleFrame(epoch, session)
      })
    } catch (error) {
      if (this.sessionEpoch !== epoch || !this.starting || this.pageVisible === false) {
        if (session && this.session !== session) this.destroySession(session)
        return
      }
      this.failSession('此设备无法启动 VisionKit', safeErrorCode(error, 'VK_CREATE_OR_START_THROW'), epoch, session)
    }
  },

  acceptAnchors(anchors, epoch, session) {
    if (this.sessionEpoch !== epoch || this.session !== session || !this.running) return
    this.lastAnchorAt = Date.now()
    const now=this.clock(),vp={width:this.canvas.width,height:this.canvas.height}
    const poses=Array.isArray(anchors)?anchors.map(a=>adaptFaceAnchor(a,now,vp)):null
    this.trackerEventIntervalMs=this.lastTrackerDataAt?Math.round(now-this.lastTrackerDataAt):0;this.lastTrackerDataAt=now
    const result=this.tracker.accept(poses,now)
    this.syncTracking(result,anchors&&anchors.length>1)
  },
  syncTracking(result,multiple=false) {
    this.trackingPose=result.pose;this.trackingOpacity=result.opacity
    this.lastValidAnchorAt=result.lastValidAt
    const supported=result.pose&&poseSupported(this.selectedStyle,result.pose)
    this.faceAnchor=supported?toLegacyAnchor(result.pose):null
    const visible=!!this.faceAnchor&&result.opacity>0
    const status=multiple?'请保持画面中只有一张脸':!supported&&result.pose?'请回到正面再比较搭配':result.state==='TRACKING'?'正在跟随人脸':result.state==='ACQUIRING'?'正在确认人脸位置…':result.state==='BRIEF_LOSS'?'请保持面部在画面内':'请将面部移到画面中央'
    const capability=result.pose?(result.pose.quality.hasPose3d?'三维姿态可用':result.pose.quality.hasLandmarks?'关键点倾斜估计':'仅人脸框'):'等待人脸'
    if(this.data.faceVisible!==visible||this.data.faceStatus!==status||this.data.trackingLabel!==result.state||this.data.poseCapability!==capability)
      this.setData({faceVisible:visible,faceStatus:status,trackingLabel:result.state,filterLabel:result.filter.state,poseCapability:capability,errorCode:'',rendererStatus:visible?'ready':'pending'})
  },

  // Evidence only, recorded once per session on the first successful sticker draw.
  // This tests whether the platform anchor object is still readable at draw time, which
  // is exactly what VK_SPRITE_ANCHOR_SHAPE reported. Only a boolean is kept.
  recordAnchorRefState() {
    if (this.anchorRefChecked || !this.faceAnchorRef) return
    this.anchorRefChecked = true
    let readable = false
    try {
      const ref = this.faceAnchorRef
      readable = Boolean(ref && ref.origin && ref.size) &&
        Number.isFinite(ref.size.width) && Number.isFinite(ref.size.height)
    } catch (_err) {
      readable = false
    }
    this.setData({ anchorRefLabel: readable ? '绘制时仍可读' : '绘制时已失效' })
  },

  resetMetrics() {
    this.poseRejected = 0
    this.metrics = { cameraFrames: 0, validAnchorFrames: 0, stickerDrawFrames: 0, lostFrames: 0, fpsFrames: 0, fpsStart: Date.now() }
    this.setData({ fps: 0, trackPercentLabel: '0%', stickerPercentLabel: '0%', lostFrameLabel: '0', poseRejectLabel: '0', anchorInfoLabel: '等待锚点' })
  },

  scheduleFrame(epoch, session) {
    if (!this.isRunningSession(epoch, session)) return
    try {
      this.rafId=session.requestAnimationFrame(() => {this.rafId=null;this.drawFrame(epoch, session)})
    } catch (error) {
      this.failSession('相机帧调度失败', safeErrorCode(error, 'VK_RAF_SCHEDULE_THROW'), epoch, session)
    }
  },

  isRunningSession(epoch, session) {
    return this.running && this.sessionEpoch === epoch && this.session === session && this.pageVisible !== false
  },

  drawFrame(epoch, session) {
    if (!this.isRunningSession(epoch, session) || !this.gl) return

    // Stage 1: frame acquisition. Reported separately so a failing getVKFrame()
    // can never be confused with a failing draw call.
    let frame = null
    try {
      frame = session.getVKFrame(this.canvas.width, this.canvas.height)
    } catch (error) {
      this.failSession('相机取帧失败', `VK_FRAME_GET_THROW_${safeErrorType(error)}`, epoch, session)
      return
    }

    if (frame) {
      // Stage 2: camera texture resolution and the YUV quad draw.
      let cameraFailure = null
      try {
        cameraFailure = this.renderCamera(frame)
      } catch (error) {
        cameraFailure = { code: 'RENDER_THROW', detail: safeErrorType(error) }
      }
      if (cameraFailure) {
        this.failSession('相机画面绘制失败', stageFailureCode('VK_CAMERA', cameraFailure), epoch, session)
        return
      }

      const now = Date.now()
      this.lastRenderedFrameAt = now

      // Stage 3 + 4: sticker draw and frame metrics, each reported on its own.
      try {
        const metrics = this.metrics
        metrics.cameraFrames += 1
        metrics.fpsFrames += 1
        const tracking=this.tracker.sample(this.clock());this.syncTracking(tracking)
        const anchorFresh = this.faceAnchor && this.trackingOpacity>0
        if (anchorFresh) {
          metrics.validAnchorFrames += 1
          // diagnosticCameraOnly keeps the camera path running but never enters the
          // sticker path: the A/B control for separating frame/camera failures from
          // sticker failures on a real device.
          if (!this.data.showOriginal && !this.data.diagnosticCameraOnly && this.spriteReady) {
            let spriteFailure = null
            try {
              if (this.data.layered3D && this.poseMatrix) {
                spriteFailure = this.renderLayeredHair(frame)
                if (spriteFailure) {
                  this.setData({ layered3D: false, layeredStatus: `局部刘海已回退（${spriteFailure.code}）` })
                  spriteFailure = this.renderSprite(this.faceAnchor)
                }
              } else if (this.data.experimental3D && this.poseMatrix) {
                spriteFailure = this.renderCurvedHair(frame)
                if (spriteFailure) {
                  // The experiment must not take down the working 2D camera path.
                  this.setData({ experimental3D: false, curvedStatus: `3D绘制已回退（${spriteFailure.code}）` })
                  spriteFailure = this.renderSprite(this.faceAnchor)
                }
              } else {
                spriteFailure = this.renderSprite(this.faceAnchor)
              }
            } catch (error) {
              spriteFailure = { code: 'RENDER_THROW', detail: safeErrorType(error) }
            }
            if (spriteFailure) {
              this.failSession('刘海贴图绘制失败', stageFailureCode('VK_SPRITE', spriteFailure), epoch, session)
              return
            }
            metrics.stickerDrawFrames += 1
            this.tracker.markRendered(this.clock())
          }
        } else {
          metrics.lostFrames += 1
        }
        this.updateMetrics(now)
      } catch (error) {
        this.failSession('帧指标更新失败', `VK_METRICS_UPDATE_THROW_${safeErrorType(error)}`, epoch, session)
        return
      }

      if (this.cameraTextureForm && this.cameraTextureForm !== this.data.textureFormLabel) {
        this.setData({ textureFormLabel: this.cameraTextureForm })
      }
    }
    this.scheduleFrame(epoch, session)
  },

  updateMetrics(now) {
    const metrics = this.metrics
    if (!metrics || now - metrics.fpsStart < 1000) return
    const elapsed = now - metrics.fpsStart
    const fps = Math.round(metrics.fpsFrames * 1000 / elapsed)
    const trackPercent = metrics.cameraFrames ? Math.round(metrics.validAnchorFrames * 100 / metrics.cameraFrames) : 0
    const stickerPercent = metrics.cameraFrames ? Math.round(metrics.stickerDrawFrames * 100 / metrics.cameraFrames) : 0
    this.setData({
      fps,
      filterLabel:this.tracker?this.tracker.filter.diagnostics().state:'—',
      anchorInfoLabel:this.tracker?(()=>{const a=this.tracker.sample(this.clock()).acquisition;return `识别 ${a.valid}/${a.received} · 确认 ${a.samples}/3 · 编号变化 ${a.idChanges} · 间隔 ${this.trackerEventIntervalMs||0}ms · ${a.reason}`})():'等待锚点',
      trackPercentLabel: `${trackPercent}% (${metrics.validAnchorFrames}/${metrics.cameraFrames})`,
      stickerPercentLabel: `${stickerPercent}% (${metrics.stickerDrawFrames}/${metrics.cameraFrames})`,
      lostFrameLabel: String(metrics.lostFrames),
      poseRejectLabel: String(this.poseRejected || 0)
    })
    metrics.fpsFrames = 0
    metrics.fpsStart = now
  },

  checkFrameHealth(epoch, session) {
    if (!this.isRunningSession(epoch, session)) return
    const now = Date.now()
    if(this.tracker)this.syncTracking(this.tracker.sample(this.clock()))
    if (this.faceAnchor && now - this.lastAnchorAt > STALE_ANCHOR_TIMEOUT_MS) {
      this.faceAnchor = null
      this.poseMatrix = null
      this.anchorCandidate = null
      this.anchorStreak = 0
      this.setData({ faceVisible: false, faceStatus: '人脸锚点超时，贴图已隐藏' })
    }
    if (now - this.lastRenderedFrameAt > NO_RENDERED_FRAME_TIMEOUT_MS) {
      this.failSession('持续没有可渲染相机帧', 'NO_RENDERED_FRAME_TIMEOUT', epoch, session)
    }
  },

  reportCameraError(message, code, denied = false) {
    this.setData({ starting: false, active: false, faceVisible: false, cameraError: !denied, cameraDenied: denied, cameraStatus: message, errorCode: code })
    // Only a phase/code is logged. Frames, paths, coordinates and image content are never logged.
    console.warn('[mini-program-camera]', code)
  },

  // Returns null on success, or { code, detail } describing the first failing sub-step.
  resolveCameraTexture(frame) {
    const gl = this.gl
    const usable = texture => Boolean(texture && texture.yTexture && texture.uvTexture)
    if (this.cameraTextureForm === 'yuv') return frame.getCameraTexture(gl, 'yuv')
    if (this.cameraTextureForm === 'plain') return frame.getCameraTexture(gl)
    // The fragment shader samples separate Y and UV planes, so the documented explicit
    // form is tried first. The bare call is kept as a fallback so this cannot regress a
    // camera path that already worked, and whichever form the runtime accepts is latched
    // and reported as evidence rather than assumed.
    let yuvOutcome = 'ok'
    let texture = null
    try { texture = frame.getCameraTexture(gl, 'yuv') } catch (error) { yuvOutcome = `throw_${safeErrorType(error)}` }
    if (usable(texture)) {
      this.cameraTextureForm = 'yuv'
      this.cameraTextureProbe = 'yuv=ok'
      return texture
    }
    yuvOutcome = texture ? `shape_${textureShapeTag(texture)}` : yuvOutcome
    let plainOutcome = 'ok'
    let plainTexture = null
    try { plainTexture = frame.getCameraTexture(gl) } catch (error) { plainOutcome = `throw_${safeErrorType(error)}` }
    if (usable(plainTexture)) {
      this.cameraTextureForm = 'plain'
      this.cameraTextureProbe = `yuv=${yuvOutcome};plain=ok`
      return plainTexture
    }
    plainOutcome = plainTexture ? `shape_${textureShapeTag(plainTexture)}` : plainOutcome
    this.cameraTextureForm = 'none'
    this.cameraTextureProbe = `yuv=${yuvOutcome};plain=${plainOutcome}`
    return null
  },

  renderCamera(frame) {
    const gl = this.gl
    let cameraTexture = null
    try {
      cameraTexture = this.resolveCameraTexture(frame)
    } catch (error) {
      return { code: 'TEX_THROW', detail: safeErrorType(error) }
    }
    if (!cameraTexture || !cameraTexture.yTexture || !cameraTexture.uvTexture) {
      return { code: 'TEX_SHAPE', detail: this.cameraTextureProbe || textureShapeTag(cameraTexture) }
    }
    let transform = null
    try {
      transform = frame.getDisplayTransform()
    } catch (error) {
      return { code: 'XFORM_THROW', detail: safeErrorType(error) }
    }
    if (!transform || typeof transform.length !== 'number' || transform.length !== 9) {
      return { code: 'XFORM_SHAPE', detail: `len${transform && typeof transform.length === 'number' ? transform.length : 'na'}` }
    }
    clearGlErrors(gl)
    try {
      gl.viewport(0, 0, this.canvas.width, this.canvas.height)
      gl.disable(gl.BLEND)
      gl.clearColor(0.08, 0.11, 0.12, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(this.cameraProgram)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cameraBuffer)
      const p = this.cameraLocations.p
      const t = this.cameraLocations.t
      if (p < 0 || t < 0) return { code: 'ATTR', detail: `p${p}t${t}` }
      gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 16, 0)
      gl.enableVertexAttribArray(t); gl.vertexAttribPointer(t, 2, gl.FLOAT, false, 16, 8)
      gl.uniformMatrix3fv(this.cameraLocations.matrix, false, transform)
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cameraTexture.yTexture)
      gl.uniform1i(this.cameraLocations.y, 0)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, cameraTexture.uvTexture)
      gl.uniform1i(this.cameraLocations.uv, 1)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    } catch (error) {
      return { code: 'DRAW_THROW', detail: safeErrorType(error) }
    }
    const glTag = glErrorTag(gl)
    if (glTag) return { code: 'DRAW_GL', detail: glTag }
    return null
  },

  // Returns null on success, or { code, detail } describing the first failing sub-step.
  renderSprite(anchor) {
    const gl = this.gl
    const origin = anchor && anchor.origin
    const size = anchor && anchor.size
    const widthOk = Boolean(size) && size.width > 0
    const heightOk = Boolean(size) && size.height > 0
    if (!origin || !size || !widthOk || !heightOk) {
      // Field-presence flags only; no coordinate values.
      return { code: 'ANCHOR_SHAPE', detail: `${origin ? 'o1' : 'o0'}${size ? 's1' : 's0'}w${widthOk ? 1 : 0}h${heightOk ? 1 : 0}` }
    }
    const texture = this.spriteTexture
    if (!this.spriteProgram || !this.spriteBuffer || !texture) return { code: 'RESOURCE_MISSING' }
    const style = this.selectedStyle || getStyle()
    // The sticker must keep its PNG pixel aspect on the real, non-square preview box, so
    // placement is computed in pixels first and only then converted to NDC.
    const canvas = this.canvas
    const viewport = canvas && Number.isFinite(canvas.width) && Number.isFinite(canvas.height) &&
      canvas.width > 0 && canvas.height > 0 ? { width: canvas.width, height: canvas.height } : null
    if (!viewport) return { code: 'VIEWPORT_MISSING' }
    const transform=computeAccessoryTransform(style,anchor,viewport,this.data)
    if(!transform)return {code:'PLACEMENT_INVALID'}
    const vertices=writeNdcVertices(transform,viewport,this.spriteVertices)
    if(!vertices)return {code:'PLACEMENT_INVALID'}
    clearGlErrors(gl)
    // Sub-stage A: vertex buffer upload. Separated from the draw so a buffer problem is
    // distinguishable from a state/attribute/shader problem.
    try {
      // The PNG is uploaded without UNPACK_FLIP_Y_WEBGL. d6 mapped v=1 to the top
      // screen edge, visibly turning the crown upside down. Match PNG top to quad top.
      // Reuse per-page vertex storage; head roll and user angle are already applied.
      gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices)
    } catch (error) {
      return { code: 'BUFFER_THROW', detail: safeErrorType(error) }
    }
    const bufferGlTag = glErrorTag(gl)
    if (bufferGlTag) return { code: 'BUFFER_GL', detail: bufferGlTag }
    // Sub-stage B: program, attributes, texture bind and draw call.
    try {
      gl.useProgram(this.spriteProgram)
      const p = this.spriteLocations.p
      const t = this.spriteLocations.t
      if (p < 0 || t < 0) return { code: 'ATTR', detail: `p${p}t${t}` }
      gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 16, 0)
      gl.enableVertexAttribArray(t); gl.vertexAttribPointer(t, 2, gl.FLOAT, false, 16, 8)
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1i(this.spriteLocations.sprite, 2)
      gl.uniform1f(this.spriteLocations.opacity,this.trackingOpacity===undefined?1:this.trackingOpacity)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.disable(gl.BLEND)
    } catch (error) {
      return { code: 'DRAW_THROW', detail: safeErrorType(error) }
    }
    const glTag = glErrorTag(gl)
    if (glTag) return { code: 'DRAW_GL', detail: glTag }
    return null
  },

  initCurvedRenderer() {
    if (this.curvedProgram && this.curvedBuffer) return null
    const gl = this.gl
    let program = null
    let buffer = null
    try {
      clearGlErrors(gl)
      program = makeProgram(gl, CURVED_HAIR_VERTEX, SPRITE_FRAGMENT)
      buffer = gl.createBuffer()
      if (!buffer) throw new Error('buffer-unavailable')
      const geometry = curvedHairGeometry()
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW)
      const glTag = glErrorTag(gl)
      if (glTag) throw new Error('buffer-gl')
      this.curvedProgram = program
      this.curvedBuffer = buffer
      this.curvedVertexCount = geometry.length / 5
      return null
    } catch (error) {
      try { if (buffer) gl.deleteBuffer(buffer) } catch (_err) {}
      try { if (program) gl.deleteProgram(program) } catch (_err) {}
      return { code: 'INIT_FAILED', detail: safeErrorType(error) }
    }
  },

  initLayeredRenderer() {
    if (this.layeredProgram && this.layeredBuffer) return null
    const gl = this.gl
    let program = null
    let buffer = null
    try {
      if (!wx.getFileSystemManager) return { code: 'FILE_API_MISSING' }
      const raw = wx.getFileSystemManager().readFileSync(FRINGE_3D_MESH_SRC)
      const geometry = decodeLayeredHair(raw)
      if (!geometry) return { code: 'MESH_INVALID' }
      clearGlErrors(gl)
      program = makeProgram(gl, CURVED_HAIR_VERTEX, SPRITE_FRAGMENT)
      buffer = gl.createBuffer()
      if (!buffer) throw new Error('buffer-unavailable')
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW)
      if (glErrorTag(gl)) throw new Error('buffer-gl')
      this.layeredProgram = program
      this.layeredBuffer = buffer
      this.layeredVertexCount = geometry.length / 5
      return null
    } catch (error) {
      try { if (buffer) gl.deleteBuffer(buffer) } catch (_err) {}
      try { if (program) gl.deleteProgram(program) } catch (_err) {}
      return { code: 'INIT_FAILED', detail: safeErrorType(error) }
    }
  },

  renderCurvedHair(frame) {
    return this.render3DHair(frame, this.curvedProgram, this.curvedBuffer, this.curvedVertexCount, this.spriteTexture)
  },

  renderLayeredHair(frame) {
    if (!this.strandReady || !this.layeredProgram || !this.layeredBuffer) return { code: 'RESOURCE_MISSING' }
    return this.render3DHair(frame, this.layeredProgram, this.layeredBuffer, this.layeredVertexCount, this.strandTexture)
  },

  render3DHair(frame, program, buffer, vertexCount, texture) {
    const camera = frame && frame.camera
    const head = this.poseMatrix
    if (!camera || !head || !finitePoseMatrix({ transform: head })) return { code: 'POSE_OR_CAMERA_MISSING' }
    if (!program || !buffer || !texture || !Number.isInteger(vertexCount) || vertexCount < 3) return { code: 'RESOURCE_MISSING' }
    let projection = null
    let view = null
    try {
      projection = camera.getProjectionMatrix(0.01, 1000)
      view = camera.viewMatrix
    } catch (error) {
      return { code: 'CAMERA_MATRIX_THROW', detail: safeErrorType(error) }
    }
    const valid = matrix => matrix && matrix.length === 16 && Array.from(matrix).every(Number.isFinite)
    if (!valid(view) || !valid(projection)) return { code: 'CAMERA_MATRIX_SHAPE' }
    const gl = this.gl
    clearGlErrors(gl)
    try {
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      const position = gl.getAttribLocation(program, 'a_position')
      const texCoord = gl.getAttribLocation(program, 'a_texCoord')
      if (position < 0 || texCoord < 0) return { code: 'ATTR', detail: `p${position}t${texCoord}` }
      gl.enableVertexAttribArray(position)
      gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 20, 0)
      gl.enableVertexAttribArray(texCoord)
      gl.vertexAttribPointer(texCoord, 2, gl.FLOAT, false, 20, 12)
      // The official XRFrame example passes frame.camera matrices directly. Only the
      // row-major face anchor is transposed before uploading to WebGL.
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'u_projection'), false, new Float32Array(projection))
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'u_view'), false, new Float32Array(view))
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'u_head'), false, rowToColumnMatrix(head))
      gl.uniform1f(gl.getUniformLocation(program, 'u_scale'), this.data.scale)
      gl.uniform1f(gl.getUniformLocation(program, 'u_flipX'), this.data.spriteFlip ? -1 : 1)
      gl.uniform2f(gl.getUniformLocation(program, 'u_offset'), this.data.offsetX * 2, -this.data.offsetY * 2)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1i(gl.getUniformLocation(program, 'u_sprite'), 2)
      gl.disable(gl.CULL_FACE)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      gl.drawArrays(gl.TRIANGLES, 0, vertexCount)
      gl.disable(gl.BLEND)
    } catch (error) {
      return { code: 'DRAW_THROW', detail: safeErrorType(error) }
    }
    const glTag = glErrorTag(gl)
    if (glTag) return { code: 'DRAW_GL', detail: glTag }
    return null
  },

  // Axis whitelist + finite step: an unknown axis used to fall through to `scale`, and a
  // non-numeric step would have propagated NaN into both the labels and the renderer.
  adjust(event) {
    const guard = readAdjustStep(event.currentTarget.dataset.axis, event.currentTarget.dataset.step)
    if (!guard) return
    const next = { offsetX: this.data.offsetX, offsetY: this.data.offsetY, scale: this.data.scale,rotation:this.data.rotation }
    if (guard.axis === 'x') next.offsetX = clampNumber(next.offsetX + guard.step, -ADJUST_LIMITS.offsetX, ADJUST_LIMITS.offsetX)
    else if (guard.axis === 'y') next.offsetY = clampNumber(next.offsetY + guard.step, -ADJUST_LIMITS.offsetY, ADJUST_LIMITS.offsetY)
    else if (guard.axis === 'scale') next.scale = clampNumber(next.scale + guard.step, ADJUST_LIMITS.scaleMin, ADJUST_LIMITS.scaleMax)
    else if(guard.axis==='rotation')next.rotation=clampNumber(next.rotation+guard.step,-35,35)
    else return
    this.setData({ ...next, offsetXLabel: `${Math.round(next.offsetX*100)}%`, offsetYLabel: `${Math.round(next.offsetY*100)}%`, scaleLabel: `${Math.round(next.scale*100)}%`,rotationLabel:`${Math.round(next.rotation)}°` })
  },

  // Hairpieces are handed. Letting the tester flip the sweep in one tap means the correct
  // orientation gets measured on the device instead of guessed in code.
  toggleSpriteFlip() {
    this.setData({ spriteFlip: !this.data.spriteFlip })
  },

  toggleExperimental3D() {
    if (!this.running || !this.poseMatrix) return
    if (this.data.experimental3D) {
      this.setData({ experimental3D: false, curvedStatus: '已返回二维基线' })
      return
    }
    const failure = this.initCurvedRenderer()
    if (failure) {
      this.setData({ curvedStatus: `3D实验无法启动（${failure.code}）` })
      return
    }
    this.setData({ experimental3D: true, layered3D: false, curvedStatus: '弧面实验已开启（造型未验收）' })
  },

  toggleLayered3D() {
    if (!this.running || !this.poseMatrix) return
    if (this.data.layered3D) {
      this.setData({ layered3D: false, layeredStatus: '已返回二维基线' })
      return
    }
    if (!this.strandReady) {
      this.setData({ layeredStatus: '局部刘海纹理尚未就绪，二维模式仍可使用' })
      return
    }
    const failure = this.initLayeredRenderer()
    if (failure) {
      this.setData({ layeredStatus: `局部刘海无法启动（${failure.code}）` })
      return
    }
    this.setData({ layered3D: true, experimental3D: false, layeredStatus: '局部分层刘海已开启（外观待真机评审）' })
  },

  resetAdjust() {
    this.setData({ offsetX: 0, offsetY: 0, scale: 1, rotation:0,rotationLabel:'0°', spriteFlip: false, offsetXLabel: '0%', offsetYLabel: '0%', scaleLabel: '100%' })
  },

  // Real-device A/B control: keeps frame acquisition and the camera draw running while
  // never entering the sticker path. Sticky across stop/start so a repeat run needs no
  // re-toggling, and it never survives leaving the page.
  toggleDiagnosticCameraOnly() {
    this.setData({ diagnosticCameraOnly: !this.data.diagnosticCameraOnly })
  },

  // Diagnostics (FPS / anchor / texture chips) stay collapsed by default: they are for
  // troubleshooting reports. Errors remain visible; the build tag is in diagnostics.
  toggleDebugPanel() {
    this.setData({ debugOpen: !this.data.debugOpen })
  },

  // Historical pose probe is kept for diagnostics, but is not used by this
  // single-view release and has no visible control.
  probe3DTracking() {
    if (!this.running || !this.session || this.poseProbeEnabled) return
    const session = this.session
    const epoch = this.sessionEpoch
    if (typeof session.update3DMode !== 'function') {
      this.setData({ poseProbeLabel: '当前接口无3D模式' })
      return
    }
    this.poseProbeEnabled = true
    this.poseProbeBasis = null
    this.setData({ poseProbeEnabled: true, poseProbeLabel: '等待3D姿态矩阵…' })
    try {
      const result = session.update3DMode({ open3d: true })
      if (result && typeof result.then === 'function') {
        result.catch(error => {
          if (this.sessionEpoch !== epoch || this.session !== session) return
          this.poseProbeEnabled = false
          this.poseMatrix = null
          if (this.poseProbeTimer) clearTimeout(this.poseProbeTimer)
          this.poseProbeTimer = null
          this.setData({ poseProbeEnabled: false, poseReady: false, experimental3D: false, layered3D: false, poseProbeLabel: `3D模式启动失败（${safeErrorType(error)}）` })
        })
      }
    } catch (error) {
      this.poseProbeEnabled = false
      this.poseMatrix = null
      this.setData({ poseProbeEnabled: false, poseReady: false, experimental3D: false, layered3D: false, poseProbeLabel: `3D模式启动失败（${safeErrorType(error)}）` })
      return
    }
    this.poseProbeTimer = setTimeout(() => {
      if (this.sessionEpoch !== epoch || this.session !== session || this.poseProbeBasis) return
      this.setData({ poseProbeLabel: '8秒内未观察到3D矩阵' })
    }, 8000)
  },

  observe3DPose(anchor) {
    if (!this.poseProbeEnabled) return
    const matrix = finitePoseMatrix(anchor)
    if (!matrix) {
      this.poseMatrix = null
      if (this.data.layered3D && this.data.layeredStatus !== '等待3D姿态，暂用二维基线') {
        this.setData({ layeredStatus: '等待3D姿态，暂用二维基线' })
      }
      if (this.data.experimental3D && this.data.curvedStatus !== '等待3D姿态，暂用二维基线') {
        this.setData({ curvedStatus: '等待3D姿态，暂用二维基线' })
      }
      return
    }
    this.poseMatrix = Array.from(matrix)
    if (this.data.layered3D && this.data.layeredStatus === '等待3D姿态，暂用二维基线') {
      this.setData({ layeredStatus: '局部分层刘海已开启（外观待真机评审）' })
    }
    if (this.data.experimental3D && this.data.curvedStatus === '等待3D姿态，暂用二维基线') {
      this.setData({ curvedStatus: '弧面实验已开启（造型未验收）' })
    }
    if (this.poseProbeTimer) clearTimeout(this.poseProbeTimer)
    this.poseProbeTimer = null
    const current = rotationPart(matrix)
    if (!this.poseProbeBasis) {
      this.poseProbeBasis = current
      this.setData({ poseReady: true, poseProbeLabel: '3D矩阵可用；请轻转头' })
      return
    }
    if (this.data.poseProbeLabel === '转头时姿态矩阵有变化') return
    let difference = 0
    for (let i = 0; i < current.length; i += 1) difference += (current[i] - this.poseProbeBasis[i]) ** 2
    if (Math.sqrt(difference) >= 0.12) this.setData({ poseProbeLabel: '转头时姿态矩阵有变化' })
  },

  // Transcription of a long code from a phone screen is error-prone, so the code shown
  // on screen can be copied verbatim. Clipboard only; nothing is uploaded or persisted
  // by the app, and the code never contains media, paths or coordinates.
  copyErrorCode() {
    const code = this.data.errorCode
    if (!code || typeof wx.setClipboardData !== 'function') return
    try { wx.setClipboardData({ data: code, success: () => {}, fail: () => {} }) } catch (_err) {}
  },

  failSession(text, code, epoch, session) {
    if (epoch !== undefined && (this.sessionEpoch !== epoch || (session && this.session !== session))) {
      if (session && this.session !== session) this.destroySession(session)
      return
    }
    this.sessionEpoch = (this.sessionEpoch || 0) + 1
    this.starting = false
    this.running = false
    if(this.tracker)this.tracker.reset()
    if (this.startupTimer) clearTimeout(this.startupTimer)
    if (this.frameWatchdog) clearInterval(this.frameWatchdog)
    if (this.poseProbeTimer) clearTimeout(this.poseProbeTimer)
    this.startupTimer = null
    this.frameWatchdog = null
    this.poseProbeTimer = null
    this.poseProbeEnabled = false
    this.poseProbeBasis = null
    this.poseMatrix = null
    const failedSession = session || this.session
    if (this.session === failedSession) this.session = null
    this.destroySession(failedSession)
    this.faceAnchor = null
    this.faceAnchorRef = null
    this.anchorCandidate = null
    this.anchorStreak = 0
    this.setData({ starting: false, active: false, faceVisible: false, showOriginal: false, cameraError: true, cameraDenied: false, cameraStatus: text, errorCode: code || 'CAMERA_SESSION_FAILED', poseProbeEnabled: false, poseProbeLabel: '未检测', poseReady: false, experimental3D: false, curvedStatus: '未开启', layered3D: false, layeredStatus: this.strandReady ? '素材就绪，可开启实验' : '素材加载中' })
    console.warn('[mini-program-camera]', code || 'CAMERA_SESSION_FAILED')
  },

  stopCamera(updateView = true) {
    if(this.tracker)this.tracker.reset();this.trackingPose=null;this.trackingOpacity=0
    this.sessionEpoch = (this.sessionEpoch || 0) + 1
    this.starting = false
    this.running = false
    if(this.tracker)this.tracker.reset()
    if (this.startupTimer) clearTimeout(this.startupTimer)
    if (this.frameWatchdog) clearInterval(this.frameWatchdog)
    if (this.poseProbeTimer) clearTimeout(this.poseProbeTimer)
    this.startupTimer = null
    this.frameWatchdog = null
    this.poseProbeTimer = null
    this.poseProbeEnabled = false
    this.poseProbeBasis = null
    this.poseMatrix = null
    const session = this.session
    this.session = null
    this.destroySession(session)
    this.faceAnchor = null
    this.faceAnchorRef = null
    this.anchorCandidate = null
    this.anchorStreak = 0
    this.showOriginal = false
    if (this.gl) {
      try {
        this.gl.clearColor(0.08, 0.11, 0.12, 1)
        this.gl.clear(this.gl.COLOR_BUFFER_BIT)
      } catch (_err) {}
    }
    if (updateView) this.setData({ starting: false, active: false, faceVisible: false, showOriginal: false, cameraStatus: '相机已停止', errorCode: '', poseProbeEnabled: false, poseProbeLabel: '未检测', poseReady: false, experimental3D: false, curvedStatus: '未开启', layered3D: false, layeredStatus: this.strandReady ? '素材就绪，可开启实验' : '素材加载中', fps: 0, trackPercentLabel: '—', stickerPercentLabel: '—', lostFrameLabel: '0', poseRejectLabel: '0', anchorInfoLabel: '等待锚点' })
  },

  destroySession(session = this.session) {
    if (!session) return
    if (!this.destroyedSessions) this.destroyedSessions = new WeakSet()
    if (this.destroyedSessions.has(session)) return
    this.destroyedSessions.add(session)
    if (this.session === session) this.session = null
    if(this.rafId!=null&&session.cancelAnimationFrame){try{session.cancelAnimationFrame(this.rafId)}catch(_){};this.rafId=null}
    try { if (typeof session.stop === 'function') session.stop() } catch (_err) {}
    try { if (typeof session.destroy === 'function') session.destroy() } catch (_err) {}
  },

  onCompareStart() {
    if (this.running && this.data.faceVisible) {
      this.showOriginal = true
      this.setData({ showOriginal: true })
    }
  },

  onCompareEnd() {
    this.showOriginal = false
    if (this.data.showOriginal) this.setData({ showOriginal: false })
  },

  openAlbumFallback() {
    this.rememberPreview()
    this.stopCamera()
    openPage(`/pages/photo/photo?style=${encodeURIComponent(this.selectedStyle.id)}`)
  },

  loadSprite() {
    if (!this.canvas || !this.gl) return
    const gl = this.gl
    if (this.sprite) { this.sprite.onload = null; this.sprite.onerror = null }
    this.spriteReady = false
    this.setData({ materialReady: false })
    this.sprite = this.canvas.createImage()
    const sprite = this.sprite
    sprite.onload = () => {
      if (!this.gl || this.sprite !== sprite) return
      try {
        clearGlErrors(gl)
        gl.bindTexture(gl.TEXTURE_2D, this.spriteTexture)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sprite)
        const uploadGlTag = glErrorTag(gl)
        if (uploadGlTag) {
          this.reportCameraError('贴图素材上传失败', `FRINGE_TEXTURE_UPLOAD_GL_${uploadGlTag}`)
          return
        }
        this.spriteReady = true
        this.setData({ materialReady: true, cameraStatus: this.running ? '相机运行中' : '待启动' })
      } catch (_err) {
        this.reportCameraError('贴图素材加载失败', 'FRINGE_TEXTURE_UPLOAD_FAILED')
      }
    }
    sprite.onerror = () => {
      if (this.sprite === sprite) this.reportCameraError('贴图素材加载失败', 'FRINGE_IMAGE_LOAD_FAILED')
    }
    sprite.src = this.selectedStyle.src
  },
  open3D() {
    if(!isHatModel(this.selectedStyle.id)){wx.showToast({title:'三维试戴目前提供帽饰',icon:'none'});return}
    this.rememberPreview();this.stopCamera();openPage('/packageTryon3d/pages/live-ar/live-ar')
  },
  toggleFine() { this.setData({ fineOpen: !this.data.fineOpen }) },
  toggleCatalog() { this.setData({ catalogAll: !this.data.catalogAll, previewItems: previewItems(!this.data.catalogAll) }) },
  applySavedAdjustment(a) {
    const next = cleanAdjust(a, 'live')
    this.setData({ ...next, offsetXLabel: `${Math.round(next.offsetX * 100)}%`, offsetYLabel: `${Math.round(next.offsetY * 100)}%`, scaleLabel: `${Math.round(next.scale * 100)}%`,rotationLabel:`${Math.round(next.rotation)}°` })
  },
  changeStyle(e) {
    const style = STYLES.find(s => s.id === e.currentTarget.dataset.id)
    if (!style || style.id === this.selectedStyle.id || this.starting) return
    this.adjustmentCache[this.selectedStyle.id] = cleanAdjust(this.data, 'live')
    this.backendAdjustmentCache=this.backendAdjustmentCache||{};this.calibrationCache=this.calibrationCache||{}
    this.backendAdjustmentCache[this.selectedStyle.id]=snapshot(this,'live').backendAdjustments;this.calibrationCache[this.selectedStyle.id]=this.modelCalibration
    this.selectedStyle = style;this.backendAdjustments=this.backendAdjustmentCache[style.id]||{};this.modelCalibration=this.calibrationCache[style.id]||null
    this.setData({ selectedId: style.id, styleName: style.name, styleNote: style.note, styleRegion: style.region })
    this.applySavedAdjustment(this.adjustmentCache[style.id])
    this.loadSprite()
    this.rememberPreview()
  },
  rememberPreview() { getStore().setPreview(snapshot(this, 'live')) },
  savePlan() { if (!this.running || !this.spriteReady || !this.data.faceVisible) return; savePlan(this, 'live') },
  onHide() { this.pageVisible = false; this.rememberPreview(); this.stopCamera() },
  onUnload() {
    this.pageDestroyed = true
    this.pageVisible = false
    this.stopCamera(false)
    if (this.gl) {
      if (this.sprite) { this.sprite.onload = null; this.sprite.onerror = null }
      if (this.strandImage) { this.strandImage.onload = null; this.strandImage.onerror = null }
      if (this.spriteTexture) this.gl.deleteTexture(this.spriteTexture)
      if (this.strandTexture) this.gl.deleteTexture(this.strandTexture)
      if (this.cameraProgram) this.gl.deleteProgram(this.cameraProgram)
      if (this.spriteProgram) this.gl.deleteProgram(this.spriteProgram)
      if (this.curvedProgram) this.gl.deleteProgram(this.curvedProgram)
      if (this.layeredProgram) this.gl.deleteProgram(this.layeredProgram)
      if (this.cameraBuffer) this.gl.deleteBuffer(this.cameraBuffer)
      if (this.spriteBuffer) this.gl.deleteBuffer(this.spriteBuffer)
      if (this.curvedBuffer) this.gl.deleteBuffer(this.curvedBuffer)
      if (this.layeredBuffer) this.gl.deleteBuffer(this.layeredBuffer)
    }
    this.sprite = null
    this.strandImage = null
    this.canvas = null
    this.gl = null
  }
})
