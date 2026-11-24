"""Controlled original Dirt factory + live Pet reference teardown; NOT digging acceptance."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,threading,subprocess
from tests.petz.check_browser_native_scene_soak import Session,build_session_pets
from tests.petz.check_browser_native_back_yard_selected_hole import debug
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from playwright.sync_api import sync_playwright

CREATE=r'''async(R,C,G,id)=>{
 const {world:w,heap:h,manager:m}=R.owners,a=w.global66a820;
 const {isNativeBackYardAreaTable}=await import('/petz/native-back-yard-construction.js');
 const {createNativeSpriteDirt,isNativeDirtTable}=await import('/petz/native-sprite-dirt.js');
 const {createNativeReferenceLink}=await import('/petz/native-reference-link.js');
 const {NATIVE_PET_CONSTRUCTION_VTABLES:T}=await import('/petz/native-pet-construction.js');
 const {createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js');
 if(!R.debugOptions.status().paused||!isNativeBackYardAreaTable(a.field0))throw Error('Paused Back Yard required');
 const pet=m.actors.slice(0,m.actorCount).find(p=>p&&(p.execution.field3694&65535)===id&&p.execution.field3b64===a);
 if(!pet)throw Error('Selected live pet absent');
 const ref=pet.execution.field4ac0;
 if(ref.field0!==T.reference4ac0)throw Error('Original Dirt reference table required');
 if(ref.fieldc!==null&&ref.fieldc!==0)throw Error('Existing Dirt reference: do not replace');
 const before=h.diagnostics(),raw=h.registerStackStorage(new Uint8Array(8)),point=createNativeHeapRecordViews(h,raw).record(0,8);let dirt;
 try{point.field0=150;point.field4=400;dirt=createNativeSpriteDirt(w).getDirtHere(a,point);}finally{h.releaseStackStorage(raw);}
 if(!dirt||!isNativeDirtTable(dirt.execution.field0))throw Error('Canonical Dirt factory result required');
 createNativeReferenceLink(w).assign(ref,dirt);
 const s=dirt.execution,head=s.field3ca8,ring=[];for(let p=head.field4;p!==head;p=p.field4){if(ring.length>100)throw Error('Reference ring cycle');ring.push(h.token(p));}
 if(ref.fieldc!==dirt||!ring.includes(h.token(ref))||s.field3b64!==a||!m.actors.slice(0,m.actorCount).includes(dirt))throw Error('Dirt must be live, Area owned and linked');
 return {tick:R.snapshot().tick,petId:id,petToken:h.token(pet),dirtToken:h.token(dirt),dirtId:s.field3694&65535,canonical:true,areaOwned:true,registered:true,referenceAddress:ref.field0.address,referenceToken:h.token(ref),targetToken:h.token(ref.fieldc),ring,rect:[s.field140,s.field144,s.field148,s.field14c],beforeHeap:before,afterHeap:h.diagnostics(),stack:h.stackDiagnostics()};
}'''

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',required=True);p.add_argument('--child',action='store_true');args=p.parse_args()
 if not args.child:
  # The dog is built here, before the watched child starts, so the build does not use the child's time.
  (ROOT/args.out).mkdir(parents=True,exist_ok=False);build_session_pets(['maleDog'],ROOT/args.out/'pets')
  child=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',args.runtime,'--out',args.out])
  try:code=child.wait(timeout=300)
  except subprocess.TimeoutExpired:
   subprocess.run(['taskkill','/PID',str(child.pid),'/T','/F'],check=False);raise
  raise SystemExit(code)
 out=ROOT/args.out;out.mkdir(parents=True,exist_ok=True)
 pet=build_session_pets(['maleDog'],out/'pets',reuse=True)[0]['file'] # the male dog the parent process built for the run
 files=list((ROOT/'web').rglob('*.js'))+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))+[Path(__file__),pet]
 hashes=lambda:{str(x):hashlib.sha256(x.read_bytes()).hexdigest() for x in files}
 proof={'before':hashes()};e={'status':'running','runtime':args.runtime,'scope':__doc__};session=None;closed=False
 def save():
  (out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf-8')
  (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
 def stage(name):e['stage']=name;save();print(json.dumps({'stage':name}),flush=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    stage('startup');session=Session(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,[pet.name],lambda x:print(x,flush=True))
    e['observedRuntime']=session.runtime;assert session.runtime==args.runtime,e
    session.admit_all(1);session.rest();session.go('Back Yard');session.rest();debug(session,'Pause')
    selected=[x for x in session.state()['pets'] if x['adopted'] and x['inCurrentArea']];assert len(selected)==1,selected
    e['linked']=native(session.page,CREATE,selected[0]['id']);assert e['linked']['referenceAddress']==0x5b9c78 and e['linked']['stack']['frames']==0,e['linked'];stage('original-dirt-linked')
    session.page.screenshot(path=str(out/'linked-dirt.png'))
    e['preClose']=native(session.page,'''(R,C,G,prior)=>{const {world:w,heap:h,manager:m}=R.owners,p=m.actors.slice(0,m.actorCount).find(p=>p&&h.token(p)===prior.petToken),d=p?.execution.field4ac0.fieldc;return{paused:R.debugOptions.status().paused,tick:R.snapshot().tick,targetToken:d?h.token(d):0,areaOwned:!!d&&d.execution.field3b64===w.global66a820,registered:!!d&&m.actors.slice(0,m.actorCount).includes(d)};}''',e['linked'])
    assert e['preClose']=={'paused':True,'tick':e['linked']['tick'],'targetToken':e['linked']['dirtToken'],'areaOwned':True,'registered':True},e['preClose'];stage('live-link-at-close')
    e['closed']=close_game(session.page,session.poll);closed=True;assert not session.errors,session.errors
    e['status']='passed';stage('strict-close-passed')
   except Exception as error:
    e['status']='failed';e['error']=str(error)
    if session:
     e['pageErrors']=session.errors
     try:e['failureSession']=session.page.evaluate('()=>entryModule.applicationSession.snapshot()')
     except Exception as capture:e['captureError']=str(capture)
     if not closed:
      try:e['closeAfterFailure']=close_game(session.page,session.poll)
      except Exception as cleanup:e['closeError']=str(cleanup)
    save();raise
   finally:
    if session:session.close()
    browser.close()
 finally:
  server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v];save()
 assert not proof['changedSource'],proof['changedSource']
if __name__=='__main__':main()
