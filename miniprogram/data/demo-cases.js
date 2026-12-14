const { REGIONS } = require('./needs')
function point(id) { const r=REGIONS.find(r => r.id === id); return { x:r.x,y:r.y } }
const DEMO_CASES = [
  { id:'work-temple',name:'复工 · 颞部发束',needs:{ origin:'demo',imageKind:'demo',concerns:[{ id:'right-temple',intensity:7,point:point('right-temple') }],scene:'work',change:2,types:['hair'],intent:'cover' } },
  { id:'defense-fringe',name:'复工 · 局部刘海',needs:{origin:'demo',imageKind:'demo',concerns:[{id:'forehead',intensity:7,point:point('forehead')}],scene:'work',change:1,types:['hair'],intent:'cover'} },
  { id:'formal-accessory',name:'正式场合 · 帽饰搭配',needs:{ origin:'demo',imageKind:'demo',concerns:[{ id:'forehead',intensity:6,point:point('forehead') }],scene:'formal',change:2,types:['headwear','headband'],intent:'coordinate' } }
]
module.exports = { DEMO_CASES }
