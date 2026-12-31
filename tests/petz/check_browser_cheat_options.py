"""Toy Case, Pet Manager and Breed controls, Case persistence and copied-pet saves.

Uses isolated browser profiles and ephemeral servers. All mutations come from
public controls; native inspection only observes owners or reads saved bytes
through a fresh native deserializer. Original installation files remain read only.
The Breed tool checks pregnancy eligibility and timing. Delivery also has native fixture coverage.
"""
from tests.petz.native_manual_save import save_petz
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, open_toy_case, unlock_supported_toys, open_pet_manager, open_pregnancy, pregnancy_action, tool_ready
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel, IS_CAT
from tests.petz.built_pets import names, pet_files, pet_files_named, newborn_names
from tests.petz.native_application_context import native, application_worker, pair_cheat
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_pet_portrait import LIVE, STORED, PALETTE4, check_picture

ROOT=Path(__file__).parents[2]
CHEATS='R=>R.cheatOptions.snapshot()'
CASE_DETAILS=r"""async R=>{const {nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js'),w=R.owners.world,s=w.global66ab54.execution,text=b=>String.fromCharCode(...b).split('\0')[0],read=row=>({path:text(row.field202),id:row.field0&65535,selector:row.field308}),rows=Array.from({length:s.field3dcc},(_,i)=>read(nativeLoadInfoRows(s.field3dc8)[i])),paths=new Set(rows.map(r=>r.path)),catalog=[];for(let i=0;i<w.global66a34c;i++){const row=nativeLoadInfoRows(w.global66a348)[i];if((row.field314&2)&&((row.field0<<16)>>16)<15000&&paths.has(text(row.field202)))catalog.push(read(row));}return{rows,catalog};}"""
GROWTH='Age / Growth (6\u2013100)'
TRAITS=r"""async R=>{const {nativePetzInfoTraits}=await import('/petz/native-petz-info-storage.js'),{manager}=R.owners,a=manager.actors.slice(0,manager.actorCount).find(a=>a&&""" + IS_CAT + r"""(a)&&!(a.execution.field39a8&0x200));if(!a)return null;const s=a.execution,rows=nativePetzInfoTraits(s.field4b64.field9b0.field0);return{traits:Array.from({length:9},(_,i)=>rows[i].field4),growth:s.field3e44,tick:R.snapshot().tick};}"""
READ_SAVED=(r"""async R=>{
 const [{openBrowserNativePetStorage},{createNativePetSaveDeserialization},{createNativePetSaveInput,nativePetSaveInputHostServices},{constructNativePetzInfo},{createNativePetzInfoDestruction},{nativePetzInfoTraits}]=await Promise.all([import('/petz/browser-native-pet-storage.js'),import('/petz/native-pet-save-deserialization.js'),import('/petz/native-pet-save-input.js'),import('/petz/native-petz-info-construction.js'),import('/petz/native-petz-info-destruction.js'),import('/petz/native-petz-info-storage.js')]);
 const {world,heap}=R.owners,store=await openBrowserNativePetStorage();let file;try{file=(await store.loadFiles()).find(f=>f.name==='"""+names()['maleCat']+r""".pet');}finally{store.close();}if(!file)throw Error('No durable """+names()['maleCat']+r""" head');
 const before=JSON.stringify(heap.diagnostics()),stack=JSON.stringify(heap.stackDiagnostics()),info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);let result;
 try{if(!createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1)))throw Error('Native saved read failed');if(input.position!==file.bytes.length)throw Error('Native saved bytes not consumed');const rows=nativePetzInfoTraits(info.field9b0.field0);result={id:file.id,bytes:file.bytes.length,name:file.name,traits:Array.from({length:9},(_,i)=>rows[i].field4)};}finally{createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);}
 if(JSON.stringify(heap.diagnostics())!==before||JSON.stringify(heap.stackDiagnostics())!==stack)throw Error('Fresh native reader retained owners');return result;
}""")


from tests.petz.native_manual_close import request_close

