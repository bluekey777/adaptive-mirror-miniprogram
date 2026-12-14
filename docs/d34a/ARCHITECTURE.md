# d34a 架构与坐标

## 数据边界

帧、YUV 地址、原 anchor、关键点和实时姿态只在内存处理。适配器复制数值，存储只收选择、需求、用户微调与模型校准白名单。photo-session 未改变。无新增账户、后台、云生成或运行时外部模型。诊断保留状态/能力/统计/错误码，不输出逐帧坐标或图像。

| 职责 | 模块 |
| --- | --- |
| 新素材、有效范围、帽口及初始适用角度 | data/accessory-fit-config.js |
| VK 数值适配与几何倾斜 | lib/face-tracker-adapter.js、data/face-landmark-map.js |
| 矩阵分解/四元数/重组 | lib/pose-math.js |
| 独立位置、尺寸、角度与 3D TRS 滤波 | lib/pose-filter.js、data/tracking-config.js |
| 捕获、短丢失、换人、隐藏 | lib/tracking-state.js |
| 锚点、旋转四角与 Canvas/WebGL | lib/accessory-transform.js |
| 三维模型、姿态、校准、材质、销毁 | packageHat3d/components/hat-tryon-3d/ |
| 官方 YUV shader、纹理和相机矩阵 | packageHat3d/lib/xr-yuv-camera.js |
| 授权、微调、后端切换与保存 | packageHat3d/pages/hat3d/ |

## 二维坐标

VK origin/size 为 viewport 归一化，x 右/y 下，再变为显示像素及 NDC。相机 displayTransform 仅作用于 camera pass，PNG flip 仅改素材方向，不重复镜像。原实时相机方向不变；实际关键点与裁剪对应仍需真机核对。

照片使用确认的 box、foreheadY、temples，temples 计算帽口宽度与倾斜。实时用 106 点云主轴估计倾斜，以框定位帽口。没有可靠官方解剖编号表，semanticIndices 明确为 null，不套 MediaPipe 编号。主轴受侧转、表情和点云分布影响，不能当作已校准的解剖姿态；关键点缺失时回到框。

素材帽口 UV → 人脸锚点。先添加人脸局部偏移，再随自动 roll 旋转。roll 弧度、用户 rotation 度，合成一次；四角围绕帽口旋转，PNG 比例保持。历史配置零 roll 位置不变，新配置不覆盖旧计划。

## 滤波与状态

时钟优先 wx.getPerformance/performance，退化 Date 且递增。alpha=1-exp(-dt/tau)，dt 秒；tauSlow=.08、tauFast=.025、tauAngle=.055 为待真机调试初值。log 尺寸保证正数，角度最短跨界，三维旋转四元数 slerp，不逐项平均矩阵。

IDLE → ACQUIRING（三个有效稳定样本）→ TRACKING；65ms 起二维渐隐，最多短留160ms，随后 LOST 清理。多人脸、换人、明显跳变、无效值、时间异常及新会话均重置。数据/有效锚点/渲染时间独立记录。3D 保持 opaque 布料及深度排序，短留后隐藏，没有使用未经验证的透明渐隐。

## 三维与相机

帽口中心为原点，Y 上、Z 前，椭圆半宽1。GLB 含外/内壳、厚弯檐、帽口内圈、缝线、顶扣。基础 glTF2，无压缩扩展或外部纹理；15,716 三角形，粗糙度 .92、金属度0，是工程预算，不是平台限制。

官方案例说明 VK anchor.transform 为行主序。适配验证后分解 TRS，滤波输出列主序，XR Matrix4.setArray 直接使用，禁止二次转置。层级为 M_face × M_assetCalibration × M_userAdjustment。XR transform 的 rotation 是度；资产校准与用户位置独立。

进入三维先停止二维会话；授权后挂载组件，创建一个 VKSession，update3DMode 开启姿态，raw YUV 上传到 XR texture。不另建 camera。参考 face-detect-3d-glasses 和公共 behavior；raw API / transform 在所查公开 typings 中不完整，逐项运行时检查，缺少能力转二维。

相机 cull-mask=0b11；YUV layer1/queue1、depth test/write关闭；脸模 layer0/queue10、depth test/write开启、colorWrite=0；帽子 queue20、depth test/write开启、colorWrite=15、opaque。near=.01/far=10。灯光和所有虚拟材质只影响配饰，真实画面不修饰。

脸模为固定椭球，跟随相同姿态；不是患者动态脸网格，不包括头发分割。原生模拟重叠对照验证前后深度遮挡，真实脸型、帽口、原发型、尺度及镜像仍需真机验收。

## 生命周期与保存

epoch/alive 检查启动、模型 await、RAF 和晚回调。退出取消 RAF、场景/模型/启动/watchdog/inspect timer，stop/destroy session，WeakSet 防重复。释放模型、节点、材质、纹理；晚到模型释放到原 scene。失败清理后才给二维入口，fallback 保留 calibration。

schemaVersion4；素材 hat-frontal-1、定位 accessory-anchor-1、滤波 adaptive-pose-1、模型 baseball-cap-v1、校准 hat-calibration-1 分开。旧计划缺字段使用原二维/旧配置。三维恢复先授权和能力检测，不自动启动相机。

官方参考及固定提交见 references/source-index.json。关键点编号、设备三维字段、裁剪映射、模型尺度、适用角度和热性能尚缺真机验证；supportedPoseRange 与帽口/模型初值不代表患者验证结果。
