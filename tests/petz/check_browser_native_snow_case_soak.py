"""One bounded current-worker Snow/Case regression.

Real imports, Case admission, Go To and player actions; no native goal, RNG,
clock or actor setup. A read-only locomotion probe distinguishes local Case
reference loss from global Case loss and preserves the original null failure.
"""
import argparse
import hashlib
import json
import threading
import time
from pathlib import Path
from types import SimpleNamespace
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_scene_soak import Session, CASE_SLOT, centre, build_session_pets
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_options import menu,unlock_supported_toys
from tests.petz.check_browser_case_search import STATE as CASE

ROOT=Path(__file__).parents[2]
PETS=['maleCat','femaleCat','maleDog','femaleDog'] # the built test cat pair and dog pair, by role (tests/petz/test-pets.js)
PROBE_SITE='const r=references.caseReference(reference);owned=true;rect=virtual(r.fieldc,0x28);'
PROBE_CODE='const r=references.caseReference(reference);owned=true;world.observeSnowCaseRead?.(actor,r);rect=virtual(r.fieldc,0x28);'
SETUP=r"""async(R,C,G)=>{
 const{isNativeCaseTable}=await import('/petz/native-case-construction.js');
 const{world:w,heap:h,manager:m}=R.owners;
 G.snowCaseReads=0;G.snowCaseNullRead=null;
 const safe=f=>{try{return f();}catch(e){return{error:String(e.stack??e)};}},tok=p=>p?h.token(p):0;
 const initial=w.global66ab54;
 const capture=(actor,ref)=>({tick:w.getShlGlobals().field368,pet:actor?.execution.field3694&65535,
  local:ref?{token:tok(ref),target:tok(ref.fieldc),next:tok(ref.field4),previous:tok(ref.field8),selfNext:ref.field4===ref,selfPrevious:ref.field8===ref}:null,
  global:tok(w.global66ab54),staticGlobal:safe(()=>tok(h.readPointer(w.getNativeCaseStartupGlobalStorage(),12))),staticBytes:safe(()=>Array.from(h.bytes(w.getNativeCaseStartupGlobalStorage()))),
  initialCase:safe(()=>({token:tok(initial),canonical:isNativeCaseTable(initial.execution.field0),registered:m.actors.slice(0,m.actorCount).includes(initial),head:{token:tok(initial.execution.field43b0),next:tok(initial.execution.field43b0.field4),previous:tok(initial.execution.field43b0.field8)}})),caseNull:R.snapshot().caseNull??null});
 w.observeSnowCaseRead=(actor,ref)=>{G.snowCaseReads++;if(ref.fieldc===null||ref.fieldc===0)G.snowCaseNullRead=safe(()=>capture(actor,ref));};
 G.snowCaseDiagnostic=()=>safe(()=>capture(null,null));return G.snowCaseDiagnostic();
}"""
OBSERVE=r"""async(R,C,G)=>{
 const{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
 const{world:w,manager:m,heap:h}=R.owners,a=w.global66a820,text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 return{tick:w.getShlGlobals().field368,area:text(a.field32a),caseOpen:w.global66ab54?.execution.field3c60??null,
  caseReads:G.snowCaseReads,caseNullRead:G.snowCaseNullRead,caseDiagnostic:G.snowCaseDiagnostic?.(),caseNull:R.snapshot().caseNull??null,
  pets:m.actors.slice(0,m.actorCount).filter(p=>p&&isNativeBreedVtable(p.execution.field0)).map(p=>{const s=p.execution;return{id:s.field3694&65535,name:text(s.field3696),module:s.field0.module?.container,host:p===a.fieldc6c?.fieldc,adopted:!(s.field39a8&0x200),inArea:s.field3b58.fieldc===a,state:s.field3d04,substate:s.field3dc0,updates:s.field3e1c};}),
  runtime:R.snapshot()};
}"""

from tests.petz.native_manual_close import request_close

