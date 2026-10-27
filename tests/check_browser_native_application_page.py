"""Actual page Start/Intro/20 ticks using the prepared bundle and production CSP.
--skip-pregame serves PETZ_SKIP_PREGAME=true and gives the page no input.
--worker opens the default worker runtime; otherwise ?runtime=main.
--fps N serves PETZ_FPS=N, then checks Options > Frame Rate and switches it live."""
import json,sys,threading,time
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer

def main(skip=False,worker=False,fps=None):
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'allowPrototype':True,'skipPregame':skip,'fps':fps or 60})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':1200,'height':900});requests=[];errors=[];failures=[];page.on('request',lambda r:requests.append(r.url));page.on('pageerror',lambda e:errors.append(str(e)));page.on('requestfailed',lambda r:(failures.append([r.url,r.failure]),print('Request failed:',r.url,r.failure,flush=True)));page.on('response',lambda r:print('HTTP failure:',r.status,r.url,flush=True) if r.status>=400 else None)
    response=page.goto(origin+('/' if worker else '/?runtime=main'));assert "'unsafe-eval'" not in response.headers.get('content-security-policy','')
    page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
    if not skip:page.get_by_role('button',name='Start game',exact=True).click()
    else:page.evaluate("()=>{window.seenDialogs=[];new MutationObserver(()=>{for(const d of document.querySelectorAll('[role=dialog]'))if(d.dataset.nativeDialogId&&!seenDialogs.includes(d.dataset.nativeDialogId))seenDialogs.push(d.dataset.nativeDialogId);}).observe(document.body,{childList:true,subtree:true});}")
    deadline=time.monotonic()+240;intro=[];offline=[];blocked=False;playing=None;result=None
    def block(route):offline.append(route.request.url);route.abort()
    while time.monotonic()<deadline:
     state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();if(s.error)return{error:s.error.stack??String(s.error)};if(s.phase==='playing'&&s.application.tick>=20){entryModule.applicationSession.stop();return entryModule.applicationSession.snapshot();}return s;}")
     if state.get('error'):raise RuntimeError(state['error'])
     if state['phase'] in ('initializing','playing','stopped') and not blocked:
      page.context.route('**/*',block);page.context.set_offline(True);blocked=True
     if state['phase']=='playing' and playing is None:playing=time.monotonic()
     if state['phase']=='stopped':result=state;break
     dialogs=page.locator('[role=dialog]')
     if not skip and dialogs.count():
      dialog=dialogs.last;identity=dialog.get_attribute('data-native-dialog-id');button=dialog.locator('[data-native-control-id="10001"]');finish=dialog.locator('[data-native-control-id="10002"]')
      if identity is not None and identity not in intro: # the splash window has no dialog id
       intro.append(identity)
       if button.count() and button.is_enabled():button.click()
       elif finish.count() and finish.is_enabled():finish.click()
       else:raise RuntimeError('Original Intro requires unsupported input')
     page.wait_for_timeout(100)
    assert result is not None,'Page did not complete20 ticks'
    # A worker Application publishes its stopped snapshot shortly after stop().
    page.wait_for_function("()=>entryModule.applicationSession.snapshot().application?.loop?.running===false");result=page.evaluate('()=>entryModule.applicationSession.snapshot()')
    assert page.evaluate('()=>entryModule.applicationSession.runtime.runtime??"main"')==('worker' if worker else 'main')
    if skip:intro=page.evaluate('seenDialogs')
    app=result['application'];assert app['phase']==2 and app['tick']>=20,app
    assert app['stack']=={'frames':0,'bytes':0} and app['display']['leases']==0,app
    assert app['messages']['timers']==0 and not app['messages']['faulted'],app
    assert intro==['2006','2007'],intro;assert not offline,offline;assert not errors,errors;assert not failures,failures
    assert not any(url.endswith('/prototype-app.js') or url.endswith('/simulation-clock.js') for url in requests),requests
    frame_rate=None
    if fps:
     # Port setting: the current rate is checked; another one applies at once and is kept per browser.
     def rates():
      page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click();page.locator('[data-ui-control="menu.options.frame_rate"]').click()
      return page.locator('[data-port-command="frame-rate"]')
     items=rates();checked=[items.nth(i).get_attribute('aria-checked') for i in range(items.count())]
     assert checked==[str(r==fps).lower() for r in (20,40,60)],checked
     other=20 if fps!=20 else 60;items.nth((20,40,60).index(other)).click()
     stored=page.evaluate("()=>localStorage.getItem('petz-port.frame-rate')");assert stored==str(other),stored
     items=rates();assert items.nth((20,40,60).index(other)).get_attribute('aria-checked')=='true';page.keyboard.press('Escape')
     frame_rate={'default':fps,'switchedTo':other}
    canvas=page.evaluate("()=>{const c=document.querySelector('[role=menubar]').parentElement.querySelector('canvas');const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<pixels.length;i+=4)colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);return{width:c.width,height:c.height,colors:colors.size};}")
    assert canvas['colors']>1,canvas
    print(json.dumps({'application':app,'canvas':canvas,'introPages':intro,'offlineRequests':offline,'observedPlayingSeconds':None if playing is None else time.monotonic()-playing,'skipPregame':skip,'frameRate':frame_rate}),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':
 args=sys.argv[1:];fps=int(args[args.index('--fps')+1]) if '--fps' in args else None
 main('--skip-pregame' in args,'--worker' in args,fps)
