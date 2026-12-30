"""Bounded real room visits observing natural Wild West host gifts, without forced rolls."""
import argparse
import hashlib
import json
import threading
import time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from tests.petz import check_browser_native_wild_west_populated as base
from tests.petz.check_browser_native_goto import built_cat

INSTALL_OBSERVER=r"""async(R,C,G)=>{const{world:w,heap:h}=R.owners;
 const{createNativeDownloadLoading}=await import('/petz/native-download-loading.js');
 const{createNativePetPickupAttachment}=await import('/petz/native-pet-pickup-attachment.js');
 if(G.wildWestGiftObservations)throw Error('Gift observer already installed');
 const events=G.wildWestGiftObservations=[],token=x=>x?h.token(x):0;
 // These hooks are absent in production. Each adapter delegates the exact existing
 // default once, returns its result unchanged, and records primitive values only.
 for(const[name,kind]of[['loadNativeWildWestGift','gift-created'],['loadNativeWildWestFoundToy','room-find-created']]){
  if(w[name]!==undefined)throw Error('Unexpected existing hook '+name);
  w[name]=(...args)=>{const result=createNativeDownloadLoading(w,h).load(...args);events.push({kind,tick:w.getShlGlobals().field368,toy:token(result),module:result?.execution?.field0?.module?.container??null});return result;};
 }
 if(w.attachNativeWildWestHostGift!==undefined)throw Error('Unexpected existing attachment hook');
 w.attachNativeWildWestHostGift=(actor,table,toy,ball)=>{
  const result=createNativePetPickupAttachment(w).invoke(actor,table,0x394,toy,ball,0,-1,0,1,0);
  const s=actor.execution,e=toy.execution;
  events.push({kind:'gift-attached',tick:w.getShlGlobals().field368,host:token(actor),tableRva:table.rva??null,toy:token(toy),module:e.field0.module.container,hostHeld:token(s.field32fc),scriptHolder:token(e.field3320),parent:token(e.field3b64),hostParent:token(s.field3430),film:!!e.field3c24});return result;
 };return true;
}"""

STATE=r"""(R,C,G)=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,p=a.fieldc78,s=p?.execution,c=w.global66ab54.execution,text=b=>String.fromCharCode(...b).split('\0')[0],token=x=>x?h.token(x):0;
 const toys=m.actors.slice(0,m.actorCount).filter(x=>x&&['Toyz/Arrowhead.toy','Toyz/Rattlesnake Tail.toy'].includes(x.execution.field0?.module?.container)).map(x=>{const e=x.execution;return{token:token(x),module:e.field0.module.container,id:e.field3694,holder:token(e.field3c38),scriptHolder:token(e.field3320),parent:token(e.field3b64),flags:e.field39a8,film:!!e.field3c24};});
 return{tick:w.getShlGlobals().field368,host:token(p),hostInArea:!!p&&s.field3b64===a,hostHeld:s?token(s.field32fc):0,hostParent:s?token(s.field3430):0,roomFind:token(a.fieldc90),events:G.wildWestGiftObservations??[],goals:s?s.field3d50.field14.filter(g=>g.field4===42).map(g=>({id:g.field4,priority:g.field38,target:token(g.field8.fieldc),second:token(g.field18.fieldc)})):[],toys,caseRows:Array.from({length:c.field3dcc},(_,i)=>text(h.bytes(c.field3dc8,i*0x430+0x202,260))),stack:h.stackDiagnostics()};}"""


