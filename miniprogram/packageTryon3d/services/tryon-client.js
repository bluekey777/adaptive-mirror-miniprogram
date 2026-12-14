const {createMock}=require('./local-mock')
const local=createMock();let base='',token='',provider='mock',patientUploadEnabled=false,connectionGeneration=0
const downloads=new Map(),epochs=new Map();
function unlinkOwned(file){try{wx.getFileSystemManager().unlink({filePath:file,success(){},fail(){}})}catch{}}
function releaseResult(id){epochs.set(id,(epochs.get(id)||0)+1);const file=downloads.get(id);if(file)unlinkOwned(file);downloads.delete(id)}
function clearDownloads(){connectionGeneration++;for(const id of downloads.keys())releaseResult(id);epochs.clear()}
function request(path,method='GET',data,headers={}){return new Promise((resolve,reject)=>wx.request({url:base+path,method,data,timeout:20000,header:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...headers},success:r=>r.statusCode>=200&&r.statusCode<300?resolve(r.data):reject(Object.assign(Error(r.data?.error?.message||'服务请求失败'),{code:r.data?.error?.code||'REQUEST_FAILED',statusCode:r.statusCode})),fail:()=>reject(Error('无法连接后端，请核对服务地址与网络'))}))}
const api={info:()=>({transport:base?'rest':'local-mock',provider,patientUploadEnabled,base}),async connect(url,accessToken=''){
 if(!url){clearDownloads();base='';token='';provider='mock';patientUploadEnabled=false;return api.info()}
 if(!/^https:\/\/[A-Za-z0-9.-]+(?::\d+)?$/.test(url)&&!/^http:\/\/(?:localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3})(?::\d+)?$/.test(url))throw Error('请输入自己的HTTPS服务地址；本机联调可使用局域网HTTP地址')
 clearDownloads();base=url;token='';provider='mock';patientUploadEnabled=false;try{const d=await request('/v1/tryon/session','POST',{accessToken});token=d.token;provider=d.provider;patientUploadEnabled=!!d.patientUploadEnabled;return api.info()}catch(e){base='';throw e}
 },catalog:()=>base?request('/v1/tryon/catalog'):local.catalog(),create:(b,k)=>base?request('/v1/tryon/jobs','POST',b,{'Idempotency-Key':k}):local.create(b,k),get:id=>base?request('/v1/tryon/jobs/'+encodeURIComponent(id)):local.get(id),async remove(id){const j=base?await request('/v1/tryon/jobs/'+encodeURIComponent(id),'DELETE',{}):await local.remove(id);releaseResult(id);return j},releaseResult,result:id=>{
  if(!base)return local.result(id)
  const epoch=epochs.get(id)||0,generation=connectionGeneration;return new Promise((resolve,reject)=>wx.downloadFile({url:base+'/v1/tryon/jobs/'+encodeURIComponent(id)+'/result',header:{Authorization:'Bearer '+token},timeout:20000,success:r=>{if(r.statusCode!==200){unlinkOwned(r.tempFilePath);reject(Error('生成结果已失效或被删除'));return}if(connectionGeneration!==generation||(epochs.get(id)||0)!==epoch){unlinkOwned(r.tempFilePath);reject(Error('当前页面已退出或结果已清理'));return}const old=downloads.get(id);if(old&&old!==r.tempFilePath)unlinkOwned(old);downloads.set(id,r.tempFilePath);if(downloads.size>50)releaseResult(downloads.keys().next().value);resolve(r.tempFilePath)},fail:()=>reject(Error('结果下载失败，请重试'))}))
 }}
// Uses the existing private session. No third-party credential is present in the mini program.
api.requestPreference=function(data,timeoutMs){
 if(!base||!token)return {promise:Promise.resolve({reason:'not-connected',preference:{interpretationStatus:'unavailable'}}),abort(){}};
 let task;
 const promise=new Promise(resolve=>{
  task=wx.request({url:base+'/v1/recommendation/interpret',method:'POST',data,timeout:timeoutMs,
   header:{'Content-Type':'application/json',Authorization:'Bearer '+token},
   success:r=>resolve(r.statusCode===200?r.data:{reason:'service-unavailable',preference:{interpretationStatus:'unavailable'}}),
   fail:()=>resolve({reason:'network-unavailable',preference:{interpretationStatus:'unavailable'}})});
 });
 return {promise,abort(){if(task&&task.abort)task.abort()}};
};
module.exports=api
