"""Go To travel between scenes on the production page, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. The check presses
the Adoption Center's Go To button (Sprite_Adpt 4dd770 -> Oberon::PickArea
4cec20), requires the original Go To popup (menu 122 rebuilt by 408db0, row
states from 409a20, presented through 405b70's TrackPopupMenu) with the
current scene disabled and Desktop omitted and the world
update held by Shell +554, and chooses
Family Room (WM_COMMAND 0x2b5c+n -> 4046b0 -> SetAreaByMenuText 409900 ->
4ceb10). In the Family Room it presses the Case's Go To button (Sprite_Case
4e17a0 button 3) and returns to the Adoption Center through the fixed
"Adoption Center" row (command 11000). The page runs in its default worker
runtime; native state is read where the Application runs (native(page, ...)).
--runtime main pins the main-thread runtime instead.

--with-pet imports a male cat built for the run (tests/petz/built_pets.py, under
--out), starts through the original Intro, admits the cat from the Case into the
Family Room with real input, then travels to the Adoption Center and back,
reporting where the cat is hosted after each move."""
import argparse, json, struct, threading, time
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from server.petz.import_assets import ASSET_ROOT, load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, wait_native, goto_row
from tests.petz.native_case_admission_browser import CAT_ID, WAITING, admit_native_case_pet
from tests.petz.built_pets import build_pets, names, pet_id
from tests.petz.native_case_door_travel_evidence import require_waiting_pet, verify_travel_save

def built_cat(out):
    """The male cat built for a run (tests/petz/built_pets.py) under out/pets; returns its file's path as text."""
    return str(build_pets(out / 'pets', 'maleCat')[0]['file'])
# The built test male cat's name as a JavaScript string (tests/petz/test-pets.js names the role).
CAT_NAME = json.dumps(names()['maleCat'])
# The built cat as a JavaScript predicate over an actor, by its name (Pet +3696), for a check's own selectors.
IS_CAT = "(a=>{try{const t=a.execution.field3696;return String.fromCharCode(...t.slice(0,t.indexOf(0)))===" + CAT_NAME + ";}catch{return false;}})"
# The pets a JavaScript predicate over an actor `a` selects (name() reads a text), with their flags, state, host and
# whether the current area hosts them. Its scene reference (+3b58) names a pet's host.
def pet_reader(predicate):
    return """R=>{const {world,manager}=R.owners,area=world.global66a820,name=b=>String.fromCharCode(...b.slice(0,b.indexOf(0))),cat=a=>{try{return """ + predicate + """;}catch{return false;}};
 return manager.actors.slice(0,manager.actorCount).filter(cat).map(a=>{const h=a.execution.field3b58.fieldc;let host=null;
  if(h){try{host=name(h.field32a);}catch{host=h.execution?.field0?.address??'actor';}}
  return{flags:a.execution.field39a8,state:a.execution.field3d04,host,inCurrentArea:h===area};});}"""
# The check's cat: the built test male cat, found by its name (Pet +3696), since a built pet's ID is the adoption's
# own.
PET = pet_reader("name(a.execution.field3696)===" + CAT_NAME)

# Read the displayed canvas after the frame presenter has composited the active pet.
DESKTOP_PET_BOUNDS = """R=>{
 const {world,manager}=R.owners;
 const actor=manager.actors.slice(0,manager.actorCount).find(a=>a?.execution?.field3b64===world.global66a820&&(""" + IS_CAT + """)(a));
 if(!actor)return null;
 const s=actor.execution;return [s.field140,s.field144,s.field148,s.field14c];
}"""
DESKTOP_PIXELS = """bounds=>{
 const stage=document.querySelector('[data-petz-main-window] canvas');
 const {width,height}=stage, copy=document.createElement('canvas');
 copy.width=width;copy.height=height;
 const ctx=copy.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(stage,0,0);
 const pixels=ctx.getImageData(0,0,width,height).data;
 let transparent=0,keyed=0,visible=0,petPixels=0;
 const colours=new Set();
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=(y*width+x)*4;
   if(!pixels[i+3]){transparent++;continue;}
   const rgb=(pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2];
   if(rgb===0x01fe03){keyed++;continue;}
   visible++;
   if(x>=bounds[0]&&x<bounds[2]&&y>=bounds[1]&&y<bounds[3]){
     petPixels++;colours.add(rgb);
   }
 }
 return {width,height,transparent,keyed,visible,petPixels,petColours:colours.size};
}"""

