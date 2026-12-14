# D36A：D35A 的 Kumo 蓝色界面版

从已交付的 D35A ZIP 独立解压制作，不沿用后来工作目录中的帽型或 2.5D 实验改动。原 ZIP 不覆盖。交付工程根目录含 project.config.json，直接导入微信开发者工具即可，无需构建 npm。

本版只修改普通页面的排版、颜色、按钮/选项/输入样式与导航栏外观。首页将实时试戴按钮放到示例区前面。原试用按钮以及完整试用内容保留，演示分支不应用新样式；试戴算法、模型、图像、存储方式保留 D35A。

Kumo 为 React 网页组件库，本版采用其设计规范并阅读其真实 Button 源码，转换成原生小程序样式；没有把 React 组件伪装为小程序组件，也没有引入新运行依赖。

当前验证见 preservation-check.json、native-ui-checks.json、native-baseline-checks.json 和 trial-pixel-comparison.json。自动回归结果及新解压复检见本目录日志。此前 docs/d35a 及更早目录均为基准历史证据。

这次界面优化不解决原 D35A 的真实帽子透视/贴合问题；本版没有验证或改动那些算法。未上传体验版或发布。
