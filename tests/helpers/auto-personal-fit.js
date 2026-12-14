const assert=require('node:assert/strict'),patches=require('./auto-personal-fit-patches.json');
function withoutAutoPersonalFit(file,bytes){
 if(!patches[file])return bytes;
 let s=bytes.toString('utf8');
 for(const {from,to} of patches[file].slice().reverse()){
  const n=s.split(to).length-1;assert.ok(n<=1,'duplicate auto fit patch: '+file);
  if(n)s=s.replace(to,from);
 }
 return Buffer.from(s);
}
module.exports={withoutAutoPersonalFit};
