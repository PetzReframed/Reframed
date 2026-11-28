"""Nursery inventory through unchanged native family import and public admission.

Uses the family exported by check_browser_native_family.py --export-family and
its matching platform calendar. No pregnancy, goal, actor or scene is injected.
This checks inventory/ownership/persistence, not new birth or autonomous evidence.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import subprocess
from tests.petz.native_manual_save import save_petz
from tests.petz.check_browser_native_salon_towel import activate_if_waiting
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.check_browser_native_pig_environment import strict_close
import sys
import argparse
import hashlib
import json
import struct
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.check_browser_native_family import FIXTURE, STATE as FAMILY

ROOT = Path(__file__).parents[2]
STATE = r"""async(R,C,G,capture)=>{
 const {nativeNurseryPropKind}=await import('/petz/native-nursery-prop-construction.js');
 const {world:w,heap:h,manager:m}=R.owners,a=w.global66a820;
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),slots=h.pointerWords(a.field110).slice(0,a.field114);
 const row=p=>{const s=p.execution;return{token:h.token(p),kind:nativeNurseryPropKind(s.field0),module:s.field0?.module?.container,id:s.field3694&65535,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c],registered:all.includes(p),inArea:s.field3b64===a,hostCount:slots.filter(x=>x===p).length,film:!!s.field3c24};};
 const fixtures=[a.fieldc6c,a.fieldc70],current=all.filter(p=>p.execution.field3b64===a);
 if(capture)G.nurseryFixtureOwners=fixtures;
 const ledges=Array.from({length:a.field65c},(_,i)=>{const b=h.bytes(h.readPointer(a.field658,i*4),12,16),v=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(o=>v.getInt32(o,true));});
 return{viewport:{left:w.getShlGlobals().field2ac.left,top:w.getShlGlobals().field2ac.top,right:w.getShlGlobals().field2ac.right,bottom:w.getShlGlobals().field2ac.bottom},family:C.inspectFamily(R),fixtures:fixtures.map(row),props:current.filter(p=>p.execution.field0?.module?.container==='Area/Nursery.env').map(row),toys:current.filter(p=>p.execution.field0?.module?.container?.startsWith('Toyz/')).map(row),ledges,lairs:a.field684,runtime:R.snapshot()};
}"""
RETIRED = r"""(R,C,G)=>G.nurseryFixtureOwners.map(p=>{try{R.owners.heap.bytes(p);return false;}catch(e){if(!/freed/.test(e.message))throw e;return true;}})"""
CASE_SLOT = r"""R=>{const{world,heap,windows}=R.owners,s=world.global66ab54.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)throw Error('No empty Case slot');const b=heap.bytes(world.global66ab54,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}"""


from tests.petz.native_manual_close import request_close

def check_inventory(s, metadata):
    f = s['family']; assert f['scene'] == 'Nursery', s
    assert [p['kind'] for p in s['fixtures']] == ['window', 'mobile'], s
    assert sorted(p['kind'] for p in s['props']) == ['mobile', 'window'], s
    assert [t['module'] for t in s['toys']] == ['Toyz/Enchanted Box.toy'], s
    assert s['toys'][0]['selector'] == 0, s
    assert all(p['registered'] and p['inArea'] and p['hostCount'] == 1 and p['film'] for p in s['fixtures']+s['toys']), s
    assert s['ledges'] == [[710,299,840,304],[150,348,375,353]] and s['lairs'] == 0, s
    actors = [a for a in f['actors'] if not a['preview']]
    mother = next(a for a in actors if a['name'] == metadata['pet']['name'])
    children = [a for a in actors if a['name'] != metadata['pet']['name']]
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
            until=time.monotonic()+timeout;audio_attempted=False
            while time.monotonic()<until:
                session=page.evaluate('entryModule.applicationSession.snapshot()')
                if session.get('phase')=='awaiting-audio':
                    if not audio_attempted:activate_if_waiting(page,session);audio_attempted=True
                    page.wait_for_timeout(50);continue
                audio_attempted=False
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
            state=nat(FAMILY);mother=next(r for r in state['rows'] if r['name']==metadata['pet']['name'])
            assert not any(a['name']==metadata['pet']['name'] and not a['preview'] for a in state['actors']), state
            point=nat(CASE_SLOT);page.mouse.move(point['x'],point['y']);page.mouse.down();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2);page.mouse.up()
            poll("()=>document.querySelector('[data-native-popup=true]')!==null")
            command=page.locator(f'[data-native-popup=true] [data-command-id="{mother["id"]}"]');assert command.is_enabled();command.click()
            poll("(R,C)=>C.inspectFamily(R).scene==='Nursery'",where='native')
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20)
        def capture(stage):
            s=nat(STATE,True);check_inventory(s,metadata)
            (AUDIT_OUT/(stage+'.json')).write_text(json.dumps(s,indent=2),encoding='utf8');print(stage,flush=True);return s
        page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        page.locator('input[type=file]').set_input_files({'name':metadata['pet']['name']+'.pet','mimeType':'application/octet-stream','buffer':payload})
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
        start();assert ('worker' if application_worker(page) else 'main')==runtime
        enter();first=capture('nursery-first')
        travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
        retired=nat(RETIRED);assert retired == [True,True], retired
        enter();second=capture('nursery-reentry')
        assert first['toys'][0]['token'] == second['toys'][0]['token'], (first,second)
        assert not {p['token'] for p in first['fixtures']} & {p['token'] for p in second['fixtures']}
        save_petz(page)
        poll("()=>[...document.querySelectorAll('[role=status]')].some(n=>/^Saved [0-9]+ pets? in this browser\\.$/.test(n.textContent))")
        saved_family=nat('(R,C)=>C.durableFamily(R)')
        assert len(saved_family)==1 and len(saved_family[0]['pet']['children'])==len(metadata['pet']['children']), saved_family
        stored=page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        (AUDIT_OUT/'before-checkpoint.json').write_text(stored)
        data=checkpoint_option(stored,"Host Nursery's AlpoInfo")
        assert data is not None and len(data)==0x2b4, len(data) if data is not None else None
        saved=dict(module='Toyz/'+data[:260].split(b'\0')[0].decode('latin1').split('\\')[-1],selector=struct.unpack_from('<i',data,0x208)[0],id=struct.unpack_from('<H',data,0x20c)[0],rect=list(struct.unpack_from('<4i',data,0x210)),properties=list(struct.unpack_from('<37i',data,0x220)))
        assert saved['module']=='Toyz/Enchanted Box.toy',saved
        assert {k:second['toys'][0][k] for k in saved}==saved,(second['toys'][0],saved)
        print(json.dumps({'stage':'nursery-before-refresh','savedBox':saved,'familyFiles':saved_family}),flush=True)
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        start()  # The disclosed family workflow retains the public pregame Run step.
        enter();restored=capture('nursery-restored')
        assert {k:restored['toys'][0][k] for k in saved}==saved,(saved,restored['toys'])
        restored_family=nat('(R,C)=>C.durableFamily(R)');assert restored_family==saved_family,(saved_family,restored_family)
        assert hashlib.sha256((ROOT/'local/browser-family-input/native-family.pet').read_bytes()).hexdigest()==metadata['id']
        page.screenshot(path=str(AUDIT_OUT/'restored.png'))
        request_close(page)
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
    except BaseException as error:
        (AUDIT_OUT/'failure.json').write_text(json.dumps({'error':repr(error),'errors':errors},indent=2),encoding='utf8')
        try:page.screenshot(path=str(AUDIT_OUT/'failure.png'))
        except BaseException as exc:CLEANUP.append({'failureScreenshot':repr(exc)})
        for button in ['left','right']:
            try:page.mouse.up(button=button)
            except BaseException as exc:CLEANUP.append({'mouse':repr(exc)})
        try:
            def capture_close(state):
                (AUDIT_OUT/'failure-close.json').write_text(json.dumps(state,indent=2),encoding='utf8');strict_close(state)
            close_observed(page,poll,capture_close)
        except BaseException as exc:CLEANUP.append({'nativeClose':repr(exc)})
        raise
    finally:
        failed=sys.exc_info()[0] is not None
        try:context.close()
        except BaseException as exc:
            CLEANUP.append({'contextClose':repr(exc)})
            if not failed:raise


def scenario_main():
    parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
    metadata=json.loads((ROOT/'local/browser-family-input/family.json').read_text())
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
    class Handler(base):
        def log_message(self,*args):pass
        def do_GET(self):
            path=urlsplit(self.path).path;body=None
            if path=='/petz/browser-native-application.js':body=("import {createBrowserNativeApplication as create} from '/petz/browser-native-family-production.js';export function createBrowserNativeApplication(options){return create({...options,unixMilliseconds:()=>"+str(metadata['clock'])+"});}").encode()
            elif path=='/petz/browser-native-family-production.js':body=(ROOT/'web/petz/browser-native-application.js').read_bytes()
            elif path==FIXTURE:body=(ROOT/'tests/petz/native-browser-family-fixture.js').read_bytes()
            if body is None:return super().do_GET()
            self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:
                result=run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,metadata)
                (AUDIT_OUT/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf8')
                print('passed',flush=True)
            finally:
                failed=sys.exc_info()[0] is not None
                try:browser.close()
                except BaseException as exc:
                    CLEANUP.append({'browserClose':repr(exc)})
                    if not failed:raise
    finally:
        failed=sys.exc_info()[0] is not None
        for close in [server.shutdown,server.server_close]:
            try:close()
            except BaseException as exc:CLEANUP.append({'serverClose':repr(exc)})
        if CLEANUP and not failed:raise AssertionError(CLEANUP)



def pins():
 paths=list((ROOT/'web').rglob('*.js'))+list((ROOT/'web').rglob('*.wasm'))+list((ROOT/'web/content').rglob('*.json'))+list((ROOT/'server').rglob('*.py'))+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'tests').rglob('*.js'))+list((ROOT/'tests').rglob('*.mjs'))+[Path(__file__),ROOT/'local/browser-family-input/native-family.pet',ROOT/'local/browser-family-input/family.json']
 return{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in sorted(set(paths))}

def child(a):
 global AUDIT_OUT,CLEANUP
 AUDIT_OUT=a.out;CLEANUP=[];before=pins()
 (a.out/'checker.py').write_bytes(Path(__file__).read_bytes())
 try:
  sys.argv=[str(Path(__file__).resolve()),'--runtime',a.runtime];scenario_main()
 finally:
  after=pins();(a.out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));(a.out/'cleanup.json').write_text(json.dumps(CLEANUP,indent=2))
 assert before==after and not CLEANUP

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['worker','main'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:return child(a)
 assert not a.out.exists(),'Fresh output required';a.out.mkdir(parents=True);start=time.monotonic();timed=False
 with (a.out/'run.log').open('w',encoding='utf8') as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':proc.pid}),flush=True)
  try:code=proc.wait(timeout=480)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-start};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
