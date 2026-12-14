# d34a 变更记录

基线为自适造型镜_d33a.zip，实际 208 个文件，没有 tests/ 或 tools/ 源码。输入 SHA256 和逐文件差异见 source-audit.json；原 ZIP 和原开发工程未覆盖。

## 源码核对与修改

1. d33a 的改善帽饰只通过 presentation-demo.displayStyle 替换，hatRect 针对固定照片。现在 styles/photo-styles 共用 accessory-fit-config，新版为 hat-frontal-1，去除两个特例；展示照片、来源和界面状态仍由 presentation-demo 管理。
2. 原 PNG/JPG/SVG 字节全部保留，包括老帽饰与下架眼镜。检查了新帽饰 alpha、有效范围和佩戴位置，未按统一颜色阈值删除米色/棕色。审查预览单独放在 docs。
3. live 原三次稳定捕获后直接采用新框；正式绘制仅 origin/size。现在独立适配、连续时间滤波、状态及几何模块；复用顶点、缓存 shader 位置。自动倾斜与用户角度合成一次，用户偏移随人脸局部坐标旋转。
4. 普通照片保留手动确认 faceLocation，未重启有手机卡住记录的静态检测。文献预设和普通照片共享定位函数。原图、皮肤、瘢痕与遮眼条未修改。
5. 新增独立 VisionKit → XR-frame 棒球帽后端与页面，本地真实 GLB、粗糙非金属材质、灯光、校准和椭球脸模深度代理。原创脚本生成，明确标为“近似三维样帽”，不是 PNG 曲面。
6. 三维组件、YUV 依赖、GLB 放入 packageHat3d。切换前释放二维会话，失败/退出清理三维，保留微调可回二维。原 ENABLE_3D_EXPERIMENTS 仍 false，不依赖缺失归档刘海资源。
7. 存储 schemaVersion=4，加入 rotation、后端、模型校准和版本。d23a/d24a/d26a/d27a/d29a 保留旧素材/定位；旧计划不静默替换新版帽子。原始照片/坐标/矩阵不写入计划。
8. 界面仅补充三维入口、角度微调、状态和折叠诊断。原选择、偏好、推荐、照片会话、试用按钮与计划导航保留，眼镜不回归。

## 实际排查与必要修正

初次原生场景未 ready。核对两个官方示例 app.json 后新增 lazyCodeLoading=requiredComponents，场景与模型成功显示。增加场景超时保护，避免能力不支持时永久空白。多框架运行设置及相机 layer0/1 剔除参考官方案例；YUV plane neverCull，纹理分辨率变化和 effect 重复注册有保护。

自动化跨执行上下文直接传递的嵌套数组可能成为数字键对象，因此遮挡校准改由页面自己的 reset/calibrate 方法产生真实数组。未把未生效的注入当作通过。inspect 姿态 observer 的事件延后到下一任务，避免同步父页面 setData 的递归警告。

初始模型帽檐侧缘与帽壳不连续；后缘已改为帽口椭圆，重新生成并重拍。最终哈希见 model-generation.json。它仍是近似样帽，实人美术评价未做。

## 包体与保留

packOptions 补充忽略未使用的白色 UI 图标，以及原路径以矢量 contours 绘制时未使用的旧遮挡 PNG。文件仍保留在完整 ZIP。动态场景图标 house/briefcase/users/calendar 与历史素材均校验打包引用。原 SVG 与下架眼镜忽略项不变。

保留输入工程已有的 app.json scope.camera / 顶层 pageOrientation 配置及 getSystemInfoSync；工具报告无效/弃用提示，但本轮模板编译成功。权限仍由 wx 授权流程处理。详细状态以 VERIFY 和 verification.json 为准；未上传、发布。
