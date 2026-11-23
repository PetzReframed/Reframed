"""Public Help Licence in both runtimes: About's look on the desktop (computed styles and geometry compared with About in the same run), the fitted small-screen window at 390x844 and 844x390 (inside the game area, 14-pixel text, a 44-pixel OK), About's box beside its client at every size, concise credits/links, separate long-content scroll fixture, reload/About isolation and normal Exit confirmation/strict Close."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,re,os,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start,finish_page,close_context
from tests.petz.native_application_context import application_worker
from tests.petz.native_manual_close import request_close
from tests.petz.check_browser_native_help_menu import about_rows,exe_strings
if not os.environ.get("PETZ_GAME_DIR"):sys.exit("Set PETZ_GAME_DIR to the original Petz 5 folder.")
GEOMETRY="""o=>{const d=o.querySelector('[role=dialog]'),v=o.parentElement,w=document.querySelector('[aria-label="Petz game"]'),s=o.querySelector('[data-port-about-list]'),b=[...o.querySelectorAll('button')].find(e=>e.textContent==='OK'),r=e=>{const a=e.getBoundingClientRect();return{left:a.left,right:a.right,top:a.top,bottom:a.bottom,width:a.width,height:a.height}},br=r(b);return{rect:r(d),game:r(v),workspaceSibling:w?.parentElement===v,insideNativeWorkspace:!!w?.contains(o),scrollTop:s.scrollTop,scrollHeight:s.scrollHeight,clientHeight:s.clientHeight,fontSize:parseFloat(getComputedStyle(s).fontSize),lineHeight:parseFloat(getComputedStyle(s).lineHeight),okWidth:br.width,okHeight:br.height,okHit:b.contains(document.elementFromPoint((br.left+br.right)/2,(br.top+br.bottom)/2)),noticeCount:[...s.querySelectorAll('div')].filter(e=>e.style.whiteSpace==='pre-wrap').length};}"""
# What the Licence window shares with About (dialog 129 with the port's box, browser-help-content.js createBrowserAboutBox):
# places relative to the window, computed styles, the group label's visibility and every element that can scroll.
LOOK="""d=>{const o=d.getBoundingClientRect(),at=e=>{const a=e.getBoundingClientRect();return[a.left-o.left,a.top-o.top,a.width,a.height];},css=(e,...keys)=>{const s=getComputedStyle(e);return Object.fromEntries(keys.map(k=>[k,s[k]]));};
 const F=['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','color'],caption=d.querySelector('.nd-caption'),close=d.querySelector('.nd-close'),group=d.querySelector('.nd-group'),label=group.querySelector(':scope>.nd-label'),frame=group.querySelector(':scope>.nd-frame'),list=d.querySelector('[data-port-about-list]'),ok=[...d.querySelectorAll('button.nd-push')].find(e=>e.textContent==='OK');
 const blocks=[...list.children],heading=blocks.find((e,i)=>i>0&&e.style.fontWeight==='bold'),item=blocks.find(e=>e.style.paddingLeft==='16px'),link=list.querySelector('[role=link]'),l=label.getBoundingClientRect();
 return{window:{size:at(d).slice(2),...css(d,'boxShadow','backgroundColor','overflow')},caption:{at:at(caption),...css(caption,'font','backgroundImage','color')},close:at(close),
  group:{at:at(group).slice(0,3),frame:css(frame,'borderColor','boxShadow'),label:{at:at(label).slice(0,2),height:l.height,...css(label,...F,'backgroundColor')},labelShown:[[l.left+1,l.top+1],[l.right-1,l.top+1],[l.left+1,l.bottom-1],[l.right-1,l.bottom-1]].every(([x,y])=>label.contains(document.elementFromPoint(x,y))),labelAbove:l.bottom<=list.getBoundingClientRect().top},
  list:{at:at(list).slice(0,3),className:list.className,...css(list,...F,'backgroundColor','boxShadow','paddingTop','paddingRight','paddingBottom','paddingLeft','overflowY','overflowWrap')},
  heading:css(heading,...F,'marginTop','paddingLeft'),item:css(item,...F,'marginTop','paddingLeft','textIndent'),link:css(link,...F,'textDecorationLine','cursor'),ok:{at:at(ok),className:ok.className,...css(ok,'font','boxShadow','backgroundColor')},
  scrolling:[...d.querySelectorAll('*')].filter(e=>{const s=getComputedStyle(e);return['auto','scroll'].includes(s.overflowX)||['auto','scroll'].includes(s.overflowY);}).map(e=>e===list?'list':e.dataset.nativeControlId?'control '+e.dataset.nativeControlId:e.className||e.tagName)};}"""
# About's port box ends where the original client begins (a small screen's fitted About is scaled as a whole), and the window is on the screen.
ABOUT_FIT="""d=>{const r=e=>e.getBoundingClientRect(),box=r(d.querySelector('[data-port-about]')),client=r(d.querySelector('canvas').parentElement),w=r(d);return{gap:client.top-box.bottom,rect:{left:w.left,top:w.top,right:w.right,bottom:w.bottom}};}"""
SHARED=('window','caption','close','group','list','heading','item','link','ok')
def differences(a,b,path=''):
 """The leaves of a and b that differ; numbers (CSS pixels) by more than half a pixel."""
 if isinstance(a,dict)and isinstance(b,dict):return[d for k in sorted(set(a)|set(b))for d in differences(a.get(k),b.get(k),f'{path}.{k}')]
 if isinstance(a,list)and isinstance(b,list)and len(a)==len(b):return[d for i,(x,y)in enumerate(zip(a,b))for d in differences(x,y,f'{path}[{i}]')]
 if all(isinstance(x,(int,float))and not isinstance(x,bool)for x in(a,b)):return[]if abs(a-b)<=.5 else[(path,a,b)]
 return[]if a==b else[(path,a,b)]
def phone_style(look):
 """The classic styles a small-screen Licence keeps from About; its size, text size and OK size are the small screen's own."""
 pick=lambda d,*keys:{k:d[k]for k in keys}
 return{'window':pick(look['window'],'boxShadow','backgroundColor','overflow'),'caption':{**pick(look['caption'],'font','backgroundImage','color'),'height':look['caption']['at'][3]},'close':look['close'][2:],
  'group':{'frame':look['group']['frame'],'label':{k:v for k,v in look['group']['label'].items()if k!='at'},'labelShown':look['group']['labelShown'],'labelAbove':look['group']['labelAbove']},
  'list':pick(look['list'],'className','fontFamily','fontWeight','color','backgroundColor','boxShadow','paddingTop','paddingRight','paddingBottom','paddingLeft','overflowY'),'link':pick(look['link'],'color','textDecorationLine','cursor'),'ok':pick(look['ok'],'className','boxShadow','backgroundColor')}

