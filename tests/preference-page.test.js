const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {createRequire}=require('node:module'),intake=require('../miniprogram/lib/patient-path');
const interpreter=require('../miniprogram/packageTryon3d/logic/preference-interpreter');
function page(decisions=[],storage={}){
 const filename=path.join(__dirname,'../miniprogram/packageTryon3d/pages/home/home.js');let definition;const modals=[],toasts=[];
 const wx={getStorageSync:k=>storage[k],setStorageSync:(k,v)=>storage[k]=v,setNavigationBarColor(){},showToast:o=>toasts.push(o.title),
 showModal:o=>{modals.push(o);o.success({confirm:decisions.shift()===true})}};
 vm.runInNewContext(fs.readFileSync(filename,'utf8'),{Page:p=>definition=p,wx,require:createRequire(filename)});
 const p={...definition,data:structuredClone(definition.data),setData(patch){Object.assign(this.data,patch)}};
 p.onLoad({});p.go=(step,extra)=>p.applyStep(step,extra);
 p.data.regionIds=['forehead'];p.data.scene='work';p.data.style='bold';
 return {p,storage,modals,toasts};
}
test('one text box sits on STEP 02 below region choices, and STEP 03 contains only structured choices',()=>{
 const w=fs.readFileSync(path.join(__dirname,'../miniprogram/packageTryon3d/pages/home/home.wxml'),'utf8');
 const concern=w.slice(w.indexOf('<block wx:if="{{step === \'concern\'}}">'),w.indexOf('<block wx:elif="{{step === \'prefer\'}}">'));
 const prefer=w.slice(w.indexOf('<block wx:elif="{{step === \'prefer\'}}">'),w.indexOf('<block wx:elif="{{step === \'browse\'}}">'));
 assert.equal((w.match(/<textarea/g)||[]).length,1);assert.match(concern,/说明你的要求/);assert.match(concern,/generateFromDescription/);
 assert.ok(concern.indexOf('<textarea')>concern.indexOf('关注部位'));assert.doesNotMatch(prefer,/<textarea|还有什么特别/);
 assert.match(w,/仅在本机解析/);
});
test('local text path goes directly concern to browse and never merges selected buttons',async()=>{
 const {p,storage,modals}=page();
 p.onDescriptionInput({detail:{value:'希望遮住右边太阳穴，日常用，喜欢自然简单的浅色饰品'}});
 assert.equal(p._preferenceClient,undefined);assert.equal(p.data.step,'concern');
 await p.generateFromDescription();
 assert.equal(p.data.step,'browse');assert.equal(p.data.recommendationMode,'text');
 assert.deepEqual(Array.from(p._recommendation.selection.regions),['temple']);
 assert.equal(p._recommendation.selection.scene,'daily');assert.equal(p._recommendation.selection.style,'natural');
 assert.deepEqual(Array.from(p.data.regionIds),['forehead']);assert.equal(p.data.scene,'work');assert.equal(p.data.style,'bold');assert.equal(modals.length,0);
 assert.equal(p._acceptedPreference.source,'local');assert.equal(p.data.semanticMock,false);
 assert.ok(p.data.semanticTags.some(x=>x.field==='selection.regions'&&x.value==='temple'));
 assert.equal(JSON.stringify(storage).includes('希望遮住'),false);
 assert.deepEqual(storage[intake.INTAKE_KEY].textSelection,{regions:['temple'],scene:'daily',style:'natural'});
 p.onUnload();
});
test('structured path clears text and preserves the original region/scene/style flow without analysis',()=>{
 const {p}=page();p.data.description='喜欢眼镜';p.toPrefer();assert.equal(p.data.step,'prefer');assert.equal(p.data.description,'');
 p.toBrowse();assert.equal(p.data.step,'browse');assert.equal(p.data.recommendationMode,'structured');
 assert.equal(p._preferenceClient,undefined);assert.deepEqual(Array.from(p._recommendation.selection.regions),['forehead']);
 assert.equal(p._recommendation.selection.scene,'work');assert.equal(p._recommendation.selection.style,'bold');p.onUnload();
});
test('unspecified text choices stay empty instead of inheriting previous choices; malformed text stays editable',async()=>{
 const {p,toasts}=page();p.data.description='想好看一点，但不知道选什么';
 await p.generateFromDescription();assert.deepEqual(Array.from(p._recommendation.selection.regions),[]);
 assert.equal(p._recommendation.selection.scene,'');assert.equal(p._recommendation.selection.style,'');
 assert.ok(p.data.cards.length);assert.ok(p.data.semanticNotice.includes('暂未识别'));
 p.editDescription();p.data.description='病历号12345';await p.generateFromDescription();assert.equal(p.data.step,'concern');assert.ok(toasts.length);
 p.data.description='   ';await p.generateFromDescription();assert.ok(toasts.some(x=>x.includes('先写下')));p.onUnload();
});
test('recognized dimensions are removable and returning/editing goes to concern, not style page',async()=>{
 const {p}=page();p.data.description='希望遮住太阳穴，日常用，喜欢自然';
 await p.generateFromDescription();
 p.removeSemanticTag({currentTarget:{dataset:{field:'selection.regions',value:'temple'}}});
 assert.deepEqual(Array.from(p._recommendation.selection.regions),[]);
 p.removeSemanticTag({currentTarget:{dataset:{field:'selection.style',value:'natural'}}});assert.equal(p._recommendation.selection.style,'');
 p.back();assert.equal(p.data.step,'concern');p.showStep('browse');p.editDescription();assert.equal(p.data.step,'concern');
 p.clearSemantic();assert.equal(p.data.recommendationMode,'structured');assert.equal(p.data.description,'');p.onUnload();
});
test('explicit exclusion still requires confirmation; declined restrictions do not invent inferred choices',async()=>{
 const {p,modals}=page([true]);p.data.description='不喜欢戴帽子';
 await p.generateFromDescription();assert.equal(modals.length,1);assert.equal(p.data.cards.some(x=>x.categoryId==='C01'),false);
 p.paintCards(true);assert.equal(p.data.cards.some(x=>x.categoryId==='C01'),false);
 p.removeSemanticTag({currentTarget:{dataset:{field:'confirmedExclusions',value:'C01'}}});assert.ok(p.data.cards.some(x=>x.categoryId==='C01'));p.onUnload();
 const no=page([false]).p;no.data.description='不喜欢戴帽子';await no.generateFromDescription();
 assert.equal(no._acceptedPreference,null);assert.ok(no.data.cards.some(x=>x.categoryId==='C01'));assert.deepEqual(Array.from(no._textSelection.regions),[]);no.onUnload();
});
test('pending analysis cannot overwrite an edit, manual path switch, hide or unload',async()=>{
 for(const action of ['edit','manual','hide','unload']){
 const {p}=page();p.data.description='喜欢自然';let resolve;
 p._preferenceClient={analyze:()=>new Promise(r=>resolve=r),cancel(){},dispose(){}};
 const run=p.generateFromDescription();assert.equal(p.data.semanticBusy,true);
 if(action==='edit')p.onDescriptionInput({detail:{value:'喜欢粉色'}});
 else if(action==='manual')p.toPrefer();else if(action==='hide')p.onHide();else p.onUnload();
 resolve({preference:interpreter.mockInterpret('喜欢自然'),selection:{regions:['temple'],scene:'daily',style:'natural'}});
 await run;assert.equal(p.data.semanticTags.length,0);assert.equal(p.data.semanticBusy,false);
 if(action==='manual')assert.equal(p.data.step,'prefer');
 if(action!=='unload')p.onUnload();
 }
});
test('text-derived choices survive return/reentry, while raw text and semantic cache are not persisted',async()=>{
 const {p,storage}=page();p.data.description='想遮住太阳穴，日常用，喜欢自然';await p.generateFromDescription();p.onUnload();
 const next=page([],storage).p;next.showStep('browse');next.paintCards(false);
 assert.equal(next.data.recommendationMode,'text');assert.deepEqual(Array.from(next._recommendation.selection.regions),['temple']);
 assert.equal(next.data.description,'');next.onUnload();
});
test('complete contact restriction and safety hint work on the direct text path',async()=>{
 const {p,modals}=page([true]);p.data.description='不要有任何东西接触耳朵，皮肤有破损';await p.generateFromDescription();
 assert.equal(modals.length,1);p.paintCards(true);assert.equal(p.data.cards.some(x=>x.categoryId==='C02'),false);
 assert.ok(p.data.semanticSafety.includes('不代表实际佩戴安全'));
 p.removeSemanticTag({currentTarget:{dataset:{field:'confirmedExcludedContacts',value:'ear-contact'}}});assert.ok(p.data.cards.some(x=>x.categoryId==='C02'));p.onUnload();
});
