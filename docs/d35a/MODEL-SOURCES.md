# d35a 三维模型来源

| 文件 | 来源 | SHA256 |
|---|---|---|
| baseball-cap-v1.glb | 本项目原始程序几何生成，沿用 d34a；生成器 tools/generate_hat_model.py | 7c5c5f886d1b4e30732ceb6b55415acc5f5b9872ca1dc06bd0b78e1fc4bcdebc |
| bucket-hat-v1.glb | 本版原创程序几何生成；生成器 tools/generate_bucket_model.py | 145f75ad8a62447894dd740dd31d323e57f78b159c6428c05737edc5d5b026d0 |

资源位于 miniprogram/packageHat3d/assets/models。两款近似样帽为原创程序几何，按 CC0-1.0 提供，未使用外部购买或下载的三维资产。尺寸单位是模型的头部参考单位，不是患者头围的毫米量测。

渔夫帽：13,344 三角形、7,760 顶点，338,032 字节；内外帽壳、顶部和全周厚帽檐，使用无外部贴图的基础 PBR 材质。默认帽口校准在 miniprogram/data/hat-models.js；尚待真人、不同手机与发型下的复核。

后续替换模型应保持嘴部参考原点、Y 向上、Z 向前，并按每个素材分别设定校准；真实布料贴图、帽口内衬、头发与帽子遮挡仍需专项制作及真机验证。二维縮略图和继承照片的来源不由本条 CC0 声明覆盖，见 THIRD_PARTY_NOTICES.md 及历史资源记录。
