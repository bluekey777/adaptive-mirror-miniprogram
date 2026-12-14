# Perfect Corp / Mock 接口

核查日期：2026-10-08。官方来源与 OpenAPI 快照在 `sources/`；没有臆造刘海端点。本版核实有独立刘海 API。

## 内部服务

`POST /v1/tryon/session`：私有接入凭证换取短期随机会话，Mock 默认仅本机可连。

`GET /v1/tryon/catalog`；`POST /v1/tryon/jobs`；`GET /v1/tryon/jobs/:jobId`；`GET /v1/tryon/jobs/:jobId/result`；`DELETE /v1/tryon/jobs/:jobId`。

这些接口需要自己的会话 Bearer Token。该令牌不是供应商 Key；会话只存在当前小程序 JS 内存中。按 owner 隔离任务，结果走后端鉴权代理，供应商签名 URL 和 Key 不返回前端。

创建示例：
```json
{"kind":"bangs","templateId":"mock-bangs","input":{"type":"demo","demoId":"synthetic-v1"},"consent":{"upload":true,"aiPreview":true,"privacyVersion":"d37-pilot-1"},"simulation":"success"}
```
同时发送 `Idempotency-Key: unique-request-001`。相同页面与输入的人工重试复用提交编号；后端在异步解码后再次原子检查防止并发绕过。重发相同请求返回同一任务；相同编号不同内容 409。真实服务不接受模拟失败/超时参数。刘海与完整发型使用相同内部任务结构、不同供应商端点。

## 已核对供应商流程

主机 `https://yce-api-01.makeupar.com`，服务端 `Authorization: Bearer <key>`。

1. `POST /s2s/v2.0/file`，`files:[{content_type,file_name,file_size}]`；读取 `data.files[0].file_id` 与 `requests`。
2. 按返回的单文件 PUT、URL、Content-Type/Length 上传。密钥不转发到 S3。未验证的多段上传或新上传头会明确拒绝，不能猜测兼容。
3. 完整发型：`POST /s2s/v2.1/task/hair-transfer`，`src_file_id/template_id/hair_color:'src'`。
4. 刘海：`POST /s2s/v2.0/task/hair-bang`，`src_file_id/template_id`。
5. 模板分别从 `/s2s/v2.1/task/template/hair-transfer`、`/s2s/v2.0/task/template/hair-bang` 获取，最多五页，每页二十。使用真实 `id/title`，没有伪造模板 ID。
6. GET 对应任务路径加 task_id：running → processing、success → succeeded、error → failed；读取 `results.url`，后端有限大小下载与格式检查。
7. 结束后 `POST /s2s/v2.0/task/delete`，`{task_id}`。运行中删除先标记 pending，结束后申请供应商清理；确认不意味着备份及日志永久清除。

真实模式供应商轮询默认 10 秒；Mock 更快。小程序查询内部状态不额外直接调用供应商。付费创建 POST 不自动重试，避免含糊网络失败重复扣费。

官方文档：
- <https://docs.perfectcorp.com/reference/ai_hairstyle/section/overview/integration-guide>
- <https://docs.perfectcorp.com/reference/ai_bangs>
- <https://docs.perfectcorp.com/reference/task_management>
- <https://docs.perfectcorp.com/release/changelog>

## 图片限制与缺口

后端实际解码和检验格式、文件大小 <10MiB、128–1024 像素、像素总量。完整发型只接受 JPEG，刘海支持 JPEG/PNG；前端临时压缩成 JPEG 长边不超过 1024。

本地尚无已验证的人脸数量、面向角度、最小脸宽/肩部检测器。供应商的相关条件保留在来源文档，并依赖其实际校验；不能将尺寸检查说成完整人脸质量校验。

自定义参考发型/照片暂未在界面开放，没有调用或验证付费套餐。模板缩略图尚未代理集成，目前使用真实模板标题。没有执行真实 API 付费请求或患者上传；已通过的是 Fetch stub 协议/安全测试。

## 两种 Mock

- **默认本机 Mock**：小程序无需后端、无需 Key，不发送任何照片；显示 created/uploading/queued/processing/succeeded/failed/deleted、超时等可测试状态。结果为固定预生成图，不是把原图返回伪装生成。
- **Node Mock**：相同 REST API，真实 HTTP 流程/图片检验/鉴权/删除；照片若提交到自己的 Mock 后端只短期缓存在 RAM，不转交供应商。实际 TCP smoke 记录 `http-smoke.json`。小程序 wx.request → localhost 的尝试得到 `request:fail url not in domain list`，见 native-rest-diagnostic.json，尚未通过该前后端联调；须配置合法 HTTPS 后端。本机 Mock UI 与 REST 后端单独测试不能替代已成功连接的集成验收。

服务默认私有试运行；RAM 状态随服务重启消失，私有接入凭证不是正式微信用户认证，不可直接作为公开患者平台部署。
