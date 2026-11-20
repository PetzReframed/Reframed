"""Keeping saved data: the request to the browser and the note for an iPhone or iPad tab (--runtime main|worker).

No phone here: an init script makes headless Edge look like one (navigator.platform "iPhone", navigator.standalone,
and a storage manager whose answers the script fixes), so this checks the page's own logic and layout, not Safari.
- iPhone tab, data not kept: nothing is asked or shown while the game starts; the first touch on the game asks the
  browser once and the note appears. Upright (390 by 844) it lies below the fitted game and above the touch bar;
  sideways (844 by 390) it lies inside the screen with its OK button reachable. OK removes it and the dismissal is
  stored; after a second start in the same browser the browser is asked again and no note appears.
- The same page where the deployment hides `notice.saved_data`: asked, no note.
- As a Home Screen app (navigator.standalone true): asked, no note.
- An ordinary desktop page with the browser's real storage manager: the first click asks once, the answer arrives by
  itself (no dialog), it is stored as yes or no, and no note appears.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,json,threading,time
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start

PHONE="""(()=>{const standalone=%s,calls=[];window.__persist=calls;
 Object.defineProperty(Navigator.prototype,'platform',{get(){return 'iPhone';},configurable:true});
 Object.defineProperty(Navigator.prototype,'standalone',{get(){return standalone;},configurable:true});
 const estimate=StorageManager.prototype.estimate;
 StorageManager.prototype.persisted=async function(){calls.push('persisted');return false;};
 StorageManager.prototype.persist=async function(){calls.push('persist');return false;};
 StorageManager.prototype.estimate=async function(){const e=await estimate.call(this);return{...e,quota:64*1073741824};};})();"""
DESKTOP="""(()=>{const calls=[];window.__persist=calls;const persist=StorageManager.prototype.persist;
 StorageManager.prototype.persist=function(){calls.push('persist');return persist.call(this);};})();"""
NOTE="""()=>{const e=document.querySelector('[data-saved-data-note]');if(!e)return null;const box=n=>{const r=n.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];};
 const panel=e.firstElementChild,game=document.querySelector('[aria-label="Petz game"]'),bar=document.querySelector('[data-touch-bar]'),button=e.querySelector('button.nd-push');
 return{kind:e.dataset.savedDataNote,text:e.querySelector('p').textContent,title:e.querySelector('.nd-caption').textContent,note:box(panel),game:box(game),bar:bar&&!bar.hidden?box(bar):null,button:box(button),buttonText:button.textContent,screen:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]};}"""
STORED="()=>({asked:JSON.parse(localStorage.getItem('petz-port.storage-persist')??'null'),dismissed:localStorage.getItem('petz-port.saved-data-note'),calls:[...(window.__persist??[])]})"
WEEK='On an iPhone or iPad the browser may delete your saved Petz after a week without a visit. To keep them, add the game to the Home Screen (Share, then Add to Home Screen) and play from there, and use File > Back Up to keep a copy. The Home Screen game starts with its own saves: bring yours with File > Back Up here and File > Restore there.'

def serve(hidden=()):
 base=handler_for(load_project_assets(),runtime_config={'hidden':list(hidden),'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def wait(page,expression,timeout=30):
 until=time.monotonic()+timeout
 while time.monotonic()<until:
  value=page.evaluate(expression)
  if value:return value
  page.wait_for_timeout(100)
 raise AssertionError('Timed out waiting for '+expression[:120])

def touch(page,phone):
 # One touch (or click) on the game's picture: the game's first interaction.
 r=page.evaluate("()=>{const game=document.querySelector('[aria-label=\"Petz game\"]'),view=game.parentElement.getBoundingClientRect(),g=game.getBoundingClientRect();return[(Math.max(view.left,g.left)+Math.min(view.right,g.right))/2,Math.max(view.top,g.top)+(Math.min(view.bottom,g.bottom)-Math.max(view.top,g.top))*0.6]}")
 if phone:page.touchscreen.tap(r[0],r[1])
 else:page.mouse.click(r[0],r[1])

def begun(context,origin,runtime,fresh=True):
 # fresh: this browser has never been asked (a second start finds the first one's stored answer).
 page,errors,poll,tick=start(context,origin,runtime);dialogs=[];page.on('dialog',lambda d:(dialogs.append(d.message),d.dismiss()))
 page.wait_for_timeout(1500)  # the start's own watch (every 250 ms) has armed the request by now
 before=page.evaluate(STORED);assert (before['asked'] is None or not fresh) and before['calls']==[] and page.evaluate(NOTE) is None,('asked or shown before the first interaction',before)
 return page,errors,dialogs

def phone_tab(browser,origin,runtime,out):
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);context.add_init_script(PHONE%'false')
 try:
  page,errors,dialogs=begun(context,origin,runtime);touch(page,True)
  note=wait(page,NOTE);stored=page.evaluate(STORED);row={'upright':note,'stored':stored}
  assert stored['asked']['state']=='no' and stored['calls']==['persisted','persist'] and stored['dismissed'] is None,stored
  assert note['kind']=='week' and note['text']==WEEK and note['title']=='Keeping your Petz' and note['buttonText']=='OK',note
  n,g,b,k=note['note'],note['game'],note['bar'],note['button'];w,h=note['screen']
  assert (w,h)==(390,844) and n[0]>=0 and n[2]<=w and n[1]>=0 and n[3]<=h and note['scroll'][0]<=w,note  # inside the screen, no sideways scrolling
  assert n[1]>=g[3]-0.5,('the note must lie below the fitted game',note)
  assert b and n[3]<=b[1]+0.5,('the note must lie above the touch bar',note)
  assert k[3]-k[1]>=44 and k[0]>=n[0] and k[2]<=n[2] and k[3]<=n[3]+0.5,note
  page.screenshot(path=str(out/'phone-upright.png'))
  page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(800);side=wait(page,NOTE);row['sideways']=side
  n,k=side['note'],side['button'];w,h=side['screen']
  assert (w,h)==(844,390) and n[0]>=0 and n[2]<=w and n[1]>=0 and n[3]<=h and k[1]>=0 and k[3]<=h and k[3]-k[1]>=44 and side['scroll'][0]<=w,side
  assert side['bar'] is None or n[2]<=side['bar'][0]+0.5 or n[3]<=side['bar'][1]+0.5,('the note must not lie over the touch bar',side)
  page.screenshot(path=str(out/'phone-sideways.png'));page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(500)
  # The game still answers under and beside the note: its updates go on.
  tick=page.evaluate("()=>entryModule.applicationSession.snapshot().application.tick");page.wait_for_timeout(1500);assert page.evaluate("()=>entryModule.applicationSession.snapshot().application.tick")>tick
  page.locator('[data-saved-data-note] button.nd-push').tap();wait(page,"()=>document.querySelector('[data-saved-data-note]')===null")
  after=page.evaluate(STORED);assert after['dismissed'] is not None and after['calls']==['persisted','persist'],after
  assert not errors and not dialogs,(errors,dialogs);page.close()
  # A second start in the same browser: asked again, not told again.
  page,errors,dialogs=begun(context,origin,runtime,fresh=False);touch(page,True);again=wait(page,"()=>("+STORED+")().calls.length===2?("+STORED+")():null");page.wait_for_timeout(1500)
  assert page.evaluate(NOTE) is None and again['dismissed'] is not None and not errors and not dialogs,(again,errors,dialogs);row['secondStart']=again;return row
 finally:context.close()

def no_note(browser,origin,runtime,out,name,script,phone,viewport):
 context=browser.new_context(viewport=viewport,is_mobile=phone,has_touch=phone);context.add_init_script(script)
 try:
  page,errors,dialogs=begun(context,origin,runtime);touch(page,phone)
  stored=wait(page,"()=>("+STORED+")().asked?("+STORED+")():null");page.wait_for_timeout(1500)
  assert page.evaluate(NOTE) is None and stored['dismissed'] is None and stored['calls'].count('persist')==1 and not errors and not dialogs,(name,stored,errors,dialogs)
  page.screenshot(path=str(out/f'{name}.png'));return stored
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path)
 args=parser.parse_args();out=args.out or Path('local/saved-data-note')/args.runtime;out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'scope':'headless Edge made to look like an iPhone by an init script; no phone, no WebKit','status':'running'};server=serve();hiding=serve(['notice.saved_data'])
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    origin=f'http://127.0.0.1:{server.server_port}';phone={'width':390,'height':844}
    result['phoneTab']=phone_tab(browser,origin,args.runtime,out);print('phone tab ok',flush=True)
    result['hiddenByPolicy']=no_note(browser,f'http://127.0.0.1:{hiding.server_port}',args.runtime,out,'hidden-by-policy',PHONE%'false',True,phone);assert result['hiddenByPolicy']['asked']['state']=='no';print('policy ok',flush=True)
    result['homeScreen']=no_note(browser,origin,args.runtime,out,'home-screen',PHONE%'true',True,phone);assert result['homeScreen']['asked']['state']=='no';print('home screen ok',flush=True)
    result['desktop']=no_note(browser,origin,args.runtime,out,'desktop',DESKTOP,False,{'width':1200,'height':900});assert result['desktop']['asked']['state'] in ('yes','no') and result['desktop']['calls']==['persist'];print('desktop ok',flush=True)
    result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:
  for s in (server,hiding):s.shutdown();s.server_close()
  (out/'evidence.json').write_text(json.dumps(result,indent=1,default=str),encoding='utf-8')
 print(json.dumps({'status':result['status']}))
if __name__=='__main__':main()
