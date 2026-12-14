// Connect the scoring engine to actual source assets and already working routes.
const cfg=require('../data/recommendation-config');
const engine=require('./recommendation-engine');
const catalog=require('../data/catalog');
const photoStyles=require('../../data/styles');
const {getPhotoStyle}=require('../../data/photo-styles');
const resources=require('../data/recommendation-resources');
const thumbnails=require('../data/material-thumbnails');
const eyeFit=require('../lib/native-eyewear/fit');
const hatFit=require('../lib/native-headwear/fit');
const ROUTES={
 LIVE_AR:{page:'/packageTryon3d/pages/live-ar/live-ar',parameter:'model'},
 PHOTO_TRYON:{page:'/pages/photo/photo',parameter:'style'},
 FACE_DECAL:null
};
function packagedLive(item){
 return !!item&&!!item.assetPath&&(item.assetPath.endsWith('.glb')||(item.assetPath.endsWith('.gltf')&&item.verifiedPath==='verified-headwear'));
}
function records(){
 const live=catalog.ITEMS.map(x=>{
  const metadata=Object.assign({},cfg.ITEM_OVERRIDES[x.id]||{},x.recommendation||{});
  let runtimeAssetPath='',routeAvailable=false;
  try{const spec=x.category==='eyewear'?eyeFit.authoring(x):hatFit.authoring(x);runtimeAssetPath=spec.src;routeAvailable=packagedLive(x);}catch(e){}
  const categoryId=metadata.categoryId||(x.category==='eyewear'?'C02':x.kind==='headband'?'C03':x.kind==='earmuffs'?'C05':x.category==='headband'?'C03':x.category==='hairColor'?'C08':'C01');
  return {id:x.id,name:x.name,categoryId,subtype:metadata.subtype||'',variantGroupId:x.id,thumbnail:x.thumbnail||thumbnails[x.id]||null,
   assetPath:x.assetPath||null,assetType:x.assetPath?x.assetPath.split('.').pop().toUpperCase():null,
   assetStatus:x.assetPath?'in_progress':'planned',renderMode:'LIVE_AR',modelId:x.id,sourceCatalog:'xr-catalog',
   assetRevision:x.assetRevision||'',runtimeAssetPath,requiredAssets:runtimeAssetPath&&runtimeAssetPath!==x.assetPath?[runtimeAssetPath]:[],routeAvailable,
   ...metadata};
 });
 const photos=photoStyles.STYLES.filter(x=>x.category==='hair').map(x=>{
  const style=getPhotoStyle(x.id),metadata=Object.assign({},cfg.PHOTO_OVERRIDES[x.id]||{},x.recommendation||{});
  return {id:x.id,name:style.name,categoryId:'C08',subtype:metadata.subtype||'C08-S04',variantGroupId:x.id,
   thumbnail:style.src,assetPath:style.src,requiredAssets:Object.values(style.layers||{}),assetType:'PNG',
   assetStatus:'ready',renderMode:'PHOTO_TRYON',photoStyleId:x.id,sourceCatalog:'photo-styles',
   assetRevision:style.revision||'',routeAvailable:true,...metadata};
 });
 return live.concat(photos,cfg.PLANNED.map(x=>({...x,routeAvailable:false})));
}
function routeReady(item){
 const route=ROUTES[item.renderMode];
 if(!route||resources.pages[route.page]!==true)return false;
 if(item.renderMode==='LIVE_AR'){
  const source=catalog.get(item.modelId);
  if(!source||source.assetPath!==item.assetPath||!packagedLive(source))return false;
  try{
   const spec=source.category==='eyewear'?eyeFit.authoring(source):hatFit.authoring(source);
   const vector=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
   return Number.isFinite(spec.scale)&&spec.scale>0&&vector(spec.pivot)&&vector(spec.anchor)&&vector(spec.rotation)
    &&resources.assets[spec.src]!==undefined;
  }catch(e){return false;}
 }
 if(item.renderMode==='PHOTO_TRYON'){
  const source=photoStyles.STYLES.find(x=>x.id===item.photoStyleId&&x.category==='hair');
  return !!source&&getPhotoStyle(source.id).src===item.assetPath&&['PNG','JPG','JPEG'].includes(item.assetType);
 }
 return false;
}
function createLibrary(){
 const items=records().map(x=>{
  const item=engine.resolveItem(x,cfg.CATEGORIES,cfg.SUBTYPES,cfg.RULES);
  item.routeAvailable=routeReady(item);
  if(item.thumbnail&&!resources.assets[item.thumbnail])item.thumbnail=null;
  return item;
 });
 return {version:cfg.LIBRARY_VERSION,items,context:{modes:Object.keys(ROUTES).filter(k=>ROUTES[k]&&resources.pages[ROUTES[k].page]),
  resources:Object.keys(resources.assets)}};
}
const library=createLibrary();
const itemMap=new Map(library.items.map(x=>[x.id,x]));
function canonicalId(id){return cfg.ALIASES[id]||id;}
function get(id){return itemMap.get(canonicalId(id))||null;}
function available(item){return engine.usable(item,library.context);}
function routeUrl(item){
 if(!available(item))return '';
 const route=ROUTES[item.renderMode],id=item.renderMode==='LIVE_AR'?item.modelId:item.photoStyleId;
 if(!id)return '';
 return route.page+'?'+route.parameter+'='+encodeURIComponent(id);
}
function recommend(input,options={}){
 const context={...library.context,simulate:options.simulate===true};
 return engine.recommend(input,library.items,{...cfg.RULES,...options.rules},context);
}
module.exports={library,records,createLibrary,get,canonicalId,available,routeUrl,recommend,ROUTES};