class SnowSession(Session):
    def __init__(self,browser,origin,log,files):
        # files: the file names of the built pets, which the session imports.
        source=(ROOT/'web/petz/native-pet-state-locomotion.js').read_text()
        assert source.count(PROBE_SITE)==1
        def context(**kwargs):
            c=browser.new_context(**kwargs)
            c.route('**/native-pet-state-locomotion.js',lambda r:r.fulfill(status=200,content_type='text/javascript',body=source.replace(PROBE_SITE,PROBE_CODE)))
            return c
        self.deadline=time.monotonic()+1800
        super().__init__(SimpleNamespace(new_context=context),origin,'worker',files,log)

    def check(self):
        if time.monotonic()>self.deadline: raise AssertionError('Snow workload exceeded its 1800-second wall bound')
        return super().check()

    def admit_named(self,name):
        until=time.monotonic()+300
        while time.monotonic()<until:
            pets=native(self.page,OBSERVE)['pets']
            if any(p['name']==name and p['adopted'] and p['inArea'] for p in pets): return
            slot=native(self.page,CASE_SLOT)
            if slot:
                self.page.mouse.move(slot['x'],slot['y']);self.page.mouse.down();self.wait(2);self.page.mouse.up()
                self.poll("()=>document.querySelector('[data-native-popup=true]')!==null")
                popup=self.page.locator('[data-native-popup=true]')
                choices=popup.locator('[data-command-id]')
                selected=False
                for i in range(choices.count()):
                    node=choices.nth(i)
                    if name.lower() in node.inner_text().lower() and node.is_enabled(): node.click();selected=True;break
                if not selected:self.page.keyboard.press('Escape')
                self.wait(20)
            else:self.wait(10)
        raise AssertionError({'admission':name,'state':native(self.page,OBSERVE)})

    def open_case(self):
        c=native(self.page,CASE)
        if c['open']!=1:
            self.move(*centre(c['sizeButton']));self.page.mouse.down();self.wait(2);self.page.mouse.up();self.wait(10)
        assert native(self.page,CASE)['open']==1

    def take(self,name,actions):
        self.open_case();c=native(self.page,CASE)
        matches=[i for i,n in enumerate(c['names']) if name.lower() in n.lower()]
        assert matches, (name,c['names'])
        for _ in range(40):
            cells=[i for i,k in enumerate(c['shown']) if k in matches]
            if cells:break
            visible=[k for k in c['shown'] if k>=0]
            self.move(*c['cells'][len(c['cells'])//2],ticks=0)
            self.page.mouse.wheel(0,100 if not visible or min(matches)>max(visible) else -100)
            self.wait(3);c=native(self.page,CASE)
        assert cells,(name,c)
        self.move(*c['cells'][cells[0]]);self.page.mouse.down();self.wait(4)
        held=native(self.page,CASE)['held'];assert held,(name,c)
        actions.append({'action':'take','name':name,'held':held})
        return c

    def ball(self,actions):
        self.take('Tennis Ball',actions)
        t=self.state()['transform'];self.move(int(t['width']*.65),int(t['height']*.65),steps=10)
        self.page.mouse.up();self.wait(30);self.rest()
        actions.append({'action':'ball drop'})

    def return_ball(self,actions):
        toy=next((t for t in self.state()['toys'] if t['module']=='Toyz/Tennis Ball.toy' and not t['held']),None)
        if toy and self.grab(toy):
            c=native(self.page,CASE);self.move(*c['cells'][0],steps=10);self.page.mouse.up();self.wait(20)
            actions.append({'action':'ball return','retired':not any(t['id']==toy['id'] for t in self.state()['toys'])})
        else:
            self.page.mouse.up();actions.append({'action':'ball return','skipped':'not available to player'})
        self.rest()

    def call_and_feed(self,actions):
        t=self.state()['transform'];x,y=self.to_page(int(t['width']*.7),int(t['height']*.75))
        self.page.mouse.dblclick(x,y,delay=100);self.wait(40)
        self.take('Cheese',actions);self.move(int(t['width']*.65),int(t['height']*.7),steps=10)
        self.page.mouse.up();self.wait(40);self.rest();actions.append({'action':'call and cheese drop'})


def run(browser,origin,updates,out):
    rows=build_session_pets(PETS,out/'pets') # the four pets are built for the run
    files={row['file'].name:row['file'] for row in rows};names={row['role']:row['name'] for row in rows}
    digest={n:hashlib.sha256(p.read_bytes()).hexdigest() for n,p in files.items()}
    log=lambda stage,**kw:print(json.dumps({'stage':stage,**kw}),flush=True)
    s=None;result={'requestedUpdates':updates,'originalHashes':digest,'actions':[],'samples':[]}
    try:
        s=SnowSession(browser,origin,lambda message:log('session',message=message),list(files))
        assert s.runtime=='worker'
        if native(s.page,AREA)!='Family Room':travel(s.page,s.poll,s.tick,'global66aacc',0x3c90,'Family Room')
        native(s.page,SETUP)
        for name in (names['maleCat'],names['maleDog']):s.admit_named(name)
        s.open_case()
        menu(s.page,'^Cheat Options');panel=s.page.locator('[data-browser-options=cheat]');panel.wait_for(state='visible')
        busy="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        s.poll(busy);unlock_supported_toys(panel);s.poll(busy)
        assert panel.locator('[role=alert]').inner_text()==''
        panel.get_by_role('button',name='Close window',exact=True).click();s.wait(10)
        s.go('Snow Scene');s.open_case();start=s.tick();s.rest()
        initial=native(s.page,OBSERVE);result['initial']=initial
        log('snow-start',state=initial)
        plan=[(200,'ball'),(600,'pet'),(1800,'carry_toy'),(3200,'return_ball'),(4000,'pet'),(5900,'call_and_feed'),(6500,'carry_toy'),(7100,'pet')]
        last=time.monotonic();last_tick=start;stall=last
        while s.tick()-start<updates or plan:
            done=s.tick()-start
            if plan and done>=plan[0][0]:
                at,action=plan.pop(0);result['doing']={'action':action,'at':done};log('snow-action',**result['doing'])
                action_started=time.monotonic();action_start_tick=s.tick()
                getattr(s,action)(result['actions']);s.open_case()
                action_end_tick=s.tick()
                timing={'action':action,'wallSeconds':round(time.monotonic()-action_started,3),'startUpdates':action_start_tick-start,'endUpdates':action_end_tick-start}
                result.setdefault('actionTimings',[]).append(timing);log('snow-action-completed',**timing)
            s.check();s.poll('()=>true');s.page.wait_for_timeout(250)
            tick=s.tick()
            if tick!=last_tick:last_tick=tick;stall=time.monotonic()
            assert time.monotonic()-stall<120,'No Snow update for 120 seconds'
            if time.monotonic()-last>=30:
                state=native(s.page,OBSERVE);assert state['area']=='Snow Scene' and state['caseOpen']==1,state
                assert not state['caseNullRead'],state
                result['samples'].append(state);log('snow-progress',updates=tick-start,state=state);last=time.monotonic()
        final=native(s.page,OBSERVE);result['final']=final;result['actualUpdates']=s.tick()-start
        result['snowCaseReads']=final['caseReads']-initial['caseReads']
        assert result['actualUpdates']>=updates and result['snowCaseReads']>0 and not final['caseNullRead'],final
        result['threePetsObserved']=any(sum(p['inArea'] for p in r['pets'])>=3 for r in [*result['samples'],final])
        request_close(s.page)
        s.poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=180)
        closed=s.page.evaluate('entryModule.applicationSession.snapshot().application')
        for name in ('heap','watchers'):assert all(v==0 for v in closed[name].values()),closed
        assert closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0} and closed['mixers']==0,closed
        assert closed['graphics']['ownedBitmaps']==closed['graphics']['ownedBytes']==0,closed
        assert closed['windows']=={'classes':0,'windows':0},closed
        assert all(closed['messages'][k]==0 for k in ('windows','timers','queued')) and not closed['messages']['scheduled'] and not closed['messages']['faulted'],closed
        assert closed['display']['windows']==closed['display']['leases']==0 and closed['input']['disposed'],closed
        result['closed']=closed;result['status']='passed';log('snow-accepted',result=result)
    except Exception as error:
        result['status']='failed';result['error']=repr(error)
        if s:
            for key,fn in [('application',lambda:s.page.evaluate('()=>entryModule.applicationSession.snapshot()')),('native',lambda:native(s.page,OBSERVE)),('body',lambda:s.page.locator('body').inner_text())]:
                try:result[key]=fn()
                except Exception as read_error:result[key]={'readError':repr(read_error)}
            result['consoleErrors']=s.errors
            try:s.page.screenshot(path=str(out/'snow-case-current-worker-failure.png'),timeout=15000)
            except Exception as screenshot_error:result['screenshotError']=repr(screenshot_error)
        log('snow-failed',result=result);raise
    finally:
        result['originalUnchanged']={n:hashlib.sha256(files[n].read_bytes()).hexdigest()==v for n,v in digest.items()}
        (out/'snow-case-current-worker.json').write_text(json.dumps(result,indent=2))
        if s:s.close()
        assert all(result['originalUnchanged'].values())


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--updates',type=int,default=8000);parser.add_argument('--out',type=Path,default=ROOT/'local',help='folder for the built pets and the result files');args=parser.parse_args()
    assert args.updates>6800;args.out.mkdir(parents=True,exist_ok=True)
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.updates,args.out)
            finally:browser.close()
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
