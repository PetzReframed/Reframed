"""Adoptable pigs and bunnies (port switch PETZ_PIGS_BUNNIES) on the production page.

An isolated profile on this check's own free-port server, with the switch on:
the breed catalog (4bbb70) holds Pig.pig from \\Resource\\Pigz and Bunny.bunny
from \\Resource\\Bunnyz and no Dogz\\Pig.dog or Catz\\Bunny.cat; Pick A Pet
(4dddc0) lists all 32 breeds; a female and a male of the breed are picked into
the two slots and adopted with Adopt Now (4de7a0), arriving able to breed. The
Cheat Options then grow both to adults; the cheat service's Love and Make
pregnant (the window has no button for them) run the courtship writes and the
original PetSprite::Mate (57f1b0, with the same-breed rule). The Breed tool's Finish Current
Pregnancy and the ordinary birth deliver the litter in the Nursery. Every
newborn is of the parents' breed (its descriptor from 4c8260), the Cheat
Options name its stage with the Petz 4 word, and Save pets keeps the litter in
the mother's file. --breed Pig (default) or Bunny; --natural also tries the
natural Mate first (a pig with a dog never qualifies: the unit tests pin that).
Make pregnant asks for a litter of --litter kits (the action's litter
size, default 3). The last step grows the first kit up, and the rest of its
litter grows with it (a litter grows up together), so the family's restoration
empties the Nursery as the original does when a litter comes of age
(petz/original-game/quirks.md, "When a litter comes of age the family leaves the
Nursery"): the check then expects the Growing Up notice and neither the kits
nor their mother left out.
"""
from tests.petz.native_manual_save import save_petz
import argparse
import json
import subprocess
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, open_pregnancy, pregnancy_action
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.native_application_context import native, pair_cheat
from tests.petz.built_pets import names, newborn_names

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'pig-bunny' / 'browser'
FIXTURE = '/tests/petz/native-browser-cheat-fixture.js'
RUNTIME = ['worker']
WORLD = 'R.owners.world'
def pair_names(breed):
    """The names the adopted pair is given, female then male: the test pig pair's or bunny pair's (tests/petz/test-pets.js)."""
    roles = {'Pig': ('sow', 'boar'), 'Bunny': ('doe', 'buck')}[breed]
    return tuple(names()[role] for role in roles)
STAGE = {'Pig': 'Piglet', 'Bunny': 'Baby-Bunny'}
CATALOG = f"""R=>{{const w={WORLD},h=R.owners.heap,t=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),word=o=>new DataView(h.bytes(w.global66a598,o,4).buffer,h.bytes(w.global66a598,o,4).byteOffset,4).getUint32(0,true);
 return Array.from({{length:w.global66a59c}},(_,i)=>({{name:t(h.bytes(w.global66a598,i*0x430+0x330,256)),path:t(h.bytes(w.global66a598,i*0x430+0x202,260)),type:word(i*0x430+0x310),flags:word(i*0x430+0x314)}}));}}"""
SLOTS = f"""R=>{{const s={WORLD}.global66aacc.execution;return[s.field3cf0,s.field3d00].map(p=>p?{{breed:(b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))))(R.owners.heap.bytes(p,0x3694+0x330,256)),female:p.execution.field4b64.flag5bbb0,spayed:p.execution.field4b64.flag5bbb1}}:null);}}"""
# Chromosome 2 (the LnZ genes 4c8260 reads; 4bed10 builds them only for cats and dogs) of every roster pet.
GENES = """async R=>{const {world,heap}=R.owners,{nativeGenomeValues}=await import('/petz/native-genome-startup.js'),reg=world.getNativePetRegistry(),t=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 return reg.descriptorRows().slice(0,world.global66aa04).map((r,i)=>{const info=reg.infoRows()[i].fieldc;try{const g=info.field5bb88,half=heap.pointerWords(g.field0),vals=nativeGenomeValues(half[2].field4);return{name:t(r.field2),female:info.flag5bbb0,neutered:info.flag5bbb1,genes:Array.from({length:Math.min(vals.length,25)},(_,k)=>vals[k].field4)};}catch(e){return{name:t(r.field2),female:info.flag5bbb0,neutered:info.flag5bbb1,error:String(e)};}});}"""
# Breed name (LoadInfo +2) and stage of every live pet; the litter's mother id (+4902).
LIVE = f"""async R=>{{const {{isNativeBreedVtable}}=await import('/petz/native-breed-startup-values.js'),{{world,heap,manager}}=R.owners,t=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));return manager.actors.slice(0,manager.actorCount).filter(a=>a&&isNativeBreedVtable(a.execution?.field0)&&!(a.execution.field39a8&0x200)&&a.execution.field4b64).map(a=>({{id:a.execution.field3694&65535,name:t(a.execution.field4b64.field5bbb4.field8),breed:t(heap.bytes(a,0x3694+0x330,0x100)),path:t(heap.bytes(a,0x3694+0x202,260)),dependent:a.execution.field4b64.flag5bbb2,female:a.execution.field4b64.flag5bbb0,spayed:a.execution.field4b64.flag5bbb1,mother:(a.execution.field4902<<16)>>16}}));}}"""


