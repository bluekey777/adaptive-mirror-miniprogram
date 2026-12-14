// One unchanged supplied mother. Photo coordinates are image left/right.
const VERSION='layered-hair-mesh-1'
const LIMITS={fringe:[-.025,.025,0],rootDepth:[-.014,.014,0],sideLength:[-.035,.035,0],sideSpread:[-.025,.025,0],crown:[.94,1.06,1]}
const SPEC={version:VERSION,assetRevision:'d29a',kind:'layered-hair',
 sourceSize:{width:535,height:560},widthRatio:.80/.475,heightRatio:.82,topFromForehead:(.025-.208)/.504,centerOffset:-.0045/.475,
 visible:{left:11/535,right:1,top:21/560,bottom:1},
 part:{u:.29,v:.19},rootCenter:{u:.47,v:.30},rootLeft:{u:.16,v:.32},rootRight:{u:.83,v:.52},
 tipLeft:{u:.16,v:.96},tipCenter:{u:.57,v:.54},tipRight:{u:.80,v:.94},
 columns:[0,.12,.24,.36,.5,.64,.76,.88,1],rows:[0,.12,.24,.36,.48,.60,.74,.88,1],
 limits:{areaMin:.65,areaMax:1.5,edgeMin:.70,edgeMax:1.40}}
const MATERIAL={name:'自然侧分发型',src:'/assets/fringe-cleaned.png',aspect:560/535,renderKind:'layered-hair',revision:'d29a',
 region:'部分额部 / 发际线',note:'正面侧分造型示意；默认虚构人像已核对分层位置，其他照片需手动核对。实际实施方式待确认。',
 sourceSize:SPEC.sourceSize,layers:{back:'/assets/hair-side-d29a-back.png',crown:'/assets/hair-side-d29a-crown.png',front:'/assets/hair-side-d29a-front.png'},
 geometryVersion:VERSION,occlusionVersion:'tied-person-mask-1',demoPlacement:{centerX:.5,topY:.025,width:.80}}
module.exports={VERSION,LIMITS,SPEC,MATERIAL}
