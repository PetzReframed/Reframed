"""Adoption Center end to end on the production page with empty browser storage.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. By default the check
presses Pick A Pet on a free slot (Sprite_Adpt 4dddc0), chooses Alley Cat from
the original breed menu (WM_COMMAND 3000+row -> 4ddfe0), presses Adopt Now
(command 4, 4de7a0), types a name containing a filtered '/' into the original
naming dialog 163 (40ea70/40ea10), accepts the pledge dialog 164 (40f4c0) and
declines any second pet. It then requires the Family Room, one registry row,
the adopted pet in a Case slot, and one durable Adopted Petz head that the
port's pet-file reader (web/petz/pet-save.js) reads as the named breed with a verified
appearance checksum.

--breed NAME picks another breed. --stray NAME instead steers the first
walk-in stray (4ddfe0 with a zero fourth argument) to that breed at the host
call boundary and adopts it without Pick A Pet. --clothed runs the five breeds
with clothing rows by Pick A Pet, then a Scottie stray, each in a fresh browser
context. Every case requires each worn clothing row bound to the pet's Ballz
(428b80), each flat row's balls masked and textured from the garment's texture
slots (4275a0), and the saved clothing descriptor slots to name exactly the
worn garments. Each breed's clothing rows sit under per-pet variation
directives, so an individual may be undressed; the output reports what each
case wore."""
import argparse, json, subprocess, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_adoption_menu import adoption_rows, choose_adoption
from tests.petz.native_application_context import native
from tests.petz.native_dialog_geometry import check_dialog_geometry
from tests.petz.built_pets import names

OWNER = 'Tester'
# Breeds whose LnZ carries clothing rows: four [Flat Clothing] sweaters and the
# Chinchilla Persian's [Add Clothing] bow.
CLOTHED = ('Bulldog', 'Chihuahua', 'Poodle', 'Scottie', 'Chinchilla Persian')
# Native expressions run where the Application runs (page or worker); R is its runtime.
WORLD = 'R.owners.world'
# Clothing rows of the slot pet's root LnZ (428b80 binds +c8; flat 4275a0 masks
# each part's ball and points its paint parent at the garment's textures).
CLOTHING = """async(R,C,G,slot)=>{
 const {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView,nativeLnzClothingPointerView}=await import('/petz/native-lnz-clothing-construction.js');
 const w=%s,p=w.global66aacc.execution['field'+(0x3cf0+slot*16).toString(16)],ballz=p.execution.field3080,root=ballz.fieldc.field184;
 const c=nativeLnzClothingAllocationView(root.field3218),k=createNativeLnzClothingConstruction(w),textures=nativeLnzClothingPointerView(ballz.field10dc),flat=[],added=[];
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 for(let i=0;i<c.field4;i++){const r=k.vectorEntry(c,0,'flat',i),balls=[];
  for(let j=0;j<r.fielde4;j++){const ball=k.vectorEntry(r,0xe0,'part',j).field0,t=root.field8dc[ball].field0;
   balls.push({ball,mask:c.field18[ball],garment:t>=r.fieldcc&&t<r.fieldcc+r.fieldd4,texture:textures[ball]!==null&&textures[ball]!==0});}
  flat.push({bound:r.fieldc8===ballz,textures:r.fieldd4,file:text(r.field8),balls});}
 for(let i=0;i<c.field10;i++){const r=k.vectorEntry(c,0xc,'added',i);added.push({bound:r.fieldc8===ballz,textures:r.fieldd4,file:text(r.field8)});}
 return{flat,added};}""" % WORLD


def inspect_with_editor(encoded):
    script = ("import * as p from './web/petz/pet-save.js';import fs from 'node:fs';"
              "const b=new Uint8Array(Buffer.from(fs.readFileSync(0,'utf8'),'base64')),h=p.inspectPetHeader(b),a=p.inspectPetAppearance(b);"
              # Saved clothing descriptors (4577a0 -> 4c7870): after the juvenile LnZ, its
              # terminator, sentinel and one DWORD, slots 1..17 of 0xc4 bytes each hold a
              # category DWORD and a 64-byte filename.
              "const j=a.appearance.juvenile,base=j.offset+j.byteLength+1+4+4,v=new DataView(b.buffer,b.byteOffset,b.length),clothing=[];"
              "for(let i=1;i<18;i++){const o=base+i*0xc4,f=b.subarray(o+4,o+68),n=f.indexOf(0),file=String.fromCharCode(...f.subarray(0,n<0?64:n));"
              "if(file)clothing.push({category:v.getInt32(o,true),file});}"
              "console.log(JSON.stringify({name:h.name,breedName:h.breedName,species:h.species,checksum:a.payloadChecksumVerified,clothing}));")
    editor = subprocess.run([str(Path('.venv/Lib/site-packages/playwright/driver/node.exe')), '--input-type=module', '-e', script],
                            input=encoded, text=True, capture_output=True)
    assert editor.returncode == 0, editor.stderr
    return json.loads(editor.stdout)


