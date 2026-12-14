// Reverse only the authorized edits from the swap-drawer scroll fix before historical byte
// checks: the material drawer no longer swallows touchmove (that catch blocked the scroll),
// it gets its own `swap` class at 60vh, its card area becomes a scroll-view with the footer
// outside the scroll area, and the 佩戴记录 (wear diary) block the patient retired is gone.
const assert=require('node:assert/strict'),patches=require('./live-ar-drawer-patches.json');
function withoutLiveArDrawer(file,bytes){
 if(!patches[file])return bytes;
 let s=bytes.toString('utf8');
 for(const {from,to} of patches[file].slice().reverse()){
  const count=s.split(to).length-1;assert.ok(count<=1,'duplicate live-ar drawer patch: '+file);
  if(count)s=s.replace(to,from);
 }
 return Buffer.from(s);
}
module.exports={withoutLiveArDrawer};
