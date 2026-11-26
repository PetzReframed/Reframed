"""The start-up capability check, the note about a start the browser ended, and the diagnostics page, in Chromium.

Capabilities are taken away from headless Chromium or Edge one at a time by an init script, and the page must answer
as setup/browser-dependencies.md says. Use --source-only for diagnostics and startup refusal without game assets.
- /petz/diagnostics.html lists every capability, reads the game's script syntax, and its report can be copied.
- With any capability the game classifies as required gone, the game page names it in plain words, offers the
  diagnostics page and makes no request for a native application manifest or packet.
- With only a worker need gone (the worker's 2D OffscreenCanvas context) the game starts on the main thread; without
  Atomics.waitAsync (Safari before 16.4) it still starts in the worker.
- A start that ended before the game began is said on the next load with its last step, also after the renderer
  process is really killed (CDP Page.crash) while the files load; a reload by the player leaves no note.
- A script the browser cannot read, or cannot fetch, turns the "Loading" line into a message with the diagnostics page.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,json,threading,time
from contextlib import ExitStack
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_idle_file_transfer_menu import idle_file_transfer_server

STATE="()=>{const s=globalThis.entryModule?.applicationSession?.snapshot();return s?{phase:s.phase,tick:s.application?.tick??null,error:s.error?String(s.error.message??s.error):null,runtime:entryModule.applicationSession.runtime?.runtime??(entryModule.applicationSession.runtime?'main':null)}:null}"
SHOWN="()=>{const d=document.querySelector('dialog.petz-crash-dialog'),line=document.getElementById('bootstrap-status');return{dialog:!!d&&d.hasAttribute('open'),message:d?.querySelector('.petz-crash-body p')?.textContent??null,report:d?.querySelector('textarea')?.value??null,link:d?.querySelector('a[href=\"/petz/diagnostics.html\"]')?.textContent??null,boot:line?.isConnected?{role:line.getAttribute('role'),text:line.textContent,link:line.querySelector('a')?.getAttribute('href')??null}:null}}"
DIAGNOSTIC_VERDICT="""() => ({
 runtime:document.getElementById('diagnostics-verdict').dataset.runtime,
 verdict:document.getElementById('diagnostics-verdict').textContent,
 missing:[...document.querySelectorAll('#diagnostics-capabilities tr[data-present=false]')].map(row=>row.dataset.capability),
 report:document.getElementById('diagnostics-report').value,
})"""
REQUIRED={
 'webAudio':("delete window.AudioContext;",'AudioContext (Web Audio)'),
 'indexedDB':("Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true});",'IndexedDB'),
 'localStorage':("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError');},configurable:true});",'localStorage (site data allowed)'),
 'webCrypto':("Object.defineProperty(crypto,'subtle',{get(){return undefined;},configurable:true});",'crypto.subtle (the page must be served over HTTPS or from localhost)'),
 'transport':("delete window.XMLHttpRequest;",'fetch, XMLHttpRequest and AbortController'),
 'structuredClone':("delete window.structuredClone;",'structuredClone'),
 'library':("delete Array.prototype.findLast;",'Object.hasOwn, Array.prototype.at and findLast'),
 'styleSheets':("delete CSSStyleSheet.prototype.replaceSync;",'constructed style sheets (document.adoptedStyleSheets)'),
 'dialog':("delete HTMLDialogElement.prototype.showModal;",'the dialog element (showModal)'),
 'pointerEvents':("delete window.PointerEvent;",'pointer events'),
 'canvas':("delete window.createImageBitmap;",'2D canvas and createImageBitmap'),
 'webAssembly':("delete window.WebAssembly;",'WebAssembly (JPEG XL pictures)'),
}

def serve(slow=0):
 # slow: seconds each byte-table part waits at the server, so that a start is surely still loading when it is ended.
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   if slow and self.path.endswith('.bin'):time.sleep(slow)
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def open_game(context,origin,script=None,query=''):
 page=context.new_page();native=[]
 page.on('request',lambda r:native.append(r.url) if urlsplit(r.url).path.startswith('/api/native-application/') else None)
 if script:page.add_init_script(script)
 page.goto(origin+'/petz/'+query);page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");return page,native

def wait(page,expression,arg=None,timeout=240,step=100):
 until=time.monotonic()+timeout
 while time.monotonic()<until:
  value=page.evaluate(expression,arg)
  if value:return value
  page.wait_for_timeout(step)
 raise AssertionError('Timed out waiting for '+expression[:120])

def playing(page,timeout=420):
 until=time.monotonic()+timeout
 while time.monotonic()<until:
  s=page.evaluate(STATE)
  assert not(s and s['error']),s
  if s and s['phase']=='playing' and (s['tick'] or 0)>=20:return s
  page.wait_for_timeout(200)
 raise AssertionError('The game did not start')

def diagnostics(browser,origin,out):
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);context.grant_permissions(['clipboard-read','clipboard-write'],origin=origin)
 try:
  page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(origin+'/petz/diagnostics.html')
  wait(page,"()=>{const report=document.getElementById('diagnostics-report')?.value;return report?.split('\\n').includes('Script syntax of the game: read')&&/Site storage: \\d+ MB used/.test(report);}",timeout=30)
  row=page.evaluate("()=>({runtime:document.getElementById('diagnostics-verdict').dataset.runtime,verdict:document.getElementById('diagnostics-verdict').textContent,rows:[...document.querySelectorAll('#diagnostics-capabilities tr')].map(r=>[r.dataset.capability,r.dataset.present]),listed:petzBrowserCapabilities.list.map(i=>[i.key,i.need]),report:document.getElementById('diagnostics-report').value,title:document.querySelector('h1').textContent,scroll:document.documentElement.scrollWidth<=innerWidth&&innerWidth<=390})")
  assert row['runtime']=='worker' and row['verdict']=='This browser has everything the game needs.' and row['title']=='Petz 5 Reframed browser diagnostics' and row['scroll'],row
  assert [k for k,_ in row['rows']]==[k for k,_ in row['listed']] and len(row['rows'])>=25,row
  assert set(REQUIRED)=={key for key,need in row['listed'] if need=='required'},row['listed']
  absent=[k for k,p in row['rows'] if p!='true'];needs=dict(row['listed']);assert all(needs[k]=='optional' for k in absent),absent
  for text in ['Petz 5 Reframed browser diagnostics\n','Runtime this browser can start: worker','User agent: Mozilla/5.0','Secure context: true; cross-origin isolated: true','required: webAudio=yes','worker: isolation=yes sharedMemory=yes workers=yes offscreenCanvas=yes','optional: ']:assert text in row['report'],(text,row['report'])
  assert 'Last start in this tab' not in row['report'] and 'Memory test' not in row['report'],row['report']
  # Asynchronous facts can redraw the diagnostic form. Read the value and the
  # status node that belong to the actual click, even if they are detached later.
  page.evaluate("""() => document.addEventListener('click', event => {
   if(event.target.id!=='diagnostics-copy')return;
   window.diagnosticsCopy={report:document.getElementById('diagnostics-report').value,
     status:event.target.nextElementSibling};
  }, {capture:true,once:true})""")
  page.click('#diagnostics-copy')
  wait(page,"()=>window.diagnosticsCopy?.status.textContent==='Copied.'",timeout=10)
  row['clipboard']=page.evaluate("()=>navigator.clipboard.readText()").replace(chr(13),'')==page.evaluate("()=>window.diagnosticsCopy.report")
  assert row['clipboard'] and not errors,(row['clipboard'],errors);page.screenshot(path=str(out/'diagnostics.png'),full_page=True)
  # A browser that lacks things: the list and the verdict follow, and the page still works.
  poor=context.new_page();poor.add_init_script("delete window.AudioContext;delete Atomics.wait;delete Atomics.waitAsync;");poor.goto(origin+'/petz/diagnostics.html')
  wait(poor,"()=>document.getElementById('diagnostics-report')?.value.includes('Script syntax of the game: read')",timeout=30)
  lacking=poor.evaluate(DIAGNOSTIC_VERDICT)
  assert lacking['runtime']=='none' and lacking['verdict']=='The game cannot run in this browser.' and {'webAudio','sharedMemory','waitAsync'}<=set(lacking['missing']),lacking
  assert 'Missing (required): AudioContext (Web Audio)' in lacking['report'] and 'Missing (worker runtime): SharedArrayBuffer and Atomics.wait' in lacking['report'] and 'Audio: no AudioContext' in lacking['report'],lacking['report']
  poor.screenshot(path=str(out/'diagnostics-lacking.png'),full_page=True);row['lacking']=lacking
  poor.close()

  for key,script,runtime,verdict in (
   ('offscreenCanvas','delete window.OffscreenCanvasRenderingContext2D;','main',
    "The game can run here on the page's own thread (slower): the worker runtime is not available."),
   ('waitAsync','delete Atomics.waitAsync;','worker','This browser has everything the game needs.'),
  ):
   profile=context.new_page()
   try:
    profile.add_init_script(script)
    profile.goto(origin+'/petz/diagnostics.html')
    degraded=profile.evaluate(DIAGNOSTIC_VERDICT)
    assert degraded['runtime']==runtime and degraded['verdict']==verdict and key in degraded['missing'],degraded
    if runtime=='main':assert 'Missing (worker runtime): OffscreenCanvas with a 2D context' in degraded['report'],degraded
    else:assert 'Missing (worker runtime):' not in degraded['report'] and 'waitAsync=MISSING' in degraded['report'],degraded
    row[key]=degraded
   finally:profile.close()
  return row
 finally:context.close()

def required(browser,origin,out,key):
 script,label=REQUIRED[key];context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 try:
  page,native=open_game(context,origin,script)
  shown=wait(page,"()=>{const s=("+SHOWN+")();return (s.dialog||s.boot?.role==='alert')?s:null}",timeout=30)
  text=shown['message'] if shown['dialog'] else shown['boot']['text'];row={'key':key,'shown':shown,'nativeRequests':native}
  assert page.evaluate("()=>petzBrowserCapabilities.probe(window).items.filter(item=>item.need==='required'&&!item.present).map(item=>item.key)")==[key],row
  assert text.startswith('This browser cannot run the game. Missing: ') and label in text,row
  assert not native,row
  if shown['dialog']:
   assert shown['link']=='Browser diagnostics' and 'capabilities: runtime=none ' in shown['report'] and f' {key}=0' in shown['report'] and 'userAgent: Mozilla/5.0' in shown['report'] and 'Error: UnsupportedBrowser: This browser cannot run the game.' in shown['report'],row
  else:assert shown['boot']['link']=='/petz/diagnostics.html',row
  page.screenshot(path=str(out/f'required-{key}.png'));return row
 finally:context.close()

def runtime_handoff(browser,origin,_out):
 # Observe the real choice up to the first manifest fetch. The authored
 # HTTP server has no bundle and reports the normal missing-resource error.
 results={}
 manifest='/api/native-application/manifest.json'
 worker='/petz/browser-native-application-worker.js'
 for runtime,script in (
  ('main','delete window.OffscreenCanvasRenderingContext2D;'),
  ('worker','delete Atomics.waitAsync;'),
 ):
  context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
  try:
   page=context.new_page();requests=[];workers=[];manifest_statuses=[]
   def note_request(request):
    path=urlsplit(request.url).path
    if path.startswith('/api/native-application/'):requests.append(path)
   def note_response(response):
    if urlsplit(response.url).path==manifest:manifest_statuses.append(response.status)
   context.on('request',note_request)
   context.on('response',note_response)
   page.on('worker',lambda added:workers.append(urlsplit(added.url).path))
   page.add_init_script(script)
   page.goto(origin+'/petz/',timeout=20000)
   start=page.get_by_role('button',name='Start game',exact=True)
   dialog=page.locator('dialog.petz-crash-dialog[open]')
   start.or_(dialog).first.wait_for(state='visible',timeout=20000)
   if start.is_visible():start.click(timeout=10000)
   dialog.wait_for(state='visible',timeout=30000)
   shown=page.evaluate(SHOWN)
   probed=page.evaluate('()=>petzBrowserCapabilities.probe(window).runtime')
   row={'probe':probed,'nativeRequests':requests,'manifestStatuses':manifest_statuses,'workers':workers,'shown':shown}
   assert probed==runtime and requests==[manifest] and manifest_statuses==[422],row
   assert workers.count(worker)==(1 if runtime=='worker' else 0),row
   assert 'Cannot load native application resources (422).' in shown['message'],row
   assert shown['link']=='Browser diagnostics',row
   results[runtime]=row
  finally:context.close()
 return results


def main_fallback(browser,origin,out):
 # Only the worker runtime needs this; the page must start the main-thread runtime by itself.
 context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  page,_=open_game(context,origin,"delete window.OffscreenCanvasRenderingContext2D;");state=playing(page)
  row={'state':state,'workers':[w.url.rsplit('/',1)[-1] for w in page.workers],'probe':page.evaluate("()=>petzBrowserCapabilities.probe(window).runtime")}
  assert state['runtime']=='main' and row['probe']=='main' and not any('browser-native-application-worker' in w for w in row['workers']),row
  page.screenshot(path=str(out/'main-fallback.png'));return row
 finally:context.close()

def worker_without_wait_async(browser,origin,out):
 # Safari before 16.4 has no Atomics.waitAsync: the worker pokes the page instead. An earlier start's note is shown until this start reaches the game.
 context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  seed="delete Atomics.waitAsync;if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');sessionStorage.setItem('petz-port.start-attempt',JSON.stringify({step:'prepare',time:Date.now()-5000}));}"
  page,_=open_game(context,origin,seed)
  note=wait(page,"()=>{const e=document.querySelector('[data-start-interrupted]');return e&&!e.hidden?{text:e.textContent,link:e.querySelector('a')?.getAttribute('href'),visible:e.getBoundingClientRect().height>0}:null}",timeout=30)
  assert note['text'].startswith('The last start in this tab ended before the game began (at: prepare).') and note['link']=='/petz/diagnostics.html' and note['visible'],note
  state=playing(page);assert state['runtime']=='worker',state
  after=wait(page,"()=>{const e=document.querySelector('[data-start-interrupted]');return e.hidden&&sessionStorage.getItem('petz-port.start-attempt')===null&&sessionStorage.getItem('petz-port.start-ended')===null?{hidden:true,waitAsync:typeof Atomics.waitAsync}:null}",timeout=30)
  assert after['waitAsync']=='undefined',after;page.screenshot(path=str(out/'worker-without-wait-async.png'));return {'note':note,'state':state,'after':after}
 finally:context.close()

def ended_start(browser,_origin,out):
 # Its own server, whose byte-table parts answer slowly (no request interception: a crashed page's requests would stall in it).
 server=serve(slow=1.5);origin=f'http://127.0.0.1:{server.server_port}';context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 try:
  page,_=open_game(context,origin);recorded=lambda:wait(page,"()=>{const v=JSON.parse(sessionStorage.getItem('petz-port.start-attempt')??'null');return v&&/^(download|verify) /.test(v.step)?v.step:null}",timeout=120)
  first=recorded();page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  quiet=page.evaluate("()=>document.querySelector('[data-start-interrupted]').hidden");assert quiet,'a reload by the player must leave no note'
  second=recorded()
  # End the renderer process for real. Playwright will not drive a crashed page again, and a CDP call to the page
  # itself would wait for an answer that never comes, so the tab is ended, loaded again and read through the
  # browser's own CDP session, with messages that do not wait (a second page keeps Playwright's events flowing).
  helper=context.new_page();browser_cdp=browser.new_browser_cdp_session();answers={};crashed=[];page.on('crash',lambda *_:crashed.append(True))
  target=next(t['targetId'] for t in browser_cdp.send('Target.getTargets')['targetInfos'] if t['type']=='page' and t['url'].startswith(origin))
  browser_cdp.on('Target.receivedMessageFromTarget',lambda event:(lambda message:answers.__setitem__(message.get('id'),message))(json.loads(event['message'])))
  def tab(method,params=None,patience=15):
   ident=len(answers)+1000+int(time.monotonic()*1000)%100000;session=browser_cdp.send('Target.attachToTarget',{'targetId':target,'flatten':False})['sessionId']
   browser_cdp.send('Target.sendMessageToTarget',{'sessionId':session,'message':json.dumps({'id':ident,'method':method,'params':params or {}})});until=time.monotonic()+patience
   while ident not in answers and time.monotonic()<until:helper.wait_for_timeout(100)
   return answers.get(ident)
  def read(expression,patience=60):
   until=time.monotonic()+patience
   while time.monotonic()<until:
    answer=tab('Runtime.evaluate',{'expression':expression,'returnByValue':True},patience=5);value=((answer or {}).get('result') or {}).get('result',{}).get('value')
    if value:return value
    helper.wait_for_timeout(250)
   raise AssertionError('Timed out reading '+expression[:100])
  tab('Page.crash',patience=1);until=time.monotonic()+20
  while not crashed and time.monotonic()<until:helper.wait_for_timeout(100)
  assert crashed,'the renderer process did not end'
  assert tab('Page.navigate',{'url':origin+'/petz/'}),'the ended tab did not load again'
  note=read("(()=>{const e=document.querySelector('[data-start-interrupted]');return e&&!e.hidden?e.textContent:null})()")
  assert note.startswith('The last start in this tab ended before the game began (at: '+second+').'),(second,note)
  shot=tab('Page.captureScreenshot',{'format':'png'},patience=20)
  if shot and shot.get('result',{}).get('data'):
   import base64;(out/'ended-start.png').write_bytes(base64.b64decode(shot['result']['data']))
  # The note's link, followed in the same tab while the new start is still loading.
  assert tab('Page.navigate',{'url':origin+'/petz/diagnostics.html'})
  line=read("(()=>{const rows=(document.getElementById('diagnostics-report')?.value??'').split('\\n');return rows.find(r=>r.startsWith('Last start in this tab ended at: '))??null})()")
  assert line.startswith('Last start in this tab ended at: '+second),(second,line)
  # Back on the game page the note is still shown: no start has reached the game yet.
  assert tab('Page.navigate',{'url':origin+'/petz/'})
  again=read("(()=>{const e=document.querySelector('[data-start-interrupted]');return e&&!e.hidden?e.textContent:null})()")
  assert again==note,(again,note)
  return {'beforeReload':first,'beforeCrash':second,'note':note,'diagnosticsLine':line}
 finally:
  try:context.close()
  finally:server.shutdown();server.server_close()

def bootstrap_scripts(browser,origin,out):
 # No engine/assets: hold the entry module open while an unrelated script fails, as a blocked analytics script can.
 context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  page=context.new_page()
  page.add_init_script("window.bootstrapAlerts=[];new MutationObserver(()=>{const e=document.getElementById('bootstrap-status');if(e?.getAttribute('role')==='alert')bootstrapAlerts.push(e.textContent);}).observe(document,{subtree:true,childList:true,characterData:true,attributes:true});")
  page.route('**/app.js',lambda route:route.fulfill(content_type='text/javascript',body="await new Promise(resolve=>window.finishBootstrap=resolve);document.getElementById('bootstrap-status').textContent='Ready';"))
  page.route('**/analytics-probe.js',lambda route:route.abort())
  page.goto(origin+'/petz/',wait_until='commit');page.wait_for_function("typeof finishBootstrap==='function'",timeout=10000)
  page.evaluate("""async()=>{
   await new Promise(resolve=>{const s=document.createElement('script');s.src='/cdn-cgi/scripts/analytics-probe.js';s.onerror=()=>setTimeout(resolve,0);document.head.append(s);});
   for(const filename of ['https://analytics.invalid/module.js','moz-extension://addon/page.js','chrome-extension://addon/page.js'])window.dispatchEvent(new ErrorEvent('error',{message:'SyntaxError: Unexpected token in module',filename}));
  }""")
  line=page.locator('#bootstrap-status');assert line.get_attribute('role')=='status' and line.inner_text()=='Loading Petz 5 Reframed…'
  assert page.evaluate('bootstrapAlerts')==[]
  page.evaluate('finishBootstrap()');page.wait_for_function("document.getElementById('bootstrap-status').textContent==='Ready'")
  assert line.get_attribute('role')=='status' and page.evaluate('bootstrapAlerts')==[]
  return {'status':'passed','scope':'bootstrap only; unrelated script and extension errors never display a compatibility alert'}
 finally:context.close()


def unreadable_script(browser,origin,out):
 rows={}
 for name,answer in [('syntax',lambda route:route.fulfill(status=200,content_type='text/javascript; charset=utf-8',body="import words from '../content/ui-en.json' with;")),('fetch',lambda route:route.abort())]:
  context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  try:
   page=context.new_page();page.route('**/app.js',answer);page.goto(origin+'/petz/')
   line=wait(page,"()=>{const e=document.getElementById('bootstrap-status');return e?.getAttribute('role')==='alert'&&e.textContent.startsWith('The game could not start in this browser: its scripts did not load.')?{text:e.textContent,link:e.querySelector('a')?.getAttribute('href'),label:e.querySelector('a')?.textContent}:null}",timeout=30)
   assert line['link']=='/petz/diagnostics.html' and line['label']=='Browser diagnostics' and 'iOS 16.4 or later' in line['text'],line
   page.screenshot(path=str(out/f'unreadable-{name}.png'));rows[name]=line
  finally:context.close()
 return rows

def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--out',type=Path)
 parser.add_argument('--only',action='append')
 parser.add_argument('--browser',choices=('msedge','chromium'),default='msedge')
 parser.add_argument('--source-only',action='store_true',help='Run diagnostics and startup refusal using source files.')
 options={'diagnostics':diagnostics,**{'required-'+key:(lambda b,o,d,key=key:required(b,o,d,key)) for key in REQUIRED},
          'bootstrap-scripts':bootstrap_scripts,'unreadable-script':unreadable_script}
 args=parser.parse_args()
 if args.source_only:options['runtime-handoff']=runtime_handoff
 else:
  options.update({'ended-start':ended_start,'main-fallback':main_fallback,'worker-without-wait-async':worker_without_wait_async})
 if args.only:
  unknown=set(args.only)-options.keys()
  if unknown:parser.error('Unavailable capability checks: '+', '.join(sorted(unknown)))
  steps={name:step for name,step in options.items() if name in args.only}
 else:steps=options
 out=args.out or Path('local/capabilities');out.mkdir(parents=True,exist_ok=True)
 result={'browser':args.browser,'sourceOnly':args.source_only,'status':'running'}
 try:
  with ExitStack() as stack:
   if args.source_only:origin=stack.enter_context(idle_file_transfer_server(skip_pregame=True))
   else:
    server=serve();stack.callback(server.server_close);stack.callback(server.shutdown)
    origin=f'http://127.0.0.1:{server.server_port}'
   p=stack.enter_context(sync_playwright())
   browser=p.chromium.launch(channel='msedge' if args.browser=='msedge' else None,headless=True,args=['--disable-gpu'])
   try:
    for name,step in steps.items():
     result[name]=step(browser,origin,out);print(name,'ok',flush=True)
    result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:
  (out/'evidence.json').write_text(json.dumps(result,indent=1,default=str),encoding='utf-8')
 print(json.dumps({'status':result['status']}))
if __name__=='__main__':main()
