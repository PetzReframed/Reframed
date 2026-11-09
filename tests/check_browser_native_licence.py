"""Public Help Licence in both runtimes: concise credits/links, separate long-content scroll fixture, reload/About isolation and normal Exit confirmation/strict Close."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
import argparse,re,os,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.check_browser_native_salon_towel import activated_start,finish_page,close_context
from tests.native_application_context import application_worker
from tests.native_manual_close import request_close
from tests.check_browser_native_help_menu import about_rows,exe_strings
os.environ.setdefault("PETZ_GAME_DIR",r"D:\Others\Petz 5")
GEOMETRY="""o=>{const d=o.querySelector('[role=dialog]'),v=o.parentElement,w=document.querySelector('[aria-label="Petz game"]'),s=[...o.querySelectorAll('.nd-scroll')].find(e=>e.style.fontSize==='14px'),b=[...o.querySelectorAll('button')].find(e=>e.textContent==='Close'),r=e=>{const a=e.getBoundingClientRect();return{left:a.left,right:a.right,top:a.top,bottom:a.bottom,width:a.width,height:a.height}},br=r(b);return{rect:r(d),game:r(v),workspaceSibling:w?.parentElement===v,insideNativeWorkspace:!!w?.contains(o),scrollTop:s.scrollTop,scrollHeight:s.scrollHeight,clientHeight:s.clientHeight,fontSize:parseFloat(getComputedStyle(s).fontSize),closeHeight:br.height,closeHit:b.contains(document.elementFromPoint((br.left+br.right)/2,(br.top+br.bottom)/2)),noticeCount:[...s.querySelectorAll('div')].filter(e=>e.style.whiteSpace==='pre-wrap').length};}"""

def child(a):
 out=a.out;result={'status':'running','scope':__doc__,'runtime':a.runtime};paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('web/content').rglob('*.json'),*ROOT.joinpath('web/content').rglob('*.md'),*ROOT.joinpath('petz').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),Path(__file__).resolve()]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths};proof={'before':pins()};(out/'checker.py').write_bytes(Path(__file__).read_bytes())
 def save():
  (out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf8');(out/'pins.json').write_text(json.dumps(proof,indent=2),encoding='utf8')
 server=PetzHTTPServer(('127.0.0.1',0),handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True}));threading.Thread(target=server.serve_forever,daemon=True).start();save()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None;poll=None
   try:
    page,errors,poll,tick=activated_start(context,f'http://127.0.0.1:{server.server_port}',a.runtime)
    result['actualRuntime']='worker'if application_worker(page)else'main';assert result['actualRuntime']==a.runtime
    result['samples']=[]
    original=(ROOT/'web/content/licence.md').read_text(encoding='utf-8');served=[original];requests=[]
    actual=page.request.get(f'http://127.0.0.1:{server.server_port}/content/licence.md');raw=(ROOT/'web/content/licence.md').read_bytes();assert actual.status==200 and actual.body()==raw
    result['serverContent']={'status':actual.status,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'contentType':actual.headers.get('content-type')};assert 'text/markdown' in result['serverContent']['contentType']
    def content(route):
     requests.append({'url':route.request.url,'sha256':hashlib.sha256(served[0].encode()).hexdigest()});route.fulfill(body=served[0],content_type='text/markdown; charset=utf-8',headers={'Cache-Control':'no-store'})
    page.route('**/content/licence.md',content)
    def choose(command):
     page.locator('[role=menubar] [data-ui-control="menu.help"]:visible').click()
     page.locator(f'[role=menubar] [data-ui-command="{command}"]:visible').click()
    def opened():
     choose(61311);panel=page.locator('[data-licence=true]');panel.wait_for(state='visible');panel.locator('[data-port-about=licence]').wait_for(state='visible');return panel
    for name,size in [('desktop',{'width':1200,'height':900}),('portrait',{'width':390,'height':844}),('landscape',{'width':844,'height':390})]:
     page.set_viewport_size(size);page.wait_for_timeout(250);panel=opened()
     row=panel.evaluate(GEOMETRY);row['name']=name;result['samples'].append(row);save()
     r,g=row['rect'],row['game'];assert r['left']>=max(0,g['left'])-1 and r['right']<=min(size['width'],g['right'])+1,row
     assert r['top']>=max(0,g['top'])-1 and r['bottom']<=min(size['height'],g['bottom'])+1,row
     assert row['workspaceSibling'] and not row['insideNativeWorkspace'] and row['fontSize']>=14 and row['closeHeight']>=44,row
     assert panel.locator('[role=link]').count()==len(re.findall(r'\]\(https?://[^\s)]+\)',original)),row
     scroll=panel.locator('.nd-scroll').filter(has=page.locator('[data-port-about=licence]')).last
     scroll.hover();page.mouse.wheel(0,2000000);page.wait_for_timeout(350)
     bottom=panel.evaluate(GEOMETRY);row['bottom']=bottom;assert bottom['scrollHeight']-bottom['clientHeight']-bottom['scrollTop']<=2,bottom
     assert bottom['closeHit'],bottom
     page.screenshot(path=str(out/(name+'.png')));panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached')
    served[0]=original+'\n\n## Licence reload marker\n\n<not-an-html-element>\n'+('\nLayout stress fixture paragraph.\n'*200)
    panel=opened();assert 'Licence reload marker' in panel.inner_text();assert panel.locator('not-an-html-element').count()==0
    scroll=panel.locator('.nd-scroll').filter(has=page.locator('[data-port-about=licence]')).last;scroll.hover();page.mouse.wheel(0,2000000);page.wait_for_timeout(350)
    result['longContentFixture']=panel.evaluate(GEOMETRY);assert result['longContentFixture']['scrollTop']>0 and result['longContentFixture']['closeHit'];assert result['longContentFixture']['scrollHeight']-result['longContentFixture']['clientHeight']-result['longContentFixture']['scrollTop']<=2
    page.keyboard.press('Escape');panel.wait_for(state='detached');result['contentRequests']=requests;assert len(requests)==4
    page.set_viewport_size({'width':1200,'height':900});page.wait_for_timeout(250)
    choose(20024);about=page.locator('[data-native-dialog-id="129"]');about.wait_for(state='visible',timeout=60000)
    expected=about_rows(exe_strings());page.wait_for_function('n=>document.querySelectorAll(\'[data-native-dialog-id="129"] [role=option]\').length===n',arg=len(expected))
    result['about']={'title':about.get_attribute('aria-label'),'credits':about.locator('[role=option]').all_inner_texts(),'page':about.locator('[data-port-about]').inner_text()}
    assert result['about']['title']=='About Petz5 Reframed' and result['about']['credits']==expected,result['about']
    assert 'browser port' in result['about']['page'] and 'Licence reload marker' not in result['about']['page']
    about.locator('[data-native-control-id="1"]').click();about.wait_for(state='detached',timeout=60000)
    request_close(page);dialog=page.get_by_role('alertdialog');dialog.wait_for(state='visible',timeout=30000)
    page.keyboard.press('Escape');assert dialog.is_visible();dialog.get_by_role('button',name='No',exact=True).click();dialog.wait_for(state='detached')
    poll("()=>entryModule.applicationSession.snapshot().phase==='playing'",timeout=20);result['exitCancelled']=page.evaluate('entryModule.applicationSession.snapshot()')
    assert not errors,errors;result['errors']=errors;result['status']='passed'
   except BaseException as error:
    result.update(status='failed',error=repr(error),traceback=traceback.format_exc())
    if page:
     try:page.screenshot(path=str(out/'failure.png'))
     except Exception as secondary:result['screenshotError']=repr(secondary)
   finally:
    if page and not page.is_closed() and poll:
     try:page.set_viewport_size({'width':1200,'height':900});finish_page(page,poll,result,out)
     except Exception as error:result.update(status='failed',cleanupError=repr(error))
    else:result.update(status='failed',nativeCloseUnproved=True)
    close_context(context,result,out)
    try:browser.close()
    except Exception as error:result.update(status='failed',browserCloseError=repr(error))
 finally:
  server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v]
  if proof['changed']:result['status']='failed'
  save()
 return 0 if result['status']=='passed'else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
