# 试用窗口保护报告

基准为用户指定的 D36A ZIP，SHA-256 见 BASELINE.json；受保护运行文件哈希见 BASELINE-SHA256.json。

首页 trialStart 的原 WXML 节点、样式和 startTrial() 方法不变，仍进入 `/pages/preferences/preferences?exhibit=1`。首页 WXML/WXSS 完全未修改，所以试用按钮的文字、位置、色彩和尺寸沿用输入。

preferences、recommendations、photo、原 plans 中的 exhibit 分支，以及 presentation-demo.js、presentation.wxss、presentation-patient.png、原共享推荐和存储依赖均保留原文件。新增模块不写入旧存储键，试用不进入新 AR 或 AI Provider。

原运行文件 216 个：213 个完全不变。3 个允许改动为 app.json、index/index.js、live/live.js，只增加/改向 D37 正式入口，移除旧三维正式分包注册。测试单独比较原试用节点和方法，并约束其他全部基准文件不变。

开发者工具实际点击原试用按钮，完成偏好、两款候选和照片展示；图片、遮眼条及原滑块界面可见。新旧截图分辨率不同，不宣称已经完成逐像素比对。新增 QA 截图不收入 ZIP，原文献资源仍完整保留。

旧三维帽子方案历史记录保留，但其已退役路由不能重开；它不是 exhibit 照片流程。试用照片方案的原恢复代码不变。
