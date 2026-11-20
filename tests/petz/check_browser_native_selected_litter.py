"""Public pet-limit and chosen four-offspring conception, with selected parent-eye setup.
Fresh original copies only; eye fixture is disclosed, not natural heterochromia emergence.
One requested runtime per invocation; no browser retries.
"""
from tests.petz.native_manual_save import save_petz
import argparse,hashlib,json,threading,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_scene_soak import Session
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_back_yard_selected_hole import debug
from tests.petz.check_browser_native_back_yard_hole_checkpoint import start_reloaded_session
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_max_pets import STATE as SLOTS
from tests.petz.native_application_context import native,application_worker
from tests.petz.fixture_pets import fixture_pet_path
ROOT=Path(__file__).resolve().parents[2]
EYES='/tests/petz/native-browser-eye-pair-fixture.js'
CHEATS='/tests/petz/native-browser-cheat-fixture.js'
EXPECTED={'Pouncer':(20,120,21,121),'Jeep':(110,130,111,131)}
def eye_tuple(value):return tuple(value['adult']['colors']+value['juvenile']['colors'])
def accept_eyes(saved,pregnant=False):
    for name,expected in EXPECTED.items():
        row=saved[name+'.pet'];assert eye_tuple(row['appearance'])==expected,(name,row)
    mothers=[row for row in saved.values() if row['pregnant']]
    if pregnant:
        assert len(mothers)==1,mothers
        mother=mothers[0];assert mother['offspringCount']==4 and len(mother['unborn'])==4,mother
        for child in mother['unborn']:
            assert child and eye_tuple(child) in EXPECTED.values(),child
    else:assert not mothers,mothers
    return saved

