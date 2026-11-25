"""The calm report window on the real page, in headless Edge: an error the game recovers from opens the crash window's
calm form, the game goes on behind it, and its X closes it.

The served copy of the Local Files panel (web/petz/browser-local-files-panel.js) fails once, when armed, where the panel
reads the game's files (a rejection the panel catches and passes to its onError: a port error caught while the game
goes on). The check then opens File > Local Files... during play and finds: the calm window (not modal, no Reload, a
recovered error report ERR- that names the Local Files window), the game still playing with its updates going on and
no crash window; Send stores the report under its ERR- code with its own first line; the caption's X closes the window
and the game still goes on; the same failure again opens no second window.

The served copy of the game (web/petz/browser-native-application.js) refuses Options > Game Speed's Pause once, when
armed where the game runs (the game worker in the worker runtime, the page in the main one): the refusal is caught
there while the game goes on, and in the worker runtime the game worker's own message brings it to the page. Pause
from the menu then opens the calm window with a report whose Caught line names Options > Game Speed, and the game keeps
playing. The original files are unchanged; only the served copies differ.
Usage: python tests/petz/check_browser_recovered_error.py --runtime worker|main --out <new folder>
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,tempfile,threading,time,traceback
from dataclasses import replace
from playwright.sync_api import sync_playwright
from server.shared.crash_reports import CrashReportConfig
from server.petz.import_assets import load_project_assets
from server.shared.server import PetzHTTPServer,handler_for
from tests.petz.check_browser_native_pig_bunny_appearance import start
from tests.petz.native_application_context import application_worker

PANEL_PATH='/petz/browser-local-files-panel.js'
ANCHOR=b'p.game=await owner.snapshot();'
MESSAGE='Controlled recovered error'
APPLICATION_PATH='/petz/browser-native-application.js'
SPEED_ANCHOR=b'if(speed===0)return s.canPause?debugOptions.pause().catch(failed):undefined;'
SPEED_MESSAGE='Controlled refused pause'
CALM='dialog.petz-crash-dialog.petz-crash-calm'
CRASH='dialog.petz-crash-dialog:not(.petz-crash-calm)'


def failing_panel_source(original):
 assert original.count(ANCHOR)==1,'exactly one read of the game\'s files in the Local Files panel'
 armed=b"p.game=await (globalThis.__petzRecoveredErrorArmed===true?(delete globalThis.__petzRecoveredErrorArmed,Promise.reject(Error('"+MESSAGE.encode()+b"'))):owner.snapshot());"
 return original.replace(ANCHOR,armed)


def refusing_application_source(original):
 assert original.count(SPEED_ANCHOR)==1,'exactly one pause in Options > Game Speed'
 armed=b"if(speed===0)return s.canPause?(globalThis.__petzGameSpeedRefused===true?(delete globalThis.__petzGameSpeedRefused,Promise.reject(Error('"+SPEED_MESSAGE.encode()+b"'))):debugOptions.pause()).catch(failed):undefined;"
 return original.replace(SPEED_ANCHOR,armed)


def pins():
 paths=list((ROOT/'web').rglob('*.js'))+[Path(__file__)]
 return {str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(paths)}


def check(browser,out,runtime):
 e={'runtime':runtime,'scope':'real page, a controlled rejection caught by the Local Files window during play, then a controlled refusal of Options > Game Speed\'s Pause where the game runs'}
 def record():(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8')
 with tempfile.TemporaryDirectory(prefix='petz-recovered-error-') as temp:
  directory=Path(temp)/'reports';config=replace(CrashReportConfig(),enabled=True,directory=directory,screenshot_enabled=False,saved_data_enabled=False)
  base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},crash_report_config=config)
  served={PANEL_PATH:failing_panel_source((ROOT/'web/petz/browser-local-files-panel.js').read_bytes()),
   APPLICATION_PATH:refusing_application_source((ROOT/'web/petz/browser-native-application.js').read_bytes())}
  class Handler(base):
   def log_message(self,*args):pass
   def do_GET(self):
    body=served.get(self.path.split('?',1)[0])
    if body is not None:self.send_data(200,body,'text/javascript');return
    super().do_GET()
  server=PetzHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
  context=browser.new_context(viewport={'width':1200,'height':900});page=None
  try:
   page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',runtime)
   e['console']=[];page.on('console',lambda m:e['console'].append([m.type,m.text[:300]]) if m.type=='error' else None)
   phase=lambda:page.evaluate('entryModule.applicationSession.snapshot().phase')
   def goes_on(label):
    first=tick();page.wait_for_timeout(600);later=tick()
    assert phase()=='playing' and later>first,(label,first,later,phase())
    assert page.locator(CRASH+'[open]').count()==0,label+': no crash window'
    e.setdefault('ticks',{})[label]=[first,later]
   def open_local_files():
    page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click()
    page.get_by_role('menuitem',name='Local Files...',exact=True).click()
   goes_on('before')
   page.evaluate('()=>{globalThis.__petzRecoveredErrorArmed=true;}');open_local_files()
   calm=page.locator(CALM);calm.wait_for(state='visible',timeout=30000)
   e['window']=page.evaluate("""s=>{const d=document.querySelector(s);return{modal:d.matches(':modal'),ariaModal:d.getAttribute('aria-modal'),caption:d.querySelector('.nd-caption').firstChild.textContent,buttons:[...d.querySelectorAll('button')].map(b=>b.getAttribute('aria-label')||b.textContent),focusInside:d.contains(document.activeElement)}}""",CALM)
   assert e['window']['modal'] is False and e['window']['ariaModal'] is None,e['window']
   assert e['window']['caption']=='The game ran into a problem',e['window']
   assert 'Reload game' not in e['window']['buttons'] and 'Close window' in e['window']['buttons'],e['window']
   assert e['window']['focusInside'] is False,'the window takes no keyboard focus when it opens'
   calm.get_by_text('Error details',exact=True).click()
   report=calm.get_by_role('textbox',name='Error report').input_value()
   assert report.startswith('Petz 5 Reframed recovered error report\nCode: ERR-'),report[:200]
   assert 'Kind: error the game recovered from; the game did not stop' in report and 'Caught: Local Files window' in report and MESSAGE in report,report[:600]
   code=report.split('\n')[1].split(': ',1)[1];e['code']=code
   goes_on('window open')
   # Send stores it under its own code and first line.
   with page.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/api/crash-reports')) as pending:calm.get_by_role('button',name='Send report',exact=True).click()
   response=pending.value;assert response.status==201,response.text();receipt=response.json()['id'];e['receipt']=receipt
   assert f'-{code}-' in receipt,receipt
   stored=(directory/(receipt+'.log')).read_text(encoding='utf8');assert stored.startswith(report),stored[:200]
   # The caption's X closes it; the game goes on.
   calm.get_by_role('button',name='Close window',exact=True).click()
   page.wait_for_function('s=>!document.querySelector(s)',arg=CALM,timeout=10000)
   goes_on('window closed')
   # The same failure again opens no second window. The Local Files window is closed by its own X first, so that
   # opening it again reads the game's files again.
   files=page.locator('[data-browser-options="local-files"]')
   if files.count():files.get_by_role('button',name='Close window',exact=True).first.click();page.wait_for_function("()=>!document.querySelector('[data-browser-options=\"local-files\"]')",timeout=10000)
   page.evaluate('()=>{globalThis.__petzRecoveredErrorArmed=true;}');open_local_files()
   page.wait_for_function('()=>globalThis.__petzRecoveredErrorArmed===undefined',timeout=30000);page.wait_for_timeout(500)
   assert page.locator(CALM).count()==0,'one window per kind of error'
   goes_on('same error again')
   # Options > Game Speed's Pause refused where the game runs: the calm window names where it was caught and the game
   # keeps playing (it was not paused).
   if files.count():files.get_by_role('button',name='Close window',exact=True).first.click();page.wait_for_function("()=>!document.querySelector('[data-browser-options=\"local-files\"]')",timeout=10000)
   worker=application_worker(page);assert (worker is not None)==(runtime=='worker'),runtime
   (page if worker is None else worker).evaluate('()=>{globalThis.__petzGameSpeedRefused=true;}')
   page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click()
   page.locator('[role=menubar] [data-ui-control="menu.options.game_speed"]').click()
   page.locator('[role=menubar] [data-ui-control="menu.options.game_speed.pause"]').click()
   calm.wait_for(state='visible',timeout=30000)
   calm.get_by_text('Error details',exact=True).click()
   report=calm.get_by_role('textbox',name='Error report').input_value()
   assert report.startswith('Petz 5 Reframed recovered error report\nCode: ERR-'),report[:200]
   assert 'Caught: Options > Game Speed' in report and SPEED_MESSAGE in report,report[:600]
   e['gameSpeed']={'code':report.split('\n')[1].split(': ',1)[1]}
   goes_on('pause refused')
   calm.get_by_role('button',name='Close window',exact=True).click()
   page.wait_for_function('s=>!document.querySelector(s)',arg=CALM,timeout=10000)
   goes_on('pause refused, window closed')
   e['pageErrors']=list(errors);assert not errors,errors
   e.update(status='passed');record()
  except BaseException as error:
   e.update(status='failed',error=repr(error),traceback=traceback.format_exc());record()
   if page:
    try:page.screenshot(path=str(out/'failure.png'),full_page=True)
    except Exception:pass
   raise
  finally:context.close();server.shutdown();server.server_close();thread.join(2)
 return e


def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args()
 if not a.child:
  assert not a.out.exists(),'fresh output only';a.out.mkdir(parents=True);begun=time.monotonic();timed=False
  with (a.out/'run.log').open('w',encoding='utf8') as log:
   child=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),*sys.argv[1:],'--child'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':child.pid,'runtime':a.runtime}),flush=True)
   try:code=child.wait(timeout=300)
   except subprocess.TimeoutExpired:timed=True;child.kill();code=child.wait(timeout=30)
  terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-begun};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
 before=pins()
 try:
  with sync_playwright() as playwright:
   browser=playwright.chromium.launch(channel='msedge',headless=True)
   try:result=check(browser,a.out,a.runtime)
   finally:browser.close()
  (a.out/'result.json').write_text(json.dumps(result,indent=2,default=str))
 finally:
  assert pins()==before,'the checked files are unchanged'


if __name__=='__main__':main()
