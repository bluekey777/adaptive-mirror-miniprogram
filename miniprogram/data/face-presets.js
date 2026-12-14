// Human-reviewed geometric presets for these EXACT fictional, upright images only.
// They are never inferred from a user image path, nor used for Concern Map scoring.
const { FACE_VERSION } = require('../lib/face-location')
const PRESETS={
  tied:{box:{x:.267,y:.205,width:.475,height:.504},foreheadY:.208,eyeY:.402,temples:{imageLeft:{x:.282,y:.375},imageRight:{x:.735,y:.375}}},
  square:{box:{x:.232,y:.198,width:.529,height:.480},foreheadY:.204,eyeY:.371,temples:{imageLeft:{x:.239,y:.340},imageRight:{x:.756,y:.340}}},
  round:{box:{x:.252,y:.220,width:.510,height:.478},foreheadY:.225,eyeY:.407,temples:{imageLeft:{x:.258,y:.377},imageRight:{x:.753,y:.377}}}
}
const DEMO_PHOTOS=[{id:'tied',label:'束发人像',src:'/assets/demo-person.jpg',width:1095,height:1437},
 {id:'square',label:'方脸短发',src:'/assets/fit-square-short.jpg',width:1060,height:1484},
 {id:'round',label:'圆脸卷发',src:'/assets/fit-round-wavy.jpg',width:1060,height:1484}]
const FINE={tied:{fringe:-.015,sideLength:-.015,sideSpread:0,crown:1},square:{fringe:-.015,sideLength:.02,sideSpread:.015,crown:.97},round:{fringe:-.01,sideLength:.015,sideSpread:.01,crown:1.02}}
function getPreset(id) { return { version:FACE_VERSION,...JSON.parse(JSON.stringify(PRESETS[id]||PRESETS.tied)),confirmed:true,origin:'demo' } }
function getFinePreset(id) { return {...(FINE[id]||FINE.tied)} }
module.exports={DEMO_PHOTOS,getPreset,getFinePreset}