class StrayRace(Exception):
    """The walk-in strays were admitted before the steering hook was installed."""


def adopt(browser, origin, breed, stray, worker=False, after=None, random_name=False, screenshot=None, mostly_flealess=False, destination='Family Room'):
    """after(page, poll, tick, clothing), if given, runs in the Family Room once the adoption is
    saved, before the context closes; its result is reported as 'after'."""
    # The pet's name is the role 'adopted' (tests/petz/test-pets.js); it is typed with a '/' the edit filter drops.
    NAME = names()['adopted']; TYPED = NAME[:3] + '/' + NAME[3:]
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/petz/' if worker else '/petz/?runtime=main'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');window.savedPetChecks=await import('/tests/petz/native-application-persistence-fixture.js');}")
        snapshot = "()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null};}"

        def poll(expression, arg=None, timeout=240, interval=50, where='page'):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(snapshot)
                if state['error'] or errors:
                    raise RuntimeError(state['error'] or '\n'.join(errors))
                if (native(page, expression, arg) if where == 'native' else page.evaluate(expression, arg)):
                    return
                page.wait_for_timeout(interval)
            raise AssertionError('Timed out waiting for ' + expression)

        def tick():
            return page.evaluate(snapshot)['tick']

        if stray:
            # Admission (4f2be0) inserts a stray with a zero fourth argument; only
            # its breed row is replaced, before the first update can admit one.
            poll(f"R=>{{try{{return typeof {WORLD}.insertNativeAdoptionPet4ddfe0==='function';}}catch{{return false;}}}}", interval=5, where='native')
            native(page, f"""(R,C,G,breed)=>{{const w={WORLD},insert=w.insertNativeAdoptionPet4ddfe0,heap=R.owners.heap;G.steeredStray=null;
                w.insertNativeAdoptionPet4ddfe0=function(sprite,id,startup,picked,...rest){{
                 if(picked===0&&G.steeredStray===null){{const rows=w.global66a598,count=w.global66a59c;
                  for(let row=0;row<count;row++){{const b=heap.bytes(rows,row*0x430+0x330,0x100);if(String.fromCharCode(...b.subarray(0,b.indexOf(0)))===breed){{G.steeredStray={{from:id,to:3000+row}};id=3000+row;break;}}}}
                  if(G.steeredStray===null)throw Error('No installed breed '+breed);}}
                 const s=w.global66aacc.execution,before=[s.field3cf0,s.field3d00],result=insert.call(this,sprite,id,startup,picked,...rest);
                 if(G.steeredStray&&G.steeredStray.slot===undefined)G.steeredStray.slot=[s.field3cf0,s.field3d00].findIndex((p,i)=>p!==null&&p!==before[i]);
                 return result;}};}}""", stray)
            # Admission (world-admission-realization, 4ddfe0 with a zero fourth argument) can place
            # the strays before the hook is in; then no further stray arrives. Start again.
            if native(page, f"R=>{{const s={WORLD}.global66aacc?.execution;return !!s&&(s.field3cf0!==null||s.field3d00!==null);}}"):
                raise StrayRace()
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert native(page, f"R=>String.fromCharCode(...{WORLD}.global66a820.field32a.slice(0,15))") == 'Adoption Center'
        assert native(page, f"R=>{WORLD}.global66aa04") == 0

        def press(index):
            point = native(page, f"""(R,C,G,i)=>{{const {{world,heap,windows}}=R.owners,a=world.global66aacc,s=world.getShlGlobals(),b=heap.bytes(a,0x3c60+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(s.field540),r=c.getBoundingClientRect();return{{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight}};}}""", index)
            page.mouse.move(point['x'], point['y']); page.mouse.down()
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
            page.mouse.up()

        occupied = f"(R,C,G,i)=>{WORLD}.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]!==null"
        slots = f"R=>{{const s={WORLD}.global66aacc.execution;return[s.field3cf0,s.field3d00].map(p=>p?String.fromCharCode(...p.execution.field3696.slice(0,p.execution.field3696.indexOf(0))):null);}}"
        chosen = None
        if stray:
            poll("(R,C,G)=>G.steeredStray?.slot!==undefined", where='native')
            chosen = native(page, "(R,C,G)=>G.steeredStray.slot")
            assert chosen >= 0, 'Steered stray did not take a slot'
        else:
            chosen = native(page, f"R=>{{const s={WORLD}.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}}")
            assert chosen >= 0, 'No free Adoption Center slot for Pick A Pet'
            press(chosen)
            poll("()=>document.querySelector('[data-native-popup=true]')!==null")
            menu = adoption_rows(page)
            assert len(menu) == 31 and menu[0] == [0xef01, 'Random'] and menu[1] == [3000, 'Bulldog'] and [3015, 'Alley Cat'] in menu and 'Pig' not in [m[1] for m in menu], menu
            command = next(c for c, label in menu if label == breed)
            choose_adoption(page, command, mostly_flealess=mostly_flealess)
            poll(occupied, chosen, where='native')
            if breed == 'Alley Cat':
                genes = native(page, """(R,C,G,i)=>{
                    const {world,heap}=R.owners,pet=world.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)];
                    const genome=pet.execution.field4b64.field5bb88;
                    return [genome.field0,genome.fieldc].map(half=>{
                        const values=heap.pointerWords(half)[1].field4,bytes=heap.bytes(values,11*20+4,4);
                        return new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true);
                    });
                }""", chosen)
                assert genes[0] == genes[1] and (80 <= genes[0] <= 100 if mostly_flealess else genes[0] == 100), genes
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
        before = native(page, slots)
        clothing = native(page, CLOTHING, chosen)
        assert all(r['bound'] and r['balls'] and all(b['mask'] == 1 for b in r['balls']) for r in clothing['flat']), clothing
        assert all(r['bound'] for r in clothing['added']), clothing
        if clothing['flat']:
            assert any(b['garment'] and b['texture'] for r in clothing['flat'] for b in r['balls']), clothing
        if breed not in CLOTHED:
            assert clothing == {'flat': [], 'added': []}, clothing
        press(2)
        adopted, declined, dialogs, suggestions = None, [], [], []
        deadline = time.monotonic() + 120
        while time.monotonic() < deadline:
            state = page.evaluate(snapshot)
            if state['error'] or errors:
                raise RuntimeError(state['error'] or '\n'.join(errors))
            area_now = native(page, f"R=>{{const b={WORLD}.global66a820.field32a;return String.fromCharCode(...b.slice(0,b.indexOf(0)));}}")
            dialog = page.locator('[role=dialog][data-native-dialog-id]')
            if destination == 'Adoption Center':
                if adopted is not None and not dialog.count() and native(page, f"R=>{WORLD}.global66aa04") == 1 and native(page, slots) == [None, None]:
                    break
            elif area_now == destination:
                break
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                heading = page.locator('[role=dialog] [data-native-control-id="1108"]').last.text_content() if identity == '163' else ''
                if identity == '163' and adopted is None and heading.endswith(' ' + breed):
                    dialogs.append(heading); check_dialog_geometry(page, 163, placed_by_procedure=(1102,))
                    if random_name:
                        field = page.locator('[role=dialog] [data-native-control-id="1102"]').last
                        dice = page.get_by_role('button', name='Suggest a random name', exact=True)
                        initial = field.input_value()
                        assert native(page, f"R=>{WORLD}.global66aa04") == 0
                        dice.click()
                        poll("old=>document.querySelector('[data-native-dialog-id=\"163\"] [data-native-control-id=\"1102\"]').value!==old", initial)
                        suggestion = field.input_value()
                        assert suggestion and suggestion != initial
                        assert page.locator('[data-native-dialog-id="163"]').count() == 1
                        assert native(page, f"R=>{WORLD}.global66aa04") == 0, 'dice must not adopt'
                        suggestions.append(suggestion)
                        if screenshot: page.screenshot(path=str(screenshot))
                    for control, value in (('1102', TYPED), ('1103', OWNER)):
                        field = page.locator(f'[role=dialog] [data-native-control-id="{control}"]').last
                        field.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(value)
                    assert page.locator('[role=dialog] [data-native-control-id="1102"]').last.input_value() == NAME
                    page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                    page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000); check_dialog_geometry(page, 164)
                    room_select = page.locator('[role=dialog][data-native-dialog-id="164"] [data-adoption-destination-select]')
                    room_options = room_select.evaluate('s=>({value:s.value,options:[...s.options].map(o=>o.value)})')
                    assert room_options['value'] == 'Family Room' and destination in room_options['options'] and 'Adoption Center' in room_options['options'] and 'Nursery' not in room_options['options'], room_options
                    if destination != 'Family Room':
                        room_select.select_option(destination)
                    pledge = page.evaluate("()=>[...document.querySelectorAll('[role=dialog][data-native-dialog-id=\"164\"] [data-native-control-id]')].map(e=>e.textContent)")
                    assert any(f'I promise to give {NAME}, my' in line for line in pledge) and any(f'{NAME} the ' in line for line in pledge), pledge
                    page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
                    adopted = heading
                elif identity == '163':
                    declined.append(heading)
                    page.locator('[role=dialog] [data-native-control-id="2"]').last.click()
            page.wait_for_timeout(100)
        assert adopted is not None, 'Original naming dialog was not shown for ' + breed
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
        result = native(page, f"""R=>{{const w={WORLD},b=w.global66a820.field32a,rows=w.global66aa04,c=w.global66ab54?.execution,a=w.global66aacc?.execution,name=p=>p?String.fromCharCode(...p.execution.field3696.slice(0,p.execution.field3696.indexOf(0))):null;
            return{{area:String.fromCharCode(...b.slice(0,b.indexOf(0))),rows,caseSlots:c?[name(c.field3d98.fieldc),name(c.field3da8.fieldc)]:null,shelterSlots:a?[name(a.field3cf0),name(a.field3d00)]:null}};}}""")
        if destination == 'Adoption Center':
            assert result['area'] == 'Adoption Center' and result['rows'] == 1 and result['shelterSlots'] == [None, None], result
        else:
            assert result['area'] == destination and result['rows'] == 1 and NAME in (result['caseSlots'] or []), result
        assert page.evaluate("()=>localStorage.getItem('petz-port.adoption-room')") == (None if destination == 'Family Room' else destination)
        heads = page.evaluate("async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).map(f=>{let s='';for(const b of f.bytes)s+=String.fromCharCode(b);return{name:f.name,size:f.bytes.length,encoded:btoa(s)};});}finally{store.close();}}")
        assert [h['name'] for h in heads] == [NAME + '.pet'], [h['name'] for h in heads]
        editor = inspect_with_editor(heads[0]['encoded'])
        assert editor['name'] == NAME and editor['breedName'] == breed and editor['checksum'] is True, editor
        # The saved descriptor slots name exactly the worn garments.
        assert sorted(s['file'] for s in editor['clothing']) == sorted(r['file'] for r in clothing['flat'] + clothing['added']), (editor, clothing)
        assert not errors, errors
        later = after(page, poll, tick, clothing) if after else None
        return {'after': later, 'breed': breed, 'stray': stray is not None, 'steered': native(page, "(R,C,G)=>G.steeredStray??null"),
                'slotsBeforeAdoptNow': before, 'clothing': {'flat': [{'file': r['file'], 'textures': r['textures'], 'balls': len(r['balls'])} for r in clothing['flat']],
                             'added': [r['file'] for r in clothing['added']]},
                'nameSuggestions': suggestions, 'namingHeadings': dialogs, 'declined': declined, 'result': result,
                'durableHead': {'name': heads[0]['name'], 'bytes': heads[0]['size']}, 'editor': editor, 'tick': tick()}
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--breed', default='Alley Cat', help='breed chosen with Pick A Pet')
    group.add_argument('--mostly-flealess', action='store_true', help='choose the Mostly Flealess Alley Cat')
    group.add_argument('--stray', help='breed of the steered walk-in stray to adopt')
    group.add_argument('--clothed', action='store_true', help='the five clothed breeds, then a clothed stray')
    parser.add_argument('--worker', action='store_true', help='the default worker runtime instead of ?runtime=main')
    parser.add_argument('--random-name', action='store_true', help='click the adoption dice before testing manual name editing')
    parser.add_argument('--destination', default='Family Room', help='destination room chosen on the Adoption Pledge certificate')
    args = parser.parse_args()
    cases = ([(b, None) for b in CLOTHED] + [('Scottie', 'Scottie')] if args.clothed
             else [(args.stray, args.stray)] if args.stray else [(args.breed, None)])
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for breed, stray in cases:
                    for attempt in range(4):
                        try:
                            print(json.dumps(adopt(browser, origin, breed, stray, args.worker, random_name=args.random_name, mostly_flealess=args.mostly_flealess, destination=args.destination)), flush=True); break
                        except StrayRace:
                            if attempt == 3: raise
                            print(json.dumps({'breed': breed, 'strayRace': attempt + 1}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
