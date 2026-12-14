// Real mask-based colour processing core. NOT a segmentation model or completed live feature.
const COLORS=[[68,45,34],[96,54,37],[112,73,48],[76,68,62]]
function blendMask(previous,current,alpha=.35){if(!(current instanceof Float32Array))throw Error('SEGMENTATION_MASK_REQUIRED');if(!previous||previous.length!==current.length)return current.slice();const out=new Float32Array(current.length);for(let i=0;i<out.length;i++)out[i]=Math.max(0,Math.min(1,alpha*current[i]+(1-alpha)*previous[i]));return out}
function recolor(rgba,mask,color=COLORS[0],skinExclusion){if(rgba.length!==mask.length*4)throw Error('MASK_ALIGNMENT_REQUIRED');const out=rgba.slice();for(let i=0;i<mask.length;i++){const a=Math.max(0,Math.min(1,mask[i]-.15))*.7*(skinExclusion?1-skinExclusion[i]:1);const k=i*4,l=(.2126*rgba[k]+.7152*rgba[k+1]+.0722*rgba[k+2])/100;for(let c=0;c<3;c++)out[k+c]=Math.round(rgba[k+c]*(1-a)+Math.min(255,color[c]*l)*a)}return out}
function capability(api){return {nativeInferenceAvailable:!!(api&&api.createInferenceSession),modelIntegrated:false,available:false,reason:'没有经过微信推理验证的头发分割模型；染色处理函数不等于完成分割'}}
module.exports={COLORS,blendMask,recolor,capability}