def run(browser,origin,runtime):
    original_path=pet_files('maleCat', 'femaleCat')['maleCat']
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
        def panel(kind):
            menu(page,'^'+kind.title()+' Options')
            node=page.locator(f'[data-browser-options="{kind}"]');node.wait_for(state='visible',timeout=60000);settled(kind);return node
        def dismiss(node):
            node.get_by_role('button',name='Close window',exact=True).click();node.wait_for(state='detached')
        def close_game():
            request_close(page);alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000);alert.get_by_role('button',name='Yes',exact=True).click();poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=180)
            closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed
            assert closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0},closed
            assert not errors,errors;return closed
        def pause():
            debug=panel('debug');debug.get_by_role('button',name='Pause',exact=True).click();settled('debug');dismiss(debug);assert native(page,'R=>R.debugOptions.status()')['paused']
        def apply(node,label):
            node.get_by_role('button',name=label,exact=True).click();tool_ready(node)

        initial_all=native(page,CHEATS);assert initial_all['ready'] and initial_all['pets']==[],initial_all
        cheat=open_toy_case(page)
        assert cheat.locator('.nd-caption').inner_text()=='Toy Case'
        assert cheat.get_by_role('tab',include_hidden=True).count()==0
        assert cheat.get_by_role('group',name='Toy Case',exact=True).is_visible()
        always=cheat.get_by_role('checkbox',name='Always unlock all Toyz',exact=True)
        keep=cheat.get_by_role('checkbox',name='Always keep default Toyz unlocked',exact=True)
        toy=cheat.get_by_label('Toy',exact=True)
        assert always.is_checked() and initial_all['inventory']['unlockAll']
        assert initial_all['inventory']['toys']['available']==initial_all['inventory']['toys']['total']
        assert keep.is_checked() and initial_all['inventory']['keepDefaults']
        assert toy.is_disabled() and keep.is_disabled()
        for label in ('Unlock','Unlock All','Lock All'):
            assert cheat.get_by_role('button',name=label,exact=True).is_disabled()
        for label in ('Neglect...','Restore'):
            assert cheat.get_by_role('button',name=label,exact=True,include_hidden=True).count()==0
        for label in ('Hosts','Room Items','Room Access','Pregnancy','Pet','Pets Out','Cannot Be Undone','Pets That Left'):
            assert cheat.get_by_role('group',name=label,exact=True,include_hidden=True).count()==0
        always.uncheck();tool_ready(cheat)
        assert not always.is_checked() and not toy.is_disabled() and not keep.is_disabled()
        initial=native(page,CHEATS);before_case=native(page,CASE)
        # Choose by the visible lock state so catalog additions and ordering do not matter.
        locked=toy.locator('option').filter(has_text='(Locked)').first
        toy_id=locked.get_attribute('value')
        assert toy_id and not toy.input_value()
        toy.select_option(toy_id)
        available={item['id'] for item in initial['inventory']['items'] if item['unlocked']}
        total=initial['inventory']['toys']['total']
        assert toy_id not in available
        for label,status,expected in [('Unlock','(Unlocked)',available|{toy_id}),('Lock','(Locked)',available)]:
            apply(cheat,label)
            apply(cheat,'Refresh')
            assert toy.input_value()==toy_id and toy.locator('option:checked').inner_text().endswith(status)
            inventory=native(page,CHEATS)['inventory']
            assert {item['id'] for item in inventory['items'] if item['unlocked']}==expected
            assert inventory['toys']=={'available':len(expected),'total':total}
            assert cheat.get_by_text(f"Toys: {len(expected)} of {total} available",exact=True).is_visible()
        unlock_supported_toys(cheat);settled();unlocked=native(page,CHEATS);after_case=native(page,CASE)
        assert unlocked['inventory']['toys']['available']==unlocked['inventory']['toys']['total']>initial['inventory']['toys']['available'],unlocked
        assert set(before_case['rows'])<set(after_case['rows']) and len(after_case['rows'])==len(set(after_case['rows'])),after_case
        unlock_supported_toys(cheat);settled();assert native(page,CASE)['rows']==after_case['rows'],'Repeated unlock duplicated Case rows'
        starters={item['id'] for item in unlocked['inventory']['items'] if item.get('starter')}
        assert 0<len(starters)<total
        apply(cheat,'Lock All')
        inventory=native(page,CHEATS)['inventory']
        assert {item['id'] for item in inventory['items'] if item['unlocked']}==starters
        assert cheat.get_by_text(f"Toys: {len(starters)} of {total} available",exact=True).is_visible()
        keep.uncheck();tool_ready(cheat)
        apply(cheat,'Lock All')
        assert native(page,CHEATS)['inventory']['toys']=={'available':0,'total':total}
        dismiss(cheat)
        cheat=open_toy_case(page)
        assert not keep.is_checked() and not native(page,CHEATS)['inventory']['keepDefaults']
        assert cheat.get_by_text(f"Toys: 0 of {total} available",exact=True).is_visible()
        apply(cheat,'Unlock All')
        assert cheat.get_by_text(f"Toys: {total} of {total} available",exact=True).is_visible()
        keep.check();tool_ready(cheat)
        assert keep.is_checked()
        assert native(page,CHEATS)['inventory']==unlocked['inventory']
        assert native(page,CASE)['rows']==after_case['rows']
        unlocked_details=native(page,CASE_DETAILS)
        screenshot=ROOT/f'local/cheat-options-{runtime}-inventory.png';page.screenshot(path=str(screenshot))
        last=cheat.get_by_role('button',name='Help',exact=True);last.focus();last.press('Tab');assert cheat.evaluate('(e)=>e.contains(document.activeElement)')
        page.keyboard.press('Escape');cheat.wait_for(state='detached');assert page.evaluate('()=>document.activeElement?.isConnected===true')
        manager=open_pet_manager(page)
        assert manager.get_by_label('Pet',exact=True).is_disabled()
        assert manager.get_by_role('tab').count()==0
        for label in ('Satisfy Needs','Heal Pet','Set Age','Reset Neglect'):
            assert manager.get_by_role('button',name=label,exact=True).is_disabled()
        for label in ('Restore','Neglect...','Save Pet Limit'):
            assert manager.get_by_role('button',name=label,exact=True,include_hidden=True).count()==0
        dismiss(manager)
        pregnancy=open_pregnancy(page)
        assert pregnancy.get_by_label('Pet',exact=True).is_disabled()
        for label in ('Finish Current Pregnancy','Stop Pregnancy','Speed Up Pregnancy'):
            assert pregnancy.get_by_role('button',name=label,exact=True).is_disabled()
        dismiss(pregnancy)
        result.update(initial=initial,unlocked=unlocked,initialCaseRows=len(before_case['rows']),unlockedCaseRows=len(after_case['rows']),inventoryScreenshot=str(screenshot))
        # Import a read-only original copy through the ordinary page control;
        # its documented reload boundary supplies the next native roster.
        page.locator('input[type=file]').set_input_files({'name':(names()['maleCat']+'.pet'),'mimeType':'application/octet-stream','buffer':original})
        page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        result['emptyClosed']=close_game();print(json.dumps({'stage':'cheat-empty-unlock-accepted','result':result}),flush=True)
        page.close();page,errors,poll,tick=start(context,origin,runtime);console_watch()
        fresh_case=native(page,CASE);print(json.dumps({'stage':'cheat-case-reloaded','runtime':runtime,'before':after_case,'after':fresh_case}),flush=True)
        assert Counter(fresh_case['rows'])==Counter(after_case['rows']),'Fresh startup changed unlocked Case membership'
        fresh_details=native(page,CASE_DETAILS)
        assert sorted(fresh_details['rows'],key=lambda row:(row['path'],row['selector']))==sorted(unlocked_details['rows'],key=lambda row:(row['path'],row['selector'])),fresh_details
        assert fresh_details['rows']==fresh_details['catalog'],'Fresh Case must restore in native catalog order'
        if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        _,route,_=admit_native_case_pet(page,poll);pause();manager=open_pet_manager(page);state=native(page,CHEATS)
        assert len(state['pets'])==1 and state['pets'][0]['name']==(names()['maleCat']),state
        pet=state['pets'][0];assert not pet['pregnant'] and pet['canSetAge'] and not pet['canFinishPregnancy'],pet
        assert manager.get_by_label('Pet',exact=True).input_value()==''
        manager.get_by_label('Pet',exact=True).select_option(pet['id']);before=native(page,TRAITS);assert before
        apply(manager,'Satisfy Needs');needs=native(page,TRAITS)
        for i,value in [(0,100),(1,50),(3,0),(4,0),(6,0)]:assert needs['traits'][i]==value,needs
        for i in [2,5,7,8]:assert needs['traits'][i]==before['traits'][i],(before,needs)
        apply(manager,'Heal Pet');healed=native(page,TRAITS);assert healed['traits'][3]==0,healed
        assert [v for i,v in enumerate(healed['traits']) if i!=3]==[v for i,v in enumerate(needs['traits']) if i!=3]
        growth=42 if before['traits'][8]!=42 else 43;manager.get_by_label(GROWTH,exact=True).fill(str(growth));apply(manager,'Set Age');changed=native(page,TRAITS)
        assert changed['traits'][8]==growth and changed['growth']==growth,changed
        assert changed['tick']==before['tick'],'Paused public actions must not run gameplay ticks'
        print(json.dumps({'stage':'cheat-pet-actions-accepted','runtime':runtime,'before':before,'after':changed}),flush=True)
        screenshot=ROOT/f'local/cheat-options-{runtime}-pet.png';page.screenshot(path=str(screenshot));dismiss(manager)
        pregnancy=open_pregnancy(page,pet['id'])
        assert pregnancy.get_by_role('button',name='Finish Current Pregnancy',exact=True).is_disabled()
        dismiss(pregnancy)
        save_petz(page);poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 1 pet in this browser\\.$/.test(e.textContent))")
        saved=native(page,READ_SAVED);assert saved['traits']==changed['traits'],(saved,changed);assert saved['id']!=digest
        result['pet']={'admission':route,'before':before,'needs':needs,'healed':healed,'changed':changed,'saved':saved,'screenshot':str(screenshot),'pregnancy':'nonpregnant eligibility gate only'}
        result['petClosed']=close_game();page.close();page,errors,poll,tick=start(context,origin,runtime);console_watch()
        assert Counter(native(page,CASE)['rows'])==Counter(after_case['rows'])
        if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        _,route,_=admit_native_case_pet(page,poll);pause();fresh=native(page,CHEATS)
        assert len(fresh['pets'])==1 and fresh['pets'][0]['age']==growth,fresh
        reread=native(page,READ_SAVED);assert reread['traits'][8]==growth,reread
        result['fresh']={'admission':route,'snapshot':fresh,'saved':reread,'tick':tick()};result['freshClosed']=close_game()
        assert original_path.read_bytes()==original,'A built pet file changed'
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


