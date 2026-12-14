# 独立 AR 头部与遮挡实验版

这是D37R1原工程＋独立packageArDebug实验，不是正式帽子已修复版本。导入project.config.json后，扫码或编译打开packageArDebug/pages/experiment/experiment。模拟器用bench=1；真实Face/pose3d用手机。

先读DEBUG_AR_GUIDE.md，再读TECHNICAL_FINDINGS.md。官方face.glb使用原始远程引用，首次加载依赖合法downloadFile域名和网络；URL、授权范围及未完成真机验收均在说明中记录。原首页没有改入口，试用和业务页面均保留。

工程内包含全部小程序与原后端；默认Mock配置不变。调试文件、回归测试、来源及原生像素对照证据在docs/ar-debug/。无需前端npm构建，导入路径以miniprogramRoot为准。