AREA = "R=>{const b=R.owners.world.global66a820.field32a;return String.fromCharCode(...b.slice(0,b.indexOf(0)));}"
# app.js publishes its session only after its own awaited loads: until then it is null (phase None here), and it stays
# null when the bootstrap failed (the status line is then an alert, reported as the error).
SNAPSHOT = "()=>{const session=entryModule.applicationSession;if(!session){const status=document.getElementById('bootstrap-status');return{phase:null,tick:null,error:status?.getAttribute('role')==='alert'?'The page did not start: '+status.textContent:null};}const s=session.snapshot();return{phase:s.phase,tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null};}"
# Button rectangles: Sprite_Adpt 0x3c60+i*16 (Go To is button 3), Sprite_Case 0x3c74+i*16 (Go To is button 3).
# avoid: an optional [left,top,right,bottom] client rectangle the press must stay out of;
# the press then takes the middle of the largest part of the button outside it (null if none).
BUTTON = """async(R,C,G,[global,offset,avoid])=>{const {world,heap,windows}=R.owners,actor=world[global],shell=world.getShlGlobals(),b=heap.bytes(actor,offset,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();
 let [l,t,rt,bt]=[0,4,8,12].map(o=>d.getInt32(o,true));
 if(avoid&&l<avoid[2]&&rt>avoid[0]&&t<avoid[3]&&bt>avoid[1]){const parts=[[l,t,Math.min(rt,avoid[0]),bt],[Math.max(l,avoid[2]),t,rt,bt],[l,t,rt,Math.min(bt,avoid[1])],[l,Math.max(t,avoid[3]),rt,bt]].filter(p=>p[2]-p[0]>=2&&p[3]-p[1]>=2).sort((a,c)=>(c[2]-c[0])*(c[3]-c[1])-(a[2]-a[0])*(a[3]-a[1]));if(!parts.length)return null;[l,t,rt,bt]=parts[0];}
 return{x:r.left+((l+rt)/2+shell.field2bc)*r.width/client.clientWidth,y:r.top+((t+bt)/2+shell.field2c0)*r.height/client.clientHeight,rect:[l,t,rt,bt]};}"""
SLOTS = "R=>{const s=R.owners.world.global66aacc.execution;return[s.field3ce4.fieldc!==null,s.field3cf4.fieldc!==null];}"
ROWS = "()=>[...document.querySelectorAll('[data-native-track-popup] [role=menuitem]')].map(e=>({text:e.textContent,disabled:e.disabled,id:e.dataset.commandId??null}))"
# The popup's row labels split at its separators (<hr>), in DOM order.
GROUPS = "()=>{const g=[[]];for(const e of document.querySelector('[data-native-track-popup=true]').children){if(e.tagName==='HR')g.push([]);else if(e.getAttribute('role')==='menuitem')g.at(-1).push(e.textContent);}return g;}"
# The scene catalog the Application loaded (LoadInfo 4c9090 rows at 66a578: name +102, flags +314)
# and the shell fields 408db0 sizes the Go To quotas from (+2a8 - +2a0).
CATALOG = """async R=>{const {nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js'),{nativeRuntimeMemoryFor}=await import('/shared/native-runtime-memory.js'),w=R.owners.world,s=w.getShlGlobals(),rows=nativeLoadInfoRows(w.global66a578);
 const t=x=>{const b=nativeRuntimeMemoryFor(x)?.bytes(x)??x;return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 return{height:s.field2a8-s.field2a0,scenes:Array.from({length:w.global66a57c},(_,i)=>[t(rows[i].field102),rows[i].field314])};}"""


def published_scenes():
    """[name, LoadInfo flags] of every Area .env in the published bundle's files packet:
    STRINGTABLE 1001 names the scene and RCDATA 1003 +0x48 holds its flags (4c9090)."""
    import pefile
    root = ASSET_ROOT / 'native-application'
    manifest = json.loads((root / 'manifest.json').read_text())
    entry = next(e for e in manifest['entries'] if e['key'] == 'files')
    files = [f for f in json.loads((root / entry['file']).read_text()) if f['path'].startswith('C:/Petz/Resource/Area/') and f['path'].lower().endswith('.env')]
    scenes = []
    from server.petz.native_application_bundle import read_reference
    for f in files:
        pe = pefile.PE(data=read_reference(root, manifest, f['encoded']['$nativeBytes'])); found = {}
        for kind in pe.DIRECTORY_ENTRY_RESOURCE.entries:
            for e in kind.directory.entries:
                d = e.directory.entries[0].data.struct; raw = pe.get_data(d.OffsetToData, d.Size)
                if kind.id == 6 and e.id == 1001 // 16 + 1:
                    for _ in range(1001 % 16): raw = raw[2 + 2 * struct.unpack_from('<H', raw)[0]:]
                    found['name'] = raw[2:2 + 2 * struct.unpack_from('<H', raw)[0]].decode('utf-16le')
                elif kind.id == 10 and e.id == 1003:
                    found['flags'] = struct.unpack_from('<i', raw, 0x48)[0]
        scenes.append([found['name'], found['flags']])
    return scenes


def expected_goto_rows(scenes, height):
    """The presented rows: Adoption Center, the home group, the travel group and the fixed rows, with the port's
    Playpen (Petz 4's row 11018) above the Desktop row the browser leaves out."""
    groups = expected_goto_groups(scenes, height)
    return [[goto_row(n), i] for group in groups for n, i in group] + [['Editor', '11003'], ['Custom Scenes', None], ['Playpen', '11018'], ['www.petz.com', '11020'], ['Petz Publisher', '11022'], ['Exit', '11021']]


