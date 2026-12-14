# D37 验证记录

检查日期：2026-10-08。以下区分代码测试、开发者工具运行和真机验收。

| 检查 | 实际结果 | 原始证据 |
|---|---|---|
| 原有测试 | 保留，升级前执行通过；没有删除或降低预期 | baseline-tests.log、tests/ |
| 小程序与模块自动测试 | 72 项通过，0 失败、0 跳过 | unit-tests.log |
| 后端自动测试 | 14 项通过，0 失败、0 跳过 | server-tests.log |
| 静态结构与路径 | 检查通过，导入根含 project.config.json，无小程序 npm 构建依赖 | static-check.log |
| 试用保护 | 216 个原运行文件中 213 个字节完全相同；3 个许可变更仅涉及正式入口和注册表，试用节点与方法完全一致 | TRIAL-PROTECTION.json、BASELINE-SHA256.json |
| 新原生 AR 运行 | 三种成品配饰的 glTF 实际加载、纹理、资源切换、模拟姿态与退出释放通过；没有捕获运行异常 | native-final.json、*-final-*.png |
| 原生 AI 页面 | 本机 Mock 成功、原图/固定结果查看、保存、恢复无原图、删除及方案入口通过 | native-final.json、ai-final-*.png |
| 试用交互 | 点击原试用按钮，偏好→两项候选→照片试戴正常 | native-final.json |
| Node 真 HTTP | 合成 demo 创建、查询、读取结果、删除通过 | http-smoke.json |
| 微信请求 Node | 未通过，实际错误是 request:fail url not in domain list；保留域名校验，需 HTTPS/合法域名 | native-rest-diagnostic.json |
| 预览二维码 | 官方新 CLI 生成成功、文件存在且为本轮新生成；这是预览，不是发布体验版 | preview-qr.json |
| ZIP 全新解压 | 打包脚本在临时新目录 npm ci 后重跑全部自动测试/静态检查；真实结果写入 fresh-extraction.json | fresh-extraction.json、delivered-*.log |
| 最终 ZIP 字节 | 打包脚本校验 ZIP CRC 与 DELIVERY-MANIFEST.json 内每个文件 SHA-256 | 交付目录中的打包验收记录.json |

运行环境：微信开发者工具，基础库 3.17.3，模拟设备 iPhone 12/13 Pro，390×753 逻辑窗口；Node 25.8.0。源码声明支持 Node ≥20.19，未单独测试 Node 20。模拟姿态使用 inspect=1，不开启摄像头、不允许把该画面保存为患者试戴效果。

视觉检查查看了原生模型、AI 原图/结果、原试用三个页面与首页的实际截图。旧截图与新截图尺寸不同，**没有做可成立的逐像素零差异声明**。试用页面布局保护以源码/资源字节一致和实际导航为依据。新 D37 试用 QA 截图留在本地，不再复制进入 ZIP，避免重复分发文献患者图。

经典 CLI 的额外 info-output 尝试返回二维码输出路径错误，尽管退出码为 0；不把它记为成功。已成功的新 CLI 预览产物另有记录，模拟器原生运行也独立检查过。

未完成的验收：手机相机、人脸定位及丢失恢复的真实效果、±30° 转头佩戴关系、FPS/耗电、相册权限真机行为、Perfect Corp 真实付费请求、患者图保真。自动测试使用合成输入和协议桩，不能替代这些检查。

密钥审计只对已配置真实值进行精确匹配排除，不输出凭证。ZIP 排除 node_modules、.env、私有开发者配置、证书密钥及缓存；.env.example 的凭证为空。原输入中的文献试用图为冻结保留例外，详见 PRIVACY.md。
