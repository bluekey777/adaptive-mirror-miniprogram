// Shared, deterministic validation/local evidence. Never creates asset IDs, paths or routes.
const cfg=require('../data/preference-config');
const options=require('../data/recommendation-config');
const ids=Object.keys(options.CATEGORIES);
const unique=a=>[...new Set(a)];
const clauses=text=>text.split(/(?:[，,。；;！!？?\n]|但是|不过|可是|而是|但|却)/).map(x=>x.trim()).filter(Boolean);
const uncertain=s=>/好像|也许|可能|似乎|不确定|不知道|没用过|没戴过|未用过|是否|要不要|试试|试试看|如果|假如/.test(s);
const doubleNegative=s=>/不是不|并非不|并不是不|没有不|不能说不|不代表不|不是不能|并非不能|不希望不|不喜欢不|不想不|不愿不|不需要不|不用排除|无需排除|不需要拒绝/.test(s);
const denied=s=>/不喜欢|不希望|不想|不要|不愿|拒绝|避免|排除|不能接受|不能戴|不爱|别推荐|不推荐|不需要|不必|不用|无需|不打算|不戴|不使用/.test(s);
const approved=s=>/喜欢|希望|想要|偏好|想用|想戴|想遮|想装饰|想搭配|想看起来|想要看起来|重视|更想|主要想/.test(s);
const CATEGORY_WORDS={C01:'帽子|棒球帽|渔夫帽|贝雷帽|头巾帽',C02:'眼镜|镜框|太阳镜',C03:'发带|发箍',C04:'发夹',
 C05:'耳罩|耳包',C06:'贴饰|贴脸|贴在脸|贴着脸|脸上贴|贴脸的东西',C07:'丝巾|围饰',C08:'假发|发片|刘海片',C09:'肤色修饰',C10:'衣领'};
