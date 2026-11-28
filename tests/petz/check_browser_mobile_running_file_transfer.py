"""Trusted touch File backup/restore in a real running WORKER game.

Portrait No cancellation retains the selected File; landscape Yes performs
native cleanup and reload. Chromium emulation is not physical-device proof.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,hashlib,io,json,threading,zipfile,subprocess,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer


from tests.petz.check_browser_mobile_file_transfer import TOUCH,tap,panel,failure
from tests.petz.check_browser_player_backup import STORES,STORE_PHOTO,PHOTO
from tests.petz.built_pets import build_pets
# The file (a Path) of the cat built for the run (tests/petz/built_pets.py): the watchdog parent builds it under --out
# before the child starts, and the child takes that build (reuse).
CAT_FILE=None
from tests.petz.backup_window_download import press_download,download_button
from tests.petz.native_application_context import application_worker

# Observe existing messages, never replace native commands or their results.
WATCH="""(()=>{const Original=window.Worker;window.Worker=class extends Original{constructor(...args){super(...args);if(String(args[0]).includes('browser-native-application-worker.js'))this.addEventListener('message',({data})=>{if(data.k==='snapshot'&&data.v?.state==='closed')void window.__closedSnapshot(data.v);});}};addEventListener('pointerdown',e=>{if(e.pointerType==='touch')void window.__trustedTouch({trusted:e.isTrusted,type:e.pointerType});},true);})();"""

from tests.petz.native_manual_close import request_close

def zero(s):
 assert s['state']=='closed',s
 assert all(v==0 for v in s['heap'].values()) and all(v==0 for v in s['watchers'].values()),s
 assert s['stack']=={'frames':0,'bytes':0} and s['audio']=={'interfaces':0,'comInitializations':0},s
 assert s['mixers']==0 and s['windows']=={'classes':0,'windows':0},s
 assert s['graphics']['ownedBitmaps']==s['graphics']['ownedBytes']==0,s
 assert all(s['messages'][k]==0 for k in ('windows','timers','queued')),s
 assert not s['messages']['faulted'] and not s['messages']['scheduled'],s
 assert s['display']['windows']==s['display']['leases']==0 and s['input']['disposed'],s
 # active is the last focus flag; dispose removes listeners/owners without resetting it.
 assert s['input']['windows']==0 and not s['input']['captured'],s

def wait_mobile_playing(page,errors,activations):
 # Await module import separately; all readiness sampling is synchronous.
 page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
 deadline=time.monotonic()+240;attempts=0;last_attempt=-1e9
 while time.monotonic()<deadline:
  current=page.evaluate('entryModule.applicationSession.snapshot()')
  assert current['phase']!='failed' and not current.get('error') and not errors,(current,errors)
  if current['phase']=='playing' and current['application']['tick']>=20:return current
  if current['phase']=='awaiting-audio' and time.monotonic()-last_attempt>=1:
   assert attempts<3,('Trusted audio activation did not begin startup',current)
   tap(page,page.get_by_role('button',name='Start game',exact=True))
   attempts+=1;last_attempt=time.monotonic();activations.append({'attempt':attempts,'epoch':page.evaluate('performance.timeOrigin')})
  page.wait_for_timeout(100)
 raise AssertionError('Mobile native startup timeout')


def view(page,dialog,out,label):
 box=dialog.bounding_box();v=page.viewport_size
 assert box and box['x']>=0 and box['y']>=0 and box['x']+box['width']<=v['width']+1 and box['y']+box['height']<=v['height']+1,(box,v)
 page.screenshot(path=str(out/(label+'.png')))
 return {'viewport':v,'box':box,'text':dialog.inner_text()}

def prompt(page):
 d=page.get_by_role('alertdialog');d.get_by_role('button',name='Yes',exact=True).wait_for(state='visible',timeout=150000)
 assert d.get_by_role('button',name='No',exact=True).is_visible()
 return d

def close_touch(page):
 state=page.evaluate('entryModule.applicationSession.snapshot()')
 if state['phase']!='closed':
  request_close(page,activate=lambda control:tap(page,control));tap(page,prompt(page).get_by_role('button',name='Yes',exact=True))
 page.wait_for_function("()=>['closed','failed'].includes(entryModule.applicationSession.snapshot().phase)",timeout=150000)
 s=page.evaluate('entryModule.applicationSession.snapshot()');assert s['phase']=='closed',s;zero(s['application']);return s['application']

def failure_close(page,result,stage):
 # Independent best efforts: a missing active CDP touch must not skip native Close.
 cleanup=[]
 for name,action in [
  ('touchCancel',lambda:TOUCH[page].send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]})),
  ('leftMouseUp',lambda:page.mouse.up(button='left')),
  ('rightMouseUp',lambda:page.mouse.up(button='right'))]:
  try:action()
  except Exception as error:cleanup.append({'action':name,'error':repr(error)})
 try:result[stage+'FailureClose']=close_touch(page)
 except Exception as error:cleanup.append({'action':'nativeClose','error':repr(error)})
 if cleanup:result[stage+'CleanupErrors']=cleanup


def run(browser,origin,out):
 result={'status':'running','runtime':'worker','scope':'Trusted Chromium touch emulation, real running WORKER; set_input_files bypasses OS picker; no physical-device claim','closedSnapshots':[],'touches':[],'audioActivations':[]}
 data=None
 def save(): (out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8')
 for stage in ['source','restore']:
  context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
  closed=[];touches=[];page=None;errors=[]
  context.expose_function('__closedSnapshot',lambda s:closed.append(s));context.expose_function('__trustedTouch',lambda s:touches.append(s));context.add_init_script(WATCH)
  try:
   page=context.new_page();page.on('pageerror',lambda error:errors.append(str(error)))
   TOUCH[page]=context.new_cdp_session(page);page.goto(origin+'/petz/')
   wait_mobile_playing(page,errors,result['audioActivations']);assert application_worker(page) is not None
   if stage=='source':
    page.locator('input[type=file][accept=".pet"]').set_input_files(CAT_FILE)
    page.wait_for_function("()=>document.querySelector('[data-game-status]')?.textContent.includes('Pet imported.')")
    page.evaluate(STORE_PHOTO,list(PHOTO))
    p=panel(page,'backup');download_button(p).wait_for(state='visible');result['backupPortrait']=view(page,p,out,'backup-portrait')
    download,result['downloadTaps']=press_download(page,p,press=lambda control:tap(page,control));data=Path(download.path()).read_bytes()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
     assert z.read('Pets/'+CAT_FILE.name)==CAT_FILE.read_bytes();assert z.read('Photos/petz0.bmp')==PHOTO;result['members']=z.namelist()
    result['archiveSha256']=hashlib.sha256(data).hexdigest();tap(page,p.get_by_role('button',name='Close',exact=True));result['sourceClose']=close_touch(page)
   else:
    before=page.evaluate(STORES);epoch=page.evaluate('performance.timeOrigin')
    p=panel(page,'restore');p.locator('input[type=file]').set_input_files({'name':'backup.zip','mimeType':'application/zip','buffer':data})
    p.evaluate('e=>{window.originalRestoreInput=e.querySelector("input");window.originalRestoreFile=originalRestoreInput.files[0];}')
    result['restorePortrait']=view(page,p,out,'restore-portrait');tap(page,p.get_by_role('button',name='Restore and reload',exact=True))
    d=prompt(page);assert not p.is_visible();result['nativeNoPortrait']=view(page,d,out,'native-no-portrait');tap(page,d.get_by_role('button',name='No',exact=True))
    p.wait_for(state='visible');page.wait_for_function("()=>entryModule.applicationSession.snapshot().phase==='playing'")
    assert page.evaluate('performance.timeOrigin')==epoch
    assert p.evaluate('e=>e.querySelector("input")===originalRestoreInput&&originalRestoreInput.files[0]===originalRestoreFile')
    assert page.evaluate(STORES)==before;assert not closed
    page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(150)
    result['restoreLandscape']=view(page,p,out,'restore-landscape')
    assert p.evaluate('e=>e.querySelector("input")===originalRestoreInput&&originalRestoreInput.files[0]===originalRestoreFile')
    tap(page,p.get_by_role('button',name='Restore and reload',exact=True));d=prompt(page);result['nativeYesLandscape']=view(page,d,out,'native-yes-landscape')
    with page.expect_navigation(wait_until='domcontentloaded',timeout=240000):tap(page,d.get_by_role('button',name='Yes',exact=True))
    page.wait_for_function('old=>performance.timeOrigin!==old',arg=epoch,timeout=240000);wait_mobile_playing(page,errors,result['audioActivations'])
    assert closed,'No completed native cleanup snapshot received before reload'
    for s in closed:zero(s)
    result['restoreClose']=closed[-1];assert application_worker(page) is not None
    files=page.evaluate(STORES);assert len(files['pets'])==1 and bytes(files['pets'][0]['bytes'])==CAT_FILE.read_bytes();assert len(files['photos'])==1 and bytes(files['photos'][0]['bytes'])==PHOTO
    result['exactRestoredBytes']=True;result['restoredCounts']={k:len(v) for k,v in files.items()}
    result['finalClose']=close_touch(page)
   assert not errors,errors;assert touches and all(x['trusted'] and x['type']=='touch' for x in touches),touches
  except BaseException as error:
   if page:failure(page,result,out,stage,error)
   else:result.update(status='failed',error=repr(error))
   raise
  finally:
   if page:
    if result['status']=='failed':
     failure_close(page,result,stage)
    TOUCH.pop(page,None)
   result['closedSnapshots'].append({'stage':stage,'snapshots':closed});result['touches'].append({'stage':stage,'events':touches});context.close();save()
 result['status']='passed';save();return result

def child(a):
 global CAT_FILE;CAT_FILE=build_pets(a.out/'pets','maleCat',reuse=True)[0]['file']
 paths=list((ROOT/'web').rglob('*.js'))+list((ROOT/'server').rglob('*.py'))+[ROOT/'web/content/ui-en.json',Path(__file__),CAT_FILE]+list((ROOT/'tests').rglob('*.py'));pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths};before=pins()
 result=None;error=None;server=None;started=time.monotonic()
 try:
  base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
  class Handler(base):
   def log_message(self,*args):pass
  server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:result=run(browser,f'http://127.0.0.1:{server.server_port}',a.out)
   finally:
    primary=sys.exc_info()[0] is not None
    try:browser.close()
    except Exception as close_error:
     (a.out/'browser-close-error.txt').write_text(repr(close_error),encoding='utf-8')
     if not primary:raise
 except BaseException as reason:
  error={'error':repr(reason),'traceback':traceback.format_exc()};(a.out/'process-error.json').write_text(json.dumps(error,indent=2),encoding='utf-8')
 finally:
  if server:server.shutdown();server.server_close()
  after=pins();changed=[k for k,v in before.items() if after.get(k)!=v]
  (a.out/'pins.json').write_text(json.dumps({'before':before,'after':after,'changedSource':changed},indent=2),encoding='utf-8')
 code=0 if result and result.get('status')=='passed' and not error and not changed else 1
 (a.out/'child-terminal.json').write_text(json.dumps({'exitCode':code,'seconds':time.monotonic()-started,'browserAndServerClosed':True}),encoding='utf-8')
 return code

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:return child(a)
 a.out.mkdir(parents=True,exist_ok=False);build_pets(a.out/'pets','maleCat');started=time.monotonic();timed=False
 with(a.out/'run.log').open('wb') as log:
  process=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (a.out/'process.json').write_text(json.dumps({'pid':process.pid,'watchdogSeconds':420}),encoding='utf-8')
  try:code=process.wait(timeout=420)
  except subprocess.TimeoutExpired:
   timed=True;subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],capture_output=True);code=process.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-started}),encoding='utf-8');return code
if __name__=='__main__':raise SystemExit(main())
