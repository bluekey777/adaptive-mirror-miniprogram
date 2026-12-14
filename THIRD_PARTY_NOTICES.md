# Third-party notices / 第三方资源与许可说明

Original source code authored for this repository is licensed under the MIT License (see `LICENSE`). Third-party 3D models, textures, UI references, and upstream code excerpts remain under their respective licenses documented below.

本仓库原创代码采用 MIT License（见根目录 `LICENSE`）；所引用的第三方 3D 模型、纹理、示例参考与后端依赖继续适用各自原许可证。小程序运行时为原生 CommonJS，不打包浏览器 Three.js / MediaPipe Runtime 或付费 SDK。

## 官方示例

`miniprogram/packageHat3d/lib/xr-yuv-camera.js` 的 YUV shader、纹理和矩阵流程改编自微信 miniprogram-demo 的 `behavior-xrframe.js`，已保留必要完整依赖，并增加生命周期保护、显式图层剔除和分辨率变化处理。其余引用的示例仅用于 API、节点、模型加载、坐标与遮挡参考。具体提交、原始代码及哈希见 docs/d34a/references/source-index.json 和 resource-manifest.json。

## miniprogram-demo

```text
MIT License

Copyright (c) 2018 wechat-miniprogram

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```

## xr-frame-demo

```text
MIT License

Copyright (c) 2022 Tianyu Dai

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```

## api-typings

```text
MIT License

Copyright (c) 2019 

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```

## 历史 D34 自制模型（D37 已退出正式构建）

`baseball-cap-v1.glb` 与 `face-proxy-v1.glb` 是本轮脚本生成的原创近似样模，明确以 CC0-1.0 提供；该声明只覆盖两个新模型，不改变原工程、照片或既有素材的授权。生成脚本、坐标、模型边界见 tools/generate_hat_model.py 与 ARCHITECTURE.md。

## Open-source release asset hygiene / 开源发布素材说明

The historical medical-journal patient photograph (`presentation-patient.png`) and internal trial screenshots from the private research archive are excluded from this public open-source release because no independent third-party redistribution license was obtained for them. The presentation demo fixture (`miniprogram/lib/presentation-demo.js`) uses the AI-generated fictional adult portrait (`miniprogram/assets/demo-person.jpg`) instead. No real patient photographs are included in this repository.

本开源版本已剔除私有研究归档中未取得独立再分发许可的历史期刊患者照片及相应运行截图，`miniprogram/lib/presentation-demo.js` 改用 AI 生成的虚构成年人物示例图 `miniprogram/assets/demo-person.jpg`。本公开仓库不包含任何真实患者照片。

## 可选离线开发库

Pillow 12.3.0（HPND 类许可，https://github.com/python-pillow/Pillow/blob/main/LICENSE），numpy 2.3.5（BSD-3-Clause，https://github.com/numpy/numpy/blob/main/LICENSE.txt）；仅 tools/visual_audit.py 使用，固定版本见 requirements-dev.txt，不打包任何第三方 Python 二进制库、不进入小程序。

## Kumo 界面设计参考（D36A）

普通页面的语义颜色、按钮层级及排版参考 Cloudflare Kumo（MIT）。网页 Button 源码只保存在 docs/d36a 中供出处核对，不进入小程序运行时；完整许可见 docs/d36a/kumo-LICENSE。原生适配范围与来源链接见 DESIGN.md，试用流程保留原样。

## D37 现成资产与组件

- 新 YUV adapter 继续适用上面的 Tencent MIT，Google canonical face / Jeeliz 现成眼镜使用 Apache-2.0，完整许可在 docs/d37/sources/。
- Poly Haven / PierreB3D Fishermans Hat：CC0-1.0；只重定位文件 URI，几何、原纹理字节不变。
- Eric Chadwick / Darmstadt Graphics Group GmbH 的 Sunglasses Khronos：CC-BY-4.0；保留模型原 Khronos 标志与来源署名，logo 的独立使用不获授权。运行时镜片透明参数适配已标记，不修改几何。
- 转换工具 Three 0.180.0（MIT）仅用于原 JSON/OBJ 格式导出；不作为手机端运行依赖。
- Node 后端 Fastify 5.12.5（MIT）、Sharp 0.35.5（Apache-2.0），依赖许可证由 npm 安装包提供；锁文件固定版本，不打包 node_modules。
- 新 Mock 虚构肖像由内置生成工具为本工程制作；不使用患者图或第三方照片，不宣称 CC0，提示词、源文件 SHA 与处理记录在 MOCK-IMAGE-SOURCES.json。
- Historical journal patient photos from private research archives are excluded from this public release; no real patient photographs are included.

每个资源具体网址、作者、提交、转换方式与验收阶段详见 docs/d37/ASSET-LICENSES.md / COMPONENT-SOURCES.md。

## D37R1 existing full head occluder

Jeeliz FaceFilter glassesVTO/models3D/face.json, commit 6f2695120b992511fd6cb1fd80c600bb957cd08c, Apache-2.0. Individual mesh author is not separately identified in the source. Repository README states demos are included under this license. Original source, license and Git blob verification are in docs/d37r1/sources/ and HEAD-ASSET.json. Lossless geometry conversion only; runtime transforms/material/depth scope do not modify the geometry. Jeeliz Web tracking runtime is not included.
