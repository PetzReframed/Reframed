"""Real Wicker Basket acquisition, contained toy movement, refresh and full Close.

Build tests.prepare_native_wicker_basket_candidate first. All gameplay uses
mouse input; observations read native owners without replacing their behavior.
"""
import argparse
import hashlib
import json
from pathlib import Path
import threading
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native, application_worker
from tests.check_browser_native_options import start, menu
from tests.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.check_browser_native_garden import CASE_ROW, centre
from tests.check_browser_native_flower_seeds import NAV
from tests.prepare_native_wicker_basket_candidate import DEFAULT_DESTINATION, module_overlays

ROOT = Path(__file__).resolve().parents[1]
STATE = r"""R=>{const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;
const actors=m.actors.slice(0,m.actorCount).filter(Boolean),basket=actors.find(a=>a.execution.field0?.module?.container==='Toyz/Wicker Basket.toy'&&tok(a.execution.field3b64)===tok(w.global66a820));
return{tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:actors.filter(a=>['Toyz/Wicker Basket.toy','Toyz/Tennis Ball.toy'].includes(a.execution.field0?.module?.container)).map(a=>{const s=a.execution;return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],inner:s.field0.module.container==='Toyz/Wicker Basket.toy'?[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]:null,inArea:tok(s.field3b64)===tok(w.global66a820),inBasket:!!basket&&tok(s.field3b64)===tok(basket.execution.field3430),held:tok(s.field3c38)===tok(w.global66a338),frame:s.field3c24?.field112};})};}"""

from tests.native_manual_close import request_close

def run(browser, origin, runtime):
    context=browser.new_context(viewport={'width':1200,'height':900})
    result={'runtime':runtime,'scope':'empty-roster real player input and nested toy persistence'}
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        state=lambda:native(page,STATE)
        wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
        def move(x,y,steps=8):
            t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
        def basket():
            rows=[r for r in state()['toys'] if r['module']=='Toyz/Wicker Basket.toy' and r['inArea']]
            assert len(rows)==1,state()
            return rows[0]
        def child():
            rows=[r for r in state()['toys'] if r['id']==result['childId'] and r['module']=='Toyz/Tennis Ball.toy']
            assert len(rows)==1,state()
            return rows[0]
        def acquire(name):
            row=native(page,CASE_ROW,name+'.toy')
            for _ in range(4):
                if row:break
                nav=native(page,NAV,name+'.toy');assert nav['index']>=0,nav
                move(*centre(nav['knob']));page.mouse.down();wait(3)
                for _ in range(16):
                    nav=native(page,NAV,name+'.toy');target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
                    x,y=centre(nav['knob']);destination=nav['start']+(nav['end']-nav['start'])*target/nav['max']
                    # Case4e4750 only scrolls within 60 pixels of the current knob.
                    # Consume short actual pointer moves before advancing further.
                    move(x+max(-20,min(20,destination-x)),y,1);wait(3)
                    if native(page,CASE_ROW,name+'.toy'):break
                page.mouse.up();wait(5);row=native(page,CASE_ROW,name+'.toy')
            assert row,{'name':name,'case':native(page,NAV,name+'.toy')}
            move(row['x'],row['y']);page.mouse.down();wait(3)
            held=[r for r in state()['toys'] if r['module']=='Toyz/'+name+'.toy' and r['held']]
            assert len(held)==1,state()
            return held[0]
        def pickup():
            l,t,r,b=basket()['rect']
            for fx,fy in[(.1,.8),(.9,.8),(.1,.4),(.9,.4),(.5,.95),(.5,.2),(.5,.5)]:
                move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
                if basket()['held']:return
                page.mouse.up();wait(3)
            raise AssertionError({'pickup':basket()})

        menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
        ready="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(ready);panel.get_by_role('button',name='Unlock supported toys',exact=True).click();poll(ready)
        assert panel.locator('[role=alert]').inner_text()==''
        panel.get_by_role('button',name='Close',exact=True).click()
        current=native(page,AREA)
        travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Family Room')
        wait(25);assert state()['roster']==0
        acquire('Wicker Basket');move(650,500);wait(6);page.mouse.up();wait(30)
        before=basket();assert before['inner'][2]>before['inner'][0] and before['inner'][3]>before['inner'][1],before
        result['basketId']=before['id'];result['childId']=acquire('Tennis Ball')['id']
        l,t,r,b=basket()['inner'];move((l+r)/2,(t+b)/2);wait(6);page.mouse.up();wait(12)
        assert child()['inBasket'] and not child()['held'],state()
        child_before=child()['rect'];pickup();move(760,470);wait(8)
        assert child()['inBasket'] and child()['rect']!=child_before,state()
        page.mouse.up();wait(25)
        result['beforeRefresh']=state()
        print(json.dumps({'stage':'basket-containing-toy','result':result}),flush=True)
        page.screenshot(path=str(ROOT/f'local/wicker-basket-{runtime}-use.png'))

        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
        poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
        if native(page,AREA)!='Family Room':
            current=native(page,AREA)
            travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Family Room');wait(25)
        assert basket()['id']==result['basketId'] and child()['inBasket'],state()
        child_before=child()['rect'];pickup();move(630,480);wait(8)
        assert child()['inBasket'] and child()['rect']!=child_before,state()
        page.mouse.up();wait(20);result['restored']=state()
        request_close(page);until=time.monotonic()+180
        while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
            snap=page.evaluate(SNAPSHOT)
            if snap['error'] or errors:raise RuntimeError(snap['error'] or errors)
            alert=page.get_by_role('alertdialog')
            if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
            assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
        closed=page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v==0 for v in closed['heap'].values()),closed
        assert closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0},closed
        for owner in ['watchers','windows','display','graphics']:
            assert all(v==0 for v in closed[owner].values()),closed
        assert closed['mixers']==0 and not any(closed['messages'].values()),closed
        assert not errors,errors;result['closed']=closed
        print(json.dumps({'stage':'basket-accepted','result':result}),flush=True)
    except Exception:
        if 'page' in locals():
            try:
                print(json.dumps({'stage':'basket-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True)
                page.screenshot(path=str(ROOT/f'local/wicker-basket-{runtime}-failure.png'))
            except Exception as error:print('Diagnostic failure: '+str(error),flush=True)
        raise
    finally:context.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
    overlays=module_overlays();base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=DEFAULT_DESTINATION)
    class Handler(base):
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path in overlays:self.send_data(200,overlays[self.path],'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        origin=f'http://127.0.0.1:{server.server_port}'
        with urlopen(origin+'/api/native-application/manifest.json') as response:assert json.load(response)==json.loads((DEFAULT_DESTINATION/'manifest.json').read_bytes())
        for path,data in overlays.items():
            with urlopen(origin+path) as response:assert response.read()==data,path
        print(json.dumps({'stage':'basket-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest() for p,b in overlays.items()}}),flush=True)
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,origin,args.runtime)
            finally:browser.close()
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
