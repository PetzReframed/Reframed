"""Public Editor Browse rejects invalid BMPs, retains pictures, retries and cancels.

One fresh browser context/world enters Import Bitmap and Import Icon with real
input. Each loads a 32x24 BMP, rejects short and invalid-signature text files
named .bmp without replacing it, cancels both Add Files and Explorer, then
loads a distinct 16x16 BMP. Strict native Close and unchanged source hashes
are required. No native state or functions are overridden; no scene is saved.

Run with the project Python environment:
    python -m tests.petz.check_browser_native_editor_invalid_media --runtime worker --out local/editor-invalid-worker
Use a fresh output directory. The parent enforces a 180-second deadline and
terminates only its owned child process tree on timeout.
"""
import sys,json,time,threading,subprocess,argparse,hashlib,os,signal
from pathlib import Path
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).resolve().parents[2]
def child(a):
 from playwright.sync_api import sync_playwright
 from server.petz.import_assets import load_project_assets
 from server.shared.server import handler_for,PetzHTTPServer
 from tests.petz.check_browser_native_editor_save import session,start,STORE
 from tests.petz.check_browser_native_editor_media import bmp24,MEDIA,ICON,PREVIEW,explorer_choose
 from tests.petz.check_browser_native_goto import travel,SNAPSHOT
 from tests.petz.native_application_context import native
 from tests.petz.check_browser_native_snow_decoration import close_observed
 out=a.out;evidence={'runtime':a.runtime,'stages':[]}
 def record(stage,**data):
  evidence['stages'].append({'stage':stage,**data});(out/'evidence.json').write_text(json.dumps(evidence,indent=2));print(stage,flush=True)
 def pins():return {str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT/'web').rglob('*.js')}
 before=pins();files={}
 for name,data in [('valid.bmp',bmp24(32,24,lambda x,y:(x*7,y*9,64))),('retry.bmp',bmp24(16,16,lambda x,y:(64,x*13,y*13))),('short.bmp',b'not an image'),('invalid.bmp',b'This is text, not a bitmap. '*4)]:
  path=out/name;path.write_bytes(data);files[name]=path
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True,args=['--disable-gpu'])
   try:
    context=browser.new_context(viewport={'width':1200,'height':900});page,errors,poll=session(context);page.set_default_timeout(15000)
    start(page,poll,a.runtime,f'http://127.0.0.1:{server.server_port}')
    travel(page,poll,lambda:page.evaluate(SNAPSHOT)['tick'],'global66ab54', 0x3ca4,'Editor')
    def dialog(n):
     poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null",timeout=20);return page.locator(f'[data-native-dialog-id="{n}"]')
    d=dialog(252)
    for label,number,source,key in [('Import Bitmap',253,MEDIA,'backdrop'),('Import Icon',270,ICON,'name')]:
     d.get_by_role('menuitem',name='Goto',exact=True).click();d.locator('[role=menu] button',has_text=label).first.click();d=dialog(number)
     def choose(name):
      d.locator('[data-native-control-id="1221"]').click();return explorer_choose(page,poll,[files[name]],lambda:page.evaluate(PREVIEW))
     choice=choose('valid.bmp');state=native(page,source);assert state[key]=='C:\\Uploads\\valid.bmp' and state['stack']=={'frames':0,'bytes':0},state;record(label+'-valid',state=state,picker=choice)
     for name in ['short.bmp','invalid.bmp']:
      choice=choose(name);poll("()=>document.querySelectorAll('[role=alertdialog]').length===1",timeout=20)
      alert=page.get_by_role('alertdialog');message=alert.inner_text();assert 'Error loading BMP' in message,message
      assert choice['after']['width']=='' and choice['after']['height']=='',choice
      page.screenshot(path=str(out/(str(number)+'-'+name+'.png')));alert.get_by_role('button',name='OK',exact=True).click();poll("()=>document.querySelector('[role=alertdialog]')===null",timeout=20)
      state=native(page,source);assert state[key]=='C:\\Uploads\\valid.bmp' and state['stack']=={'frames':0,'bytes':0},state
      record(label+'-'+name+'-rejected',state=state,message=message,preview=choice['after'])
     # Cancel Add Files, then Cancel the containing native Explorer. Neither changes the loaded image.
     d.locator('[data-native-control-id="1221"]').click();poll("()=>document.querySelector('[data-native-explorer-open=true]')!==null",timeout=20)
     win=page.locator('[data-native-explorer-open=true]');win.locator('[data-native-control-id="32512"]').click();poll("()=>document.querySelector('[data-native-open-file=true]')!==null",timeout=20)
     page.locator('[data-native-open-file=true]').get_by_role('button',name='Cancel',exact=True).click();poll("()=>document.querySelector('[data-native-open-file=true]')===null",timeout=20)
     win.locator('[data-native-control-id="2"]').click();poll("()=>document.querySelector('[data-native-explorer-open=true]')===null",timeout=20)
     state=native(page,source);assert state[key]=='C:\\Uploads\\valid.bmp' and state['stack']=={'frames':0,'bytes':0},state;record(label+'-cancelled',state=state)
     choose('retry.bmp');state=native(page,source);assert state[key]=='C:\\Uploads\\retry.bmp' and state['stack']=={'frames':0,'bytes':0},state
     if source==ICON:assert state['preview']==[2,16,16],state
     record(label+'-retried',state=state)
    assert page.evaluate(STORE,['list',None])==[];assert not errors,errors
    close_observed(page,poll,lambda value:record('nativeClose',value=value));context.close();record('accepted')
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();after=pins();(out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));assert before==after
def run_bounded(a):
 a.out.mkdir(parents=True,exist_ok=False);begun=time.monotonic();timed=False;cleanup_errors=[];code=None;proc=None
 try:
  with(a.out/'run.log').open('w',encoding='utf8') as log:
   proc=subprocess.Popen([sys.executable,'-X','utf8','-u','-m','tests.petz.check_browser_native_editor_invalid_media','--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,start_new_session=sys.platform!='win32')
   (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':180}));print('child',proc.pid,flush=True)
   try:code=proc.wait(timeout=180)
   except subprocess.TimeoutExpired:timed=True
 except Exception as error:cleanup_errors.append('run owned child: '+repr(error))
 finally:
  if proc is not None and proc.poll() is None:
   try:
    if sys.platform=='win32':subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True,timeout=15,check=True)
    else:os.killpg(proc.pid,signal.SIGKILL)
   except Exception as error:
    if not isinstance(error,ProcessLookupError) or proc.poll() is None:cleanup_errors.append('terminate owned process tree: '+repr(error))
   try:code=proc.wait(timeout=20)
   except Exception as error:cleanup_errors.append('wait for owned child: '+repr(error))
  if proc is not None and code is None:code=proc.poll()
  terminal={'exitCode':code,'watchdog':timed,'childStillLive':proc is not None and proc.poll() is None,'cleanupErrors':cleanup_errors,'elapsedSeconds':time.monotonic()-begun};(a.out/'terminal.json').write_text(json.dumps(terminal));print(json.dumps(terminal))
 return code or int(timed or bool(cleanup_errors) or terminal['childStillLive'])
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--child',action='store_true');p.add_argument('--runtime',choices=['worker','main'],default='worker');p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out=a.out.resolve()
 if a.child:return child(a)
 raise SystemExit(run_bounded(a))
if __name__=='__main__':main()
