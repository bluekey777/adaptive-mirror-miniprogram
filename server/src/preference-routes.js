import {AppError} from './security.js';
import {createJEVService} from './jev-service.js';
import options from '../../miniprogram/packageTryon3d/data/recommendation-config.js';
import config from '../../miniprogram/packageTryon3d/data/preference-config.js';
export function registerPreferenceRoutes(app,{env,sessions,fetchImpl}){
 const service=createJEVService({env,fetchImpl}),rates=new Map();
 const limit=Math.max(1,Math.min(60,Number(env.JEV_RATE_PER_MINUTE)||10));
 app.post('/v1/recommendation/interpret',{bodyLimit:4096,preValidation:async req=>{
  const allowed=['description','regions','scene','style','submitted','submissionVersion'];
  if(req.body&&typeof req.body==='object'&&Object.keys(req.body).some(k=>!allowed.includes(k)))
   throw new AppError('INVALID_FIELDS','请求字段无效',400);
 },schema:{body:{type:'object',additionalProperties:false,
 required:['description','regions','scene','style','submitted','submissionVersion'],properties:{
 description:{type:'string',maxLength:400},regions:{type:'array',maxItems:6,uniqueItems:true,items:{enum:options.REGIONS.map(x=>x.id)}},
 scene:{enum:['',...options.SCENES.map(x=>x.id)]},style:{enum:['',...options.STYLES.map(x=>x.id)]},
 submitted:{const:true},submissionVersion:{const:config.CLIENT.submissionVersion}
 }}}},async(req,reply)=>{
  const now=Date.now(),token=(req.headers.authorization||'').replace(/^Bearer /,''),session=sessions.get(token);
  if(!session||session.expiry<=now)throw new AppError('AUTH_REQUIRED','请重新连接服务',401);
  for(const [k,v]of rates)if(now-v.at>=60000)rates.delete(k);
  const rate=rates.get(session.owner)||{at:now,count:0};
  if(++rate.count>limit)throw new AppError('RATE_LIMIT','请稍后再生成推荐',429);
  rates.set(session.owner,rate);
  reply.header('Cache-Control','no-store');
  return service.interpret(req.body,session.owner);
 });
 app.addHook('onClose',async()=>{service.close();rates.clear()});
 return service;
}
