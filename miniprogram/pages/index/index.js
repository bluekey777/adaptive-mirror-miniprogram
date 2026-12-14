const { openPage } = require('../../lib/navigation');
const path = require('../../lib/patient-path');

Page({
  data: {
    redline: path.ALWAYS_LINE,
    segs: path.progressSegs(1),
    debug: false
  },
  onLoad(query) {
    this.setData({ debug: path.isDebug(query), segs: path.progressSegs(1) });
  },
  onShow() {
    if (wx.setNavigationBarColor) wx.setNavigationBarColor({ frontColor: '#000000', backgroundColor: '#E7EEF4' });
  },
  onJump() {},
  enterTryOn() {
    try { wx.setStorageSync(path.NOTICE_ACK_KEY, 1); } catch (e) {}
    openPage('/packageTryon3d/pages/home/home');
  },
  openPersonalFitTest() { openPage('/packageTryon3d/pages/live-ar/live-ar?fitTest=1'); },
  openPlans() { openPage('/packageTryon3d/pages/plans/plans'); },
  openEyewearTest() { openPage('/packageArDebug/pages/eyewear/eyewear') },
  openTryOnDebug() { openPage(path.liveArUrl({ debug: true })); },
  startTrial() { openPage('/pages/preferences/preferences?exhibit=1') },
});
