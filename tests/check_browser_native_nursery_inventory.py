"""Nursery inventory through unchanged native family import and public admission.

Uses the family exported by check_browser_native_family.py --export-family and
its matching platform calendar. No pregnancy, goal, actor or scene is injected.
This checks inventory/ownership/persistence, not new birth or autonomous evidence.
"""
import argparse
import hashlib
import json
import struct
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native, application_worker
from tests.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.native_checkpoint_options import checkpoint_option
from tests.check_browser_native_family import FIXTURE, STATE as FAMILY

ROOT = Path(__file__).parents[1]
STATE = r"""async(R,C,G,capture)=>{
 const {nativeNurseryPropKind}=await import('/native-nursery-prop-construction.js');
 const {world:w,heap:h,manager:m}=R.owners,a=w.global66a820;
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),slots=h.pointerWords(a.field110).slice(0,a.field114);
 const row=p=>{const s=p.execution;return{token:h.token(p),kind:nativeNurseryPropKind(s.field0),module:s.field0?.module?.container,id:s.field3694&65535,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c],registered:all.includes(p),inArea:s.field3b64===a,hostCount:slots.filter(x=>x===p).length,film:!!s.field3c24};};
 const fixtures=[a.fieldc6c,a.fieldc70],current=all.filter(p=>p.execution.field3b64===a);
 if(capture)G.nurseryFixtureOwners=fixtures;
 const ledges=Array.from({length:a.field65c},(_,i)=>{const b=h.bytes(h.readPointer(a.field658,i*4),12,16),v=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(o=>v.getInt32(o,true));});
 return{family:C.inspectFamily(R),fixtures:fixtures.map(row),props:current.filter(p=>p.execution.field0?.module?.container==='Area/Nursery.env').map(row),toys:current.filter(p=>p.execution.field0?.module?.container?.startsWith('Toyz/')).map(row),ledges,lairs:a.field684,runtime:R.snapshot()};
}"""
RETIRED = r"""(R,C,G)=>G.nurseryFixtureOwners.map(p=>{try{R.owners.heap.bytes(p);return false;}catch(e){if(!/freed/.test(e.message))throw e;return true;}})"""
CASE_SLOT = r"""R=>{const{world,heap,windows}=R.owners,s=world.global66ab54.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)throw Error('No empty Case slot');const b=heap.bytes(world.global66ab54,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}"""


def check_inventory(s, metadata):
    f = s['family']; assert f['scene'] == 'Nursery', s
    assert [p['kind'] for p in s['fixtures']] == ['window', 'mobile'], s
    assert sorted(p['kind'] for p in s['props']) == ['mobile', 'window'], s
    assert [t['module'] for t in s['toys']] == ['Toyz/Enchanted Box.toy'], s
    assert s['toys'][0]['selector'] == 0, s
    assert all(p['registered'] and p['inArea'] and p['hostCount'] == 1 and p['film'] for p in s['fixtures']+s['toys']), s
    assert s['ledges'] == [[710,299,840,304],[150,348,375,353]] and s['lairs'] == 0, s
    actors = [a for a in f['actors'] if not a['preview']]
    mother = next(a for a in actors if a['name'] == 'Jeep')
    children = [a for a in actors if a['name'] != 'Jeep']
    assert len(children) == len(metadata['pet']['children']) == len(mother['children']), s
    assert {c['name'] for c in children} == {c['name'] for c in metadata['pet']['children']}, s
    assert all(c['dependent'] == 1 and c['mother'] == mother['id'] and c['age'] == 0 for c in children), s
    assert len({tuple(c['guid']) for c in children}) == len(children), s
    assert f['stack'] == {'frames':0,'bytes':0}, s


