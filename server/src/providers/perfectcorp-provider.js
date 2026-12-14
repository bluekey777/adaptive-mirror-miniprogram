import {AppError,requireValue,safeRemote,readLimited} from '../security.js';
const ORIGIN='https://yce-api-01.makeupar.com';
const paths={hairstyle:'/s2s/v2.1/task/hair-transfer',bangs:'/s2s/v2.0/task/hair-bang'};
const templatePaths={hairstyle:'/s2s/v2.1/task/template/hair-transfer',bangs:'/s2s/v2.0/task/template/hair-bang'};
export class PerfectCorpProvider{
 constructor({key,fetchImpl=fetch,timeout=15000}){requireValue(key,'PROVIDER_KEY_MISSING','真实模式未配置供应商密钥',503);this.name='perfectcorp';this.key=key;this.fetch=fetchImpl;this.timeout=timeout;this.kinds=new Map()}
 async json(path,method='GET',body){
  let r;try{r=await this.fetch(ORIGIN+path,{method,headers:{Authorization:'Bearer '+this.key,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(this.timeout),redirect:'error'})}catch{throw new AppError('PROVIDER_NETWORK','供应商连接超时或中断',502)}
  let j;try{j=JSON.parse((await readLimited(r,2*1024*1024)).toString())}catch{throw new AppError('PROVIDER_RESPONSE','供应商响应无法读取',502)}
  if(!r.ok||j.status>=400){const status=r.status===429?429:502;throw new AppError(r.status===401?'PROVIDER_AUTH':r.status===429?'PROVIDER_RATE_LIMIT':'PROVIDER_REJECTED',r.status===401?'供应商鉴权失败':r.status===429?'供应商繁忙，请稍后重试':'供应商未接受任务',status)}
  return j.data??j;
 }
 async catalog(){
  const all=[];
  for(const kind of Object.keys(templatePaths)){
   let next='',pages=0;do{const d=await this.json(templatePaths[kind]+'?page_size=20'+(next?'&starting_token='+encodeURIComponent(next):''));for(const t of d.templates||[]){const id=t.template_id||t.id;if(typeof id==='string')all.push({id,name:t.title||t.name||t.template_name||id,kind,provider:this.name})}next=d.next_token||'';pages++}while(next&&pages<5)
  }
  return all;
 }
 async submit({image,kind,templateId}){
  requireValue(paths[kind],'KIND','造型类型无效');
  const d=await this.json('/s2s/v2.0/file','POST',{files:[{content_type:image.mime,file_name:'source.'+(image.mime==='image/png'?'png':'jpg'),file_size:image.buffer.length}]});
  const f=d.files?.[0],requests=f?.requests;requireValue(f?.file_id&&Array.isArray(requests)&&requests.length>0,'PROVIDER_UPLOAD','供应商未提供完整上传要求',502);
  // The documented image upload is one complete-file PUT. Reject unverified multipart flows.
  requireValue(requests.length===1&&requests[0].method==='PUT','PROVIDER_UPLOAD','此上传流程需要另外适配',502);
  const q=requests[0],url=safeRemote(q.url),headers={};
  for(const [k,v] of Object.entries(q.headers||{})){
   requireValue(['content-type','content-length'].includes(k.toLowerCase()),'PROVIDER_UPLOAD','供应商上传头需要核验',502);headers[k]=String(v);
  }
  if(!Object.keys(headers).some(k=>k.toLowerCase()==='content-type'))headers['Content-Type']=image.mime;
  let upload;try{upload=await this.fetch(url,{method:'PUT',headers,body:image.buffer,signal:AbortSignal.timeout(this.timeout),redirect:'error'})}catch{throw new AppError('UPLOAD_TIMEOUT','照片上传未完成',502)}
  requireValue(upload.ok,'UPLOAD_FAILED','照片上传失败',502);
  // No retry of a paid POST: an ambiguous network failure must not create duplicate tasks.
  const task=await this.json(paths[kind],'POST',{src_file_id:f.file_id,template_id:templateId,...(kind==='hairstyle'?{hair_color:'src'}:{})});
  requireValue(typeof task.task_id==='string','PROVIDER_TASK','供应商未返回任务编号',502);this.kinds.set(task.task_id,kind);return task.task_id;
 }
 async poll(id){
  const kind=this.kinds.get(id);requireValue(kind,'PROVIDER_TASK','任务类型记录缺失',502);
  const d=await this.json(paths[kind]+'/'+encodeURIComponent(id));
  if(d.task_status==='running')return {state:'processing'};
  if(d.task_status==='error')return {state:'failed',code:'PROVIDER_TASK_FAILED'};
  requireValue(d.task_status==='success'&&typeof d.results?.url==='string','PROVIDER_RESPONSE','供应商任务状态无法识别',502);
  let r;try{r=await this.fetch(safeRemote(d.results.url),{signal:AbortSignal.timeout(this.timeout),redirect:'error'})}catch{throw new AppError('RESULT_DOWNLOAD','结果读取失败，稍后可重试',502)}
  requireValue(r.ok,'RESULT_DOWNLOAD','结果链接已失效或无法读取',502);
  return {state:'succeeded',buffer:await readLimited(r),mime:'image/jpeg',mock:false};
 }
 async delete(id){await this.json('/s2s/v2.0/task/delete','POST',{task_id:id});this.kinds.delete(id);return {requested:true,confirmed:true,meaning:'供应商确认任务及关联文件删除；不代表备份或日志永久清除'}}
}
