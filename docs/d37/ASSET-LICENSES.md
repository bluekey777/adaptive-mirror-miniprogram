# D37 成品资源来源与许可

所有新配饰均来自现成数字资产；没有 Blender 建模、Python 几何、Canvas 假三维、生成式配饰或旧帽子重包装。

| 资源 | 作者 / 来源 | 许可与版本 | 集成目录 | 处理 |
|---|---|---|---|---|
| 深灰矩形眼镜 | Jeeliz FaceFilter glassesVTO 示例，独立作者未在模型 JSON 标注 | 仓库 Apache-2.0；提交 `6f2695120b992511fd6cb1fd80c600bb957cd08c`；原 README 明确示例按 FaceFilter 许可发布，未找到该文件额外排除条款 | packageTryonModels/assets/jeeliz-rectangle.glb | 两个现有 JSON mesh 转 GLB；位置/index 数组不变，仅补法线、配置框体颜色及镜片 alpha |
| 金属墨镜技术样例 | Eric Chadwick / Darmstadt Graphics Group GmbH，Khronos glTF Sample Assets | CC-BY-4.0；提交 `edc7c9e67c639d230715049ee31f9a96a6babbbe`；须保留原模型中的 Khronos 商标说明 | packageTryonModels/assets/SunglassesKhronos.glb | 下载字节不变；运行时采用支持的镜片透明参数，未去除商标或重建几何 |
| 卡其织物遮阳帽 | PierreB3D / Poly Haven，fishermans_hat | CC0-1.0；原 API files_hash `a1b99c79405e31ff8a3e74b7b0d51783007e4b45` | packageTryonModels/assets/fishermans_hat.gltf/.bin；packageTryonTextures/textures/ | 原 1k glTF，10,304 三角形；只调整纹理 URI，bin 与三张 JPG 原字节不变，官方 MD5 已核对 |
| 面部遮挡参考 | Google MediaPipe canonical_face_model.obj | Apache-2.0；提交 `a908d668c730da128dfa8d9f6bd25d519d006692` | packageTryonModels/assets/mediapipe-canonical-face.glb | 现成 OBJ 机械转换；不是自行创建配饰，也不是患者面部模型 |

## 来源链接

- Jeeliz：<https://github.com/jeeliz/jeelizFaceFilter/tree/6f2695120b992511fd6cb1fd80c600bb957cd08c/demos/threejs/glassesVTO>
- Khronos：<https://github.com/KhronosGroup/glTF-Sample-Assets/tree/edc7c9e67c639d230715049ee31f9a96a6babbbe/Models/SunglassesKhronos>
- Poly Haven：<https://polyhaven.com/a/fishermans_hat>，CC0：<https://polyhaven.com/license>
- Google：<https://github.com/google-ai-edge/mediapipe/blob/a908d668c730da128dfa8d9f6bd25d519d006692/mediapipe/modules/face_geometry/data/canonical_face_model.obj>

完整许可证、原来源 JSON、文件 SHA 在 `sources/`、`asset-downloads.json`、`format-conversion.json`、`ASSET-MANIFEST.json`。商标不授予脱离原模型独立使用的权利。

## 已获得不等于已验收

上述三种配饰：找到 → 下载 → 集成 → 静态构建通过 → 开发者工具真实 glTF 渲染通过。**没有真机测试，也没有实际佩戴效果验收。** 矩形眼镜与金属墨镜不是“两款已验收的清透方框/圆框”，棒球帽及第二款合格帽子尚未取得。

未获得合格下载/许可的棒球帽与两款发带不集成；Poly Pizza 等未成功下载的候选不记为已获得。不能以自制几何补足。

## Mock 图片与历史资源

新增 Mock 使用本轮内置图像生成工具制作的虚构成年人物和预生成发型图，来源、提示词及 SHA 在 `MOCK-IMAGE-SOURCES.json`。它们不是患者照片，不宣称 CC0，不代表运行时调用 Perfect Corp。页面明确说明固定示例，不能用于判断当前使用者效果。

用户提供的原试用文献图、原 AI 示例和旧静态素材按最高优先级冻结要求保留；其独立再分发授权没有重新取得，公开可见不等于自动获得许可。没有将这些文献图作为新 Provider 输入，也没有发送给 JEV 或生成工具。原试用文献照片与“ZIP 不含患者照片”存在冲突，本交付优先遵守用户最高级别的试用完整保留要求，**只保留输入工程既有文献图及历史档案，不新增患者照片。**
