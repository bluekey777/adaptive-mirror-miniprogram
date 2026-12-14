// Photo-only revisions. Existing real-time assets and historical d23/d24 plans stay intact.
const { getStyle } = require('./styles')
const {MATERIAL}=require('./layered-hair')
const PHOTO_REVISION = 'd29a'
const D26 = {
  'short-crop': { name: '轻薄局部刘海', src: '/assets/local-fringe-d26a.png', aspect: 1214 / 1295,
    region: '部分额部 / 发际线', note: '局部刘海示意，保留原头发；真实发片实施方式待确认。',
    demoPlacement: { centerX: .5, topY: -.11, width: .82 } },
  'hat-soft-beret': { note: '偏侧帽型搭配示意；请核对帽口、视线与皮肤接触。',
    demoPlacement: { centerX: .505, topY: -.012, width: .83 } }
}
const CORE={
 'short-crop':{name:'柔和侧分局部刘海',src:'/assets/local-fringe-d27a.png',aspect:1215/1295,hairTone:.22,
   region:'部分额部 / 发际线',note:'局部侧分发束，保留原束发。正面二维示意，发片实施方式待确认。',
   demoPlacement:{centerX:.5,topY:-.035,width:.68}},
 'hat-soft-beret':{note:'偏侧帽型搭配；请核对帽口、视线与接触舒适度。',
   photoAnchor:{version:'beret-brim-1',brimCenterU:.52,brimLeft:{u:.16,v:.93},brimRight:{u:.88,v:.66},contactWidth:1.1952,contactHeight:.17},
   demoPlacement:{centerX:.505,topY:-.018,width:.79}}
}
function getPhotoStyle(id,revision){
 if (!revision && ['hat-curved-cap','hat-light-bucket'].includes(id)) return getStyle(id)
 if (revision==='hat-frontal-1') return getStyle(id,revision)
 revision=revision||PHOTO_REVISION
 const base=getStyle(id,revision)
 const config=revision==='d26a'?D26:['d27a',PHOTO_REVISION].includes(revision)?CORE:null
 if(revision===PHOTO_REVISION&&base.id==='side-fringe')return {...base,...MATERIAL}
 if(revision===PHOTO_REVISION&&config&&config[base.id])return {...base,...config[base.id],revision:'d27a'}
 return config&&config[base.id]?{...base,...config[base.id],revision}:base
}
module.exports={PHOTO_REVISION,getPhotoStyle,CORE}
