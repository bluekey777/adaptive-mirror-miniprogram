# 逐文件修改

以交付的D37 ZIP重新解压为基准。本轮不改原首页、试用及静态AI/后端，不更换或编辑原三款配饰模型。原265个运行文件中7个AR相关文件改动，258个字节保持一致。

| 既有文件 | 修改及依据 |
|---|---|
| miniprogram/packageTryon3d/components/accessory-ar-renderer/index.js | 保留VK/YUV生命周期；拆分TrackedHead、公共拟合、代理和分类配饰节点；双代理加载/回退；分类深度；诊断；调试轴按需挂载；继续模型缓存/迟到释放 |
| miniprogram/packageTryon3d/data/catalog.js | 三款独立源单位/支点/归一化与桥位/头壳锚点；记录帽口前缘，类别深度参数实际参与计算；原路径与许可不变 |
| miniprogram/packageTryon3d/lib/asset-calibration.js | 有界深度、俯仰/偏航/滚转；用户头坐标微调与作者空间分离；旧transforms数值适配保留用于历史工具/测试，正式R1不调用 |
| miniprogram/packageTryon3d/lib/face-depth-material.js | 深度写入且保相机RGBA；类别作用区；开发代理显示；不同区间具有独立effect身份；不裁剪源几何 |
| miniprogram/packageTryon3d/pages/live-ar/live-ar.js | debug/inspect分离；接受结构化诊断；前后微调、开发体积和角度；原普通操作/相机授权/方案保存保留 |
| miniprogram/packageTryon3d/pages/live-ar/live-ar.wxml | 仅开发模式显示A/B/C/D与轴；模式按钮靠近相机；显示实际回退模式；正常隐藏；Kumo蓝色保留 |
| miniprogram/packageTryon3d/pages/live-ar/live-ar.wxss | 仅增加开发诊断文字换行和字号 |
| project.config.json | 改D37R1项目名称/说明；AppID、基础库、分包排除规则、urlCheck不变 |
| tests/d37-renderer.test.js | 原测试不改，追加代理失败/迟到释放及调试轴卸载测试 |
| tools/check_and_pack.py | 结果目录改docs/d37r1，保留全新解压安装/检查/密钥排除；不覆盖旧D37测试日志 |
| README.md、THIRD_PARTY_NOTICES.md | 加本版运行/验收入口和Jeeliz完整头模归属；历史D37记录保留 |
| DELIVERY-MANIFEST.json | 打包时重建逐文件SHA；不是运行代码 |
| docs/d34a/static-checks.json | 既有check_project工具自动重建的结构报告，路径为历史名称；不改该工具或原测试预期 |

## 新增源码/合法资源

| 文件 | 作用 |
|---|---|
| miniprogram/packageTryon3d/lib/head-space.js | 列主序数学、VK行矩阵边界、投影/镜像诊断、正尺度及正交验证 |
| miniprogram/packageTryon3d/lib/head-proxy-solver.js | 有限脸宽残差、通用头坐标/参考点、不猜106点语义、独立代理体积 |
| miniprogram/packageTryon3d/lib/accessory-anchor-solver.js | 眼镜桥位；帽口前缘与头壳前额接触；未完成发带接口 |
| miniprogram/packageTryon3d/lib/ar-scene-rig.js | 配饰节点归一化/源支点/材质层级，独立开发坐标轴 |
| miniprogram/packageTryon3d/lib/occlusion-controller.js | none/face/full、缺失回退、读取实际类别作用范围 |
| miniprogram/packageTryonModels/assets/jeeliz-head-occluder.glb | Apache-2.0现成完整头模的机械转换，原位置和索引保留 |
| tests/d37r1-geometry.test.js | 新坐标、拟合、归一化、遮挡与基准保护验证 |
| tools/convert_head_proxy.mjs | 来源明确的格式转换工具；非正式构建或建模流程 |
| tools/audit_ar_geometry.py | 只读测量源支点、包围盒和帽口截面 |
| tools/verify_d37r1_native.cjs | 官方自动化检查三款/5姿态、模式、卸载和试用入口 |
| docs/d37r1/ | 来源/许可/哈希、截图观察文字、决策、修复及实际测试证据；新用户截图不打包 |

未删除旧测试、方案记录、资产或试用依赖。旧不合格帽子和2D眼镜继续按D37退出正式构建，历史归档仍保留。
