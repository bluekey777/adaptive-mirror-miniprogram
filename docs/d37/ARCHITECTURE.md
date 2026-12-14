# D37 工程结构

本版保持原生微信小程序；没有迁移 React/Vue，也没有在手机端引入 Three.js 或浏览器 MediaPipe Runtime。

## 三条互相隔离的数据流

1. **原科研试用**：首页 `trialStart` / `startTrial()` → `/pages/preferences/preferences?exhibit=1` → recommendations → photo。继续使用原 presentation、STYLES、demo-store、photo-session。所有原页面 WXML/WXSS、图片及共享数据模块保持原字节。
2. **实时 AR**：正式首页按钮 → `packageTryon3d/pages/home/home` → live-ar → accessory-ar-renderer → 微信 VisionKit 本机人脸锚点 → 原跟踪适配/滤波 → XR-Frame 三维场景 → 已下载成品 GLB/glTF。相机画面、人脸矩阵不进入后端，也不写入本地方案。
3. **静态 AI**：ai-photo → 默认本机 Mock；或主动连接自己的 Node 后端 → 私有会话 → 内部任务接口 → MockProvider / PerfectCorpProvider。供应商密钥仅在 Node 环境变量中。新方案仅写 `scar-mirror-v37-plans-1`。

## 分包

- `packageTryon3d`：页面、目录、状态、服务、材质及通用 renderer。放入分包是为了维持原主包及试用布局，不扩张已接近 2MiB 的主包。
- `packageTryonModels`：原始/格式转换模型及二进制数据。
- `packageTryonTextures`：Poly Haven 原始 1k 纹理。
- 模型与纹理采用微信官方 `require.async` 分包异步加载，两个 ready.js 仅作加载锚点，随后 XR 读取真实文件；不是小游戏的 `wx.loadSubpackage`。
- `packageHat3d` 原历史源码和生成脚本保留为档案；从 app.json 注销，并在 packOptions.ignore 排除，不进入 D37 运行包。

## 渲染与生命周期

每个 live-ar 页面只有一个 VKSession。模型切换复用会话，按需加载、缓存成品模型。同一模型的并发选择共用一个加载 Promise；选择代次与页面代次防止过期异步回调挂载。

复用原 VK 锚点适配、坐标镜像处理、确认与时间相关平滑、丢失恢复逻辑。模型作者单位只影响校准节点；手动位置修正在人脸坐标中施加，避免不同模型单位导致巨大/微小移动。姿态来自三维锚点，不以 PNG 拉伸代替三维。

遮挡采用从 Google MediaPipe 现成 canonical face 格式转换来的深度网格与 depth-only 材质；不生成新配饰几何。它是面部遮挡参考，不是头发分割，也不是每位患者实际脸型重建。

页面隐藏/卸载停止相机、计时器和渲染循环；迟到的相机回调和模型加载被丢弃并释放。观察器早于 attached、重复 detached、已经释放的 XR 节点均有保护。

## 后端边界

Node + Fastify + Sharp；RAM 内任务与会话，非正式临床生产平台。每个会话最多两项、总计最多四项进行中的任务；缓存预算 32MiB，任务上限 100。结果短期留存，默认 1 小时；会话重启不恢复。微信公开上线前需独立完成真实身份认证、持久化任务、伦理与供应商数据条款审核。

上传中点击删除不会篡改正在发送的字节；标记删除待确认，在当前有限时请求结束后清零上传缓冲，任务结束后申请供应商删除。删除未确认时不会显示成功。关闭服务不发布迟到的结果。