def child(a):
 out=a.out;result={'status':'running','scope':__doc__,'runtime':a.runtime};paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('web/content').rglob('*.json'),*ROOT.joinpath('web/content').rglob('*.md'),*ROOT.joinpath('server').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),Path(__file__).resolve()]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths};proof={'before':pins()};(out/'checker.py').write_bytes(Path(__file__).read_bytes())
 def save():
  (out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf8');(out/'pins.json').write_text(json.dumps(proof,indent=2),encoding='utf8')
 server=PetzHTTPServer(('127.0.0.1',0),handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True}));threading.Thread(target=server.serve_forever,daemon=True).start();save()
 try:
  with sync_playwright()as p:
   # Scroll bars are drawn, as in a browser window. Without touch, 390x844 and 844x390 are the small-screen layout, not phone mode.
   browser=p.chromium.launch(channel='msedge',headless=True,ignore_default_args=['--hide-scrollbars']);context=browser.new_context(viewport={'width':1200,'height':900});page=None;poll=None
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
    def about_opened():
     choose(20024);about=page.locator('[data-native-dialog-id="129"]');about.wait_for(state='visible',timeout=60000);about.locator('[data-port-about]').wait_for(state='visible');return about
    for name,size in [('desktop',{'width':1200,'height':900}),('portrait',{'width':390,'height':844}),('landscape',{'width':844,'height':390})]:
     page.set_viewport_size(size);page.wait_for_timeout(250)
     # About first, in the same run: its look on the desktop and, at every size, its port box above (not over) the original client, on the screen.
     about=about_opened();aboutLook=about.evaluate(LOOK);aboutFit=about.evaluate(ABOUT_FIT);page.screenshot(path=str(out/('about-'+name+'.png')))
     about.locator('[data-native-control-id="1"]').click();about.wait_for(state='detached',timeout=60000)
     f=aboutFit['rect'];assert abs(aboutFit['gap'])<1 and f['left']>=-1 and f['top']>=-1 and f['right']<=size['width']+1 and f['bottom']<=size['height']+1,aboutFit
     if name=='desktop':aboutDesktop=aboutLook
     panel=opened();look=panel.locator('[role=dialog]').evaluate(LOOK)
     row=panel.evaluate(GEOMETRY);row.update(name=name,look=look,about=aboutLook,aboutFit=aboutFit);result['samples'].append(row);save()
     r,g=row['rect'],row['game'];assert r['left']>=max(0,g['left'])-1 and r['right']<=min(size['width'],g['right'])+1,row
     assert r['top']>=max(0,g['top'])-1 and r['bottom']<=min(size['height'],g['bottom'])+1,row
     assert row['workspaceSibling'] and not row['insideNativeWorkspace'],row
     # One scroll container, the page's white box, under a whole group label.
     assert look['scrolling']==['list'] and look['group']['labelShown'] and look['group']['labelAbove'],look
     if name=='desktop':
      # About's look: window, caption, close box, group box, the white box (font, line height, spacing, list entries, links) and OK.
      row['differences']=differences({k:aboutLook[k]for k in SHARED},{k:look[k]for k in SHARED});assert not row['differences'],row['differences']
     else:
      # Small screens: About's classic window and styles, fitted to the game area, with readable text and a 44-pixel OK.
      row['differences']=differences(phone_style(aboutDesktop),phone_style(look));assert not row['differences'],row['differences']
      assert row['fontSize']>=14 and row['okHeight']>=44 and row['okWidth']>=44,row
     assert panel.locator('[role=link]').count()==len(re.findall(r'\]\(https?://[^\s)]+\)',original)),row
     scroll=panel.locator('[data-port-about-list]')
     scroll.hover();page.mouse.wheel(0,2000000);page.wait_for_timeout(350)
     bottom=panel.evaluate(GEOMETRY);row['bottom']=bottom;assert bottom['scrollHeight']-bottom['clientHeight']-bottom['scrollTop']<=2,bottom
     assert bottom['okHit'],bottom
     page.screenshot(path=str(out/(name+'.png')));panel.get_by_role('button',name='OK',exact=True).click();panel.wait_for(state='detached')
    served[0]=original+'\n\n## Licence reload marker\n\n<not-an-html-element>\n'+('\nLayout stress fixture paragraph.\n'*200)
    panel=opened();assert 'Licence reload marker' in panel.inner_text();assert panel.locator('not-an-html-element').count()==0
    scroll=panel.locator('[data-port-about-list]');scroll.hover();page.mouse.wheel(0,2000000);page.wait_for_timeout(350)
    result['longContentFixture']=panel.evaluate(GEOMETRY);assert result['longContentFixture']['scrollTop']>0 and result['longContentFixture']['okHit'];assert result['longContentFixture']['scrollHeight']-result['longContentFixture']['clientHeight']-result['longContentFixture']['scrollTop']<=2
    page.keyboard.press('Escape');panel.wait_for(state='detached');result['contentRequests']=requests;assert len(requests)==4
    page.set_viewport_size({'width':1200,'height':900});page.wait_for_timeout(250)
    choose(20024);about=page.locator('[data-native-dialog-id="129"]');about.wait_for(state='visible',timeout=60000)
    expected=about_rows(exe_strings());page.wait_for_function('n=>document.querySelectorAll(\'[data-native-dialog-id="129"] [role=option]\').length===n',arg=len(expected))
    result['about']={'title':about.get_attribute('aria-label'),'credits':about.locator('[role=option]').all_inner_texts(),'page':about.locator('[data-port-about]').inner_text()}
    assert result['about']['title']=='About Petz 5 Reframed' and result['about']['credits']==expected,result['about']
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