def expected_goto_groups(scenes, height):
    """The first three row groups 408db0 builds from menu resource 122 and the loaded scene catalog, as the popup's
    separators part them: Adoption Center, the home scenes and the travel scenes.

    A scene is listed unless its Area is needed (GetIsNeeded 4afc40: Area +53c bit 2,
    the LoadInfo flags; Family Room is exempt), flagged +314 0x20, or the Nursery.
    The template's first separator is row 1, after Adoption Center, and gives the insert
    places (408f36): home scenes (no 0x40) go from row 2 as 0x2b5c+n and travel scenes
    (0x40) from row 3, after the next separator, as 0x2cec+n (n the place a row is
    inserted at), both in catalog order, within quotas of (height-350)/30 rows split in
    halves. An overflowing group would end in a "Home Scenes..."/"Travel Scenes..." row;
    that branch is not modeled, so it fails."""
    listed = [(n, f) for n, f in scenes if not (f & 4 and n != 'Family Room') and not f & 0x20 and n.lower() != 'nursery']
    available = (height - 350) // 30; half_home = available // 2; half_travel = available - half_home
    home = sum(1 for _, f in listed if not f & 0x40); travel = len(listed) - home; over_home = over_travel = False
    if home <= half_home:
        if travel > available - home: travel, over_travel = available - home, True
    elif travel <= half_travel:
        if home > available - travel: home, over_home = available - travel, True
    else: home, travel, over_home, over_travel = half_home, half_travel, True, True
    homes, travels, insert_home, insert_travel = [], [], 2, 3
    for name, flags in listed:
        if flags & 0x40:
            if travel: travels.append([name, str(insert_travel + 0x2cec)]); travel -= 1; insert_travel += 1
        elif home: homes.append([name, str(insert_home + 0x2b5c)]); home -= 1; insert_home += 1; insert_travel += 1
    assert not (over_home or over_travel), {'height': height, 'available': available, 'listed': listed}
    # Port presentation override (browser-native-popup-platform.js gotoOrder): Fantasy Castle and
    # Haunted Mansion (home rows, no 0x40) are shown in the travel group in label order, ids unchanged.
    for row in [r for r in homes if r[0] in ('Fantasy Castle', 'Haunted Mansion')]:
        homes.remove(row); at = 0
        while at < len(travels) and travels[at][0].lower() < row[0].lower(): at += 1
        travels.insert(at, row)
    return [['Adoption Center', '11000']], homes, travels


def press(page, poll, tick, global_name, offset, avoid=None):
    point = native(page, BUTTON, [global_name, offset, avoid])
    if point is None: raise AssertionError({'button': hex(offset), 'avoid': avoid, 'reason': 'the whole button lies inside the rectangle to avoid'})
    page.mouse.move(point['x'], point['y']); page.mouse.down()
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
    page.mouse.up()


def arrive(page, poll, tick, destination):
    until = time.monotonic() + 120
    while native(page, AREA) != destination:
        if time.monotonic() > until: raise AssertionError('Scene did not change to ' + destination)
        state = page.evaluate(SNAPSHOT)
        if state['error']: raise RuntimeError(state['error'])
        page.wait_for_timeout(100)
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)


# The pets of the current room whose bounds cover a client point, by name.
PETS_AT = """async(R,C,G,[x,y])=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {world,manager}=R.owners;
 return manager.actors.slice(0,manager.actorCount).filter(a=>{try{const e=a.execution;return isNativeBreedVtable(e.field0)&&e.field3b64===world.global66a820&&x>=e.field140&&x<e.field148&&y>=e.field144&&y<e.field14c;}catch{return false;}}).map(a=>{const t=a.execution.field3696;return String.fromCharCode(...t.slice(0,t.indexOf(0)))||'unnamed';});}"""


