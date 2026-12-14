"""Read-only geometry measurements of licensed assets; never creates/edits meshes."""
from pathlib import Path
import json,struct,hashlib
R=Path(__file__).resolve().parents[1];D=R/'docs/d37r1'
def bounds(points):return {'min':[min(v[i] for v in points) for i in range(3)],'max':[max(v[i] for v in points) for i in range(3)]}
def jspts(file):
 j=json.loads(file.read_text());p=j['data']['attributes']['position']['array'];return list(zip(*[iter(p)]*3)),j['data']['index']['array']
head,idx=jspts(D/'sources/jeeliz-head.json');frame,_=jspts(R/'docs/d37/sources/jeeliz-frame.json')
g=json.loads((R/'miniprogram/packageTryonModels/assets/fishermans_hat.gltf').read_text());a=g['accessors'][0];v=g['bufferViews'][a['bufferView']];b=(R/'miniprogram/packageTryonModels/assets/fishermans_hat.bin').read_bytes();hat=[struct.unpack_from('<fff',b,v.get('byteOffset',0)+12*i) for i in range(a['count'])]
sections=[]
for y in [-.005,.005,.015,.06]:
 ps=[p for p in hat if abs(p[1]-y)<.003];sections.append({'y':y,'count':len(ps),'bounds':bounds(ps)})
report={'head':{'bounds':bounds(head),'vertices':len(head),'triangles':len(idx)//3,'note':'Existing asset includes neck; scope clipping is needed. Full cranium adequacy also inspected visually.'},'hat':{'bounds':bounds(hat),'sections':sections,'authorDoubleSided':g['materials'][0].get('doubleSided'),'mouthReference':[0,.005,0],'note':'Measured narrow crown ring at y=.005 vs broad brim at y=-.005. Ring reference is asset measurement, not wearer head detection.'},'jeelizBridgeRegion':bounds([p for p in frame if abs(p[0])<10 and p[2]>0]),'d37ReferenceMismatch':{'bridgeReference':[0,.89,.045],'jeelizOldFrameCenter':[0,.48+44.8*.0083,.60+19*.0083],'hatOldMouth':[0,1.32+.005*8.2,0],'hatNewSupportReference':[0,1.22,-1.04],'status':'calibration/reference discrepancies verified numerically; screenshot pixel fit remains inferred, requires phone confirmation'}}
(D/'geometry-audit.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
