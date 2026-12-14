// Depth-only preserves camera RGBA even on backends that ignore colorWrite=0.
// Clipping is rendering scope only: existing head positions/indices remain intact.
function createFaceDepthMaterial(scene,{zone=null,debug=false}={}) {
 const clip=zone?`if(v_source.y<${Number(zone.minY).toFixed(1)} || v_source.y>${Number(zone.maxY).toFixed(1)})discard;\nif(abs(v_source.x)<35.0 && v_source.z>${Number(zone.centralFrontLimit).toFixed(1)})discard;`:''
 const effect=scene.createEffect({name:'scar-head-depth-r1-'+(zone?[zone.minY,zone.maxY,zone.centralFrontLimit].join('-'):'face')+'-'+debug,defaultRenderQueue:10,
  passes:[{lightMode:'ForwardBase',useMaterialRenderStates:false,shaders:[0,1],renderStates:{cullOn:false,depthTestOn:true,depthWrite:true,colorWrite:debug?15:0,blendOn:!debug,blendSrcRGB:0,blendDstRGB:1,blendSrcAlpha:0,blendDstAlpha:1}}],
  shaders:[`#version 100
precision highp float;
attribute vec3 a_position;
uniform mat4 u_world;
uniform mat4 u_view;
uniform mat4 u_projection;
varying vec3 v_source;
void main(){v_source=a_position;gl_Position=u_projection*u_view*u_world*vec4(a_position,1.0);}
`,`#version 100
precision mediump float;
varying vec3 v_source;
void main(){${clip}gl_FragColor=${debug?'vec4(0.22,0.48,0.62,1.0)':'vec4(0.0)'};}
`]});const material=scene.createMaterial(effect);material.renderQueue=10;return material
}
module.exports={createFaceDepthMaterial}
