"""Real autoplay-blocked AudioContext: no native construction before trusted activation."""
import argparse,hashlib,json,threading,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
parser=argparse.ArgumentParser();parser.add_argument('--runtime',choices=['main','worker'],default='main');args=parser.parse_args();out=Path('local/audio-autoplay-final')/args.runtime;out.mkdir(parents=True,exist_ok=True);result={'runtime':args.runtime};root=Path(__file__).parents[2]
pinned=['web/petz/native-application-page.js','web/petz/browser-audio-unlock.js','web/content/ui-en.json'];pins={p:hashlib.sha256((root/p).read_bytes()).hexdigest() for p in pinned}
base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
class Handler(base):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/audio-probe':
   body=b'<script>window.probeAudio=new AudioContext();window.initialAudio={state:probeAudio.state,activation:navigator.userActivation.hasBeenActive};</script>';self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body);return
  return super().do_GET()
server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True,args=['--autoplay-policy=document-user-activation-required'])
  try:
   ctx=browser.new_context();page=ctx.new_page();cdp=ctx.new_cdp_session(page)
   def read(expression):
    r=cdp.send('Runtime.evaluate',{'expression':expression,'returnByValue':True,'awaitPromise':True,'userGesture':False})
    if r.get('exceptionDetails'):raise RuntimeError(r['exceptionDetails'])
    return r['result'].get('value')
   page.goto(f'http://127.0.0.1:{server.server_port}/audio-probe');result['bare']=read('initialAudio')
   print('bare',result['bare'],flush=True);read('probeAudio.close()');ctx.close()
   if result['bare']['state']!='suspended':raise AssertionError('Policy did not suspend bare AudioContext')
   ctx=browser.new_context();page=ctx.new_page();cdp=ctx.new_cdp_session(page);errors=[];console=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:console.append({'type':m.type,'text':m.text}))
   page.goto(f'http://127.0.0.1:{server.server_port}/petz/'+('?runtime=main' if args.runtime=='main' else ''));read("import('/petz/app.js').then(m=>{window.entryModule=m;return true;})")
   snapshot='(()=>{const s=entryModule.applicationSession?.snapshot();return{phase:s?.phase,tick:s?.application?.tick,error:s?.error?.stack??String(s?.error??""),loading:s?.loading,application:s?.application??null,activation:navigator.userActivation.hasBeenActive};})()'
   state=read(snapshot);assert state['phase']=='awaiting-audio' and state['application'] is None and not state['activation'],state
   page.wait_for_timeout(1000);assert read(snapshot)==state,'native startup must remain gated';result['waiting']=state;page.screenshot(path=str(out/'waiting.png'))
   page.get_by_role('button',name='Start game',exact=True).click()
   deadline=time.monotonic()+150
   while time.monotonic()<deadline:
    state=read(snapshot)
    if state['phase']=='failed':raise AssertionError(state)
    if state['phase']=='playing' and (state.get('tick') or 0)>=20:break
    page.wait_for_timeout(100)
   assert state['phase']=='playing' and state['tick']>=20,state
   from tests.petz.native_application_context import application_worker
   assert ('worker' if application_worker(page) else 'main')==args.runtime
   result['playing']=state;page.screenshot(path=str(out/'playing.png'))
   from tests.petz.check_browser_native_family_mode_upgrade import close_game
   result['close']=close_game(page,None);assert not errors,errors;result.update(status='passed',errors=errors,console=console);print(args.runtime,'PASS waiting → activation → native startup → strict Close',flush=True)
   ctx.close()
  finally:browser.close()
except Exception:result['probeError']=traceback.format_exc();raise
finally:
 result['pinsBefore']=pins;result['pinsAfter']={p:hashlib.sha256((root/p).read_bytes()).hexdigest() for p in pinned};result['pinsUnchanged']=result['pinsBefore']==result['pinsAfter'];(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8');server.shutdown();server.server_close();assert result['pinsUnchanged'], 'Audio startup sources changed during acceptance'