PAIR_FIXTURE='/tests/petz/native-browser-cheat-fixture.js'


def run_pair(browser,origin,runtime,grow=False,reproductive=False,evidence_tag=None):
    """Both built test cats: needs, personality, mini-game, certificate, spay,
    through Pet Manager, Love and Make pregnant through the cheat service (the
    window has no button for them); Save pets and a fresh page keep
    every value; Speed up and Finish, then the ordinary birth. With grow,
    Retake all pictures gives the mother the combined picture and saves it with
    the newborn pictures; Grow up takes every newborn to the Juvenile age, and
    the last one brings the family out again at once, so the game makes them
    independent (dialog 186, their own files, one GUID each); a kitten admitted
    from the Case keeps it after another Save pets and page."""
    originals={n:pet_files_named('maleCat', 'femaleCat')[n].read_bytes() for n in ((names()['maleCat']),(names()['femaleCat']))}
    prefix=f'cheat-options-{runtime}-reproductive'+(f'-{evidence_tag}' if evidence_tag else '')
    def source_hashes():
        files=list((ROOT/'web').rglob('*.js'))+[Path(__file__),ROOT/'tests/petz/native-browser-cheat-fixture.js']
        return {str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(files)}
    provenance={'before':source_hashes()} if reproductive else None
    if provenance is not None:
        (ROOT/f'local/{prefix}-provenance.json').write_text(json.dumps(provenance,indent=2),encoding='utf-8')

    context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime};grown_dialogs=[]
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        nat=lambda expression,arg=None:native(page,expression,arg,fixtures=PAIR_FIXTURE)
        def respond():
            nodes=page.locator('[role=dialog][data-native-dialog-id]')
            if not nodes.count():return
            node=nodes.last;identity=node.get_attribute('data-native-dialog-id')
            # Answer each dialog once: a native edit control keeps its own text, so filling it again
            # on the next poll (before the dialog closes) appended a second copy of the name.
            if node.get_attribute('data-cheat-answered'):return
            node.evaluate("e=>e.setAttribute('data-cheat-answered','1')")
            if identity=='188':
                for i,key in enumerate(('1197','1393','1394','1395')):
                    field=node.locator(f'[data-native-control-id="{key}"]')
                    if field.count() and field.is_enabled():field.fill(newborn_names()[i])
                node.locator('[data-native-control-id="1198"]').fill('CheatFamily');node.locator('[data-native-control-id="1"]').click()
            elif identity=='186':
                # Growing Up (411770 / 4112f0): the original OK.
                grown_dialogs.append(node.inner_text());node.locator('[data-native-control-id="1"]').click()
            elif identity in ('2006','2007'):
                for key in ('10001','10002'):
                    button=node.locator(f'[data-native-control-id="{key}"]')
                    if button.count() and button.is_enabled():button.click();return
            else:raise AssertionError({'unexpected dialog':identity,'text':node.inner_text()})
        def wait(expression,arg=None,timeout=240):
            until=time.monotonic()+timeout;report=time.monotonic()+10
            while time.monotonic()<until:
                if errors:raise RuntimeError('\n'.join(errors))
                respond()
                if nat(expression,arg):return
                if time.monotonic()>=report:
                    s=nat('(R,C)=>C.inspectCheats(R)');report=time.monotonic()+30
                    print(json.dumps({'stage':'cheat-pair-progress','scene':s['scene'],'tick':page.evaluate(SNAPSHOT)['tick'],'rows':[{k:r[k] for k in ('name','pregnant','children')} for r in s['rows']],'pets':[{k:p[k] for k in ('name','lifecycle')} for p in s['pets']],'actors':s['actors']}),flush=True)
                page.wait_for_timeout(100)
            raise AssertionError({'timeout':expression,'state':nat('(R,C)=>C.inspectCheats(R)')})
        def settled(kind):
            poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'",kind,timeout=300)
            alert=page.locator(f'[data-browser-options="{kind}"] [role=alert]').inner_text();assert alert=='',alert
        def panel(kind):
            menu(page,'^'+kind.title()+' Options');node=page.locator(f'[data-browser-options="{kind}"]');node.wait_for(state='visible',timeout=60000);settled(kind);return node
        def dismiss(node):node.get_by_role('button',name='Close window',exact=True).click();node.wait_for(state='detached')
        def debug(label):
            node=panel('debug');node.get_by_role('button',name=label,exact=True).click();settled('debug');dismiss(node)
        def close_game():
            request_close(page);alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000);alert.get_by_role('button',name='Yes',exact=True).click();poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=180)
            closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert not errors,errors
        def admit(name):
            take_out(name);wait('(R,C,G,name)=>C.inspectCheats(R).pets.some(p=>p.name===name)',name)
        def take_out(name):
            rows=nat('(R,C)=>C.inspectCheats(R)')['rows'];pet=next(r for r in rows if r['name']==name)
            slot=native(page,"""R=>{const{world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)throw Error('No empty Case slot');const b=heap.bytes(a,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""")
            page.mouse.move(slot['x'],slot['y']);page.mouse.down();pressed=tick();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',pressed+2);page.mouse.up()
            poll("()=>document.querySelector('[data-native-popup=true]')!==null");page.locator(f'[data-native-popup=true] [data-command-id="{pet["id"]}"]').click()
        def enter():
            if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
            admit((names()['maleCat']));admit((names()['femaleCat']));debug('Pause')
            state=native(page,CHEATS);assert {r['name'] for r in state['pets']}=={(names()['maleCat']),(names()['femaleCat'])},state
            return {r['name']:r['id'] for r in state['pets']}
        def live(name):return next(p for p in nat('(R,C)=>C.inspectCheats(R)')['pets'] if p['name']==name)
        def act(node,label):node.get_by_role('button',name=label,exact=True).click();tool_ready(node,timeout=300000)
        def choose(node,label,value):node.get_by_label(label,exact=True).select_option(str(value))
        # Love ('love') or Make pregnant ('make-pregnant') for the female and the male cat, through the cheat service,
        # then Refresh, so the open window shows what changed. Returns the service's message.
        def pair(node,action):message=pair_cheat(page,action,ids[(names()['femaleCat'])],ids[(names()['maleCat'])],fixtures=PAIR_FIXTURE);act(node,'Refresh');return message

        for name,data in originals.items():
            page.locator('input[type=file]').set_input_files({'name':name+'.pet','mimeType':'application/octet-stream','buffer':data})
            page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        close_game();page.close();page,errors,poll,tick=start(context,origin,runtime)
        ids=enter();before={n:live(n) for n in ((names()['maleCat']),(names()['femaleCat']))}
        assert before[(names()['femaleCat'])]['female'] and not before[(names()['maleCat'])]['female'] and not before[(names()['femaleCat'])]['pregnant'],before
        if reproductive:
            evidence=[]
            def record(stage,**extra):
                item={'stage':stage,'runtime':runtime,'state':nat('(R,C)=>C.inspectCheats(R)'),**extra}
                evidence.append(item)
                (ROOT/f'local/{prefix}-observed.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
                print(json.dumps(item),flush=True)
                return {p['name']:p for p in item['state']['pets']}
            def empty(p):
                assert not p['pregnant'] and p['offspringCount']==p['conceptionTime']==p['pregnancySeed']==0,p
                assert p['unbornOwners']==[False]*6 and p['children']==0,p
                if 'deliveryFlag' in p:assert p['deliveryFlag']==0 and p['lifecycle']==0,p
            def remember():
                return nat("(R,C,G,{id,key})=>{const{manager:m,heap:h}=R.owners,matches=m.actors.slice(0,m.actorCount).filter(p=>p&&(p.execution.field3694&65535)===id);if(matches.length!==1)throw Error('Expected one native reproductive pet');const a=matches[0],i=a.execution.field4b64;if(`${h.token(a)}:${h.token(i)}:${id}`!==key)throw Error('Reproductive inspector differs from selected UI pet');G.reproductiveOwners=[0x5bb90,0x5bb94,0x5bba0,0x5bba4,0x5bba8,0x5bbac].map(o=>h.readPointer(i,o)).filter(p=>p!==null&&p!==0);return G.reproductiveOwners.map(p=>h.bytes(p).length);}",{'id':live((names()['femaleCat']))['id'],'key':ids[(names()['femaleCat'])]})
            def retired():
                return nat("(R,C,G)=>G.reproductiveOwners.map(p=>{try{R.owners.heap.bytes(p);return false;}catch(e){if(!/has not been freed/.test(e.message))throw e;return true;}})")
            def save(expected):
                save_petz(page)
                poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 2 pets in this browser\\.$/.test(e.textContent))")
                # A prior Save status may remain visible. Wait for the actual
                # native serialized fields, not that stale presentation string.
                wait("async(R,C,G,wanted)=>{const files=await C.durableCheats(R);return Object.entries(wanted).every(([name,p])=>['female','ancestryFemale','pregnant','offspringCount','conceptionTime','pregnancySeed'].every(k=>files[name+'.pet']?.[k]===p[k]));}",expected)
                return nat('(R,C)=>C.durableCheats(R)')
            def verify_fields(live_state,files):
                for name,p in live_state.items():
                    saved=files[name+'.pet']
                    for key in ('female','ancestryFemale','spayed','guid','pregnant','offspringCount','conceptionTime','pregnancySeed','unbornOwners','children'):
                        assert saved[key]==p[key],(name,key,saved,p)
            initial=record('reproductive-initial')
            pregnancy=open_pregnancy(page,ids[names()['femaleCat']])
            stop=pregnancy.get_by_role('button',name='Stop Pregnancy',exact=True)
            assert stop.is_disabled()
            pair_cheat(page,'make-pregnant',ids[names()['femaleCat']],ids[names()['maleCat']],fixtures=PAIR_FIXTURE)
            pregnancy_action(pregnancy,'Refresh');pregnant=record('reproductive-before-stop')
            assert pregnant[(names()['femaleCat'])]['pregnant'],pregnant
            owned=remember();assert len(owned)==pregnant[(names()['femaleCat'])]['offspringCount']+2,owned
            pregnancy_action(pregnancy,'Stop Pregnancy');freed=retired();stopped=record('reproductive-stopped',retired=freed)
            empty(stopped[(names()['femaleCat'])]);assert freed and all(freed),freed
            assert stopped[(names()['femaleCat'])]['female']==stopped[(names()['femaleCat'])]['ancestryFemale']==1,stopped
            assert stop.is_disabled()
            unsaved=nat('(R,C)=>C.durableCheats(R)');record('reproductive-stop-awaits-save',saved=unsaved)
            assert unsaved[(names()['femaleCat']+'.pet')]['pregnant'] and unsaved[(names()['femaleCat']+'.pet')]['offspringCount']==pregnant[(names()['femaleCat'])]['offspringCount'],unsaved
            dismiss(pregnancy);saved=save(stopped);record('reproductive-stop-saved',saved=saved);verify_fields(stopped,saved)
            # Re-create only the pregnancy required to exercise Swap's native
            # cleanup route. No delivery, birth, trait or RNG manipulation.
            manager=open_pet_manager(page);choose(manager,'Pet',ids[(names()['femaleCat'])])
            pair(manager,'make-pregnant');pregnant=record('reproductive-before-swap')
            assert pregnant[(names()['femaleCat'])]['pregnant'],pregnant
            owned=remember();assert len(owned)==pregnant[(names()['femaleCat'])]['offspringCount']+2,owned
            act(manager,'Swap Sex');freed=retired();swapped=record('reproductive-mother-swapped',retired=freed)
            empty(swapped[(names()['femaleCat'])]);assert freed and all(freed),freed
            assert swapped[(names()['femaleCat'])]['female']==swapped[(names()['femaleCat'])]['ancestryFemale']==0,swapped
            choose(manager,'Pet',ids[(names()['maleCat'])]);act(manager,'Swap Sex');changed=record('reproductive-both-swapped')
            assert changed[(names()['maleCat'])]['female']==changed[(names()['maleCat'])]['ancestryFemale']==1,changed
            for name,p in changed.items():
                for key in ('guid','spayed','personality','children'):
                    assert p[key]==initial[name][key],(name,key,p,initial[name])
            unsaved=nat('(R,C)=>C.durableCheats(R)');record('reproductive-swaps-await-save',saved=unsaved)
            assert unsaved[(names()['femaleCat']+'.pet')]['female']==1 and unsaved[(names()['femaleCat']+'.pet')]['pregnant'],unsaved
            assert unsaved[(names()['maleCat']+'.pet')]['female']==0,unsaved
            page.screenshot(path=str(ROOT/f'local/{prefix}.png'));dismiss(manager)
            saved=save(changed);record('reproductive-swaps-saved',saved=saved);verify_fields(changed,saved)
            close_game();page.close();page,errors,poll,tick=start(context,origin,runtime)
            ids=enter();fresh=record('reproductive-fresh-page')
            for name,p in fresh.items():
                empty(p)
                for key in ('female','ancestryFemale','guid','spayed','personality','children'):
                    assert p[key]==changed[name][key],(name,key,p,changed[name])
            reread=nat('(R,C)=>C.durableCheats(R)');record('reproductive-fresh-readback',saved=reread);verify_fields(fresh,reread)
            close_game();closed=page.evaluate('entryModule.applicationSession.snapshot().application')
            assert all(v==0 for v in closed['watchers'].values()) and closed['stack']=={'frames':0,'bytes':0},closed
            assert closed['audio']=={'interfaces':0,'comInitializations':0} and closed['mixers']==0,closed
            assert closed['graphics']['ownedBitmaps']==closed['graphics']['ownedBytes']==0,closed
            assert closed['windows']=={'classes':0,'windows':0},closed
            assert all(closed['messages'][k]==0 for k in ('windows','timers','queued')),closed
            assert not closed['messages']['faulted'] and not closed['messages']['scheduled'],closed
            assert closed['display']['windows']==closed['display']['leases']==0 and closed['input']['disposed'],closed
            for name,data in originals.items():assert pet_files_named('maleCat', 'femaleCat')[name].read_bytes()==data,'A built pet file changed'
            print(json.dumps({'stage':'cheat-reproductive-accepted','runtime':runtime,'closed':closed}),flush=True)
            return {'runtime':runtime,'evidence':evidence,'closed':closed}
        manager=open_pet_manager(page);choose(manager,'Pet',ids[(names()['femaleCat'])])
        choose(manager,'Need',3);manager.get_by_label('Need Value (0–100)',exact=True).fill('25');act(manager,'Set Need')
        trait=77 if before[(names()['femaleCat'])]['personality'][0]!=77 else 78
        choose(manager,'Personality Trait',0);manager.get_by_label('Trait Value (0–100)',exact=True).fill(str(trait));act(manager,'Set Trait')
        choose(manager,'Mini-Game',1);manager.get_by_label('Wins',exact=True).fill('2');manager.get_by_label('Games Played',exact=True).fill('5');act(manager,'Set Results')
        if not before[(names()['femaleCat'])]['certificate']:act(manager,'Award Certificate')
        pair(manager,'love');loved={n:live(n) for n in ((names()['maleCat']),(names()['femaleCat']))}
        for a,b in (((names()['femaleCat']),(names()['maleCat'])),((names()['maleCat']),(names()['femaleCat']))):
            row=next(r for r in loved[a]['affinities'] if r['guid']==loved[b]['guid'])
            assert row['temporary']==[2,4] and row['selected']==1,(a,row);assert loved[a]['needs'][:2]==[80,80],loved[a]
        assert 'now pregnant' in pair(manager,'make-pregnant')
        pregnant=live((names()['femaleCat']));assert pregnant['pregnant'] and 1<=pregnant['offspringCount']<=4,pregnant
        durable=nat('(R,C)=>C.durableCheats(R)');assert durable[(names()['femaleCat']+'.pet')]['pregnant'] and durable[(names()['femaleCat']+'.pet')]['conceptionTime']==pregnant['conceptionTime'],'Mate saves the mother itself'
        dismiss(manager);pregnancy=open_pregnancy(page,ids[names()['femaleCat']])
        choose(pregnancy,'Advance By',86400);pregnancy_action(pregnancy,'Speed Up Pregnancy');sped=live((names()['femaleCat']));assert sped['conceptionTime']==pregnant['conceptionTime']-86400,sped
        dismiss(pregnancy);manager=open_pet_manager(page);choose(manager,'Pet',ids[(names()['maleCat'])]);act(manager,'Spay / Neuter');assert live((names()['maleCat']))['spayed']==1
        changed={n:live(n) for n in ((names()['maleCat']),(names()['femaleCat']))};j=changed[(names()['femaleCat'])]
        assert j['needs'][3]==25 and j['personality'][0]==trait and j['games'][2:4]==[2,5] and j['certificate']==1,j
        page.screenshot(path=str(ROOT/f'local/cheat-options-{runtime}-pair.png'));dismiss(manager)
        save_petz(page);poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 2 pets in this browser\\.$/.test(e.textContent))")
        saved=nat('(R,C)=>C.durableCheats(R)')
        for name in ((names()['maleCat']),(names()['femaleCat'])):
            s=saved[name+'.pet'];c=changed[name]
            for key in ('needs','personality','games','certificate','spayed','pregnant','offspringCount','conceptionTime'):assert s[key]==c[key],(name,key,s[key],c[key])
            other=changed[(names()['femaleCat']) if name==(names()['maleCat']) else (names()['maleCat'])]['guid'];assert next(r for r in s['affinities'] if r['guid']==other)['temporary']==[2,4],(name,s['affinities'])
        result['saved']=saved;print(json.dumps({'stage':'cheat-pair-saved','runtime':runtime,'saved':saved}),flush=True)
        close_game();page.close();page,errors,poll,tick=start(context,origin,runtime)
        ids=enter();fresh={n:live(n) for n in ((names()['maleCat']),(names()['femaleCat']))}
        for name in ((names()['maleCat']),(names()['femaleCat'])):
            for key in ('needs','personality','games','certificate','spayed','pregnant','offspringCount','conceptionTime'):
                if key=='needs':continue  # the biorhythms keep running between the save and the fresh admission
                assert fresh[name][key]==changed[name][key],(name,key,fresh[name][key],changed[name][key])
        manager=open_pet_manager(page);choose(manager,'Pet',ids[(names()['maleCat'])]);act(manager,'Reverse Spay / Neuter (Cheat)');assert live((names()['maleCat']))['spayed']==0;dismiss(manager)
        save_petz(page);poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 2 pets in this browser\\.$/.test(e.textContent))")
        assert nat('(R,C)=>C.durableCheats(R)')[(names()['maleCat']+'.pet')]['spayed']==0
        # Birth with both cats already out in the Family Room
        # (petz/pets/bugs/original/litter-due-in-a-room-goes-to-an-empty-nursery.md): they play for 100 ticks, Finish
        # makes the litter due, and the resumed game takes the mother into the Nursery, where
        # her first update delivers the litter.
        debug('Resume');resumed=tick();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',resumed+100,timeout=300);debug('Pause')
        out=nat('(R,C)=>C.inspectCheats(R)');assert out['scene']=='Family Room' and {p['name'] for p in out['pets']}=={(names()['maleCat']),(names()['femaleCat'])} and live((names()['femaleCat']))['lifecycle']==0,out
        pregnancy=open_pregnancy(page,ids[names()['femaleCat']]);pregnancy_action(pregnancy,'Finish Current Pregnancy');dismiss(pregnancy);debug('Resume')
        count=fresh[(names()['femaleCat'])]['offspringCount']
        wait(("(R,C,G,n)=>{const s=C.inspectCheats(R),m=s.rows.find(p=>p.name==='"+names()['femaleCat']+"');return m&&!m.pregnant&&m.children===n&&s.scene==='Nursery'&&s.pets.some(p=>p.name==='"+names()['femaleCat']+"');}"),count,timeout=600)
        # Delivered in the Nursery, the birth certificate (0x863) follows the birth.
        page.locator('[role=dialog][data-native-dialog-id="188"]').wait_for(state='visible',timeout=120000);settle=time.monotonic()+10
        while time.monotonic()<settle:respond();page.wait_for_timeout(200)
        result['birth']=nat('(R,C)=>C.inspectCheats(R)');print(json.dumps({'stage':'cheat-pair-birth','runtime':runtime,'state':result['birth']}),flush=True)
        if grow:
            def reopen():
                p=context.new_page();errs=[];p.on('pageerror',lambda e:errs.append(getattr(e,'stack',None) or str(e)))
                p.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));p.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
                def p_poll(expression,arg=None,timeout=240):
                    until=time.monotonic()+timeout
                    while time.monotonic()<until:
                        s=p.evaluate(SNAPSHOT)
                        if s['error'] or errs:raise RuntimeError(s['error'] or '\n'.join(errs))
                        respond()
                        if p.evaluate(expression,arg):return
                        p.wait_for_timeout(50)
                    raise AssertionError('Timed out waiting for '+expression)
                return p,errs,p_poll,lambda:p.evaluate(SNAPSHOT)['tick']
            def save(ready):
                # The status line may still show an earlier save's text: wait for the durable files instead.
                save_petz(page);wait('(R,C)=>C.durableCheats(R).then(f=>'+ready+')',timeout=300)
                return nat('(R,C)=>C.durableCheats(R)')
            def stop():
                page.evaluate('()=>entryModule.applicationSession.stop()');poll('()=>entryModule.applicationSession.snapshot().application.loop.running===false');page.close()
            debug('Pause');kits=[r for r in native(page,CHEATS)['pets'] if r['dependent']]
            assert len(kits)==count and all(r['age']==0 and r['stage']=='Newborn' and r['mother']==(names()['femaleCat']) for r in kits),kits
            kit_names=[k['name'] for k in kits];manager=open_pet_manager(page)
            # Retake all pictures (CreateHeadShot 4d3620): the mother with her live newborn gets the
            # combined picture, and she is saved with her litter's pictures (4d9d20).
            act(manager,'Retake All Pictures');message=manager.locator('[role=status]').first.inner_text()
            assert f'Retook {count+1} pictures and saved 1 pet.' in message,message
            pictures={p['name']:p for p in native(page,LIVE)};navy=tuple(native(page,PALETTE4));assert navy==(0x80,0,0),navy
            check_picture(pictures[(names()['femaleCat'])]['dib'],navy,'retaken mother',paired=True)
            for n in kit_names:check_picture(pictures[n]['dib'],navy,'retaken newborn '+n)
            stored=native(page,STORED,(names()['femaleCat']+'.pet'));dib=tuple
            assert dib(stored['picture'])==dib(pictures[(names()['femaleCat'])]['dib']),'the saved mother holds the retaken picture'
            assert sorted(map(dib,stored['kids']))==sorted(dib(pictures[n]['dib']) for n in kit_names),'her file holds the retaken newborn pictures'
            print(json.dumps({'stage':'cheat-retake-pictures','runtime':runtime,'message':message}),flush=True)
            # Grow up one kitten to 12. The rest of its litter grows with it (a litter grows up
            # together), so the cheat runs the family's Case round trip at once: put away, the mother
            # out of the Case, her lifecycle step restoring her children (4d1590), and the Nursery
            # entry putting the grown kittens away, each saved on its own; 0x864 then shows the
            # Growing Up dialog 186.
            choose(manager,'Pet',kits[0]['id']);assert manager.get_by_role('button',name='Set Age',exact=True).is_disabled()
            choose(manager,'Grow Up To',12);act(manager,'Grow Up');message=manager.locator('[role=status]').first.inner_text()
            assert 'old enough to be independent (growth 12)' in message,message
            assert (names()['femaleCat']+"'s family went back into the Case") in message,message
            assert all(n in message for n in kit_names),message
            page.screenshot(path=str(ROOT/f'local/cheat-age-up/{runtime}-grow-up.png'));dismiss(manager)
            # Resumed, the game shows the Growing Up dialog 186 for notice 0x864 at once. It is modal (411770 opens it with
            # DialogBoxParamA over the game's window), so Debug Options lies under it and takes no input until it is
            # answered (interface/page-and-windows.md, "Port windows under the game's dialogs"): the dialog is answered
            # first (respond, also inside wait), then Debug Options is closed.
            debug_window=panel('debug');debug_window.get_by_role('button',name='Resume',exact=True).click();settled('debug')
            wait(("(R,C,G,kit_names)=>C.durableCheats(R).then(f=>f['"+names()['femaleCat']+".pet']?.children===0&&kit_names.every(n=>f[n+'.pet']?.dependent===0))"),kit_names,timeout=600)
            # The files are saved by the round trip itself.
            settle=time.monotonic()+180
            while (not grown_dialogs or debug_window.evaluate('e=>e.inert')) and time.monotonic()<settle:respond();page.wait_for_timeout(200)
            assert grown_dialogs,'the Growing Up dialog 186'
            dismiss(debug_window)
            assert not any(p['name'] in kit_names+[(names()['femaleCat'])] for p in nat('(R,C)=>C.inspectCheats(R)')['pets']),'the family is in the Case'
            files=nat('(R,C)=>C.durableCheats(R)')
            for n in kit_names:assert files[n+'.pet']['needs'][8]==12 and files[n+'.pet']['children']==0,files[n+'.pet']
            assert len({files[n+'.pet']['guid'] for n in kit_names})==len(kit_names),'every kitten has its own GUID'
            print(json.dumps({'stage':'cheat-grow-up-independent','runtime':runtime,'dialogs':grown_dialogs,'files':{k:{'bytes':v['bytes'],'dependent':v['dependent'],'age':v['needs'][8]} for k,v in files.items()}}),flush=True)
            def kitten_out():
                if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
                if not any(p['name']==kit_names[0] for p in nat('(R,C)=>C.inspectCheats(R)')['pets']):admit(kit_names[0])
                kit=live(kit_names[0]);assert kit['dependent']==0 and kit['needs'][8]==12 and kit['motherId']==-1,kit;return kit
            kit=kitten_out();again=save(f"f[{json.dumps(kit_names[0]+'.pet')}]?.dependent===0")[kit_names[0]+'.pet'];assert again['dependent']==0 and again['needs'][8]==12 and again['guid']==kit['guid'],again
            stop();page,errors,poll,tick=reopen();poll("()=>entryModule.applicationSession.snapshot().phase==='playing'",timeout=300)
            fresh_kit=kitten_out();assert fresh_kit['guid']==kit['guid'],fresh_kit
            result['grown']={'kittens':kit_names,'dialogs':grown_dialogs,'files':{k:v['bytes'] for k,v in files.items()},'kitten':fresh_kit['name']}
            print(json.dumps({'stage':'cheat-grow-up-accepted','runtime':runtime,'result':result['grown']}),flush=True)
        close_game()
        for name,data in originals.items():assert pet_files_named('maleCat', 'femaleCat')[name].read_bytes()==data,'A built pet file changed'
        print(json.dumps({'stage':'cheat-pair-accepted','runtime':runtime}),flush=True);return result
    except Exception:
        try:
            page.screenshot(path=str(ROOT/f'local/{prefix}-failure.png' if reproductive else ROOT/f'local/cheat-options-{runtime}-pair-failure.png'));print(json.dumps({'stage':'cheat-pair-failure','state':native(page,'(R,C)=>C.inspectCheats(R)',fixtures=PAIR_FIXTURE),'errors':errors}),flush=True)
        except Exception as error:print('Failure diagnostics: '+str(error),flush=True)
        raise
    finally:
        context.close()
        if provenance is not None:
            provenance['after']=source_hashes()
            provenance['changedFiles']=[p for p,h in provenance['before'].items() if provenance['after'].get(p)!=h]
            (ROOT/f'local/{prefix}-provenance.json').write_text(json.dumps(provenance,indent=2),encoding='utf-8')
            assert not provenance['changedFiles'],provenance['changedFiles']


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--part',choices=['all','pet','pair','grow','reproductive'],default='all');parser.add_argument('--evidence-tag');args=parser.parse_args()
    if args.evidence_tag and (args.part!='reproductive' or not args.evidence_tag.replace('-','').replace('_','').isalnum()):parser.error('--evidence-tag requires reproductive part and an alphanumeric tag')
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path.split('?')[0]!=PAIR_FIXTURE:return super().do_GET()
            body=(ROOT/'tests/petz/native-browser-cheat-fixture.js').read_bytes();self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:
                if args.part in ('all','pet'):run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
                if args.part in ('all','pair','grow','reproductive'):run_pair(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,grow=args.part=='grow',reproductive=args.part=='reproductive',evidence_tag=args.evidence_tag)
            finally:browser.close()
    finally:server.shutdown();server.server_close()


if __name__=='__main__':main()
