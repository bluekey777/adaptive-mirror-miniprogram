# 个体化素材推荐 V1

实施范围：Soft Flow 原统一素材页；推荐算法和素材元数据。原头模、追踪、帽子及眼镜佩戴、双指操作、渲染器、GLB 和动效样式未修改。自动适配工作本次暂停。评分为人工配置的外观搭配规则，不是患者外观评分、临床疗效、瘢痕治疗效果或防晒性能评估。

## 现有输入与保存

当前真实选项是以下列表，保留名称、ID、顺序及多选流程：

| 维度 | 实际 ID 与名称 |
| --- | --- |
| 区域 | forehead 额头；temple 太阳穴；eye 眼周；side 侧脸；jaw 下颌；neck 颈部 |
| 场景 | daily 日常生活；work 工作通勤；social 朋友聚会；leisure 外出休闲 |
| 风格 | natural 自然简约；neat 清爽利落；bold 柔和优雅；easy 休闲轻松 |

需求中的额头/发际线、太阳穴/侧额、眼周、耳周/侧脸、下颌、颈侧映射到上述区域；面颊属性以 side-cheek 内部锚点补充，耳周以 side-ear 区分。现有场景中没有独立的“正式/拍照”或“运动户外”选项，不能将 leisure 偷换为运动性能。风格分数按真实名称配置，bold 仍表示柔和优雅。未采用旧沙盒 data/recommendation-config.js 的另一组选项。

仍保存于 patient_intake_v1：regions 数组、scene、style、materialId；增加 browseAll 以恢复浏览全部。旧素材 ID 由 ALIASES 映射到真实 Item。跳过步骤时使用缺失维度中性参考分 50，标记 complete=false、missingDimensions 并显示提示，不伪造完整个体化推荐理由。

多选沿用“匹配任一所选区域”的语义：RegionFit=max(所选区域的素材评分)。未被任何候选覆盖的所选区域单独提示；没有把多选改为单选，也不宣称一个素材同时覆盖所有区域。

## 素材配置与完整结构

data/recommendation-config.js 配置 C01–C09，另以 C10 保留衣领；稳定 Subtype ID 对应具体款式。Item 与原 XR catalog/照片 styles 一一衔接，不改变原渲染分类 headwear/eyewear。

编译后的每个 Item 包含：
- id、name、categoryId、subtype、variantGroupId、thumbnail、assetPath、assetType、assetStatus、renderMode。
- regionFit 六项、sceneFit 四项、styleFit 四项，均为 0–100 整数；effectType、anchorRegion、colorTags、schemaVersion=1。
- 真实路由关联 modelId 或 photoStyleId、sourceCatalog、runtimeAssetPath、requiredAssets、assetRevision、routeAvailable、validationErrors。
- 推荐结果额外保留 score、scoreDetails（各维度、所选区域明细、加权贡献、权重、缺失维度）、reason、matchedRegions、tryOn、simulated、libraryVersion、ruleVersion。

继承：类别 defaults → 款式 defaults → Item 覆盖。缺失评分补 0，非法评分记录错误并将 ready 降为 in_progress；不会产生 NaN。颜色变体可共享款式默认分；黑色/藏蓝棒球帽、草帽蝴蝶结颜色组使用共同 variantGroupId。

effectType：direct-cover 直接遮盖、visual-decoration 视觉装饰、color-coordination 外观色彩协调；仅表示视觉模拟方式。

## 算法、筛选与路由

纯本地公式：0.55×区域 + 0.25×场景 + 0.20×风格。权重、区域阈值 30、推荐数量 4、品类上限 2 独立配置并校验。分数四舍五入保留两位数，分数降序、同分按稳定 ID 顺序，避免语言环境影响排序。

正式推荐仅接受 ready、有效真实资源清单、可用真实模块和完整实际渲染配置。重复 ID 全部排除；disabled、未知模式、缺失资源、未完成素材不产生试戴入口。阈值筛选后，在保证品类上限与变体唯一的前提下，优先增加不同 effectType，再按分数填充；最终仍按分数展示。可少于 4 款，不为填满而加入无关素材。

“浏览全部”是原页面的自主浏览：明确绕过区域阈值和前 4 多样性限制，但仍只列真实可用 ready 素材，每批 40 件；与默认个体化推荐区分。筹备中按钮来自 planned 配置，在同页折叠区展示，始终 disabled，不参加正式推荐，不生成不可用路由。开发模拟接口 library.recommend(input,{simulate:true}) 可排序 planned/in_progress，tryOn=false；正式页面不启用。

路由：
- LIVE_AR → 原 /packageTryon3d/pages/live-ar/live-ar?model=实际ID。
- PHOTO_TRYON → 原 /pages/photo/photo?style=实际ID，本地 PNG 图层照片试戴。
- FACE_DECAL → null，仅扩展接口，尚无可用贴饰模块。
原 ai-photo 的本地模拟流程保留，未作为真实发型生成能力加入推荐。现有照片页可选择照片、调节、比较和保存；本次未修改其渲染和图片。
沿用原 openPage 页面栈保护，增加可选 API 参数方便测试。点击防重复导航、返回恢复、原 Soft Flow 过渡保留。

## 当前接入与预留

V1 初始库 59 条：28 ready，2 in_progress，29 planned。13 个新增 GLB 按用户明确指示全部标记 ready；这是用户指定的发布状态，不是本次逐一真机验收结论。

