// Remove only exact, authorized gesture-rotation additions for historical byte checks.
const assert=require('node:assert/strict'),patches=require('./two-finger-rotation-patches.json');
function withoutTwoFingerRotation(file,bytes){
 bytes=require('./nurse-copy-trim').withoutNurseCopyTrim(file,bytes);
 bytes=require('./live-ar-drawer').withoutLiveArDrawer(file,bytes);
 bytes=require('./pair-shell-robustness').withoutPairShellRobustness(file,bytes);
 bytes=require('./recommendation-v1').withoutRecommendationV1(file,bytes);
 bytes=require('./auto-personal-fit').withoutAutoPersonalFit(file,bytes);
 bytes=require('./personal-proportions').withoutPersonalProportions(file,bytes);
 bytes=require('./personal-fit-probe').withoutPersonalFitProbe(file,bytes);
 const edits=patches[file];if(!edits)return bytes;
 let s=bytes.toString('utf8');
 for(const {from,to} of edits.slice().reverse()){
  const count=s.split(to).length-1;assert.ok(count<=1,'duplicate rotation patch: '+file);
  if(count)s=s.replace(to,from);
 }
 return Buffer.from(s);
}
module.exports={withoutTwoFingerRotation};
