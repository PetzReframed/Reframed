"""Rehoming at the Adoption Center (port addition) on the production page, three players, one server.

Its own server on a free port with rehoming enabled on a temporary private directory (the default
one-minute visit), and PETZ_SKIP_PREGAME (each fresh profile starts in the Adoption Center). Pets are made here
through Pick A Pet, Adopt Now, the naming dialog and the pledge (adopt() names only the pet it picked and
declines a walk-in stray in the other slot, so the breeds are the ones picked):
- player A (desktop) adopts two pets (Adopt Now puts the first away); the Petz Profile of the first is
  opened once for its picture and its Petz Info lines. A presses the rehoming button (left end of the Go To
  row) to open Petz Looking for a Home directly. Escape closes it. Even if the list request fails,
  Enter on Rehome one of my Petz opens the return dialog. The
  first pet is offered, the second greyed as out. The side panel starts with its hint; the first pet's row
  shows its name, the profile's own lines (breed, gender, adopted, age, spayed, pregnant) and the picture the
  profile showed (pixel for pixel); the row of the pet that is out shows that pet too, with the reason, a
  different picture and nothing chosen; the dialog keeps its rectangle throughout.
  A returns the first with "Let another player adopt this pet" (confirmation with its picture and name):
  it leaves A's roster and browser store, and the server lists it without A's owner name. The box
  then opens ticked again, also after a page reload (petz-port.rehome-share); then A
  adopts a third pet and returns the second unticking the box (it opens unticked afterwards): the
  server still lists one pet,
  and focusing out of the game and clicking back in raises no folder-change warning (flags 0);
- players B and C lock the Door (its lock picture) first, and it stays locked throughout;
- player B (desktop): Pick A Pet's breed menu has no "Petz Looking for a Home" row any more. B opens the
  list through the button. The pet's row shows the same picture A saw, the same lines and
  how long it has been waiting, in a dialog that keeps its rectangle. B meets it: it comes out of the Door
  as an adoption pet with its own name (a live candidate in a slot) and leaves the server list (claimed);
  while it visits, B sees why another pet cannot visit and can still return a pet.
  Player C (phone, 390x844 touch) sees an empty list with 44-pixel buttons and opens the
  return dialog by touch. B carries the visitor by the scruff to the Door and
  lets go: it goes in and is listed again;
- C opens the list at 390x844 and 844x390: the dialog is inside the screen and the list, the picture and
  both Meet This Pet and Rehome one of my Petz can be reached, with 44-pixel rows and buttons. With the server's preview of the pet
  given a damaged picture, the panel shows the empty frame and still the pet's lines, and the pet can still
  be met (its stored file is what the validator accepted);
- C chooses it: on Adopt Now its naming dialog shows its name and the visit clock waits while the
  dialog is open; C cancels, and at the time limit it walks back in by itself and is listed
  again, with a notice;
- A opens the list, B chooses the pet first, and A is told "Someone has already adopted this pet.";
  B adopts it with Adopt Now and changes its suggested name. Its roster entry and stored file keep
  the chosen name after a reload, its sex matches the offered file, it is gone from the server, no
  folder-change warning follows a refocus, and C's list is empty;
- with rehoming off (a second server), the button opens Rehome a Pet at once, a player with a
  pet sees no check box, Pick A Pet has no "Petz Looking for a Home" row, /api/rehoming/pets answers 404 and
  the runtime configuration has no rehoming block.
Screenshots (desktop and phone) go to local/rehoming/. --runtime main|worker (default worker)."""
import argparse, base64, json, re, tempfile, threading, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
from server.petz.import_assets import load_project_assets
from server.petz.pet_file import read_pet
from server.petz.rehoming import RehomingConfig
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_adoption_menu import adoption_rows, choose_adoption
from tests.petz.native_application_context import native
from tests.petz.built_pets import names
from tests.petz.check_browser_native_goto import AREA, BUTTON, PETS_AT, travel, press as press_native
from tests.petz.check_browser_native_kitchen_cabinet_door import decode_png

OUT = Path('local/rehoming')
# app.js publishes its session only after its own awaited loads: until then it is null (phase None here), and it stays
# null when the bootstrap failed (the status line is then an alert, reported as the error).
SNAPSHOT = "()=>{const session=entryModule.applicationSession;if(!session){const status=document.getElementById('bootstrap-status');return{phase:null,tick:null,error:status?.getAttribute('role')==='alert'?'The page did not start: '+status.textContent:null};}const s=session.snapshot();return{phase:s.phase,tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null};}"
ROSTER = "R=>{const w=R.owners.world,h=R.owners.heap;return Array.from({length:w.global66aa04},(_,i)=>{const b=h.bytes(w.global66aa00,i*0x430+2,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));});}"
REHOME = "(R,C,G,kind)=>{const {world,windows}=R.owners,a=world.global66aacc,s=world.getShlGlobals(),rehome=world.nativeAdoptionRehome,r=rehome?.bounds(a.execution,kind),adopt=rehome?.bounds(a.execution,'adopt'),ret=rehome?.bounds(a.execution,'rehome'),c=windows.clientElement(s.field540),b=c.getBoundingClientRect();return r?{x:b.left+(r.field0+r.field8)/2*b.width/c.clientWidth,y:b.top+(r.field4+r.fieldc)/2*b.height/c.clientHeight,rect:[r.field0,r.field4,r.field8,r.fieldc],adopt:adopt&&[adopt.field0,adopt.field4,adopt.field8,adopt.fieldc],rehome:ret&&[ret.field0,ret.field4,ret.field8,ret.fieldc],row:[a.execution.field3c90,a.execution.field3c94,a.execution.field3c98,a.execution.field3c9c],scale:b.width/c.clientWidth,left:b.left,top:b.top}:null;}"
FILES = "async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),s=await openBrowserNativePetStorage();try{return(await s.loadFiles()).map(f=>{let t='';for(const b of f.bytes)t+=String.fromCharCode(b);return{path:f.path,name:f.name,data:btoa(t)};});}finally{s.close();}}"
VISITOR = "R=>{const w=R.owners.world,s=w.global66aacc?.execution;if(!s)return null;for(const i of[0,1]){const p=s['field'+(0x3ce4+i*16).toString(16)].fieldc;if(!p)continue;const e=p.execution,v=w.nativeAdoptionRehome?.isVisitor(p);if(v)return{slot:i,name:String.fromCharCode(...e.field3696.slice(0,e.field3696.indexOf(0))),preview:(e.field39a8&0x200)!==0,status:w.nativeAdoptionRehome.status()};}return{none:true,status:w.nativeAdoptionRehome?.status()??null};}"
# The visitor, and the Adoption Center's Door (Sprite_Door, the Adoption sprite's +3d1c), in page coordinates.
PLACE = """async R=>{const {createNativePetRelativePoint}=await import('/petz/native-pet-relative-point.js');const {world}=R.owners,s=world.global66aacc?.execution;if(!s)return null;
 const a=[0,1].map(i=>s['field'+(0x3ce4+i*16).toString(16)].fieldc).find(p=>p&&world.nativeAdoptionRehome.isVisitor(p));if(!a)return null;
 const client=R.owners.windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect(),page=(x,y)=>({x:box.left+x*box.width/client.clientWidth,y:box.top+y*box.height/client.clientHeight});
 const d=s.field3d1c.execution,centre={x:(d.field3c68+d.field3c70)>>1,y:(d.field3c6c+d.field3c74)>>1},e=a.execution,p=createNativePetRelativePoint(world).relativePoint(a,{},a);
 return{state:a.stateMachine.field4,held:e.field3c38===world.global66a338,rect:[e.field140,e.field144,e.field148,e.field14c],view:[client.clientWidth,client.clientHeight],
  distance:Math.round(Math.hypot(p.field0-centre.x,p.field4-centre.y)),pet:page(p.field0,p.field4),door:page(centre.x,centre.y)};}"""