def run(browser,origin,runtime,visits,arrivals,updates):
    context=browser.new_context(viewport={'width':1200,'height':900});history=[];gifts=[];seen=set();closed=None;page=None
    try:
        page,errors,poll,tick=base.start(context,origin,runtime)
        assert ('worker' if base.application_worker(page) else 'main')==runtime
        original=Path(base.CAT_FILE).read_bytes()
        page.locator('input[type=file]').set_input_files({'name':Path(base.CAT_FILE).name,'mimeType':'application/octet-stream','buffer':original})
        page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        empty_closed=base.close(page,poll);assert not errors,errors;page.close()
        page,errors,_,tick=base.start(context,origin,runtime)
        def poll(expression,arg=None,timeout=240):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{tick:s.application.tick,error:s.error?.stack??null};}")
                if state['error'] or errors:raise RuntimeError(state['error'] or '\n'.join(errors))
                notice=page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
                if notice.count() and notice.is_visible():
                    print(json.dumps({'stage':'gift-first-entry-notice','tick':state['tick']}),flush=True)
                    notice.get_by_role('button',name='OK',exact=True).click()
                if page.evaluate(expression,arg):return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for '+expression)
        if base.native(page,base.AREA)!='Family Room':base.travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        _,admission,_=base.admit_native_case_pet(page,poll)
        assert base.native(page,INSTALL_OBSERVER)
        for visit in range(1,visits+1):
            base.travel(page,poll,tick,'global66ab54',0x3ca4,'Wild West')
            snapshot=base.native(page,STATE);first=snapshot['tick'];arrival=None;gift=None
            initial_rows=snapshot['caseRows']
            print(json.dumps({'stage':'gift-visit','visit':visit,'state':snapshot,'admission':admission}),flush=True)
            while snapshot['tick']<first+updates:
                if snapshot['host'] and snapshot['host'] not in seen:
                    seen.add(snapshot['host']);arrival=snapshot['tick'];outfit=base.outfit(page)
                    assert outfit and snapshot['hostInArea'],snapshot
                    history.append({'visit':visit,'tick':arrival,'host':snapshot['host'],'outfit':outfit,'state':snapshot})
                    print(json.dumps({'stage':'gift-natural-arrival','observation':history[-1]}),flush=True)
                held=[x for x in snapshot['toys'] if snapshot['host'] and x['scriptHolder']==snapshot['host'] and snapshot['hostHeld']==x['token'] and x['parent']==snapshot['hostParent']]
                attached=[e for e in snapshot['events'] if e['kind']=='gift-attached']
                if (held or attached) and gift is None and snapshot['stack']=={'frames':0,'bytes':0}:
                    assert all(x['film'] for x in held),held
                    for e in attached:
                        assert e['hostHeld']==e['toy'] and e['scriptHolder']==e['host'] and e['parent']==e['hostParent'] and e['film'],e
                    gift={'visit':visit,'arrival':arrival,'observed':snapshot,'held':held,'attachmentEvents':attached,'goal42Targets':[g['target'] for g in snapshot['goals']]};gifts.append(gift)
                    print(json.dumps({'stage':'gift-native-held','observation':gift}),flush=True)
                    page.screenshot(path=f'local/wild-west-gifts-{runtime}.png')
                if gift is not None and snapshot['tick']>=gift['observed']['tick']+200:
                    gift['after200']=snapshot;gift['caseRowsAdded']=[x for x in snapshot['caseRows'] if x not in initial_rows]
                    print(json.dumps({'stage':'gift-followup','observation':gift}),flush=True);break
                if arrival is not None and gift is None and snapshot['tick']>=arrival+30:break
                poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2)
                snapshot=base.native(page,STATE)
            assert snapshot['stack']=={'frames':0,'bytes':0},snapshot
            if gift is not None:
                gift['followup']=snapshot;gift['followupUpdates']=snapshot['tick']-gift['observed']['tick'];gift['caseRowsAdded']=[x for x in snapshot['caseRows'] if x not in initial_rows]
            print(json.dumps({'stage':'gift-visit-complete','visit':visit,'updates':snapshot['tick']-first,'arrival':arrival,'gift':gift is not None}),flush=True)
            base.travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
            if gifts or len(seen)>=arrivals:break
        closed=base.close(page,poll);assert not errors,errors
        print(json.dumps({'stage':'wild-west-gifts-bounded-accepted','runtime':runtime,'visits':visit,'arrivals':len(seen),'giftObserved':bool(gifts),'history':history,'gifts':gifts,'emptyClosed':empty_closed,'closed':closed}),flush=True)
    except Exception:
        if page is not None:
            try:
                state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?.stack??null,application:s.application};}")
                native_state=None
                try:native_state=base.native(page,STATE)
                except Exception as observation_error:native_state={'error':repr(observation_error)}
                print(json.dumps({'stage':'wild-west-gifts-failure','history':history,'gifts':gifts,'snapshot':state,'nativeState':native_state}),flush=True)
                page.screenshot(path=f'local/wild-west-gifts-{runtime}-failure.png')
                if state['phase']=='playing' and not state['error']:
                    closed=base.close(page,poll);print(json.dumps({'stage':'gift-failure-normal-close','closed':closed}),flush=True)
            except Exception as cleanup_error:print('Close after failure: '+repr(cleanup_error),flush=True)
        raise
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--bundle',type=Path,help='a prepared bundle folder; default: the shared bundle once it carries the candidate');parser.add_argument('--visits',type=int,default=16);parser.add_argument('--arrivals',type=int,default=12);parser.add_argument('--updates',type=int,default=600);parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[2]/'local'/'wild-west-gifts',help='folder for the cat built for the run');args=parser.parse_args()
    if not(1<=args.visits<=16 and 1<=args.arrivals<=12 and 100<=args.updates<=600):parser.error('Caps:16 visits,12 arrivals,600 updates per visit')
    base.CAT_FILE=built_cat(args.out)  # the cat built for the run, which the populated check's helpers import
    sources=[base.ORIGINAL,base.ORIGINAL.parent/'Resource/Area/Wild West.env',Path(base.CAT_FILE)];before={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    args.bundle,overlays=(args.bundle,base.module_overlays()) if args.bundle else base.served();handler=base.handler_for(base.load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=args.bundle)
    class Handler(handler):
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path in overlays:self.send_data(200,overlays[self.path],'text/javascript; charset=utf-8');return
            super().do_GET()
    server=base.PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        origin=f'http://127.0.0.1:{server.server_port}'
        with urlopen(origin+'/api/native-application/manifest.json') as r:assert json.load(r)==json.loads((args.bundle/'manifest.json').read_text(encoding='utf-8'))
        for path,data in overlays.items():
            with urlopen(origin+path) as r:assert r.read()==data
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,origin,args.runtime,args.visits,args.arrivals,args.updates)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close()
        assert before=={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}

if __name__=='__main__':main()
