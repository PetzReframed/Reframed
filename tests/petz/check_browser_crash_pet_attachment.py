"""Prepared real capture-helper PNG/ZIP -> HTTP -> atomic bundle integration; no native game."""
import argparse,base64,hashlib,io,json,subprocess,sys,tempfile,threading,time,traceback,zipfile
from pathlib import Path
from types import SimpleNamespace
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import PetzHTTPServer,handler_for

def child(args):
 paths=[*(p for p in ROOT.joinpath('web').rglob('*') if p.is_file() and p.suffix in ('.js','.wasm','.json')),*ROOT.joinpath('server').rglob('*.py'),ROOT/'tests/petz/browser-file-library.test.js',ROOT/'tests/petz/test-pets.js',Path(__file__).resolve()]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
 proof={'before':pins()};result={'status':'running'}
 try:
  with tempfile.TemporaryDirectory(prefix='petz-attachment-http-') as temporary:
   directory=Path(temporary)/'reports';config=CrashReportConfig(enabled=True,directory=directory)
   base=handler_for(SimpleNamespace(breeds={},scenes={}),runtime_config={},crash_report_config=config)
   class Handler(base):
    def log_message(self,*args):pass
    def do_GET(self):
     if self.path=='/__fixture':return self.send_data(200,b'<!doctype html><body><div id="capture" style="width:64px;height:32px"><canvas width="64" height="32"></canvas></div>','text/html')
     if self.path=='/test-pet.js':return self.send_data(200,(ROOT/'tests/petz/browser-file-library.test.js').read_bytes(),'text/javascript')
     if self.path=='/test-pets.js':return self.send_data(200,(ROOT/'tests/petz/test-pets.js').read_bytes(),'text/javascript')  # the fixture's import of the test pets' names
     return super().do_GET()
   server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
   try:
    with sync_playwright() as p:
     browser=p.chromium.launch(channel='msedge',headless=True)
     try:
      page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{server.server_port}/__fixture')
      data=page.evaluate(r"""async()=>{
       const configuration=(await(await fetch('/api/runtime-config')).json()).crashReports;
       const {petFixture}=await import('/test-pet.js'),{openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js');
       const bytes=petFixture(),store=await openBrowserNativePetStorage();let before,budgetRejected=false,lockReleased=false,budgetCounts=0,budgetBytes=0;
       try{
        await store.commit({name:'Fixture.pet',bytes,stat:{ctime:1,mtime:2},expectedId:null});
        before=(await store.loadFiles()).map(row=>({...row,bytes:Array.from(row.bytes)}));
        try{await store.loadFiles({budget:{count(){budgetCounts++;},reserve(size){budgetBytes+=size;if(size>bytes.length-1)throw Error('Expected too-small PET read budget');}}});}catch(error){if(error.message!=='Expected too-small PET read budget')throw error;budgetRejected=true;}
        if(!budgetRejected||budgetCounts!==1||budgetBytes!==bytes.length)throw Error('Real PET budget did not reject at stored Blob size');
        const peer=await openBrowserNativePetStorage();let timer;
        try{await Promise.race([peer.commit({name:'Fixture.pet',bytes,stat:before[0].stat,expectedId:before[0].id}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Budget rejection retained read lock')),3000);})]);lockReleased=true;}finally{clearTimeout(timer);peer.close();}
        if(JSON.stringify((await store.loadFiles()).map(row=>({...row,bytes:Array.from(row.bytes)})))!==JSON.stringify(before))throw Error('Same-head writer changed committed fixture');
       }finally{store.close();}
       const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');ctx.fillStyle='#ab2040';ctx.fillRect(0,0,64,32);
       const {createBrowserCrashAttachments}=await import('/petz/browser-crash-attachments.js'),helper=createBrowserCrashAttachments({document,configuration});
       const capture=helper.capture(document.getElementById('capture'));if(!capture.available)throw Error(capture.error);
       const attachments=await helper.prepare({screenshot:true,savedData:true});helper.dispose();
       const payload={code:'RF-1234ABCD',report:'Petz 5 Reframed error report\nCode: RF-1234ABCD\nError: attachment integration',attachments};
       const response=await fetch('/api/crash-reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer'}),body=await response.json();
       const reopened=await openBrowserNativePetStorage();let after;try{after=(await reopened.loadFiles()).map(row=>({...row,bytes:Array.from(row.bytes)}));}finally{reopened.close();}
       if(JSON.stringify(after)!==JSON.stringify(before))throw Error('Crash export changed durable PET head or bytes');
       return{status:response.status,body,capture,attachments,configuration,before,after,budgetRejected,lockReleased,budgetCounts,budgetBytes};
      }""")
      assert data['status']==201,data;receipt=data['body']['id'];bundle=directory/receipt
      for key,suffix in [('screenshot','.png'),('savedData','.zip')]:
       expected=base64.b64decode(data['attachments'][key]);assert (bundle/(receipt+suffix)).read_bytes()==expected
       result[key]={'bytes':len(expected),'sha256':hashlib.sha256(expected).hexdigest()}
      assert data['before']==data['after'] and len(data['before'])==1
      pet=data['before'][0];pet_bytes=bytes(pet['bytes']);assert hashlib.sha256(pet_bytes).hexdigest()==pet['id']
      zipped=base64.b64decode(data['attachments']['savedData'])
      with zipfile.ZipFile(io.BytesIO(zipped)) as archive:
       assert set(archive.namelist())=={'backup.json','Pets/Fixture.pet'},archive.namelist()
       assert archive.read('Pets/Fixture.pet')==pet_bytes
       manifest=json.loads(archive.read('backup.json'))
       assert manifest['format']=='petz-player-backup' and manifest['version']==1
       assert manifest['pets']==[{'id':pet['id'],'path':'Adopted Petz\\Fixture.pet','size':len(pet_bytes),'ctime':1,'mtime':2}],manifest
       assert manifest['playscenes']==[] and manifest['photos']==[] and manifest['uploads']==[]
      assert data['budgetRejected'] and data['lockReleased'] and data['budgetCounts']==1 and data['budgetBytes']==len(pet_bytes)
      result.update(scope='synthetic committed PET storage only; no native game or active-pet recovery',pet={'id':pet['id'],'bytes':len(pet_bytes),'exactZipMember':True,'unchangedHead':True},budget={'rejected':True,'subsequentWriterCompleted':True,'count':1,'bytes':data['budgetBytes']})
      assert {p.suffix for p in bundle.iterdir()}=={'.log','.png','.zip'}
      assert not list(directory.glob('.pending-*'));assert not errors,errors
      result.update(status='passed',receipt=receipt,capture=data['capture'],configuration=data['configuration'],errors=errors)
      for file in bundle.iterdir():(args.out/file.name).write_bytes(file.read_bytes())
     finally:browser.close()
   finally:server.shutdown();server.server_close()
 except BaseException as error:result.update(status='failed',error=repr(error),traceback=traceback.format_exc())
 finally:
  proof['after']=pins();proof['changed']=[p for p,h in proof['before'].items() if proof['after'].get(p)!=h]
  (args.out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8');(args.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
 return 0 if result['status']=='passed' and not proof['changed'] else 1

if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--out',type=Path,required=True);parser.add_argument('--child',action='store_true');args=parser.parse_args();args.out=args.out.resolve()
 if args.child:raise SystemExit(child(args))
 args.out.mkdir(parents=True,exist_ok=False);(args.out/'checker.py').write_bytes(Path(__file__).read_bytes());began=time.monotonic();timeout=False
 with (args.out/'stdout.log').open('xb') as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(args.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (args.out/'process.json').write_text(json.dumps({'pid':proc.pid,'timeoutSeconds':90}))
  try:code=proc.wait(timeout=90)
  except subprocess.TimeoutExpired:timeout=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (args.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timeout,'seconds':time.monotonic()-began}));raise SystemExit(124 if timeout else code)