# The Door's lock (Want Door Locked, Shell +3f2; the Door follows it in +3c66) and its lock picture (+3c78).
LOCK = "R=>{const w=R.owners.world,d=w.global66aacc.execution.field3d1c.execution,client=R.owners.windows.clientElement(w.getShlGlobals().field540),b=client.getBoundingClientRect();return{shell:w.getShlGlobals().flag3f2,door:d.flag3c66,rect:[d.field3c78,d.field3c7c,d.field3c80,d.field3c84],x:b.left+((d.field3c78+d.field3c80)>>1)*b.width/client.clientWidth,y:b.top+((d.field3c7c+d.field3c84)>>1)*b.height/client.clientHeight};}"
# The three Adopted Petz folder-change flags (application globals +168..+16a, warning at activation 404450).
FOLDER_FLAGS = "R=>{const g=R.owners.world.getNativeApplicationGlobals();return[g.flag168,g.flag169,g.flag16a].map(v=>Number(v)&255);}"
SCRUFF = """async R=>{const {createNativePettingContact}=await import('/petz/native-petting-contact.js');const {world}=R.owners,s=world.global66aacc.execution;
 const a=[0,1].map(i=>s['field'+(0x3ce4+i*16).toString(16)].fieldc).find(p=>p&&world.nativeAdoptionRehome.isVisitor(p));if(!a)return null;
 const client=R.owners.windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect(),page=(x,y)=>({x:box.left+x*box.width/client.clientWidth,y:box.top+y*box.height/client.clientHeight});
 const e=a.execution,contact=createNativePettingContact(a,world),ball=contact.getModelBall(2);
 for(let y=Math.max(0,e.field144);y<Math.min(client.clientHeight,e.field14c);y+=2)for(let x=Math.max(0,e.field140);x<Math.min(client.clientWidth,e.field148);x+=2){
  if(contact.pickCartesianBall(e.field3080,{x:e.field140,y:e.field144},{x,y})===ball)return page(x,y);}return{missing:true};}"""


def start(context, origin, runtime):
    page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

    def poll(expression, arg=None, timeout=240):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            if state['phase'] is not None and page.evaluate(expression, arg): return  # None: the session is not published yet
            page.wait_for_timeout(50)
        raise AssertionError('Timed out waiting for ' + expression)

    tick = lambda: page.evaluate(SNAPSHOT)['tick']
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    assert native(page, AREA) == 'Adoption Center'
    return page, errors, poll, tick


def hold(page, poll, tick, point, phone):
    """Press and release over two native updates (mouse, or a touch on the phone)."""
    if phone:
        cdp = page.context.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': point['x'], 'y': point['y'], 'id': 1}]})
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); cdp.detach()
    else:
        page.mouse.move(point['x'], point['y']); page.mouse.down()
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
        page.mouse.up()


def tap(page, locator, phone):
    locator.wait_for(state='visible')
    if phone: locator.tap()
    else: locator.click()


# The pets whose bounds cover the middle of an Adoption Center slot button (Sprite_Adpt +3c60+slot*16), by name.
OVER_SLOT = """async(R,C,G,slot)=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {world,heap,manager}=R.owners,b=heap.bytes(world.global66aacc,0x3c60+slot*16,16),d=new DataView(b.buffer,b.byteOffset,16),x=(d.getInt32(0,true)+d.getInt32(8,true))>>1,y=(d.getInt32(4,true)+d.getInt32(12,true))>>1;
 return manager.actors.slice(0,manager.actorCount).filter(a=>{try{const e=a.execution;return isNativeBreedVtable(e.field0)&&e.field3b64===world.global66a820&&x>=e.field140&&x<e.field148&&y>=e.field144&&y<e.field14c;}catch{return false;}}).map(a=>{const t=a.execution.field3696;return String.fromCharCode(...t.slice(0,t.indexOf(0)))||'unnamed';});}"""


def pick_a_pet(page, poll, tick, phone=False):
    """Pick A Pet on the first free Adoption Center slot; returns the breed menu rows. A pet standing in front of the
    button takes the press, as it would a player's: only while a pet's bounds cover the button is the press repeated
    (eight times at most). A press that no pet could have taken must open the menu."""
    for attempt in range(8):
        slot = native(page, "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}")
        assert slot >= 0
        over = native(page, OVER_SLOT, slot)
        hold(page, poll, tick, native(page, BUTTON, ['global66aacc', 0x3c60 + slot * 16, None]), phone)
        try: poll("()=>document.querySelector('[data-native-popup=true]')!==null", timeout=240 if not over else 15); break
        except AssertionError:
            over += [name for name in native(page, OVER_SLOT, slot) if name not in over]
            if attempt == 7 or not over: raise AssertionError({'pickAPet': 'the menu did not open', 'slot': slot, 'attempt': attempt, 'petsOverTheButton': over})
    return slot, adoption_rows(page, with_disabled=True)


# The Adoption Center's two pet slots (Sprite_Adpt +3ce4, +3cf4): the pet there, whether it is out of its kennel
# (+3e0c clear), its species (+3ac8, 0 a cat) and its breed file. Given a slot, that slot's pet is remembered for PICKED.
SLOT_PETS = "(R,C,G,remember)=>{const s=R.owners.world.global66aacc.execution;return[0,1].map(i=>{const p=s['field'+(0x3ce4+i*16).toString(16)].fieldc;if(!p)return null;if(i===remember)G.adoptPicked=p;const e=p.execution;return{out:!(Number(e.flag3e0c)&255),species:e.field3ac8,breed:e.field0?.module?.container??null};});}"
# The pet remembered by SLOT_PETS, after Adopt Now: the same pet goes to the Family Room under the name it was given.
PICKED = "(R,C,G)=>{const p=G.adoptPicked,m=R.owners.manager,e=p.execution,b=e.field3696;delete G.adoptPicked;return{name:String.fromCharCode(...b.slice(0,b.indexOf(0))),present:m.actors.slice(0,m.actorCount).includes(p),species:e.field3ac8,breed:e.field0?.module?.container??null};}"