def run(browser, origin, runtime, metadata):
    payload=(ROOT/'local/browser-family-input/native-family.pet').read_bytes()
    assert hashlib.sha256(payload).hexdigest() == metadata['id']
    context=browser.new_context(viewport={'width':1200,'height':900})
    try:
        page=context.new_page(); errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.text.startswith('Failed to load resource:') else None)
        page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None))
        nat=lambda expression,arg=None:native(page,expression,arg,fixtures=FIXTURE)
        tick=lambda:page.evaluate(SNAPSHOT)['tick']
        def poll(expression,arg=None,timeout=240,where='page'):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                s=page.evaluate(SNAPSHOT)
                if s['error'] or errors:raise RuntimeError(s['error'] or str(errors))
                nodes=page.locator('[role=dialog][data-native-dialog-id]')
                if nodes.count():
                    node=nodes.last; identity=node.get_attribute('data-native-dialog-id')
                    assert identity in ('2006','2007'), {'dialog':identity,'text':node.inner_text()}
                    for key in ('10001','10002'):
                        button=node.locator(f'[data-native-control-id="{key}"]')
                        if button.count() and button.is_enabled():button.click();break
                if (nat(expression,arg) if where=='native' else page.evaluate(expression,arg)):return
                page.wait_for_timeout(100)
            snapshot=page.evaluate(SNAPSHOT)
            print(json.dumps({'stage':'nursery-timeout','expression':expression,'snapshot':snapshot}),flush=True)
            raise AssertionError({'timeout':expression,'snapshot':snapshot})
        def start():
            page.get_by_role('button',name='Run',exact=True).click()
            poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=30;}")
        def enter():
            if nat(FAMILY)['scene'] == 'Nursery':return
            state=nat(FAMILY)
            if state['scene'] != 'Family Room':
                travel(page,poll,tick,'global66aacc' if state['scene']=='Adoption Center' else 'global66ab54',0x3c90 if state['scene']=='Adoption Center' else 0x3ca4,'Family Room')
            state=nat(FAMILY);mother=next(r for r in state['rows'] if r['name']=='Jeep')
            assert not any(a['name']=='Jeep' and not a['preview'] for a in state['actors']), state
            point=nat(CASE_SLOT);page.mouse.move(point['x'],point['y']);page.mouse.down();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2);page.mouse.up()
            poll("()=>document.querySelector('[data-native-popup=true]')!==null")
            command=page.locator(f'[data-native-popup=true] [data-command-id="{mother["id"]}"]');assert command.is_enabled();command.click()
            poll("(R,C)=>C.inspectFamily(R).scene==='Nursery'",where='native')
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20)
        def capture(stage):
            s=nat(STATE,True);check_inventory(s,metadata)
            print(json.dumps({'stage':stage,'state':s}),flush=True);return s
        page.goto(origin+('/?runtime=main' if runtime=='main' else '/'));page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
        page.locator('input[type=file]').set_input_files({'name':'Jeep.pet','mimeType':'application/octet-stream','buffer':payload})
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
        start();assert ('worker' if application_worker(page) else 'main')==runtime
        enter();first=capture('nursery-first')
        travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
        retired=nat(RETIRED);assert retired == [True,True], retired
        enter();second=capture('nursery-reentry')
        assert first['toys'][0]['token'] == second['toys'][0]['token'], (first,second)
        assert not {p['token'] for p in first['fixtures']} & {p['token'] for p in second['fixtures']}
        page.get_by_role('button',name='Save pets',exact=True).click()
        poll("()=>[...document.querySelectorAll('[role=status]')].some(n=>/^Saved [0-9]+ pets? in this browser\\.$/.test(n.textContent))")
        saved_family=nat('(R,C)=>C.durableFamily(R)')
        assert len(saved_family)==1 and len(saved_family[0]['pet']['children'])==2, saved_family
        stored=page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        (ROOT/f'local/nursery-inventory-{runtime}-before-checkpoint.json').write_text(stored)
        data=checkpoint_option(stored,"Host Nursery's AlpoInfo")
        assert data is not None and len(data)==0x2b4, len(data) if data is not None else None
        saved=dict(module='Toyz/'+data[:260].split(b'\0')[0].decode('latin1').split('\\')[-1],selector=struct.unpack_from('<i',data,0x208)[0],id=struct.unpack_from('<H',data,0x20c)[0],rect=list(struct.unpack_from('<4i',data,0x210)),properties=list(struct.unpack_from('<37i',data,0x220)))
        assert saved['module']=='Toyz/Enchanted Box.toy',saved
        assert {k:second['toys'][0][k] for k in saved}==saved,(second['toys'][0],saved)
        print(json.dumps({'stage':'nursery-before-refresh','savedBox':saved,'familyFiles':saved_family}),flush=True)
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
        start()  # The disclosed family workflow retains the public pregame Run step.
        enter();restored=capture('nursery-restored')
        assert {k:restored['toys'][0][k] for k in saved}==saved,(saved,restored['toys'])
        restored_family=nat('(R,C)=>C.durableFamily(R)');assert restored_family==saved_family,(saved_family,restored_family)
        assert hashlib.sha256((ROOT/'local/browser-family-input/native-family.pet').read_bytes()).hexdigest()==metadata['id']
        page.screenshot(path=str(ROOT/f'local/nursery-inventory-{runtime}.png'))
        page.get_by_role('button',name='Close game',exact=True).click()
        page.locator('dialog[role=alertdialog][open]').get_by_role('button',name='Yes',exact=True).click(timeout=60000)
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=60)
        closed=page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v==0 for v in closed['heap'].values()) and all(v==0 for v in closed['watchers'].values()),closed
        assert closed['stack']=={'frames':0,'bytes':0} and closed['windows']=={'classes':0,'windows':0},closed
        assert closed['audio']=={'interfaces':0,'comInitializations':0} and closed['mixers']==0,closed
        assert closed['graphics']['ownedBitmaps']==closed['graphics']['ownedBytes']==0,closed
        assert all(closed['messages'][k]==0 for k in ('windows','timers','queued')) and not closed['messages']['faulted'] and not closed['messages']['scheduled'],closed
        assert closed['display']['windows']==closed['display']['leases']==0 and closed['input']['disposed'],closed
        return {'runtime':runtime,'familySourceSHA256':metadata['id'],'platformUnixMilliseconds':metadata['clock'],'scope':'existing native family import; no new birth evidence','first':first,'reentry':second,'saved':saved,'restored':restored,'closed':closed}
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
    metadata=json.loads((ROOT/'local/browser-family-input/family.json').read_text())
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
    class Handler(base):
        def log_message(self,*args):pass
        def do_GET(self):
            path=urlsplit(self.path).path;body=None
            if path=='/browser-native-application.js':body=("import {createBrowserNativeApplication as create} from '/browser-native-family-production.js';export function createBrowserNativeApplication(options){return create({...options,unixMilliseconds:()=>"+str(metadata['clock'])+"});}").encode()
            elif path=='/browser-native-family-production.js':body=(ROOT/'web/browser-native-application.js').read_bytes()
            elif path==FIXTURE:body=(ROOT/'tests/native-browser-family-fixture.js').read_bytes()
            if body is None:return super().do_GET()
            self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,metadata)),flush=True)
            finally:browser.close()
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
