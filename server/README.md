# D37 静态 AI 私有联调后端

Node >=20.19；本轮实际运行 Node 25.8.0，未单独验收 Node 20。Fastify/Sharp 已固定 package-lock。

`npm ci` → `cp .env.example .env` → `npm start`。默认 Mock，本机 localhost:8787，不需要供应商 Key。`npm test` 执行路由、鉴权、文件限制、任务、删除竞态和供应商协议桩测试。

连手机前必须配置可访问网络与微信域名。Mock 的 LAN 开关仅供隔离环境，正式真实模式要求独立的私有接入凭证及已确认的数据规则。RAM 会话和任务重启不保留，当前不能作为公开患者服务部署。

真实 API 字段、图片质量检测缺口、删除语义与未联调事项在 ../docs/d37/API-INTEGRATION.md / PRIVACY.md。完整内部契约与负面用例见 tests/server.test.js。

密钥只在 .env/服务环境。Fastify logger 关闭，错误不回传供应商原始密钥、签名 URL 或人脸图片。禁止把实际 .env 或 node_modules 带入交付 ZIP。

## Recommendation V2

The independent JEV preference endpoint and private-session setup are documented in [recommendation-v2](../docs/recommendation-v2/README.md). JEV is disabled by default; absent keys or semantic failures do not disable the photo provider. Never place TYPESAFE_API_KEY in the mini program. Real semantic sessions use the existing private access credential even when the photo provider is mock. The preference submission uses the generation button with clear disclosure and an optional local-only switch, not the photo-upload consent fields.
