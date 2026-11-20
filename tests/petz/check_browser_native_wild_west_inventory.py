"""Isolated candidate Wild West: real Go To, unforced stock, reentry, refresh, Close.

No RNG, gameplay fields or native decisions are changed. Conditional finds,
Tortoise and Tumbleweed are observed only when the original branches select them.
"""
import argparse
import faulthandler
from collections import Counter
import hashlib
import json
from pathlib import Path
import threading
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_room_inventory import ORIGINAL
from tests.petz.prepare_native_wild_west_candidate import module_overlays, served

STATE = """async(R,C,G,remember)=>{
 const {isNativeWildWestAreaTable}=await import('/petz/native-wild-west-area-construction.js');
 const {nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');
 const {world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),tok=x=>x?h.token(x):0;
 const registered=new Set(all.map(tok)),text=b=>String.fromCharCode(...b).split('\\0')[0];
 const row=x=>{if(!x)return null;const s=x.execution;return{token:tok(x),id:s.field3694&65535,kind:nativeKitchenPropKind(s.field0)||nativeFamilyRoomToyKind(s.field0),module:s.field0?.module?.container,registered:registered.has(tok(x)),inArea:tok(s.field3b64)===tok(a),parent:tok(s.field3b58.fieldc),groupParent:tok(s.field3b7c.fieldc),groupMode:s.field3b8c,film:!!s.field3c24,rect:[s.field140,s.field144,s.field148,s.field14c],saveable:!!s.flag366a};};
 const slots={};for(const [name,key]of[['pump','fieldc88'],['door','fieldc8c'],['found','fieldc90'],['poster','fieldc94'],['tortoise','fieldc98'],['tumbleweed','fieldc9c'],['gopher','field21c'],['hummingbird','fieldca0']]){let actor;try{actor=a[key];}catch(error){if(key!=='fieldc9c'||!error.message.includes('pointer to an allocation that has not been freed'))throw error;const raw=h.bytes(a,0xc9c,4);slots[name]={token:new DataView(raw.buffer,raw.byteOffset,4).getUint32(0,true),retired:true};continue;}slots[name]=row(actor);}
 const ps=a.fieldc88.execution,parts=[row(a.fieldc88),row(ps.field3c60),row(ps.field3c64),row(ps.field3c68)];
 const ledges=Array.from({length:a.field65c-a.field664},(_,i)=>{const l=h.readPointer(a.field658,(a.field664+i)*4);return{rect:[l.fieldc,l.field10,l.field14,l.field18],flags:[l.flag28,l.flag29]};});
 const toys=all.filter(x=>tok(x.execution.field3b64)===tok(a)&&x.execution.field0?.module?.container?.startsWith('Toyz/')).map(row);
 const state={tick:R.snapshot().tick,area:text(a.field32a),canonical:isNativeWildWestAreaTable(a.field0),roster:w.global66aa04,ledges,lairs:a.field684,slots,parts,toys,host:tok(a.fieldc78),runtime:R.snapshot()};
 if(remember)G.westVisit={area:a,temporary:[a.fieldc88,ps.field3c60,ps.field3c64,ps.field3c68,a.fieldc8c,a.fieldc94,a.field21c,a.fieldca0,...(a.fieldc98?[a.fieldc98]:[])],bird:all.find(x=>x.execution.field0?.module?.container==='Toyz/Bird Feeder.toy'&&tok(x.execution.field3b64)===tok(a))};
 return state;
}"""
RETIRED = """(R,C,G)=>{const{heap:h}=R.owners,v=G.westVisit,freed=x=>{try{h.bytes(x);return false;}catch(e){if(!/freed/.test(e.message))throw e;return true;}};return{freed:v.temporary.map(freed),clear:['fieldc88','fieldc8c','fieldc98','field21c','fieldca0'].map(k=>!v.area[k]),runtime:R.snapshot()};}"""
FINDS={'Toyz/Longhorn Skull.toy','Toyz/Arrowhead.toy','Toyz/Fossil.toy','Toyz/Rattlesnake Tail.toy'}

from tests.petz.native_manual_close import request_close

def validate(s):
    assert s['canonical'] and s['area']=='Wild West' and s['roster']==0,s
    assert s['ledges']==[{'rect':[75,380,300,690],'flags':[1,1]}] and s['lairs']==0,s
    assert [r['kind'] for r in s['parts']]==['westpump','westhandle','westtrough','westwater'],s
    assert all(r['registered'] and r['inArea'] and r['film'] for r in s['parts']),s
    for child,parent in zip(s['parts'][1:],s['parts']):
        assert child['groupParent']==parent['token'],s
    for key,kind in [('door','westdoor'),('poster','westposter'),('gopher','westgopher'),('hummingbird','westhummingbird')]:
        row=s['slots'][key]
        assert row and row['kind']==kind and row['registered'] and row['film'],s
        if key!='hummingbird': assert row['inArea'],s
    assert Counter(r['module'] for r in s['toys'])['Toyz/Bird Feeder.toy']==1,s
    found=s['slots']['found']
    if found: assert found['module'] in FINDS and found['kind']=='wwfind' and found['registered'] and found['inArea'],s
    tortoise=s['slots']['tortoise']
    if tortoise: assert tortoise['kind']=='tortoise' and tortoise['registered'] and tortoise['inArea'],s
    # Tumbleweed can retire itself after it leaves the viewport. No forced
    # branch or fixed transient total is asserted across repeated visits.
    assert s['runtime']['stack']=={'frames':0,'bytes':0},s
    assert s['runtime']['display']['leases']==0,s

