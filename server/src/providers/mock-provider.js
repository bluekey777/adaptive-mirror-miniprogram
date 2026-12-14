import crypto from 'node:crypto';
export class MockProvider{
 constructor({result,delay=700}){this.name='mock';this.result=result;this.delay=delay;this.tasks=new Map()}
 async catalog(){return [{id:'mock-bangs',name:'刘海流程演示',kind:'bangs',provider:'mock',notice:'固定合成示例，不是根据当前照片生成'},{id:'mock-hairstyle',name:'完整发型流程演示',kind:'hairstyle',provider:'mock',notice:'固定合成示例，不是根据当前照片生成'}]}
 async submit({simulation='success'}){const id=crypto.randomUUID();this.tasks.set(id,{at:Date.now(),simulation});return id}
 async poll(id){const t=this.tasks.get(id);if(!t)return {state:'failed',code:'MOCK_NOT_FOUND'};const age=Date.now()-t.at;if(t.simulation==='timeout')return {state:'processing'};if(age<this.delay/3)return {state:'queued'};if(age<this.delay)return {state:'processing'};if(t.simulation==='failure')return {state:'failed',code:'MOCK_FAILURE'};return {state:'succeeded',buffer:Buffer.from(this.result),mime:'image/jpeg',mock:true}}
 async delete(id){this.tasks.delete(id);return {requested:true,confirmed:true,meaning:'本机模拟任务及缓存已删除；无第三方上传'}}
}
