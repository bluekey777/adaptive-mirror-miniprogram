const LAYERED=require('./layered-hair')
// UV reference coordinates were visually checked on the unchanged d24a 640x585 PNG.
// No depth, pose recovery, scar segmentation or measured hair coverage is inferred.
const FIT_VERSION='curtain-mesh-1'
const FIT_CONFIG={ 'hair-soft-curtain':{version:FIT_VERSION,assetRevision:'d24a',baseWidthRatio:1.72,
  forehead:{u:.5,v:.32},imageLeft:{u:.25,v:.60},imageRight:{u:.75,v:.60},
  columns:[0,.12,.24,.34,.42,.5,.58,.66,.76,.88,1],rows:[0,.16,.32,.46,.60,.74,.90,1],
  limits:{areaMin:.65,areaMax:1.5,edgeMin:.68,edgeMax:1.42},
  // Only the tapered outer tips are behind the lower face. Side locks remain in front of ears.
  back:{fromV:.90,outerU:.24},protectedFace:'manual-central-and-ear-v1' } }
const FIT_LIMITS={fringe:[-.04,.04,0],sideLength:[-.07,.07,0],sideSpread:[-.04,.04,0],crown:[.92,1.08,1]}
// Independent local fringe contract. Normalized references are inside the hair, not PNG corners.
const FRINGE_VERSION='local-fringe-mesh-1'
const FRINGE_LIMITS={rootDepth:[-.018,.018,0],fringeLength:[-.035,.035,0],sideTuck:[-.022,.022,0]}
const FRINGE_SPEC={version:FRINGE_VERSION,assetRevision:'d27a',kind:'local-fringe',
  visible:{left:.075,right:.94,top:.25,bottom:.88},
  rootCenter:{u:.70,v:.375},rootLeft:{u:.18,v:.30},rootRight:{u:.86,v:.34},
  tipLeft:{u:.15,v:.88},tipCenter:{u:.43,v:.72},tipRight:{u:.85,v:.78},
  widthRatio:1.12,heightRatio:.80,rootHeight:-.085,
  columns:[0,.08,.18,.30,.43,.55,.65,.76,.88,1],rows:[0,.25,.30,.375,.43,.52,.66,.80,.90,1],
  limits:{areaMin:.52,areaMax:1.65,edgeMin:.58,edgeMax:1.55},
  rootBand:.13,rootMask:'manual-hairline-v1',protectedFace:'eyes-down-original-v1'}
function getFitConfig(style) {
  if(!style||style.revision==='d23a')return null
  if(style.id==='side-fringe'&&style.revision==='d29a')return LAYERED.SPEC
  if(style.id==='short-crop')return style.revision==='d27a'?FRINGE_SPEC:null
  return FIT_CONFIG[style.id]||null
}
function fitContract(value,style) {
  const spec=style&&getFitConfig(style)
  const version=style?(spec&&spec.version||FIT_VERSION):(value&&value.version===LAYERED.VERSION?LAYERED.VERSION:value&&value.version===FRINGE_VERSION?FRINGE_VERSION:FIT_VERSION)
  return {version,limits:version===LAYERED.VERSION?LAYERED.LIMITS:version===FRINGE_VERSION?FRINGE_LIMITS:FIT_LIMITS}
}
function cleanFit(value,style) {
  const {version,limits}=fitContract(value,style)
  if(value&&value.version&&value.version!==version)value=null
  const result={version};for(const [k,[a,b,d]] of Object.entries(limits))result[k]=Number.isFinite((value||{})[k])?Math.max(a,Math.min(b,value[k])):d
  return result
}
function getFitLimits(style){return fitContract(null,style).limits}
module.exports={FIT_VERSION,FIT_CONFIG,FIT_LIMITS,FRINGE_VERSION,FRINGE_LIMITS,FRINGE_SPEC,cleanFit,getFitConfig,getFitLimits}
