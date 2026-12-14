// Anatomical side is the person's own side. Defaults assume an upright, non-mirrored front view.
const REGIONS = [
  { id: 'forehead', label: '额部', x: .5, y: .28 },
  { id: 'right-temple', label: '右颞部', x: .275, y: .36 },
  { id: 'left-temple', label: '左颞部', x: .725, y: .36 },
  { id: 'right-cheek', label: '右面颊', x: .33, y: .50 },
  { id: 'left-cheek', label: '左面颊', x: .67, y: .50 },
  { id: 'jaw-neck', label: '下颌／颈部', x: .5, y: .74 }
]
const SCENES = [{ id: 'daily', label: '日常生活' }, { id: 'work', label: '工作／复工' }, { id: 'social', label: '社交' }, { id: 'formal', label: '正式场合' }]
const CHANGES = [{ id: 1, label: '较小改变' }, { id: 2, label: '适度改变' }, { id: 3, label: '愿意尝试明显改变' }]
const TYPES = [{ id: 'hair', label: '发型' }, { id: 'headwear', label: '帽饰' }, { id: 'headband', label: '发带' }]
const INTENTS = [{ id: 'cover', label: '适度遮挡' }, { id: 'coordinate', label: '调整整体搭配' }, { id: 'explore', label: '尝试不同形象' }, { id: 'unsure', label: '暂不确定' }]
const labelFor = (items, id) => (items.find(item => item.id === id) || {}).label || '未指定'
module.exports = { REGIONS, SCENES, CHANGES, TYPES, INTENTS, labelFor }
