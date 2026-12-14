# 第三方组件与源码来源

| 来源 | 锁定版本 | 实际用途与修改 | 许可 | 验证状态 |
|---|---|---|---|---|
| wechat-miniprogram/miniprogram-demo | `0fe5c7df8e90582dd0b89e283df7fe32e04413f9` | 复用 D36A 已移植的 YUV 背景、纹理、相机矩阵流程；D37 在独立目录复制，不修改旧文件。参考 face-detect-3d / face-detect-3d-glasses 的真实锚点与会话方法 | MIT | 已构建、已在模拟器渲染；摄像头/跟踪仍待真机 |
| dtysky/xr-frame-demo | `50f5ea9fe1ed761045b5b7d1b35c9e83caa0fa10` | face / face-3d / gltfOcclusion 代码用于核对 XR 资源、深度遮挡及三维节点；未引入整个示例应用或来源不清的示例模型 | MIT | 源码参考；D37 原生 renderer 实际加载通过 |
| 微信 XR-Frame / VisionKit | 微信基础库原生能力 | 相机、YUV 纹理、GLTF、三维姿态、资源释放；没有假定浏览器 SDK 可直接运行 | 微信平台能力 | 开发者工具支持；具体手机兼容性未验收 |
| Jeeliz FaceFilter | `6f2695120b992511fd6cb1fd80c600bb957cd08c` | 只引入真实眼镜 frame/lenses 几何及来源说明，机械转换为 GLB；**没有集成 Jeeliz Web 人脸跟踪 Runtime** | Apache-2.0 | 模型在 XR 中实际加载渲染 |
| Google MediaPipe | canonical face 文件提交 `a908d668c730da128dfa8d9f6bd25d519d006692` | 现成 OBJ 转 GLB 用于深度遮挡；没有引入 FaceMesh 浏览器 Runtime | Apache-2.0 | 深度资源加载通过；实际头部遮挡仍待佩戴验收 |
| Cloudflare Kumo | D36A 原记录 | 继承蓝色颜色与原生按钮/间距体系；非安装网页 React 组件 | MIT | 新页面实际渲染；试用不改 |

原示例快照、源码地址与许可在 `docs/d34a/references/source-index.json` 和 `sources/`。新增 renderer 是对原生组件的集成适配，不声称安装了一个未经验证的完整商业试戴 SDK。

异步分包官方文档：<https://developers.weixin.qq.com/miniprogram/dev/framework/subpackages/async.html>。开发中证实 `wx.loadSubpackage` 不属于此小程序环境，已替换为官方 `require.async`；模型和纹理跨分包实际载入成功。
