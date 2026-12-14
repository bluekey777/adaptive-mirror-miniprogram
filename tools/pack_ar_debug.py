#!/usr/bin/env python3
"""D37 verification, private-file exclusion, fresh npm install/test, SHA/CRC audit."""
import pathlib,subprocess,json,hashlib,zipfile,tempfile,argparse,os
R=pathlib.Path(__file__).resolve().parents[1];D=R/'docs/ar-debug'
ARCHIVE_ROOT='scar-mirror-complete-fe1-home'
def run(root,cmd,name):
 p=subprocess.run(cmd,cwd=root,text=True,capture_output=True,timeout=180)
 out=root/'docs/ar-debug'/name;out.parent.mkdir(parents=True,exist_ok=True);out.write_text(p.stdout+p.stderr)
 if p.returncode:raise RuntimeError(name+' failed; see '+str(out))
 return {'command':cmd,'exitCode':p.returncode}
def run_checks(root,fresh=False):
 checks=[]
 if fresh:checks.append(run(root,['npm','ci','--prefix','server','--no-audit','--no-fund'],'fresh-npm-ci.log'))
 for cmd,name in [(['npm','test'],'unit-tests.log'),(['npm','run','check'],'static-check.log'),(['npm','test','--prefix','server'],'server-tests.log'),(['node','tools/verify_ar_debug_pixels.cjs'],'pixel-audit.log')]:checks.append(run(root,cmd,name))
 return checks
def files():
 out=[]
 for p in R.rglob('*'):
  if not p.is_file():continue
  rel=p.relative_to(R)
  if any(x in rel.parts for x in ['.git','node_modules','__pycache__','.venv','.pytest_cache','tmp']):continue
  if p.name in ['.DS_Store','project.private.config.json','packing-console.json']:continue
  if p.name.startswith('.env') and p.name!='.env.example':continue
  if p.suffix.lower() in ['.zip','.pyc','.pem','.key','.p12','.pfx']:continue
  # Keep the frozen original literature image, but do not redistribute extra
  # D37 QA screenshot copies of it. The local visual checks remain documented.
  if str(rel).startswith('docs/d37/trial') and p.suffix.lower() in ['.png','.jpg','.jpeg']:continue
  out.append(p)
 return sorted(out)
def private_audit():
 needles=[]
 for key in ['PERFECTCORP_API_KEY','TYPESAFE_API_KEY']:
  value=os.environ.get(key)
  if value:needles.append(value.encode())
 # Existing authorized JEV configuration is read only for an exact-key exclusion check;
 # contents, hash, length and path are never copied to the report or ZIP.
 credential=pathlib.Path.home()/'.config/scar-mirror/typesafe-api-key.txt'
 if credential.exists():
  value=credential.read_bytes().strip()
  if value:needles.append(value)
 for p in files():
  b=p.read_bytes()
  if any(n in b for n in needles):raise RuntimeError('Secret found in delivery file: '+str(p.relative_to(R)))
 return {'exactConfiguredKeyScan':'PASS','envFilesExcluded':True,'nodeModulesExcluded':True,'privateProjectConfigExcluded':True,'certificateKeyFilesExcluded':True}
def manifest():
 j={str(p.relative_to(R)):hashlib.sha256(p.read_bytes()).hexdigest() for p in files() if p.name!='DELIVERY-MANIFEST.json'}
 (R/'DELIVERY-MANIFEST.json').write_text(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
def write_zip(output):
 with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
  for p in files():z.write(p,ARCHIVE_ROOT+'/'+str(p.relative_to(R)))
def validate(zpath,run_fresh_tests=False):
 with zipfile.ZipFile(zpath) as z:
  if z.testzip():raise RuntimeError('ZIP CRC failure')
  names=z.namelist()
  if any('/node_modules/' in n or n.endswith('/.env') or '/.git/' in n for n in names):raise RuntimeError('Private/dependency directory included')
  expected=json.loads(z.read(ARCHIVE_ROOT+'/DELIVERY-MANIFEST.json'))
  for name,sha in expected.items():
   if hashlib.sha256(z.read(ARCHIVE_ROOT+'/'+name)).hexdigest()!=sha:raise RuntimeError('SHA mismatch: '+name)
  checks=[]
  if run_fresh_tests:
   with tempfile.TemporaryDirectory(prefix='scar-d37-clean-') as tmp:
    z.extractall(tmp);fresh=pathlib.Path(tmp)/ARCHIVE_ROOT;checks=run_checks(fresh,True)
    for log in ['fresh-npm-ci.log','unit-tests.log','static-check.log','server-tests.log','pixel-audit.log']:
     (D/('delivered-'+log)).write_bytes((fresh/'docs/ar-debug'/log).read_bytes())
  return {'status':'PASS','checks':checks,'zipCRC':'PASS','fileSHA256':'PASS','checkedFileCount':len(expected),'freshExtraction':run_fresh_tests,'privateFilesExcluded':True}
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--output',required=True,type=pathlib.Path);args=a.parse_args();output=args.output.resolve()
 if output.is_relative_to(R):raise RuntimeError('Put the delivery ZIP outside the source tree')
 output.parent.mkdir(parents=True,exist_ok=True);run_checks(R);privacy=private_audit();(D/'secret-scan.json').write_text(json.dumps(privacy,indent=2)+'\n');manifest();write_zip(output)
 result=validate(output,True);(D/'fresh-extraction.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
 # Only evidence/docs changed after the fresh source checks, so regenerate the manifest
 # and final archive, then verify every final byte instead of repeating unchanged tests.
 manifest();write_zip(output);final=validate(output)
 print(json.dumps({'zip':str(output),'bytes':output.stat().st_size,'sha256':hashlib.sha256(output.read_bytes()).hexdigest(),'freshChecks':result,'finalCRCAndSHA':final,'privateAudit':privacy},ensure_ascii=False,indent=2))
