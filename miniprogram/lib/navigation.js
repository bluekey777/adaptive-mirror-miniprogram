// Repeated edits must not exhaust WeChat's page stack. Keep wx calls bound to the API object.
function openPage(url, api) {
  const appApi = api || wx;
  const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
  const options = { url, fail() { if (typeof appApi.showToast === 'function') appApi.showToast({ title: '页面未能打开，请返回首页重试。', icon: 'none' }) } }
  if (pages.length >= 8 && typeof appApi.redirectTo === 'function') appApi.redirectTo(options)
  else appApi.navigateTo(options)
}
module.exports = { openPage }
