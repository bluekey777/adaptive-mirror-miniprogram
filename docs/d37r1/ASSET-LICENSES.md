# D37R1 资产及许可

新增现成头模：Jeeliz FaceFilter glassesVTO/models3D/face.json，提交 `6f2695120b992511fd6cb1fd80c600bb957cd08c`，Apache-2.0；JSON未单独署名模型作者。仓库README包含示例的许可证陈述，原文本见 sources/jeeliz-README.md、jeeliz-LICENSE。

来源： https://github.com/jeeliz/jeelizFaceFilter/blob/6f2695120b992511fd6cb1fd80c600bb957cd08c/demos/threejs/glassesVTO/models3D/face.json

下载→Git blob/SHA核对→BufferGeometry到GLB的机械转换→逐顶点/索引验证→原生XR加载均有记录。没有运行Jeeliz浏览器跟踪库。转换不增删几何；原网格包含颈部，shader仅控制深度作用范围。

原三款配饰与Google脸模文件字节保持D37一致：Jeeliz矩形眼镜 Apache-2.0；Khronos金属墨镜 CC-BY-4.0及商标说明；Poly Haven/PierreB3D帽子 CC0-1.0；Google canonical face Apache-2.0。原来源提交、许可全文、作者和哈希仍见 docs/d37/ASSET-LICENSES.md、sources/。

调试坐标轴使用XR引擎现成cube几何，只用于轴向标记，不用它拼头部、配饰或正常试戴效果。没有增加自制3D/2.5D素材，没有取得或复制Perfect商业资产。

新的头模已在开发者工具实际加载，不等于真机佩戴通过。该通用模型没有真实发量与个体形状。用户三张实机截图未复制或外传；原科研试用文献图按最高优先级冻结保留，授权边界与D37相同。
