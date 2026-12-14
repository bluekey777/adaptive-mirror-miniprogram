const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const mini=path.resolve(__dirname,'../miniprogram');
// Register only project JS modules, as the native mini-program runtime does.
// Node createRequire also imports JSON and hid the previous entry-page crash.
function boot(pagePath){
 const cache=new Map();let definition;
 const api={getStorageSync(){return undefined},getWindowInfo(){return {windowWidth:390,windowHeight:844,pixelRatio:3}},setStorageSync(){},setNavigationBarColor(){},showToast(){},navigateTo(){},redirectTo(){}};
 function load(file){
  if(cache.has(file))return cache.get(file).exports;
  assert.ok(file.startsWith(mini+path.sep),'module stays in mini-program');
  if(!fs.existsSync(file))throw Error("module '"+path.relative(mini,file).replace(/\\/g,'/')+"' is not defined");
  const module={exports:{}};cache.set(file,module);
  const context={module,exports:module.exports,wx:api,Page:d=>definition=d,setTimeout,clearTimeout,console};
  context.require=id=>{
   assert.ok(id.startsWith('.'),'native source module imports project code');
   return load(path.resolve(path.dirname(file),id.endsWith('.js')?id:id+'.js'));
  };
  vm.runInNewContext(fs.readFileSync(file,'utf8'),context,{filename:file});
  return module.exports;
 }
 load(path.join(mini,pagePath+'.js'));
 return {definition,modules:[...cache.keys()]};
}
test('both homepage destinations boot with the native JS-only module resolver',()=>{
 for(const [file,query]of [
  ['packageTryon3d/pages/home/home',{}],
  ['packageTryon3d/pages/live-ar/live-ar',{fitTest:'1'}]
 ]){
  const result=boot(file);assert.ok(result.definition&&result.definition.data);
  assert.ok(result.modules.some(p=>p.endsWith('recommendation-resources.js')));
  const page={...result.definition,data:structuredClone(result.definition.data),setData(patch){Object.assign(this.data,patch)},selectComponent(){return null}};
  page.onLoad(query);
  assert.ok(page.data);
  if(file.includes('live-ar'))assert.equal(page.data.fitProbeOpen,true);
  else assert.equal(page.data.step,'concern');
  if(page.onUnload)page.onUnload();
 }
});
test('generated resource JS module exactly matches the build-time inventory',()=>{
 const manifest=require('../miniprogram/packageTryon3d/data/recommendation-resources');
 assert.deepEqual(require('../tools/recommendation-report').inventory(),manifest);
});
