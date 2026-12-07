"""Public pet-limit and chosen four-offspring conception, with selected parent-eye setup.
The built test cat pair and male dog, made for the run; eye fixture is disclosed, not natural heterochromia emergence.
One requested runtime per invocation; no browser retries.
"""
from tests.petz.native_manual_save import save_petz
import argparse,hashlib,json,threading,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_scene_soak import Session,build_session_pets
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_back_yard_selected_hole import debug
from tests.petz.check_browser_native_back_yard_hole_checkpoint import start_reloaded_session
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_max_pets import STATE as SLOTS
from tests.petz.native_application_context import native,application_worker,pair_cheat
ROOT=Path(__file__).resolve().parents[2]
EYES='/tests/petz/native-browser-eye-pair-fixture.js'
CHEATS='/tests/petz/native-browser-cheat-fixture.js'
# The iris outline colours the eye setup gives each parent, by role (native-browser-eye-pair-fixture.js): adult, juvenile.
EXPECTED={'male':(20,120,21,121),'female':(110,130,111,131)}
def eye_tuple(value):return tuple(value['adult']['colors']+value['juvenile']['colors'])
def accept_eyes(saved,names,pregnant=False):
    """saved: durableEyePairs' rows by file name; names: the parents' names by role ({'male', 'female'})."""
    for role,expected in EXPECTED.items():
        row=saved[names[role]+'.pet'];assert eye_tuple(row['appearance'])==expected,(role,row)
    mothers=[row for row in saved.values() if row['pregnant']]
    if pregnant:
        assert len(mothers)==1,mothers
        mother=mothers[0];assert mother['offspringCount']==4 and len(mother['unborn'])==4,mother
        for child in mother['unborn']:
            assert child and eye_tuple(child) in EXPECTED.values(),child
    else:assert not mothers,mothers
    return saved