def adopt(page, poll, tick, breed, name, owner):
    """Pick A Pet, Adopt Now, the naming dialog and the pledge, for the one pet picked here. Adopt Now (4de7a0) asks a
    name for every pet that is out, slot 0 first, and a walk-in stray can hold the other slot: a name given to the
    first dialog would adopt the stray. Only the picked pet's dialog is answered, and it must name the picked breed;
    every other naming dialog is cancelled. Afterwards the pet that was picked must be the one carrying the name.
    Returns {'slot', 'species', 'breed'} of the adopted pet (species 0 is a cat; breed is its breed file)."""
    slot, menu = pick_a_pet(page, poll, tick)
    command = next(c for c, label, _ in menu if label == breed)
    choose_adoption(page, command)
    until = time.monotonic() + 60
    while not (native(page, SLOT_PETS, -1)[slot] or {}).get('out'):
        assert time.monotonic() < until, 'no adoption pet'
        page.wait_for_timeout(100)
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
    slots = native(page, SLOT_PETS, slot); order = [i for i, pet in enumerate(slots) if pet and pet['out']]
    assert slot in order, (slot, slots)
    hold(page, poll, tick, native(page, BUTTON, ['global66aacc', 0x3c80, None]), False)
    for index in order:
        naming = page.locator('[role=dialog][data-native-dialog-id="163"]'); naming.last.wait_for(timeout=60000)
        handle = naming.last.element_handle()
        if index == slot:
            asked = naming.last.inner_text(); assert breed in asked, (breed, asked)  # "... decided to adopt this <breed> ..."
            for control, value in (('1102', name), ('1103', owner)):
                naming.last.locator(f'[data-native-control-id="{control}"]').click()
                page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(value)
            naming.last.locator('[data-native-control-id="1"]').click()
            pledge = page.locator('[role=dialog][data-native-dialog-id="164"]'); pledge.wait_for(timeout=30000)
            pledge.locator('[data-native-control-id="1"]').click()
        else:
            naming.last.locator('[data-native-control-id="2"]').click()
        page.wait_for_function('e=>!e.isConnected', arg=handle, timeout=30000)
    deadline = time.monotonic() + 120
    while native(page, AREA) != 'Family Room':
        assert time.monotonic() < deadline, 'Adopt Now did not finish'
        assert page.locator('[role=dialog][data-native-dialog-id="163"]').count() == 0, ('a naming dialog nobody expected', order, native(page, SLOT_PETS, -1))
        page.wait_for_timeout(100)
    roster = []
    for _ in range(100):  # the worker's roster reaches the page snapshot a little later
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
        roster = native(page, ROSTER)
        if name in roster: break
    assert name in roster, (name, roster)
    picked = native(page, PICKED)
    assert picked == {'name': name, 'present': True, 'species': slots[slot]['species'], 'breed': slots[slot]['breed']}, (picked, slots[slot])
    return {'slot': slot, 'species': picked['species'], 'breed': picked['breed']}


def share_box(page, poll, tick):
    """Open Rehome a Pet, read its check box, close it."""
    open_rehome(page, poll, tick)
    page.locator('[data-rehoming=rehome] [role=option]').first.wait_for()
    checked = page.locator('[data-rehoming-share]').is_checked()
    page.get_by_role('button', name='Cancel').click()
    return checked


def reload_page(page, poll, tick):
    page.reload(); page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    if native(page, AREA) != 'Adoption Center': to_adoption_center(page, poll, tick)


def to_adoption_center(page, poll, tick):
    travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Adoption Center')


def server_pets(origin):
    with urllib.request.urlopen(origin + '/api/rehoming/pets') as response:
        return json.load(response)['pets']


# The pets whose bounds cover the middle of one side of the split Rehome row (native-adoption-rehome.js bounds), by name.
OVER_REHOME = """async(R,C,G,kind)=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {world,manager}=R.owners,r=world.nativeAdoptionRehome?.bounds(world.global66aacc.execution,kind);if(!r)return[];const x=(r.field0+r.field8)>>1,y=(r.field4+r.fieldc)>>1;
 return manager.actors.slice(0,manager.actorCount).filter(a=>{try{const e=a.execution;return isNativeBreedVtable(e.field0)&&e.field3b64===world.global66a820&&x>=e.field140&&x<e.field148&&y>=e.field144&&y<e.field14c;}catch{return false;}}).map(a=>{const t=a.execution.field3696;return String.fromCharCode(...t.slice(0,t.indexOf(0)))||'unnamed';});}"""


def press_rehome(page, poll, tick, phone=False, kind='adopt'):
    """Press one half ('adopt' or 'rehome') of the Adoption Center's split Rehome row and return its point and panel kind.
    A pet in front of the button (a stray, a visitor) takes the press, as it would a player's: only while a pet's
    bounds cover the button, before or right after the press, is the press repeated (eight times at most). A press
    that no pet could have taken must open the panel."""
    for attempt in range(8):
        point = native(page, REHOME, kind)
        assert point, 'no rehoming button'
        over = native(page, OVER_REHOME, kind)
        hold(page, poll, tick, point, phone)
        over += [name for name in native(page, OVER_REHOME, kind) if name not in over]
        try:
            page.locator('[data-rehoming] [role=dialog]').first.wait_for(timeout=5000 if over else 30000); break
        except PlaywrightTimeout:
            over += [name for name in native(page, OVER_REHOME, kind) if name not in over]
            if attempt == 7 or not over: raise AssertionError({'rehoming': 'the press opened no panel', 'kind': kind, 'attempt': attempt, 'petsOverTheButton': over})
    return point, page.locator('[data-rehoming]').first.get_attribute('data-rehoming')


def return_button(page):
    """The list and its messages offer the same way into the player's own roster."""
    button = page.locator('[data-rehoming=looking] [data-rehoming-choice=rehome]')
    button.wait_for()
    assert button.is_enabled() and button.text_content() == 'Rehome one of my Petz...'
    return button


def open_rehome(page, poll, tick, phone=False):
    point, kind = press_rehome(page, poll, tick, phone, 'rehome')
    assert kind == 'rehome', kind
    page.locator('[data-rehoming=rehome] [role=dialog]').wait_for(timeout=30000)
    return point


def return_pet(page, poll, tick, name, share, shot=None, remembered=False):
    open_rehome(page, poll, tick)
    page.locator(f'[data-rehoming=rehome] [role=option]:has-text("{name}")').click()
    box = page.locator('[data-rehoming-share]')
    assert box.count() == 1 and box.is_checked() == remembered, ('the box opens as last confirmed', remembered)
    box.set_checked(share)
    if shot: page.screenshot(path=str(OUT / f'{shot}-dialog.png'))
    page.get_by_role('button', name='Return Pet...').click()
    page.locator('[data-rehoming=confirm-return] [role=dialog]').wait_for()
    page.locator('[data-rehoming=confirm-return] p').first.wait_for()  # the text follows the pet's file, which a worker hands over a little later
    texts = page.locator('[data-rehoming=confirm-return] p').all_text_contents()
    assert any('cannot be undone' in t for t in texts) and any(name in t for t in texts), texts
    assert (any('Another player will be able to adopt' in t for t in texts)) == share, texts
    assert page.locator('[data-rehoming=confirm-return] canvas').count() == 1, 'the pet picture'
    portrait = page.locator('[data-rehoming=confirm-return] [data-rehoming-portrait]')
    assert portrait.locator('canvas').get_attribute('data-rehoming-picture') == 'pet' and portrait.locator('[data-rehoming-name]').text_content().startswith(f'{name} the '), 'the picture in its frame with the name under it, as in the lists'
    if shot: page.screenshot(path=str(OUT / f'{shot}-confirm.png'))
    page.get_by_role('button', name=f'Yes, return {name}').click()
    page.locator('[data-rehoming=done] [role=dialog]').wait_for(timeout=60000)
    done = page.locator('[data-rehoming=done] p').all_text_contents()
    page.get_by_role('button', name='OK').click()
    return done


# What can make the Door ignore a press on its lock (Sprite_Door::RunClicks 4e7510): the Door not yet active (+3c94), the
# Door or anything else held, or another sprite under the cursor taking the press first (a pet in front of the lock).
BLOCKERS = "R=>{try{const w=R.owners.world,h=R.owners.heap,d=w.global66aacc.execution.field3d1c,e=d.execution,name=a=>{if(!a)return null;const b=h.bytes(a,0x3696,32);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));},x=(e.field3c78+e.field3c80)>>1,y=(e.field3c7c+e.field3c84)>>1,m=w.global66a810;return{active:e.flag3c94,held:name(e.field3c38),cursorHolds:name(w.global66a088.fieldc),over:h.pointerWords(m.field4c).slice(0,m.field50).filter(a=>a&&a!==d&&a.execution.field3b64===e.field3b64&&x>=a.execution.field140&&x<a.execution.field148&&y>=a.execution.field144&&y<a.execution.field14c).map(name)};}catch(error){return{error:String(error)};}}"


