# 现成完整头部代理

资源：Jeeliz FaceFilter glassesVTO 的 models3D/face.json，锁定提交 `6f2695120b992511fd6cb1fd80c600bb957cd08c`，Apache-2.0。仓库作者 Jeeliz；该 JSON 没有单独署名网格作者。原 README 明确包含示例许可，原许可证随包提供。来源：

https://github.com/jeeliz/jeelizFaceFilter/blob/6f2695120b992511fd6cb1fd80c600bb957cd08c/demos/threejs/glassesVTO/models3D/face.json

原网格 6102 个顶点、12100 个三角形；可见头顶、耳部、颞侧、后脑和颈部。原 source 326063 bytes，输出 GLB 220292 bytes。机械转换仅补法线、设置诊断材质；Float32 位置和每个三角形索引逐项核对，没有重拓扑、减面、补面或变形。Git blob 与 SHA 见 HEAD-ASSET.json、head-conversion.json。原几何诊断图为 head-source-views.png。

运行路径：miniprogram/packageTryonModels/assets/jeeliz-head-occluder.glb。与原配饰同一模型分包加载，不调用外部视觉 SDK、不上传摄像头。

## 坐标映射与节点

标准局部约定：X向右、Y向上、Z向脸前；这里的“右”是数学轴，显示镜像由 VK 的相机/投影及 displayTransform 决定。原作者头模单位不作为实物测量单位。初始实例位置 [.0016,.30,-.65]、尺度 .0107、零旋转；属于可调整的参考拟合，不声称个体头型已被恢复。

```
TrackedHeadRoot                 VK过滤后的列主序姿态，只施加一次
└── HeadFitRoot                 合计脸宽估计，安全范围 .85–1.15
    ├── HeadProxyMount          现成头模/旧标准脸，各自独立变换
    ├── AccessoryAnchor         桥位或帽口支撑
    │   └── UserFineTune        头坐标平移、小角度和相对大小
    │       └── AssetNormalization
    │           └── SourcePivot
    │               └── OriginalGLTF
    └── DebugAxes              仅开发模式按需挂载
```

用户微调位于作者尺度外层，避免 .0083、13、8.2 的不同作者单位使位移失控。源模型内部节点矩阵不改。

## 实际可得信息

VK 三维姿态与106点整体边界用于有限宽度核对。源姿态自身包含尺度，R1 不再对头根重复施加该尺度；投影参考脸宽与真实106点边界仅作 .85–1.15 范围的公共残差，偏航超过20°或俯仰超过15°时不据缩窄边界重新缩放。

未取得可验证的 VK106 鼻梁/眼睛/太阳穴索引表，**没有套用 MediaPipe 索引**。正常桥位仍是姿态映射的标准参考点，非独立检测到的鼻梁。代码接受明确验证过的 head-local 语义桥位接口，当前 VK 适配器不假称已提供它。fittingConfidence 是保守启发等级，不是概率、统计置信度或临床精度。

## 深度范围与个体校准

none 不画代理；face 使用原 Google 标准脸；full 使用现成头壳。没有完整头壳时明确降级到 face，两者都失败则 none。眼镜与帽子分别读取 occlusionProfile：眼镜保留颞侧/后头深度，避免凸出的参考鼻部过度截断前框；帽子只使用上头壳范围（源Y≥35），并去除中央前侧源Z>32的深度作用，以保护前檐和帽口材质；后脑深度保留。正常代理只写深度，ZERO/ONE混合与colorWrite=0保持相机色彩。

开发者可显示蓝色深度作用区域、坐标轴，并在 .85–1.08 范围独立调节代理体积，固定一个参考桥位、不改变配饰作者尺度。该体积调整只在当前开发页面有效，不写患者信息。

这是通用头型，不含真实发量、刘海分割或个体耳部形状。可减少部分穿插，但存在穿模和过度遮挡风险；最终须在真实手机上核对。没有用自制椭球或其它几何填补缺失部分。
