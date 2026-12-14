const cfg=require('../data/preference-config');
const {validatePreference}=require('./preference-interpreter');
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
function normalized(raw){
 const p=validatePreference(raw);
 return p.interpretationStatus==='confirmed'?p:null;
}
function excluded(item,p){return !!p&&(p.confirmedExclusions.includes(item.categoryId)||p.confirmedExcludedContacts.some(x=>cfg.attributes(item).contactTags.includes(x)));}
function colorGroups(tags){
 tags=Array.isArray(tags)?tags.filter(x=>typeof x==='string'):[];
 const out=new Set();
 for(const tag of Array.isArray(tags)?tags:[])for(const [id,words]of Object.entries(cfg.COLORS))if(words.some(w=>tag===w||tag.includes(w)))out.add(id);
 if((tags||[]).some(x=>/浅|淡|米白|米色|奶油|白色/.test(x)))out.add('light');
 if((tags||[]).some(x=>/深|藏蓝|海军蓝|黑/.test(x)))out.add('dark');
 if((tags||[]).some(x=>/鲜艳|亮色|彩色/.test(x)))out.add('bright');
 return out;
}
function adjust(item,p,regions){
 const r=cfg.RULES,a=cfg.attributes(item),details=[];
 const add=(rule,points,label)=>details.push({rule,points,label});
 const sufficient=(regions||[]).some(id=>(item.regionFit?.[id]||0)>=r.adequateRegion);
 if(p.primaryGoal==='coverage'&&item.effectType==='direct-cover'&&(regions||[]).some(id=>a.coverageRegions.includes(id)))
 add('coverage',r.coverage,'对应关注区域的遮盖方向');
 if(p.primaryGoal==='decoration'&&item.effectType==='visual-decoration'&&sufficient)add('decoration',r.decoration,'符合视觉装饰偏好');
 if(p.primaryGoal==='coordination'&&item.effectType==='color-coordination'&&sufficient)add('coordination',r.coordination,'符合造型协调偏好');
 if(p.visibilityPreference==='subtle'&&a.visibilityTags.includes('subtle'))add('subtle',r.subtle,'符合低调造型偏好');
 if((p.visibilityPreference==='subtle'||p.rejectExpressive)&&a.visibilityTags.includes('expressive'))add('too-expressive',r.tooExpressive,'减少突出装饰');
 if(p.visibilityPreference==='expressive'&&a.visibilityTags.includes('expressive'))add('expressive',r.expressive,'符合个性造型偏好');
 const colors=colorGroups(item.colorTags);
 if(p.preferredColors.some(x=>colors.has(x)))add('preferred-color',r.preferredColor,'符合明确颜色偏好');
 if(p.dislikedColors.some(x=>colors.has(x)))add('disliked-color',r.dislikedColor,'减少不喜欢的颜色');
 if(p.avoidEarPressure&&a.contactTags.includes('ear-contact'))add('ear-contact',r.earContact,'减少需要耳周接触的款式');
 if(p.avoidHeadPressure&&a.contactTags.includes('head-contact'))add('head-contact',r.headContact,'减少需要头部接触的款式');
 return {preferenceAdjustment:clamp(details.reduce((n,x)=>n+x.points,0),r.minAdjustment,r.maxAdjustment),preferenceDetails:details};
}
function apply(item,p,regions,baseScore){
 const a=adjust(item,p,regions),finalScore=round(clamp(baseScore+a.preferenceAdjustment,0,100));
 return {...a,baseScore,finalScore,score:finalScore,preferenceRuleVersion:cfg.VERSION,
 semanticSource:p.source,semanticModelVersion:p.modelVersion,
 semanticReason:a.preferenceDetails.filter(x=>x.points>0).slice(0,2).map(x=>x.label).join('，')};
}
module.exports={normalized,excluded,adjust,apply,colorGroups};
