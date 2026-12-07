"""Public General autosave and Hosts override UI, with no imported/admitted pets.
Two normal native Close boundaries surround a fresh same-profile runtime.
No scheduling deadline, actor, RNG or storage settings are written by the fixture.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_pig_bunny_appearance import start
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.check_browser_native_options import open_general,DIALOG,menu
from tests.petz.native_application_context import native,application_worker
from tests.petz.native_general_hosts_ui_acceptance import check_ui,poll

def pins():
 paths=list((ROOT/'web').rglob('*.js'))+list((ROOT/'web/content').rglob('*.json'))+list((ROOT/'server').rglob('*.py'))+list((ROOT/'tests').rglob('*.py'))+[Path(__file__),Path(__file__).with_name('native_general_hosts_ui_acceptance.py')]
 return {str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest()for p in sorted(set(paths))}
class Session:
 def __init__(self,context,origin,runtime):self.page,self.errors,self.poll,self.tick=start(context,origin,runtime);self.runtime=runtime
 def check(self):
  state=self.page.evaluate('entryModule.applicationSession.snapshot()');assert state['phase']=='playing' and not state['error'],str(state);assert not self.errors,self.errors;assert ('worker'if application_worker(self.page)else'main')==self.runtime;return state
 def close(self,record):
  # Input releases are independent; neither failure suppresses the other or native Close.
  errors=[]
  for button in ['left','right']:
   try:self.page.mouse.up(button=button)
   except Exception as error:errors.append(repr(error))
  try:closed=close_observed(self.page,self.poll,record)
  except BaseException as error:
   if errors:error.add_note('Independent mouse release failures: '+repr(errors))
   raise
  assert not errors,errors
  return closed

def run(a):
 before=pins();e={'runtime':a.runtime,'scope':__doc__,'status':'running'};s=None;closed=False
 def record(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();origin=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900})
   try:
    record('starting');s=Session(context,origin,a.runtime);state=s.check();assert native(s.page,'R=>R.owners.world.global66aa04')==0,'No adopted/imported pet required'
    opening=s.page.evaluate('entryModule.applicationSession.snapshot().application.autosave');assert opening['enabled']and opening['intervalSeconds']==60,opening
    assert s.page.evaluate('document.documentElement.lang')=='en';e['ui']=check_ui(s,a.out);record('public-preview-cancel-keep-reopen')
    s.close(lambda value:e.update(firstClose=value));closed=True;s.page.close();record('closed-before-reload')
    s=Session(context,origin,a.runtime);closed=False;s.check()
    assert s.page.evaluate("localStorage.getItem('petz-port.language')")=='en';assert s.page.evaluate('document.documentElement.lang')=='en';auto=s.page.evaluate('entryModule.applicationSession.snapshot().application.autosave');assert auto['enabled']and auto['intervalSeconds']==120,auto
    host=native(s.page,"R=>({stored:R.owners.world.nativeHostOptions.snapshot(),effective:R.owners.world.nativeHostOptions.get('wildWest')})");assert host==e['ui']['hostsCommitted'],host;e['afterReload']={'autosave':auto,'hosts':host};record('fresh-runtime-persistence')
    open_general(s.page);panel=s.page.locator('[data-port-general-options]');assert panel.locator('select[aria-label=Language]').input_value()=='en';assert panel.locator('select[aria-label=Language] option').all_text_contents()==['English'];assert panel.get_by_label('Automatically Save Active Pets',exact=True).is_checked();assert panel.get_by_label('Save Every',exact=True).input_value()=='120';s.page.screenshot(path=str(a.out/'general-after-reload.png'));panel.get_by_label('Save Every',exact=True).select_option(str(opening['intervalSeconds']));s.page.locator(DIALOG).get_by_label('Close window',exact=True).click();s.page.locator(DIALOG).wait_for(state='detached')
    menu(s.page,r'^Hosts Options');panel=s.page.locator('[data-browser-options=hosts]');panel.wait_for(state='visible');box=panel.get_by_label('Disable All Hosts',exact=True);poll(lambda:box.is_enabled(),bool);e['reopenedHostsStored']=native(s.page,"R=>R.owners.world.nativeHostOptions.snapshot()");record('hosts-reopened-loaded');assert box.is_checked();assert panel.locator('[data-host-room=wildWest]').input_value()=='all'
    initial=e['ui']['hostsOpening']['stored'];panel.get_by_label('Disable All Hosts',exact=True).set_checked(initial['disableAll']);panel.locator('[data-host-room=wildWest]').select_option(initial['wildWest']);panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached')
    restored=native(s.page,"R=>({stored:R.owners.world.nativeHostOptions.snapshot(),effective:R.owners.world.nativeHostOptions.get('wildWest')})");assert restored==e['ui']['hostsOpening'];s.check();s.close(lambda value:e.update(finalClose=value));closed=True;e['status']='passed';record('passed')
   except BaseException as error:
    e.update(status='failed',error=repr(error),traceback=traceback.format_exc());record('failed')
    if s:
     try:s.page.screenshot(path=str(a.out/'failure.png'),full_page=True)
     except Exception as capture:e['captureError']=repr(capture)
    raise
   finally:
    if s and not closed:
     try:
      s.page.keyboard.press('Escape');s.close(lambda value:e.update(failureClose=value))
     except BaseException as error:e['cleanupError']=repr(error);e['status']='failed'
    record(e['stage']);context.close();browser.close()
 finally:
  server.shutdown();server.server_close();thread.join(2);after=pins();(a.out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));assert before==after

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:run(a);return
 assert not a.out.exists(),'fresh output only';a.out.mkdir(parents=True);begun=time.monotonic();timed=False
 with(a.out/'run.log').open('w',encoding='utf8')as log:
  child=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),*sys.argv[1:],'--child'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':child.pid,'runtime':a.runtime}),flush=True)
  try:code=child.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(child.pid),'/T','/F'],capture_output=True);code=child.wait(timeout=30)
 terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-begun};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