def run(browser,origin,runtime,out):
    result={'status':'running','runtime':runtime,'scope':__doc__,'closes':[],'runtimeObservations':[]};s=None;is_closed=False
    def record(): (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    try:
        s=Session(browser,origin,runtime,['Pouncer.pet','Jeep.pet'],lambda x:print(x,flush=True))
        actual='worker' if application_worker(s.page) else 'main';result['runtimeObservations'].append({'phase':'initial','requested':runtime,'actual':actual});assert actual==runtime
        def slots():return native(s.page,SLOTS)
        def inspect():return native(s.page,'R=>R.cheatOptions.snapshot()')
        def settled():
            s.poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
            assert s.page.locator('[data-browser-options=cheat] [role=alert]').inner_text()==''
        def panel():
            menu(s.page,'^Cheat Options');p=s.page.locator('[data-browser-options=cheat]');p.wait_for(state='visible');settled();return p
        def dismiss(p):p.get_by_role('button',name='Close',exact=True).click();p.wait_for(state='detached')
        def apply(p,name):p.get_by_role('button',name=name,exact=True).click();settled()
        def capacity(value):assert len(slots()['slots'])==value,slots()
        def save_pets():
            # Observe the new status mutation: the File command row closes on click.
            s.page.evaluate("()=>{window.__manualSaveReported=false;window.__saveObserver?.disconnect();const status=document.querySelector('[data-game-status][aria-live=polite]');window.__saveObserver=new MutationObserver(()=>{if(!status.hidden)window.__manualSaveReported=true;});window.__saveObserver.observe(status,{childList:true,subtree:true});}")
            save_petz(s.page);s.poll("()=>window.__manualSaveReported",timeout=120)
            s.page.evaluate("()=>window.__saveObserver.disconnect()")
            s.page.get_by_role('status').filter(has_text='saved').first.wait_for(timeout=120000);s.check()
        def close():
            nonlocal is_closed
            value=close_game(s.page,s.poll);assert value['input']['windows']==0 and not value['input']['captured'];result['closes'].append(value);is_closed=True;record()
        def reload():
            nonlocal is_closed
            s.page.reload(wait_until='domcontentloaded');s.limited=False
            s.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");is_closed=False
            start_reloaded_session(s);actual='worker' if application_worker(s.page) else 'main';result['runtimeObservations'].append({'phase':'reload','requested':runtime,'actual':actual});assert actual==runtime
        def point(rect,state):
            t=state['transform'];s.page.mouse.move(t['left']+(rect[0]+rect[2])/2*t['sx'],t['top']+(rect[1]+rect[3])/2*t['sy']);s.page.mouse.down();s.wait(2);s.page.mouse.up();s.wait(3)
        def admit_named(name):
            rows=native(s.page,'R=>R.owners.world.getNativePetRegistry().descriptorRows().map(r=>({id:r.field0&65535,name:String.fromCharCode(...r.field2).split("\\0")[0]}))')
            target=next(r['id'] for r in rows if r['name']==name)
            if target in slots()['slots']:return
            state=slots();empty=state['slots'].index(None)
            for _ in range(10):
                if empty in (state['page'],state['page']+1):break
                arrow=state['arrows'][1 if empty>state['page'] else 0];assert arrow['enabled'];point(arrow['rect'],state);state=slots()
            assert empty in (state['page'],state['page']+1)
            point(state['buttons'][empty-state['page']],state)
            s.poll("()=>document.querySelector('[data-native-popup=true]')!==null")
            button=s.page.locator(f'[data-native-popup=true] [data-command-id="{target}"]');assert button.is_enabled();button.click()
            until=time.monotonic()+60
            while time.monotonic()<until:
                s.check()
                if target in slots()['slots']:return
                s.page.wait_for_timeout(100)
            raise AssertionError(('admission timeout',name,slots()))
        s.admit_all(2);s.rest();capacity(2);debug(s,'Pause')
        result['eyeSetup']=native(s.page,'(R,C,G)=>C.editParentEyePairs(R,G)',fixtures=EYES)
        assert result['eyeSetup']['done'] and all(p['genomeUnchanged'] for p in result['eyeSetup']['parents'])
        p=panel();p.get_by_label('Maximum pets out (2–10)',exact=True).select_option('4');apply(p,'Save pet limit');capacity(2)
        result['pendingFour']=p.inner_text();dismiss(p)
        save_pets();result['parentSavedEyes']=accept_eyes(native(s.page,'(R,C)=>C.durableEyePairs(R)',fixtures=EYES))
        # Add the third original pet through ordinary import; the next application scans it.
        chip=fixture_pet_path('Chip');s.page.locator('input[type=file]').set_input_files({'name':'Chip.pet','mimeType':'application/octet-stream','buffer':chip.read_bytes()})
        s.page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        close();reload();capacity(4)
        result['parentsReloaded']=accept_eyes(native(s.page,'(R,C)=>C.durableEyePairs(R)',fixtures=EYES))
        for name in ('Pouncer','Jeep','Chip'):admit_named(name)
        result['threeOut']=slots();assert len([x for x in result['threeOut']['slots'] if x is not None])>=3
        debug(s,'Pause');p=panel();status=inspect();parents={r['name']:r for r in status['pets'] if r['name'] in ('Pouncer','Jeep')};assert len(parents)==2
        for name,row in parents.items():
            if not row['adult']:
                p.get_by_label('Pet',exact=True).select_option(row['id']);p.get_by_label('Age / growth (0–100)',exact=True).fill('100');apply(p,'Set age')
        status=inspect();parents={r['name']:r for r in status['pets'] if r['name'] in ('Pouncer','Jeep')};assert all(r['adult'] for r in parents.values())
        p.get_by_label('Pet',exact=True).select_option(parents['Pouncer']['id']);p.get_by_label('Partner',exact=True).select_option(parents['Jeep']['id'])
        p.get_by_label('Litter size',exact=True).select_option('4');apply(p,'Make pregnant')
        assert p.get_by_role('button',name='Make pregnant',exact=True).is_disabled()
        assert p.get_by_label('Litter size',exact=True).is_disabled();dismiss(p)
        result['conceived']=native(s.page,'(R,C)=>C.inspectCheats(R)',fixtures=CHEATS)
        mother=next(r for r in result['conceived']['pets'] if r['pregnant']);assert mother['offspringCount']==4 and all(mother['unbornOwners'])
        result['pregnancyReadback']=native(s.page,'(R,C)=>C.durableCheats(R)',fixtures=CHEATS)
        saved=result['pregnancyReadback'][mother['name']+'.pet'];assert saved['offspringCount']==4 and all(saved['unbornOwners'])
        result['offspringEyes']=accept_eyes(native(s.page,'(R,C)=>C.durableEyePairs(R)',fixtures=EYES),True)
        save_pets();close();reload();capacity(4)
        result['pregnancyReloaded']=native(s.page,'(R,C)=>C.durableCheats(R)',fixtures=CHEATS)
        restored=result['pregnancyReloaded'][mother['name']+'.pet'];assert restored['offspringCount']==4 and all(restored['unbornOwners'])
        result['eyesReloaded']=accept_eyes(native(s.page,'(R,C)=>C.durableEyePairs(R)',fixtures=EYES),True)
        for name in ('Pouncer','Jeep','Chip'):admit_named(name)
        result['liveReloaded']=native(s.page,'(R,C)=>C.inspectCheats(R)',fixtures=CHEATS)
        loaded_mother=next(r for r in result['liveReloaded']['pets'] if r['name']==mother['name']);assert loaded_mother['offspringCount']==4 and all(loaded_mother['unbornOwners'])
        before=slots();assert len([x for x in before['slots'] if x is not None])>=3
        debug(s,'Pause');p=panel();current={r['name']:r for r in inspect()['pets']}
        p.get_by_label('Pet',exact=True).select_option(current['Pouncer']['id']);p.get_by_label('Partner',exact=True).select_option(current['Jeep']['id'])
        assert p.get_by_role('button',name='Make pregnant',exact=True).is_disabled() and p.get_by_label('Litter size',exact=True).is_disabled()
        p.get_by_label('Maximum pets out (2–10)',exact=True).select_option('2');apply(p,'Save pet limit');capacity(4)
        assert slots()['slots']==before['slots'];dismiss(p);save_pets();close();reload();capacity(2)
        result['lowered']=slots();assert sorted(result['lowered']['roster'])==sorted(before['roster'])
        result['finalDurable']=native(s.page,'(R,C)=>C.durableCheats(R)',fixtures=CHEATS)
        assert result['finalDurable'][mother['name']+'.pet']['offspringCount']==4
        result['finalEyes']=accept_eyes(native(s.page,'(R,C)=>C.durableEyePairs(R)',fixtures=EYES),True)
        close();assert not s.errors,s.errors;result['status']='passed'
    except BaseException as error:result.update(status='failed',error=repr(error),traceback=traceback.format_exc())
    finally:
        if s and not is_closed:
            try:
                value=close_game(s.page,s.poll);assert value['input']['windows']==0 and not value['input']['captured'];result['closes'].append(value)
            except BaseException as error:result.update(status='failed',cleanupError=repr(error))
        record()
        if s:s.close()
    return result['status']

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],required=True);p.add_argument('--evidence-prefix',required=True);a=p.parse_args()
    out=ROOT/a.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    def hashes():
        files=[p for directory in ('web','tests','server','build/resources/petz/native-application') for p in (ROOT/directory).rglob('*') if p.is_file() and '__pycache__' not in p.parts]+[fixture_pet_path(n) for n in ('Pouncer','Jeep','Chip')]
        return {str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    before=hashes();served={url:(ROOT/url.lstrip('/')).read_text(encoding='utf-8').replace("from '../../web/","from '/").encode() for url in (EYES,CHEATS)};counts={k:0 for k in served}
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'maxPets':2})
    class Handler(base):
        def log_message(self,*args):pass
        def do_GET(self):
            url=self.path.split('?')[0]
            if url in served:counts[url]+=1;self.send_data(200,served[url],'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();status='failed'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:status=run(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,out)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();after=hashes();changed=[k for k,v in before.items() if after.get(k)!=v]
        (out/'provenance.json').write_text(json.dumps({'before':before,'after':after,'changedSource':changed,'fixtureRequests':counts,'servedHashes':{k:hashlib.sha256(v).hexdigest() for k,v in served.items()}},indent=2),encoding='utf-8')
        if changed or not all(counts.values()):
            status='failed';path=out/'evidence.json';value=json.loads(path.read_text(encoding='utf-8'));value.update(status='failed',provenanceFailure=True);path.write_text(json.dumps(value,indent=2),encoding='utf-8')
    raise SystemExit(0 if status=='passed' else 1)
if __name__=='__main__':main()
