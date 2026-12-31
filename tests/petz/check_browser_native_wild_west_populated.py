"""Staged Wild West with an authentic imported pet and natural visiting hosts.

Only real page import, Case admission, travel and Close input are used. Host/gift
RNG is untouched. --require-host turns bounded non-observation into a failure;
otherwise the report explicitly distinguishes it from host/outfit acceptance.
"""
import argparse
from collections import Counter
from functools import lru_cache
import hashlib
import json
from pathlib import Path
import re
import threading
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA,PET,travel,built_cat
from tests.petz.check_browser_native_scene_travel import HOST,HOST_GONE
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_wild_west_inventory import STATE,ORIGINAL
from tests.petz.prepare_native_wild_west_candidate import module_overlays,served
CAT_FILE=None  # the file of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out

HELD="""R=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,p=a.fieldc78;if(!p)return null;return{host:h.token(p),held:m.actors.slice(0,m.actorCount).filter(x=>x&&x.execution.field3c38===p).map(x=>({token:h.token(x),module:x.execution.field0?.module?.container??null,flags:x.execution.field39a8}))};}"""

from tests.petz.native_manual_close import request_close

def close(page,poll):
    request_close(page)
    alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000)
    alert.get_by_role('button',name='Yes',exact=True).click()
    poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=180)
    result=page.evaluate('entryModule.applicationSession.snapshot().application')
    assert all(v==0 for v in result['heap'].values()),result
    assert result['stack']=={'frames':0,'bytes':0} and result['audio']=={'interfaces':0,'comInitializations':0},result
    return result

@lru_cache(maxsize=2)
def active_outfit(resource):
    original=PeFile(ORIGINAL.parent/'Resource/Area/Wild West.env').get('LNZ',resource)
    # Original AC-WESTHOST deliberately comments out both Cowboy Boots rows.
    original=b'\n'.join(line.split(b';',1)[0] for line in original.splitlines())
    return Counter(x.decode().rsplit('\\',1)[-1].lower() for x in re.findall(rb'\\Resource\\Clothes\\[^\r\n\t]+?\.clo',original,re.I))

def outfit(page):
    host=native(page,HOST,0xc6c)
    if host is None:return None
    assert host['flag200'] and host['inArea'],host
    resource={'Dogz/Chihuahua.dog':'CH-WESTHOST','Catz/Alley Cat.cat':'AC-WESTHOST'}[host['module']]
    expected=active_outfit(resource)
    rows=host['flat']+host['added']
    assert Counter(x['file'].replace('/','\\').rsplit('\\',1)[-1].lower() for x in rows)==expected,(host,expected)
    assert all(x['bound'] for x in rows),host
    assert any(b['garment'] and b['texture'] for x in host['flat'] for b in x['balls']),host
    return host

