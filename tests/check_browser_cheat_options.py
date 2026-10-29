"""Actual Cheat Options controls, Case persistence and copied-pet saves.

Uses isolated browser profiles and ephemeral servers. All mutations come from
public controls; native inspection only observes owners or reads saved bytes
through a fresh native deserializer. Original installation files remain read only.
Pregnancy eligibility is checked here; delivery has separate native fixture coverage.
"""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start, menu
from tests.check_browser_native_cleanup import CASE
from tests.check_browser_native_goto import AREA, travel
from tests.native_application_context import native, application_worker
from tests.native_case_admission_browser import admit_native_case_pet

ROOT=Path(__file__).parents[1]
CHEATS='R=>R.cheatOptions.snapshot()'
CASE_DETAILS=r"""async R=>{const {nativeLoadInfoRows}=await import('/native-breed-load-info.js'),w=R.owners.world,s=w.global66ab54.execution,text=b=>String.fromCharCode(...b).split('\0')[0],read=row=>({path:text(row.field202),id:row.field0&65535,selector:row.field308}),rows=Array.from({length:s.field3dcc},(_,i)=>read(nativeLoadInfoRows(s.field3dc8)[i])),paths=new Set(rows.map(r=>r.path)),catalog=[];for(let i=0;i<w.global66a34c;i++){const row=nativeLoadInfoRows(w.global66a348)[i];if((row.field314&2)&&((row.field0<<16)>>16)<15000&&paths.has(text(row.field202)))catalog.push(read(row));}return{rows,catalog};}"""
GROWTH='Age / growth (0\u2013100)'
TRAITS=r"""async R=>{const {nativePetzInfoTraits}=await import('/native-petz-info-storage.js'),{manager}=R.owners,a=manager.actors.slice(0,manager.actorCount).find(a=>a&&(a.execution.field3694&65535)===3004&&!(a.execution.field39a8&0x200));if(!a)return null;const s=a.execution,rows=nativePetzInfoTraits(s.field4b64.field9b0.field0);return{traits:Array.from({length:9},(_,i)=>rows[i].field4),growth:s.field3e44,tick:R.snapshot().tick};}"""
READ_SAVED=r"""async R=>{
 const [{openBrowserNativePetStorage},{createNativePetSaveDeserialization},{createNativePetSaveInput,nativePetSaveInputHostServices},{constructNativePetzInfo},{createNativePetzInfoDestruction},{nativePetzInfoTraits}]=await Promise.all([import('/browser-native-pet-storage.js'),import('/native-pet-save-deserialization.js'),import('/native-pet-save-input.js'),import('/native-petz-info-construction.js'),import('/native-petz-info-destruction.js'),import('/native-petz-info-storage.js')]);
 const {world,heap}=R.owners,store=await openBrowserNativePetStorage();let file;try{file=(await store.loadFiles()).find(f=>f.name==='Pouncer.pet');}finally{store.close();}if(!file)throw Error('No durable Pouncer head');
 const before=JSON.stringify(heap.diagnostics()),stack=JSON.stringify(heap.stackDiagnostics()),info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);let result;
 try{if(!createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1)))throw Error('Native saved read failed');if(input.position!==file.bytes.length)throw Error('Native saved bytes not consumed');const rows=nativePetzInfoTraits(info.field9b0.field0);result={id:file.id,bytes:file.bytes.length,name:file.name,traits:Array.from({length:9},(_,i)=>rows[i].field4)};}finally{createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);}
 if(JSON.stringify(heap.diagnostics())!==before||JSON.stringify(heap.stackDiagnostics())!==stack)throw Error('Fresh native reader retained owners');return result;
}"""


