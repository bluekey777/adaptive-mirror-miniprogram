// Native 106 topology, never MediaPipe indices. Point semantics still require the visible device check.
const VERSION='feature-width-1.0.0';
const BASIS='xr106-synced-world-to-official-head-feature-width-v1';
const POINTS={eyeOuter:[52,61],upperSide:[0,32]};
const POINT_EVIDENCE='https://github.com/sanyuered/WeChat-MiniProgram-AR-AI/blob/6e2b517d0de9cc90f85454bad4bfb692fa501043/screenshot/1-1.jpg';
const RULES={frames:20,sampleIntervalMs:100,maxCv:.02,maxPoseDeg:10,maxDistanceDifference:.03,farProjectedRatio:.85,minWidth:.90,maxWidth:1.10,timeoutMs:20000};
const RECIPES={
  "jeeliz-rectangle": {
    "modelId": "jeeliz-rectangle",
    "family": "eyewear",
    "feature": "eyeOuter",
    "designWearSpan": 1.990365,
    "coverageRatio": 1.65,
    "revision": "d37r1-fit-1",
    "evidence": "GLB normalized outer-frame X span; initial visual coverage rule, not metric PD"
  },
  "khronos-metal": {
    "modelId": "khronos-metal",
    "family": "eyewear",
    "feature": "eyeOuter",
    "designWearSpan": 1.947975,
    "coverageRatio": 1.68,
    "revision": "d37r1-fit-1",
    "evidence": "GLB normalized outer-frame X span; initial visual coverage rule, not metric PD"
  },
  "rose-gold-round": {
    "modelId": "rose-gold-round",
    "family": "eyewear",
    "feature": "eyeOuter",
    "designWearSpan": 1.990378,
    "coverageRatio": 1.63,
    "revision": "d37r1-fit-1",
    "evidence": "GLB normalized outer-frame X span; initial visual coverage rule, not metric PD"
  },
  "charcoal-flat": {
    "modelId": "charcoal-flat",
    "family": "eyewear",
    "feature": "eyeOuter",
    "designWearSpan": 1.990308,
    "coverageRatio": 1.65,
    "revision": "d37r1-fit-1",
    "evidence": "GLB normalized outer-frame X span; initial visual coverage rule, not metric PD"
  },
  "black-bold": {
    "modelId": "black-bold",
    "family": "eyewear",
    "feature": "eyeOuter",
    "designWearSpan": 1.99033,
    "coverageRatio": 1.7,
    "revision": "d37r1-fit-1",
    "evidence": "GLB normalized outer-frame X span; initial visual coverage rule, not metric PD"
  },
  "baseball-dark": {
    "modelId": "baseball-dark",
    "family": "headwear",
    "feature": "upperSide",
    "designWearSpan": 2.034648,
    "coverageRatio": 1.04,
    "revision": "verified-headwear-v4",
    "evidence": "Existing geometry-derived opening X span after normalization; no brim/head-circumference inference"
  },
  "lavender-visor": {
    "modelId": "lavender-visor",
    "family": "headwear",
    "feature": "upperSide",
    "designWearSpan": 2.1535,
    "coverageRatio": 1.04,
    "revision": "user-headwear-20261011",
    "evidence": "Existing geometry-derived opening X span after normalization; no brim/head-circumference inference"
  },
  "navy-baseball": {
    "modelId": "navy-baseball",
    "family": "headwear",
    "feature": "upperSide",
    "designWearSpan": 2.03,
    "coverageRatio": 1.04,
    "revision": "user-headwear-20261011",
    "evidence": "Existing geometry-derived opening X span after normalization; no brim/head-circumference inference"
  },
  "olive-sunhat": {
    "modelId": "olive-sunhat",
    "family": "headwear",
    "feature": "upperSide",
    "designWearSpan": 2.030004,
    "coverageRatio": 1.04,
    "revision": "user-headwear-20261011",
    "evidence": "Existing geometry-derived opening X span after normalization; no brim/head-circumference inference"
  },
  "gray-pillbox": {
    "modelId": "gray-pillbox",
    "family": "headwear",
    "feature": "upperSide",
    "designWearSpan": 2.030028,
    "coverageRatio": 1.04,
    "revision": "user-headwear-20261011",
    "evidence": "Existing geometry-derived opening X span after normalization; no brim/head-circumference inference"
  },
  "black-newsboy": {
    "modelId": "black-newsboy",
    "family": "headwear",
    "feature": "upperSide",
    "designWearSpan": 2.029968,
    "coverageRatio": 1.04,
    "revision": "user-headwear-20261011",
    "evidence": "Existing geometry-derived opening X span after normalization; no brim/head-circumference inference"
  },
  "khaki-headband": {
    "modelId": "khaki-headband",
    "family": "headwear",
    "feature": "upperSide",
    "designWearSpan": 2.03004,
    "coverageRatio": 1.02,
    "revision": "user-headwear-20261011",
    "evidence": "Existing geometry-derived opening X span after normalization; no brim/head-circumference inference"
  },
  "blue-headband": {
    "modelId": "blue-headband",
    "family": "headwear",
    "feature": "upperSide",
    "designWearSpan": 2.03004,
    "coverageRatio": 1.02,
    "revision": "user-headwear-20261011",
    "evidence": "Existing geometry-derived opening X span after normalization; no brim/head-circumference inference"
  },
  "khaki-bucket": {
    "modelId": "khaki-bucket",
    "family": "headwear",
    "feature": "upperSide",
    "designWearSpan": 2.19,
    "coverageRatio": 1.04,
    "revision": "user-headwear-20261011",
    "evidence": "Existing geometry-derived opening X span after normalization; no brim/head-circumference inference"
  }
};
function recipe(item){
 if(!item||!item.assetPath)return null;
 const r=item.autoFitRecipe||RECIPES[item.id];
 if(!r||r.modelId!==item.id||r.revision!==item.assetRevision)return null;
 if(!['eyewear','headwear'].includes(r.family)||r.feature!==(r.family==='eyewear'?'eyeOuter':'upperSide'))return null;
 if(![r.designWearSpan,r.coverageRatio].every(x=>Number.isFinite(x)&&x>0))return null;
 if(item.category==='eyewear'&&r.family!=='eyewear')return null;
 if(r.family==='headwear'&&item.verifiedPath!=='verified-headwear')return null;
 return {...r,version:VERSION};
}
module.exports={VERSION,BASIS,POINTS,POINT_EVIDENCE,RULES,RECIPES,recipe};
