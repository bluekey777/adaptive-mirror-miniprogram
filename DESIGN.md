> 历史 D34–D36 归档 / 设计参考；D37 现行说明在 docs/d37/。旧帽子模型与生成脚本不进入 D37 正式构建。

# Kumo 蓝色界面适配

模式：Operate。基准为已交付 D35A ZIP；保留路由、试戴算法、素材、存储与全部交互。

设计依据：Cloudflare Kumo 项目的语义色彩、主要/次要/文字按钮层级、接近的文字分组、600 标题/500 操作字重和一致的圆角关系。使用原生 WXML/WXSS 适配，未安装 React/Tailwind/Base UI，也不宣称获得其网页组件的 ARIA/键盘行为。

普通页面：画布 #F5F7FC、白色表面、正文 #16263D、辅助文字 #536780、主要动作 #2457E6、按下 #1942BB、选中背景 #EAF0FF、边界 #DAE2EF。标题 40rpx（首页44），正文/主按钮28，辅助24；间距16/24/32，按钮92rpx，卡片圆角24rpx，按钮16rpx。采用平面边框，不叠加装饰阴影。

所有新样式必须以 .kumo-ui 为范围。页面展示旧试用时 legacyUI=true，不挂该类，继续继承原 app.wxss 和 presentation.wxss。首页原试用按钮包在 .legacy-trial 中固定原变量，标签、处理函数、旧按钮规则保持原样。不得改全局旧颜色来达到普通页面效果。

首页实时动作前置；其他内容与现有阅读顺序保留。固定操作区与普通内容分别挂范围类。相机、照片 Canvas、素材及模型不因 UI 工作改变实现。

来源：
- https://github.com/cloudflare/kumo
- https://kumo-ui.com/skill/
- https://kumo-ui.com/colors/
- https://kumo-ui.com/components/button/

代码参考与 MIT 许可记录位于 docs/d36a/kumo-source-records.json、kumo-button.tsx、kumo-LICENSE。正式小程序中只包含本项目的原生样式实现，不装入网页组件源码。
