"""The Welcome page's Discord link and the intro.next key, at real startup.

Default settings: Next is enabled and opens the gift page; the Welcome page
(Intro dialog 2006) alone carries the Join our Discord link, which opens the
invitation in a new tab by click and by touch; the Run overlay has no link.
PETZ_UI_DISABLED=intro.next / PETZ_UI_HIDDEN=intro.next: Next is disabled (or
not shown), Done is the default button, Enter finishes the page and the game
starts without showing the gift page.
The Discord address is answered locally; nothing leaves the machine.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import argparse,json,threading
from playwright.sync_api import sync_playwright
if not __package__: import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/browser_launch_guard.py)
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer

DISCORD='https://discord.gg/6YS8SAqZsV'
PAGE='[role=dialog][data-native-dialog-id="%d"]'
READ="""d=>{const box=e=>{const r=e.getBoundingClientRect();return[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];},shown=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden';};
 const buttons=Object.fromEntries([...d.querySelectorAll('button[data-native-control-id]')].map(b=>[b.textContent,{id:Number(b.dataset.nativeControlId),disabled:b.disabled,shown:shown(b),isDefault:b.classList.contains('nd-default'),box:box(b)}]));
 const link=d.querySelector('[data-intro-discord] a');
 return{caption:d.querySelector('.nd-caption')?.textContent,buttons,focus:document.activeElement?.textContent??null,dialog:box(d),link:link&&{text:link.textContent,href:link.href,target:link.target,rel:link.rel,box:box(link)}};}"""

PHONE="""d=>{const box=e=>{const r=e.getBoundingClientRect();return[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];},client=d.querySelector('canvas').parentElement,marker=d.querySelector('[data-native-control-id="6000"]'),canvas=client.querySelector(':scope > canvas'),progress=document.querySelector('p[role=status][aria-live=polite]:not([data-game-status])');
 let picture=null;if(marker){const c=canvas.getBoundingClientRect(),k=c.width/parseFloat(canvas.width),x=parseFloat(marker.style.left),y=parseFloat(marker.style.top);picture=[Math.round(c.left+x*k),Math.round(c.top+y*k),Math.round(parseFloat(marker.style.width)*k),Math.round(parseFloat(marker.style.height)*k)];}
 return{fonts:[...client.querySelectorAll(':scope > .nd-static')].filter(e=>e.textContent.trim()&&getComputedStyle(e).display!=='none'&&e!==marker).map(e=>getComputedStyle(e).fontSize),sideways:[getComputedStyle(client).overflowX,client.scrollLeft],picture,progress:progress&&!progress.hidden?getComputedStyle(progress).visibility:null};}"""

def serve(hidden,disabled):
 base=handler_for(load_project_assets(),runtime_config={'hidden':hidden,'disabled':disabled,'skipPregame':False})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def welcome(browser,origin,runtime,**options):
 context=browser.new_context(**{'viewport':{'width':1200,'height':900},**options});context.route('https://discord.gg/**',lambda route:route.fulfill(status=200,content_type='text/html',body='<title>invitation</title>'))
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(origin+('/?runtime=main' if runtime=='main' else '/'));page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
 page.wait_for_function("()=>entryModule.applicationSession?.snapshot().phase==='idle'",timeout=30000)
 assert page.get_by_role('link').count()==0 and 'Discord' not in page.locator('main').inner_text(),'the Run overlay must not carry the Discord link'
 run=page.get_by_role('button',name='Run',exact=True)
 if options.get('has_touch'):run.tap()
 else:run.click()
 dialog=page.locator(PAGE%2006);dialog.wait_for(timeout=300000);page.wait_for_timeout(500);return context,page,dialog,errors

def opens(context,page,dialog,touch=False):
 link=dialog.locator('[data-intro-discord] a')
 with context.expect_page(timeout=30000) as pending:
  if touch:link.tap()
  else:link.click()
 popup=pending.value;popup.wait_for_load_state('domcontentloaded');url=popup.url;assert url==DISCORD,url
 assert popup.evaluate('window.opener')is None;popup.close();assert dialog.is_visible();return url

def run(browser,runtime,out):
 result={}
 # Default settings: the original page order, plus the link on the Welcome page only.
 server=serve([],[])
 try:
  context,page,dialog,errors=welcome(browser,f'http://127.0.0.1:{server.server_port}',runtime);row=dialog.evaluate(READ);result['default']=row
  assert row['buttons']['Next']=={**row['buttons']['Next'],'disabled':False,'shown':True,'isDefault':True} and not row['buttons']['Done']['isDefault'],row
  link,next_,box=row['link'],row['buttons']['Next']['box'],row['dialog']
  assert link and link['text']=='Join our Discord' and link['href']==DISCORD and link['target']=='_blank' and link['rel']=='noopener noreferrer',link
  # Above the button row, left-aligned with it, inside the dialog.
  assert link['box'][0]==next_[0] and link['box'][1]+link['box'][3]<=next_[1] and link['box'][1]>box[1] and link['box'][0]+link['box'][2]<box[0]+box[2],(link,next_,box)
  result['opened']=opens(context,page,dialog);page.screenshot(path=str(out/'welcome-default.png'))
  dialog.get_by_role('button',name='Next',exact=True).click();gift=page.locator(PAGE%2007);gift.wait_for(timeout=60000)
  assert gift.locator('[data-intro-discord]').count()==0,'only the Welcome page carries the link';assert not errors,errors;context.close()
  # A phone: the link opens by touch.
  context,page,dialog,errors=welcome(browser,f'http://127.0.0.1:{server.server_port}',runtime,viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  result['phone']={}
  def phone(identity,name):
   node=page.locator(PAGE%identity);node.wait_for(timeout=60000);page.wait_for_timeout(400);row=node.evaluate(READ);row.update(node.evaluate(PHONE));result['phone'][name]=row
   # One readable column inside the screen: 16-pixel text, 44-pixel targets, the picture inside the panel, no startup line over it.
   d=row['dialog'];assert d[0]>=0 and d[1]>=0 and d[0]+d[2]<=391 and d[1]+d[3]<=845,row
   shown=[b for b in row['buttons'].values() if b['shown']];assert shown and all(b['box'][3]>=44 and b['box'][0]>=d[0] and b['box'][0]+b['box'][2]<=d[0]+d[2] for b in shown),row
   assert row['fonts'] and all(f=='16px' for f in row['fonts']) and row['sideways']==['hidden',0] and row['progress'] in ('hidden',None),row
   if row['picture']:assert row['picture'][0]>=d[0] and row['picture'][0]+row['picture'][2]<=d[0]+d[2]+1 and row['picture'][2]>200,row
   page.screenshot(path=str(out/f'phone-{name}.png'));return node,row
  dialog,row=phone(2006,'welcome');assert row['link']['box'][3]>=44 and row['link']['box'][1]+row['link']['box'][3]<=min(b['box'][1] for b in row['buttons'].values()),row
  result['openedByTouch']=opens(context,page,dialog,touch=True)
  dialog.get_by_role('button',name='How to Order',exact=True).tap();order,_=phone(2000,'order');order.get_by_role('button',name='OK',exact=True).tap();order.wait_for(state='detached',timeout=60000)
  dialog.get_by_role('button',name='Next',exact=True).tap();gift,_=phone(2007,'gift');gift.get_by_role('button',name='Done',exact=True).tap();gift.wait_for(state='detached',timeout=60000)
  assert not errors,errors;context.close()
 finally:server.shutdown();server.server_close()
 # intro.next disabled, then hidden: the Welcome page is the only startup page.
 for label,hidden,disabled in (('disabled',[],['intro.next']),('hidden',['intro.next'],[])):
  server=serve(hidden,disabled)
  try:
   context,page,dialog,errors=welcome(browser,f'http://127.0.0.1:{server.server_port}',runtime);row=dialog.evaluate(READ);result[label]=row
   assert row['buttons']['Next']['disabled'] and not row['buttons']['Next']['isDefault'] and row['buttons']['Next']['shown']==(label=='disabled'),row
   assert row['buttons']['Done']['isDefault'] and not row['buttons']['Done']['disabled'] and row['focus']=='Done' and row['buttons']['Previous']['disabled'],row
   assert row['link'] and row['link']['href']==DISCORD,row
   dialog.locator('[data-native-control-id="10001"]').evaluate('b=>b.click()');page.wait_for_timeout(1000)  # a script click; a disabled control ignores it
   assert dialog.is_visible() and page.locator(PAGE%2007).count()==0,'a disabled Next must not open the gift page'
   page.screenshot(path=str(out/f'welcome-{label}.png'))
   if label=='disabled':
    # Enter is Done's: the page closes and the game starts with no further Intro page.
    page.keyboard.press('Enter');dialog.wait_for(state='detached',timeout=60000)
    page.wait_for_function("()=>{const s=entryModule.applicationSession.snapshot();return s.error||s.phase==='playing'&&s.application.tick>=20;}",timeout=300000)
    state=page.evaluate('entryModule.applicationSession.snapshot()');assert state['phase']=='playing' and not state['error'],state
    assert page.locator(PAGE%2007).count()==0;result['startedAfterDone']=True
   assert not errors,errors;context.close()
  finally:server.shutdown();server.server_close()
 return result

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path)
 args=parser.parse_args();out=args.out or Path('local/intro-next')/args.runtime;out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'scope':'Chromium; the Discord address is answered locally; phone is emulation','status':'running'}
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:result.update(run(browser,args.runtime,out));result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 print(json.dumps(result))
if __name__=='__main__':main()
