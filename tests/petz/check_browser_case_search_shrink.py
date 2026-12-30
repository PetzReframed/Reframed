"""The Case search button never shows on a Case that is no longer drawn open.

Reported case: when the Case's size button makes it smaller, the search icon stayed in the
air for a few frames. The size buttons run after the search's input in the same update, so
the search used to close one update late. This check opens the Case in the Family Room,
samples every presented frame (the search root's hidden flag, and one canvas pixel of the
Case's margin beside the button) while the size button is pressed, three times, and
requires no frame that shows the button without the open Case under it.
--runtime main|worker, 60 FPS presentation. Evidence: local/case-search-shrink/<runtime>.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,json,threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.check_browser_case_search import STATE,UI
SAMPLER=r"""()=>{const root=document.querySelector('[data-case-search=true]'),button=root.querySelector('[data-case-search-button=true]'),host=root.parentElement,canvas=[...host.querySelectorAll('canvas')].find(c=>c.offsetWidth>0),ctx=canvas.getContext('2d');
 const b=button.getBoundingClientRect(),c=canvas.getBoundingClientRect(),k=canvas.width/c.width,x=Math.round((b.left-c.left)*k)-4,y=Math.round((b.top-c.top)*k)+10,read=()=>[...ctx.getImageData(x,y,1,1).data.slice(0,3)].join(','),open=read(),samples=[];let running=true;
 const channel=new MessageChannel();channel.port1.onmessage=()=>{samples.push({hidden:root.hidden,caseThere:read()===open});if(running)requestAnimationFrame(()=>channel.port2.postMessage(0));};
 requestAnimationFrame(()=>channel.port2.postMessage(0));window.caseAir={stop(){running=false;return{open,samples};}};}"""
def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path)
 args=parser.parse_args();runtime=args.runtime;out=args.out or Path('local/case-search-shrink')/runtime;out.mkdir(parents=True,exist_ok=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':60})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();result={'runtime':runtime,'status':'running','rounds':[]}
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    context=browser.new_context(viewport={'width':1200,'height':900});page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',runtime)
    state=lambda:native(page,STATE);wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
    def press_size(s,after):
     size=s['sizeButton'];t=s['transform'];page.mouse.move(t['left']+(size[0]+size[2])//2*t['sx'],t['top']+(size[1]+size[3])//2*t['sy'],steps=4);wait(2);page.mouse.down();wait(3);page.mouse.up();wait(after)
    travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room');wait(20);assert native(page,AREA)=='Family Room'
    for _ in range(3):
     s=state()
     if s['open']!=1:press_size(s,10);s=state()
     assert s['open']==1 and not page.evaluate(UI)['hidden'],s['open']
     page.evaluate(SAMPLER);wait(6);press_size(s,12);samples=page.evaluate('caseAir.stop()')['samples'];after=state()
     row={'frames':len(samples),'shownFrames':sum(1 for x in samples if not x['hidden']),'caseGoneFrames':sum(1 for x in samples if not x['caseThere']),'inAirFrames':sum(1 for x in samples if not x['hidden'] and not x['caseThere']),'openAfter':after['open'],'hiddenAfter':page.evaluate(UI)['hidden']}
     result['rounds'].append(row)
     # The sampler saw the open Case with its button, then the smaller Case; never the button without the open Case.
     assert row['shownFrames']>10 and row['caseGoneFrames']>10 and row['inAirFrames']==0 and row['openAfter']!=1 and row['hiddenAfter'],row
    assert not errors,errors;result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:
  server.shutdown();server.server_close();(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 print(json.dumps(result))
if __name__=='__main__':main()
