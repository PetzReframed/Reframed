"""Real Treasure Chest latch input and South Seas reentry, with controlled theme.

The existing forceNativeSouthSeasThemedToy hook selects the Chest while the
native theme draw is still consumed. All subsequent input, animation, state
changes and retirement are native. This does not prove natural theme selection
or child drop/contact behavior.
"""
import argparse
import hashlib
import json
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import SNAPSHOT, travel
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre, inside
from tests.petz.check_browser_native_room_inventory import ORIGINAL

ROOT = Path(__file__).parents[2]
STATE = """async(R,C,G,remember)=>{
 const {createNativeTreasureChest}=await import('/petz/native-treasure-chest.js');
 const {world,heap,manager}=R.owners,area=world.global66a820,a=area.fieldc90.fieldc,s=a.execution;
 const all=manager.actors.slice(0,manager.actorCount).filter(Boolean),r=createNativeTreasureChest(world).frameRect(a,{},'LatchLoc',true),stack=s.field3c24.field114;
 if(remember)G.observedChest=a;
 const c=world.global66ab54,cs=c.execution,handle=heap.bytes(c,0x3bb0,16),d=new DataView(handle.buffer,handle.byteOffset,16);
 return{tick:R.snapshot().tick,token:heap.token(a),module:s.field0.module.container,inArea:s.field3b64===area,state:s.field353c,countdown:s.field3c68,grabbable:s.flag3667,held:s.field3c38!==null&&s.field3c38!==0,done:stack.field90<=stack.field98,frame:s.field3c24.field112,rect:[s.field140,s.field144,s.field148,s.field14c],latch:[r.field0,r.field4,r.field8,r.fieldc],count:all.filter(a=>a.execution.field0?.module?.container==='Toyz/Treasure Chest.toy'&&a.execution.field3b64===area).length,
 case:{rect:[cs.field140,cs.field144,cs.field148,cs.field14c],handle:[0,4,8,12].map(o=>d.getInt32(o,true)),held:cs.field3c38===world.global66a338},runtime:R.snapshot()};
}"""
RETIRED = """(R,C,G)=>({registered:R.owners.manager.actors.slice(0,R.owners.manager.actorCount).includes(G.observedChest),runtime:R.snapshot()})"""


def run(browser, origin, runtime):
    original_hash = hashlib.sha256(ORIGINAL.read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width':1200,'height':900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror',lambda e:errors.append(getattr(e,'stack',None) or str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.text.startswith('Failed to load resource:') else None)
        def poll(expression,arg=None,timeout=240,where='page'):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                snapshot=page.evaluate(SNAPSHOT)
                if snapshot['error'] or errors:
                    print(json.dumps({'stage':'chest-failure','snapshot':snapshot,'errors':errors}),flush=True)
                    raise RuntimeError(snapshot['error'] or str(errors))
                if (native(page,expression,arg) if where=='native' else page.evaluate(expression,arg)):return
                page.wait_for_timeout(75)
            raise AssertionError({'timeout':expression,'snapshot':page.evaluate(SNAPSHOT),'chest':native(page,STATE)})
        page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert ('worker' if application_worker(page) else 'main')==runtime
        native(page,"R=>{R.owners.world.forceNativeSouthSeasThemedToy='Treasure Chest';return true;}")
        tick=lambda:page.evaluate(SNAPSHOT)['tick']
        entry=travel(page,poll,tick,'global66ab54', 0x3ca4,'South Seas')
        first=native(page,STATE,True);print(json.dumps({'stage':'chest-entry','state':first}),flush=True)
        assert first['count']==1 and first['inArea'] and first['state']==0 and not first['held'],first
        case_moves=[]
        def latch_click():
            poll('R=>{const s=R.owners.world.global66a820.fieldc90.fieldc.execution,t=s.field3c24.field114;return t.field90<=t.field98&&s.field3c68<=0;}',where='native')
            state=native(page,STATE);point=centre(state['latch'])
            if inside(point,state['case']['rect']):
                start=native(page,POINT,centre(state['case']['handle']))
                page.mouse.move(start['x'],start['y']);page.mouse.down()
                poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+3)
                assert native(page,STATE)['case']['held']
                for step in range(1,11):
                    page.mouse.move(start['x'],start['y']-step*25)
                    poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2)
                page.mouse.up();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+4)
                moved=native(page,STATE);case_moves.append({'before':state['case'],'after':moved['case']})
                assert not moved['case']['held'] and not inside(centre(moved['latch']),moved['case']['rect']),moved
                state=moved;point=centre(state['latch'])
            p=native(page,POINT,point);page.mouse.move(p['x'],p['y']);page.mouse.down()
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2);page.mouse.up()
        latch_click()
        poll('R=>{const s=R.owners.world.global66a820.fieldc90.fieldc.execution,t=s.field3c24.field114;return s.field353c===2&&s.field3c68===-1&&t.field90<=t.field98;}',where='native')
        opened=native(page,STATE);assert opened['grabbable']==0 and opened['count']==1,opened
        page.screenshot(path=str(ROOT/f'local/browser-treasure-chest-{runtime}-open.png'))
        latch_click()
        poll('R=>{const s=R.owners.world.global66a820.fieldc90.fieldc.execution,t=s.field3c24.field114;return s.field353c===0&&s.field3c68===-1&&t.field90<=t.field98;}',where='native')
        closed=native(page,STATE);assert closed['grabbable']==1,closed
        travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
        retired=native(page,RETIRED);assert not retired['registered'],retired
        reentry=travel(page,poll,tick,'global66ab54',0x3ca4,'South Seas')
        second=native(page,STATE);assert second['count']==1 and second['state']==0 and second['inArea'],second
        assert not native(page,RETIRED)['registered']
        assert second['runtime']['stack']=={'frames':0,'bytes':0} and second['runtime']['display']['leases']==0 and second['runtime']['intro']['paints']==0,second
        assert not errors and hashlib.sha256(ORIGINAL.read_bytes()).hexdigest()==original_hash
        page.screenshot(path=str(ROOT/f'local/browser-treasure-chest-{runtime}.png'))
        result={'runtime':runtime,'selection':'documented controlled theme hook; original draw consumed','entry':entry,'first':first,'opened':opened,'closed':closed,'caseMoves':case_moves,'retired':retired,'reentry':reentry,'second':second,'originalHash':original_hash}
        print(json.dumps({'stage':'treasure-chest-accepted','result':result}),flush=True)
        return result
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker');args=parser.parse_args()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
            finally:browser.close()
    finally:server.shutdown();server.server_close()


if __name__=='__main__':main()
