"""Real public Debug crash, modal and attachment upload acceptance.
Default Debug pauses and reports; --trigger runtime injects one armed timer failure
through the actual native runtime error callback. Both use the same report modal.
No native Close is claimed after either intentional crash; browser/context teardown
terminates the owned worker. Original user profiles and servers are untouched.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,base64,hashlib,io,json,subprocess,tempfile,threading,time,traceback,zipfile
from dataclasses import replace
from playwright.sync_api import sync_playwright
from server.shared.crash_reports import CrashReportConfig
from server.petz.import_assets import load_project_assets
from server.shared.server import PetzHTTPServer,handler_for
from tests.petz.check_browser_native_pig_bunny_appearance import start
from tests.petz.check_browser_crash_report_upload import assert_crash_modal
from tests.petz.native_application_context import application_worker
from tests.petz.check_browser_mobile_file_transfer import PHOTO,SEED,READ

def pins():
 paths=list((ROOT/'web').rglob('*.js'))+list((ROOT/'web/content').rglob('*.json'))+list((ROOT/'server').rglob('*.py'))+list((ROOT/'tests').rglob('*.py'))+[Path(__file__)]
 return {str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(set(paths))}


def runtime_fault_source(original):
 anchor=b' function* dispatchTask(application){'
 assert original.count(anchor)==1,'exact original shell timer boundary required'
 injected=b"\n  if(globalThis.__petzCrashAcceptanceArmed===true){delete globalThis.__petzCrashAcceptanceArmed;throw Error('Controlled native runtime timer failure');}"
 return original.replace(anchor,anchor+injected)


def debug(browser,out,runtime,trigger='debug'):
 out.mkdir(parents=True,exist_ok=True);e={'runtime':runtime,'trigger':trigger,'scope':'real Application with '+trigger+' failure, public Send, screenshot and committed synthetic photo ZIP'}
 def record(): (out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8')
 with tempfile.TemporaryDirectory(prefix='petz-crash-debug-') as temp:
  directory=Path(temp)/'reports';config=replace(CrashReportConfig(),enabled=True,directory=directory,screenshot_enabled=True,saved_data_enabled=True)
  base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'testCrash':True},crash_report_config=config)
  fault_source=None
  if trigger=='runtime':
   original=(ROOT/'web/petz/native-shell-timer.js').read_bytes();fault_source=runtime_fault_source(original)
   (out/'native-shell-timer.original.js').write_bytes(original);(out/'native-shell-timer.served.js').write_bytes(fault_source)
   e['injection']={'path':'/petz/native-shell-timer.js','originalSha256':hashlib.sha256(original).hexdigest(),'servedSha256':hashlib.sha256(fault_source).hexdigest(),'replacements':1}
  class Handler(base):
   def log_message(self,*args):pass
   def do_GET(self):
    if fault_source is not None and self.path.split('?',1)[0]=='/petz/native-shell-timer.js':self.send_data(200,fault_source,'text/javascript');return
    super().do_GET()
  server=PetzHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True,has_touch=True);page=None
  try:
   page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',runtime)
   # Console errors and failed requests are kept with the evidence: a reload that cannot load says why.
   e['console']=[];page.on('console',lambda m:e['console'].append([m.type,m.text[:500]]) if m.type=='error' else None);page.on('response',lambda r:e['console'].append(['http',r.status,r.url[-90:]]) if r.status>=400 else None);page.on('requestfailed',lambda r:e['console'].append(['requestfailed',r.url[-90:],str(r.failure)]))
   # Controls stay outside the game, on the page, in both phone orientations and desktop.
   e['controlsLayout']=[]
   for width,height in [(390,844),(844,390),(1200,900)]:
    page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(100)
    page.touchscreen.tap(2,2)  # emulation does not always report a coarse pointer; a touch shows the bar
    group=page.get_by_role('group',name='Touch controls',exact=True)
    group.get_by_role('button',name='Lift / right-click',exact=True).tap()
    assert page.locator('[aria-label="Petz game"]').get_attribute('data-touch-mode')=='lift'
    group.get_by_role('button',name='Lift / right-click',exact=True).tap();assert page.locator('[aria-label="Petz game"]').get_attribute('data-touch-mode')=='interact'  # the one mode button: a second press releases it
    layout=page.evaluate("""()=>{const game=document.querySelector('[aria-label="Petz game"]'),group=document.querySelector('[data-touch-bar] [data-mobile-controls]'),r=game.getBoundingClientRect(),g=group.getBoundingClientRect();return{game:[r.left,r.top,r.right,r.bottom],controls:[g.left,g.top,g.right,g.bottom],inside:game.parentElement.contains(group),view:[innerWidth,innerHeight]};}""")
    a,b,c,d=layout['game'];x,y,z,w=layout['controls']
    assert not layout['inside'] and (z<=a or x>=c or w<=b or y>=d) and x>=0 and z<=layout['view'][0]+1 and w<=layout['view'][1]+1,layout
    e['controlsLayout'].append(layout)
   page.evaluate(SEED,list(PHOTO));before_files=page.evaluate(READ)
   posts=[];page.on('request',lambda req:posts.append(req.post_data) if req.method=='POST' and req.url.endswith('/api/crash-reports') else None)
   if trigger=='debug':
    page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click();page.get_by_role('menuitem',name='Debug Options...',exact=True).click()
    test=page.get_by_role('button',name='Test Crash Report',exact=True);test.wait_for();page.once('dialog',lambda d:d.dismiss());test.click();assert page.evaluate('entryModule.applicationSession.snapshot().phase')=='playing';assert test.is_visible()
    page.once('dialog',lambda d:d.accept());test.click()
   else:
    runtime_context=application_worker(page) if runtime=='worker' else page
    assert runtime_context is not None,'actual native execution context'
    e['armedSnapshot']=page.evaluate('entryModule.applicationSession.snapshot()');assert e['armedSnapshot']['phase']=='playing'
    runtime_context.evaluate('()=>{globalThis.__petzCrashAcceptanceArmed=true;}')
   panel=page.locator('dialog.petz-crash-dialog');panel.wait_for(state='visible')
   state=page.evaluate('entryModule.applicationSession.snapshot()');assert state['phase']=='failed';assert state['application']['loop']['running'] is False,state
   if trigger=='runtime':assert state['application']['state']=='failed',state
   if trigger=='runtime':
    tick_read='()=>'+('self.nativeApplicationRuntime' if runtime=='worker' else 'entryModule.applicationSession.runtime')+'.owners.world.getShlGlobals().field368'
    first=runtime_context.evaluate(tick_read);page.wait_for_timeout(300);after_tick=runtime_context.evaluate(tick_read);assert after_tick==first
    e['controlledNativeTickProof']={'before':first,'after':after_tick,'milliseconds':300}
   else:
    first=state['application']['tick'];page.wait_for_timeout(300);assert page.evaluate('entryModule.applicationSession.snapshot().application.tick')==first
   # Read frozen pixels before responsive layout checks resize the game canvas.
   pixel=page.evaluate("""()=>{const w=document.querySelector('[aria-label="Petz game"]'),wr=w.getBoundingClientRect(),c=[...w.querySelectorAll('canvas')].filter(c=>c.width&&c.height&&c.getBoundingClientRect().width>0).sort((a,b)=>b.width*b.height-a.width*a.height)[0],r=c.getBoundingClientRect(),x=Math.floor(c.width/2),y=Math.floor(c.height/2);globalThis.__crashAcceptanceCanvas=c;return{x:Math.floor(r.left-Math.max(0,wr.left)+(x+.5)*r.width/c.width),y:Math.floor(r.top-Math.max(0,wr.top,w.parentElement.getBoundingClientRect().top)+(y+.5)*r.height/c.height),rgba:[...c.getContext('2d').getImageData(x,y,1,1).data]};}""")
   e['stoppedSnapshot']=state;e['layout']=assert_crash_modal(page,out);assert not posts
   assert page.evaluate('()=>globalThis.__crashAcceptanceCanvas?.isConnected===true'), 'original frozen canvas remains connected'
   panel.get_by_text('Error details',exact=True).click()
   report=panel.get_by_role('textbox',name='Error report').input_value();assert ('Intentional Debug test crash' in report and '0x50545A54' in report) if trigger=='debug' else 'Controlled native runtime timer failure' in report
   panel.get_by_label('Include a screenshot of the game',exact=True).check();panel.get_by_label('Include saved game data (ZIP)',exact=True).check()
   with page.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/api/crash-reports')) as pending:panel.get_by_role('button',name='Send report',exact=True).click()
   response=pending.value;assert response.status==201,response.text();receipt=response.json()['id'];page.get_by_text('Report sent. Reference: '+receipt,exact=True).wait_for();assert len(posts)==1
   payload=json.loads(posts[0]);assert set(payload['attachments'])=={'screenshot','savedData'},payload.keys()
   png=base64.b64decode(payload['attachments']['screenshot']);data=base64.b64decode(payload['attachments']['savedData']);(out/'game.png').write_bytes(png);(out/'saved-data.zip').write_bytes(data)
   uploaded_pixel=page.evaluate("""async a=>{const b=await createImageBitmap(new Blob([Uint8Array.from(atob(a.data),c=>c.charCodeAt(0))],{type:'image/png'})),c=document.createElement('canvas');c.width=b.width;c.height=b.height;const x=c.getContext('2d');x.drawImage(b,0,0);b.close();return [...x.getImageData(a.x,a.y,1,1).data];}""",{'data':payload['attachments']['screenshot'],'x':pixel['x'],'y':pixel['y']});assert uploaded_pixel==pixel['rgba'],pixel
   with zipfile.ZipFile(io.BytesIO(data)) as archive:assert archive.read('Photos/petz0.bmp')==PHOTO
   assert page.evaluate(READ)==before_files,'crash export must not save/change committed files'
   stored=directory/receipt;assert (stored/(receipt+'.png')).read_bytes()==png;assert (stored/(receipt+'.zip')).read_bytes()==data;assert (stored/(receipt+'.log')).read_text().startswith(report)
   assert panel.get_by_role('button',name='Send report',exact=True).is_disabled();assert panel.get_by_role('button',name='Copy error report',exact=True).is_enabled();assert panel.get_by_role('button',name='Download report (.log)',exact=True).is_enabled()
   e['pageErrors']=list(errors)
   if trigger=='runtime':assert len(errors)<=1 and all('Controlled native runtime timer failure' in error and 'native-shell-timer.js' in error for error in errors),errors
   else:assert not errors,errors
   # Reload navigates directly; never run native Close/Save on a failed game.
   reload_error_count=len(errors)
   page.evaluate("()=>{globalThis.__crashReloadSentinel=true;}")
   with page.expect_navigation(wait_until='domcontentloaded'):
    panel.get_by_role('button',name='Reload game',exact=True).click()
   page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
   page.wait_for_function("()=>entryModule.applicationSession && ['idle','awaiting-audio','playing'].includes(entryModule.applicationSession.snapshot().phase)",timeout=60000)
   assert page.evaluate("()=>globalThis.__crashReloadSentinel===undefined")
   assert not page.locator('dialog.petz-crash-dialog[open]').count()
   assert page.evaluate(READ)==before_files,'reload must retain committed player files'
   assert len(posts)==1,'reload must not resend the report'
   assert not errors[reload_error_count:],errors[reload_error_count:]
   e['reload']={'newDocument':True,'phase':page.evaluate('entryModule.applicationSession.snapshot().phase'),'storedFilesUnchanged':True,'posts':len(posts)}
   e.update(status='passed',receipt=receipt,posts=1,pixel=pixel,pngBytes=len(png),zipBytes=len(data),storedFileBytesUnchanged=True,nativeCloseClaimed=False);record()
  except BaseException as error:
   e.update(status='failed',error=repr(error),traceback=traceback.format_exc());record()
   if page:
    try:
     e['failureDOM']=page.evaluate("()=>({state:entryModule.applicationSession.snapshot(),dialogs:[...document.querySelectorAll('dialog')].map(d=>({open:d.open,connected:d.isConnected,className:d.className})),alerts:[...document.querySelectorAll('[role=alert]')].map(e=>e.textContent)})");e['pageErrors']=errors;record()
    except Exception as capture_error:e['captureError']=repr(capture_error);record()
    try:page.screenshot(path=str(out/'failure.png'),full_page=True)
    except Exception:pass
   raise
  finally:context.close();server.shutdown();server.server_close();thread.join(2)
 return e

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--trigger',choices=['debug','runtime'],default='debug');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args()
 if not a.child:
  assert not a.out.exists(),'fresh output only';a.out.mkdir(parents=True);(a.out/'checker.py').write_bytes(Path(__file__).read_bytes());begun=time.monotonic();timed=False
  with (a.out/'run.log').open('w',encoding='utf8') as log:
   child=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),*sys.argv[1:],'--child'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':child.pid,'runtime':a.runtime}),flush=True)
   try:code=child.wait(timeout=300)
   except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(child.pid),'/T','/F'],capture_output=True);code=child.wait(timeout=30)
  terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-begun};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
 before=pins();(a.out/'pins-before.json').write_text(json.dumps(before,indent=2))
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:result=debug(browser,a.out,a.runtime,a.trigger)
   finally:browser.close()
  (a.out/'result.json').write_text(json.dumps(result,indent=2,default=str))
 finally:
  after=pins();(a.out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));assert before==after
if __name__=='__main__':main()
