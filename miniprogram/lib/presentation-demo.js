// Scoped, memory-only presentation example using a fictional AI-generated adult portrait.
const { getStore } = require('./demo-store')
const { getPhotoSession } = require('./photo-session')
const PHOTO = { src:'/assets/demo-person.jpg',width:1095,height:1437 }
const SOURCE = 'AI-generated fictional adult portrait fixture (not a real patient)'
let enabled = false
function isActive() { const p=getPhotoSession().get(); return enabled && !!p && p.path===PHOTO.src }
function start() {
 const store=getStore(),session=getPhotoSession(); store.endEditing();session.clear()
 store.updateNeeds({origin:'demo',imageKind:'demo',concerns:[{id:'forehead',intensity:5,point:{x:.5,y:.22}}],scene:'daily',change:2,types:['headwear'],intent:'cover',imageRotation:0,mirrored:false})
 const p=session.replace({path:PHOTO.src,width:PHOTO.width,height:PHOTO.height,isDemo:true})
 session.update(p.id,{face:{version:'manual-face-1',box:{x:.267,y:.205,width:.475,height:.504},foreheadY:.208,eyeY:.402,temples:{imageLeft:{x:.282,y:.375},imageRight:{x:.735,y:.375}},confirmed:true,origin:'demo'}})
 enabled=true; return p
}
function displayRect(width,height,natural) {
 if(!isActive() || natural.width!==PHOTO.width || natural.height!==PHOTO.height)return null
 return null
}
function applyChrome(kind) {
 if(typeof wx==='undefined')return
 const active=isActive(),color=active?'#FFFFFF':'#FAF9F6'
 if(wx.setNavigationBarColor)wx.setNavigationBarColor({frontColor:'#000000',backgroundColor:color})
 if(wx.setBackgroundColor)wx.setBackgroundColor({backgroundColor:color})
 const titles={photo:['照片试戴','相册照片试戴'],plans:['我的个人计划','我的形象管理计划']}
 if(titles[kind] && wx.setNavigationBarTitle)wx.setNavigationBarTitle({title:titles[kind][active?0:1]})
}
function displayStyle(style) { return style }
module.exports={PHOTO,SOURCE,isActive,start,displayRect,displayStyle,applyChrome}
