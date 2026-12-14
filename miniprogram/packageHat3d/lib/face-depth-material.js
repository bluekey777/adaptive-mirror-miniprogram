// Original depth-only material. The imported proxy GLB's cloth material is never
// used for rendering. ZERO/ONE blending preserves camera RGBA even on a backend
// that ignores colorWrite=0; no shared hat material or lighting pass can override it.
function createFaceDepthMaterial(scene) {
  const effect=scene.createEffect({
    name:'scar-face-depth-1',defaultRenderQueue:10,
    passes:[{lightMode:'ForwardBase',useMaterialRenderStates:false,shaders:[0,1],
      renderStates:{cullOn:false,depthTestOn:true,depthWrite:true,colorWrite:0,
        blendOn:true,blendSrcRGB:0,blendDstRGB:1,blendSrcAlpha:0,blendDstAlpha:1}}],
    shaders:[`#version 100
precision highp float;
attribute vec3 a_position;
uniform mat4 u_world;
uniform mat4 u_view;
uniform mat4 u_projection;
void main(){gl_Position=u_projection*u_view*u_world*vec4(a_position,1.0);}
`, `#version 100
precision mediump float;
void main(){gl_FragColor=vec4(0.0);}
`]
  })
  const material=scene.createMaterial(effect)
  material.renderQueue=10
  return material
}
module.exports={createFaceDepthMaterial}
