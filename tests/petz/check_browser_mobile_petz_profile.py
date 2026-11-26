"""Running native Profile with touch, reflow, same-pet refresh and Cancel.
Opening posts a controlled application WM_COMMAND; the Profile buttons use real
touch input. Chromium emulation does not establish physical-phone behavior.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,threading,time,subprocess,traceback
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.built_pets import names, pet_files, pet_id
from tests.petz.check_browser_native_salon_towel import activated_start,finish_page,pins
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.check_browser_application_profile_command import STATE,POST
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_petz_profile import LIVE_COMMENT

def run(browser,origin,args):
 result={'status':'running','runtime':args.runtime,'scope':__doc__};context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);page=None;poll=None
 def save(stage):result['stage']=stage;(args.out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 try:
  page,errors,poll,tick=activated_start(context,origin,args.runtime);save('started')
  assert ('worker'if application_worker(page)else'main')==args.runtime
  page.locator('input[type=file][accept=".pet"]').set_input_files(str(pet_files('maleCat')['maleCat']))
  page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
  result['importClose']=close_game(page,poll);strict_close(result['importClose']);page.close();page=None
  page,errors,poll,tick=activated_start(context,origin,args.runtime);result['commentBefore']=native(page,LIVE_COMMENT,pet_id(pet_files('maleCat')['maleCat']))
  page.evaluate("()=>{window.profileTouches=[];addEventListener('pointerdown',e=>{if(e.pointerType==='touch')profileTouches.push(e.isTrusted)},true);}")
  native(page,POST,28000);dialog=page.locator('[data-native-dialog-id="183"]');dialog.wait_for(state='visible',timeout=60000)
  poll(("()=>document.querySelector('[data-native-control-id=\"1183\"]')?.textContent==='"+names()['maleCat']+" the B+W Shorthair'"))
  page.wait_for_timeout(150)
  def measure(label):
   v=dialog.evaluate("""d=>{const e=d.querySelector('[data-native-control-id="1184"]'),b=d.querySelector('[data-native-control-id="2"]'),r=d.getBoundingClientRect();return{box:{left:r.left,top:r.top,right:r.right,bottom:r.bottom},font:parseFloat(getComputedStyle(e).fontSize)*e.getBoundingClientRect().width/e.offsetWidth,buttonHeight:b.getBoundingClientRect().height,scrollWidth:e.parentElement.scrollWidth,clientWidth:e.parentElement.clientWidth};}""");result[label]=v
   assert v['font']>=15.9 and v['buttonHeight']>=43.9 and v['scrollWidth']<=v['clientWidth']+1,v
   assert v['box']['left']>=0 and v['box']['right']<=page.viewport_size['width']+1 and v['box']['top']>=0 and v['box']['bottom']<=page.viewport_size['height']+1,v
   page.screenshot(path=str(args.out/(label+'.png')));save(label)
  measure('portrait')
  # The public native Pick A Pet action and its popup run over the same dialog.
  dialog.locator('[data-native-control-id="1186"]').tap();popup=page.locator('[data-native-popup="true"]');popup.wait_for(state='visible',timeout=60000)
  row=popup.locator(f'[data-command-id="{pet_id(pet_files("maleCat")["maleCat"])}"]');assert row.count()==1;row.tap();popup.wait_for(state='detached',timeout=60000)
  poll(("()=>document.querySelector('[data-native-control-id=\"1183\"]')?.textContent==='"+names()['maleCat']+" the B+W Shorthair'"))
  if args.rename:
   dialog.locator('[data-native-control-id="1315"]').tap();rename=page.locator('[data-native-dialog-id="160"]');rename.wait_for(state='visible',timeout=60000)
   name=rename.locator('[data-native-control-id="1102"]');owner=rename.locator('[data-native-control-id="1103"]')
   originalName=name.input_value();originalOwner=owner.input_value();assert originalName==(names()['maleCat'])
   owner.tap();owner.fill('Temporary owner');name.tap();page.keyboard.press('Control+A');page.keyboard.press('Delete');page.keyboard.type('Phone/Name');assert name.input_value()=='PhoneName'
   name.evaluate('e=>{window.retainedName=e;e.setSelectionRange(2,6);}');result['rename']={'originalName':originalName,'originalOwner':originalOwner,'views':[]}
   for label,size in [('portrait',{'width':390,'height':844}),('landscape',{'width':844,'height':390}),('keyboard',{'width':390,'height':360}),('portraitAgain',{'width':390,'height':844})]:
    page.set_viewport_size(size);page.wait_for_timeout(150)
    state=name.evaluate("""e=>{const r=e.getBoundingClientRect(),c=e.parentElement.getBoundingClientRect(),d=e.closest('[role=dialog]'),b=d.querySelector('[data-native-control-id="2"]');return{same:e===retainedName,focused:document.activeElement===e,value:e.value,selection:[e.selectionStart,e.selectionEnd],font:parseFloat(getComputedStyle(e).fontSize)*r.width/e.offsetWidth,inputHeight:r.height,buttonHeight:b.getBoundingClientRect().height,top:r.top,bottom:r.bottom,clientTop:c.top,clientBottom:c.bottom};}""")
    result['rename']['views'].append({'label':label,**state});assert state['same']and state['focused']and state['value']=='PhoneName'and state['selection']==[2,6],state
    assert state['font']>=15.9 and state['inputHeight']>=43.9 and state['buttonHeight']>=43.9 and state['top']>=state['clientTop']-1 and state['bottom']<=state['clientBottom']+1,state
    assert owner.input_value()=='Temporary owner';page.screenshot(path=str(args.out/f'rename-{label}.png'))
   rename.locator('[data-native-control-id="2"]').tap();rename.wait_for(state='detached',timeout=60000)
   poll(("()=>document.querySelector('[data-native-control-id=\"1183\"]')?.textContent==='"+names()['maleCat']+" the B+W Shorthair'"))
   dialog.locator('[data-native-control-id="1315"]').tap();rename.wait_for(state='visible',timeout=60000)
   assert name.input_value()==originalName and owner.input_value()==originalOwner
   result['rename']['cancelPreserved']=True;rename.locator('[data-native-control-id="2"]').tap();rename.wait_for(state='detached',timeout=60000);save('rename-cancelled')
  comment=dialog.locator('[data-native-control-id="1184"]');comment.tap();comment.fill('Temporary phone comment');comment.evaluate('e=>{window.retainedComment=e;e.setSelectionRange(3,8);}');original=comment.input_value()
  for label,size in [('landscape',{'width':844,'height':390}),('keyboard',{'width':390,'height':360}),('portraitAgain',{'width':390,'height':844})]:
   page.set_viewport_size(size);page.wait_for_timeout(150);measure(label)
   assert comment.evaluate('e=>e===retainedComment&&e.selectionStart===3&&e.selectionEnd===8') and comment.input_value()==original
   visible=comment.evaluate('e=>{const r=e.getBoundingClientRect(),c=e.parentElement.getBoundingClientRect();return{focused:document.activeElement===e,top:r.top,bottom:r.bottom,clientTop:c.top,clientBottom:c.bottom};}');result[label]['editVisible']=visible;assert visible['focused'] and visible['top']>=visible['clientTop']-1 and visible['bottom']<=visible['clientBottom']+1,visible
  dialog.locator('[data-native-control-id="2"]').tap();dialog.wait_for(state='detached',timeout=60000)
  poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20)
  result['commentAfterCancel']=native(page,LIVE_COMMENT,pet_id(pet_files('maleCat')['maleCat']));assert result['commentAfterCancel']==result['commentBefore']
  native(page,POST,28000);dialog.wait_for(state='visible',timeout=60000)
  poll(("()=>document.querySelector('[data-native-control-id=\"1183\"]')?.textContent==='"+names()['maleCat']+" the B+W Shorthair'"))
  assert dialog.locator('[data-native-control-id="1184"]').input_value()==(result['commentBefore']or'').replace('\r\n','\n')
  dialog.locator('.nd-close').tap();dialog.wait_for(state='detached',timeout=60000);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20)
  result['after']=native(page,STATE);assert result['after']['modal']==0 and result['after']['stack']=={'frames':0,'bytes':0}
  result['touches']=page.evaluate('profileTouches');assert len(result['touches'])>=5 and all(result['touches']),result
  assert not errors,errors;result['status']='passed'
 except BaseException as error:
  result.update(status='failed',error=repr(error),traceback=traceback.format_exc())
  if page:
   try:page.screenshot(path=str(args.out/'failure.png'))
   except Exception:pass
  raise
 finally:
  if page and poll:finish_page(page,poll,result,args.out)
  context.close();save('terminal')
 return result

def child(args):
 source=Path(__file__);hashes=lambda:{**pins(pet_files('maleCat')['maleCat']),str(source):hashlib.sha256(source.read_bytes()).hexdigest()};proof={'before':hashes()};result=None;server=None;failed=False;(args.out/'checker.py').write_bytes(source.read_bytes())
 try:
  base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
  class Handler(base):
   def log_message(self,*args):pass
  server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:result=run(browser,f'http://127.0.0.1:{server.server_port}',args)
   finally:browser.close()
 except BaseException:failed=True;(args.out/'primary-error.txt').write_text(traceback.format_exc(),encoding='utf-8')
 finally:
  if server:server.shutdown();server.server_close()
  proof['after']=hashes();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v];(args.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
 return 0 if not failed and result and result['status']=='passed'and not proof['changed']else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['worker','main'],required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--rename',action='store_true',help='also check native Rename filtering, mobile focus and Cancel');p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out),*(['--rename']if a.rename else[])],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
