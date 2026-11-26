"""Controlled application WM_COMMAND 28000 opens the real saved-pet profile.

This deliberately posts a native message; it does not claim a public menu
producer. Case species-icon request 14 and profile-owned Family Tree commands
have separate coverage. Each runtime uses a fresh browser storage profile.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start,finish_page,pins
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.native_application_context import native,application_worker
from tests.petz.built_pets import names, pet_files, pet_id

STATE="""R=>{const{world,heap}=R.owners;return{rows:world.global66aa04,ids:Array.from({length:world.global66aa04},(_,i)=>{const b=heap.bytes(world.global66aa00,i*0x430,2);return b[0]|b[1]<<8;}),modal:world.getShlGlobals().field550,stack:heap.stackDiagnostics()};}"""
POST="""(R,C,G,id)=>{const{world,messages}=R.owners;return messages.hostServices.postMessageA(world.getShlGlobals().field540,0x111,id,0);}"""

def run(browser,origin,args):
 result={'status':'running','runtime':args.runtime,'scope':__doc__};context=browser.new_context(viewport={'width':1200,'height':900});page=None;poll=None
 def save(): (args.out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 try:
  page,errors,poll,tick=activated_start(context,origin,args.runtime)
  assert ('worker' if application_worker(page) else 'main')==args.runtime
  pet=pet_files('maleCat')['maleCat'];result['petSha256']=hashlib.sha256(pet.read_bytes()).hexdigest()
  page.locator('input[type=file][accept=".pet"]').set_input_files(str(pet))
  page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
  result['importClose']=close_game(page,poll);strict_close(result['importClose']);page.close();page=None
  page,errors,poll,tick=activated_start(context,origin,args.runtime)
  result['before']=native(page,STATE);assert result['before']['rows']==1 and result['before']['ids']==[pet_id(pet_files('maleCat')['maleCat'])],result
  # Out-of-roster remains handled without opening anything or holding a frame.
  native(page,POST,28001);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+5)
  assert not page.locator('[data-native-dialog-id="183"]').count()
  result['outOfRoster']=native(page,STATE);assert result['outOfRoster']['modal']==0 and result['outOfRoster']['stack']=={'frames':0,'bytes':0}
  native(page,POST,28000)
  dialog=page.locator('[data-native-dialog-id="183"]');dialog.wait_for(state='visible',timeout=60000)
  name=dialog.locator('[data-native-control-id="1183"]');name.wait_for()
  poll(("()=>document.querySelector('[data-native-dialog-id=\"183\"] [data-native-control-id=\"1183\"]')?.textContent==='"+names()['maleCat']+" the B+W Shorthair'"))
  result['profile']={'title':dialog.get_attribute('aria-label'),'name':name.inner_text(),'native':native(page,STATE)}
  assert result['profile']['title']=='Petz Profile' and result['profile']['native']['modal']==1,result
  page.screenshot(path=str(args.out/'profile.png'));save()
  dialog.locator('[data-native-control-id="2"]').click();dialog.wait_for(state='detached',timeout=60000)
  poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20)
  result['after']=native(page,STATE);assert result['after']['modal']==0 and result['after']['stack']=={'frames':0,'bytes':0},result
  assert not errors,errors
  result['status']='passed'
 except BaseException as error:
  result.update(status='failed',error=repr(error),traceback=traceback.format_exc())
  if page:
   try:page.screenshot(path=str(args.out/'failure.png'))
   except Exception:pass
  raise
 finally:
  if page and poll:finish_page(page,poll,result,args.out)
  context.close();save()
 return result

def child(args):
 proof={'before':pins(pet_files('maleCat')['maleCat'])};result=None;server=None;failed=False
 (args.out/'checker.py').write_bytes(Path(__file__).read_bytes())
 try:
  base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
  class Handler(base):
   def log_message(self,*args):pass
  server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:result=run(browser,f'http://127.0.0.1:{server.server_port}',args)
   finally:browser.close()
 except BaseException:
  failed=True;(args.out/'primary-error.txt').write_text(traceback.format_exc(),encoding='utf-8')
 finally:
  if server:server.shutdown();server.server_close()
  proof['after']=pins(pet_files('maleCat')['maleCat']);proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v]
  (args.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
 return 0 if not failed and result and result['status']=='passed' and not proof['changedSource'] else 1

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');args=p.parse_args();args.out=args.out.resolve()
 if args.child:return child(args)
 args.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(args.out/'run.log').open('wb')as log:
  process=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(args.out),'--runtime',args.runtime],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (args.out/'process.json').write_text(json.dumps({'pid':process.pid,'watchdogSeconds':300}))
  try:code=process.wait(timeout=300)
  except subprocess.TimeoutExpired:
   timed=True;subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],capture_output=True);code=process.wait(timeout=30)
 (args.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}))
 return code

if __name__=='__main__':raise SystemExit(main())