19 件实时 AR：
- 眼镜 5：jeeliz-rectangle、khronos-metal、rose-gold-round、charcoal-flat、black-bold。
- 原黑色棒球帽 baseball-dark。
- 新增 13：lavender-visor、navy-baseball、straw-navy-bow、olive-sunhat、gray-pillbox、straw-cream-bow、cream-beret、rose-headscarf、black-newsboy、khaki-headband、blue-headband、khaki-bucket、rose-earmuffs。

9 件原照片试戴：side-fringe、straight-fringe、short-crop、short-sidepart、hair-soft-curtain、hair-french-bob、hair-textured-forward、hair-soft-wavy-crop、hair-layered-fringe。
fishermans-hat 的原 GLTF/native 支持及 hair-asymmetric-sweep 的照片素材质量未确认，保留 in_progress。

23 个新增筹备中按钮涵盖针织帽、交叉/缎面发带、两种耳罩、五种侧边发夹、四种面部贴饰、三种丝巾围饰、两种发片、两种肤色修饰和两种衣领。另 6 条原未完成素材保持 planned。没有将未来素材视为已支持的 AR/照片/贴图功能。

当前颈部没有 ready 且区域分≥30的素材，因此对应 16 种单选组合显示空状态；下颌仅有限头巾适配。不是算法故障，也没有拿帽子/眼镜填充颈部推荐。需要颈部丝巾等实际素材和模块才能改善覆盖。

## 新增素材步骤

1. 加入资源；按原模块约定把实时模型添加到 data/catalog.js 或 imported-headwear.js，照片素材添加到主 data/styles.js/photo-styles.js。
2. 在源记录 recommendation 字段或 ITEM_OVERRIDES/PHOTO_OVERRIDES 配置 categoryId、subtype、状态、变体和颜色/评分覆盖。新款式增加 SUBTYPES 默认；新类别增加 CATEGORIES 默认，无需修改评分函数。
3. 为现有模块配置实际模型归一化/佩戴参数；新 renderMode 只有实现真实路由和模块后才开放。仅资源文件并不自动构成可用试戴。
4. 验证资源及试戴后设 ready，更新 LIBRARY_VERSION；运行 npm run recommendation:resources 刷新文件大小、Git blob 和页面清单。
5. 运行 npm test、npm run check、npm run recommendation:report。资源清单与真实文件不一致或 ready 无法加载时 CI 失败，阻止把残缺素材当作已验证可用。

原有素材多数没有独立缩略图，本版复用原轻量卡片图标，不为推荐页下载 GLB；可配置真实 thumbnail 路径，缺失则回退图标。未来补充小尺寸缩略图无需改变算法。

## 文件与性能

- data/recommendation-config.js：真实输入、分类、款式、Item 覆盖和未来记录。
- data/recommendation-resources.js：构建阶段资源/页面清单。
- logic/recommendation-engine.js：继承、校验、纯评分、准入、多样性和理由。
- logic/material-library.js：原素材库和实际模块的可用性/路由。
- logic/patient-materials.js：复用旧接口，兼容旧 ID、原选项、颜色及流程数据。
- pages/home/home.js、home.wxml：原统一列表接入、缓存、空状态、disabled 预留、按类型跳转。
- 主 lib/navigation.js：原页面栈保护支持可注入 API；单参数用法兼容。
- tests/recommendation-*.test.js：纯算法、96 组合、多选、资源、未来记录和页面回归；原相关测试更新素材及照片入口预期。
- tests/helpers/recommendation-v1*：精确逆向补丁，供旧源码快照测试核对未涉及的代码，未放宽渲染器快照。
- tools/recommendation-report.js、package.json、CI：验证和统计报告，无新增运行依赖。

只在选项、浏览模式或库版本变化时重新评分；缓存推荐结果，选中卡片和返回试戴不重算。推荐不在摄像头帧循环运行。模块只读取轻量元数据与已有归一化配置，不加载 GLB 内容；模型仍由试戴页原缓存按需加载。

report 脚本输出 96 组合的全部 ID/分数明细、库存/不可用原因、100/1000件模拟库的 30 轮中位数及 P95。GitHub Actions 保存 recommendation-v1-report JSON，可用于后续研究核查。时间仅代表 CI Node 主机，不代表微信或手机；实际微信首屏、内存和帧率需实测。

## 验收边界

自动化覆盖 96 单区域组合与全部 63 非空区域子集×16偏好=1008多选组合；同样输入可复现、阈值、同分排序、多样性、颜色变体、非法权重/字段、重复 ID、缺失资源、未完成/禁用、无效/跳过输入、快速点击、返回恢复、缓存和新增素材扩展。
原 AR/照片渲染器测试继续运行。自动化脚本及模拟 wx 页面测试不能证明真机视觉质量、摄像头权限、微信页面渲染、照片相册/保存权限或 GPU/设备兼容性。验收请在开发者工具及真机核查：
- 完整三步选择，混排 AR/照片卡片、选择变更、返回与重进。
- 颈部空状态、浏览全部、筹备中 disabled 按钮。
- 19 个 AR 的加载、正侧面位置、遮挡及尺寸；尤其头巾与耳罩。
- 9 个照片素材的加载、照片选择/调节/比较/保存、原双指交互。
- 缩略图缺失回退、资源加载失败、连续点击、低端手机首屏与长时间帧率。

修复记录：微信运行时把 JSON require 解析为 `.json.js`，导致外观管理和个人适配测试入口均加载失败。资源清单改为生成的 CommonJS JS 模块，并增加两个入口的 JS-only 模块加载/初始化回归测试。此前 Node 测试直接支持 JSON 导入，未覆盖这一平台差异。