def enter(page,poll,tick):
    current=native(page,AREA)
    if current!='Wild West':
        adoption=current=='Adoption Center'
        travel(page,poll,tick,'global66aacc' if adoption else 'global66ab54',0x3c90 if adoption else 0x3ca4,'Wild West')
    poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+25)
    state=native(page,STATE,True)
    print(json.dumps({'stage':'wild-west-entry','state':state}),flush=True)
    validate(state)
    return state

def run(browser,origin,runtime,diagnostic=False):
    context=browser.new_context(viewport={'width':1200,'height':900})
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        print(json.dumps({'stage':'wild-west-started','runtime':runtime,'tick':tick()}),flush=True)
        if diagnostic:
            page.on('console',lambda m:print(m.text,flush=True) if m.text.startswith('WEST_DIAGNOSTIC ') else None)
            page.evaluate("()=>{setInterval(()=>console.log('WEST_DIAGNOSTIC '+JSON.stringify({snapshot:entryModule.applicationSession.snapshot(),dialogs:[...document.querySelectorAll('[role=dialog],[role=alertdialog],[data-native-dialog-id]')].map(n=>({id:n.getAttribute('data-native-dialog-id'),text:n.textContent?.slice(0,600)}))})),15000);}")
        assert ('worker' if application_worker(page) else 'main')==runtime
        def poll(expression,arg=None,timeout=240):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                state=page.evaluate(SNAPSHOT)
                if state['error'] or errors:raise RuntimeError(state['error'] or '\n'.join(errors))
                notice=page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
                if notice.count() and notice.is_visible():
                    print(json.dumps({'stage':'wild-west-first-entry-notice','tick':state['tick'],'text':notice.inner_text()}),flush=True)
                    notice.get_by_role('button',name='OK',exact=True).click()
                if page.evaluate(expression,arg):return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for '+expression)
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
        first=enter(page,poll,tick)
        page.screenshot(path=f'local/wild-west-inventory-{runtime}-first.png')
        travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
        retired=native(page,RETIRED)
        assert all(retired['freed']) and all(retired['clear']),retired
        second=enter(page,poll,tick)
        for key in ['pump','door','poster','gopher','hummingbird']:
            assert first['slots'][key]['token']!=second['slots'][key]['token'],(first,second)
        page.reload()
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        fresh=enter(page,poll,tick)
        page.screenshot(path=f'local/wild-west-inventory-{runtime}-fresh.png')
        request_close(page)
        alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000)
        alert.get_by_role('button',name='Yes',exact=True).click()
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=150)
        closed=page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v==0 for v in closed['heap'].values()),closed
        assert closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0},closed
        assert not errors,errors
        print(json.dumps({'stage':'wild-west-context-accepted','runtime':runtime,'first':first,'reentry':second,'fresh':fresh,'retired':retired,'closed':closed}),flush=True)
    except Exception:
        if 'page' in locals():
            try:
                print(json.dumps({'stage':'wild-west-failure','errors':errors,'snapshot':page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?.stack??String(s.error),application:s.application,dialogs:[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].map(n=>n.textContent)};}")}),flush=True)
                page.screenshot(path=f'local/wild-west-inventory-{runtime}-failure.png')
            except Exception:pass
        raise
    finally:context.close()

def main(*,run_case=None,configure=None):
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--bundle',type=Path,help='a prepared bundle folder; default: the shared bundle once it carries the candidate');parser.add_argument('--diagnostic',action='store_true')
    if configure:configure(parser)
    args=parser.parse_args()
    sources=[ORIGINAL,ORIGINAL.parent/'Resource/Area/Wild West.env']
    before={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    args.bundle,overlays=(args.bundle,module_overlays()) if args.bundle else served();base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=args.bundle)
    class Handler(base):
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path in overlays:self.send_data(200,overlays[self.path],'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        origin=f'http://127.0.0.1:{server.server_port}'
        with urlopen(origin+'/api/native-application/manifest.json') as r:manifest=json.load(r)
        assert manifest==json.loads((args.bundle/'manifest.json').read_text(encoding='utf8'))
        assert any(e['key']=='wildWest' for e in manifest['entries'])
        for path,data in overlays.items():
            with urlopen(origin+path) as r:assert r.read()==data,path
        print(json.dumps({'stage':'wild-west-candidate-provenance','bundle':str(args.bundle),'manifestSha256':hashlib.sha256((args.bundle/'manifest.json').read_bytes()).hexdigest(),'overlays':{k:hashlib.sha256(v).hexdigest() for k,v in overlays.items()}}),flush=True)
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            if args.diagnostic:faulthandler.dump_traceback_later(150,repeat=True)
            try:
                if run_case is None:run(browser,origin,args.runtime,args.diagnostic)
                else:run_case(browser,origin,args)
            finally:
                faulthandler.cancel_dump_traceback_later()
                browser.close()
        assert before=={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
        print(json.dumps({'stage':'wild-west-inventory-accepted','runtime':args.runtime,'originalHashes':before}),flush=True)
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
