const test=require('node:test'),assert=require('node:assert/strict');
const materials=require('../miniprogram/packageTryon3d/logic/patient-materials');
test('patient browse adapter exposes concrete ready materials and safe real routes',()=>{
 const all=materials.recommend({all:true});
 assert.ok(all.length>=28);assert.ok(all.every(x=>x.tryOn&&x.assetStatus==='ready'&&materials.routeUrl(x)));
 assert.ok(all.some(x=>x.id==='rose-gold-round'&&x.route==='ar'));
 assert.ok(all.some(x=>x.id==='short-crop'&&x.route==='photo'&&x.photoKind==='bangs'));
 assert.ok(all.some(x=>x.id==='khaki-bucket'&&x.route==='ar'&&x.tryOn&&x.modelId==='khaki-bucket'));
 assert.ok(!all.some(x=>x.id==='hair-color'||x.id.startsWith('planned-')));
 assert.equal(materials.getMaterial('glasses-round').id,'rose-gold-round');
 assert.equal(materials.getMaterial('cap-baseball').id,'baseball-dark');
 assert.equal(materials.getMaterial('bangs').id,'short-crop');
 assert.equal(materials.getMaterial('side-ornament').tryOn,false);
 const neck=materials.recommendDetailed({regions:['neck'],scene:'work',style:'neat'});
 assert.deepEqual(neck.items,[]);assert.ok(neck.notices.length);
});
test('patient scene and style choices now affect numeric matching without displaying appearance scores',()=>{
 const input={regions:['eye'],scene:'work',style:'natural'};
 const a=materials.recommend(input),b=materials.recommend({...input,style:'bold'});
 assert.ok(a.length<=2&&b.length<=2);assert.notDeepEqual(a.map(x=>[x.id,x.score]),b.map(x=>[x.id,x.score]));
 for(const item of a.concat(b)){assert.ok(Number.isFinite(item.score)&&item.score>=0&&item.score<=100);assert.match(item.reason,/眼周/);}
 assert.deepEqual(materials.recommend(input),a);
 assert.ok(materials.recommend({}).every(x=>x.tryOn&&!x.personalized));
 assert.equal(materials.FLOW_STEPS[4].title,'正在准备试戴');
 assert.equal(materials.FLOW_STEPS[4].text,'正在打开试戴画面');
 assert.doesNotMatch(JSON.stringify(a),/祛疤|变美|治疗效果|防晒性能/);
});
test('verified color choices and intake labels retain their established data',()=>{
 const eyes=materials.colorChoices('jeeliz-rectangle');
 // 只有同一份模型文件的才算颜色变体；不同款式不能混进"颜色"
 assert.deepEqual(eyes.map(x=>x.id),['jeeliz-rectangle','jeeliz-haze','jeeliz-champagne','jeeliz-amber']);
 assert.equal(eyes.find(x=>x.on).id,'jeeliz-rectangle');
 assert.deepEqual(materials.colorChoices('rose-gold-round'),[],'不同款式没有颜色变体');
 assert.deepEqual(materials.colorChoices('baseball-dark'),[],'帽子也没有颜色变体');
 assert.equal(materials.intakeLine({regions:['eye','jaw'],scene:'work',style:'neat'}),'关注 眼周、下颌 · 工作通勤 · 清爽利落');
 assert.equal(materials.intakeLine(null),'');
 assert.deepEqual(materials.SCENES.map(x=>x.name),['日常生活','工作通勤','朋友聚会','外出休闲']);
 assert.deepEqual(materials.STYLES.map(x=>x.name),['自然简约','清爽利落','柔和优雅','休闲轻松']);
});
