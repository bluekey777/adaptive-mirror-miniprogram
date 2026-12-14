function solveAnchor(def,head){if(!head?.valid)return {available:false,reason:'HEAD_POSE_UNAVAILABLE'};const type=def.anchorType||def.fitProfile?.anchorType;
 if(type==='headband-forehead')return {available:false,anchorType:type,reason:'NO_LICENSED_HEADBAND_ASSET'};
 const f=def.fitProfile||{},ref=type==='eyewear-bridge'?head.reference.bridge:type==='headwear-cranium'?head.reference.hatSupport:null;
 if(!ref)return {available:false,reason:'UNKNOWN_ANCHOR_TYPE'};
 let support=ref.slice();
 // Match measured hat mouth front to the source head's forehead contact point.
 // Do not center a headwear asset on the facial/nose origin.
 if(type==='headwear-cranium'&&Number.isFinite(def.assetCoordinateProfile?.mouthFrontZ)){const p=def.assetCoordinateProfile,front=head.reference.hatSupportFront;support=front.slice();support[2]-=(p.mouthFrontZ-p.pivot[2])*def.normalizationProfile.scale}
 const residual=f.positionResidual||[0,0,0],size=f.relativeScale||1;
 return {available:true,anchorType:type,position:support.map((v,i)=>v+residual[i]),rotation:(f.rotationResidual||[0,0,0]).slice(),scale:[size,size,size],fittingConfidence:Math.min(head.fittingConfidence,type==='headwear-cranium'?.35:.65),basis:type==='eyewear-bridge'?head.landmarkMethod:'generic-cranium-support',uncertainty:type==='headwear-cranium'?'Hat mouth matched to generic upper cranium; hair volume unknown':head.uncertainty}
}
module.exports={solveAnchor}
