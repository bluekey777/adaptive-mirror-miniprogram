// Pure local recommendation rules. No wx, camera, network, model or image loading.
const fusion=require('./preference-fusion');
const STATUSES=['ready','in_progress','planned','disabled'];
const MODES=['LIVE_AR','FACE_DECAL','PHOTO_TRYON'];
const EFFECTS=['direct-cover','visual-decoration','color-coordination'];
const idCompare=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const score=n=>Number.isInteger(n)&&n>=0&&n<=100?n:0;
function validateConfig(c){
 if(!c||!c.weights)throw Error('weights missing');
 const keys=['region','scene','style'],w=keys.map(k=>c.weights[k]);
 if(w.some(n=>!Number.isFinite(n)||n<0)||Math.abs(w.reduce((s,n)=>s+n,0)-1)>1e-9)throw Error('weights must sum to 1');
 if(!Number.isInteger(c.regionThreshold)||c.regionThreshold<0||c.regionThreshold>100)throw Error('invalid region threshold');
 if(!Number.isInteger(c.limit)||c.limit<1||!Number.isInteger(c.maxPerCategory)||c.maxPerCategory<1)throw Error('invalid diversity limits');
 for(const key of ['regions','scenes','styles']){
  if(!Array.isArray(c[key])||!c[key].length||new Set(c[key].map(x=>x.id)).size!==c[key].length)throw Error('invalid options');
 }
 return c;
}
function resolveItem(record,categories,subtypes,c){
 const r=record||{},category=categories[r.categoryId],subtype=subtypes[r.subtype],errors=[];
 if(!category)errors.push('unknown-category');
 if(!subtype)errors.push('unknown-subtype');
 if(subtype&&subtype.categoryId&&subtype.categoryId!==r.categoryId)errors.push('subtype-category-mismatch');
 const layers=[category&&(category.defaults||category),subtype&&(subtype.defaults||subtype),r].filter(Boolean);
 const out=Object.assign({schemaVersion:1,assetStatus:'planned',renderMode:null,thumbnail:null,assetPath:null,assetType:null,
  effectType:'visual-decoration',anchorRegion:[],colorTags:[],variantGroupId:r.id},...layers);
 for(const [field,options]of [['regionFit',c.regions],['sceneFit',c.scenes],['styleFit',c.styles]]){
  const values=Object.assign({},...layers.map(x=>x[field]||{}));out[field]={};
  for(const option of options){
   const n=values[option.id];
   if(n!==undefined&&(!Number.isInteger(n)||n<0||n>100))errors.push('invalid-'+field+':'+option.id);
   out[field][option.id]=score(n);
  }
 }
 if(typeof out.id!=='string'||!out.id)errors.push('invalid-id');
 if(typeof out.name!=='string'||!out.name)errors.push('invalid-name');
 if(!STATUSES.includes(out.assetStatus))errors.push('invalid-status');
 if(out.renderMode!==null&&!MODES.includes(out.renderMode))errors.push('invalid-render-mode');
 if(!EFFECTS.includes(out.effectType))errors.push('invalid-effect-type');
 out.variantGroupId=typeof out.variantGroupId==='string'&&out.variantGroupId?out.variantGroupId:out.id;
 out.anchorRegion=Array.isArray(out.anchorRegion)?out.anchorRegion.filter(x=>typeof x==='string'):[];
 out.colorTags=Array.isArray(out.colorTags)?out.colorTags.filter(x=>typeof x==='string'):[];
 out.validationErrors=errors;
 if(errors.length&&out.assetStatus==='ready')out.assetStatus='in_progress';
 return out;
}
function normalizeInput(input,c){
 const src=input&&typeof input==='object'?input:{};
 const supplied=Array.isArray(src.regions)?src.regions:[];
 const regions=c.regions.filter(x=>supplied.includes(x.id)).map(x=>x.id);
 const scene=c.scenes.some(x=>x.id===src.scene)?src.scene:'';
 const style=c.styles.some(x=>x.id===src.style)?src.style:'';
 return {regions,scene,style,all:!!src.all,complete:regions.length>0&&!!scene&&!!style,
  invalidRegions:supplied.filter(x=>!c.regions.some(r=>r.id===x))};
}
function usable(item,context){
 return !!(item&&item.assetStatus==='ready'&&item.routeAvailable===true
  &&context&&Array.isArray(context.modes)&&Array.isArray(context.resources)&&context.modes.includes(item.renderMode)&&typeof item.assetPath==='string'
  &&context.resources.includes(item.assetPath)
  &&(!item.requiredAssets||(Array.isArray(item.requiredAssets)&&item.requiredAssets.every(path=>context.resources.includes(path)))));
}
function explain(item,input,c,matched){
 const names=matched.map(id=>c.regions.find(x=>x.id===id).name);
 const parts=[];
 if(names.length)parts.push('对应你关注的'+names.join('、')+'区域');
 if(input.style&&score(item.styleFit&&item.styleFit[input.style])>=60)parts.push('符合'+c.styles.find(x=>x.id===input.style).name+'的搭配方向');
 if(input.scene&&score(item.sceneFit&&item.sceneFit[input.scene])>=60)parts.push('适合'+c.scenes.find(x=>x.id===input.scene).name+'的造型参考');
 if(!parts.length)return input.complete?'可自主浏览这件素材。':'可试戴；完成选择后查看匹配说明。';
 return parts.slice(0,2).join('，')+'。';
}
function recommend(input,items,c,context={}){
 const empty={items:[],ranked:[],notices:[],complete:false,libraryVersion:c&&c.version||'',ruleVersion:'weighted-v1.0'};
 try{validateConfig(c)}catch(e){return {...empty,notices:['推荐配置暂不可用，请稍后重试。'],errors:[e.message]};}
 const n=normalizeInput(input,c),safe=context&&typeof context==='object'?context:{},ctx={modes:Array.isArray(safe.modes)?safe.modes:[],resources:Array.isArray(safe.resources)?safe.resources:[],simulate:safe.simulate===true};
 const resourceSet=new Set(ctx.resources),modeSet=new Set(ctx.modes);
 const available=item=>item.assetStatus==='ready'&&item.routeAvailable===true&&modeSet.has(item.renderMode)
  &&typeof item.assetPath==='string'&&resourceSet.has(item.assetPath)
  &&(!item.requiredAssets||(Array.isArray(item.requiredAssets)&&item.requiredAssets.every(path=>resourceSet.has(path))));
 const counts=new Map();
 for(const item of Array.isArray(items)?items:[])if(item&&typeof item.id==='string')counts.set(item.id,(counts.get(item.id)||0)+1);
 const preference=fusion.normalized(input&&input.preference);
 const ranked=[];
 for(const item of Array.isArray(items)?items:[]){
  if(!item||!item.id||counts.get(item.id)!==1||item.assetStatus==='disabled')continue;
  if(fusion.excluded(item,preference))continue;
  const tryOn=available(item);
  if(!tryOn&&!(ctx.simulate&&['planned','in_progress'].includes(item.assetStatus)))continue;
  const perRegion=Object.fromEntries(n.regions.map(id=>[id,score(item.regionFit&&item.regionFit[id])]));
  const regionFit=n.regions.length?Math.max(...Object.values(perRegion)):50;
  if(!n.all&&n.regions.length&&regionFit<c.regionThreshold)continue;
  const sceneFit=n.scene?score(item.sceneFit&&item.sceneFit[n.scene]):50;
  const styleFit=n.style?score(item.styleFit&&item.styleFit[n.style]):50;
  const weighted={region:regionFit*c.weights.region,scene:sceneFit*c.weights.scene,style:styleFit*c.weights.style};
  const total=Math.round((weighted.region+weighted.scene+weighted.style+Number.EPSILON)*100)/100;
  const matched=n.regions.filter(id=>perRegion[id]>=c.regionThreshold);
  const enhancement=preference?fusion.apply(item,preference,n.regions,total):null;
  ranked.push({...item,score:Math.max(0,Math.min(100,total)),...(enhancement||{}),tryOn,
   scoreDetails:{regionFit,sceneFit,styleFit,perRegion,weights:{...c.weights},weighted,
    regionAggregation:'max-any-selected',missingDimensions:[!n.regions.length&&'region',!n.scene&&'scene',!n.style&&'style'].filter(Boolean)},
   matchedRegions:matched,reason:explain(item,n,c,matched)+(enhancement?.semanticReason?' '+enhancement.semanticReason+'。':''),personalized:n.complete&&!n.all,
   simulated:!tryOn,libraryVersion:c.version,ruleVersion:'weighted-v1.0'});
 }
 ranked.sort((a,b)=>b.score-a.score||idCompare(a,b));
 const selected=[],selectedIds=new Set(),categories=new Map(),variants=new Set(),effects=new Set();
 const eligible=item=>!selectedIds.has(item.id)&&!variants.has(item.variantGroupId||item.id)&&(categories.get(item.categoryId)||0)<c.maxPerCategory;
 const add=item=>{selected.push(item);selectedIds.add(item.id);variants.add(item.variantGroupId||item.id);categories.set(item.categoryId,(categories.get(item.categoryId)||0)+1);effects.add(item.effectType)};
 if(ranked.length)add(ranked[0]);
 // At most one scan per available effect type; scoring still orders the final rows.
 while(selected.length<c.limit){
  const next=ranked.find(item=>eligible(item)&&!effects.has(item.effectType));
  if(!next)break;
  add(next);
 }
 for(const item of ranked){if(selected.length>=c.limit)break;if(eligible(item))add(item)}
 selected.sort((a,b)=>b.score-a.score||idCompare(a,b));
 const notices=[];
 if(!n.complete)notices.push('选择尚未完成，先展示当前可试戴素材；可以返回补充偏好。');
 if(n.invalidRegions.length)notices.push('已忽略无效的关注区域，请核对选择。');
 if(!ranked.length)notices.push('当前关注区域暂没有符合条件的可试戴素材，可调整选择或浏览全部。');
 const uncovered=n.regions.filter(id=>!ranked.some(item=>score(item.regionFit&&item.regionFit[id])>=c.regionThreshold));
 if(uncovered.length&&ranked.length&&!n.all)notices.push(c.regions.filter(x=>uncovered.includes(x.id)).map(x=>x.name).join('、')+'暂没有对应的可试戴素材。');
 return {items:selected,ranked,notices,complete:n.complete,selection:n,libraryVersion:c.version,ruleVersion:'weighted-v1.0',
  errors:[...counts.entries()].filter(([,n])=>n>1).map(([id])=>'duplicate-id:'+id)};
}
module.exports={STATUSES,MODES,EFFECTS,validateConfig,resolveItem,normalizeInput,usable,recommend};
