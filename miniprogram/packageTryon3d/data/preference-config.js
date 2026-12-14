// V2 engineering parameters; visual preference scores are not clinical or pressure measurements.
const VERSION='preference-v2.0.0';
const CLIENT={enabled:true,mode:'local',timeoutMs:3000,cacheMs:300000,maxCache:20,maxCharacters:200,submissionVersion:'text-recommendation-v2'};
const GOALS=['coverage','decoration','coordination','unspecified'];
const VISIBILITY=['subtle','moderate','expressive','unspecified'];
const COLORS={
 black:['黑色','黑','纯黑'],gray:['灰色','浅灰','深灰','灰'],cream:['米白','米色','奶油','米白色'],white:['白色','纯白'],
 pink:['粉色','浅粉','豆沙','粉'],blue:['蓝色','海军蓝','藏蓝','蓝'],khaki:['卡其'],gold:['金色','玫瑰金','金属'],
 purple:['紫色','淡紫'],green:['绿色','橄榄'],bright:['鲜艳','亮色','彩色'],light:['浅色'],dark:['深色']
};
const RULES={version:VERSION,choiceConfidence:.8,noulYes:.85,noulNo:.15,adequateRegion:60,coverage:12,decoration:10,coordination:10,
 subtle:8,expressive:8,tooExpressive:-8,preferredColor:6,dislikedColor:-6,earContact:-10,headContact:-10,
 minAdjustment:-18,maxAdjustment:18};
const CATEGORY_ATTRIBUTES={
 C01:{visibilityTags:['moderate'],contactTags:['head-contact']},C02:{visibilityTags:['subtle'],contactTags:['ear-contact']},
 C03:{visibilityTags:['moderate'],contactTags:['head-contact']},C04:{visibilityTags:['moderate'],contactTags:['head-contact']},
 C05:{visibilityTags:['expressive'],contactTags:['ear-contact','head-contact']},C06:{visibilityTags:['expressive'],contactTags:['face-contact']},
 C07:{visibilityTags:['moderate'],contactTags:[]},C08:{visibilityTags:['moderate'],contactTags:[]},
 C09:{visibilityTags:['subtle'],contactTags:[]},C10:{visibilityTags:['subtle'],contactTags:[]}
};
const SUBTYPE_ATTRIBUTES={
 'C01-S01':{visibilityTags:['subtle']},'C01-S02':{visibilityTags:['subtle']},'C01-S03':{visibilityTags:['subtle']},
 'C01-S07':{visibilityTags:['expressive']},'C02-S04':{visibilityTags:['expressive']},
 'C03-S01':{visibilityTags:['subtle']},'C04-S05':{visibilityTags:['subtle']},'C08-S01':{visibilityTags:['subtle']}
};
// Coverage must be explicitly mapped; high RegionFit alone does not prove occlusion.
const CATEGORY_COVERAGE={C01:['forehead'],C03:['forehead','temple'],C05:['side'],C07:['jaw','neck'],C08:['forehead'],C10:['jaw','neck']};
const SUBTYPE_COVERAGE={'C01-S03':['forehead','temple'],'C01-S06':['forehead','temple','side'],
 'C07-S03':['forehead','temple'],'C08-S02':['temple','side'],'C08-S04':['forehead','temple']};
function attributes(item){
 const a=Object.assign({visibilityTags:['moderate'],contactTags:[]},CATEGORY_ATTRIBUTES[item.categoryId]||{},
 SUBTYPE_ATTRIBUTES[item.subtype]||{},item.preferenceAttributes||{});
 const coverage=item.coverageRegions||SUBTYPE_COVERAGE[item.subtype]||CATEGORY_COVERAGE[item.categoryId]||[];
 return {visibilityTags:(Array.isArray(a.visibilityTags)?a.visibilityTags:[]).filter(x=>['subtle','moderate','expressive'].includes(x)),
 contactTags:(Array.isArray(a.contactTags)?a.contactTags:[]).filter(x=>['ear-contact','head-contact','face-contact'].includes(x)),
 coverageRegions:(Array.isArray(coverage)?coverage:[]).filter(x=>(item.regionFit?.[x]||0)>=RULES.adequateRegion)};
}
module.exports={VERSION,CLIENT,GOALS,VISIBILITY,COLORS,RULES,CATEGORY_ATTRIBUTES,SUBTYPE_ATTRIBUTES,attributes};