def travel(page, poll, tick, global_name, offset, destination, avoid=None, before_select=None, overflow=None):
    """Go To through the button at `offset` of the sprite `global_name`, then the menu row `destination`. A pet standing
    in front of the button takes the press, as it would a player's (a walk-in stray in the Adoption Center): only while
    a pet's bounds cover the pressed point is the press repeated (eight times at most). A press that no pet could have
    taken must open the menu."""
    opened = "()=>document.querySelector('[data-native-track-popup=true]')!==null"
    for attempt in range(8):
        point = native(page, BUTTON, [global_name, offset, avoid])
        over = native(page, PETS_AT, [(point['rect'][0] + point['rect'][2]) // 2, (point['rect'][1] + point['rect'][3]) // 2]) if point else []
        press(page, poll, tick, global_name, offset, avoid)
        if not over:
            try: poll(opened)
            except AssertionError as error:  # say what stood there when the wait ran out
                raise AssertionError({'goTo': 'the menu did not open', 'button': hex(offset), 'pressed': point, 'petsOverTheButtonNow': native(page, PETS_AT, [(point['rect'][0] + point['rect'][2]) // 2, (point['rect'][1] + point['rect'][3]) // 2]) if point else None}) from error
            break
        until = time.monotonic() + 15
        while time.monotonic() < until and not page.evaluate(opened): page.wait_for_timeout(100)
        if page.evaluate(opened): break
        if attempt == 7: raise AssertionError({'goTo': 'the menu did not open in eight presses', 'button': hex(offset), 'petsOverTheButton': over})
    rows = page.evaluate(ROWS); groups = page.evaluate(GROUPS)
    held = native(page, "R=>R.owners.world.getShlGlobals().flag554")
    frozen = tick(); page.wait_for_timeout(500); frozen_after = tick()
    if before_select is not None:
        before_select()
    row = page.locator(f'[data-native-track-popup="true"] [role=menuitem]:text-is("{goto_row(destination)}")')
    if overflow is not None and row.count() == 0:
        # Short clients move excess rooms into the native More Scenes dialog.
        choices = [r['text'] for r in rows if not r['disabled'] and r['text'].rstrip('.…') == overflow]
        assert len(choices) == 1, {'destination': destination, 'rows': rows}
        page.locator('[data-native-track-popup=true]').get_by_role('menuitem', name=choices[0], exact=True).click()
        listing = page.locator('[data-native-dialog-id="215"] [data-native-control-id="1256"]')
        listing.get_by_role('option', name=goto_row(destination), exact=True).dblclick()
    else:
        row.click()
    poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
    arrive(page, poll, tick, "Fullscreen" if destination == "Desktop" else destination)
    return {'rows': rows, 'groups': groups, 'shell554WhileOpen': held, 'ticksWhileOpen': frozen_after - frozen,
            'area': native(page, AREA), 'shell554After': native(page, "R=>R.owners.world.getShlGlobals().flag554"), 'tick': tick()}


def press_until(page, poll, tick, global_name, offset, done, avoid=None):
    """Press the button at `offset` of the sprite `global_name` until done() is true, as a player does. A pet over the
    pressed point takes the press: while the pointer is on its body its input makes it AlpoSprite::s_UserStop (66a0a4),
    and the button sprite then lets go of the press (Sprite_Case::RunClicks 4e17a0 resets every pressed button and acts
    on none); a pet that comes over the point while the button is down ends the press the same way. So each press
    first waits (60 s at most) until no pet's bounds cover the point, and a press that did not take is repeated only
    when a pet covered the point before or after it (eight presses at most). A press that no pet could have taken must
    take."""
    for attempt in range(8):
        for _ in range(600):
            point = native(page, BUTTON, [global_name, offset, avoid])
            if point is None: raise AssertionError({'button': hex(offset), 'avoid': avoid, 'reason': 'the whole button lies inside the rectangle to avoid'})
            centre = [(point['rect'][0] + point['rect'][2]) // 2, (point['rect'][1] + point['rect'][3]) // 2]
            before = native(page, PETS_AT, centre)
            if not before: break
            page.wait_for_timeout(100)
        press(page, poll, tick, global_name, offset, avoid)
        after = native(page, PETS_AT, centre)
        for _ in range(150 if before or after else 300):
            if done(): return attempt + 1
            page.wait_for_timeout(100)
        if not before and not after: raise AssertionError({'button': hex(offset), 'sprite': global_name, 'pressed': point, 'reason': 'the press did not take and no pet was over the button'})
    raise AssertionError({'button': hex(offset), 'sprite': global_name, 'reason': 'a pet was over the button at each of eight presses', 'pets': before or after})


def check_waiting_case_travel(page, poll, tick, cat_id):
    """Follow the fixture pet through a real scene change while the Case still owns it."""
    state = """R=>{
      const {world,manager,heap}=R.owners,c=world.global66ab54.execution;
      const text=b=>String.fromCharCode(...b.slice(0,b.indexOf(0))),pets=manager.actors.slice(0,manager.actorCount).filter(a=>{try{return text(a.execution.field3696)===""" + CAT_NAME + """;}catch{return false;}});
      const slots=[c.field3d98.fieldc,c.field3da8.fieldc];
      const doors=manager.actors.slice(0,manager.actorCount).filter(a=>a?.execution?.field0?.address===0x5bad18&&
        heap.token(a.execution.field3b64)===heap.token(c.field3430));
      return {currentCase:heap.token(c.field3b64)===heap.token(world.global66a820),
        pets:pets.map(a=>({id:a.execution.field3694&65535,state:a.execution.field3d04,
        slot:slots.findIndex(target=>target&&heap.owner(target)===heap.owner(a)),
        waiting:heap.token(a.execution.field3b64)===heap.token(c.field3430),
        writable:!(a.execution.field39a8&0x200),departing:a.execution.flag4b6c,asking:a.execution.flag4b89&255})),
        doors:doors.map(a=>a.execution.field3c60),
        slots:slots.map(a=>a?.execution?.field3694??null)};
    }"""
    if not native(page, state)['pets']:
        admit_native_case_pet(page, poll)

    def arm():
        # The Go To popup holds the shell. Confirm the pet is still waiting at
        # command time, so an unsolicited Door departure cannot satisfy the test.
        assert native(page, "R=>R.owners.world.getShlGlobals().flag554")
        before = native(page, state)
        slot = require_waiting_pet(before, cat_id)
        baseline['head'] = native(page, 'async(R,C)=>(await C.readApplicationDurablePet()).id')
        baseline['autosaves'] = page.evaluate('()=>entryModule.applicationSession.snapshot().application.autosave.completed')
        native(page, """(R,C,G,slot)=>{
          const c=R.owners.world.global66ab54.execution;
          G.travelSaves=C.observeApplicationLivePetSaves(R,[c.field3d98.fieldc,c.field3da8.fieldc][slot]);
        }""", slot)

    baseline = {}
    def temple_poll(expression, arg=None):
        notice = page.get_by_role('alertdialog').filter(has_text='Click on the monkey to play the mini-game.')
        until = time.monotonic() + 90
        while time.monotonic() < until:
            poll('()=>true')
            if notice.is_visible():
                notice.get_by_role('button', name='OK', exact=True).click()
            if page.evaluate(expression, arg):
                return
            page.wait_for_timeout(50)
        raise AssertionError('Timed out waiting for ' + expression)

    trip = travel(page, temple_poll, tick, 'global66ab54', 0x3ca4, 'AsianTemple', before_select=arm)
    after = native(page, state)
    saves = native(page, '(R,C,G)=>G.travelSaves.snapshot()')
    autosaves = page.evaluate('()=>entryModule.applicationSession.snapshot().application.autosave.completed')
    # Hash in the browser. No saved PET bytes, names, or hashes are printed.
    verify = """async file=>{
      const bytes=Uint8Array.from(atob(file.encoded),ch=>ch.charCodeAt(0));
      const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      const digest=Array.from(sum,x=>x.toString(16).padStart(2,'0')).join('');
      if(file.id!==digest)throw Error('Stored PET bytes differ from their content address');
      return digest;
    }"""
    saved = native(page, "async(R,C)=>{const f=await C.inspectApplicationDepartedPet(R);return {verified:f.nativeReloadVerified,id:await (" + verify + ")(f)};}")
    page.reload()
    reopened = page.evaluate("async()=>{const f=await import('/tests/petz/native-application-persistence-fixture.js');return (" + verify + ")(await f.readApplicationDurablePet());}")
    verify_travel_save(after, saves, baseline, autosaves, saved, reopened, cat_id)
    return {'area': trip['area'], 'saveCount': len(saves), 'slotCleared': True, 'reloaded': True}


def check_room_art_after_toggle(page, canvas):
    from tests.petz.check_browser_native_kitchen_cabinet_door import decode_png
    # Read the composited window so an opaque overlay also fails this check.
    bounds = canvas.bounding_box()
    for x, y in ((0.15, 0.2), (0.75, 0.6)):
        clip = {'x': bounds['x'] + x * bounds['width'], 'y': bounds['y'] + y * bounds['height'],
                'width': 36, 'height': 36}
        pixels = decode_png(page.screenshot(clip=clip))
        colours = {pixel for row in pixels for pixel in row}
        assert len(colours) > 4, f'Room artwork disappeared after toggling the menu at {(x, y)}: {colours}'


def unlock_desktop_test_toys(page, poll):
    from tests.petz.check_browser_native_options import menu, unlock_supported_toys
    menu(page, '^Cheat Options')
    panel = page.locator('[data-browser-options="cheat"]')
    idle = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
    poll(idle)
    unlock_supported_toys(panel)
    poll(idle)
    assert panel.locator('[role=alert]').inner_text() == ''
    panel.get_by_role('button', name='Close window', exact=True).click()


def withdraw_desktop_treat_box(page, poll, tick):
    from tests.petz.check_browser_case_search import STATE as case_search
    from tests.petz.check_browser_native_carpet_ground_hole import filtered_case_point
    from tests.petz.check_browser_native_cleanup import CASE
    from tests.petz.check_browser_native_treat_box_press import STATE as treat_boxes

    def wait(ticks):
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + ticks)

    stage = page.locator('[data-petz-main-window] canvas').first
    def move(x, y):
        point = stage.evaluate("""(c,[x,y])=>{const r=c.getBoundingClientRect();
            return [r.left+x*r.width/c.width,r.top+y*r.height/c.height];}""", [x, y])
        page.mouse.move(*point, steps=8)
        wait(2)

    if native(page, CASE)['size'] != 1:
        press(page, poll, tick, 'global66ab54', 0x3cc4)
        wait(10)
    assert native(page, CASE)['size'] == 1
    search_box = page.locator('[data-case-search-button]').bounding_box()
    gear_box = page.locator('[data-case-menu] > [data-petz-menu-toggle]').bounding_box()
    assert search_box and gear_box
    for key in ('x', 'width', 'height'):
        assert abs(search_box[key] - gear_box[key]) < 1, (search_box, gear_box)
    assert gear_box['y'] >= search_box['y'] + search_box['height']
    field = page.locator('[data-case-search-field=true] input')
    if not field.is_visible():
        page.locator('[data-case-search-button=true]').click()
    field.fill('Chicken Treat Box')
    wait(5)
    cell = filtered_case_point(native(page, case_search), 'Chicken Treat Box.toy')
    move(cell['x'], cell['y'])
    page.mouse.down()
    try:
        wait(3)
        held = native(page, treat_boxes)['held']
        assert held and held['kind'] == 'tbox' and held['module'] == 'Toyz/Chicken Treat Box.toy', held
        width, height = stage.evaluate('c=>[c.width,c.height]')
        move(width // 2, height * 2 // 3)
        wait(4)
    finally:
        page.mouse.up()
    released_at = tick()
    wait(24)
    state = native(page, treat_boxes)
    assert not state['held'] and native(page, AREA) == 'Fullscreen', state
    # The box reader enumerates only actors whose scene host is the current Area.
    boxes = [b for b in state['boxes'] if b['module'] == 'Chicken Treat Box' and b['token'] == held['token']]
    assert len(boxes) == 1, state
    if field.is_visible():
        field.fill('')
        wait(5)
    return {'host': 'Fullscreen', 'ticksAfterDrop': tick() - released_at}


def check_desktop_case_name_tag(page, poll, tick, subject):
    """One named pet on Desktop, two empty Case slots, then the same named pet out again."""
    from tests.petz.check_browser_native_max_pets import PUT_BACK
    tag_state = """name => {
      const layers=[...document.querySelectorAll('[data-pet-name-tags] canvas[data-name-tags]')];
      const visible=layers.filter(c=>c.getClientRects().length&&getComputedStyle(c).visibility==='visible');
      const placed=visible.flatMap(c=>(c.petzNameTagBounds??[]).map(label=>({c,label})));
      const shown=placed.length===1&&placed[0].label.name===name;
      let ink=false;
      if(shown){
        const {c,label}=placed[0], data=c.getContext('2d').getImageData(label.left,label.top,label.width,label.height).data;
        ink=data.some((channel,i)=>i%4===3&&channel>220);
      }
      const empty=layers.length>0&&placed.length===0&&visible.every(c=>{
        const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        return !data.some((channel,i)=>i%4===3&&channel>0);
      });
      return {shown:shown&&ink,empty};
    }"""
    name = names()['maleCat']
    poll('name=>(' + tag_state + ')(name).shown', name)
    native(page, PUT_BACK, subject)
    empty_slots = """R=>{const s=R.owners.world.global66ab54.execution;
      return !s.field3d98.fieldc&&!s.field3da8.fieldc;}"""
    wait_native(page, empty_slots)
    wait_native(page, '(R,C,G,id)=>!(' + WAITING + ')(R,C,G,id).present', subject)
    poll('name=>(' + tag_state + ')(name).empty', name)
    empty_tick = tick()
    poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', empty_tick + 4)
    assert native(page, empty_slots) and page.evaluate(tag_state, name)['empty'], 'A label reappeared over the empty Case'
    _, path, _ = admit_native_case_pet(page, poll, subject)
    assert path == 'native Case menu command', path
    wait_native(page, '(R,C,G,id)=>(' + WAITING + ')(R,C,G,id).out', subject)
    poll('name=>(' + tag_state + ')(name).shown', name)
    assert native(page, AREA) == 'Fullscreen'
    return {'emptySlots': 2, 'emptyTicks': 4, 'returnedThrough': path, 'renderedNameRestored': True}


def check_desktop_admission(page, poll, tick, case_name_tag=False):
    """Select a put-away pet from Desktop's Case, forcing fresh LNZ preparation in Fullscreen."""
    from tests.petz.check_browser_native_max_pets import PUT_BACK
    trip = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Desktop')
    assert trip['area'] == 'Fullscreen', trip['area']
    fallback = native(page, """async R=>{
      const {NATIVE_SPECIAL_AREA_TABLES}=await import('/petz/native-special-area-construction.js');
      const w=R.owners.world;
      return w.global66a820.field0===NATIVE_SPECIAL_AREA_TABLES.transitory&&
        !w.getShlGlobals().flag2b&&w.getPetLnzFallbackLibrary===undefined;
    }""")
    assert fallback, 'Expected Desktop to use the native area LNZ fallback'
    subject = native(page, CAT_ID, names()['maleCat'])
    assert isinstance(subject, int) and 3000 <= subject <= 3999, subject
    if native(page, WAITING, subject)['present']:
        # Same removal virtual as dropping a pet into the Case. The menu must
        # construct a fresh actor on Desktop rather than select a pet already out.
        native(page, PUT_BACK, subject)
    wait_native(page, '(R,C,G,id)=>!(' + WAITING + ')(R,C,G,id).present', subject)
    _, path, _ = admit_native_case_pet(page, poll, subject)
    assert path == 'native Case menu command', path
    wait_native(page, '(R,C,G,id)=>(' + WAITING + ')(R,C,G,id).out', subject)
    admitted = tick()
    poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', admitted + 10)
    pets = native(page, PET)
    assert len(pets) == 1 and pets[0]['inCurrentArea'] and native(page, AREA) == 'Fullscreen', pets
    result = {'area': 'Fullscreen', 'admission': path, 'ticksAfterAdmission': tick() - admitted}
    if case_name_tag:
        result['caseNameTag'] = check_desktop_case_name_tag(page, poll, tick, subject)
    return result


def run(browser, origin, runtime, with_pet=False, case_door_travel=False, pet=None, desktop_travel=False,
        desktop_admission=False, case_name_tag=False):
    """pet: the file of the cat to travel with (built_cat), which with_pet needs."""
    assert pet or not with_pet, 'with_pet travels with a built cat: pass its file'
    monitor = {'width': 1200, 'height': 900}
    if desktop_travel:
        monitor = {'width': 2560, 'height': 1440} if runtime == 'worker' else {'width': 1680, 'height': 1050}
    context = browser.new_context(viewport=monitor, screen=monitor)
    try:
        background_events = []
        if case_name_tag:
            context.add_init_script("localStorage.setItem('petz-port.name-tags','true');")
        if desktop_travel or desktop_admission:
            context.add_init_script("""window.__REFRAMED_PETZ_DESKTOP_SCENE__ = true;
                localStorage.setItem('petz-port.fps-overlay', 'true');
                localStorage.setItem('petz-port.frame-rate', '60');""")
            def background(route):
                # The desktop host consumes these navigations without replacing the game page.
                background_events.append(route.request.url.rsplit('/', 1)[-1])
                route.fulfill(status=204)
            context.route('**/__desktop/background/*', background)
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + '/petz/' + ('?runtime=main' if runtime == 'main' else ''))
        page.evaluate("async()=>{window.entryModule=await import(document.querySelector('script[type=module][src]').src);}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        if with_pet:
            page.locator('input[type=file]').set_input_files(pet)
            page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
            page.get_by_role('button', name='Run', exact=True).click()
            intro = []
            until = time.monotonic() + 240
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                if state['phase'] == 'playing' and state['tick'] >= 20: break
                dialog = page.locator('[role=dialog]')
                if dialog.count():
                    identity = dialog.last.get_attribute('data-native-dialog-id')
                    if identity is not None and identity not in intro:
                        intro.append(identity)
                        for control in ('10001', '10002'):
                            button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                            if button.count() and button.is_enabled(): button.click(); break
                page.wait_for_timeout(100)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        worker = any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main'}
        if with_pet:
            out['startArea'] = native(page, AREA)
            if out['startArea'] != 'Family Room':
                out['toStartFamilyRoom'] = travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            if desktop_admission:
                assert out['runtime'] == runtime, out
                out['desktopAdmission'] = check_desktop_admission(page, poll, tick, case_name_tag)
                assert background_events == ['enter'], background_events
                assert not errors, errors
                return out
            if case_door_travel:
                out['closedDoorTravel'] = check_waiting_case_travel(page, poll, tick, pet_id(pet))
                assert not errors, errors
                return out
            # A pet may walk out through the Door on its own (State 13/15) and
            # leave the scene; admit it again until it is in the Family Room.
            admissions, until = 0, time.monotonic() + 300
            while True:
                pets = native(page, PET)
                if len(pets) == 1 and pets[0]['inCurrentArea'] and pets[0]['state'] not in (13, 15, 16): break
                if time.monotonic() > until: raise AssertionError({'pet': pets, 'area': native(page, AREA), 'admissions': admissions})
                if not pets and admissions < 3: admit_native_case_pet(page, poll); admissions += 1
                page.wait_for_timeout(200)
            out['admissions'] = admissions
            out['petInFamilyRoom'] = native(page, PET)
            if desktop_travel:
                def require_active_cat():
                    pets = native(page, PET)
                    assert len(pets) == 1 and pets[0]['inCurrentArea'], pets
                canvas = page.locator('[data-petz-main-window] canvas').first
                geometry = "c=>[c.width,c.height,c.getBoundingClientRect().width,c.getBoundingClientRect().height]"
                gear = page.locator('[data-case-menu] > [data-petz-menu-toggle]')
                bar = page.locator('[data-petz-main-window] [role=menubar]').first
                def menu_visible(expected):
                    gear.wait_for(state='visible', timeout=10000)
                    expect(gear).to_have_attribute('aria-expanded', str(expected).lower())
                    assert bar.is_visible() == expected
                    readout = page.locator('[data-desktop-menu] [data-rate-overlay]')
                    readout.wait_for(state='visible' if expected else 'hidden')
                    if expected:
                        assert 'FPS' in readout.inner_text() and 'TPS' in readout.inner_text()
                unlock_desktop_test_toys(page, poll)
                menu_visible(True)
                game_view = page.locator('[data-game-view]')
                room_size = canvas.evaluate(geometry)
                shown_height = game_view.bounding_box()['height']
                page.locator('[data-petz-main-window] [data-desktop-client]').focus()
                page.keyboard.press('m')
                menu_visible(False)
                poll("h=>Math.abs(document.querySelector('[data-game-view]').getBoundingClientRect().height-h)<1", shown_height - 22)
                assert canvas.evaluate(geometry) == room_size
                page.keyboard.press('m')
                menu_visible(True)
                poll("h=>Math.abs(document.querySelector('[data-game-view]').getBoundingClientRect().height-h)<1", shown_height)
                gear.click()
                menu_visible(False)
                check_room_art_after_toggle(page, canvas)
                if runtime == 'worker':
                    gear.click()
                    menu_visible(True)

                initial_geometry = canvas.evaluate(geometry)
                for destination in ('Desktop', 'Family Room'):
                    trip = travel(page, poll, tick, 'global66ab54', 0x3ca4, destination,
                                  before_select=require_active_cat)
                    require_active_cat()
                    out[destination] = {'area': trip['area'], 'tick': trip['tick']}
                    if destination == 'Desktop':
                        menu_visible(False)
                        gear.click()
                        menu_visible(True)
                        gear.click()
                        menu_visible(False)
                        expected = [monitor['width'], monitor['height']] * 2
                        actual = canvas.evaluate(geometry)
                        assert actual == expected, (actual, expected)
                        bounds = native(page, DESKTOP_PET_BOUNDS)
                        assert bounds and bounds[0] < bounds[2] and bounds[1] < bounds[3], bounds
                        frame = page.evaluate(DESKTOP_PIXELS, bounds)
                        out[destination]['frame'] = frame
                        assert frame['keyed'] == 0, frame
                        assert frame['transparent'] > frame['width'] * frame['height'] // 4, frame
                        assert frame['petPixels'] > 0 and frame['petColours'] > 1, (bounds, frame)
                        # Read successive animation frames from the actual presentation canvas.
                        # A keyed erase can appear only between native updates at 60 FPS.
                        samples = page.evaluate("""async () => {
                            const stage=document.querySelector('[data-petz-main-window] canvas');
                            const ctx=stage.getContext('2d'), samples=[];
                            for(let n=0;n<12;n++){
                                await new Promise(requestAnimationFrame);
                                const pixels=ctx.getImageData(0,0,stage.width,stage.height).data;
                                let key=0,alpha=0;
                                for(let p=0;p<pixels.length;p+=4){
                                    if(!pixels[p+3])alpha++;
                                    else if(pixels[p]===1&&pixels[p+1]===254&&pixels[p+2]===3)key++;
                                }
                                samples.push([key,alpha]);
                            }
                            return samples;
                        }""")
                        assert all(key == 0 and alpha > frame['width'] * frame['height'] // 4
                                   for key, alpha in samples), samples
                        out[destination]['framesAt60Fps'] = len(samples)
                        stage = page.locator('[data-petz-main-window] canvas').first
                        stage.evaluate("canvas=>canvas.parentElement.focus()")
                        for event, active in [('blur', 0), ('focus', 1)]:
                            page.evaluate("event=>window.dispatchEvent(new Event(event))", event)
                            wait_native(page, "(R,C,G,v)=>R.owners.world.getShlGlobals().flag28===v", active)
                            assert stage.is_visible(), f'Desktop stage disappeared on {event}'
                        out[destination]['focusRestored'] = True
                        out[destination]['chickenTreatBox'] = withdraw_desktop_treat_box(page, poll, tick)
                menu_visible(runtime == 'worker')
                assert canvas.evaluate(geometry) == initial_geometry, (canvas.evaluate(geometry), initial_geometry)
                assert background_events == ['enter', 'leave'], background_events
                assert not errors, errors
                return out
            out['toAdoptionCenter'] = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Adoption Center')
            out['petInAdoptionCenter'] = native(page, PET)
            out['toFamilyRoom'] = travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
            out['petBackInFamilyRoom'] = native(page, PET)
            # HidePetz (Area +80) keeps the cat in the Family Room host while the
            # Adoption Center (+40 false: no MovePetz) is current; MovePetz restores it.
            assert out['petInAdoptionCenter'][0]['host'] == 'Family Room' and not out['petInAdoptionCenter'][0]['inCurrentArea'], out
            assert out['petBackInFamilyRoom'][0]['inCurrentArea'], out
            for key in ('toAdoptionCenter', 'toFamilyRoom'): out[key].pop('rows'); out[key].pop('groups')
            assert not errors, errors
            return out
        assert native(page, AREA) == 'Adoption Center'
        out['slotPetsBefore'] = native(page, SLOTS)
        out['toFamilyRoom'] = travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        out['slotPetsAfter'] = native(page, SLOTS)
        assert out['slotPetsAfter'] == [False, False], out   # KillPetz 4de2b0 on Adoption Center exit
        first = out['toFamilyRoom']['rows']
        # The bundle publishes the scene packets, so its Area files decide which scenes are listed:
        # the loaded catalog must be exactly the published one, and the rows what 408db0 builds from it.
        catalog = native(page, CATALOG)
        out['catalog'] = catalog
        assert sorted(map(tuple, catalog['scenes'])) == sorted(map(tuple, published_scenes())), catalog
        assert [[r['text'], r['id']] for r in first] == expected_goto_rows(catalog['scenes'], catalog['height']), first
        groups = out['toFamilyRoom']['groups']
        assert groups[:3] == [[goto_row(n) for n, _ in g] for g in expected_goto_groups(catalog['scenes'], catalog['height'])], groups
        # Editor follows the travel group, and no group between two separators is empty (the popup draws a run of
        # separators as one line).
        assert groups[3][0] == 'Editor' and all(groups), groups
        assert first[0]['disabled'] and not first[1]['disabled'], first
        # Desktop requires a supported native shell.
        assert [r['disabled'] for r in first if r['text'] == 'Desktop'] == [], first
        assert out['toFamilyRoom']['shell554WhileOpen'] == 1 and out['toFamilyRoom']['shell554After'] == 0, out
        out['toAdoptionCenter'] = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Adoption Center')
        back = out['toAdoptionCenter']['rows']
        assert [r['text'] for r in back] == [r['text'] for r in first], back
        assert [r['disabled'] for r in back if r['text'] == 'Family Room'] == [True] and not back[0]['disabled'], back
        assert [r['disabled'] for r in back if r['text'] == 'Desktop'] == [], back
        # With no adopted pets, a Case slot button goes to the Adoption Center (4e17a0 -> 4ceb10).
        out['toFamilyRoomAgain'] = travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        assert native(page, "R=>R.owners.world.global66aa04") == 0
        press(page, poll, tick, 'global66ab54', 0x3c74)
        arrive(page, poll, tick, 'Adoption Center')
        out['caseSlotButton'] = {'area': native(page, AREA), 'tick': tick()}
        for key in ('toAdoptionCenter', 'toFamilyRoomAgain'): out[key].pop('rows'); out[key].pop('groups')
        assert not errors, errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--with-pet', action='store_true', help='travel with a male cat built for the run in the Family Room')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'goto', help='folder for the cat built for the run')
    route = parser.add_mutually_exclusive_group()
    route.add_argument('--desktop-travel', action='store_true', help='take an active cat to Desktop and back through the Case Go To menu')
    route.add_argument('--desktop-admission', action='store_true', help='select a put-away cat from the Case after arriving on Desktop')
    route.add_argument('--desktop-case-name-tag', action='store_true', help='put away and readmit a named Desktop pet and inspect its rendered tag')
    route.add_argument('--case-door-travel', action='store_true', help='check the closed Case Door save across travel and page reload in an isolated context')
    args = parser.parse_args()
    if args.desktop_case_name_tag:
        args.desktop_admission = True
    if args.case_door_travel or args.desktop_travel or args.desktop_admission:
        args.with_pet = True
    config = {'hidden': [], 'disabled': [], 'skipPregame': not args.with_pet}
    if args.desktop_travel:
        config.update(fps=60, frameInterpolation='pose')
    base = handler_for(load_project_assets(), runtime_config=config)

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.with_pet, args.case_door_travel, built_cat(args.out) if args.with_pet else None, args.desktop_travel, args.desktop_admission, args.desktop_case_name_tag)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
