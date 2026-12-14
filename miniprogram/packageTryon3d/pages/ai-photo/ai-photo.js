const api=require('../../services/tryon-client')
const {createStore}=require('../../lib/v37-store')
const labels={created:'任务已建立',uploading:'正在准备上传',queued:'排队中',processing:'处理中',succeeded:'结果已就绪',failed:'任务未完成',expired:'结果已过期',deleting:'本地清理完成，云端删除待确认',deleted:'任务已删除'}
Page({
 data:{kind:'bangs',photo:'/packageTryon3d/assets/mock-input.jpg',demo:true,catalog:[],templates:[],templateId:'',consent:false,busy:false,locked:false,state:'',stateLabel:'',message:'',result:'',original:false,originalAvailable:true,jobId:'',mock:true,provider:'mock',settingOpen:false,serverUrl:'',accessToken:'',simulation:'success',deletion:'',showQuality:false},
 onLoad(o={}){this.visible=true;this.generation=0;this.store=createStore(wx);this.loadCatalog();if(o.job){this.setData({jobId:o.job,state:'processing',locked:true,photo:'',demo:false,originalAvailable:false});this.poll()}},onShow(){this.visible=true;wx.setNavigationBarColor({frontColor:'#000000',backgroundColor:'#F5F7FC'});if(this.data.jobId&&!['deleted','failed','expired'].includes(this.data.state))this.poll()},onHide(){this.visible=false;clearTimeout(this.timer)},onUnload(){this.submission=null;this.visible=false;this.generation++;clearTimeout(this.timer);if(this.data.jobId)api.releaseResult(this.data.jobId);this.setData({accessToken:'',photo:'',result:''})},
 async loadCatalog(){try{const d=await api.catalog(),info=api.info();this.catalog=d.items;const templates=d.items.filter(x=>x.kind===this.data.kind);this.setData({templates,templateId:this.data.jobId?this.data.templateId:templates[0]?.id||'',mock:d.provider==='mock',provider:d.provider,message:info.transport==='local-mock'?'本机模拟，不上传照片，不生成个人发型':'已连接自己的后端'})}catch(e){this.setData({message:e.message})}},
 chooseKind(e){if(this.data.locked)return;const kind=e.currentTarget.dataset.kind,templates=(this.catalog||[]).filter(x=>x.kind===kind);this.setData({kind,templates,templateId:templates[0]?.id||'',consent:false})},chooseTemplate(e){if(this.data.locked)return;this.setData({templateId:e.currentTarget.dataset.id})},agree(e){this.setData({consent:!!e.detail.value.length})},
 choosePhoto(){if(this.data.locked)return;wx.chooseMedia({count:1,mediaType:['image'],sourceType:['album','camera'],success:r=>{const p=r.tempFiles?.[0]?.tempFilePath;if(p)this.setData({photo:p,demo:false,consent:false,message:'照片只在当前页面临时使用；提交前请核对服务模式。'})},fail:()=>this.setData({message:'未选择新照片，保留当前图片。'})})},useDemo(){if(this.data.locked)return;this.setData({photo:'/packageTryon3d/assets/mock-input.jpg',demo:true,consent:false})},
 async preparePhoto(){
  const info=await new Promise((resolve,reject)=>wx.getImageInfo({src:this.data.photo,success:resolve,fail:reject}));const ratio=Math.min(1,1024/Math.max(info.width,info.height)),w=Math.round(info.width*ratio),h=Math.round(info.height*ratio);
  const node=await new Promise((resolve,reject)=>wx.createSelectorQuery().in(this).select('#image-prep').fields({node:true,size:true}).exec(v=>v[0]?.node?resolve(v[0].node):reject(Error('图片处理画布不可用'))));node.width=w;node.height=h;
  const image=node.createImage();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=this.data.photo});node.getContext('2d').drawImage(image,0,0,w,h);
  const temp=await new Promise((resolve,reject)=>wx.canvasToTempFilePath({canvas:node,destWidth:w,destHeight:h,fileType:'jpg',quality:.88,success:r=>resolve(r.tempFilePath),fail:reject},this));
  const fs=wx.getFileSystemManager();try{return fs.readFileSync(temp,'base64')}finally{try{fs.unlink({filePath:temp,success(){},fail(){}})}catch{}};
 },
 async submit(){
  if(this.data.busy||!this.data.consent||!this.data.templateId)return;
  const info=api.info();if(info.transport==='rest'&&!this.data.demo&&!info.patientUploadEnabled){this.setData({message:'真实照片上传未开放，请选择演示照片。'});return}
  if(this.data.jobId&&!['deleted','failed','expired'].includes(this.data.state)){this.setData({message:'请先查看或删除上一项任务，再重新生成。'});return}
  const g=++this.generation;clearTimeout(this.timer);this.setData({busy:true,locked:true,result:'',message:'',deletion:''});
  try{
   const signature=JSON.stringify({photo:this.data.photo,demo:this.data.demo,kind:this.data.kind,templateId:this.data.templateId,base:info.base||'',simulation:this.data.simulation});
   if(this.submission?.signature!==signature)this.submission=null;
   if(!this.submission){
    const input=this.data.demo?{type:'demo',demoId:'synthetic-v1'}:info.transport==='local-mock'?{type:'photo'}:{type:'photo',base64:await this.preparePhoto()};
    if(g!==this.generation||!this.visible)return;
    const body={kind:this.data.kind,templateId:this.data.templateId,input,consent:{upload:true,aiPreview:true,privacyVersion:'d37-pilot-1'},...(this.data.mock?{simulation:this.data.simulation}:{})};
    this.submission={signature,body,key:'d37-'+Date.now()+'-'+Math.random().toString(36).slice(2,9)};
   }
   if(g!==this.generation||!this.visible)return;
   const j=await api.create(this.submission.body,this.submission.key);
   if(g!==this.generation)return;this.submission=null;this.jobMeta=j;this.setData({jobId:j.id,state:j.state,stateLabel:labels[j.state],mock:j.mock});this.poll();
  }catch(e){if(g===this.generation)this.setData({locked:!!this.data.jobId,message:e.message||'请求未完成，请重试'})}finally{if(g===this.generation)this.setData({busy:false})}
 },
 async poll(){clearTimeout(this.timer);if(!this.visible||!this.data.jobId)return;const g=this.generation,id=this.data.jobId;try{const j=await api.get(id);if(!this.visible||g!==this.generation||id!==this.data.jobId)return;this.pollFailures=0;this.jobMeta=j;this.setData({kind:j.kind,templateId:j.templateId,templates:(this.catalog||[]).filter(x=>x.kind===j.kind),locked:j.state!=='deleted',provider:j.mock?'mock':'perfectcorp',state:j.state,stateLabel:(j.mock?'模拟：':'')+(labels[j.state]||j.state),message:j.notice||'',deletion:j.deletion?.meaning||'',mock:j.mock});if(j.state==='succeeded'&&!this.data.result){const result=await api.result(id);if(this.visible&&g===this.generation)this.setData({result})}if(!['succeeded','failed','expired','deleted'].includes(j.state))this.timer=setTimeout(()=>this.poll(),1000)}catch(e){if(this.visible&&g===this.generation){if(['JOB_NOT_FOUND','NOT_FOUND'].includes(e.code)){this.setData({state:'expired',stateLabel:'本次任务已不可用，请重新选择',result:'',locked:false,message:e.message});return}this.setData({message:e.message});this.pollFailures=(this.pollFailures||0)+1;if(this.pollFailures<4)this.timer=setTimeout(()=>this.poll(),Math.min(8000,1000*2**this.pollFailures))}}},
 refreshTask(){this.pollFailures=0;this.poll()},toggleOriginal(){if(!this.data.originalAvailable)return;this.setData({original:!this.data.original})},
 saveChoice(){if(!this.data.result||this.data.state!=='succeeded'||!this.jobMeta)return;const templateId=this.jobMeta.templateId;const template=(this.catalog||[]).find(x=>x.id===templateId&&x.kind===this.jobMeta.kind);const p=this.store.save({mode:'static',name:(this.data.mock?'模拟：':'')+(template?.name||'照片造型'),provider:this.data.provider,kind:this.jobMeta.kind,templateId,jobId:this.data.jobId,hasResult:true,cloudDeletion:'not-requested'});wx.showToast({title:p?'选择已保存':'保存失败',icon:p?'success':'none'})},
 async saveImage(){if(!this.data.result)return;try{const p=await new Promise((resolve,reject)=>wx.getImageInfo({src:this.data.result,success:resolve,fail:reject}));await new Promise((resolve,reject)=>wx.saveImageToPhotosAlbum({filePath:p.path,success:resolve,fail:reject}));wx.showToast({title:'已保存到相册'})}catch{this.setData({message:'未保存图片，请检查相册权限；生成结果仍可查看。'})}},
 async remove(){if(!this.data.jobId)return;this.generation++;clearTimeout(this.timer);try{const j=await api.remove(this.data.jobId);this.setData({state:j.state,stateLabel:labels[j.state],result:'',deletion:j.deletion?.meaning||''});for(const p of this.store.get().filter(p=>p.jobId===this.data.jobId))this.store.save({...p,hasResult:false,cloudDeletion:j.deletion?.confirmed?'confirmed':'pending'});if(j.state==='deleting')this.poll()}catch(e){this.setData({message:e.message})}},
 newTask(){
  if(!['succeeded','deleted','failed','expired'].includes(this.data.state))return;
  const saved=this.data.state==='succeeded';if(saved&&!this.store.get().some(p=>p.jobId===this.data.jobId)){this.setData({message:'请先留下这款选择，或删除结果，再选择另一款。'});return}
  if(this.data.jobId)api.releaseResult(this.data.jobId);this.generation++;clearTimeout(this.timer);this.jobMeta=null;this.submission=null;
  const photo=this.data.originalAvailable&&this.data.photo?this.data.photo:'/packageTryon3d/assets/mock-input.jpg',demo=this.data.originalAvailable&&this.data.photo?this.data.demo:true;
  this.setData({jobId:'',state:'',stateLabel:'',result:'',original:false,consent:false,locked:false,photo,demo,originalAvailable:true,message:saved?'上一款已保留在方案中，结果受服务有效期限制，可主动删除。请选择另一款并重新确认提交。':''})
 },toggleSettings(){this.setData({settingOpen:!this.data.settingOpen})},urlInput(e){this.setData({serverUrl:e.detail.value})},tokenInput(e){this.setData({accessToken:e.detail.value})},async connect(){if(this.data.busy)return;if(this.data.jobId&&!['deleted','failed','expired'].includes(this.data.state)){this.setData({message:'请先删除当前任务，再切换服务。'});return}try{await api.connect(this.data.serverUrl,this.data.accessToken);this.submission=null;this.setData({accessToken:'',jobId:'',state:'',result:'',consent:false,locked:false});await this.loadCatalog()}catch(e){this.setData({message:e.message})}},simulate(e){this.setData({simulation:e.currentTarget.dataset.mode})},toggleQuality(){this.setData({showQuality:!this.data.showQuality})}
})
