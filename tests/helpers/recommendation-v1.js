const assert=require('node:assert/strict'),patches=require('./recommendation-v1-patches.json');
function withoutRecommendationV1(file,bytes){
 if(!patches[file])return bytes;
 let s=bytes.toString('utf8');
 for(const {from,to}of patches[file].slice().reverse()){
  const count=s.split(to).length-1;assert.ok(count<=1,'duplicate recommendation patch: '+file);
  if(count)s=s.replace(to,from);
 }
 return Buffer.from(s);
}
module.exports={withoutRecommendationV1};
