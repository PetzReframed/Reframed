"""Actual page Run/Intro/20 ticks using the prepared bundle and production CSP.
Loading text in the game frame must follow the loader and startup phases and
be gone once the game plays.
--skip-pregame serves PETZ_SKIP_PREGAME=true and gives the page no input.
--worker opens the default worker runtime; otherwise ?runtime=main.
--fps N serves PETZ_FPS=N (General Options' Presentation FPS is checked by
check_browser_general_options_port_settings).
--import-pet imports a temporary copy of the test male dog (built for the run) through the port's
File > Import From > Petz 5... item and checks the stored copy. That row is in the
File menu where Local Files cannot be opened, so the page is served with Local
Files hidden then (the import runs once the game is stopped and the page offline,
where the window could not open anyway); the Petz folder's upload of a Petz 5 pet
is tests/petz/check_browser_local_files_petz.py's."""
import json,shutil,sys,tempfile,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer

def sample_pet():
 """The male dog of tests/petz/test-pets.js, built through the port's adoption (tests/petz/built_pets.py)."""
 from tests.petz.built_pets import pet_files
 return pet_files('maleDog')['maleDog']
LOADING_TEXTS="""()=>{window.loadingTexts=[];new MutationObserver(()=>{const text=document.querySelector('[aria-label="Petz game"]+div [role=status]');if(text&&!text.hidden&&loadingTexts.at(-1)!==text.textContent)loadingTexts.push(text.textContent);}).observe(document,{subtree:true,childList:true,characterData:true,attributes:true});}"""

def main(skip=False,worker=False,fps=None,import_pet=False,viewport_width=1200,viewport_height=900):
 base=handler_for(load_project_assets(),runtime_config={'hidden':['menu.file.local_files'] if import_pet else [],'disabled':[],'skipPregame':skip,'fps':fps or 60})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':viewport_width,'height':viewport_height});requests=[];errors=[];failures=[];page.on('request',lambda r:requests.append(r.url));page.on('pageerror',lambda e:errors.append(str(e)));page.on('requestfailed',lambda r:(failures.append([r.url,r.failure]),print('Request failed:',r.url,r.failure,flush=True)));page.on('response',lambda r:print('HTTP failure:',r.status,r.url,flush=True) if r.status>=400 else None)
    page.add_init_script(f'({LOADING_TEXTS})()')
    response=page.goto(origin+('/petz/' if worker else '/petz/?runtime=main'));assert "'unsafe-eval'" not in response.headers.get('content-security-policy','')
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    if not skip:page.get_by_role('button',name='Run',exact=True).click()
    else:page.evaluate("()=>{window.seenDialogs=[];new MutationObserver(()=>{for(const d of document.querySelectorAll('[role=dialog]'))if(d.dataset.nativeDialogId&&!seenDialogs.includes(d.dataset.nativeDialogId))seenDialogs.push(d.dataset.nativeDialogId);}).observe(document.body,{childList:true,subtree:true});}")
    deadline=time.monotonic()+240;intro=[];blocked=False;playing=None;result=None
    while time.monotonic()<deadline:
     state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();if(s.error)return{error:s.error.stack??String(s.error)};if(s.phase==='playing'&&s.application.tick>=20){entryModule.applicationSession.stop();return entryModule.applicationSession.snapshot();}return s;}")
     if state.get('error'):raise RuntimeError(state['error'])
     if state['phase'] in ('initializing','playing','stopped') and not blocked:
      # Routing disables the HTTP cache in Playwright; offline mode alone permits cached codec worker modules.
      page.context.set_offline(True);blocked=True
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
    assert intro==['2006'],intro;assert blocked; assert not errors,errors;assert not failures,failures
    assert not any(url.endswith('/petz/simulation-clock.js') for url in requests),requests
    texts=page.evaluate('loadingTexts');phases=[t for t in texts if not t.startswith(('Loading ','Verifying ','Preparing game files ('))]
    phases=[text for i,text in enumerate(phases) if i==0 or text!=phases[i-1]]
    assert phases[-3:]==['Preparing game resources…','Starting native application…',f"Building {app['scene']}…"],texts
    assert any(t.startswith('Loading resource data (file ') and ' MB (' in t for t in texts) and any(t.startswith('Verifying resource data') for t in texts),texts
    assert page.evaluate('()=>entryModule.applicationSession.snapshot().loading') is None
    imported=None
    if import_pet:
     # Port item: the worker's menu asks the page, which opens the file picker and stores the pet (Local Files hidden).
     with tempfile.TemporaryDirectory() as folder:
      copy=Path(folder)/'ImportedSample.pet';shutil.copyfile(sample_pet(),copy)
      page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click();page.locator('[data-ui-control="menu.file.import_from"]').click()
      item=page.locator('[data-port-command="import-pet"]');assert item.get_attribute('data-ui-command')=='61100' and item.inner_text()=='Petz 5...'
      with page.expect_file_chooser() as chooser:item.click()
      chooser.value.set_files(str(copy));page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for()
      stored=page.evaluate("""async name=>{const storage=await (await import('/petz/browser-native-pet-storage.js')).openBrowserNativePetStorage();try{return (await storage.loadFiles()).filter(f=>f.name===name).map(f=>f.bytes.length);}finally{storage.close();}}""",copy.name)
      assert stored==[copy.stat().st_size],stored;imported={'name':copy.name,'bytes':stored[0]}
    canvas=page.evaluate("()=>{const c=document.querySelector('[role=menubar]').parentElement.querySelector('canvas');const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<pixels.length;i+=4)colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);return{width:c.width,height:c.height,colors:colors.size};}")
    assert canvas['colors']>1,canvas
    if viewport_width>=1056:
     geometry=page.get_by_label('Petz game').evaluate('(e)=>({center:e.getBoundingClientRect().x+e.clientWidth/2,scroll:e.parentElement.scrollWidth,client:e.parentElement.clientWidth})');assert geometry['scroll']==geometry['client'] and abs(geometry['center']-viewport_width/2)<2,geometry
    logical=page.locator('[aria-label="Petz game"]').evaluate('(e)=>({width:e.clientWidth,height:e.clientHeight})');assert logical=={'width':1024,'height':768},logical
    print(json.dumps({'browserViewport':{'width':viewport_width,'height':viewport_height},'logicalWorkspace':logical,'application':app,'canvas':canvas,'loadingPhases':phases,'loadingTexts':len(texts),'importedPet':imported,'introPages':intro,'offline':blocked,'observedPlayingSeconds':None if playing is None else time.monotonic()-playing,'skipPregame':skip,'servedFps':fps}),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':
 args=sys.argv[1:];fps=int(args[args.index('--fps')+1]) if '--fps' in args else None
 width=int(args[args.index('--viewport-width')+1]) if '--viewport-width' in args else 1200
 height=int(args[args.index('--viewport-height')+1]) if '--viewport-height' in args else 900
 main('--skip-pregame' in args,'--worker' in args,fps,'--import-pet' in args,width,height)
