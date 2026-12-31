"""Public Editor overwrite acceptance with registry retirement, restart, and refresh checks."""
import argparse,hashlib,json,subprocess,sys,threading,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_salon_towel import activated_start
from tests.petz.check_browser_native_editor_save import FILE,CATALOG,STORE,EDITOR
from tests.petz.check_browser_native_editor_open import dialog,menu
from tests.petz.check_browser_native_goto import travel,press,arrive,SNAPSHOT
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.check_browser_native_pig_environment import strict_close
TARGET='Overwrite Garden';KEEP='Survivor Garden'
ELIGIBILITY="""async(R,C,G,name)=>{const{world,heap}=R.owners,{nativeOberonSceneReferences}=await import('/petz/native-oberon-construction.js'),m=world.global66a810,a=world.global66a820,nil=x=>x===null||x===0||x===undefined,text=x=>{if(nil(x))return null;const b=x instanceof Uint8Array?x:heap.bytes(x),n=b.indexOf(0);return String.fromCharCode(...b.subarray(0,n<0?b.length:n));},rows=nativeOberonSceneReferences(m.field34).slice(0,m.field38),describe=t=>nil(t)?null:({name:text(t.field32a),page:t.fielddd4,initialized:t.flag8,module:t.field0?.module,rva:t.field0?.rva,authoring:t===a,current:t===m.field4.fieldc,pending:t===m.field14.fieldc,previous:t===m.field24.fieldc});return{selectedName:text(heap.readPointer(a,0xdbc)),authoringIsCurrent:a===world.global66a800,authoring:describe(a),current:describe(m.field4.fieldc),pending:describe(m.field14.fieldc),previous:describe(m.field24.fieldc),targets:rows.map(r=>r.fieldc).filter(t=>!nil(t)&&text(t.field32a)===name).map(describe)};}"""

def pins():
 paths=list((ROOT/'web').rglob('*.js'))+list((ROOT/'web').rglob('*.wasm'))+list((ROOT/'web/content').rglob('*.json'))+list((ROOT/'server').rglob('*.py'))+list((ROOT/'tests').rglob('*.py'))+[Path(__file__)]
 return{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(set(paths))}