def run(browser,origin,runtime,updates,require_host):
    petpath=Path(CAT_FILE);original=petpath.read_bytes();context=browser.new_context(viewport={'width':1200,'height':900})
    history=[]
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        page.locator('input[type=file]').set_input_files({'name':Path(CAT_FILE).name,'mimeType':'application/octet-stream','buffer':original})
        page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        empty_closed=close(page,poll);assert not errors,errors;page.close()
        page,errors,poll,tick=start(context,origin,runtime)
        def poll(expression,arg=None,timeout=240):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{tick:s.application.tick,error:s.error?.stack??null};}")
                if state['error'] or errors:raise RuntimeError(state['error'] or '\n'.join(errors))
                notice=page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
                if notice.count() and notice.is_visible():
                    print(json.dumps({'stage':'wild-west-first-entry-notice','tick':state['tick'],'text':notice.inner_text()}),flush=True)
                    notice.get_by_role('button',name='OK',exact=True).click()
                if page.evaluate(expression,arg):return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for '+expression)
        if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        _,admission,_=admit_native_case_pet(page,poll)
        travel(page,poll,tick,'global66ab54',0x3ca4,'Wild West')
        state=native(page,STATE,False);entered=state['tick'] # Use the same native counter as the final snapshot.
        assert state['canonical'] and state['roster']==1 and state['area']=='Wild West',state
        pets=native(page,PET);assert len(pets)==1 and not pets[0]['flags']&0x200 and pets[0]['inCurrentArea'],pets
        print(json.dumps({'stage':'wild-west-populated-entry','runtime':runtime,'admission':admission,'state':state,'pet':pets}),flush=True)
        seen=set();on_screen=set();last_held=None
        while tick()<entered+updates:
            host=outfit(page)
            if host is not None:
                held=native(page,HELD);token=held['host']
                if token not in seen:
                    seen.add(token);history.append({'tick':tick(),'host':host,'held':held})
                    print(json.dumps({'stage':'wild-west-natural-host','observation':history[-1]}),flush=True)
                if host['onScreen'] and token not in on_screen:
                    on_screen.add(token);history.append({'tick':tick(),'onScreenHost':token,'rectangle':host['rect']})
                    print(json.dumps({'stage':'wild-west-natural-host-on-screen','observation':history[-1]}),flush=True)
                if held!=last_held and held['held']:
                    history.append({'tick':tick(),'held':held});print(json.dumps({'stage':'wild-west-natural-held-gift','observation':history[-1]}),flush=True)
                last_held=held
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+10)
        final=native(page,STATE,False);assert final['runtime']['stack']=={'frames':0,'bytes':0},final
        page.screenshot(path=f'local/wild-west-populated-{runtime}.png')
        travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
        if seen:
            retired=native(page,HOST_GONE);assert retired.get('freed') or retired.get('deleteFlag'),retired
        closed=close(page,poll);assert not errors,errors
        assert petpath.read_bytes()==original
        if require_host:assert seen,'No natural host arrived within the bounded updates; normal Close passed but no host acceptance claimed'
        print(json.dumps({'stage':'wild-west-populated-accepted','runtime':runtime,'entryTick':entered,'finalTick':final['tick'],'updates':final['tick']-entered,'naturalHosts':history,'emptyClosed':empty_closed,'closed':closed,'originalPetSha256':hashlib.sha256(original).hexdigest()}),flush=True)
    except Exception:
        if 'page' in locals():
            try:
                print(json.dumps({'stage':'wild-west-populated-failure','history':history,'errors':errors,'snapshot':page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?.stack??String(s.error),application:s.application};}")}),flush=True)
                page.screenshot(path=f'local/wild-west-populated-{runtime}-failure.png')
            except Exception:pass
        raise
    finally:context.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--bundle',type=Path,help='a prepared bundle folder; default: the shared bundle once it carries the candidate');parser.add_argument('--updates',type=int,default=1800);parser.add_argument('--require-host',action='store_true');parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[2]/'local'/'wild-west-populated',help='folder for the cat built for the run');args=parser.parse_args()
    if not 100<=args.updates<=10000:parser.error('--updates must be100..10000')
    global CAT_FILE;CAT_FILE=built_cat(args.out)
    sources=[ORIGINAL,ORIGINAL.parent/'Resource/Area/Wild West.env',Path(CAT_FILE)];before={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    args.bundle,overlays=(args.bundle,module_overlays()) if args.bundle else served();base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=args.bundle)
    class Handler(base):
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path in overlays:self.send_data(200,overlays[self.path],'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        origin=f'http://127.0.0.1:{server.server_port}'
        with urlopen(origin+'/api/native-application/manifest.json') as r:assert json.load(r)==json.loads((args.bundle/'manifest.json').read_text(encoding='utf-8'))
        for path,data in overlays.items():
            with urlopen(origin+path) as r:assert r.read()==data
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,origin,args.runtime,args.updates,args.require_host)
            finally:browser.close()
        assert before=={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
