# 新增头饰接入

用户提供 optimized-models.zip 共 13 件素材。帽子、发带与耳包复用黑色棒球帽 verified-headwear 组件、Face pose3d、官方 face.glb 深度头壳；既有模型/参数、组件、UI 模板/样式/动效不改。

新素材分包 packageHeadwearA / packageHeadwearB 使用静态 require.async，在场景挂载前加载。原 packageTryonModels 不增加文件。支持单件、与原眼镜组合、比较、大小调整、保存/恢复。

贴图转为最大 512 像素 JPEG，保留 Draco；原 50 万/150 万三角面素材降至约 4 万面。来源名、原始/导入 SHA256、面数与初始校准见 manifest.json。

rose-headscarf 的真实开口在作者空间 -X，按用户确认的「开口围住脸、系结在下巴附近」设置 Y +90°，并使用围脸支点。仅该新素材根节点 X/Z 各放大 5%，防止后部头壳穿出。黑色棒球帽的额冠支点和参数未改。

验证：GitHub Actions 执行 npm test / npm run check；新增测试检查文件/格式、预算、浏览/佩戴/组合路由、分包预加载、失败与退出。protected-git-blobs.json 固定当前既有组件、模型、UI 模板、样式与动效的 Git blob SHA。

手机验收尚未进行。integrated-awaiting-phone-fit 表示已集成，不是手机验收通过。逐件检查正面、左右转头、低头、原图对比、大小调整、与原眼镜组合、保存/重新打开。桌面模拟器不能替代 Draco 真机绘制验证。
