const { getStore } = require('./lib/demo-store')
const { getPhotoSession } = require('./lib/photo-session')
App({
  onLaunch() {
    this.demoStore = getStore(); this.photoSession = getPhotoSession(); this.photoSession.clear()
    if (wx.onMemoryWarning) wx.onMemoryWarning(() => this.photoSession.clear())
  },
  onHide() { getPhotoSession().onHide() },
  onShow() { getPhotoSession().onShow() }
})
