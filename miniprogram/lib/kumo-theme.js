// Chrome only. The trial/presentation branch is deliberately exempt.
const presentation=require('./presentation-demo')
function apply(page){
 const legacyUI=presentation.isActive()
 page.setData({legacyUI})
 if(legacyUI||typeof wx==='undefined')return
 if(wx.setNavigationBarColor)wx.setNavigationBarColor({frontColor:'#000000',backgroundColor:'#F5F7FC'})
 if(wx.setBackgroundColor)wx.setBackgroundColor({backgroundColor:'#F5F7FC'})
}
module.exports={apply}
