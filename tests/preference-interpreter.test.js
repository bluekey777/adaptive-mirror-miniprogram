const test=require('node:test'),assert=require('node:assert/strict');
const interpreter=require('../miniprogram/packageTryon3d/logic/preference-interpreter');
const cases=require('./fixtures/preference-zh-cases');
for(const c of cases)test(c.id+' local Mock/evidence: '+c.text.slice(0,24),()=>{
 const p=interpreter.mockInterpret(c.text);
 for(const [k,v]of Object.entries(c.expected))assert.deepEqual(p[k],v);
 if(c.conflict)assert.deepEqual(interpreter.conflicts(c.text,{regions:c.regions,style:'natural'}).regions,c.conflict);
 if(c.safety)assert.equal(interpreter.localEvidence(c.text).safety,true);
 assert.deepEqual(p.confirmedExclusions,[]);
 assert.ok(!('description'in p));assert.ok(!('assetPath'in p));
});
test('untrusted output is limited to known enums/categories and removing a tag is local',()=>{
 const p=interpreter.validatePreference({primaryGoal:'make-up-a-route',excludedCategories:['../../evil','C01'],confirmedExclusions:['C01','C02'],
  interpretationStatus:'confirmed',source:'jev',modelVersion:'jev-1.13.0',avoidEarPressure:'true',preferredColors:['black','bad']});
 assert.equal(p.primaryGoal,'unspecified');assert.equal(p.avoidEarPressure,false);
 assert.deepEqual(p.excludedCategories,['C01']);assert.deepEqual(p.confirmedExclusions,['C01']);assert.deepEqual(p.preferredColors,['black']);
 assert.deepEqual(interpreter.removeTag(p,'confirmedExclusions','C01').confirmedExclusions,[]);
 assert.deepEqual(interpreter.removeTag(p,'preferredColors','black').preferredColors,[]);
});

test('double-negation of not wearing never becomes a hard exclusion',()=>{
 for(const text of ['我不希望不戴眼镜','我不喜欢不戴帽子','我不想不使用发带'])assert.deepEqual(interpreter.localEvidence(text).excludedCategories,[]);
});
