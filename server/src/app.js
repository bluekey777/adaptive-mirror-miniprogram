import Fastify from 'fastify';
import {registerPreferenceRoutes} from './preference-routes.js';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {MockProvider} from './providers/mock-provider.js';
import {PerfectCorpProvider} from './providers/perfectcorp-provider.js';
import {AppError,requireValue,constantEqual} from './security.js';
import {validateImage,demoJpeg} from './images.js';
const here=path.dirname(fileURLToPath(import.meta.url));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
export async function buildApp(options={}){
 const env=options.env||process.env,real=env.AI_PROVIDER==='perfectcorp';
 const semanticReal=env.JEV_ENABLED==='true'&&env.JEV_PROVIDER==='typesafe'&&!!env.TYPESAFE_API_KEY&&!!env.D37_ACCESS_TOKEN&&env.JEV_PRIVACY_APPROVED==='true';
 requireValue(['mock','perfectcorp'].includes(env.AI_PROVIDER||'mock'),'PROVIDER','供应商配置无效',503);
 if(real){requireValue(env.D37_ACCESS_TOKEN,'AUTH_CONFIG','真实模式需要配置私有接入凭证',503);requireValue(env.PROVIDER_PRIVACY_APPROVED==='true','PRIVACY_CONFIG','须先确认供应商数据处理规则',503)}
 const demo=options.demo||await demoJpeg(path.join(here,'../assets/mock-input.jpg'));
 const result=options.result||await demoJpeg(path.join(here,'../assets/mock-result.jpg'));
 const provider=options.provider||(real?new PerfectCorpProvider({key:env.PERFECTCORP_API_KEY}):new MockProvider({result,delay:options.mockDelay??700}));
 const app=Fastify({logger:false,bodyLimit:14*1024*1024,requestTimeout:20000,connectionTimeout:20000});
 const jobs=new Map(),sessions=new Map(),rates=new Map(),idempotency=new Map(),active=new Set(),running=new Set();let closing=false;
 const ttl=Number(env.RESULT_TTL_MS)||3600000,timeout=Number(env.JOB_TIMEOUT_MS)||180000,pollMs=options.pollMs??(real?10000:700);
 const publicJob=j=>({id:j.id,kind:j.kind,templateId:j.templateId,state:j.state,mock:provider.name==='mock',createdAt:j.createdAt,expiresAt:j.expiresAt,error:j.error||null,hasResult:!!j.result,deletion:j.deletion||null,notice:provider.name==='mock'?'模拟流程；结果为固定合成示例，非个体化生成':'AI生成可能改变瘢痕或肤色，请与原图核对',resultUrl:j.result?'/v1/tryon/jobs/'+j.id+'/result':null});
 app.addHook('onRequest',async req=>{
  const now=Date.now(),r=rates.get(req.ip)||{at:now,n:0};if(now-r.at>60000){r.at=now;r.n=0}requireValue(++r.n<=120,'RATE_LIMIT','请求过于频繁',429);rates.set(req.ip,r);
  if(!req.url.startsWith('/v1/tryon/')||req.url==='/v1/tryon/session')return;
  const t=(req.headers.authorization||'').replace(/^Bearer /,'');const session=sessions.get(t);requireValue(session&&session.expiry>now,'AUTH_REQUIRED','请重新连接服务',401);req.owner=session.owner;
 });
 app.setErrorHandler((e,req,reply)=>{const status=e.statusCode||500;reply.code(status).send({error:{code:e.code&&typeof e.code==='string'?e.code:'INTERNAL',message:e instanceof AppError?e.message:status===413?'请求图片过大':e.validation?'请求字段无效':'服务暂时不可用'}})});
 app.get('/health',async()=>({ok:true,provider:provider.name,patientUploadEnabled:env.ALLOW_PATIENT_UPLOAD==='true'}));
 app.post('/v1/tryon/session',{schema:{body:{type:'object',additionalProperties:false,properties:{accessToken:{type:'string',maxLength:512}}}}},async req=>{
  if(real||semanticReal)requireValue(constantEqual(req.body?.accessToken,env.D37_ACCESS_TOKEN),'AUTH_REQUIRED','私有接入凭证无效',401);
  else requireValue(['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.ip)||env.MOCK_ALLOW_LAN==='true','LOCAL_ONLY','Mock服务默认只接受本机连接',403);
  for(const [k,v] of sessions)if(v.expiry<Date.now())sessions.delete(k);
  requireValue(sessions.size<100,'CAPACITY','会话数量达到上限',503);const token=crypto.randomBytes(32).toString('base64url');sessions.set(token,{owner:crypto.randomUUID(),expiry:Date.now()+3600000});return {token,provider:provider.name,patientUploadEnabled:env.ALLOW_PATIENT_UPLOAD==='true'};
 });
 registerPreferenceRoutes(app,{env,sessions,fetchImpl:options.jevFetch});
 app.get('/v1/tryon/catalog',async()=>({items:await provider.catalog(),provider:provider.name}));
 const getOwned=(req)=>{const j=jobs.get(req.params.jobId);requireValue(j&&j.owner===req.owner,'NOT_FOUND','任务不存在',404);return j};
 const erase=j=>{if(j.result)j.result.fill(0);j.result=null;if(j.input)j.input.fill(0);j.input=null};
 async function run(j,image,simulation){
  let upload;
  try{
   if(closing||j.deleted){image.buffer.fill(0);return}
   upload={...image,buffer:Buffer.from(image.buffer)};image.buffer.fill(0);j.input=null;j.uploading=true;j.state='uploading';
   j.vendorId=await provider.submit({image:upload,kind:j.kind,templateId:j.templateId,simulation});upload.buffer.fill(0);j.uploading=false;
   if(closing){erase(j);return}j.state=j.deleted?'deleting':'queued';
   while(!closing){
    if(Date.now()-j.createdAt>timeout){j.state=j.deleted?'deleting':'failed';j.error='TASK_TIMEOUT';j.deletion=j.deleted?{requested:true,confirmed:false,meaning:'本地图片已清除，供应商任务清理待确认'}:null;break}
    const r=await provider.poll(j.vendorId);
    if(closing){r.buffer?.fill(0);erase(j);return}
    if(['succeeded','failed'].includes(r.state)){
     if(j.deleted){r.buffer?.fill(0);await provider.delete(j.vendorId);erase(j);j.state='deleted';j.deletion={requested:true,confirmed:true,meaning:provider.name==='mock'?'本地模拟数据已清除':'供应商任务及关联文件删除已确认；不代表备份或日志清除'};break}
     if(r.state==='succeeded'){const m=await sharp(r.buffer,{limitInputPixels:16*1024*1024}).metadata();requireValue(['jpeg','png'].includes(m.format),'RESULT_FORMAT','生成结果格式不受支持',502);if(closing||j.deleted){r.buffer.fill(0);if(j.deleted){await provider.delete(j.vendorId);j.state='deleted';j.deletion={requested:true,confirmed:true,meaning:'任务删除已确认；不代表备份或日志清除'}}return}requireValue([...jobs.values()].reduce((n,x)=>n+(x.result?.length||0),0)+r.buffer.length<=32*1024*1024,'MEMORY_CAPACITY','结果缓存已满，请删除旧结果',503);j.result=r.buffer;j.mime=m.format==='png'?'image/png':'image/jpeg';j.expiresAt=Date.now()+ttl}
     j.state=r.state;j.error=r.code||null;break;
    }
    j.state=j.deleted?'deleting':r.state;await pause(pollMs);
   }
  }catch(e){erase(j);j.state=j.deleted?'deleting':'failed';j.error=e.code||'PROVIDER_ERROR';if(j.deleted)j.deletion={requested:true,confirmed:false,meaning:'本地图片已清除；供应商清理未确认'}}finally{upload?.buffer.fill(0);j.uploading=false;image.buffer.fill(0);j.input=null;active.delete(j.id)}
 }
 app.post('/v1/tryon/jobs',{schema:{body:{type:'object',additionalProperties:false,required:['kind','templateId','input','consent'],properties:{kind:{enum:['bangs','hairstyle']},templateId:{type:'string',minLength:1,maxLength:200},input:{type:'object',additionalProperties:false,required:['type'],properties:{type:{enum:['demo','photo']},demoId:{enum:['synthetic-v1']},base64:{type:'string',maxLength:14000000}}},consent:{type:'object',additionalProperties:false,required:['upload','aiPreview'],properties:{upload:{const:true},aiPreview:{const:true},privacyVersion:{type:'string',maxLength:100}}},simulation:{enum:['success','failure','timeout']}}}}},async(req,reply)=>{
  const b=req.body,key=req.headers['idempotency-key'];requireValue(typeof key==='string'&&/^[a-zA-Z0-9_-]{8,100}$/.test(key),'IDEMPOTENCY','请求缺少有效的防重复编号');
  const digest=crypto.createHash('sha256').update(JSON.stringify(b)).digest('hex'),ik=req.owner+':'+key,previous=idempotency.get(ik);
  if(previous){requireValue(previous.digest===digest,'IDEMPOTENCY_CONFLICT','相同请求编号对应了不同内容',409);return publicJob(jobs.get(previous.id))}
  requireValue(!closing&&active.size<4&&[...active].filter(id=>jobs.get(id)?.owner===req.owner).length<2,'BUSY','当前生成任务较多，请等已有任务结束',429);
  requireValue(jobs.size<100,'CAPACITY','任务数量达到上限，请清理旧任务',503);
  requireValue(b.input.type==='demo'||env.ALLOW_PATIENT_UPLOAD==='true','PATIENT_UPLOAD_DISABLED','真实照片上传未开放，请使用演示照片',403);
  requireValue(!real||!b.simulation||b.simulation==='success','SIMULATION','真实服务不接受模拟参数');
  const catalog=await provider.catalog();requireValue(catalog.some(t=>t.id===b.templateId&&t.kind===b.kind),'TEMPLATE','请选择当前可用模板');
  requireValue(b.input.type==='demo'?(b.input.demoId==='synthetic-v1'&&!b.input.base64):(typeof b.input.base64==='string'&&!b.input.demoId),'INPUT','照片输入无效');
  if(b.input.base64)requireValue(/^[A-Za-z0-9+/]+={0,2}$/.test(b.input.base64)&&b.input.base64.length%4===0,'IMAGE_BASE64','照片编码无效');
  const image=await validateImage(b.input.type==='demo'?Buffer.from(demo):Buffer.from(b.input.base64,'base64'),b.kind);
  const concurrent=idempotency.get(ik);if(concurrent){image.buffer.fill(0);requireValue(concurrent.digest===digest,'IDEMPOTENCY_CONFLICT','相同请求编号对应了不同内容',409);return publicJob(jobs.get(concurrent.id))}
  // Recheck after asynchronous catalog/image decoding; no await follows before reservation.
  requireValue(!closing&&active.size<4&&[...active].filter(id=>jobs.get(id)?.owner===req.owner).length<2,'BUSY','当前生成任务较多，请等已有任务结束',429);
  requireValue([...jobs.values()].reduce((n,x)=>n+(x.result?.length||0)+(x.input?.length||0),0)+image.buffer.length<=32*1024*1024,'MEMORY_CAPACITY','图片缓存已满，请删除旧结果',503);
  const j={id:crypto.randomUUID(),owner:req.owner,kind:b.kind,templateId:b.templateId,state:'created',createdAt:Date.now(),expiresAt:Date.now()+timeout+ttl,input:image.buffer};jobs.set(j.id,j);idempotency.set(ik,{id:j.id,digest});
  active.add(j.id);(options.enqueue||setImmediate)(()=>{const task=run(j,image,b.simulation);running.add(task);task.finally(()=>running.delete(task));return task});reply.code(202);return publicJob(j);
 });
 app.get('/v1/tryon/jobs/:jobId',async req=>{const j=getOwned(req);if(j.result&&Date.now()>j.expiresAt){erase(j);j.state='expired'}return publicJob(j)});
 app.get('/v1/tryon/jobs/:jobId/result',async(req,reply)=>{const j=getOwned(req);if(Date.now()>j.expiresAt){erase(j);j.state='expired'}requireValue(j.state==='succeeded'&&j.result,'RESULT_UNAVAILABLE','结果尚未生成、已删除或已过期',410);return reply.header('Cache-Control','no-store').type(j.mime).send(j.result)});
 app.delete('/v1/tryon/jobs/:jobId',async req=>{
  const j=getOwned(req);if(j.state==='deleted')return publicJob(j);j.deleted=true;erase(j);
  if(j.vendorId&&['succeeded','failed','expired'].includes(j.state)){try{j.deletion=await provider.delete(j.vendorId);j.state='deleted'}catch{j.state='deleting';j.deletion={requested:true,confirmed:false,meaning:'本地数据已清除；供应商删除未确认'}}}
  else if(!j.vendorId&&j.state==='created'){j.state='deleted';j.deletion={requested:true,confirmed:true,meaning:'任务尚未上传，本地图片已清除'}}
  else {j.state='deleting';j.deletion={requested:true,confirmed:false,meaning:j.uploading?'删除已请求；正在结束的上传缓冲会在请求结束后清除，云端删除待确认':'本地图片已清除，等待供应商任务结束后删除'}}
  return publicJob(j);
 });
 const timer=setInterval(()=>{
  for(const j of jobs.values())if(j.result&&Date.now()>j.expiresAt){erase(j);j.state='expired'}
  for(const [id,j] of jobs)if(!j.input&&!j.result&&Date.now()>j.expiresAt+ttl){jobs.delete(id);for(const [k,v] of idempotency)if(v.id===id)idempotency.delete(k)}
  for(const [ip,r] of rates)if(Date.now()-r.at>120000)rates.delete(ip);
 },10000);timer.unref();app.addHook('onClose',async()=>{closing=true;clearInterval(timer);for(const j of jobs.values())erase(j);sessions.clear();await Promise.allSettled([...running]);for(const j of jobs.values())erase(j)});
 return app;
}