def press_adoption(page, poll, tick, index):
    point = native(page, f"""(R,C,G,i)=>{{const {{world,heap,windows}}=R.owners,a=world.global66aacc,s=world.getShlGlobals(),b=heap.bytes(a,0x3c60+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(s.field540),r=c.getBoundingClientRect();return{{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight}};}}""", index)
    page.mouse.move(point['x'], point['y']); page.mouse.down()
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
    page.mouse.up()


def adopt_one(browser, origin, breed, taken):
    """A fresh profile: Pick A Pet in the free slot (the other holds a stray), Adopt Now for
    the picked pet only (the stray's naming dialog is cancelled), Save pets; its file.
    None when the picked pet's sex is already taken."""
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    page = None
    try:
        page, errors, poll, tick = start(context, origin, RUNTIME[0])
        assert native(page, AREA) == 'Adoption Center'
        catalog = native(page, CATALOG); special = [r for r in catalog if r['flags'] & 8]
        paths = [r['path'].lower() for r in catalog]
        assert len(catalog) == 32 and any(p.endswith('\\pigz\\pig.pig') for p in paths) and any(p.endswith('\\bunnyz\\bunny.bunny') for p in paths), special
        assert not any(p.endswith('\\dogz\\pig.dog') or p.endswith('\\catz\\bunny.cat') for p in paths), paths
        types = {r['name']: r['type'] for r in catalog}; assert types['Pig'] == 1 and types['Bunny'] == 0, types
        free = native(page, f"R=>{{const s={WORLD}.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}}")
        assert free >= 0, 'No free Adoption Center slot'
        press_adoption(page, poll, tick, free); poll("()=>document.querySelector('[data-native-popup=true]')!==null")
        rows = page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent])")
        assert len(rows) == 33 and rows[0] == [0xef01, 'Random'] and {'Pig', 'Bunny'} <= {r[1] for r in rows[1:]}, rows
        command = next(c for c, label in rows if label == breed)
        page.locator(f'[data-native-popup="true"] [data-command-id="{command}"]').click()
        until = time.monotonic() + 120
        while time.monotonic() < until and not native(page, SLOTS)[free]: page.wait_for_timeout(200)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 30)
        slot = native(page, SLOTS)[free]; assert slot and slot['breed'] == breed, slot
        name = pair_names(breed)[0 if slot['female'] else 1]
        if name in taken: return None
        press_adoption(page, poll, tick, 2)
        deadline = time.monotonic() + 180; adopted = False
        while time.monotonic() < deadline:
            if errors: raise RuntimeError('\n'.join(errors))
            if native(page, AREA) == 'Family Room': break
            dialog = page.locator('[role=dialog][data-native-dialog-id]')
            if dialog.count():
                node = dialog.last; identity = node.get_attribute('data-native-dialog-id')
                if identity == '163' and not node.get_attribute('data-pig-answered'):
                    node.evaluate("e=>e.setAttribute('data-pig-answered','1')")
                    heading = page.locator('[role=dialog] [data-native-control-id="1108"]').last.text_content()
                    if heading.endswith(' ' + breed) and not adopted:
                        for control, value in (('1102', name), ('1103', 'Tester')):
                            field = page.locator(f'[role=dialog] [data-native-control-id="{control}"]').last
                            field.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(value)
                        page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                        page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                        page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click(); adopted = True
                    else:
                        page.locator('[role=dialog] [data-native-control-id="2"]').last.click()
            page.wait_for_timeout(100)
        assert adopted and native(page, AREA) == 'Family Room', native(page, AREA)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
        live = [p for p in native(page, LIVE) if p['name'] == name]
        assert len(live) == 1 and live[0]['breed'] == breed and live[0]['spayed'] == 0, live
        assert live[0]['path'].lower().endswith('\\pigz\\pig.pig' if breed == 'Pig' else '\\bunnyz\\bunny.bunny'), live
        genes = [g for g in native(page, GENES) if g['name'] == name]; print(json.dumps({'stage': 'genes', 'genes': genes}), flush=True)
        save_petz(page)
        poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved \\d+ pets? in this browser\\.$/.test(e.textContent))", timeout=300)
        files = page.evaluate("async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).map(f=>({name:f.name,bytes:Array.from(f.bytes)}));}finally{store.close();}}")
        mine = next(f for f in files if f['name'] == name + '.pet')
        assert not errors, errors
        print(json.dumps({'stage': 'adopted', 'name': name, 'female': slot['female'], 'bytes': len(mine['bytes']), 'special': special}), flush=True)
        return {'name': name, 'female': slot['female'], 'bytes': bytes(mine['bytes'])}
    except Exception:
        if page:
            try: page.screenshot(path=str(OUT / f'{breed.lower()}-adopt-failure.png'))
            except Exception: pass
        raise
    finally:
        context.close()