def lock_door(page, poll, tick, phone=False):
    """Click the lock on the Adoption Center's Door, as a player does. The original ignores the press while the Door
    is still moving (its filmstrip is not idle) or a pet stands over the lock and takes it, as it would a player's:
    both pass, so the press is repeated for up to 60 rounds of 12 updates."""
    for attempt in range(60):
        state = native(page, LOCK)
        if state['shell'] and state['door']: return state
        if state['rect'][2] > state['rect'][0]:  # the Door's geometry is set; a Door still moving ignores the click
            hold(page, poll, tick, state, phone)
        ticks(page, poll, tick, 10)
    raise AssertionError({'lock': native(page, LOCK), 'blockers': native(page, BLOCKERS)})


def refocus(page, poll, tick):
    """Focus out of the game, then click back into the game (the sky): no folder-change warning may follow."""
    page.evaluate("()=>{let b=document.getElementById('rehoming-check-outside');if(!b){b=document.createElement('button');b.id='rehoming-check-outside';b.textContent='outside';document.body.append(b);}b.focus();}")
    page.wait_for_timeout(500)
    point = native(page, "R=>{const c=R.owners.windows.clientElement(R.owners.world.getShlGlobals().field540),b=c.getBoundingClientRect();return{x:b.left+b.width*0.55,y:b.top+b.height*0.04};}")
    page.mouse.click(point['x'], point['y'])
    ticks(page, poll, tick, 40)
    assert page.locator('[role=dialog][data-native-dialog-id]').count() == 0, page.locator('[role=dialog][data-native-dialog-id]').first.text_content()
    assert page.evaluate(SNAPSHOT)['phase'] == 'playing'
    flags = native(page, FOLDER_FLAGS)
    assert flags == [0, 0, 0], flags
    return flags


def ticks(page, poll, tick, count):
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + count)


# The side panel of a list dialog ('rehome' or 'looking'): rectangles, the picture (pet or none, its colours, a hash of its pixels),
# the name under it, the Petz Info rows, the reason line, and the dialog's buttons.
PANEL = """kind=>{const o=document.querySelector(`[data-rehoming=${kind}]`),d=o.querySelector('[role=dialog]'),r=e=>{const b=e.getBoundingClientRect();return[b.left,b.top,b.right,b.bottom].map(v=>Math.round(v*100)/100);},side=o.querySelector('[data-rehoming-side]'),c=side.querySelector('canvas'),p=c.getContext('2d').getImageData(0,0,108,80).data,seen=new Set();let hash=2166136261;
 for(let i=0;i<p.length;i+=4){seen.add(p[i]<<16|p[i+1]<<8|p[i+2]);for(let k=0;k<3;k++)hash=Math.imul(hash^p[i+k],16777619)>>>0;}const cells=[...side.querySelectorAll('[data-rehoming-info] span')].map(s=>s.textContent),rows=[];for(let i=0;i+1<cells.length;i+=2)rows.push([cells[i],cells[i+1]]);
 return{viewport:[innerWidth,innerHeight],dialog:r(d),list:r(o.querySelector('[role=listbox]')),side:r(side),canvas:r(c),picture:c.dataset.rehomingPicture,colours:seen.size,hash,name:side.querySelector('[data-rehoming-name]').textContent,rows,text:side.querySelector('[data-rehoming-info]').textContent,
  reason:side.querySelector('[data-rehoming-reason]').textContent,chosen:[...o.querySelectorAll('[role=option][aria-selected=true]')].map(e=>e.textContent),buttons:Object.fromEntries([...d.querySelectorAll('button.nd-push')].map(b=>[b.textContent,{disabled:b.disabled,rect:r(b)}])),optionHeights:[...o.querySelectorAll('[role=option]')].map(e=>Math.round(e.getBoundingClientRect().height))};}"""
PROFILE = '[data-native-dialog-id="183"]'
# The Case slot (0 or 1) that holds a pet.
CASE_SLOT = "R=>{const s=R.owners.world.global66ab54.execution;return[s.field3d98.fieldc,s.field3da8.fieldc].findIndex(p=>p);}"


def pixels(page, rect):
    """The page's pixels in a rectangle [left, top, right, bottom], as rows of colours."""
    return decode_png(page.screenshot(clip={'x': round(rect[0]), 'y': round(rect[1]), 'width': round(rect[2] - rect[0]), 'height': round(rect[3] - rect[1])}))


def same_picture(first, second):
    """Whether the middle 90x60 pixels of the first 108x80 picture are in the second at the same place, give or take a frame's width."""
    block = [row[9:99] for row in first[10:70]]
    return any(all(second[10 + dy + j][9 + dx:99 + dx] == block[j] for j in range(60)) for dy in range(-4, 5) for dx in range(-4, 5))


def profile_rows(text):
    """The Petz Info lines about the pet itself: breed, gender, adopted or born, age, spayed or neutered, pregnant."""
    rows = []
    for number, line in enumerate(text.replace('\r', '').split('\n')):
        match = re.match(r'^\s*(.*?)\s*\t+\s*(.*?)\s*$', line)
        if number in (1, 2, 3, 4, 5, 7) and match and match[1] and match[2]: rows.append([match[1], match[2]])
    return rows


def rename_owned_pet(page, name, replacement):
    # The Petz Profile command selects a roster row even when the pet is in the Case.
    index = native(page, ROSTER).index(name)
    native(page, "(R,C,G,id)=>R.owners.messages.hostServices.postMessageA(R.owners.world.getShlGlobals().field540,0x111,id,0)", 28000 + index)
    profile = page.locator(PROFILE)
    profile.locator('[data-native-control-id="1315"]').click(timeout=60000)
    rename = page.locator('[data-native-dialog-id="160"]')
    field = rename.locator('[data-native-control-id="1102"]')
    assert field.input_value() == name and field.is_editable()
    field.fill(replacement)
    rename.locator('[data-native-control-id="1"]').click()
    rename.wait_for(state='detached', timeout=60000)
    profile.locator('[data-native-control-id="1"]').click()
    profile.wait_for(state='detached', timeout=60000)


def profile_of(page, poll, tick, name, shot):
    """The game's own Petz Profile of a pet in the Case (opened on the Case slot of the pet that is out, then its Pick A Pet):
    the title, the Petz Info lines about the pet, and the pixels of its picture."""
    slot = native(page, CASE_SLOT); assert slot >= 0, 'no pet in a Case slot'
    press_native(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * slot)
    profile = page.locator(PROFILE); profile.wait_for(state='visible', timeout=60000)
    profile.locator('[data-native-control-id="1186"]').click()
    popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
    popup.locator('[data-command-id]', has_text=f'{name} the ').click(); popup.wait_for(state='detached', timeout=60000)
    text = "e=>e.value??e.textContent"
    until = time.monotonic() + 30
    while not profile.locator('[data-native-control-id="1183"]').evaluate(text).startswith(name):
        assert time.monotonic() < until, profile.locator('[data-native-control-id="1183"]').evaluate(text)
        page.wait_for_timeout(100)
    page.wait_for_timeout(800); page.mouse.move(5, 5); page.screenshot(path=str(OUT / f'{shot}-profile.png'))
    box = profile.locator('[data-native-control-id="1182"]').bounding_box()
    shown = {'title': profile.locator('[data-native-control-id="1183"]').evaluate(text), 'rows': profile_rows(profile.locator('[data-native-control-id="1185"]').evaluate(text)),
             'picture': pixels(page, [box['x'], box['y'], box['x'] + box['width'], box['y'] + box['height']])}
    profile.locator('[data-native-control-id="1"]').click(); profile.wait_for(state='detached', timeout=60000)
    return shown