const REGION_WORDS={forehead:'额头|前额|发际线',temple:'太阳穴|侧额',eye:'眼周|眼睛周围',side:'面颊|颧|侧脸|耳周',jaw:'下颌|下巴',neck:'颈|脖子'};
function blank(status='unavailable',source='local'){
 return {schemaVersion:2,primaryGoal:'unspecified',visibilityPreference:'unspecified',preferredColors:[],dislikedColors:[],
 excludedCategories:[],confirmedExclusions:[],excludedContacts:[],confirmedExcludedContacts:[],avoidEarPressure:false,avoidHeadPressure:false,rejectExpressive:false,
 interpretationStatus:status,source,modelVersion:'',ruleVersion:cfg.VERSION,confidence:{}};
}
function validateText(text){
 if(typeof text!=='string')return {ok:false,reason:'invalid-text'};
 const clean=text.trim(),length=Array.from(clean).length;
 if(!length)return {ok:false,reason:'empty'};
 if(length>cfg.CLIENT.maxCharacters)return {ok:false,reason:'too-long'};
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(clean))return {ok:false,reason:'invalid-text'};
 if(/姓名\s*[:：]|身份证|病历号|住院号|就诊号|手机号|电话号码|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:^|\D)1[3-9]\d{9}(?:\D|$)|(?:^|\D)\d{17}[\dXx](?:\D|$)/i.test(clean))
 return {ok:false,reason:'personal-information'};
 return {ok:true,text:clean,length};
}
function localEvidence(text){
 const p=blank('uncertain');
 const regions=[];
 for(const s of clauses(typeof text==='string'?text:'')){
  if(uncertain(s)||doubleNegative(s))continue;
  const negative=denied(s);
  // At most one attitude per clause: ambiguous contrasts are left for JEV, never hard exclusions.
  const mixed=/但是|但|不过|却/.test(s);
  if(negative&&!mixed){
   if(/完全|任何|所有|一律|全部/.test(s)&&/接触|压|勒|紧束/.test(s)){
    if(/耳/.test(s))p.excludedContacts.push('ear-contact');
    if(/头部|头上/.test(s))p.excludedContacts.push('head-contact');
   }
   for(const [id,words] of Object.entries(CATEGORY_WORDS))if(new RegExp(words).test(s))p.excludedCategories.push(id);
  }
  if(/不希望|不要|避免|不喜欢|不想/.test(s)&&/耳.{0,8}(压|勒|挤)|压.{0,8}耳/.test(s))p.avoidEarPressure=true;
  if(/不希望|不要|避免|不喜欢|不想/.test(s)&&/(头.{0,8}(紧|压|勒|束)|紧束|压迫头)/.test(s))p.avoidHeadPressure=true;
  if(negative&&/夸张|花哨|高装饰|太显眼|鲜艳/.test(s))p.rejectExpressive=true;
  for(const [color,words] of Object.entries(cfg.COLORS)){
   const colorText=color==='white'?s.replace(/米白色?/g,''):s;
   if(!words.some(w=>colorText.includes(w)))continue;
   if(negative&&!mixed)p.dislikedColors.push(color);
   else if(approved(s)&&!negative)p.preferredColors.push(color);
  }
  if(!negative&&(approved(s)||/修饰|遮住|遮盖|遮挡|看不出.*瘢痕/.test(s))){
   for(const [id,words] of Object.entries(REGION_WORDS))if(new RegExp(words).test(s))regions.push(id);
  }
 }
 p.excludedCategories=unique(p.excludedCategories);p.excludedContacts=unique(p.excludedContacts);
 p.preferredColors=unique(p.preferredColors);p.dislikedColors=unique(p.dislikedColors);
 // Contradictory explicit color instructions do not silently pick a winner.
 const conflict=p.preferredColors.filter(x=>p.dislikedColors.includes(x));
 p.preferredColors=p.preferredColors.filter(x=>!conflict.includes(x));p.dislikedColors=p.dislikedColors.filter(x=>!conflict.includes(x));
 return {...p,regions:unique(regions),safety:/皮肤.{0,5}(破损|破了|不舒服|疼|过敏)|伤口|佩戴.{0,5}疼|贴.{0,8}过敏|贴.{0,8}不舒服/.test(text||'')};
}
function interpretRules(text,source){
 const v=validateText(text);if(!v.ok)return blank('unavailable',source);
 const p=localEvidence(v.text);
 for(const s of clauses(v.text)){
  if(uncertain(s)||doubleNegative(s)||denied(s))continue;
  if(/遮住|遮盖|遮挡|看不出.*瘢痕|盖住/.test(s))p.primaryGoal='coverage';
  else if(p.primaryGoal!=='coverage'&&/装饰|小花/.test(s))p.primaryGoal='decoration';
  else if(p.primaryGoal==='unspecified'&&/协调|搭配|整体造型/.test(s))p.primaryGoal='coordination';
  if(/自然|简单|低调|不显眼|普通一点|简约/.test(s))p.visibilityPreference='subtle';
  if(/酷|个性|突出|显眼|鲜艳|夸张|花哨/.test(s))p.visibilityPreference='expressive';
  if(/适中|适度/.test(s))p.visibilityPreference='moderate';
 }
 if(p.rejectExpressive)p.visibilityPreference='subtle';
 p.interpretationStatus=tags(p).length||p.excludedCategories.length||p.excludedContacts.length?'confirmed':'uncertain';
 p.source=source;p.modelVersion=source==='mock'?'mock-rules-v2.0':'';delete p.regions;delete p.safety;
 return validatePreference(p);
}
function mockInterpret(text){return interpretRules(text,'mock');}
const SCENE_WORDS={daily:'日常|平时|每天|日用',work:'工作|通勤|上班|办公室',social:'社交|聚会|朋友见面',leisure:'户外|外出|休闲|出游|旅游|运动'};
const STYLE_WORDS={natural:'自然|简单|简约|低调|普通一点',neat:'清爽|利落|中性|干净|简洁',bold:'优雅|精致|柔和',easy:'休闲|轻松|随意'};
function validateSelection(raw){
 const src=raw&&typeof raw==='object'?raw:{};
 return {regions:options.REGIONS.filter(x=>Array.isArray(src.regions)&&src.regions.includes(x.id)).map(x=>x.id),
 scene:options.SCENES.some(x=>x.id===src.scene)?src.scene:'',
 style:options.STYLES.some(x=>x.id===src.style)?src.style:''};
}
function selectionTags(raw){
 const s=validateSelection(raw),out=s.regions.map(id=>({id:'region:'+id,field:'selection.regions',value:id,label:'关注'+options.REGIONS.find(x=>x.id===id).name}));
 for(const [field,list]of [['scene',options.SCENES],['style',options.STYLES]])if(s[field])
 out.push({id:'selection:'+field,field:'selection.'+field,value:s[field],label:list.find(x=>x.id===s[field]).name});
 return out;
}
function interpretLocally(text){
 const p=interpretRules(text,'local'),v=validateText(text),selection={regions:[],scene:'',style:''},ambiguities=[];
 if(!v.ok)return {...p,selection,ambiguities};
 const regions=localEvidence(v.text).regions,scenes=[],styles=[];
 for(const s of clauses(v.text)){
  if(uncertain(s)||doubleNegative(s)||denied(s))continue;
  for(const [id,words]of Object.entries(SCENE_WORDS))if(new RegExp(words).test(s))scenes.push(id);
  for(const [id,words]of Object.entries(STYLE_WORDS))if(new RegExp(words).test(s))styles.push(id);
 }
 selection.regions=regions;
 const sceneIds=unique(scenes),styleIds=unique(styles);
 if(sceneIds.length===1)selection.scene=sceneIds[0];else if(sceneIds.length>1)ambiguities.push('描述包含多个场景，暂未指定单一场景。');
 if(styleIds.length===1)selection.style=styleIds[0];else if(styleIds.length>1)ambiguities.push('描述包含多个风格，暂未指定单一风格。');
 // Contradictory visibility clauses are not resolved by their order.
 const levels=new Set();
 for(const s of clauses(v.text)){
  if(uncertain(s)||doubleNegative(s)||denied(s))continue;
  if(/自然|简单|低调|不显眼|普通一点|简约/.test(s))levels.add('subtle');
  if(/酷|个性|突出|鲜艳|夸张|花哨/.test(s)||(/显眼/.test(s)&&!/不显眼/.test(s)))levels.add('expressive');
  if(/适中|适度/.test(s))levels.add('moderate');
 }
 if(levels.size===1)p.visibilityPreference=[...levels][0];
 if(levels.size>1){p.visibilityPreference='unspecified';ambiguities.push('装饰显眼程度表达不同，暂不按这一项调整。');}
 p.interpretationStatus=tags(p).length||p.excludedCategories.length||p.excludedContacts.length||selectionTags(selection).length?'confirmed':'uncertain';
 return {...validatePreference(p),selection:validateSelection(selection),ambiguities};
}
function validatePreference(raw){
 if(!raw||typeof raw!=='object')return blank();
 if(raw.source!==undefined&&!['jev','mock','local'].includes(raw.source))return blank();
 if(raw.source==='jev'&&raw.interpretationStatus==='confirmed'&&!(typeof raw.modelVersion==='string'&&/^jev-[a-zA-Z0-9_.-]{1,72}$/.test(raw.modelVersion)))return blank();
 const p=blank(['confirmed','uncertain','unavailable'].includes(raw.interpretationStatus)?raw.interpretationStatus:'unavailable',
 ['jev','mock','local'].includes(raw.source)?raw.source:'local');
 p.modelVersion=typeof raw.modelVersion==='string'&&/^[a-zA-Z0-9_.-]{1,80}$/.test(raw.modelVersion)?raw.modelVersion:'';
 if(p.interpretationStatus==='unavailable')return p;
 p.primaryGoal=cfg.GOALS.includes(raw.primaryGoal)?raw.primaryGoal:'unspecified';
 p.visibilityPreference=cfg.VISIBILITY.includes(raw.visibilityPreference)?raw.visibilityPreference:'unspecified';
 for(const k of ['preferredColors','dislikedColors'])p[k]=Array.isArray(raw[k])?unique(raw[k].filter(x=>Object.prototype.hasOwnProperty.call(cfg.COLORS,x))):[];
 p.excludedCategories=Array.isArray(raw.excludedCategories)?unique(raw.excludedCategories.filter(x=>ids.includes(x))):[];
 p.confirmedExclusions=Array.isArray(raw.confirmedExclusions)?unique(raw.confirmedExclusions.filter(x=>p.excludedCategories.includes(x))):[];
 p.excludedContacts=Array.isArray(raw.excludedContacts)?unique(raw.excludedContacts.filter(x=>['ear-contact','head-contact'].includes(x))):[];
 p.confirmedExcludedContacts=Array.isArray(raw.confirmedExcludedContacts)?unique(raw.confirmedExcludedContacts.filter(x=>p.excludedContacts.includes(x))):[];
 for(const k of ['avoidEarPressure','avoidHeadPressure','rejectExpressive'])p[k]=raw[k]===true;
 for(const k of ['primaryGoal','visibilityPreference','rejectFaceDecal','avoidEarPressure','avoidHeadPressure','rejectExpressive']){
  const n=raw.confidence?.[k];if(Number.isFinite(n)&&n>=0&&n<=1)p.confidence[k]=n;
 }
 return p;
}
function conflicts(text,input){
 const e=localEvidence(text),regions=e.regions.filter(x=>!(input.regions||[]).includes(x));
 const visibility=mockInterpret(text).visibilityPreference;
 return {regions,style:visibility==='expressive'&&['natural','neat'].includes(input.style)};
}
function tags(raw){
 const p=raw||{},a=[],add=(field,value,label)=>a.push({id:field+':'+value,field,value,label});
 const goal={coverage:'重视局部遮盖',decoration:'偏好视觉装饰',coordination:'重视造型协调'};
 if(goal[p.primaryGoal])add('primaryGoal',p.primaryGoal,goal[p.primaryGoal]);
 const vis={subtle:'偏好低调造型',moderate:'偏好适度装饰',expressive:'偏好个性造型'};
 if(vis[p.visibilityPreference])add('visibilityPreference',p.visibilityPreference,vis[p.visibilityPreference]);
 if(p.avoidEarPressure)add('avoidEarPressure',true,'避免耳周压迫');
 if(p.avoidHeadPressure)add('avoidHeadPressure',true,'避免头部紧束');
 if(p.rejectExpressive&&!vis[p.visibilityPreference])add('rejectExpressive',true,'减少夸张装饰');
 const colorNames={black:'黑色',gray:'灰色',cream:'米白色',white:'白色',pink:'粉色',blue:'蓝色',khaki:'卡其色',gold:'金属色',purple:'紫色',green:'绿色',bright:'鲜艳色',light:'浅色',dark:'深色'};
 for(const c of p.preferredColors||[])add('preferredColors',c,'偏好'+colorNames[c]);
 for(const c of p.dislikedColors||[])add('dislikedColors',c,'减少'+colorNames[c]);
 for(const c of p.confirmedExclusions||[])add('confirmedExclusions',c,'不推荐'+options.CATEGORIES[c]?.name);
 for(const c of p.confirmedExcludedContacts||[])add('confirmedExcludedContacts',c,c==='ear-contact'?'不推荐耳周接触款式':'不推荐头部接触款式');
 return a;
}
function removeTag(raw,field,value){
 const p=validatePreference(raw);
 if(['primaryGoal','visibilityPreference'].includes(field))p[field]='unspecified';
 else if(['avoidEarPressure','avoidHeadPressure','rejectExpressive'].includes(field))p[field]=false;
 else if(['preferredColors','dislikedColors','confirmedExclusions','confirmedExcludedContacts'].includes(field))p[field]=p[field].filter(x=>x!==value);
 return p;
}
module.exports={blank,validateText,localEvidence,mockInterpret,interpretLocally,validateSelection,selectionTags,validatePreference,conflicts,tags,removeTag};