def run(browser,origin,runtime):
    original_path=Path(os.environ.get('PETZ_GAME_DIR','D:/Others/Petz 5'))/'Adopted Petz/Pouncer.pet'
    original=original_path.read_bytes();digest=hashlib.sha256(original).hexdigest()
    context=browser.new_context(viewport={'width':1200,'height':900})
    result={'runtime':runtime,'originalSha256':digest}
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        def console_watch():
            page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and not msg.location.get('url','').endswith('/favicon.ico') else None)
        console_watch()
        assert ('worker' if application_worker(page) else 'main')==runtime
        def settled(kind='cheat'):
            poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'",kind)
            assert page.locator(f'[data-browser-options="{kind}"] [role=alert]').inner_text()==''
        def panel(kind='cheat'):
            menu(page,'^'+kind.title()+' Options')
            node=page.locator(f'[data-browser-options="{kind}"]');node.wait_for(state='visible',timeout=60000);settled(kind);return node
        def dismiss(node):
            node.get_by_role('button',name='Close',exact=True).click();node.wait_for(state='detached')
        def close_game():
            page.get_by_role('button',name='Close game',exact=True).click();alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000);alert.get_by_role('button',name='Yes',exact=True).click();poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=180)
            closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed
            assert closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0},closed
            assert not errors,errors;return closed
        def pause():
            debug=panel('debug');debug.get_by_role('button',name='Pause',exact=True).click();settled('debug');dismiss(debug);assert native(page,'R=>R.debugOptions.status()')['paused']
        def apply(node,label):
            node.get_by_role('button',name=label,exact=True).click();settled()

        initial=native(page,CHEATS);before_case=native(page,CASE);assert initial['ready'] and initial['pets']==[],initial
        cheat=panel();assert cheat.get_by_label('Pet',exact=True).is_disabled()
        for label in ['Satisfy needs','Heal pet','Set age','Finish current pregnancy']:assert cheat.get_by_role('button',name=label,exact=True).is_disabled()
        assert initial['inventory']['rooms']['available']==initial['inventory']['rooms']['total']>0,initial
        assert cheat.get_by_role('button',name='Unlock travel rooms',exact=True).is_disabled()
        assert 'All supported travel rooms are already available.' in cheat.inner_text()
        apply(cheat,'Unlock supported toys');unlocked=native(page,CHEATS);after_case=native(page,CASE)
        assert unlocked['inventory']['toys']['available']==unlocked['inventory']['toys']['total']>initial['inventory']['toys']['available'],unlocked
        assert set(before_case['rows'])<set(after_case['rows']) and len(after_case['rows'])==len(set(after_case['rows'])),after_case
        apply(cheat,'Unlock supported toys');assert native(page,CASE)['rows']==after_case['rows'],'Repeated unlock duplicated Case rows'
        unlocked_details=native(page,CASE_DETAILS)
        screenshot=ROOT/f'local/cheat-options-{runtime}-inventory.png';page.screenshot(path=str(screenshot))
        last=cheat.get_by_role('button',name='Close',exact=True);last.focus();last.press('Tab');assert cheat.evaluate('(e)=>e.contains(document.activeElement)')
        page.keyboard.press('Escape');cheat.wait_for(state='detached');assert page.evaluate('()=>document.activeElement?.isConnected===true')
        result.update(initial=initial,unlocked=unlocked,initialCaseRows=len(before_case['rows']),unlockedCaseRows=len(after_case['rows']),inventoryScreenshot=str(screenshot))
        # Import a read-only original copy through the ordinary page control;
        # its documented reload boundary supplies the next native roster.
        page.locator('input[type=file]').set_input_files({'name':'Pouncer.pet','mimeType':'application/octet-stream','buffer':original})
        page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        result['emptyClosed']=close_game();print(json.dumps({'stage':'cheat-empty-unlock-accepted','result':result}),flush=True)
        page.close();page,errors,poll,tick=start(context,origin,runtime);console_watch()
        fresh_case=native(page,CASE);print(json.dumps({'stage':'cheat-case-reloaded','runtime':runtime,'before':after_case,'after':fresh_case}),flush=True)
        assert Counter(fresh_case['rows'])==Counter(after_case['rows']),'Fresh startup changed unlocked Case membership'
        fresh_details=native(page,CASE_DETAILS)
        assert sorted(fresh_details['rows'],key=lambda row:(row['path'],row['selector']))==sorted(unlocked_details['rows'],key=lambda row:(row['path'],row['selector'])),fresh_details
        assert fresh_details['rows']==fresh_details['catalog'],'Fresh Case must restore in native catalog order'
        if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
        _,route,_=admit_native_case_pet(page,poll);pause();cheat=panel();state=native(page,CHEATS)
        assert len(state['pets'])==1 and state['pets'][0]['name']=='Pouncer',state
        pet=state['pets'][0];assert not pet['pregnant'] and pet['canSetAge'] and not pet['canFinishPregnancy'],pet
        assert cheat.get_by_label('Pet',exact=True).input_value()==''
        cheat.get_by_label('Pet',exact=True).select_option(pet['id']);before=native(page,TRAITS);assert before
        apply(cheat,'Satisfy needs');needs=native(page,TRAITS)
        for i,value in [(0,100),(1,50),(3,0),(4,0),(6,0)]:assert needs['traits'][i]==value,needs
        for i in [2,5,7,8]:assert needs['traits'][i]==before['traits'][i],(before,needs)
        apply(cheat,'Heal pet');healed=native(page,TRAITS);assert healed['traits'][5]==0,healed
        assert [v for i,v in enumerate(healed['traits']) if i!=5]==[v for i,v in enumerate(needs['traits']) if i!=5]
        growth=42 if before['traits'][8]!=42 else 43;cheat.get_by_label(GROWTH,exact=True).fill(str(growth));apply(cheat,'Set age');changed=native(page,TRAITS)
        assert changed['traits'][8]==growth and changed['growth']==growth,changed
        assert changed['tick']==before['tick'],'Paused public actions must not run gameplay ticks'
        print(json.dumps({'stage':'cheat-pet-actions-accepted','runtime':runtime,'before':before,'after':changed}),flush=True)
        assert cheat.get_by_role('button',name='Finish current pregnancy',exact=True).is_disabled()
        screenshot=ROOT/f'local/cheat-options-{runtime}-pet.png';page.screenshot(path=str(screenshot));dismiss(cheat)
        page.get_by_role('button',name='Save pets',exact=True).click();poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 1 pet in this browser\\.$/.test(e.textContent))")
        saved=native(page,READ_SAVED);assert saved['traits']==changed['traits'],(saved,changed);assert saved['id']!=digest
        result['pet']={'admission':route,'before':before,'needs':needs,'healed':healed,'changed':changed,'saved':saved,'screenshot':str(screenshot),'pregnancy':'nonpregnant eligibility gate only'}
        result['petClosed']=close_game();page.close();page,errors,poll,tick=start(context,origin,runtime);console_watch()
        assert Counter(native(page,CASE)['rows'])==Counter(after_case['rows'])
        if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
        _,route,_=admit_native_case_pet(page,poll);pause();fresh=native(page,CHEATS)
        assert len(fresh['pets'])==1 and fresh['pets'][0]['age']==growth,fresh
        reread=native(page,READ_SAVED);assert reread['traits'][8]==growth,reread
        result['fresh']={'admission':route,'snapshot':fresh,'saved':reread,'tick':tick()};result['freshClosed']=close_game()
        assert original_path.read_bytes()==original,'Original installation file changed'
        print(json.dumps({'stage':'cheat-options-accepted','result':result}),flush=True);return result
    except Exception:
        try:
            evidence=page.evaluate("()=>({state:entryModule.applicationSession.snapshot(),alerts:[...document.querySelectorAll('[role=alert],[role=alertdialog]')].map(e=>e.textContent)})")
            evidence['errors']=errors
            try:evidence['case']=native(page,CASE)
            except Exception:pass
            artifact=ROOT/f'local/cheat-options-{runtime}-failure.json';artifact.write_text(json.dumps(evidence,indent=2),encoding='utf-8');page.screenshot(path=str(ROOT/f'local/cheat-options-{runtime}-failure.png'));print(json.dumps({'stage':'cheat-options-failure','evidence':evidence}),flush=True)
        except Exception as error:print('Failure diagnostics: '+str(error),flush=True)
        raise
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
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
