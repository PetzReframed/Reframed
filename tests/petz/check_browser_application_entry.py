"""Page-entry ownership and real audio activation; runtime fidelity is tested separately."""
from tests.petz.native_manual_save import save_petz
from tests.petz.built_pets import names
from pathlib import Path
import hashlib,json,re
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).parents[2];ORIGIN='http://127.0.0.1:49338'
KEYS=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes']
def main():
 files={}
 def item(value):
  data=json.dumps(value).encode();digest=hashlib.sha256(data).hexdigest();files[digest+'.json']=data;return{'file':digest+'.json','size':len(data),'sha256':digest}
 manifest={'format':'petz-native-application-v1','strings':item({}),'entries':[dict(key=k,**item({'testKey':k})) for k in KEYS]}
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True,args=['--autoplay-policy=no-user-gesture-required'])
  try:
   requests=[];page=browser.new_page(viewport={'width':2540,'height':1253});page.on('pageerror',lambda error:print('Entry page error: '+str(error),flush=True))
   def route(request):
    path=request.request.url.removeprefix(ORIGIN).split('?',1)[0];requests.append(path)
    if path=='/':request.fulfill(content_type='text/html',body='<link rel="stylesheet" href="/petz/style.css"><body><p id="bootstrap-status" role="status">Loading</p><p id="old">Static markup</p><script type="module" src="/petz/app.js"></script></body>')
    elif path=='/seed':request.fulfill(content_type='text/html',body='<body>Ready</body>')
    elif path=='/petz/style.css':request.fulfill(content_type='text/css',body=(ROOT/'web'/'petz' / 'style.css').read_text('utf-8'))
    elif path in ('/tests/petz/browser-file-library.test.js','/tests/petz/test-pets.js'):request.fulfill(content_type='text/javascript',body=(ROOT/path[1:]).read_text('utf-8'))
    elif path=='/api/runtime-config':request.fulfill(content_type='application/json',body=json.dumps({'hidden':[],'disabled':[]}))
    # The stand-in application puts its menu bar in a stand-in main window, below the rows the page cuts off at the top of
    # the game (BROWSER_GAME_TOP: the real main window's border and caption strip), where the real menu bar is.
    elif path=='/petz/browser-native-application.js':request.fulfill(content_type='text/javascript',body="export async function createBrowserNativeApplication(o){if(o.audioContext.state!=='running'||Object.keys(o.payload).length!=="+str(len(KEYS))+")throw Error('Entry ownership');if((await o.petStorage.loadFiles()).length!==1)throw Error('Imported pet head missing');window.entryEvents=['prepared'];const {BROWSER_GAME_TOP}=await import('/shared/browser-game-area.js'),win=document.createElement('div'),strip=document.createElement('div'),menu=document.createElement('nav');Object.assign(win.style,{position:'absolute',inset:'0'});strip.style.height=BROWSER_GAME_TOP+'px';win.append(strip,menu);o.container.append(win);const root={},file={};(await import('/shared/browser-application-menu-platform.js')).createBrowserApplicationMenuPlatform({menuItems:h=>h===root?[{text:'File',children:file,flags:0}]:[]},{sendMessage:()=>0,playerFiles:o.onPlayerFilesRequest}).attachMenu(root,menu,root);window.requestImport=o.onImportRequest;window.reportAutosave=o.onAutosaveStatus;window.autosavePreference=o.petAutosave.snapshot();window.reportEntryFailure=o.onFailure;return{savePets:async()=>{window.manualSaveCalls=(window.manualSaveCalls??0)+1;if(window.failManualSave)throw Error('Retryable save failure');if(window.deferManualSave)await new Promise(resolve=>window.completeManualSave=resolve);return{saved:1,cancelled:false};},initialize:async()=>{entryEvents.push('initialized');if(window.failInitialization)o.onFailure(Error('Initialization callback failed'));return true;},start:()=>entryEvents.push('started'),stop:()=>{entryEvents.push('stopped');if(window.failStop)throw Error('Stop also failed');},snapshot:()=>({phase:2,tick:window.fakeTick??0,scene:'Family Room'}),currentTick:()=>window.fakeTick??0,redToyCarOut:()=>false};}")
    elif path=='/api/native-application/manifest.json':request.fulfill(content_type='application/json',body=json.dumps(manifest))
    elif path.startswith('/api/native-application/') and path.rsplit('/',1)[1] in files:request.fulfill(content_type='application/json',body=files[path.rsplit('/',1)[1]])
    elif re.fullmatch(r'/content/[a-z0-9-]+\.(?:json|md)',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='application/json' if path.endswith('.json') else 'text/markdown',body=(ROOT/'web'/path[1:]).read_text('utf-8'))
    elif re.fullmatch(r'/(?:vendor|petz|shared)/[a-z0-9-]+\.js',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='text/javascript',body=(ROOT/'web'/path[1:]).read_text('utf-8'))
    else:request.fulfill(status=404,body='No test resource')
   page.route(ORIGIN+'/**',route)
   page.goto(ORIGIN+'/seed')
   fixture=bytes(page.evaluate("async()=>Array.from((await import('/tests/petz/browser-file-library.test.js')).petFixture())"))
   pet_file=names()['adopted']+'.pet'  # the fixture pet's name (tests/petz/test-pets.js)
   page.evaluate("""async ({name, bytes}) => {
    const {openBrowserNativePetStorage} = await import('/petz/browser-native-pet-storage.js');
    const store = await openBrowserNativePetStorage();
    const now = Math.floor(Date.now() / 1000);
    try { await store.commit({name, bytes: Uint8Array.from(bytes), stat: {ctime: now, mtime: now}, expectedId: null}); }
    finally { store.close(); }
   }""", {'name': pet_file, 'bytes': list(fixture)})
   requests.clear()
   page.add_init_script("window.loadingTexts=[];window.loadingTips=[];new MutationObserver(()=>{const text=document.querySelector('[aria-label=\"Petz game\"]+div [role=status]');const status=text?.dataset?.loadingStatus??text?.textContent;const tip=text?.querySelector('.petz-loading-label')?.textContent;if(text&&!text.hidden&&status&&loadingTexts.at(-1)!==status)loadingTexts.push(status);if(text&&!text.hidden&&tip&&loadingTips.at(-1)!==tip)loadingTips.push(tip);}).observe(document,{subtree:true,childList:true,characterData:true,attributes:true});")
   page.goto(ORIGIN+'/')
   page.wait_for_function("window.entryEvents?.includes('started')")
   assert page.locator('h1').count()==0;assert page.get_by_role('button',name='Import pet').count()==0
   # Pre-start/loading expands to full window until the first scene update completes.
   pre_frame=page.get_by_label('Petz game').bounding_box()
   assert pre_frame['width']==2540,pre_frame
   assert page.get_by_label('Petz game').evaluate('(e)=>e.parentElement.scrollWidth===e.parentElement.clientWidth')
   assert page.evaluate('entryEvents')==['prepared','initialized','started'];assert page.locator('#old').count()==0
   assert page.get_by_role('button',name='Run').is_hidden()
   # Loading status follows real loader events and startup phases while the splash bar shows original Petz 5 tips.
   session="(await import('/petz/app.js')).applicationSession"
   assert page.evaluate(f"async()=>{session}.snapshot().loading")=='Building Family Room…'
   texts=page.evaluate('loadingTexts');tips=page.evaluate('loadingTips');kinds=[t for t in texts if not t.startswith(('Loading ','Verifying '))]
   assert texts[0]=='Loading game engine and files…' and kinds[-3:]==['Preparing game resources…','Starting native application…','Building Family Room…'],texts
   assert any(t.startswith('Loading breeds (file ') and ' MB (' in t for t in texts) and any(t.startswith('Verifying resource strings') for t in texts),texts
   assert tips and all(not tip.startswith('Loading ') for tip in tips),tips
   page.evaluate("async()=>{window.entryProbe=(await import('/petz/app.js')).applicationSession;window.fakeTick=1;}");page.wait_for_function("()=>entryProbe.snapshot().loading===null")
   frame=page.get_by_label('Petz game').bounding_box()
   assert frame['width']==1024 and abs(frame['x']+frame['width']/2-1270)<2,frame
   assert page.locator('[aria-label="Petz game"]+div').evaluate('e=>getComputedStyle(e).display')=='none'
   # File > Import From > Petz 5... asks the page to pick a file (the row is in the File menu where Local Files cannot be
   # opened; its Petz folder imports otherwise; the menu itself is checked in the real game).
   with page.expect_file_chooser() as chooser:page.evaluate('requestImport()')
   chooser.value.set_files({'name':'Second.pet','mimeType':'application/octet-stream','buffer':fixture});page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for()
   assert page.get_by_role('button',name='Save Petz',exact=True).count()==0
   assert page.evaluate('autosavePreference')=={'enabled':True,'intervalSeconds':60}
   page.evaluate('window.failManualSave=true');save_petz(page)
   page.get_by_role('alert').filter(has_text='Saving could not finish.').wait_for()
   page.evaluate('window.failManualSave=false;window.deferManualSave=true');save_petz(page)
   page.locator('[role=menubar] [data-ui-control="menu.file"]:visible').click()
   save_row=page.get_by_role('menuitem',name='Save Petz',exact=True)
   page.wait_for_function("()=>document.querySelector('[data-port-command=save]')?.disabled===true")
   assert page.evaluate('manualSaveCalls')==2
   page.evaluate('window.completeManualSave();window.deferManualSave=false')
   page.get_by_role('status').filter(has_text='Saved 1 pet in this browser.').wait_for()
   page.wait_for_function("()=>document.querySelector('[data-port-command=save]')?.disabled===false")
   page.keyboard.press('Escape')
   page.evaluate("reportAutosave({state:'failed',saved:1,failed:1})")
   page.get_by_role('alert').filter(has_text='Autosave could not save all active pets').wait_for()
   page.evaluate("reportAutosave({state:'saved',saved:2,failed:0})")
   assert page.get_by_role('alert').filter(has_text='Autosave could not save all active pets').is_hidden()
   count=len(requests);page.evaluate("window.failStop=true;window.dispatchEvent(new ErrorEvent('error',{error:Error('Runtime failure'),message:'Runtime failure'}))")
   # A fatal failure opens the crash popup over the stopped game (browser-crash-dialog.js); it names the code and the message.
   crash=page.get_by_role('dialog',name='Game error report',exact=True);assert crash.is_visible();assert page.evaluate('entryEvents.at(-1)')=='stopped';assert len(requests)==count;assert page.evaluate("async()=>(await import('/petz/app.js')).applicationSession.snapshot().error.message")=='Runtime failure'
   report=page.get_by_role('textbox',name='Error report',include_hidden=True);text=report.input_value()
   code=re.search(r'^Code: (RF-[0-9A-F]{8})$',text,re.MULTILINE).group(1)
   assert code in crash.inner_text() and 'Runtime failure' in crash.inner_text()
   assert 'Scene: Family Room' in text and 'Phase: playing' in text and 'Stack:' in text,text
   page.context.grant_permissions(['clipboard-read','clipboard-write'])
   page.get_by_role('button',name='Copy error report',exact=True).click();page.get_by_role('status').filter(has_text='Copied.').wait_for()
   copied=page.evaluate('navigator.clipboard.readText()');assert copied.replace('\r\n','\n')==text,(repr(copied),repr(text))
   # Permission-denied/unavailable clipboard leaves the full report selected for ordinary Ctrl+C.
   page.evaluate("Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async()=>{throw new DOMException('Denied','NotAllowedError');}})")
   page.get_by_role('button',name='Copy error report',exact=True).click();page.get_by_role('status').filter(has_text='Press Ctrl+C').wait_for()
   assert report.is_visible() and report.evaluate('(e)=>e.selectionStart===0 && e.selectionEnd===e.value.length')
   page.evaluate("reportEntryFailure(Error('Secondary failure'))");assert report.input_value()==text
   assert len(requests)==count
   page.close()
   # A fatal callback during initialization stays terminal even if its owner later fulfills.
   page=browser.new_page(viewport={'width':2540,'height':1253});page.route(ORIGIN+'/**',route)
   page.add_init_script('window.failInitialization=true');page.goto(ORIGIN+'/')
   page.get_by_role('button',name='Run',exact=True).wait_for()
   page.locator('input[type=file]').set_input_files({'name':'Startup.pet','mimeType':'application/octet-stream','buffer':fixture})
   page.get_by_role('status').filter(has_text='Pet imported.').wait_for()
   page.get_by_role('button',name='Run',exact=True).click()
   page.get_by_role('button',name='Copy error report',exact=True).wait_for()
   terminal=page.evaluate(f'async()=>({{snapshot:{session}.snapshot(),events:entryEvents}})')
   assert terminal['snapshot']['phase']=='failed' and terminal['events']==['prepared','initialized'],terminal
   assert 'Initialization callback failed' in page.get_by_role('dialog',name='Game error report',exact=True).inner_text()
   assert page.get_by_role('button',name='Save Petz',exact=True).count()==0
   assert 'Phase: initializing' in page.get_by_role('textbox',name='Error report',include_hidden=True).input_value()
   page.close()
   print('Application entry: native page import, Run overlay, loading progress, page-side import picker, real AudioContext activation, verified preload before initialization/start, and runtime-fault UI passed.')
  finally:browser.close()
if __name__=='__main__':main()
