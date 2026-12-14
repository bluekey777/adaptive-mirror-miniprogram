const kumoTheme=require('../../lib/kumo-theme')
const presentation = require('../../lib/presentation-demo')
const { getPhotoSession } = require('../../lib/photo-session')
const { DEVELOPMENT_MODE } = require('../../data/runtime-mode')
const { openPage } = require('../../lib/navigation')
const { getStore } = require('../../lib/demo-store')
const { getPhotoStyle: getStyle } = require('../../data/photo-styles')
const { SCENES, REGIONS, INTENTS, CHANGES, TYPES, labelFor } = require('../../data/needs')
function savedTime(value) { const d = new Date(value); return `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}` }
Page({
  data: { exhibit:false, developmentMode:DEVELOPMENT_MODE, scenes: [{ id:'all',label:'全部场景' },...SCENES,{ id:'',label:'未指定' }], filter:'all', focusedId:'', plans:[], count:0, message:'', expandedId:'', editorId:'', draft:{} },
  onLoad(options = {}) { this.store = getStore(); this.setData({focusedId:options.plan || ''}) }, onShow() { presentation.applyChrome('plans'); kumoTheme.apply(this); this.refresh() },
  refresh() {
    const all = this.store.getPlans(), filtered = all.filter(p => (!this.data.focusedId || p.id === this.data.focusedId) && (this.data.filter === 'all' || p.preview.needs.scene === this.data.filter))
    const plans = filtered.map(p => {
      const n=p.preview.needs, style=presentation.displayStyle(getStyle(p.preview.styleIds[0],p.preview.assetRevision)), s=p.summary, edits=s.userEdits
      return { ...p, name:s.material.name, src:style.src, scene:labelFor(SCENES,n.scene), intent:labelFor(INTENTS,n.intent), isDemo:n.origin === 'demo',
        concernRows:n.concerns.slice().sort((a,b)=>b.intensity-a.intensity).map(c=>({...c,label:labelFor(REGIONS,c.id)})), preferenceText:[n.change?labelFor(CHANGES,n.change):'',n.types.map(t=>labelFor(TYPES,t)).join('、')].filter(Boolean).join(' · '), needsLabel:n.concerns.length ? n.concerns.slice().sort((a,b) => b.intensity-a.intensity).map(c => `${labelFor(REGIONS,c.id)} ${c.intensity}/10`).join('、') : '未指定关注区域',
        savedLabel:savedTime(p.savedAt), createdLabel:savedTime(p.createdAt), basisLabel:savedTime(s.recordedAt),
        comparisonRows:p.comparison?[{role:'primary',roleLabel:'首选',name:getStyle(p.comparison.primary.styleIds[0]).name,src:getStyle(p.comparison.primary.styleIds[0]).src},...(p.comparison.backup?[{role:'backup',roleLabel:'备用',name:getStyle(p.comparison.backup.styleIds[0]).name,src:getStyle(p.comparison.backup.styleIds[0]).src}]:[])]:[],
        briefStrategy:(edits.strategy || s.strategy).length>72?(edits.strategy || s.strategy).slice(0,72)+'…':(edits.strategy || s.strategy), modeLabel:p.preview.rendererBackend==='xr-hat-3d'?'三维帽饰 · 实时预览':'本人选择', strategyText:edits.strategy || s.strategy,
        briefConfirmation:edits.confirmations || s.confirmations[0] || '请重新核对位置、视线与佩戴方式', confirmationText:edits.confirmations || s.confirmations.join('；'), hasEdits:Boolean(edits.editedAt), legacy:s.source === 'legacy', briefReasons:s.reasons.slice(0,2) }
    })
    this.setData({ exhibit:presentation.isActive(), plans,count:all.length })
  },
  filterScene(e) { this.setData({ focusedId:'', filter:e.currentTarget.dataset.id }); this.refresh() },
  showAll() { this.setData({focusedId:'',filter:'all'}); this.refresh() },
  toggleDetails(e) { const id=e.currentTarget.dataset.id; this.setData({ expandedId:this.data.expandedId === id ? '' : id }) },
  editDetails(e) {
    const id=e.currentTarget.dataset.id, p=this.store.getPlans().find(p => p.id === id); if (!p) return
    const s=p.summary; this.setData({ editorId:id, expandedId:id, message:'', draft:{ strategy:s.userEdits.strategy || s.strategy, confirmations:s.userEdits.confirmations || s.confirmations.join('；'), choiceNote:s.userEdits.choiceNote } })
  },
  inputDetail(e) { const field=e.currentTarget.dataset.field; if (!['strategy','confirmations','choiceNote'].includes(field)) return; this.setData({ draft:{ ...this.data.draft,[field]:e.detail.value } }) },
  cancelDetails() { this.setData({ editorId:'', draft:{} }) },
  saveDetails() { const r=this.store.updatePlanDetails(this.data.editorId,this.data.draft); if (!r.ok) { this.setData({ message:r.message }); return }; this.setData({ editorId:'',draft:{},message:'你的补充已保存，原始推荐依据保留。' }); this.refresh() },
  preview(e) { if(!getPhotoSession().matchesPlan(e.currentTarget.dataset.id))getPhotoSession().clear(); const p=this.store.restore(e.currentTarget.dataset.id,e.currentTarget.dataset.role); if (!p) return; openPage(`${p.preview.rendererBackend==='xr-hat-3d'?'/packageHat3d/pages/hat3d/hat3d':p.preview.mode==='live'?'/pages/live/live':'/pages/photo/photo'}?style=${encodeURIComponent(p.preview.styleIds[0])}&restore=1`) },
  edit(e) { if(!getPhotoSession().matchesPlan(e.currentTarget.dataset.id))getPhotoSession().clear(); if (!this.store.restore(e.currentTarget.dataset.id)) return; openPage('/pages/concern/concern') },
  remove(e) { const id=e.currentTarget.dataset.id; wx.showModal({ title:'删除这份计划？',content:'只删除本地计划配置，不影响其他计划。',success:r => { if (!r.confirm) return; if (!this.store.deletePlan(id)) { this.setData({ message:'删除失败，请稍后重试。' }); return }; if (this.data.focusedId === id) this.setData({focusedId:''}); if (this.data.editorId === id) this.cancelDetails(); this.refresh() } }) },
  clearAll() { wx.showModal({ title:'清除本地数据？',content:'将删除全部计划、需求草稿和预览参数。',success:r => { if (!r.confirm) return; if (!this.store.clear()) this.setData({ message:'清除失败，请稍后重试。' }); else { getPhotoSession().clear(); this.cancelDetails(); this.setData({ message:'本地数据已清除。' }) }; this.refresh() } }) },
  start() { getPhotoSession().clear(); this.store.startNew(); openPage('/pages/concern/concern') }
})
