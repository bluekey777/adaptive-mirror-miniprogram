// Existing Soft Flow options are authoritative. Scores are configurable visual heuristics, not clinical evidence.
const REGIONS=[{id:'forehead',name:'额头'},{id:'temple',name:'太阳穴'},{id:'eye',name:'眼周'},{id:'side',name:'侧脸'},{id:'jaw',name:'下颌'},{id:'neck',name:'颈部'}];
const SCENES=[{id:'daily',name:'日常生活',icon:'sun'},{id:'work',name:'工作通勤',icon:'bag'},{id:'social',name:'朋友聚会',icon:'people'},{id:'leisure',name:'外出休闲',icon:'cup'}];
const STYLES=[{id:'natural',name:'自然简约'},{id:'neat',name:'清爽利落'},{id:'bold',name:'柔和优雅'},{id:'easy',name:'休闲轻松'}];
const LIBRARY_VERSION='material-library-1.1.0';
const RULES={version:LIBRARY_VERSION,weights:{region:.55,scene:.25,style:.20},regionThreshold:30,limit:4,maxPerCategory:2,regions:REGIONS,scenes:SCENES,styles:STYLES};
const table=(list,values)=>Object.fromEntries(list.map((x,i)=>[x.id,values[i]===undefined?0:values[i]]));
const fit=(region,scene,style)=>({regionFit:table(REGIONS,region),sceneFit:table(SCENES,scene),styleFit:table(STYLES,style)});
const category=(id,name,region,scene,style,effectType,anchorRegion)=>({id,name,defaults:{...fit(region,scene,style),effectType,anchorRegion,schemaVersion:1}});
const CATEGORIES=Object.fromEntries([
 category('C01','帽子',[90,30,5,20,0,0],[75,35,70,90],[70,65,65,85],'direct-cover',['forehead','hairline']),
 category('C02','眼镜',[10,40,95,20,0,0],[90,85,85,75],[75,85,80,70],'visual-decoration',['eye','nose-bridge','temple']),
 category('C03','发箍发带',[65,85,5,65,0,0],[80,65,80,90],[80,70,65,90],'direct-cover',['hairline','temple','side-ear']),
 category('C04','侧边发夹',[10,85,20,75,0,0],[70,65,95,55],[75,65,95,85],'visual-decoration',['temple','side']),
 category('C05','耳罩',[20,35,0,95,0,0],[60,25,65,85],[75,65,65,85],'direct-cover',['side-ear']),
 category('C06','面部贴饰',[45,70,50,90,55,25],[65,35,95,55],[70,40,85,95],'visual-decoration',['side-cheek']),
 category('C07','丝巾围饰',[0,15,0,25,80,95],[85,80,85,65],[85,70,90,70],'direct-cover',['neck','jaw']),
 category('C08','发片与发型',[90,65,0,45,5,0],[85,85,80,65],[90,80,85,70],'direct-cover',['forehead','hairline','temple']),
 category('C09','肤色外观修饰',[70,70,70,95,75,75],[90,90,80,80],[90,85,70,60],'color-coordination',['side-cheek']),
 category('C10','衣领',[0,0,0,10,80,95],[80,95,75,55],[85,95,85,65],'direct-cover',['jaw','neck'])
].map(x=>[x.id,x]));
const subtype=(id,categoryId,name,defaults={})=>({id,categoryId,name,defaults});
const SUBTYPES=Object.fromEntries([
 subtype('C01-S01','C01','棒球帽',{...fit([95,25,0,10,0,0],[90,45,65,95],[75,90,45,90])}),
 subtype('C01-S02','C01','渔夫帽',{...fit([90,45,5,35,0,0],[85,35,80,95],[85,70,60,90])}),
 subtype('C01-S03','C01','针织帽',{...fit([85,65,0,60,0,0],[75,35,70,90],[80,70,60,85])}),
 subtype('C01-S04','C01','贝雷帽',{...fit([85,35,0,20,0,0],[75,65,95,60],[85,65,95,70])}),
 subtype('C01-S05','C01','运动遮阳帽',{...fit([80,20,0,10,0,0],[65,20,55,95],[65,80,35,95])}),
 subtype('C01-S06','C01','头巾帽',{...fit([90,85,0,90,45,15],[75,45,85,70],[85,55,90,75]),anchorRegion:['forehead','temple','side-ear','jaw-tie']}),
 subtype('C01-S07','C01','宽檐帽',{...fit([90,45,5,35,0,0],[70,25,85,95],[80,55,85,85])}),
 subtype('C01-S08','C01','筒帽',{...fit([80,20,0,10,0,0],[60,65,90,40],[70,80,95,55])}),
 subtype('C01-S09','C01','报童帽',{...fit([90,35,0,25,0,0],[80,65,85,80],[75,90,75,85])}),
 subtype('C02-S01','C02','圆框眼镜'),subtype('C02-S02','C02','方框眼镜'),
 subtype('C02-S03','C02','金属框眼镜'),subtype('C02-S04','C02','装饰眼镜'),
 subtype('C02-S05','C02','太阳镜',{...fit([10,40,95,30,0,0],[75,55,90,95],[70,80,75,95])}),
 subtype('C03-S01','C03','宽发箍',{...fit([75,90,0,75,0,0],[85,65,85,90],[85,75,70,85])}),
 subtype('C03-S02','C03','交叉发带'),subtype('C03-S03','C03','缎面发箍',{styleFit:table(STYLES,[85,55,95,70])}),
 subtype('C03-S04','C03','运动发带',{...fit([60,80,0,65,0,0],[75,40,65,95],[65,85,40,95])}),
 ...['珍珠发夹','花朵发夹','叶枝发夹','蝴蝶结发夹','极简金属发夹'].map((name,i)=>subtype('C04-S0'+(i+1),'C04',name)),
 ...['针织耳罩','绒毛耳罩','装饰耳罩'].map((name,i)=>subtype('C05-S0'+(i+1),'C05',name)),
 ...['花朵贴饰','花瓣贴饰','星点贴饰','几何贴饰'].map((name,i)=>subtype('C06-S0'+(i+1),'C06',name,i===2?{regionFit:table(REGIONS,[45,70,85,85,40,15])}:{})),
 ...['颈部丝巾','颈部围饰','发间丝巾'].map((name,i)=>subtype('C07-S0'+(i+1),'C07',name,i===2?{regionFit:table(REGIONS,[70,70,0,55,0,0]),anchorRegion:['hairline','temple']}:{})),
 subtype('C08-S01','C08','刘海片',{regionFit:table(REGIONS,[95,35,0,15,0,0])}),
 subtype('C08-S02','C08','鬓角发片',{regionFit:table(REGIONS,[35,95,0,80,0,0])}),
 subtype('C08-S03','C08','局部假发'),subtype('C08-S04','C08','完整发型'),
 subtype('C08-S05','C08','发色方向',{effectType:'color-coordination'}),
 subtype('C09-S01','C09','虚拟肤色伪装'),subtype('C09-S02','C09','色彩协调模拟'),
 subtype('C10-S01','C10','立领'),subtype('C10-S02','C10','衬衫领')
].map(x=>[x.id,x]));
// Explicit overrides are data, not branches in the scorer. Future catalog records may use their own recommendation object.
const ITEM_OVERRIDES={
 'headband-pending-0':{categoryId:'C03',subtype:'C03-S01',assetStatus:'planned'},
 'headband-pending-1':{categoryId:'C03',subtype:'C03-S04',assetStatus:'planned'},
 ...Object.fromEntries([0,1,2,3].map(i=>['hair-color-'+i,{categoryId:'C08',subtype:'C08-S05',assetStatus:'planned'}])),
 
 'jeeliz-rectangle':{categoryId:'C02',subtype:'C02-S02',assetStatus:'ready',colorTags:['灰'],variantGroupId:'rectangle-basic',styleFit:table(STYLES,[80,95,70,65])},
 'jeeliz-haze':{categoryId:'C02',subtype:'C02-S02',assetStatus:'ready',colorTags:['浅灰'],variantGroupId:'rectangle-basic',styleFit:table(STYLES,[80,95,70,65])},
 'jeeliz-champagne':{categoryId:'C02',subtype:'C02-S02',assetStatus:'ready',colorTags:['香槟'],variantGroupId:'rectangle-basic',styleFit:table(STYLES,[80,95,70,65])},
 'jeeliz-amber':{categoryId:'C02',subtype:'C02-S02',assetStatus:'ready',colorTags:['琥珀'],variantGroupId:'rectangle-basic',styleFit:table(STYLES,[80,95,70,65])},
 'khronos-metal':{categoryId:'C02',subtype:'C02-S05',assetStatus:'ready',colorTags:['金属','黑'],styleFit:table(STYLES,[55,80,80,95])},
 'rose-gold-round':{categoryId:'C02',subtype:'C02-S01',assetStatus:'ready',colorTags:['玫瑰金'],styleFit:table(STYLES,[85,60,95,85])},
 'charcoal-flat':{categoryId:'C02',subtype:'C02-S02',assetStatus:'ready',colorTags:['深灰'],styleFit:table(STYLES,[85,95,65,75])},
 'black-bold':{categoryId:'C02',subtype:'C02-S04',assetStatus:'ready',colorTags:['黑'],styleFit:table(STYLES,[60,85,55,95])},
 'baseball-dark':{categoryId:'C01',subtype:'C01-S01',assetStatus:'ready',colorTags:['黑'],variantGroupId:'low-profile-baseball'},
 'lavender-visor':{categoryId:'C01',subtype:'C01-S05',colorTags:['淡紫'],styleFit:table(STYLES,[80,65,60,95])},
 'navy-baseball':{categoryId:'C01',subtype:'C01-S01',colorTags:['藏蓝'],variantGroupId:'low-profile-baseball'},
 'straw-navy-bow':{categoryId:'C01',subtype:'C01-S07',colorTags:['草色','藏蓝'],variantGroupId:'straw-bow'},
 'olive-sunhat':{categoryId:'C01',subtype:'C01-S07',colorTags:['橄榄'],styleFit:table(STYLES,[85,75,65,85])},
 'gray-pillbox':{categoryId:'C01',subtype:'C01-S08',colorTags:['灰']},
 'black-newsboy':{categoryId:'C01',subtype:'C01-S09',colorTags:['黑']},
 'khaki-headband':{categoryId:'C03',subtype:'C03-S01',colorTags:['卡其'],styleFit:table(STYLES,[90,85,60,75])},
 'blue-headband':{categoryId:'C03',subtype:'C03-S04',colorTags:['蓝'],styleFit:table(STYLES,[65,80,50,95])},
 'khaki-bucket':{categoryId:'C01',subtype:'C01-S02',colorTags:['卡其'],styleFit:table(STYLES,[90,80,65,85])},
 'rose-earmuffs':{categoryId:'C05',subtype:'C05-S02',colorTags:['粉'],styleFit:table(STYLES,[95,45,75,85])}
};
// User authorized all 13 imported GLBs as ready on 2026-10-11; visual validation scope is not inferred from CI.
for(const id of ['lavender-visor','navy-baseball','straw-navy-bow','olive-sunhat','gray-pillbox','black-newsboy','khaki-headband','blue-headband','khaki-bucket','rose-earmuffs'])ITEM_OVERRIDES[id].assetStatus='ready';
const PHOTO_OVERRIDES={
 'side-fringe':{subtype:'C08-S01',regionFit:table(REGIONS,[90,40,0,15,0,0])},
 'straight-fringe':{subtype:'C08-S01',regionFit:table(REGIONS,[95,35,0,15,0,0]),styleFit:table(STYLES,[80,90,75,80])},
 'short-crop':{subtype:'C08-S01',regionFit:table(REGIONS,[90,35,0,15,0,0]),styleFit:table(STYLES,[95,85,80,65])},
 'short-sidepart':{subtype:'C08-S04',styleFit:table(STYLES,[85,95,85,65])},
 'hair-soft-curtain':{subtype:'C08-S04',regionFit:table(REGIONS,[70,90,0,60,0,0]),styleFit:table(STYLES,[95,70,95,80])},
 'hair-french-bob':{subtype:'C08-S04',regionFit:table(REGIONS,[90,85,0,55,0,0]),styleFit:table(STYLES,[85,80,95,85])},
 'hair-asymmetric-sweep':{subtype:'C08-S04',assetStatus:'in_progress',regionFit:table(REGIONS,[0,0,0,0,0,0])},
 'hair-textured-forward':{subtype:'C08-S04',regionFit:table(REGIONS,[70,25,0,10,0,0]),styleFit:table(STYLES,[65,85,60,95])},
 'hair-soft-wavy-crop':{subtype:'C08-S04',regionFit:table(REGIONS,[75,80,0,50,0,0]),styleFit:table(STYLES,[95,65,90,80])},
 'hair-layered-fringe':{subtype:'C08-S01',regionFit:table(REGIONS,[90,35,0,10,0,0]),styleFit:table(STYLES,[70,70,80,90])}
};
const PLANNED=[
 ...Object.values(SUBTYPES).filter(x=>['C04','C06','C07','C09','C10'].includes(x.categoryId)).map(x=>({id:'planned-'+x.id,name:x.name,categoryId:x.categoryId,subtype:x.id,assetStatus:'planned',renderMode:x.categoryId==='C06'||x.categoryId==='C09'?'FACE_DECAL':x.categoryId==='C04'?'LIVE_AR':'PHOTO_TRYON'})),
 ...['C01-S03','C03-S02','C03-S03','C05-S01','C05-S03','C08-S02','C08-S03'].map(id=>({id:'planned-'+id,name:SUBTYPES[id].name,categoryId:SUBTYPES[id].categoryId,subtype:id,assetStatus:'planned',renderMode:id.startsWith('C08')?'PHOTO_TRYON':'LIVE_AR'}))
];
const ALIASES={'glasses-round':'rose-gold-round','glasses-square':'jeeliz-rectangle','glasses-halfrim':'charcoal-flat','cap-baseball':'baseball-dark',beret:'cream-beret','headband-wide':'khaki-headband','headband-sport':'blue-headband',bangs:'short-crop','hair-short':'short-sidepart','ponytail-side':'hair-soft-curtain','side-ornament':'planned-C04-S02','collar-stand':'planned-C10-S01','collar-shirt':'planned-C10-S02','scarf-thin':'planned-C07-S01','neck-warmer':'planned-C07-S02'};
module.exports={REGIONS,SCENES,STYLES,RULES,LIBRARY_VERSION,CATEGORIES,SUBTYPES,ITEM_OVERRIDES,PHOTO_OVERRIDES,PLANNED,ALIASES};
