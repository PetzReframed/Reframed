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
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start, menu
from tests.check_browser_native_cleanup import CASE
from tests.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.fixture_pets import fixture_pet_path
from tests.native_application_context import native, application_worker
from tests.native_case_admission_browser import admit_native_case_pet
from tests.check_browser_native_pet_portrait import LIVE, STORED, PALETTE4, check_picture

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
    original_path=fixture_pet_path('Pouncer')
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
        apply(cheat,'Heal pet');healed=native(page,TRAITS);assert healed['traits'][3]==0,healed
        assert [v for i,v in enumerate(healed['traits']) if i!=3]==[v for i,v in enumerate(needs['traits']) if i!=3]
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


PAIR_FIXTURE='/tests/native-browser-cheat-fixture.js'


def run_pair(browser,origin,runtime,grow=False):
    """Both saved test cats: needs, personality, mini-game, certificate, spay,
    Love and Make pregnant through the panel; Save pets and a fresh page keep
    every value; Speed up and Finish, then the ordinary birth. With grow,
    Retake all pictures gives the mother the combined picture and saves it with
    the newborn pictures; Grow up takes every newborn to the Juvenile age, and
    the last one brings the family out again at once, so the game makes them
    independent (dialog 186, their own files, one GUID each); a kitten admitted
    from the Case keeps it after another Save pets and page."""
    originals={n:fixture_pet_path(n).read_bytes() for n in ('Pouncer','Jeep')}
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
                    if field.count() and field.is_enabled():field.fill(f'CheatKit{i+1}')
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
        def settled(kind='cheat'):
            poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'",kind,timeout=300)
            alert=page.locator(f'[data-browser-options="{kind}"] [role=alert]').inner_text();assert alert=='',alert
        def panel(kind='cheat'):
            menu(page,'^'+kind.title()+' Options');node=page.locator(f'[data-browser-options="{kind}"]');node.wait_for(state='visible',timeout=60000);settled(kind);return node
        def dismiss(node):node.get_by_role('button',name='Close',exact=True).click();node.wait_for(state='detached')
        def debug(label):
            node=panel('debug');node.get_by_role('button',name=label,exact=True).click();settled('debug');dismiss(node)
        def close_game():
            page.get_by_role('button',name='Close game',exact=True).click();alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000);alert.get_by_role('button',name='Yes',exact=True).click();poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=180)
            closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert not errors,errors
        def admit(name):
            take_out(name);wait('(R,C,G,name)=>C.inspectCheats(R).pets.some(p=>p.name===name)',name)
        def take_out(name):
            rows=nat('(R,C)=>C.inspectCheats(R)')['rows'];pet=next(r for r in rows if r['name']==name)
            slot=native(page,"""R=>{const{world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)throw Error('No empty Case slot');const b=heap.bytes(a,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""")
            page.mouse.move(slot['x'],slot['y']);page.mouse.down();pressed=tick();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',pressed+2);page.mouse.up()
            poll("()=>document.querySelector('[data-native-popup=true]')!==null");page.locator(f'[data-native-popup=true] [data-command-id="{pet["id"]}"]').click()
        def enter():
            if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
            admit('Pouncer');admit('Jeep');debug('Pause')
            state=native(page,CHEATS);assert {r['name'] for r in state['pets']}=={'Pouncer','Jeep'},state
            return {r['name']:r['id'] for r in state['pets']}
        def live(name):return next(p for p in nat('(R,C)=>C.inspectCheats(R)')['pets'] if p['name']==name)
        def act(node,label):node.get_by_role('button',name=label,exact=True).click();settled()
        def choose(node,label,value):node.get_by_label(label,exact=True).select_option(str(value))

        for name,data in originals.items():
            page.locator('input[type=file]').set_input_files({'name':name+'.pet','mimeType':'application/octet-stream','buffer':data})
            page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        close_game();page.close();page,errors,poll,tick=start(context,origin,runtime)
        ids=enter();cheat=panel();before={n:live(n) for n in ('Pouncer','Jeep')}
        assert before['Jeep']['female'] and not before['Pouncer']['female'] and not before['Jeep']['pregnant'],before
        choose(cheat,'Pet',ids['Jeep']);choose(cheat,'Partner',ids['Pouncer'])
        choose(cheat,'Need',3);cheat.get_by_label('Need value (0–100)',exact=True).fill('25');act(cheat,'Set need')
        trait=77 if before['Jeep']['personality'][0]!=77 else 78
        choose(cheat,'Personality trait',0);cheat.get_by_label('Trait value (0–100)',exact=True).fill(str(trait));act(cheat,'Set trait')
        choose(cheat,'Mini-game',1);cheat.get_by_label('Wins',exact=True).fill('2');cheat.get_by_label('Games played',exact=True).fill('5');act(cheat,'Set results')
        if not before['Jeep']['certificate']:act(cheat,'Award certificate')
        act(cheat,'Love');loved={n:live(n) for n in ('Pouncer','Jeep')}
        for a,b in (('Jeep','Pouncer'),('Pouncer','Jeep')):
            row=next(r for r in loved[a]['affinities'] if r['guid']==loved[b]['guid'])
            assert row['temporary']==[2,4] and row['selected']==1,(a,row);assert loved[a]['needs'][:2]==[80,80],loved[a]
        act(cheat,'Make pregnant');assert 'now pregnant' in cheat.locator('[role=status]').first.inner_text()
        pregnant=live('Jeep');assert pregnant['pregnant'] and 1<=pregnant['offspringCount']<=4,pregnant
        durable=nat('(R,C)=>C.durableCheats(R)');assert durable['Jeep.pet']['pregnant'] and durable['Jeep.pet']['conceptionTime']==pregnant['conceptionTime'],'Mate saves the mother itself'
        choose(cheat,'Advance by',86400);act(cheat,'Speed up pregnancy');sped=live('Jeep');assert sped['conceptionTime']==pregnant['conceptionTime']-86400,sped
        choose(cheat,'Pet',ids['Pouncer']);act(cheat,'Spay / neuter');assert live('Pouncer')['spayed']==1
        changed={n:live(n) for n in ('Pouncer','Jeep')};j=changed['Jeep']
        assert j['needs'][3]==25 and j['personality'][0]==trait and j['games'][2:4]==[2,5] and j['certificate']==1,j
        page.screenshot(path=str(ROOT/f'local/cheat-options-{runtime}-pair.png'));dismiss(cheat)
        page.get_by_role('button',name='Save pets',exact=True).click();poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 2 pets in this browser\\.$/.test(e.textContent))")
        saved=nat('(R,C)=>C.durableCheats(R)')
        for name in ('Pouncer','Jeep'):
            s=saved[name+'.pet'];c=changed[name]
            for key in ('needs','personality','games','certificate','spayed','pregnant','offspringCount','conceptionTime'):assert s[key]==c[key],(name,key,s[key],c[key])
            other=changed['Jeep' if name=='Pouncer' else 'Pouncer']['guid'];assert next(r for r in s['affinities'] if r['guid']==other)['temporary']==[2,4],(name,s['affinities'])
        result['saved']=saved;print(json.dumps({'stage':'cheat-pair-saved','runtime':runtime,'saved':saved}),flush=True)
        close_game();page.close();page,errors,poll,tick=start(context,origin,runtime)
        ids=enter();fresh={n:live(n) for n in ('Pouncer','Jeep')}
        for name in ('Pouncer','Jeep'):
            for key in ('needs','personality','games','certificate','spayed','pregnant','offspringCount','conceptionTime'):
                if key=='needs':continue  # the biorhythms keep running between the save and the fresh admission
                assert fresh[name][key]==changed[name][key],(name,key,fresh[name][key],changed[name][key])
        cheat=panel();choose(cheat,'Pet',ids['Pouncer']);act(cheat,'Reverse spay / neuter (cheat)');assert live('Pouncer')['spayed']==0;dismiss(cheat)
        page.get_by_role('button',name='Save pets',exact=True).click();poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 2 pets in this browser\\.$/.test(e.textContent))")
        assert nat('(R,C)=>C.durableCheats(R)')['Pouncer.pet']['spayed']==0
        # Birth with both cats already out in the Family Room (bug-fixes.md "A litter that
        # becomes due in the room goes to an empty Nursery"): they play for 100 ticks, Finish
        # makes the litter due, and the resumed game takes the mother into the Nursery, where
        # her first update delivers the litter.
        debug('Resume');resumed=tick();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',resumed+100,timeout=300);debug('Pause')
        out=nat('(R,C)=>C.inspectCheats(R)');assert out['scene']=='Family Room' and {p['name'] for p in out['pets']}=={'Pouncer','Jeep'} and live('Jeep')['lifecycle']==0,out
        cheat=panel();choose(cheat,'Pet',ids['Jeep']);act(cheat,'Finish current pregnancy');dismiss(cheat);debug('Resume')
        count=fresh['Jeep']['offspringCount']
        wait("(R,C,G,n)=>{const s=C.inspectCheats(R),m=s.rows.find(p=>p.name==='Jeep');return m&&!m.pregnant&&m.children===n&&s.scene==='Nursery'&&s.pets.some(p=>p.name==='Jeep');}",count,timeout=600)
        # Delivered in the Nursery, the birth certificate (0x863) follows the birth.
        page.locator('[role=dialog][data-native-dialog-id="188"]').wait_for(state='visible',timeout=120000);settle=time.monotonic()+10
        while time.monotonic()<settle:respond();page.wait_for_timeout(200)
        result['birth']=nat('(R,C)=>C.inspectCheats(R)');print(json.dumps({'stage':'cheat-pair-birth','runtime':runtime,'state':result['birth']}),flush=True)
        if grow:
            def reopen():
                p=context.new_page();errs=[];p.on('pageerror',lambda e:errs.append(getattr(e,'stack',None) or str(e)))
                p.goto(origin+('/?runtime=main' if runtime=='main' else '/'));p.evaluate("async()=>{window.entryModule=await import('/app.js');}")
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
                page.get_by_role('button',name='Save pets',exact=True).click();wait('(R,C)=>C.durableCheats(R).then(f=>'+ready+')',timeout=300)
                return nat('(R,C)=>C.durableCheats(R)')
            def stop():
                page.evaluate('()=>entryModule.applicationSession.stop()');poll('()=>entryModule.applicationSession.snapshot().application.loop.running===false');page.close()
            debug('Pause');kits=[r for r in native(page,CHEATS)['pets'] if r['dependent']]
            assert len(kits)==count and all(r['age']==0 and r['stage']=='Newborn' and r['mother']=='Jeep' for r in kits),kits
            names=[k['name'] for k in kits];cheat=panel()
            # Retake all pictures (CreateHeadShot 4d3620): the mother with her live newborn gets the
            # combined picture, and she is saved with her litter's pictures (4d9d20).
            act(cheat,'Retake all pictures');message=cheat.locator('[role=status]').first.inner_text()
            assert f'Retook {count+1} pictures and saved 1 pet.' in message,message
            pictures={p['name']:p for p in native(page,LIVE)};navy=tuple(native(page,PALETTE4));assert navy==(0x80,0,0),navy
            check_picture(pictures['Jeep']['dib'],navy,'retaken mother',paired=True)
            for n in names:check_picture(pictures[n]['dib'],navy,'retaken newborn '+n)
            stored=native(page,STORED,'Jeep.pet');dib=tuple
            assert dib(stored['picture'])==dib(pictures['Jeep']['dib']),'the saved mother holds the retaken picture'
            assert sorted(map(dib,stored['kids']))==sorted(dib(pictures[n]['dib']) for n in names),'her file holds the retaken newborn pictures'
            print(json.dumps({'stage':'cheat-retake-pictures','runtime':runtime,'message':message}),flush=True)
            # Grow up every kitten to 12. Once the whole litter is of age the cheat runs the
            # family's Case round trip at once: put away, the mother out of the Case, her lifecycle
            # step restoring her children (4d1590), and the Nursery entry putting the grown kittens
            # away, each saved on its own; 0x864 then shows the Growing Up dialog 186.
            for i,kit in enumerate(kits):
                choose(cheat,'Pet',kit['id']);assert cheat.get_by_role('button',name='Set age',exact=True).is_disabled()
                choose(cheat,'Grow up to',12);act(cheat,'Grow up');message=cheat.locator('[role=status]').first.inner_text()
                assert 'old enough to be independent (growth 12)' in message,message
                assert ("Jeep's family went back into the Case" in message)==(i==len(kits)-1),message
            page.screenshot(path=str(ROOT/f'local/cheat-age-up/{runtime}-grow-up.png'));dismiss(cheat)
            debug('Resume')
            wait("(R,C,G,names)=>C.durableCheats(R).then(f=>f['Jeep.pet']?.children===0&&names.every(n=>f[n+'.pet']?.dependent===0))",names,timeout=600)
            # The files are saved by the round trip itself; notice 0x864 shows dialog 186 once play resumes.
            settle=time.monotonic()+180
            while not grown_dialogs and time.monotonic()<settle:respond();page.wait_for_timeout(200)
            assert grown_dialogs,'the Growing Up dialog 186'
            assert not any(p['name'] in names+['Jeep'] for p in nat('(R,C)=>C.inspectCheats(R)')['pets']),'the family is in the Case'
            files=nat('(R,C)=>C.durableCheats(R)')
            for n in names:assert files[n+'.pet']['needs'][8]==12 and files[n+'.pet']['children']==0,files[n+'.pet']
            assert len({files[n+'.pet']['guid'] for n in names})==len(names),'every kitten has its own GUID'
            print(json.dumps({'stage':'cheat-grow-up-independent','runtime':runtime,'dialogs':grown_dialogs,'files':{k:{'bytes':v['bytes'],'dependent':v['dependent'],'age':v['needs'][8]} for k,v in files.items()}}),flush=True)
            def kitten_out():
                if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
                if not any(p['name']==names[0] for p in nat('(R,C)=>C.inspectCheats(R)')['pets']):admit(names[0])
                kit=live(names[0]);assert kit['dependent']==0 and kit['needs'][8]==12 and kit['motherId']==-1,kit;return kit
            kit=kitten_out();again=save(f"f[{json.dumps(names[0]+'.pet')}]?.dependent===0")[names[0]+'.pet'];assert again['dependent']==0 and again['needs'][8]==12 and again['guid']==kit['guid'],again
            stop();page,errors,poll,tick=reopen();poll("()=>entryModule.applicationSession.snapshot().phase==='playing'",timeout=300)
            fresh_kit=kitten_out();assert fresh_kit['guid']==kit['guid'],fresh_kit
            result['grown']={'kittens':names,'dialogs':grown_dialogs,'files':{k:v['bytes'] for k,v in files.items()},'kitten':fresh_kit['name']}
            print(json.dumps({'stage':'cheat-grow-up-accepted','runtime':runtime,'result':result['grown']}),flush=True)
        close_game()
        for name,data in originals.items():assert fixture_pet_path(name).read_bytes()==data,'Original installation file changed'
        print(json.dumps({'stage':'cheat-pair-accepted','runtime':runtime}),flush=True);return result
    except Exception:
        try:
            page.screenshot(path=str(ROOT/f'local/cheat-options-{runtime}-pair-failure.png'));print(json.dumps({'stage':'cheat-pair-failure','state':native(page,'(R,C)=>C.inspectCheats(R)',fixtures=PAIR_FIXTURE),'errors':errors}),flush=True)
        except Exception as error:print('Failure diagnostics: '+str(error),flush=True)
        raise
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--part',choices=['all','pet','pair','grow'],default='all');args=parser.parse_args()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path.split('?')[0]!=PAIR_FIXTURE:return super().do_GET()
            body=(ROOT/'tests/native-browser-cheat-fixture.js').read_bytes();self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:
                if args.part in ('all','pet'):run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
                if args.part in ('all','pair','grow'):run_pair(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,grow=args.part=='grow')
            finally:browser.close()
    finally:server.shutdown();server.server_close()


if __name__=='__main__':main()
