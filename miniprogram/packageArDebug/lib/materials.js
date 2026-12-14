// XR-Frame official IRenderStates / EColorMask / ECompareFunc.
const {renderStates}=require('./debug-core');
const vertex=`#version 100
precision highp float;
attribute vec3 a_position;
uniform mat4 u_world; uniform mat4 u_view; uniform mat4 u_projection;
void main(){gl_Position=u_projection*u_view*u_world*vec4(a_position,1.0);}`;
function material(scene,mode,role,color){
 const states=renderStates(mode,role),rgba=color||(mode==='translucent'?[.15,.65,1,.36]:[1,1,1,1]);
 const e=scene.createEffect({name:'ar-lab-'+mode+'-'+role+'-'+rgba.join('-'),defaultRenderQueue:states.renderQueue,passes:[{lightMode:'ForwardBase',useMaterialRenderStates:true,shaders:[0,1],renderStates:states}],shaders:[vertex,`#version 100
precision mediump float;
void main(){gl_FragColor=vec4(${rgba.join(',')});}`]});
 const m=scene.createMaterial(e);m.setRenderStates(states);m.renderQueue=states.renderQueue;return {material:m,states};
}
module.exports={material};