def child(a):
 out=a.out;before=pins();e={'status':'running','runtime':a.runtime};cleanup=[];page=None;server=None;context=None;browser=None;poll=None
 (out/'checker.py').write_bytes(Path(__file__).read_bytes())
 def record(stage,**kw):e.update(kw);e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2),encoding='utf8');print(stage,flush=True)
 def closed(stage,c):record(stage,**{stage:c});strict_close(c)
 try:
  base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
  class Handler(base):
   def log_message(self,*args):pass
  server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900})
   try:
    page,errors,poll,tick=activated_start(context,origin,a.runtime)
    assert ('worker' if application_worker(page) else 'main')==a.runtime
    assert page.evaluate(STORE,['list',None])==[]
    entry=travel(page,poll,tick,'global66ab54', 0x3ca4,'Editor');stock=[r for r in entry['rows'] if r['text']!='Custom Scenes'];record('entered',stockRows=stock)
    d=dialog(page,poll,252);menu(d,'Advanced','Advanced Options On')
    def create(name):
     d=dialog(page,poll,252);d.locator('[data-native-control-id="1379"]').select_option(index=0)
     poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2)
     menu(dialog(page,poll,252),'Goto','Write About Your Playscene');d=dialog(page,poll,271)
     d.locator('[data-native-control-id="1269"]').fill('Deletion acceptance '+name);d.locator('[data-native-control-id="1211"]').fill('Test Author')
     d.locator('[data-native-control-id="10001"]').click();d=dialog(page,poll,272);d.locator('[data-native-control-id="1269"]').fill(name);d.locator('[data-native-control-id="10001"]').click()
     alert=page.get_by_role('alertdialog');poll("()=>[...document.querySelectorAll('[role=alertdialog]')].some(e=>e.getClientRects().length>0)",timeout=30);assert f"Your playscene '{name}' has been saved." in alert.inner_text();alert.get_by_role('button',name='OK',exact=True).click();alert.wait_for(state='detached');dialog(page,poll,252)
     assert native(page,FILE,name) is not None
    create(TARGET);create(KEEP);stored=page.evaluate(STORE,['list',None]);assert len(stored)==2
    targetStored=next(r for r in stored if r['name']==TARGET+'.env');kept=next(r for r in stored if r['name']==KEEP+'.env');record('created',storedBefore=stored)
    travel(page,poll,tick,'global66ab54',0x3ca4,'Adoption Center')
    press(page,poll,tick,'global66ab54', 0x3ca4);page.locator('[data-native-submenu="Custom Scenes"]').click();page.locator('[data-native-submenu-panel] [role=menuitem]').filter(has_text=TARGET).click();arrive(page,poll,tick,TARGET)
    poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20)
    travel(page,poll,tick,'global66ab54',0x3ca4,'Editor');d=dialog(page,poll,252);d.locator('[data-native-control-id="1379"]').select_option(label=TARGET);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2)
    beforeCancel=native(page,EDITOR);assert beforeCancel['name']==TARGET
    record('selected-for-overwrite',editorBeforeOverwrite=beforeCancel,eligibilityBeforeOverwrite=native(page,ELIGIBILITY,TARGET))
    capture="""async(R,C,G,name)=>{const{world:w,heap:h}=R.owners,{nativeOberonSceneReferences}=await import('/petz/native-oberon-construction.js'),m=w.global66a810,rows=nativeOberonSceneReferences(m.field34).slice(0,m.field38),text=t=>String.fromCharCode(...t.field32a).split('\\0')[0],targets=rows.map(r=>r.fieldc).filter(t=>t&&text(t)===name);if(targets.length!==1)throw Error('Expected one saved scene');G.overwrittenArea=targets[0];return{count:m.field38,token:h.token(targets[0]),previous:m.field24.fieldc===targets[0]};}"""
    retired="""async(R,C,G,name)=>{const{world:w,heap:h}=R.owners,{nativeOberonSceneReferences}=await import('/petz/native-oberon-construction.js'),m=w.global66a810,rows=nativeOberonSceneReferences(m.field34).slice(0,m.field38),text=t=>String.fromCharCode(...t.field32a).split('\\0')[0];let freed=false;try{h.bytes(G.overwrittenArea);}catch(e){if(!/freed/.test(e.message))throw e;freed=true;}return{freed,count:m.field38,tokens:rows.map(r=>r.fieldc).filter(t=>t&&text(t)===name).map(t=>h.token(t)),previousCleared:m.field24.fieldc===null,stack:h.stackDiagnostics()};}"""
    replacements=[]
    for version in [1,2]:
     prior=native(page,capture,TARGET)
     menu(dialog(page,poll,252 if version==1 else 272),'Goto','Write About Your Playscene');d=dialog(page,poll,271)
     description='Replacement version '+str(version);d.locator('[data-native-control-id="1269"]').fill(description)
     d.locator('[data-native-control-id="10001"]').click();d=dialog(page,poll,272)
     menu(d,'File','Save Now');alert=page.get_by_role('alertdialog');poll("()=>[...document.querySelectorAll('[role=alertdialog]')].some(e=>e.getClientRects().length>0)",timeout=30)
     assert f"Your playscene '{TARGET}' has been saved." in alert.inner_text();alert.get_by_role('button',name='OK',exact=True).click();alert.wait_for(state='detached')
     dialog(page,poll,272);after=native(page,retired,TARGET);assert after['freed'] and after['count']==prior['count'] and len(after['tokens'])==1 and after['tokens'][0]!=prior['token'],after
     assert after['stack']=={'frames':0,'bytes':0};assert after['previousCleared'];saved=native(page,FILE,TARGET);assert saved['bytes']!=targetStored['bytes']
     stored=page.evaluate(STORE,['list',None]);assert len(stored)==2 and next(r for r in stored if r['name']==KEEP+'.env')==kept
     targetStored=next(r for r in stored if r['name']==TARGET+'.env');assert saved['bytes']==targetStored['bytes'];assert native(page,EDITOR)['description']==description
     replacements.append({'prior':prior,'after':after,'file':saved});record('overwritten-'+str(version),replacements=replacements)
    page.screenshot(path=str(out/'overwritten.png'));assert not errors,errors
    # Each replaced room's destructor wrote the window's place (s_AreaLoc 66a0c8) to the options and emptied it
    # (~DownloadArea 4aff81); the next room places the window from it (MoveMyWindow 4b0bb0). The place is as before.
    place="R=>{const p=R.owners.world.global66a0c8;return[p.field0,p.field4,p.field8,p.fieldc];}";placed=native(page,place);assert placed[2]>placed[0] and placed[3]>placed[1],placed
    travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room');poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20);assert native(page,place)==placed,(placed,native(page,place))
    press(page,poll,tick,'global66ab54',0x3ca4);page.locator('[data-native-submenu="Custom Scenes"]').click();page.locator('[data-native-submenu-panel] [role=menuitem]').filter(has_text=TARGET).click();arrive(page,poll,tick,TARGET)
    poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20);assert native(page,place)==placed and not errors,(placed,native(page,place),errors);record('travelled-after-overwrite',windowPlace=placed)
    close_observed(page,poll,lambda c:closed('first-close',c));page.close()
    page,errors,poll,tick=activated_start(context,origin,a.runtime)
    assert ('worker' if application_worker(page) else 'main')==a.runtime
    assert sorted(page.evaluate(STORE,['list',None]),key=lambda r:r['name'])==sorted(stored,key=lambda r:r['name'])
    entry=travel(page,poll,tick,'global66ab54', 0x3ca4,'Editor');assert [r for r in entry['rows'] if r['text']!='Custom Scenes']==stock
    dialog(page,poll,252);assert native(page,FILE,TARGET)['bytes']==targetStored['bytes'];assert native(page,FILE,KEEP)['bytes']==kept['bytes']
    names=native(page,CATALOG)['names'];assert names.count(TARGET)+names.count(TARGET+'.env')==1;record('reloaded',catalogReload=names)
    page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    travel(page,poll,tick,'global66ab54', 0x3ca4,'Editor');dialog(page,poll,252)
    assert native(page,FILE,TARGET)['bytes']==targetStored['bytes'];assert native(page,FILE,KEEP)['bytes']==kept['bytes'];assert not errors,errors
    record('refreshed');close_observed(page,poll,lambda c:closed('second-close',c));record('passed',status='passed')
   except BaseException as error:
    record('failed',status='failed',error=repr(error))
    if page:
     try:
      detail=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot(),e=s.error;return{phase:s.phase,error:e?{name:e.name??null,message:e.message??String(e),stack:e.stack??null}:null,application:s.application};}")
      record('failed',nativeFailure=detail,pageErrors=errors)
     except BaseException as exc:record('failed',failureReadError=repr(exc))
    if page and poll:
     for button in ['left','right']:
      try:page.mouse.up(button=button)
      except BaseException as exc:cleanup.append(repr(exc))
     try:page.screenshot(path=str(out/'failure.png'))
     except BaseException as exc:cleanup.append(repr(exc))
     try:close_observed(page,poll,lambda c:closed('failure-close',c))
     except BaseException as exc:cleanup.append(repr(exc))
    raise
   finally:
    for obj in [context,browser]:
     if obj:
      try:obj.close()
      except BaseException as exc:cleanup.append(repr(exc))
 finally:
  if server:
   for fn in [server.shutdown,server.server_close]:
    try:fn()
    except BaseException as exc:cleanup.append(repr(exc))
  after=pins();(out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));record('cleanup',cleanupErrors=cleanup)
 assert before==after and not cleanup,(before==after,cleanup)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['worker','main'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:return child(a)
 assert not a.out.exists(),'Fresh output required';a.out.mkdir(parents=True);start=time.monotonic();timed=False
 with (a.out/'run.log').open('w',encoding='utf8') as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':proc.pid}),flush=True)
  try:code=proc.wait(timeout=480)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-start};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
