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
   for native in [False,True]:
    requests=[];page=browser.new_page()
    def route(request):
     path=request.request.url.removeprefix(ORIGIN).split('?',1)[0];requests.append(path)
     if path=='/':request.fulfill(content_type='text/html',body='<body><p id="old">Prototype markup</p><script type="module" src="/app.js"></script></body>')
     elif path=='/tests/browser-file-library.test.js':request.fulfill(content_type='text/javascript',body=(ROOT/path[1:]).read_text('utf-8'))
     elif path=='/api/runtime-config':request.fulfill(content_type='application/json',body=json.dumps({'hidden':[],'disabled':[],'allowPrototype':True}))
     elif path=='/prototype-app.js':request.fulfill(content_type='text/javascript',body='window.prototypeStarted=true;')
     elif path=='/browser-native-application.js':request.fulfill(content_type='text/javascript',body="export async function createBrowserNativeApplication(o){if(o.audioContext.state!=='running'||Object.keys(o.payload).length!=="+str(len(KEYS))+")throw Error('Entry ownership');if((await o.petStorage.loadFiles()).length!==1)throw Error('Imported pet head missing');window.entryEvents=['prepared'];return{savePets:async()=>({saved:1,cancelled:false}),initialize:async()=>{entryEvents.push('initialized');return true;},start:()=>entryEvents.push('started'),stop:()=>{entryEvents.push('stopped');if(window.failStop)throw Error('Stop also failed');},snapshot:()=>({phase:2})};}")
     elif path=='/api/native-application/manifest.json':request.fulfill(content_type='application/json',body=json.dumps(manifest))
     elif path.startswith('/api/native-application/') and path.rsplit('/',1)[1] in files:request.fulfill(content_type='application/json',body=files[path.rsplit('/',1)[1]])
     elif re.fullmatch(r'/(?:vendor/)?[a-z0-9-]+\.js',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='text/javascript',body=(ROOT/'web'/path[1:]).read_text('utf-8'))
     else:request.fulfill(status=404,body='No test resource')
    page.route(ORIGIN+'/**',route);page.goto(ORIGIN+('/' if native else '/?runtime=prototype'))
    if not native:
     page.wait_for_function('window.prototypeStarted===true');assert '/native-application-page.js' not in requests,requests;assert page.locator('#old').count()==1
    else:
     fixture=bytes(page.evaluate("async()=>Array.from((await import('/tests/browser-file-library.test.js')).petFixture())"))
     page.locator('input[type=file]').set_input_files({'name':'Mittens.pet','mimeType':'application/octet-stream','buffer':fixture});page.get_by_role('status').filter(has_text='Pet imported.').wait_for()
     page.locator('input[type=file]').set_input_files({'name':'Mittens.pet','mimeType':'application/octet-stream','buffer':fixture});page.get_by_role('alert').filter(has_text='already stored').wait_for()
     page.get_by_role('button',name='Start game').click();page.wait_for_function("window.entryEvents?.includes('started')")
     assert page.evaluate('entryEvents')==['prepared','initialized','started'];assert '/prototype-app.js' not in requests,requests;assert page.locator('#old').count()==0
     assert page.get_by_role('button',name='Start game').is_hidden()
     page.get_by_role('button',name='Save pets',exact=True).click();page.get_by_role('status').filter(has_text='Saved 1 pet in this browser.').wait_for()
     count=len(requests);page.evaluate("window.failStop=true;window.dispatchEvent(new ErrorEvent('error',{error:Error('Runtime failure'),message:'Runtime failure'}))")
     assert page.get_by_role('alert').is_visible();assert page.evaluate('entryEvents.at(-1)')=='stopped';assert len(requests)==count;assert page.evaluate("async()=>(await import('/app.js')).applicationSession.snapshot().error.message")=='Runtime failure'
    page.close()
   print('Application entry: exclusive prototype/native imports, real AudioContext activation, verified preload before initialization/start, and runtime-fault UI passed.')
  finally:browser.close()
if __name__=='__main__':main()
