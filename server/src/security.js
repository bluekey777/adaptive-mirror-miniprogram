import crypto from 'node:crypto';
export class AppError extends Error{constructor(code,message,status=400){super(message);this.code=code;this.statusCode=status}}
export const requireValue=(v,code,message,status)=>{if(!v)throw new AppError(code,message,status)};
export function safeRemote(url){
 let u;try{u=new URL(url)}catch{throw new AppError('UPSTREAM_URL','供应商资源地址无效',502)}
 const h=u.hostname.toLowerCase();
 requireValue(u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&['makeupar.com','amazonaws.com','cloudfront.net'].some(d=>h===d||h.endsWith('.'+d)),'UPSTREAM_URL','拒绝未经核验的供应商资源地址',502);
 return u.href;
}
export function constantEqual(a,b){const x=crypto.createHash('sha256').update(a||'').digest(),y=crypto.createHash('sha256').update(b||'').digest();return crypto.timingSafeEqual(x,y)}
export async function readLimited(response,max=10*1024*1024){
 const chunks=[];let n=0;
 for await(const chunk of response.body){n+=chunk.length;if(n>=max){await response.body.cancel?.().catch(()=>{});throw new AppError('IMAGE_TOO_LARGE','图片超过限制',413)}chunks.push(chunk)}
 return Buffer.concat(chunks,n);
}
