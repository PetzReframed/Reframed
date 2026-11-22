"""Trusted mobile touch File transfers on the production idle page, without engine startup.

This intentionally covers the idle page and post-restore idle reload. Native
Close and the resulting closed page belong to the full engine File checker.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,hashlib,io,json,threading,zipfile,subprocess,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer

# Valid 2x2, 24-bit PetzPix BMP; generated fixture, no external photo.
PHOTO=bytes([0x42,0x4d,70,0,0,0,0,0,0,0,54,0,0,0,40,0,0,0,2,0,0,0,2,0,0,0,1,0,24,0,0,0,0,0,16,0,0,0])+bytes(16)+bytes([9,8,7,6,5,4,0,0,3,2,1,0,1,2,0,0])
SEED="""async bytes=>{const {openBrowserNativePhotoStorage}=await import('/shared/browser-native-photo-storage.js'),s=await openBrowserNativePhotoStorage();try{await s.commit({name:'petz0.bmp',bytes:Uint8Array.from(bytes),stat:{ctime:1700000100,mtime:1700000200},expectedId:null});}finally{s.close();}}"""
READ="""async()=>{const {openBrowserNativePhotoStorage}=await import('/shared/browser-native-photo-storage.js'),s=await openBrowserNativePhotoStorage();try{return(await s.loadFiles()).map(f=>({path:f.path,id:f.id,stat:f.stat,bytes:Array.from(f.bytes)}));}finally{s.close();}}"""
TOUCH={}
def tap(page,locator):
 locator.wait_for(state='visible');box=locator.bounding_box();assert box and box['width']>0 and box['height']>0,box
 x,y=box['x']+box['width']/2,box['y']+box['height']/2
 viewport=page.viewport_size;assert 0<=x<viewport['width'] and 0<=y<viewport['height'],box
 assert locator.evaluate('(e,p)=>e===document.elementFromPoint(p.x,p.y)||e.contains(document.elementFromPoint(p.x,p.y))',{'x':x,'y':y}),box
 TOUCH[page].send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
 TOUCH[page].send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})

def orientations(page,panel,out,label):
 rows=[]
 panel.evaluate('e=>{e.__testInput=e.querySelector("input");e.__testFile=e.__testInput?.files[0]??null;}')
 page.set_viewport_size({'width':1200,'height':850});page.wait_for_timeout(100)
 desktop=panel.evaluate('e=>({font:getComputedStyle(e).fontSize,buttons:[...e.querySelectorAll("button:not(.nd-close),a.nd-push")].map(b=>({width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height,font:getComputedStyle(b).fontSize}))})')
 assert desktop['font']=='11px' and all(b['width']==75 and b['height']==23 and b['font']=='11px' for b in desktop['buttons']),desktop
 for width,height in [(390,844),(844,390)]:
  page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(100)
  row=panel.evaluate('e=>{const r=e.getBoundingClientRect();return {rect:[r.left,r.top,r.right,r.bottom],viewport:[innerWidth,innerHeight],scroll:[e.scrollWidth,e.clientWidth],textFonts:[...e.querySelectorAll("h2,p,label")].map(x=>getComputedStyle(x).fontSize),closeBox:[...e.querySelectorAll(".nd-close")].map(x=>[x.getBoundingClientRect().width,x.getBoundingClientRect().height]),controls:[...e.querySelectorAll("button:not(.nd-close),input,select,a")].map(x=>{const b=x.getBoundingClientRect();return {tag:x.tagName,rect:[b.left,b.top,b.right,b.bottom],font:getComputedStyle(x).fontSize,scrollWidth:x.scrollWidth,clientWidth:x.clientWidth,scrollHeight:x.scrollHeight,clientHeight:x.clientHeight};})};}')
  l,t,r,b=row['rect'];assert l>=0 and t>=0 and r<=width+1 and b<=height+1,row
  assert row['scroll'][0]<=row['scroll'][1]+1,row
  assert all(float(font.removesuffix('px'))>=16 for font in row['textFonts']),row
  assert all(w>=44 and h>=44 for w,h in row['closeBox']),row  # Back Up's caption close box (a picture, no text)
  for control in row['controls']:
   l,t,r,b=control['rect'];assert l>=0 and t>=0 and r<=width+1 and b<=height+1,control
   assert b-t>=44 and float(control['font'].removesuffix('px'))>=16,control
   assert control['scrollWidth']<=control['clientWidth']+1 and control['scrollHeight']<=control['clientHeight']+1,control
  hover=panel.locator('.nd-push:not(:disabled)').first
  hover.hover()
  hovered=hover.evaluate('e=>({height:e.getBoundingClientRect().height,font:getComputedStyle(e).fontSize,whiteSpace:getComputedStyle(e).whiteSpace,overflow:getComputedStyle(e).overflow,sw:e.scrollWidth,cw:e.clientWidth,sh:e.scrollHeight,ch:e.clientHeight})')
  assert hovered['height']>=44 and hovered['font']=='16px' and hovered['whiteSpace']=='normal' and hovered['sw']<=hovered['cw']+1 and hovered['sh']<=hovered['ch']+1,hovered
  row['hover']=hovered
  assert panel.evaluate('e=>e.open&&e.__testInput===e.querySelector("input")&&e.__testFile===(e.__testInput?.files[0]??null)')
  page.screenshot(path=str(out/f'{label}-{width}x{height}.png'));rows.append(row)
 page.set_viewport_size({'width':1200,'height':850});page.wait_for_timeout(100)
 restored=panel.evaluate('e=>({font:getComputedStyle(e).fontSize,buttons:[...e.querySelectorAll("button:not(.nd-close),a.nd-push")].map(b=>({width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height,font:getComputedStyle(b).fontSize}))})')
 assert restored==desktop,(desktop,restored)
 assert panel.evaluate('e=>e.open&&e.__testInput===e.querySelector("input")&&e.__testFile===(e.__testInput?.files[0]??null)')
 page.screenshot(path=str(out/f'{label}-desktop-restored.png'));rows.append({'desktopBefore':desktop,'desktopRestored':restored,'sameInputAndFile':True})
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(100)
 return rows

def idle(page):
 page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
 page.wait_for_function("()=>entryModule.applicationSession?.snapshot().phase==='idle'",timeout=30000)
 state=page.evaluate('entryModule.applicationSession.snapshot()');assert state['phase']=='idle' and state['application'] is None,state
 # No engine worker; the picture codec's worker (browser-picture-keep-worker.js), started for a photo's JPEG XL package
 # and ended a few seconds after its last job, is not the engine.
 assert not [w.url for w in page.workers if not w.url.endswith('/shared/browser-picture-keep-worker.js')],[w.url for w in page.workers]
 assert page.get_by_role('button',name='Run',exact=True).is_visible()
 return state

def panel(page,kind):
 tap(page,page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True))
 tap(page,page.locator('[data-port-command="'+kind+'"]'))
 p=page.locator('[data-player-transfer="'+kind+'"]');p.wait_for(state='visible');return p

def restore(page,data):
 p=panel(page,'restore');p.locator('input[type=file]').set_input_files({'name':'photo-backup.zip','mimeType':'application/zip','buffer':data})
 with page.expect_navigation(wait_until='domcontentloaded',timeout=30000):tap(page,p.get_by_role('button',name='Restore and reload',exact=True))
 return idle(page)

def run(browser,origin,out):
 result={'scope':'Chromium touch emulation; set_input_files bypasses physical OS picker; no running-game/native Close or physical-phone claim','geometry':[],'status':'running'};requests=[];errors=[];touches=[]
 def watch(page):
  page.expose_function("__recordTransferTouch",lambda row:touches.append(row));page.add_init_script("addEventListener('pointerdown',e=>{if(e.pointerType==='touch')__recordTransferTouch({trusted:e.isTrusted,type:e.pointerType});},true);");page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url))
  page.goto(origin);TOUCH[page]=page.context.new_cdp_session(page);return idle(page)
 def save(): (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True);page=context.new_page()
 try:
  result['beforeRun']=watch(page);page.evaluate(SEED,list(PHOTO));seed=page.evaluate(READ)
  p=panel(page,'backup');p.get_by_role('link',name='Download',exact=True).wait_for(state='visible');result['geometry']+=orientations(page,p,out,'backup');link=p.get_by_role('link',name='Download',exact=True)
  with page.expect_download(timeout=30000) as pending:tap(page,link)
  download=pending.value;data=Path(download.path()).read_bytes()
  with zipfile.ZipFile(io.BytesIO(data)) as archive:assert archive.read('Photos/petz0.bmp')==PHOTO;result['members']=archive.namelist()
  result['filename']=download.suggested_filename;page.screenshot(path=str(out/'idle-backup.png'));tap(page,p.get_by_role('button',name='Close',exact=True));idle(page)
  p=panel(page,'restore');p.locator('input[type=file]').set_input_files({'name':'cancel-photo.zip','mimeType':'application/zip','buffer':data});result['geometry']+=orientations(page,p,out,'restore');tap(page,p.get_by_role('button',name='Close',exact=True));idle(page);assert page.evaluate(READ)==seed
  p=panel(page,'restore');p.locator('input[type=file]').set_input_files({'name':'invalid.zip','mimeType':'application/zip','buffer':b'not a ZIP'});tap(page,p.get_by_role('button',name='Restore and reload',exact=True));p.wait_for(state='visible');page.wait_for_function("()=>document.querySelector('[data-player-transfer=restore] [role=status]')?.textContent.length>0")
  result['invalid']=p.locator('[role=status]').inner_text();assert page.evaluate(READ)==seed;result['geometry']+=orientations(page,p,out,'invalid-restore');tap(page,p.get_by_role('button',name='Close',exact=True));idle(page)
 except BaseException as error:
  failure(page,result,out,'source',error);raise
 finally:
  try:context.close()
  except Exception as cleanup_error:
   result['contextCloseError']=repr(cleanup_error)
   if result.get('status')!='failed':raise
  finally:TOUCH.pop(page,None);save()
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True);page=context.new_page()
 try:
  watch(page);page.set_viewport_size({'width':844,'height':390});assert page.evaluate(READ)==[];result['restoredIdle']=restore(page,data);first=page.evaluate(READ);assert first==seed
  page.set_viewport_size({'width':390,'height':844});result['duplicateIdle']=restore(page,data);assert page.evaluate(READ)==first;result['photoSha256']=hashlib.sha256(bytes(first[0]['bytes'])).hexdigest();result['exactPhotoAndMetadata']=True
  # Reopen after the second navigation: catches stale transfer ownership/menu
  # callbacks independently of native startup prompts or active-game state.
  p=panel(page,'backup');p.get_by_role('link',name='Download',exact=True).wait_for(state='visible');page.screenshot(path=str(out/'restored-idle-backup.png'));tap(page,p.get_by_role('button',name='Close',exact=True));idle(page)
  assert not errors,errors;assert not any('browser-native-application-worker.js' in url or '/native-application/' in url for url in requests),requests
  assert touches and all(row['trusted'] and row['type']=='touch' for row in touches),touches
  result.update(status='passed',engineStarted=False,workerCount=len(page.workers),pageErrors=errors,trustedTouch=touches)
 except BaseException as error:
  failure(page,result,out,'restore',error);raise
 finally:
  try:context.close()
  except Exception as cleanup_error:
   result['contextCloseError']=repr(cleanup_error)
   if result.get('status')!='failed':raise
  finally:TOUCH.pop(page,None);save()
 return result

def failure(page,result,out,stage,error):
 result.update(status='failed',failureStage=stage,error=repr(error),traceback=traceback.format_exc())
 for name,action in [('screenshot',lambda:page.screenshot(path=str(out/(stage+'-failure.png')))),('state',lambda:page.evaluate('entryModule.applicationSession.snapshot()'))]:
  try:result['failure'+name.title()]=action() if name=='state' else bool(action())
  except Exception as secondary:result['failure'+name.title()+'Error']=repr(secondary)

def child(a):
 paths=list((ROOT/'web').rglob('*.js'))+list((ROOT/'server').rglob('*.py'))+[ROOT/'web/content/ui-en.json',Path(__file__)];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths};before=pins()
 result=None;error=None;server=None;started=time.monotonic()
 try:
  base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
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
 a.out.mkdir(parents=True,exist_ok=False);started=time.monotonic();timed=False
 with(a.out/'run.log').open('wb') as log:
  process=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (a.out/'process.json').write_text(json.dumps({'pid':process.pid,'watchdogSeconds':180}),encoding='utf-8')
  try:code=process.wait(timeout=180)
  except subprocess.TimeoutExpired:
   timed=True;subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],capture_output=True);code=process.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-started}),encoding='utf-8');return code
if __name__=='__main__':raise SystemExit(main())
