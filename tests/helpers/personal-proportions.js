// Only the exact approved personal-proportion layer is removed for historic byte checks.
const assert=require('node:assert/strict'),patches=require('./personal-proportions-patches.json');
function withoutPersonalProportions(file,bytes){
 if(!patches[file])return bytes;
 let text=bytes.toString('utf8');
 for(const {from,to} of patches[file].slice().reverse()){
  const count=text.split(to).length-1;
  assert.ok(count<=1,'duplicate personal proportions patch: '+file);
  if(count)text=text.replace(to,from);
 }
 return Buffer.from(text);
}
module.exports={withoutPersonalProportions};