def run(browser, origin, breed, natural, reuse=False, litter=3):
    OUT.mkdir(parents=True, exist_ok=True)
    pets = {}
    cache = OUT / 'pets'; cache.mkdir(parents=True, exist_ok=True)
    attempt = 0
    for name in pair_names(breed):
        if reuse and (cache / f'{name}.pet').is_file(): pets[name] = {'name': name, 'bytes': (cache / f'{name}.pet').read_bytes()}
    for attempt in range(10):
        if len(pets) == 2: break
        pet = adopt_one(browser, origin, breed, pets)
        if pet: pets[pet['name']] = pet; (cache / f"{pet['name']}.pet").write_bytes(pet['bytes'])
    assert len(pets) == 2, list(pets)
    out = {'breed': breed, 'adoptions': attempt}
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    page = None
    try:
        page, errors, poll, tick = start(context, origin, RUNTIME[0])
        for pet in pets.values():
            page.locator('input[type=file]').set_input_files({'name': pet['name'] + '.pet', 'mimeType': 'application/octet-stream', 'buffer': pet['bytes']})
            page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        page.evaluate('()=>entryModule.applicationSession.stop()'); poll('()=>entryModule.applicationSession.snapshot().application.loop.running===false'); page.close()
        page, errors, poll, tick = start(context, origin, RUNTIME[0])
        nat = lambda expression, arg=None: native(page, expression, arg, fixtures=FIXTURE)
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        def take_out(name):
            if any(p['name'] == name for p in nat('(R,C)=>C.inspectCheats(R)')['pets']): return
            rows = nat('(R,C)=>C.inspectCheats(R)')['rows']; pet = next(r for r in rows if r['name'] == name)
            slot = native(page, """R=>{const{world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)throw Error('No empty Case slot');const b=heap.bytes(a,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""")
            page.mouse.move(slot['x'], slot['y']); page.mouse.down(); pressed = tick(); poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', pressed + 2); page.mouse.up()
            poll("()=>document.querySelector('[data-native-popup=true]')!==null"); page.locator(f'[data-native-popup=true] [data-command-id="{pet["id"]}"]').click()
            until = time.monotonic() + 240
            while time.monotonic() < until:
                if errors: raise RuntimeError('\n'.join(errors))
                if any(p['name'] == name for p in nat('(R,C)=>C.inspectCheats(R)')['pets']): return
                page.wait_for_timeout(200)
            raise AssertionError('not admitted: ' + name)
        named = list(pets)
        for n in named: take_out(n)
        live = native(page, LIVE); out['live'] = live
        assert all(any(p['name'] == n and p['breed'] == breed and p['spayed'] == 0 for p in live) for n in named), live

        # Use Cheat Options for growth and the Breed tool to make the litter due.
        def settled():
            poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'", timeout=300)
            alert = page.locator('[data-browser-options="cheat"] [role=alert]').inner_text(); assert alert == '', alert
        def panel():
            menu(page, '^Cheat Options'); node = page.locator('[data-browser-options="cheat"]'); node.wait_for(state='visible', timeout=60000); settled(); return node
        def dismiss(node): node.get_by_role('button', name='Close window', exact=True).click(); node.wait_for(state='detached')
        def act(node, label): node.get_by_role('button', name=label, exact=True).click(); settled()
        def choose(node, label, value): node.get_by_label(label, exact=True).select_option(str(value))
        def debug(label, answer=None):
            menu(page, '^Debug Options'); node = page.locator('[data-browser-options="debug"]'); node.wait_for(state='visible', timeout=60000)
            node.get_by_role('button', name=label, exact=True).click()
            poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'", timeout=300)
            # Resumed, the game may open a modal dialog at once (the litter's, 188). It comes above this panel, which takes
            # no input until the dialog is answered (web/petz/browser-port-window-stacking.js), so answer() answers it first
            # and the panel is closed after.
            until = time.monotonic() + 120
            while node.count():
                assert time.monotonic() < until, ('Debug Options did not close', label)
                if answer and page.locator('[role=dialog][data-native-dialog-id]').count():
                    answer(); page.wait_for_timeout(200); continue
                try: node.get_by_role('button', name='Close window', exact=True).click(timeout=5000); node.wait_for(state='detached', timeout=5000)
                except PlaywrightTimeout: pass
        def cheats(): return native(page, 'R=>R.cheatOptions.snapshot()')
        debug('Pause')
        state = cheats(); ids = {p['name']: p['id'] for p in state['pets']}
        rows = {p['name']: p for p in state['pets']}
        assert all(rows[n]['species'] == breed.lower() for n in named), state['pets']
        mother = next(n for n in named if rows[n]['female']); father = next(n for n in named if not rows[n]['female'])
        cheat = panel()
        for n in named:
            choose(cheat, 'Pet', ids[n]); choose(cheat, 'Grow Up To', 30); act(cheat, 'Grow Up')
        # Love and Make pregnant have no button in the window; the cheat service takes them (pair_cheat) while the
        # window is open, and Refresh shows the window what changed.
        choose(cheat, 'Pet', ids[mother]); assert 'in love' in pair_cheat(page, 'love', ids[mother], ids[father]); act(cheat, 'Refresh')
        conceived = None
        if natural: dismiss(cheat)
        if natural:
            # The natural GoalMate (543020) / Plan52 / State72 path, whose banner names the litter.
            debug('Resume'); start_tick = tick(); until = time.monotonic() + 900
            while time.monotonic() < until:
                if errors: raise RuntimeError('\n'.join(errors))
                # A pet may walk off-screen for a while (it leaves the room's actors and
                # comes back); the roster row keeps her pregnancy either way.
                pregnant = next(r for r in nat('(R,C)=>C.inspectCheats(R)')['rows'] if r['name'] == mother)['pregnant']
                if pregnant:
                    conceived = native(page, f"R=>{{const h={WORLD}.global66ac48;if(!h?.execution)return null;const b=R.owners.heap.bytes(h,0x3e80,64);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));}}")
                    break
                page.wait_for_timeout(2000)
            while pregnant and time.monotonic() < until + 600 and not any(p['name'] == mother for p in cheats()['pets']):
                if errors: raise RuntimeError(chr(10).join(errors))
                page.wait_for_timeout(2000)
            out['natural'] = {'ticks': tick() - start_tick, 'conceived': bool(conceived is not None or pregnant), 'label': conceived}
            debug('Pause')
            print(json.dumps({'stage': 'natural', **out['natural']}), flush=True)
        # Make pregnant runs its durable save in the same panel session as Love (as
        # tests/petz/check_browser_cheat_options.py does): reopening the panel while paused
        # leaves the debug pause holding the message adapter.
        if natural: cheat = panel()
        if not next(p for p in cheats()['pets'] if p['name'] == mother).get('pregnant'):
            choose(cheat, 'Pet', ids[mother]); message = pair_cheat(page, 'make-pregnant', ids[mother], ids[father], litter); act(cheat, 'Refresh')
            assert 'now pregnant' in message, message
        count = next(p for p in nat('(R,C)=>C.inspectCheats(R)')['pets'] if p['name'] == mother)['offspringCount']
        dismiss(cheat)
        pregnancy = open_pregnancy(page, ids[mother])
        pregnancy_action(pregnancy, 'Finish Current Pregnancy'); dismiss(pregnancy)
        answered = []
        def respond():
            nodes = page.locator('[role=dialog][data-native-dialog-id]')
            if not nodes.count(): return
            node = nodes.last; identity = node.get_attribute('data-native-dialog-id')
            if node.get_attribute('data-pig-answered'): return
            node.evaluate("e=>e.setAttribute('data-pig-answered','1')")
            if identity == '188':
                answered.append(identity)
                for i, key in enumerate(('1197', '1393', '1394', '1395')):
                    field = node.locator(f'[data-native-control-id="{key}"]')
                    if field.count() and field.is_enabled(): field.fill(newborn_names()[i])
                node.locator('[data-native-control-id="1198"]').fill(f'{breed}Family'); node.locator('[data-native-control-id="1"]').click()
            elif identity in ('2006', '2007'):
                for key in ('10001', '10002'):
                    button = node.locator(f'[data-native-control-id="{key}"]')
                    if button.count() and button.is_enabled(): button.click(); return
            else: raise AssertionError({'unexpected dialog': identity, 'text': node.inner_text()})
        debug('Resume', answer=respond)
        until = time.monotonic() + 900
        while time.monotonic() < until:
            if errors: raise RuntimeError('\n'.join(errors))
            failed = page.evaluate("()=>{const e=entryModule.applicationSession.snapshot().error;return e?String(e.stack??e.message??e):null}")
            if failed: raise RuntimeError(failed)
            respond()
            s = nat('(R,C)=>C.inspectCheats(R)')
            m = next((r for r in s['rows'] if r['name'] == mother), None)
            if m and not m['pregnant'] and m['children'] == count and s['scene'] == 'Nursery': break
            page.wait_for_timeout(500)
        else: raise AssertionError({'birth timeout': nat('(R,C)=>C.inspectCheats(R)')})
        # The litter's naming dialog (188) may already have been answered inside the wait above.
        if not answered: page.locator('[role=dialog][data-native-dialog-id="188"]').wait_for(state='visible', timeout=120000)
        settle = time.monotonic() + 10
        while time.monotonic() < settle: respond(); page.wait_for_timeout(200)
        debug('Pause')
        kits = [p for p in native(page, LIVE) if p['dependent']]
        out['litter'] = kits
        assert len(kits) == count and all(k['breed'] == breed for k in kits), kits
        stages = {p['name']: p for p in cheats()['pets']}
        assert all(stages[k['name']]['stage'] == 'Newborn' and [g['stage'] for g in stages[k['name']]['growUp']][:2] == ['Infant', STAGE[breed]] for k in kits), stages
        page.screenshot(path=str(OUT / f'{breed.lower()}-litter.png'))
        save_petz(page)
        poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved \\d+ pets? in this browser\\.$/.test(e.textContent))", timeout=300)
        durable = nat('(R,C)=>C.durableCheats(R)')
        out['durable'] = {k: {'children': v['children'], 'pregnant': v['pregnant'], 'spayed': v['spayed']} for k, v in durable.items()}
        assert durable[mother + '.pet']['children'] == count, out['durable']
        # Restart: the registry rebuilds each saved kit's path (4c9140) from the mother's file,
        # and taking the mother out restores her litter (4d1590) through that path.
        page.evaluate('()=>entryModule.applicationSession.stop()'); poll('()=>entryModule.applicationSession.snapshot().application.loop.running===false'); page.close()
        page, errors, poll, tick = start(context, origin, RUNTIME[0])
        # A mother who was out returns with the restart, and her litter takes the game to the Nursery.
        if not any(p['name'] == mother for p in nat('(R,C)=>C.inspectCheats(R)')['pets']):
            if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            take_out(mother)
        until = time.monotonic() + 240
        while time.monotonic() < until:
            if errors: raise RuntimeError('\n'.join(errors))
            failed = page.evaluate("()=>{const e=entryModule.applicationSession.snapshot().error;return e?String(e.stack??e.message??e):null}")
            if failed: raise RuntimeError(failed)
            if sum(p['dependent'] for p in native(page, LIVE)) == count: break
            page.wait_for_timeout(500)
        else: raise AssertionError({'litter not restored': native(page, LIVE)})
        debug('Pause')
        # Grow-up: a dependent kit, and the rest of its litter with it, grows to its young stage ([Little one]); the
        # whole litter of age, the family's Case round trip follows at once.
        kit = kits[0]['name']; cheat = panel()
        choose(cheat, 'Pet', next(p['id'] for p in cheats()['pets'] if p['name'] == kit)); choose(cheat, 'Grow Up To', 12); act(cheat, 'Grow Up'); dismiss(cheat)
        def notice():
            # The kit can now leave the Nursery: the "Growing Up" notice, answered with OK.
            node = page.locator('[role=dialog][data-native-dialog-id]')
            if node.count():
                out['grownNotice'] = node.last.inner_text().strip(); node.last.locator('[data-native-control-id="1"]').click()
        settle = time.monotonic() + 3
        while time.monotonic() < settle: notice(); page.wait_for_timeout(200)
        debug('Resume', answer=notice); settle = time.monotonic() + 10
        while time.monotonic() < settle: notice(); page.wait_for_timeout(200)
        debug('Pause')
        live = cheats()['pets']; out['grown'] = next((p['stage'] for p in live if p['name'] == kit), None)
        assert out['grown'] is None and not any(p['name'] in [mother] + [k['name'] for k in kits] for p in live) and out.get('grownNotice'), {'whole litter grown': out.get('grownNotice'), 'live': [p['name'] for p in live]}
        page.screenshot(path=str(OUT / f'{breed.lower()}-grown.png'))
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors
        print(json.dumps({'stage': 'accepted', **{k: out[k] for k in ('breed', 'adoptions', 'litter', 'durable', 'grown') if k in out}, 'grownNotice': out.get('grownNotice'), 'natural': out.get('natural')}), flush=True)
        return out
    except Exception:
        if page:
            try: page.screenshot(path=str(OUT / f'{breed.lower()}-failure.png'))
            except Exception: pass
            try: print('ERROR REPORT', page.evaluate("()=>[...document.querySelectorAll('textarea')].map(e=>e.value).filter(Boolean).join(String.fromCharCode(10))"), flush=True)
            except Exception: pass
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--breed', choices=['Pig', 'Bunny'], default='Pig')
    parser.add_argument('--natural', action='store_true', help='let the pair mate naturally first (up to 15 minutes)')
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--reuse', action='store_true', help='reuse pets adopted by an earlier run (local/pig-bunny/browser/pets)')
    parser.add_argument('--litter', type=int, choices=[1, 2, 3, 4], default=3, help='litter size for Make pregnant (Cheat Options)')
    parser.add_argument('--serve-head', action='append', default=[], help='serve the committed web/NAME instead of the working copy')
    args = parser.parse_args()
    RUNTIME[0] = args.runtime
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'pigsBunnies': True})

    class Handler(base):
        def log_message(self, *args): pass
        def do_GET(self):
            path = self.path.split('?')[0]
            if path != FIXTURE and path.lstrip('/') not in args.serve_head: return super().do_GET()
            # --serve-head NAME: the committed web/NAME, while another change to it is in progress.
            body = (ROOT / 'tests/petz/native-browser-cheat-fixture.js').read_bytes() if path == FIXTURE else subprocess.run(['git', 'show', 'HEAD:web/' + path.lstrip('/')], cwd=ROOT, capture_output=True, check=True).stdout
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript; charset=utf-8'); self.send_header('Content-Length', str(len(body))); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(body)
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.breed, args.natural, args.reuse, args.litter)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
