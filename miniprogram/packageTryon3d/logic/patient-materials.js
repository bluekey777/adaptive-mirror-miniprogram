// Active Soft Flow adapter: keep existing choices, color chips and intake keys.
const cfg=require('../data/recommendation-config');
const library=require('./material-library');
const {REGIONS,SCENES,STYLES}=cfg;
const FLOW_STEPS = [
  { id: 's01', no: '01', title: '从自己的样子出发', text: '欢迎来到自适造型镜' },
  { id: 's02', no: '02', title: '想从哪里开始？', text: '选择你想关注的部位，可多选' },
  { id: 's03', no: '03', title: '找到适合你的风格', text: '选择喜欢的场景和风格，随时可以更换' },
  { id: 's04', no: '04', title: '看看有哪些选择', text: '从喜欢的造型开始，自由尝试' },
  { id: 's05', no: '05', title: '正在准备试戴', text: '正在打开试戴画面' },
  { id: 's06', no: '06', title: '看看试戴效果', text: '调整造型，找到适合自己的搭配' },
  { id: 's07', no: '07', title: '看看前后的搭配', text: '在原始画面与试戴效果之间自由切换' },
  { id: 's08', no: '08', title: '保留喜欢的样子', text: '保存是自愿的，也可以直接完成' }
];


const BROWSE_NOTE='暂可浏览，试戴稍后开放';
const TRY_NOTE='可以进入实时试戴';
const IMPORTED_HEADWEAR=require('../data/imported-headwear').ITEMS;
const EYE_COLORS = [
  { id: 'rose-gold-round', name: '玫瑰金圆框' },
  { id: 'jeeliz-rectangle', name: '深灰方框' },
  { id: 'charcoal-flat', name: '深灰扁框' },
  { id: 'black-bold', name: '黑色大框' }
];

const HAT_COLORS = [
  { id: 'baseball-dark', name: '深色棒球帽' }
];


function routeOf(item){
 if(!item)return 'status';
 if(item.renderMode==='LIVE_AR')return 'ar';
 if(item.renderMode==='PHOTO_TRYON')return 'photo';
 return 'status';
}
function photoKindOf(item){
 return item&&item.categoryId==='C08'?(item.subtype==='C08-S01'?'bangs':'hairstyle'):'';
}
function present(item){
 const group=(cfg.CATEGORIES[item.categoryId]||{}).name||'素材';
 const route=routeOf(item),tryOn=!!item.tryOn&&library.available(item);
 const glyph=item.categoryId==='C02'?'glasses':item.categoryId==='C01'?'hat':item.categoryId==='C03'?'band':item.categoryId==='C08'?'hair':'other';
 return {...item,group,desc:item.reason||(tryOn?'可自主浏览并试戴这件素材。':'素材正在准备中。'),line:item.reason||(tryOn?'可自主浏览并试戴这件素材。':'素材正在准备中。'),
  tryOn,modelId:item.modelId||'',photoKind:photoKindOf(item),glyph,route:tryOn?route:'status',
  note:tryOn?(route==='ar'?TRY_NOTE:'可以进入照片试戴'):BROWSE_NOTE};
}
function recommendDetailed(input,options){
 const result=library.recommend(input,options);
 const chosen=input&&input.all?result.ranked:result.items;
 return {...result,items:chosen.map(present)};
}
function recommend(input){return recommendDetailed(input).items;}
function getMaterial(id){const item=library.get(id);if(!item)return null;return present({...item,tryOn:library.available(item)});}
function routeUrl(card){return card&&card.tryOn?library.routeUrl(library.get(card.id)):'';}
function plannedItems(categoryId='all'){
 return library.library.items.filter(x=>x.assetStatus==='planned'&&x.id.startsWith('planned-')&&(categoryId==='all'||x.categoryId===categoryId)).map(x=>({id:x.id,name:x.name,categoryId:x.categoryId,assetStatus:x.assetStatus,tryOn:false}));
}
function browseCategories(){
 const counts={},planned=plannedItems(),ready=library.library.items.filter(library.available);
 for(const item of ready)counts[item.categoryId]=(counts[item.categoryId]||0)+1;
 return [{id:'all',name:'全部',count:ready.length,plannedCount:planned.length},
  ...Object.values(cfg.CATEGORIES).map(x=>({id:x.id,name:x.name,count:counts[x.id]||0,plannedCount:planned.filter(p=>p.categoryId===x.id).length}))];
}
// 只有"同一份模型文件"才算颜色变体；不同款式的镜框/帽子不能并进"颜色"里。
function colorChoices(modelId) {
  const current = library.get(modelId);
  if (!current || !current.assetPath) return [];
  const all = library.library.items.filter(item => item && item.assetPath === current.assetPath);
  if (all.length < 2) return [];
  return all.map(item => ({ id: item.id, name: item.name, on: item.id === modelId }));
}

function intakeLine(intake) {
  if (!intake || typeof intake !== 'object') return '';
  const names = REGIONS.filter(item => (intake.regions || []).indexOf(item.id) >= 0).map(item => item.name);
  const scene = (SCENES.find(item => item.id === intake.scene) || {}).name || '';
  const style = (STYLES.find(item => item.id === intake.style) || {}).name || '';
  const parts = [];
  if (names.length) parts.push('关注 ' + names.join('、'));
  if (scene) parts.push(scene);
  if (style) parts.push(style);
  return parts.join(' · ');
}


module.exports={REGIONS,SCENES,STYLES,FLOW_STEPS,BROWSE_NOTE,TRY_NOTE,recommend,recommendDetailed,getMaterial,routeUrl,
 plannedItems,browseCategories,colorChoices,intakeLine,routeOf,photoKindOf,libraryVersion:cfg.LIBRARY_VERSION,rules:cfg.RULES};
