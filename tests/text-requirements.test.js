const test=require('node:test'),assert=require('node:assert/strict'),p=require('../miniprogram/packageTryon3d/logic/preference-interpreter');
test('local interpretation supplies explicit choice IDs without an external model',()=>{
 const out=p.interpretLocally('希望遮住右边太阳穴，日常用，喜欢自然简单的浅色饰品，不希望有东西压着耳朵');
 assert.equal(out.source,'local');assert.equal(out.modelVersion,'');
 assert.deepEqual(out.selection,{regions:['temple'],scene:'daily',style:'natural'});
 assert.equal(out.primaryGoal,'coverage');assert.equal(out.avoidEarPressure,true);
});
test('unmentioned or conflicting scene/style remain unspecified',()=>{
 assert.deepEqual(p.interpretLocally('希望遮住额头').selection,{regions:['forehead'],scene:'',style:''});
 assert.equal(p.interpretLocally('喜欢自然也喜欢精致').selection.style,'');
});
test('region multi-selection keeps actual IDs and negative mentions are not added',()=>{
 const p2=p.interpretLocally('想遮住额头和右边太阳穴，不需要遮住面颊');
 assert.deepEqual(p2.selection.regions,['forehead','temple']);
 assert.deepEqual(p.interpretLocally('想遮住下巴和脖子').selection.regions,['jaw','neck']);
});
test('local style/scenes map to existing choices, never create a new option or route',()=>{
 const examples=[['工作通勤时用，想要清爽利落','work','neat'],['朋友聚会想要精致优雅','social','bold'],['外出休闲，喜欢轻松造型','leisure','easy']];
 for(const [text,scene,style]of examples){const out=p.interpretLocally(text);assert.equal(out.selection.scene,scene);assert.equal(out.selection.style,style);}
 assert.deepEqual(p.validateSelection({regions:['side','temple','bad'],scene:'fake',style:'fake',assetPath:'/evil'}),{regions:['temple','side'],scene:'',style:''});
});
test('local production mode distinguishes negation and uncertainty without claiming model inference',()=>{
 assert.deepEqual(p.interpretLocally('并不是不喜欢发带').excludedCategories,[]);
 assert.deepEqual(p.interpretLocally('贴饰好像也可以试试').excludedCategories,[]);
 assert.equal(p.interpretLocally('希望不显眼').visibilityPreference,'subtle');
 assert.equal(p.interpretLocally('不用遮盖，想用漂亮的小花装饰').primaryGoal,'decoration');
 assert.equal(p.interpretLocally('喜欢自然也喜欢很酷的个性造型').visibilityPreference,'unspecified');
 assert.equal(p.interpretLocally('今天晴天').interpretationStatus,'uncertain');
 assert.equal(p.interpretLocally('字'.repeat(201)).interpretationStatus,'unavailable');
});
const cases=require('./fixtures/preference-zh-cases');
for(const c of cases)test(c.id+' production local preference labels',()=>{
 const out=p.interpretLocally(c.text);
 for(const [field,expected]of Object.entries(c.expected))assert.deepEqual(out[field],expected);
 assert.equal(out.source,'local');assert.equal(out.modelVersion,'');
});
