# 自适·造型镜：独立眼镜实验 E1

导入ZIP顶层包含project.config.json的目录，继续使用原生微信小程序；不要导入miniprogram子目录。无前端npm构建。首页和正式流程仍为原业务；实验通过二维码或开发者工具编译条件进入packageArDebug/pages/eyewear/eyewear。

原V5独立实验保留：packageArDebug/pages/experiment/experiment。E1的正常遮挡模式保留真人画面；调试蓝色头模用于校准对照。一次仅使用一款已有授权模型，无第二套AR引擎。

测试步骤见DEBUG_EYEWEAR_GUIDE.md，来源和验证边界见docs/ar-eyewear/TECHNICAL_FINDINGS.md。后端继续按server/README.md运行，默认Mock，与此本机眼镜实验无依赖。

自动检查：npm test；npm run check。原生台架脚本tools/verify_eyewear_native.cjs使用miniprogram-automator与实际开发者工具，AR_DEBUG_WS指定其自动化端口。它不是手机验收。
