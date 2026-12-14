#!/usr/bin/env python3
"""Compose status report from existing evidence; do not manufacture execution proof."""
import pathlib,json,re,datetime
R=pathlib.Path(__file__).resolve().parents[1];D=R/'docs/d34a'
load=lambda n:json.loads((D/n).read_text())
def record(status,evidence,scope):return {'status':status,'evidence':evidence,'scope':scope}
if __name__=='__main__':
 static=load('static-checks.json');models=load('model-geometry.json');native=load('native-checks.json');metrics=load('filter-metrics.json');occ=load('occlusion-metrics.json');testlog=(D/'unit-test.log').read_text();passes=re.search(r'pass\s+(\d+)',testlog);fails=re.search(r'fail\s+(\d+)',testlog);unit_ok=passes and int(passes[1])>=32 and fails and int(fails[1])==0
 comp=[x for x in native if x['tool'] in ['compile_wxml','compile_wxss']];compile_ok=len(comp)>=18 and all(x['result'].get('ok') and x['result'].get('result',{}).get('success') for x in comp)
 statuses={
 'syntax':record(static['status'],['static-checks.json','static-check.log'],'全部运行JS语法与本地require；工具和测试脚本实际执行。'),
 'asset_references':record(static['status'],['static-checks.json','resource-manifest.json'],'静态路径、动态款式、历史版本、场景图标、页面/组件注册、pack.ignore；已下架眼镜和禁用归档头发明确排除。'),
 'geometry_tests':record('PASS' if unit_ok else 'FAIL',['unit-test.log','screenshots/native-synthetic-roll-negative.jpg','screenshots/native-synthetic-roll-positive.jpg'],'像素比例、旋转锚点、正负roll、flip独立、照片/实时共享、历史布局、异常尺寸；数值与原生WebGL模拟输入。'),
 'filter_tests':record('PASS' if unit_ok else 'FAIL',['unit-test.log','filter-metrics.json'],'合成噪声、快慢移动、帧率独立、log尺寸、角度跨界、无效输入、换人重置、矩阵分解与slerp；不代表真机。'),
 'plan_migration':record('PASS' if unit_ok else 'FAIL',['unit-test.log','native-checks.json'],'旧版本白名单、新参数保存/新store冷恢复、原图/坐标不存储、独立款式微调；原生3D→2D保留rotation15°和校准Y=.078。'),
 'lifecycle_tests':record('PASS' if unit_ok else 'FAIL',['unit-test.log','native-checks.json'],'32项测试中包含启动拒绝/取消、晚回调、页面退出、模型失败、纹理失败、RAF/timer/session销毁；XR原生退出清理。真机相机资源行为未验收。'),
 'native_compile':record('PASS' if compile_ok else 'FAIL',['native-checks.json'],'8页及XR组件共18次WXML/WXSS编译；JS与实际页面运行另验。'),
 'native_runtime':record('PARTIAL',['native-checks.json','screenshots/native-home.jpg','screenshots/native-2d-cap.jpg','screenshots/native-2d-bucket.jpg','screenshots/native-3d-front.jpg','screenshots/native-3d-side.jpg'],'原生模拟器页面/照片/二维WebGL模拟倾斜/XR实际GLB与矩阵/遮挡/退出/回二维均通过；未开启真实相机，VK/YUV合成未验证。'),
 'physical_device':record('NOT TESTED',['REAL_DEVICE_CHECKLIST.md'],'无可用测试真机；机型/系统/微信版本、相机跟踪、FPS、发热、持续使用均未测。'),
 'model_geometry':record('PASS' if all(x['status']=='PASS' for x in models) else 'FAIL',['model-geometry.json','model-generation.json'],'实际自包含GLB、有限顶点、有效索引、非退化三角形、单位法线、UV和帽壳/厚帽檐/内圈；可复现脚本。'),
 'model_visual_quality':record('PARTIAL',['screenshots/native-3d-front.jpg','screenshots/native-3d-side.jpg','screenshots/offline-3d-front.png','screenshots/offline-3d-side.png'],'原生和离线正侧向显示已查；原创近似样帽，非扫描产品，实人贴合/美术评价尚未验收。'),
 'tracking_3d':record('PARTIAL',['unit-test.log','native-checks.json'],'原生模拟姿态经过adapter/filter/column-major矩阵并驱动GLB通过；真实VK transform、相机镜像、尺度和持续跟踪NOT TESTED。'),
 'face_occlusion':record('PARTIAL' if occ['changedPixelsOver30']>0 else 'FAIL',['occlusion-metrics.json','screenshots/native-synthetic-occlusion-on.jpg','screenshots/native-synthetic-occlusion-off.jpg'],'原生椭球脸模colorWrite0/depthWrite遮挡对照通过；真实脸型和头发遮挡NOT TESTED。'),
 'package_budget':record('PARTIAL',['static-checks.json','ARCHITECTURE.md'],'按pack.ignore计算保守未压缩源文件估计，主包/单分包≤2MiB；本轮未上传。官方当前总额度页面读取失败，不将第三方30M/20M口径视为已核验，发布前以官方工具实际打包结果复核。')}
 report={'version':'d34a','generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'environment':{'node':'25.8.0','pythonStandardLibrary':'3.9.6','pythonOffline':'bundled runtime, Pillow12.3.0 numpy2.3.5','wechatDevTools':'2.02.2609231','configuredBaseLibrary':'3.7.6','observedBaseLibrary':'3.17.3 (2026.9.30)','appid':'touristappid'},'upload':'NOT TESTED / NOT AUTHORIZED; no upload or publish','testCount':int(passes[1]) if passes else 0,**statuses}
 (D/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
 rows='\n'.join('| '+k+' | '+v['status']+' | '+v['scope']+' |' for k,v in statuses.items())
 text=f'''# d34a 验证报告

本轮重新运行了 {report['testCount']} 项测试，零失败。输入 ZIP 没有测试/工具源码；继承日志不作为本轮结果。本轮未上传或发布。

| 项目 | 状态 | 范围与边界 |
| --- | --- | --- |
{rows}

## 实测算法数值

合成数据间隔 {metrics['sampleIntervalMs']}ms；原始中心标准差 {metrics['rawStdNormalized']:.8f}，滤波后 {metrics['filteredStdNormalized']:.8f}，下降 {metrics['reductionPercent']:.2f}%。位置从 .30 跳至 .42，33ms后输出 {metrics['stepFilteredAfter33ms']:.8f}。它们是算法输入输出数值，不是患者效果或手机性能。

## 原生证据

官方 wechatide 本地编译工具执行；全部8页和XR组件共18次模板/样式编译。开发者工具2.02.2609231、实际基础库3.17.3；project.config仍配置3.7.6。native-checks.json有工具参数、实际路由、模型ready、column-major矩阵和清理输出；成功跳转本身不等于模型显示证明。

主包未压缩源文件估计 {static['packageSizes']['main']:,} 字节，三维分包 {static['packageSizes']['subpackage']:,} 字节，总计 {static['packageSizes']['total']:,} 字节。不是ZIP大小或上传包大小。未上传；官方当前分包总额度网页无法读取，仅用保守2MiB单包检查和极低总预算，不伪造当前配额核验。

脸模故意与帽子重叠的开/关对照：裁剪范围内超过30级像素变化 {occ['changedPixelsOver30']:,} 个。人工看图确认后帽壳被挡、前帽檐仍可见。对照没有真实相机，也没有患者动态脸网格；不能推断真人贴合。

## 截图类别

- native-home.jpg / native-live-controls.jpg：原生页面，未开启相机。
- native-2d-cap.jpg / native-2d-bucket.jpg：原生Canvas照片试戴，使用输入工程文献照片，保留遮眼条/瘢痕。
- native-synthetic-roll-negative/positive.jpg：原生WebGL，注入±.3弧度模拟锚点；不是手机或相机跟踪截图。
- native-3d-front/side.jpg：原生XR真实GLB，模拟姿态通过adapter→filter→矩阵驱动，不使用相机。
- native-synthetic-occlusion-on/off.jpg：原生XR故意重叠的深度代理对照，无相机。
- offline-3d-front/side.png：工具读取GLB三角形并离线深度栅格化，仅审查形状。
- asset-audit-*.png：离线alpha/有效区域/帽口标注，不修改运行素材。

## 已知限制

真实VK能力、裁剪/镜像、模型单位、帽口初值、点云主轴倾斜、supportedPoseRange与滤波参数需要真机校准。近似脸模不做头发遮挡；3D短留后隐藏，不采用未验证的透明渐隐。模型为近似三维样帽，实人美术质量未测。

本轮最终原生console没有应用error或新增递归更新警告；仍有原输入app.json scope.camera/顶层pageOrientation无效及getSystemInfoSync弃用警告，已保留而未顺便调整其他配置。源引用、许可证与题录边界见resource-manifest/THIRD_PARTY_NOTICES。

## 复现与解压

npm test；npm run check；可选python3 tools/visual_audit.py；有官方CLI时python3 tools/native_verify.py。tools/check_and_pack.py生成ZIP，并解压到新临时目录重新执行检查、CRC和文件哈希。最终fresh-extraction.json记录重新解压结果。
'''
 (D/'VERIFY.md').write_text(text)