def show(page, kind, name, phone=False):
    """Show a pet's row in the side panel (a row that cannot be chosen is shown too) and wait until the pet is loaded."""
    row = page.locator(f'[data-rehoming={kind}] [role=option]:has-text("{name}")'); row.wait_for()
    if phone: row.tap(force=True)
    else: row.click(force=True)
    page.wait_for_function("([kind,name])=>{const s=document.querySelector(`[data-rehoming=${kind}] [data-rehoming-side]`);return s?.dataset.rehomingLoaded==='true'&&s.querySelector('[data-rehoming-name]')?.textContent.startsWith(name);}", arg=[kind, name], timeout=30000)
    return page.evaluate(PANEL, kind)


def on_phone(page, kind, primary):
    """Phone layout of a list dialog: inside the screen, 44-pixel rows and buttons, and the list, the picture and the
    footer actions all reachable (each can be scrolled to and then lies inside the screen)."""
    state = page.evaluate(PANEL, kind); width, height = state['viewport']; d = state['dialog']
    assert d[0] >= 0 and d[1] >= 0 and d[2] <= width and d[3] <= height, ('dialog inside the screen', state['dialog'], state['viewport'])
    assert all(h >= 44 for h in state['optionHeights']) and all(v['rect'][3] - v['rect'][1] >= 43.5 for v in state['buttons'].values()), (state['optionHeights'], state['buttons'])
    reached = {}
    panel = page.locator(f'[data-rehoming={kind}]')
    for label, locator in (('list', panel.locator('[role=option]').first), ('picture', panel.locator('[data-rehoming-side] canvas')),
                           ('button', panel.get_by_role('button', name=primary, exact=True)), ('rehome', return_button(page))):
        locator.scroll_into_view_if_needed(); box = locator.bounding_box(); reached[label] = box
        assert box['x'] >= 0 and box['y'] >= 0 and box['x'] + box['width'] <= width + 0.5 and box['y'] + box['height'] <= height + 0.5, (label, box, state['viewport'])
    return {'dialog': d, 'viewport': state['viewport'], 'reached': reached}


def open_looking(page, poll, tick, phone=False):
    """Petz Looking for a Home opens first when rehoming between players is on."""
    _, kind = press_rehome(page, poll, tick, phone)
    assert kind == 'looking', kind
    # The return button is usable before the server has answered.
    panel = page.locator('[data-rehoming=looking]')
    panel.locator('[role=listbox][aria-busy=false]').or_(panel.get_by_role('button', name='OK', exact=True)).wait_for()
    return return_button(page)


def meet(page, poll, tick, name, phone=False, shot=None):
    open_looking(page, poll, tick, phone)
    tap(page, page.locator(f'[data-rehoming=looking] [role=option]:has-text("{name}")'), phone)
    if shot: page.screenshot(path=str(OUT / f'{shot}-looking.png'))
    tap(page, page.get_by_role('button', name='Meet This Pet'), phone)
    page.locator('[data-rehoming=looking]').wait_for(state='detached', timeout=60000)
    until = time.monotonic() + 60
    while True:
        visitor = native(page, VISITOR)
        if visitor and not visitor.get('none'): break
        assert time.monotonic() < until, visitor
        page.wait_for_timeout(100)
    assert visitor['name'] == name and visitor['preview'] and visitor['status']['outcome'] is None, visitor
    notice = page.locator('[data-game-status]').text_content()
    assert f'{name} is visiting for' in notice, notice
    ticks(page, poll, tick, 30)
    if shot: page.screenshot(path=str(OUT / f'{shot}-visitor.png'))
    return visitor


def wait_listed(origin, name, present, timeout=120):
    until = time.monotonic() + timeout
    while ([p['name'] for p in server_pets(origin)] == [name]) != present:
        assert time.monotonic() < until, (name, present, server_pets(origin))
        time.sleep(0.5)


def wait_home(page, timeout=180):
    until = time.monotonic() + timeout
    while True:
        visitor = native(page, VISITOR)
        if visitor and visitor.get('none'): return visitor
        assert time.monotonic() < until, visitor
        page.wait_for_timeout(250)


def drop_at_door(page, poll, tick):
    """Carry the visitor by its scruff (right button) to the Adoption Center's Door and let go (State 10 -> 13)."""
    for attempt in range(120):
        point = native(page, SCRUFF)
        assert point is not None, {'visitor gone before it was carried': native(page, VISITOR)}
        if not point.get('missing'):
            page.mouse.move(point['x'], point['y']); page.mouse.down(button='right'); ticks(page, poll, tick, 4)
            state = native(page, PLACE)
            if state and state['state'] == 9 and state['held']: break
            page.mouse.up(button='right')
        ticks(page, poll, tick, 3)
    else:
        raise AssertionError({'grab': native(page, PLACE)})
    for _ in range(200):
        state = native(page, PLACE)
        assert state['state'] == 9 and state['held'], state
        if state['distance'] < 20: break
        point = {'x': point['x'] + max(-12, min(12, state['door']['x'] - state['pet']['x'])), 'y': point['y'] + max(-12, min(12, state['door']['y'] - state['pet']['y']))}
        page.mouse.move(point['x'], point['y']); ticks(page, poll, tick, 1)
    ticks(page, poll, tick, 4)
    page.mouse.up(button='right')


def visitor_out(page, timeout=60):
    """Adopt Now (4de7a0) names only the slot pets that are out (+3e0c clear): wait until the visitor has come out of the
    Door, as adopt() waits for the pet it picked, before Adopt Now is pressed."""
    until = time.monotonic() + timeout
    while True:
        visitor = native(page, VISITOR)
        if visitor and not visitor.get('none') and (native(page, SLOT_PETS, -1)[visitor['slot']] or {}).get('out'): return visitor
        assert time.monotonic() < until, {'visitor not out': visitor, 'place': native(page, PLACE)}
        page.wait_for_timeout(100)


def adopt_visitor(page, poll, tick, offered_name, new_name=None, shot=None):
    """Keep the visitor's offered name or enter a replacement. Decline other slot pets."""
    visitor_out(page)
    hold(page, poll, tick, native(page, BUTTON, ['global66aacc', 0x3c80, None]), False)
    shown, deadline = None, time.monotonic() + 120
    while native(page, AREA) != 'Family Room':
        assert time.monotonic() < deadline, 'Adopt Now did not finish'
        dialog = page.locator('[role=dialog][data-native-dialog-id]')
        if dialog.count():
            identity = dialog.last.get_attribute('data-native-dialog-id')
            field = page.locator('[role=dialog] [data-native-control-id="1102"]').last
            if identity == '163' and shown is None and field.input_value() == offered_name:
                shown = {'name': field.input_value(), 'disabled': field.is_disabled(), 'owner': page.locator('[role=dialog] [data-native-control-id="1103"]').last.input_value()}
                assert field.is_editable(), shown
                if new_name is not None:
                    field.fill(new_name)
                if shot: page.screenshot(path=str(OUT / f'{shot}-naming.png'))
                page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
            elif identity == '163':
                page.locator('[role=dialog] [data-native-control-id="2"]').last.click()
        page.wait_for_timeout(100)
    return shown