def run(browser,origin,runtime,out,pets):
    # pets: the build's rows of the male cat, the female cat and the male dog; every name and file comes from them.
    result={'status':'running','runtime':runtime,'scope':__doc__,'closes':[],'runtimeObservations':[]};s=None;is_closed=False
    MALE,FEMALE,DOG=(row['name'] for row in pets);names={'male':MALE,'female':FEMALE}
    def record(): (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    def eyes():return native(s.page,'(R,C,G,names)=>C.durableEyePairs(R,names)',names,fixtures=EYES)
    try:
        s=Session(browser,origin,runtime,[pets[0]['file'].name,pets[1]['file'].name],lambda x:print(x,flush=True))
        actual='worker' if application_worker(s.page) else 'main';result['runtimeObservations'].append({'phase':'initial','requested':runtime,'actual':actual});assert actual==runtime
        def slots():return native(s.page,SLOTS)
        def inspect():return native(s.page,'R=>R.cheatOptions.snapshot()')
        def settled():
            s.poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
            assert s.page.locator('[data-browser-options=cheat] [role=alert]').inner_text()==''
        def panel():
            menu(s.page,'^Cheat Options');p=s.page.locator('[data-browser-options=cheat]');p.wait_for(state='visible');settled();return p
        def dismiss(p):p.get_by_role('button',name='Close window',exact=True).click();p.wait_for(state='detached')
        def apply(p,name):p.get_by_role('button',name=name,exact=True).click();settled()
        # Make pregnant has no button in the window; the cheat service takes it with its litter size (pair_cheat).
        # A mother who is pregnant is refused, which the window's disabled button and litter list used to show.
        def refused(pet,partner):
            try:pair_cheat(s.page,'make-pregnant',pet,partner,1)
            except Exception as error:assert 'already pregnant' in str(error),error
            else:raise AssertionError('Make pregnant was accepted for a pregnant mother')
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
        result['eyeSetup']=native(s.page,'(R,C,G,names)=>C.editParentEyePairs(R,G,names)',names,fixtures=EYES)
        assert result['eyeSetup']['done'] and all(p['genomeUnchanged'] for p in result['eyeSetup']['parents'])
        p=panel();p.get_by_label('Maximum Pets Out (2–10)',exact=True).select_option('4');apply(p,'Save Pet Limit');capacity(2)
        result['pendingFour']=p.inner_text();dismiss(p)
        save_pets();result['parentSavedEyes']=accept_eyes(eyes(),names)
        # Add the third pet through ordinary import; the next application scans it.
        dog=pets[2]['file'];s.page.locator('input[type=file]').set_input_files({'name':dog.name,'mimeType':'application/octet-stream','buffer':dog.read_bytes()})
        s.page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        close();reload();capacity(4)
        result['parentsReloaded']=accept_eyes(eyes(),names)
        for name in (MALE,FEMALE,DOG):admit_named(name)
        result['threeOut']=slots();assert len([x for x in result['threeOut']['slots'] if x is not None])>=3
        debug(s,'Pause');p=panel();status=inspect();parents={r['name']:r for r in status['pets'] if r['name'] in (MALE,FEMALE)};assert len(parents)==2
        for name,row in parents.items():
            if not row['adult']:
                p.get_by_label('Pet',exact=True).select_option(row['id']);p.get_by_label('Age / Growth (0–100)',exact=True).fill('100');apply(p,'Set Age')
        status=inspect();parents={r['name']:r for r in status['pets'] if r['name'] in (MALE,FEMALE)};assert all(r['adult'] for r in parents.values())
        p.get_by_label('Pet',exact=True).select_option(parents[MALE]['id'])
        assert 'now pregnant' in pair_cheat(s.page,'make-pregnant',parents[MALE]['id'],parents[FEMALE]['id'],4)
        refused(parents[MALE]['id'],parents[FEMALE]['id']);dismiss(p)
        result['conceived']=native(s.page,'(R,C)=>C.inspectCheats(R)',fixtures=CHEATS)
        mother=next(r for r in result['conceived']['pets'] if r['pregnant']);assert mother['offspringCount']==4 and all(mother['unbornOwners'])
        result['pregnancyReadback']=native(s.page,'(R,C)=>C.durableCheats(R)',fixtures=CHEATS)
        saved=result['pregnancyReadback'][mother['name']+'.pet'];assert saved['offspringCount']==4 and all(saved['unbornOwners'])
        result['offspringEyes']=accept_eyes(eyes(),names,True)
        save_pets();close();reload();capacity(4)
        result['pregnancyReloaded']=native(s.page,'(R,C)=>C.durableCheats(R)',fixtures=CHEATS)
        restored=result['pregnancyReloaded'][mother['name']+'.pet'];assert restored['offspringCount']==4 and all(restored['unbornOwners'])
        result['eyesReloaded']=accept_eyes(eyes(),names,True)
        for name in (MALE,FEMALE,DOG):admit_named(name)
        result['liveReloaded']=native(s.page,'(R,C)=>C.inspectCheats(R)',fixtures=CHEATS)
        loaded_mother=next(r for r in result['liveReloaded']['pets'] if r['name']==mother['name']);assert loaded_mother['offspringCount']==4 and all(loaded_mother['unbornOwners'])
        before=slots();assert len([x for x in before['slots'] if x is not None])>=3
        debug(s,'Pause');p=panel();current={r['name']:r for r in inspect()['pets']}
        p.get_by_label('Pet',exact=True).select_option(current[MALE]['id']);refused(current[MALE]['id'],current[FEMALE]['id'])
        p.get_by_label('Maximum Pets Out (2–10)',exact=True).select_option('2');apply(p,'Save Pet Limit');capacity(4)
        assert slots()['slots']==before['slots'];dismiss(p);save_pets();close();reload();capacity(2)
        result['lowered']=slots();assert sorted(result['lowered']['roster'])==sorted(before['roster'])
        result['finalDurable']=native(s.page,'(R,C)=>C.durableCheats(R)',fixtures=CHEATS)
        assert result['finalDurable'][mother['name']+'.pet']['offspringCount']==4
        result['finalEyes']=accept_eyes(eyes(),names,True)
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
    # The three pets are built for the run: the session imports the cat pair, and the dog is imported later from the same folder.
    pets=build_session_pets(['maleCat','femaleCat','maleDog'],out/'pets')
    def hashes():
        files=[p for directory in ('web','tests','server','build/resources/petz/native-application') for p in (ROOT/directory).rglob('*') if p.is_file() and '__pycache__' not in p.parts]+[row['file'] for row in pets]
        return {str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    before=hashes();served={url:(ROOT/url.lstrip('/')).read_text(encoding='utf-8').replace("from '../../web/","from '/").encode() for url in (EYES,CHEATS)};counts={k:0 for k in served}
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'maxPets':2,'maxPetsCap':10})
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
            try:status=run(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,out,pets)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();after=hashes();changed=[k for k,v in before.items() if after.get(k)!=v]
        (out/'provenance.json').write_text(json.dumps({'before':before,'after':after,'changedSource':changed,'fixtureRequests':counts,'servedHashes':{k:hashlib.sha256(v).hexdigest() for k,v in served.items()}},indent=2),encoding='utf-8')
        if changed or not all(counts.values()):
            status='failed';path=out/'evidence.json';value=json.loads(path.read_text(encoding='utf-8'));value.update(status='failed',provenanceFailure=True);path.write_text(json.dumps(value,indent=2),encoding='utf-8')
    raise SystemExit(0 if status=='passed' else 1)
if __name__=='__main__':main()
