# 软质头饰 sheen（布料光泽）A/B，第一刀

目标：让已有的软布料头饰少一点「塑料感」，只用 XR-Frame 自带的 glTF 材质扩展 `KHR_materials_sheen`，不动深度头壳、挂点数学、眼镜/帽子标定。

## 改了什么

| 素材 id | 目录名 | 布料 | sheenColorFactor | sheenRoughnessFactor |
| --- | --- | --- | --- | --- |
| `rose-earmuffs` | 粉色耳包 | 毛绒耳罩 | 0.84 0.69 0.66 | 0.65 |
| `khaki-headband` | 卡其色发带 | 棉针织 | 0.78 0.70 0.62 | 0.50 |
| `blue-headband` | 蓝色发带 | 棉针织 | 0.55 0.61 0.72 | 0.50 |

- 只重写 GLB 的 JSON 块：材质上加 `KHR_materials_sheen`，并写进 `extensionsUsed`。**不进 `extensionsRequired`**，必需扩展仍只有 `KHR_draco_mesh_compression`，所以不支持 sheen 的运行时会直接忽略它，模型照常显示（与 Draco 同一道基础库 2.32.1 门槛：低于它的手机本来就画不出这些 Draco 模型）。
- BIN 块（Draco 网格 + 512 JPEG 贴图）逐字节不变，几何、UV、节点变换、`KHR_materials_specular` 都没动。`profiles.json` 记录 BIN 块的 SHA256，测试会核对。
- sheenColor 取自各自基础贴图平均色，向白色提亮约 45%；sheenRoughness 越大绒感越宽。
- 工具：`python3 tools/apply_fabric_sheen.py`（应用），`--remove` 可逐字节还原 A 侧。参数在 `docs/fabric-sheen/profiles.json`。
- 没有改任何运行时 JS/WXML：`verified-headwear` 沿用 GLTF 自带材质，只覆盖渲染状态，所以 sheen 材质会原样保留。深度头壳、`applyObjectSettings` 挂点、确认写入、每件微调路径都没碰。
- 没有新增贴图，所以没有新的 CC0 / Poly Haven 许可需要登记。

## 为什么没有用 rose-headscarf

`rose-headscarf` 已在 `cc68e76` 被删除（冠部开口、单面材质发黑，模型本身坏了），tip 上没有这个文件。现存的软布料头饰是粉色耳包和两条发带，所以改在这三件上。

## 局部 env-data：本刀没做（文档化回退）

- 官方类型声明里，`xr-gltf` 和 `Mesh` 组件都没有 `env-data` 属性；只有 `xr-mesh` 标签在官方示例里带局部 `env-data`，而且要求环境资源已经加载完。我们的头饰是 `xr-gltf`，没有可核实的局部环境入口。
- `xr-env` 是整场景的：在 pair（眼镜 + 头饰）场景里会同时改眼镜的受光，违反「不改全局光照」。
- 环境资源（`.bin`）要进分包，且离线无法验证，所以先看纯 sheen（场景里本来就有环境光 + 平行光，sheen 靠它们出效果）。
- 如果手机上 sheen 偏弱，下一刀的候选：只对软布料素材挂 `xr-mesh` 式局部环境（需先在真机验证 `xr-gltf` 内部网格可用），或把 `KHR_materials_specular` 的 `specularColorFactor` 从 2 降到 1（现在是塑料感的另一个来源，本刀刻意没动，避免 A/B 混因）。

## DEVICE：给雨衡的 A/B

A = tip `e3ee8ae`（`cursor/device-verify-9d21`，无 sheen）。B = 本 PR。各上传一次体验版，同一部手机、同一光线下切换。

逐件看（头饰 → 粉色耳包 / 卡其色发带 / 蓝色发带，单件佩戴）：

1. 正面：布面是否从「平、塑料」变成带一圈柔和的亮边（掠射角发白、绒感）。
2. 左右转头 30-45°、低头：亮边应随角度流动；耳罩外沿、发带上下缘最明显。
3. 色彩是否变灰/变脏/过白：sheen 过强会像蒙了一层雾，请标「偏强 / 合适 / 偏弱」。
4. 位置、大小、遮挡与 A 完全一致（本 PR 不动这些）；若有任何位移，是 bug，请报。
5. 与眼镜组合（pair）：眼镜外观应与 A 一致。
6. 保存/重新打开：外观一致。
7. 基础库低于 2.32.1 的机器：A、B 一样画不出 Draco 模型（既有限制），不是本 PR 引入的。
8. 开发者工具不画 Draco，不能代替真机。

不需要看：帽子、棒球帽、眼镜、其它头饰（应与 A 完全一样）。

结论请回：每件「更好 / 一样 / 更差」，以及 sheen 强度。要调强弱，改 `profiles.json` 里对应条目的两个数后重跑 `python3 tools/apply_fabric_sheen.py`（幂等）；`--remove` 会把 `profiles.json` 里所有条目还原成 A 侧。哈希变化后需同步 `docs/imported-headwear/manifest.json`、`docs/material-browse/thumbnail-manifest.json`，并跑 `npm run recommendation:resources` 与 `npm run check`。

## 包体

| 项 | tip | 本 PR | 变化 |
| --- | --- | --- | --- |
| 主包（源文件保守估计） | 2,089,454 B | 2,089,454 B | 0 |
| packageHeadwearB | 1,389,664 B | 1,389,992 B | +328 B |
| packageTryonModels | 不变 | 不变 | 0 |
| 单个 GLB | rose-earmuffs 290,332 | 290,444 | +112 |
| | khaki-headband 310,596 | 310,704 | +108 |
| | blue-headband 271,416 | 271,524 | +108 |

主包没有任何改动；所有新增字节都在 `packageHeadwearB`，距 2 MiB 分包上限还剩约 707 KB。口径是 `npm run check` 的未压缩源文件估计，不是上传后的真实包体积。
