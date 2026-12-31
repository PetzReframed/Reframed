"""Observe an unforced original-resource South Seas ship cycle.

The sole runtime observer delegates the existing Host phase generator unchanged.
It records actual film frames, state, host transfer and conditional scene host
information before/after phase8. No RNG, animation, goals or membership is set.
Helpers can be reused by the public room inventory check to share one session.
"""
import argparse
import json
import threading
import time

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import travel, SNAPSHOT

INSTALL = """async(R,C,G)=>{
 const {nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const w=R.owners.world,h=R.owners.heap,original=w.dispatchWorldSpriteUpdateTask;
 if(typeof original!=='function'||G.shipCycleObservation)throw Error('Ship observer requires the original phase dispatcher once.');
 const o=G.shipCycleObservation={events:[],frames:{0:new Set(),1:new Set(),2:new Set()},calls:0,hostIds:new Set(),gifts:new Set(),ship:null,groups:null};
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 function observe(actor,where){
  const s=actor.execution,f=s.field3c24,a=w.global66a820,host=s.field3b64;
  if(o.ship===null){o.ship=actor;const shared=f.field148;o.groups=h.pointerWords(shared.field84).slice(0,shared.field88).map(r=>({name:text(r.field10),first:r.field14,count:r.field1c}));}
  if(o.ship!==actor)throw Error('Ship observer reached a replacement before the cycle completed.');
  let hostName=null;if(host){try{hostName=text(host.field32a);}catch{hostName='non-area';}}
  const row={where,tick:w.getShlGlobals().field368,state:s.field3c60,frame:f.field112,queue:[f.field114.field98,f.field114.field90],host:hostName,rect:[s.field140,s.field144,s.field148,s.field14c]};
  o.frames[row.state]?.add(row.frame);const last=o.events.at(-1);
  if(!last||last.state!==row.state||last.host!==row.host)o.events.push(row);
  const pet=a.field0?.module?.container==='Area/South Seas.env'?a.fieldc6c.fieldc:null;
  if(pet){o.hostIds.add(pet.execution.field3694);const gift=pet.execution.field32fc;if(gift?.execution?.field0?.module?.container)o.gifts.add(gift.execution.field0.module.container);}
 }
 w.dispatchWorldSpriteUpdateTask=function*(actor,host,slot,...rest){
  const ship=slot===8&&nativeKitchenPropKind(actor?.execution?.field0)==='ssship';
  if(ship)observe(actor,'before');const result=yield* original.call(this,actor,host,slot,...rest);
  if(ship){o.calls++;observe(actor,'after');}return result;
 };
 o.restore=()=>{w.dispatchWorldSpriteUpdateTask=original;};return true;
}"""
READ = """(R,C,G)=>{const o=G.shipCycleObservation;if(!o)return null;return{events:o.events,groups:o.groups,frames:Object.fromEntries(Object.entries(o.frames).map(([k,v])=>[k,[...v]])),calls:o.calls,hostIds:[...o.hostIds],gifts:[...o.gifts],tick:R.snapshot().tick,stack:R.snapshot().stack};}"""
RETIRE = """(R,C,G)=>{const o=G.shipCycleObservation;o.restore();try{R.owners.heap.bytes(o.ship);return false;}catch(e){return /freed/.test(e.message);}}"""


def install_ship_observer(page):
    assert native(page, INSTALL)


def observe_ship_cycle(page, tick, errors, max_updates=1500, timeout=180):
    started=tick();deadline=time.monotonic()+timeout;last=None
    while time.monotonic()<deadline:
        state=page.evaluate(SNAPSHOT)
        if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
        last=native(page, READ)
        events=last['events'];crib=next((i for i,e in enumerate(events) if e['state']==2 and e['host']=='Crib'),None)
        if crib is not None and any(e['state']==0 and e['host']=='South Seas' for e in events[crib+1:]):
            before=events[:crib]
            assert any(e['state']==0 and e['host']=='South Seas' for e in before),last
            assert any(e['state']==1 and e['host']=='South Seas' for e in before),last
            assert any(e['state']==2 and e['host']=='South Seas' for e in before),last
            assert all(len(last['frames'][str(i)])>1 for i in range(3)),last
            selected={r['name']:(r['first'],r['count']) for r in last['groups']}
            assert {k:selected[k] for k in ['OnscreenA','WaitA','OffscreenA']}=={'OnscreenA':(0,51),'WaitA':(51,10),'OffscreenA':(61,40)},last
            for i,name in enumerate(['OnscreenA','WaitA','OffscreenA']):
                first,count=selected[name]
                assert len([f for f in last['frames'][str(i)] if first<=f<first+count])>1,last
            assert last['stack']=={'frames':0,'bytes':0},last
            return last
        if tick()-started>=max_updates: break
        page.wait_for_timeout(100)
    raise AssertionError('No complete ship cycle in bounded ordinary updates: '+json.dumps(last))


def run(browser,origin,runtime):
    context=browser.new_context(viewport={'width':1200,'height':900})
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        install_ship_observer(page)
        entered=travel(page,poll,tick,'global66ab54', 0x3ca4,'South Seas');entered.pop('rows')
        result=observe_ship_cycle(page,tick,errors)
        # Stop observing before the exit can retire this exact owner.
        native(page,'(R,C,G)=>G.shipCycleObservation.restore()')
        exited=travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room');exited.pop('rows')
        assert native(page,RETIRE),'original exit must free the ship allocation'
        assert not errors
        return {'runtime':runtime,'entry':entered,'cycle':result,'exit':exited,'shipFreed':True}
    finally: context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)),flush=True)
            finally:browser.close()
    finally:server.shutdown();server.server_close()


if __name__=='__main__':main()
