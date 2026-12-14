# FE1 决策记录

问题：如何把已验证的单款眼镜接入正式页面而不破坏实验/试用/历史方案。

候选：全部替换其他未验证模型、跨子包导入实验JS、仅增加经过验证的一款分支。采用第三项，正式子包独立复制组件和依赖，实验原文件冻结。现有API配置调用JEV，选择one_verified_branch（模型估计1.0），不作为实测成功概率；请求不含自拍或人脸序列。

依据：当前仅Jeeliz+V5/E1得到用户手机反馈；跨子包JS不能依赖；其他模型没有同样校准。新方案通过组合呈现版本标记，旧版本按原实现恢复。模型文件未重建，已有许可证记录沿用并附带。

实际结果：130项测试、原生固定相机渲染/原画面/保存恢复/卸载/试用点击均通过。FE1手机待验收，用户测试参数为可选参考与独立本机保存，非通用人体测量。

## 眼镜统一到头模挂载

问题：金属墨镜仍走 accessory-ar-renderer，人脸跟踪正常但镜框离开脸；深灰矩形在 verified-eyewear 上贴合。两套作者空间不能混用。

决定：所有 `category==='eyewear'` 只挂 verified-eyewear。共享部分是 XR-Frame Face 跟踪、官方头模、前后校准方块和鼻梁挂载 `[0, .65, 1.25]`。方块不代替跟踪，默认不显示。逐款部分从 catalog 读取 pivot、normalization scale、rotation、relativeScale 和 lensMeshIndices。Khronos 继续用米制尺度 13、桥点 `[0, .04, .002]` 和原 GLB 嵌套矩阵，不复制 Jeeliz 的 `.0083` / `[0, 44.8, 19]`。catalog 的 positionResidual 属于旧标准脸坐标，不加到头模挂载上，避免改动已经贴合的矩形眼镜。帽子留在 accessory-ar-renderer。历史眼镜方案改为在新路径恢复位移，不再回到旧渲染器。

## 真机：红方块与墨镜镜片

问题：普通试戴里头模前方有不透明红方块跟着头走，挡住眼镜。金属墨镜镜片是两块不透明黑斑。

决定：`never-cull` 会忽略 `visible=false`，所以校准方块改为 `wx:if="{{showCubes}}"`，平时不进场景。只有 `debug=1` 再点诊断开关才创建。Khronos 的 glTF 网格顺序是 4 鼻托、6 LensesInterior、7 LensesExterior；6 和 7 的基色接近黑色且 alpha 为 1，只开混合仍是黑块。verified-eyewear 对 6 和 7 写入与旧渲染器相同的半透明基色。目录里的 `[4,6,7]` 不改。没有给 Khronos 另加头模位移：目录里的 positionResidual 是另一套标准脸坐标，往前加会让侧视更飘；Jeeliz 的挂载、尺度、支点保持统一前的数值。

## 三款项目自备眼镜

问题：高面数的一款把 `packageTryonModels` 撑过微信 2MB 分包上限，小程序无法上传。留下的镜片是底色贴图上的浅色区域，不是 Khronos 那种独立镜片网格。

决定：超限的那款已从 GLB、目录和说明中移除。`rose-gold-round` 玫瑰金圆框、`charcoal-flat` 深灰扁框、`black-bold` 黑色大框仍记 `category: 'eyewear'`，只挂 verified-eyewear，共享鼻梁挂载 `[0, .65, 1.25]`。桥点和尺度按各 GLB 世界坐标里的前框中缝测量，外宽对齐深灰矩形约 1.99，不复制 `.0083` / `[0, 44.8, 19]`，也不写 `lensMeshIndices` 6/7。来源记为用户提供的项目素材。缩略图为空。原包把 WebP 标成必需扩展，xr-frame 不支持时整模不渲染，因此贴图改存 512 JPEG，Draco 网格字节保持不变，模型分包回到 2MB 以内。开发者工具加载不了 Draco，真机需基础库 2.32.1 及以上。默认位移留给手机微调。
