"""Page-entry ownership and real audio activation; runtime fidelity is tested separately."""
from pathlib import Path
import hashlib,json,re
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).parents[1];ORIGIN='http://127.0.0.1:49338'
KEYS=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes']
def main():
 files={}
 def item(value):
  data=json.dumps(value).encode();digest=hashlib.sha256(data).hexdigest();files[digest+'.json']=data;return{'file':digest+'.json','size':len(data),'sha256':digest}
 manifest={'format':'petz-native-application-v1','strings':item({}),'entries':[dict(key=k,**item({'testKey':k})) for k in KEYS]}
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True)
  try:
   requests=[];page=browser.new_page(viewport={'width':2540,'height':1253})
   def route(request):
    path=request.request.url.removeprefix(ORIGIN).split('?',1)[0];requests.append(path)
    if path=='/':request.fulfill(content_type='text/html',body='<link rel="stylesheet" href="/style.css"><body><p id="old">Static markup</p><script type="module" src="/app.js"></script></body>')
    elif path=='/style.css':request.fulfill(content_type='text/css',body=(ROOT/'web'/'style.css').read_text('utf-8'))
    elif path=='/tests/browser-file-library.test.js':request.fulfill(content_type='text/javascript',body=(ROOT/path[1:]).read_text('utf-8'))
    elif path=='/api/runtime-config':request.fulfill(content_type='application/json',body=json.dumps({'hidden':[],'disabled':[]}))
    elif path=='/browser-native-application.js':request.fulfill(content_type='text/javascript',body="export async function createBrowserNativeApplication(o){if(o.audioContext.state!=='running'||Object.keys(o.payload).length!=="+str(len(KEYS))+")throw Error('Entry ownership');if((await o.petStorage.loadFiles()).length!==1)throw Error('Imported pet head missing');window.entryEvents=['prepared'];window.requestImport=o.onImportRequest;window.reportEntryFailure=o.onFailure;return{savePets:async()=>({saved:1,cancelled:false}),initialize:async()=>{entryEvents.push('initialized');if(window.failInitialization)o.onFailure(Error('Initialization callback failed'));return true;},start:()=>entryEvents.push('started'),stop:()=>{entryEvents.push('stopped');if(window.failStop)throw Error('Stop also failed');},snapshot:()=>({phase:2,tick:window.fakeTick??0,scene:'Family Room'})};}")
    elif path=='/api/native-application/manifest.json':request.fulfill(content_type='application/json',body=json.dumps(manifest))
    elif path.startswith('/api/native-application/') and path.rsplit('/',1)[1] in files:request.fulfill(content_type='application/json',body=files[path.rsplit('/',1)[1]])
    elif re.fullmatch(r'/content/[a-z0-9-]+\.(?:json|md)',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='application/json' if path.endswith('.json') else 'text/markdown',body=(ROOT/'web'/path[1:]).read_text('utf-8'))
    elif re.fullmatch(r'/(?:vendor/)?[a-z0-9-]+\.js',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='text/javascript',body=(ROOT/'web'/path[1:]).read_text('utf-8'))
    else:request.fulfill(status=404,body='No test resource')
   page.route(ORIGIN+'/**',route);page.goto(ORIGIN+'/')
   # No page title or Import pet button; Run is centred over the game frame.
   page.get_by_role('button',name='Run',exact=True).wait_for();assert page.locator('h1').count()==0;assert page.get_by_role('button',name='Import pet').count()==0
   frame=page.get_by_label('Petz game').bounding_box();run=page.get_by_role('button',name='Run',exact=True).bounding_box()
   assert frame['width']==1024 and abs(frame['x']+frame['width']/2-1270)<2,frame
   assert page.get_by_label('Petz game').evaluate('(e)=>e.parentElement.scrollWidth===e.parentElement.clientWidth')
   assert abs((run['x']+run['width']/2)-(frame['x']+frame['width']/2))<2 and abs((run['y']+run['height']/2)-(frame['y']+frame['height']/2))<2,(frame,run)
   page.evaluate("()=>{window.loadingTexts=[];new MutationObserver(()=>{const text=document.querySelector('[aria-label=\"Petz game\"]+div [role=status]');if(text&&!text.hidden&&loadingTexts.at(-1)!==text.textContent)loadingTexts.push(text.textContent);}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true});}")
   fixture=bytes(page.evaluate("async()=>Array.from((await import('/tests/browser-file-library.test.js')).petFixture())"))
   page.locator('input[type=file]').set_input_files({'name':'Mittens.pet','mimeType':'application/octet-stream','buffer':fixture});page.get_by_role('status').filter(has_text='Pet imported.').wait_for()
   page.locator('input[type=file]').set_input_files({'name':'Mittens.pet','mimeType':'application/octet-stream','buffer':fixture});page.get_by_role('alert').filter(has_text='already stored').wait_for()
   page.get_by_role('button',name='Run').click();page.wait_for_function("window.entryEvents?.includes('started')")
   assert page.evaluate('entryEvents')==['prepared','initialized','started'];assert page.locator('#old').count()==0
   assert page.get_by_role('button',name='Run').is_hidden()
   # Loading text follows real loader events and startup phases, then stays until the first update has run.
   session="(await import('/app.js')).applicationSession"
   assert page.evaluate(f"async()=>{session}.snapshot().loading")=='Building Family Room…'
   texts=page.evaluate('loadingTexts');kinds=[t for t in texts if not t.startswith(('Loading ','Verifying '))]
   assert texts[0]=='Loading game files…' and kinds[-3:]==['Preparing game resources…','Starting native application…','Building Family Room…'],texts
   assert any(t.startswith('Loading breeds (file ') and ' MB (' in t for t in texts) and any(t.startswith('Verifying resource strings') for t in texts),texts
   page.evaluate('window.fakeTick=1');page.wait_for_function(f"async()=>{session}.snapshot().loading===null")
   assert page.locator('[aria-label="Petz game"]+div').evaluate('e=>getComputedStyle(e).display')=='none'
   # File > Import From > Petz 5 Pet asks the page to pick a file (the menu itself is checked in the real game).
   with page.expect_file_chooser() as chooser:page.evaluate('requestImport()')
   chooser.value.set_files({'name':'Second.pet','mimeType':'application/octet-stream','buffer':fixture});page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for()
   page.get_by_role('button',name='Save pets',exact=True).click();page.get_by_role('status').filter(has_text='Saved 1 pet in this browser.').wait_for()
   count=len(requests);page.evaluate("window.failStop=true;window.dispatchEvent(new ErrorEvent('error',{error:Error('Runtime failure'),message:'Runtime failure'}))")
   assert page.get_by_role('alert').is_visible();assert page.evaluate('entryEvents.at(-1)')=='stopped';assert len(requests)==count;assert page.evaluate("async()=>(await import('/app.js')).applicationSession.snapshot().error.message")=='Runtime failure'
   report=page.get_by_role('textbox',name='Error report',include_hidden=True);text=report.input_value()
   code=re.search(r'^Code: (RF-[0-9A-F]{8})$',text,re.MULTILINE).group(1)
   assert code in page.get_by_role('alert').inner_text() and 'Runtime failure' in page.get_by_role('alert').inner_text()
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
   assert 'Initialization callback failed' in page.get_by_role('alert').inner_text()
   assert page.get_by_role('button',name='Save pets',exact=True).is_hidden()
   assert 'Phase: initializing' in page.get_by_role('textbox',name='Error report',include_hidden=True).input_value()
   page.close()
   print('Application entry: native page import, Run overlay, loading progress, page-side import picker, real AudioContext activation, verified preload before initialization/start, and runtime-fault UI passed.')
  finally:browser.close()
if __name__=='__main__':main()