def run(browser, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    directory = Path(tempfile.mkdtemp(prefix='petz-rehoming-'))
    result = {'runtime': runtime}
    # The names player A types for the three pets it adopts, by role (tests/petz/test-pets.js ADOPTION_NAMES).
    test_names = names()
    first, second, third = (test_names[role] for role in ('adopted', 'secondAdopted', 'thirdAdopted'))

    def serve(enabled):
        base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'fps': 20},
                           rehoming_config=RehomingConfig(enabled=enabled, directory=directory / ('on' if enabled else 'off')))
        class Handler(base):
            def log_message(self, *args): pass
        server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
        return server, f'http://127.0.0.1:{server.server_port}'

    server, origin = serve(True)
    a_context = browser.new_context(viewport={'width': 1200, 'height': 900})
    b_context = browser.new_context(viewport={'width': 1200, 'height': 900})
    c_context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    try:
        a, a_errors, a_poll, a_tick = start(a_context, origin, runtime)
        a.screenshot(path=str(OUT / f'desktop-{runtime}-button.png'))
        geometry = native(a, REHOME); result['button'] = geometry
        assert geometry['adopt'][0] == geometry['row'][0] and geometry['adopt'][2] + 1 == geometry['rehome'][0] and geometry['rehome'][2] == geometry['row'][2], geometry
        # A pet out in a room cannot be returned (the Petz Profile's Return rule); Adopt Now puts
        # the pets that were out away, so the first pet is put away when the second is adopted.
        adopt(a, a_poll, a_tick, 'Calico', first, 'Owner Alpha')
        to_adoption_center(a, a_poll, a_tick)
        adopt(a, a_poll, a_tick, 'Siamese', second, 'Owner Alpha')
        # The game's own Petz Profile of the first pet, for its picture and its words.
        profile = profile_of(a, a_poll, a_tick, first, f'desktop-{runtime}')
        assert profile['title'] == f'{first} the Calico' and [r[0] for r in profile['rows'][:5]] == ['Breed:', 'Gender:', 'Adopted:', 'Age:', profile['rows'][4][0]] and profile['rows'][4][0] in ('Spayed:', 'Neutered:'), profile['rows']
        to_adoption_center(a, a_poll, a_tick)
        # The list opens directly, including when no pets have been shared yet.
        rehome = open_looking(a, a_poll, a_tick)
        a.locator('[data-rehoming=looking]').get_by_role('button', name='OK', exact=True).wait_for()
        a.screenshot(path=str(OUT / f'desktop-{runtime}-looking-empty.png'))
        # One pointer position reaches both switches, including the empty list.
        bounds = rehome.bounding_box()
        x, y = bounds['x'] + bounds['width'] / 2, bounds['y'] + bounds['height'] / 2
        a.mouse.click(x, y)
        back = a.locator('[data-rehoming=rehome] [data-rehoming-choice=adopt]')
        back.wait_for()
        assert back.text_content() == 'Petz Looking for a Home'
        a.mouse.click(x, y)
        rehome.wait_for()
        rehome.press('Escape'); a.locator('[data-rehoming]').wait_for(state='detached'); ticks(a, a_poll, a_tick, 4)
        # A failed list request must still let the player reach their own pets.
        a.route('**/api/rehoming/pets', lambda route: route.fulfill(status=503, json={'error': 'busy'}), times=1)
        with a.expect_response('**/api/rehoming/pets') as response:
            rehome = open_looking(a, a_poll, a_tick)
        assert response.value.status == 503
        rehome.press('Enter'); a.locator('[data-rehoming=rehome] [role=dialog]').wait_for(timeout=30000)
        a.locator('[data-rehoming=rehome] [role=option]').nth(1).wait_for()
        rows = a.locator('[data-rehoming=rehome] [role=option]').all_text_contents()
        # adopt() names only the pet it picked (a walk-in stray in the other slot is declined), so the breeds are fixed.
        assert rows == [f'{first} the Calico', f'{second} the Siamese (out: put {second} away in the Case first)'], rows
        # The side panel: a hint, then the pet of the row shown, in a dialog that keeps its size.
        empty = a.evaluate(PANEL, 'rehome'); assert (empty['text'], empty['picture'], empty['name'], empty['rows']) == ('Choose a pet to see it here.', 'none', '', []), empty
        first_shown = show(a, 'rehome', first); a.screenshot(path=str(OUT / f'desktop-{runtime}-rehome-panel.png'))
        assert first_shown['name'] == f'{first} the Calico' and first_shown['rows'] == profile['rows'] and first_shown['reason'] == '' and first_shown['chosen'] == [f'{first} the Calico'] and not first_shown['buttons']['Return Pet...']['disabled'], (first_shown, profile['rows'])
        assert first_shown['picture'] == 'pet' and first_shown['colours'] > 8 and same_picture(profile['picture'], pixels(a, first_shown['canvas'])), ('the picture the Petz Profile shows', first_shown['colours'])
        second_shown = show(a, 'rehome', second); a.screenshot(path=str(OUT / f'desktop-{runtime}-rehome-panel-out.png'))
        assert second_shown['name'] == f'{second} the Siamese' and f'out: put {second} away' in second_shown['reason'] and second_shown['chosen'] == [] and second_shown['buttons']['Return Pet...']['disabled'], second_shown
        assert second_shown['picture'] == 'pet' and second_shown['colours'] > 8 and second_shown['hash'] != first_shown['hash'] and [r[0] for r in second_shown['rows'][:4]] == ['Breed:', 'Gender:', 'Adopted:', 'Age:'] and second_shown['rows'][0][1] == 'Siamese', second_shown
        assert empty['dialog'] == first_shown['dialog'] == second_shown['dialog'] and empty['side'] == first_shown['side'] == second_shown['side'], ('one fixed size', empty['dialog'], first_shown['dialog'], second_shown['dialog'])
        result['panel'] = {'profile': profile['rows'], 'dialog': first_shown['dialog'], 'colours': [first_shown['colours'], second_shown['colours']]}
        a.get_by_role('button', name='Cancel').click()
        done = return_pet(a, a_poll, a_tick, first, True, shot=f'desktop-{runtime}')
        listed = server_pets(origin)
        assert native(a, ROSTER) == [second] and len(listed) == 1 and listed[0]['name'] == first and set(listed[0]) == {'id', 'name', 'breed', 'species'}, (listed, done)
        assert [f for f in a.evaluate(FILES) if f['name'].lower().startswith(first.lower())] == [], 'no file left with player A'
        stored = list((directory / 'on' / 'available').glob('*.pet'))
        assert len(stored) == 1 and b'Owner Alpha' not in stored[0].read_bytes() and b'Adoption Center' not in stored[0].read_bytes()
        listing_id = listed[0]['id']
        offered = stored[0].read_bytes()
        offered_female = read_pet(offered)['facts']['female']
        # The box remembers the last confirmed choice: across openings and a page reload.
        assert share_box(a, a_poll, a_tick) is True
        reload_page(a, a_poll, a_tick)
        assert share_box(a, a_poll, a_tick) is True and a.evaluate("()=>localStorage.getItem('petz-port.rehome-share')") == 'true'
        result['shared'] = {'done': done, 'listed': listed}
        adopt(a, a_poll, a_tick, 'Calico', third, 'Owner Alpha')
        to_adoption_center(a, a_poll, a_tick)
        done = return_pet(a, a_poll, a_tick, second, False, remembered=True)
        assert share_box(a, a_poll, a_tick) is False
        assert native(a, ROSTER) == [third] and [p['name'] for p in server_pets(origin)] == [first], done
        assert [f for f in a.evaluate(FILES) if f['name'].lower().startswith(second.lower())] == []
        result['private'] = {'done': done, 'folderFlags': refocus(a, a_poll, a_tick)}

        # B meets the pet: it comes out of the Door as a visitor and is claimed (off the list).
        b, b_errors, b_poll, b_tick = start(b_context, origin, runtime)
        # The receiving household already has a different pet with the offered name.
        adopt(b, b_poll, b_tick, 'Siamese', first, 'Owner Beta')
        to_adoption_center(b, b_poll, b_tick)
        c, c_errors, c_poll, c_tick = start(c_context, origin, runtime)
        # Both lock the Door: a visitor still comes out, can be sent back and goes back by itself.
        result['lock'] = [lock_door(b, b_poll, b_tick), lock_door(c, c_poll, c_tick, True)]
        # Pick A Pet's breed menu no longer has the row: the button is the one way in.
        _, menu = pick_a_pet(b, b_poll, b_tick)
        assert 0xef02 not in [m[0] for m in menu] and not any('Looking for a Home' in m[1] for m in menu) and menu[0][:2] == [0xef01, 'Random'], menu[:3]
        b.mouse.click(5, 5); b_poll("()=>document.querySelector('[data-native-popup=true]')===null")
        # The list's side panel: the listed pet as the server previews it, worded by this game.
        open_looking(b, b_poll, b_tick)
        empty = b.evaluate(PANEL, 'looking'); assert (empty['text'], empty['picture']) == ('Choose a pet to see it here.', 'none'), empty
        listed = show(b, 'looking', first); b.screenshot(path=str(OUT / f'desktop-{runtime}-looking-panel.png'))
        assert listed['name'] == f'{first} the Calico' and listed['rows'][:-1] == profile['rows'] and listed['rows'][-1][0] == 'Waiting since:' and listed['rows'][-1][1], (listed['rows'], profile['rows'])
        assert listed['picture'] == 'pet' and listed['hash'] == first_shown['hash'] and listed['hash'] != second_shown['hash'] and empty['dialog'] == listed['dialog'] and not listed['buttons']['Meet This Pet']['disabled'], (listed, first_shown['hash'])
        result['lookingPanel'] = {'rows': listed['rows'], 'dialog': listed['dialog']}
        b.get_by_role('button', name='Cancel').click()
        visitor = meet(b, b_poll, b_tick, first, shot=f'desktop-{runtime}')
        assert server_pets(origin) == [] and len(list((directory / 'on' / 'claimed').glob('*.pet'))) == 1
        result['visit'] = visitor
        # The visitor message keeps the return action and replaces Meet This Pet with OK.
        open_looking(b, b_poll, b_tick)
        blocked = b.locator('[data-rehoming=looking]')
        assert 'already visiting' in blocked.text_content() and not blocked.get_by_role('button', name='Meet This Pet').count()
        b.screenshot(path=str(OUT / f'desktop-{runtime}-looking-visitor.png'))
        blocked.get_by_role('button', name='OK', exact=True).click(); blocked.wait_for(state='detached')
        # A third player sees an empty list and can open their own roster by touch.
        rehome = open_looking(c, c_poll, c_tick, phone=True)
        empty = c.locator('[data-rehoming=looking]')
        assert 'No petz are looking for a home right now.' in empty.text_content()
        empty.get_by_role('button', name='OK', exact=True).wait_for()
        c.wait_for_function("()=>[...document.querySelectorAll('[data-rehoming=looking] button.nd-push')].every(b=>b.getBoundingClientRect().height>=43.5)")
        assert empty.locator('[role=dialog]').evaluate('d=>{const r=d.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;}')
        c.screenshot(path=str(OUT / f'phone-{runtime}-looking-empty.png'))
        # The phone layout applies its own scale and sticky buttons on the next frame.
        # Keep tapping the same point as each empty roster finishes loading.
        bounds = rehome.bounding_box()
        x, y = bounds['x'] + bounds['width'] / 2, bounds['y'] + bounds['height'] / 2
        for target in ('rehome', 'looking', 'rehome'):
            c.touchscreen.tap(x, y)
            panel = c.locator(f'[data-rehoming={target}]')
            panel.get_by_role('button', name='OK', exact=True).wait_for()
            switch = panel.locator('[data-rehoming-choice]')
            switch.evaluate('async () => { await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame) }')
            box = switch.bounding_box()
            assert abs(box['x'] - bounds['x']) <= 1 and abs(box['y'] - bounds['y']) <= 1, (bounds, box)
        tap(c, c.locator('[data-rehoming=rehome]').get_by_role('button', name='OK', exact=True), True)
        c.locator('[data-rehoming]').wait_for(state='detached')
        # B sends it back through the Door: it goes in and is listed again.
        drop_at_door(b, b_poll, b_tick)
        result['door'] = wait_home(b)
        wait_listed(origin, first, True)

        # C (phone) meets it: the naming dialog is prefilled; cancelled, the visit goes on, its clock held
        # while the dialog was open; at the limit (30 seconds here) it goes back in by itself.
        # The list and its side panel at both phone sizes, with the pet shown.
        open_looking(c, c_poll, c_tick, phone=True)
        c.wait_for_function("()=>[...document.querySelectorAll('[data-rehoming=looking] button.nd-push')].every(b=>b.getBoundingClientRect().height>=43.5)")  # the phone layout has reached the new buttons
        bare = c.evaluate(PANEL, 'looking')
        small = show(c, 'looking', first, phone=True); assert small['picture'] == 'pet' and small['hash'] == first_shown['hash'] and small['rows'][:-1] == profile['rows'], small
        assert bare['dialog'] == small['dialog'] and bare['side'] == small['side'], ('one size on the phone too', bare['dialog'], small['dialog'], bare['side'], small['side'])
        result['phone'] = {}
        for width, height in ((390, 844), (844, 390)):
            c.set_viewport_size({'width': width, 'height': height}); c.wait_for_timeout(900)
            result['phone'][f'{width}x{height}'] = on_phone(c, 'looking', 'Meet This Pet'); c.screenshot(path=str(OUT / f'phone-{runtime}-looking-panel-{width}x{height}.png'))
        c.set_viewport_size({'width': 390, 'height': 844}); c.wait_for_timeout(900)
        c.locator('[data-rehoming=looking]').get_by_role('button', name='Cancel').scroll_into_view_if_needed(); tap(c, c.locator('[data-rehoming=looking]').get_by_role('button', name='Cancel'), True); c.locator('[data-rehoming]').wait_for(state='detached')
        # A preview whose picture is damaged on the way: the empty frame, the pet's lines all the same, and the pet can still be met.
        def damaged(route):
            response = route.fetch(); body = response.json(); body['picture'] = body['picture'][:4000]; route.fulfill(response=response, json=body)
        c.route('**/api/rehoming/pets/*/preview', damaged)
        open_looking(c, c_poll, c_tick, phone=True)
        broken = show(c, 'looking', first, phone=True); c.screenshot(path=str(OUT / f'phone-{runtime}-looking-no-picture.png'))
        assert broken['picture'] == 'none' and broken['colours'] == 1 and broken['rows'][:-1] == profile['rows'] and not broken['buttons']['Meet This Pet']['disabled'], broken
        assert broken['dialog'] == small['dialog'] and broken['side'] == small['side'], ('the same size with the empty frame', broken['dialog'], small['dialog'])
        c.unroute('**/api/rehoming/pets/*/preview')
        c.locator('[data-rehoming=looking]').get_by_role('button', name='Cancel').scroll_into_view_if_needed(); tap(c, c.locator('[data-rehoming=looking]').get_by_role('button', name='Cancel'), True); c.locator('[data-rehoming]').wait_for(state='detached')
        visitor = meet(c, c_poll, c_tick, first, phone=True, shot=f'phone-{runtime}')
        assert server_pets(origin) == []
        visitor_out(c)
        adopt_now = native(c, BUTTON, ['global66aacc', 0x3c80, None]); adopt_at = [(adopt_now['rect'][0] + adopt_now['rect'][2]) // 2, (adopt_now['rect'][1] + adopt_now['rect'][3]) // 2]
        over = native(c, PETS_AT, adopt_at); hold(c, c_poll, c_tick, adopt_now, True)
        prefilled = None
        until = time.monotonic() + 60
        while prefilled is None:
            if time.monotonic() >= until:  # say what stood at the button: a pet in front of it takes the press
                c.screenshot(path=str(OUT / f'failure-{runtime}-phone-adopt-now.png'))
                raise AssertionError({'naming dialog': 'none in 60 s', 'adoptNow': adopt_now, 'petsOverItAtThePress': over, 'petsOverItNow': native(c, PETS_AT, adopt_at), 'visitor': native(c, VISITOR)})
            if c.locator('[role=dialog][data-native-dialog-id="163"]').count():
                value = c.locator('[role=dialog] [data-native-control-id="1102"]').last.input_value()
                if value == first:
                    prefilled = value; held = native(c, VISITOR)['status']['seconds']
                    c.screenshot(path=str(OUT / f'phone-{runtime}-naming.png'))
                    c.wait_for_timeout(3000)
                    assert native(c, VISITOR)['status']['seconds'] == held, 'the visit clock waits while the dialog is open'
                tap(c, c.locator('[role=dialog] [data-native-control-id="2"]').last, True)
            c.wait_for_timeout(100)
        result['timeout'] = wait_home(c, 240)
        wait_listed(origin, first, True)
        # The notice comes only when the pet went home by itself (Goal 25), not when it was removed.
        c.locator('[data-game-status]:has-text("went back into the Adoption Center")').wait_for(timeout=10000)
        assert native(c, LOCK)['shell'] == 1 and native(b, LOCK)['shell'] == 1, 'the lock is the players\' own and stays'

        # A opens the list; B meets the pet first; A is told it was already taken.
        open_looking(a, a_poll, a_tick)
        a.locator(f'[data-rehoming=looking] [role=option]:has-text("{first}")').click()
        meet(b, b_poll, b_tick, first)
        a.get_by_role('button', name='Meet This Pet').click()
        try:
            a.locator('[data-rehoming=looking] [role=alert]:has-text("already adopted")').wait_for(timeout=30000)
        except Exception:
            a.screenshot(path=str(OUT / f'failure-{runtime}-third.png'))
            raise AssertionError({'alert': a.locator('[data-rehoming] [role=alert]').all_text_contents(), 'panels': a.evaluate("()=>[...document.querySelectorAll('[data-rehoming]')].map(e=>e.dataset.rehoming+': '+e.textContent)")})
        result['third'] = a.locator('[data-rehoming=looking] [role=alert]').text_content()
        a.get_by_role('button', name='Cancel').click()
        adopted_name = third
        shown = adopt_visitor(b, b_poll, b_tick, first, adopted_name, shot=f'desktop-{runtime}')
        assert shown and shown['name'] == first and not shown['disabled'], shown
        until = time.monotonic() + 60
        while adopted_name not in native(b, ROSTER):
            assert time.monotonic() < until, native(b, ROSTER)
            b.wait_for_timeout(200)
        assert sorted(native(b, ROSTER)) == sorted([first, adopted_name]), native(b, ROSTER)
        b_files = [f for f in b.evaluate(FILES) if f['name'] == f'{adopted_name}.pet']
        assert len(b_files) == 1 and server_pets(origin) == [], server_pets(origin)
        backups = list((directory / 'on' / 'adopted').glob(f'{listing_id}.*.pet'))
        assert len(backups) == 1 and backups[0].read_bytes() == offered
        assert list((directory / 'on').rglob('*.pet')) == backups
        kept = base64.b64decode(b_files[0]['data'])
        assert b'Owner Alpha' not in kept and kept[2:3 + len(adopted_name)] == adopted_name.encode() + b'\0'
        assert read_pet(kept)['facts']['female'] == offered_female
        result['adoptedFlags'] = refocus(b, b_poll, b_tick)
        b.reload(); b.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        b_poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert sorted(native(b, ROSTER)) == sorted([first, adopted_name]), native(b, ROSTER)
        result['adopted'] = {'shown': shown, 'roster': native(b, ROSTER), 'bytes': len(kept)}
        renamed = test_names['fourthAdopted']
        rename_owned_pet(b, adopted_name, renamed)
        records = {record['name']: record for record in b.evaluate(FILES)}
        assert f'{adopted_name}.pet' not in records and f'{first}.pet' in records, records.keys()
        renamed_bytes = base64.b64decode(records[f'{renamed}.pet']['data'])
        assert renamed_bytes[2:3 + len(renamed)] == renamed.encode() + b'\0'
        assert read_pet(renamed_bytes)['facts']['female'] == offered_female
        b.reload(); b.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        b_poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert sorted(native(b, ROSTER)) == sorted([first, renamed]), native(b, ROSTER)
        result['profileRename'] = {'name': renamed, 'roster': native(b, ROSTER)}
        open_looking(c, c_poll, c_tick, phone=True)
        assert 'No petz are looking for a home right now.' in c.locator('[data-rehoming=looking]').text_content()
        assert not a_errors and not b_errors and not c_errors, (a_errors, b_errors, c_errors)
    finally:
        a_context.close(); b_context.close(); c_context.close(); server.shutdown(); server.server_close()

    server, origin = serve(False)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        config = page.evaluate("async()=>(await fetch('/api/runtime-config')).json()")
        status = page.evaluate("async()=>(await fetch('/api/rehoming/pets')).status")
        assert 'rehoming' not in config and status == 404, (config, status)
        adopt(page, poll, tick, 'Calico', first, 'Owner Delta')
        to_adoption_center(page, poll, tick)
        _, menu = pick_a_pet(page, poll, tick)
        assert 0xef02 not in [m[0] for m in menu] and menu[0][:2] == [0xef01, 'Random'], menu[:3]
        page.mouse.click(5, 5)
        poll("()=>document.querySelector('[data-native-popup=true]')===null")
        _, kind = press_rehome(page, poll, tick, kind='rehome'); assert kind == 'rehome', ('only returning is offered', kind)
        page.locator(f'[data-rehoming=rehome] [role=option]:has-text("{first}")').wait_for()
        assert page.locator('[data-rehoming-share]').count() == 0
        page.screenshot(path=str(OUT / f'desktop-{runtime}-off-dialog.png'))
        page.get_by_role('button', name='Cancel').click()
        assert not errors, errors
        result['off'] = {'menu': [m[1] for m in menu[:3]], 'status': status}
    finally:
        context.close(); server.shutdown(); server.server_close()
    print(json.dumps(result), flush=True)
    return result



def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='msedge', headless=True)
        try:
            run(browser, args.runtime)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
