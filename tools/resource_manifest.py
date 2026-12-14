#!/usr/bin/env python3
"""Audit current resources against original d33a ZIP, preserve inherited provenance.
Usage: python3 tools/resource_manifest.py --input /absolute/d33a.zip
Source examples have already been pinned and copied into docs/d34a/references.
"""
import pathlib,json,zipfile,hashlib,argparse
R=pathlib.Path(__file__).resolve().parents[1];D=R/'docs/d34a'
sha=lambda b:hashlib.sha256(b).hexdigest()
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--input',required=True,type=pathlib.Path);args=a.parse_args()
 with zipfile.ZipFile(args.input) as z:original={p.split('/',1)[1]:z.read(p) for p in z.namelist() if '/' in p and not p.endswith('/')}
 resources=[]
 for p in sorted((R/'miniprogram').rglob('*')):
  if not p.is_file() or p.suffix not in ['.png','.jpg','.jpeg','.svg','.glb','.webp']:continue
  name=str(p.relative_to(R));b=p.read_bytes();generated=p.suffix=='.glb'
  resources.append({'file':name,'source':'tools/generate_hat_model.py; original procedural mesh' if generated else 'inherited from user-supplied d33a ZIP','author':'Scar Mirror project, original procedural generation' if generated else 'inherited; author not supplied in input','license':'CC0-1.0 (new original sample model only)' if generated else 'not supplied/independently verified; original authorization unchanged','sourceURL':None,'referenceCommitSHA':None,'processing':'closed-thickness curved brim, outer/inner shell, band, panel seams; no external images' if generated and 'baseball' in p.name else 'procedural ellipsoid approximate face proxy; no patient geometry' if generated else 'original bytes retained; no color-threshold deletion','version':'baseball-cap-v1' if generated and 'baseball' in p.name else 'ellipsoid-canonical-face-2' if generated and 'canonical' in p.name else 'ellipsoid-face-1' if generated else 'hat-frontal-1 configuration / original frontal-v2 pixels' if 'frontal-v2' in p.name else 'inherited d33a','bytes':len(b),'sha256':sha(b),'unchangedFromD33a':name in original and sha(original[name])==sha(b)})
 refs=json.loads((D/'references/source-index.json').read_text())
 for entry in refs:
  p=R/entry['file'];entry=dict(entry,bytes=p.stat().st_size,sha256=sha(p.read_bytes()));resources.append(entry)
 changes=[]
 for name,b in original.items():
  p=R/name
  if not p.exists():changes.append({'file':name,'change':'moved or removed','originalSHA256':sha(b)})
  elif p.read_bytes()!=b:changes.append({'file':name,'change':'modified','originalSHA256':sha(b),'currentSHA256':sha(p.read_bytes())})
 added=[str(p.relative_to(R)) for p in R.rglob('*') if p.is_file() and str(p.relative_to(R)) not in original and '__pycache__' not in str(p)]
 (D/'resource-manifest.json').write_text(json.dumps({'inputZIP':args.input.name,'inputSHA256':sha(args.input.read_bytes()),'resources':resources,'notes':['Published patient-photo attribution is inherited; public availability alone does not verify reuse license.','No original patient-photo pixels, scars or privacy bar have been retouched.','Runtime has no new cloud/model calls; reference URLs are documentation only.']},ensure_ascii=False,indent=2)+'\n')
 (D/'source-audit.json').write_text(json.dumps({'input':args.input.name,'inputSHA256':sha(args.input.read_bytes()),'inputFileCount':len(original),'inputHadTests':any(n.startswith('tests/') for n in original),'inputHadTools':any(n.startswith('tools/') for n in original),'changed':changes,'added':sorted(added),'allOriginalAssetBytesPreserved':all((R/n).exists() and (R/n).read_bytes()==b for n,b in original.items() if n.startswith('miniprogram/assets/'))},ensure_ascii=False,indent=2)+'\n')
