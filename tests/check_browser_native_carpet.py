"""Real carpet acquisition, roll/unroll interaction, refresh and full Close.

Build tests.prepare_native_carpet_candidate first. All gameplay uses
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
from tests.prepare_native_carpet_candidate import DEFAULT_DESTINATION, module_overlays

ROOT = Path(__file__).resolve().parents[1]
STATE = r"""async R=>{const {createNativeOptionStorage}=await import("/native-option-storage.js"),{nativeFamilyRoomToyKind}=await import("/native-family-room-toy-construction.js");const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;
return{tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&['Toyz/Blue Carpet.toy','Toyz/Green Carpet.toy','Toyz/Genie Lamp.toy'].includes(a.execution.field0?.module?.container)).map(a=>{const s=a.execution,name=String.fromCharCode(...h.bytes(a,0x3696,256)).split("\0")[0],key=name+" "+((s.field3694<<16)>>16)+"'s rolled",data=new Uint8Array(4),has=createNativeOptionStorage(w).read(w.global6658d0,key,data,4,3,0);return{key,option:has?Array.from(data):null,kind:nativeFamilyRoomToyKind(s.field0),saveable:s.flag366a,flags:s.field39a8,id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],state:s.field3c6c,saved:s.field3c70,rubTimer:s.field0.module.container==='Toyz/Genie Lamp.toy'?s.field3c68:null,rubbing:s.field0.module.container==='Toyz/Genie Lamp.toy'?s.flag3c6c:null,depth:s.field3b6c,grabbable:s.flag3667,inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),frame:s.field3c24?.field112,group:s.field3c24?String.fromCharCode(...s.field3c24.field10).split('\0')[0]:null};})};}"""
NAMES=['Blue Carpet','Green Carpet']

from tests.native_manual_close import request_close

def run(browser,origin,runtime,lamp=False):
    context=browser.new_context(viewport={'width':1200,'height':900})
    result={'runtime':runtime,'scope':'empty-roster real carpet input and refresh'}
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        state=lambda:native(page,STATE)
        def wait(n):
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=180)
            assert not errors,errors
        def move(x,y,steps=8):
            t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
        def toy(name):
            rows=[r for r in state()['toys'] if r['module']=='Toyz/'+name+'.toy' and r['inArea']]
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
                    move(x+max(-20,min(20,destination-x)),y,1);wait(3)
                    if native(page,CASE_ROW,name+'.toy'):break
                page.mouse.up();wait(5);row=native(page,CASE_ROW,name+'.toy')
            assert row,{'name':name,'case':native(page,NAV,name+'.toy')}
            move(row['x'],row['y']);page.mouse.down();wait(3);assert toy(name)['held'],state()
        def pickup(name):
            l,t,r,b=toy(name)['rect']
            for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
                move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
                if toy(name)['held']:return
                page.mouse.up();wait(3)
            raise AssertionError({'pickup':toy(name)})
        def unroll(name,point):
            move(*point);wait(8);page.mouse.up();wait(40)
            row=toy(name);assert row['state']==1 and row['depth']==-50000 and not row['held'],row
            return row
        def roll(name):
            assert toy(name)['state']==1,toy(name)
            move(*centre(toy(name)['rect']));page.mouse.down();wait(3);page.mouse.up();wait(40)
            row=toy(name);assert row['state']==5 and row['grabbable']==1 and row['depth']==0 and not row['held'],row
            return row
        menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
        ready="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(ready);panel.get_by_role('button',name='Unlock supported toys',exact=True).click();poll(ready)
        assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
        current=native(page,AREA);travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Family Room')
        wait(25);assert state()['roster']==0
        points=[(550,470),(820,590)]
        for name,point in zip(NAMES,points):
            acquire(name);unroll(name,point);roll(name);pickup(name);unroll(name,point)
            print(json.dumps({'stage':'carpet-used','runtime':runtime,'toy':toy(name)}),flush=True)
        roll('Green Carpet');wait(12);result['beforeRefresh']=state();print(json.dumps({'stage':'before-refresh','state':result['beforeRefresh']}),flush=True)
        page.screenshot(path=str(ROOT/f'local/carpet-{runtime}-use.png'))
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
        poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
        if native(page,AREA)!='Family Room':
            current=native(page,AREA);travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Family Room');wait(25)
        result['restored']=state()
        for name,expected in [('Blue Carpet',1),('Green Carpet',5)]:
            before=next(r for r in result['beforeRefresh']['toys'] if r['module']=='Toyz/'+name+'.toy');after=toy(name)
            assert after['id']==before['id'] and after['state']==expected and not after['held'],{'before':before,'after':after}
        roll('Blue Carpet')
        for name,point in zip(NAMES,points):pickup(name);unroll(name,point)
        if lamp:
            # Floating rejects every overlapping sprite; place both carpets on clear floor.
            for name,point in zip(NAMES,[(820,450),(820,550)]):roll(name);pickup(name);unroll(name,point)
            acquire('Genie Lamp');move(350,400);wait(6);page.mouse.up();wait(25)
            def lamp_points():
                return native(page,r"""async R=>{const{createNativeFilmstripFrames}=await import('/native-filmstrip-frames.js'),{world:w,manager:m}=R.owners,a=m.actors.slice(0,m.actorCount).find(a=>a.execution.field0?.module?.container==='Toyz/Genie Lamp.toy'),s=a.execution,f=s.field3c24,api=createNativeFilmstripFrames(w),now=api.rectangle(f,{},(f.field112<<16)>>16),handle=api.rectangle(f,{},api.find(f,'HandleLoc')),dx=s.field140-now.field0,dy=s.field144-now.field4;return{rect:[s.field140,s.field144,s.field148,s.field14c],handle:[handle.field0+dx,handle.field4+dy,handle.field8+dx,handle.fieldc+dy]};}""")
            floated=False
            for attempt in range(30):
                bounds=lamp_points();l,t,r,b=bounds['rect'];hl,ht,hr,hb=bounds['handle']
                point=next((l+(r-l)*fx,t+(b-t)*fy) for fx,fy in[(.5,.65),(.4,.65),(.6,.65),(.5,.5),(.3,.5)] if not(hl<=l+(r-l)*fx<hr and ht<=t+(b-t)*fy<hb))
                move(*point);page.mouse.down();wait(2);pressed=toy('Genie Lamp');wait(18);page.mouse.up();wait(2)
                rows=[toy(name) for name in NAMES]
                print(json.dumps({'stage':'carpet-lamp-rub','runtime':runtime,'attempt':attempt,'lamp':toy('Genie Lamp'),'point':point,'pressed':pressed,'toys':rows}),flush=True)
                if any(row['group']=='Float' or row['state']==4 for row in rows):floated=True;break
                move(980,350);wait(12)
            assert floated,{'lamp':toy('Genie Lamp'),'carpets':[toy(name) for name in NAMES]}
            result['lampFloat']=[toy(name) for name in NAMES]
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
        for owner in ['watchers','windows','display','graphics']:assert all(v==0 for v in closed[owner].values()),closed
        assert closed['mixers']==0 and not any(closed['messages'].values()),closed
        assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'carpet-accepted','result':result}),flush=True)
    except Exception:
        if 'page' in locals():
            try:
                print(json.dumps({'stage':'carpet-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True)
                page.screenshot(path=str(ROOT/f'local/carpet-{runtime}-failure.png'))
            except Exception as error:print('Diagnostic failure: '+str(error),flush=True)
        raise
    finally:context.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--lamp',action='store_true');args=parser.parse_args()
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
        print(json.dumps({'stage':'carpet-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest() for p,b in overlays.items()}}),flush=True)
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,origin,args.runtime,args.lamp)
            finally:browser.close()
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
