"""Rehoming at the Adoption Center (port addition) on the production page, three players, one server.

Its own server on a free port with rehoming enabled on a temporary private directory (the default
one-minute visit), and PETZ_SKIP_PREGAME (each fresh profile starts in the Adoption Center). Pets are made here
through Pick A Pet, Adopt Now, the naming dialog and the pledge (a walk-in stray may take the slot,
so breeds vary):
- player A (desktop) adopts two pets (Adopt Now puts the first away), presses the Rehome a Pet button
  (left end of the Go To row; Go To narrowed beside it): the first is offered, the second greyed as
  out. A returns the first with "Let another player adopt this pet" (confirmation with its picture):
  it leaves A's roster and browser store, and the server lists it without A's owner name. The box
  then opens ticked again, also after a page reload (petz-port.rehome-share); then A
  adopts a third pet and returns the second unticking the box (it opens unticked afterwards): the
  server still lists one pet,
  and focusing out of the game and clicking back in raises no folder-change warning (flags 0);
- players B and C lock the Door (its lock picture) first, and it stays locked throughout;
- player B (desktop) chooses it in Pick A Pet's "Petz Looking for a Home": it comes out of the Door as
  an adoption pet with its own name (a live candidate in a slot) and leaves the server list (claimed);
  player C (phone, 390x844 touch) then sees an empty list. B carries it by the scruff to the Door and
  lets go: it goes in and is listed again;
- C chooses it: on Adopt Now its naming dialog shows its name and the visit clock waits while the
  dialog is open; C cancels, and at the time limit it walks back in by itself and is listed
  again, with a notice;
- A opens the list, B chooses the pet first, and A is told "Someone has already adopted this pet.";
  B adopts it with Adopt Now; the naming dialog shows its name, not editable: it is B's under exactly
  the same name (roster, stored file, still there after a reload), gone from the server, no
  folder-change warning follows a refocus, and C's list is empty;
- with rehoming off (a second server), a player with a pet sees no check box, Pick A Pet has no
  "Petz Looking for a Home" row, /api/rehoming/pets answers 404 and the runtime configuration has no
  rehoming block.
Screenshots (desktop and phone) go to local/rehoming/. --runtime main|worker (default worker)."""
import argparse, base64, json, tempfile, threading, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.rehoming import RehomingConfig
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native
from tests.check_browser_native_goto import AREA, BUTTON, travel

OUT = Path('local/rehoming')
SNAPSHOT = "()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null};}"
ROSTER = "R=>{const w=R.owners.world,h=R.owners.heap;return Array.from({length:w.global66aa04},(_,i)=>{const b=h.bytes(w.global66aa00,i*0x430+2,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));});}"
REHOME = "R=>{const {world,windows}=R.owners,a=world.global66aacc,s=world.getShlGlobals(),r=world.nativeAdoptionRehome?.bounds(a.execution),c=windows.clientElement(s.field540),b=c.getBoundingClientRect();return r?{x:b.left+(r.field0+r.field8)/2*b.width/c.clientWidth,y:b.top+(r.field4+r.fieldc)/2*b.height/c.clientHeight,rect:[r.field0,r.field4,r.field8,r.fieldc],goTo:[a.execution.field3c90,a.execution.field3c94,a.execution.field3c98,a.execution.field3c9c],scale:b.width/c.clientWidth,left:b.left,top:b.top}:null;}"
FILES = "async()=>{const {openBrowserNativePetStorage}=await import('/browser-native-pet-storage.js'),s=await openBrowserNativePetStorage();try{return(await s.loadFiles()).map(f=>{let t='';for(const b of f.bytes)t+=String.fromCharCode(b);return{path:f.path,name:f.name,data:btoa(t)};});}finally{s.close();}}"
VISITOR = "R=>{const w=R.owners.world,s=w.global66aacc?.execution;if(!s)return null;for(const i of[0,1]){const p=s['field'+(0x3ce4+i*16).toString(16)].fieldc;if(!p)continue;const e=p.execution,v=w.nativeAdoptionRehome?.isVisitor(p);if(v)return{slot:i,name:String.fromCharCode(...e.field3696.slice(0,e.field3696.indexOf(0))),preview:(e.field39a8&0x200)!==0,status:w.nativeAdoptionRehome.status()};}return{none:true,status:w.nativeAdoptionRehome?.status()??null};}"
# The visitor, and the Adoption Center's Door (Sprite_Door, the Adoption sprite's +3d1c), in page coordinates.
PLACE = """async R=>{const {createNativePetRelativePoint}=await import('/native-pet-relative-point.js');const {world}=R.owners,s=world.global66aacc?.execution;if(!s)return null;
 const a=[0,1].map(i=>s['field'+(0x3ce4+i*16).toString(16)].fieldc).find(p=>p&&world.nativeAdoptionRehome.isVisitor(p));if(!a)return null;
 const client=R.owners.windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect(),page=(x,y)=>({x:box.left+x*box.width/client.clientWidth,y:box.top+y*box.height/client.clientHeight});
 const d=s.field3d1c.execution,centre={x:(d.field3c68+d.field3c70)>>1,y:(d.field3c6c+d.field3c74)>>1},e=a.execution,p=createNativePetRelativePoint(world).relativePoint(a,{},a);
 return{state:a.stateMachine.field4,held:e.field3c38===world.global66a338,rect:[e.field140,e.field144,e.field148,e.field14c],view:[client.clientWidth,client.clientHeight],
  distance:Math.round(Math.hypot(p.field0-centre.x,p.field4-centre.y)),pet:page(p.field0,p.field4),door:page(centre.x,centre.y)};}"""
# The Door's lock (Want Door Locked, Shell +3f2; the Door follows it in +3c66) and its lock picture (+3c78).
LOCK = "R=>{const w=R.owners.world,d=w.global66aacc.execution.field3d1c.execution,client=R.owners.windows.clientElement(w.getShlGlobals().field540),b=client.getBoundingClientRect();return{shell:w.getShlGlobals().flag3f2,door:d.flag3c66,rect:[d.field3c78,d.field3c7c,d.field3c80,d.field3c84],x:b.left+((d.field3c78+d.field3c80)>>1)*b.width/client.clientWidth,y:b.top+((d.field3c7c+d.field3c84)>>1)*b.height/client.clientHeight};}"
# The three Adopted Petz folder-change flags (application globals +168..+16a, warning at activation 404450).
FOLDER_FLAGS = "R=>{const g=R.owners.world.getNativeApplicationGlobals();return[g.flag168,g.flag169,g.flag16a].map(v=>Number(v)&255);}"
SCRUFF = """async R=>{const {createNativePettingContact}=await import('/native-petting-contact.js');const {world}=R.owners,s=world.global66aacc.execution;
 const a=[0,1].map(i=>s['field'+(0x3ce4+i*16).toString(16)].fieldc).find(p=>p&&world.nativeAdoptionRehome.isVisitor(p));if(!a)return null;
 const client=R.owners.windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect(),page=(x,y)=>({x:box.left+x*box.width/client.clientWidth,y:box.top+y*box.height/client.clientHeight});
 const e=a.execution,contact=createNativePettingContact(a,world),ball=contact.getModelBall(2);
 for(let y=Math.max(0,e.field144);y<Math.min(client.clientHeight,e.field14c);y+=2)for(let x=Math.max(0,e.field140);x<Math.min(client.clientWidth,e.field148);x+=2){
  if(contact.pickCartesianBall(e.field3080,{x:e.field140,y:e.field144},{x,y})===ball)return page(x,y);}return{missing:true};}"""


def start(context, origin, runtime):
    page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
    page.evaluate("async()=>{window.entryModule=await import('/app.js');}")

    def poll(expression, arg=None, timeout=240):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            if page.evaluate(expression, arg): return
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


def pick_a_pet(page, poll, tick, phone=False):
    """Pick A Pet on the first free Adoption Center slot; returns the breed menu rows."""
    slot = native(page, "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}")
    assert slot >= 0
    hold(page, poll, tick, native(page, BUTTON, ['global66aacc', 0x3c60 + slot * 16, None]), phone)
    poll("()=>document.querySelector('[data-native-popup=true]')!==null")
    return slot, page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent,e.disabled===true||e.getAttribute('aria-disabled')==='true'])")


def adopt(page, poll, tick, breed, name, owner):
    slot, menu = pick_a_pet(page, poll, tick)
    command = next(c for c, label, _ in menu if label == breed)
    page.locator(f'[data-native-popup="true"] [data-command-id="{command}"]').click()
    until = time.monotonic() + 60
    while native(page, f"R=>R.owners.world.global66aacc.execution['field'+(0x3cf0+{slot}*16).toString(16)]===null"):
        assert time.monotonic() < until, 'no adoption pet'
        page.wait_for_timeout(100)
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
    hold(page, poll, tick, native(page, BUTTON, ['global66aacc', 0x3c80, None]), False)
    named, deadline = False, time.monotonic() + 120
    while native(page, AREA) != 'Family Room':
        assert time.monotonic() < deadline, 'Adopt Now did not finish'
        dialog = page.locator('[role=dialog][data-native-dialog-id]')
        if dialog.count():
            identity = dialog.last.get_attribute('data-native-dialog-id')
            if identity == '163' and not named:
                for control, value in (('1102', name), ('1103', owner)):
                    field = page.locator(f'[role=dialog] [data-native-control-id="{control}"]').last
                    field.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(value)
                page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click(); named = True
            elif identity == '163':
                page.locator('[role=dialog] [data-native-control-id="2"]').last.click()
        page.wait_for_timeout(100)
    roster = []
    for _ in range(100):  # the worker's roster reaches the page snapshot a little later
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
        roster = native(page, ROSTER)
        if name in roster: break
    assert name in roster, (name, roster)


def share_box(page, poll, tick):
    """Open Rehome a Pet, read its check box, close it."""
    open_rehome(page, poll, tick)
    page.locator('[data-rehoming=rehome] [role=option]').first.wait_for()
    checked = page.locator('[data-rehoming-share]').is_checked()
    page.get_by_role('button', name='Cancel').click()
    return checked


def reload_page(page, poll, tick):
    page.reload(); page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    if native(page, AREA) != 'Adoption Center': to_adoption_center(page, poll, tick)


def to_adoption_center(page, poll, tick):
    travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Adoption Center')


def server_pets(origin):
    with urllib.request.urlopen(origin + '/api/rehoming/pets') as response:
        return json.load(response)['pets']


def open_rehome(page, poll, tick, phone=False):
    point = native(page, REHOME)
    assert point, 'no Rehome a Pet button'
    hold(page, poll, tick, point, phone)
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
    if shot: page.screenshot(path=str(OUT / f'{shot}-confirm.png'))
    page.get_by_role('button', name=f'Yes, return {name}').click()
    page.locator('[data-rehoming=done] [role=dialog]').wait_for(timeout=60000)
    done = page.locator('[data-rehoming=done] p').all_text_contents()
    page.get_by_role('button', name='OK').click()
    return done


def lock_door(page, poll, tick, phone=False):
    """Click the lock on the Adoption Center's Door, as a player does."""
    for attempt in range(20):
        state = native(page, LOCK)
        if state['shell'] and state['door']: return state
        if state['rect'][2] > state['rect'][0]:  # the Door's geometry is set; a Door still moving ignores the click
            hold(page, poll, tick, state, phone)
        ticks(page, poll, tick, 10)
    raise AssertionError({'lock': native(page, LOCK)})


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


def open_looking(page, poll, tick, phone=False):
    _, menu = pick_a_pet(page, poll, tick, phone)
    assert menu[0][:2] == [0xef01, 'Random'] and menu[1][:2] == [0xef02, 'Petz Looking for a Home'], menu[:3]
    tap(page, page.locator('[data-native-popup="true"] [data-command-id="61186"]'), phone)
    page.locator('[data-rehoming=looking] [role=dialog]').wait_for(timeout=30000)
    page.locator('[data-rehoming=looking] [role=dialog] p').first.wait_for()
    poll("()=>!document.querySelector('[data-rehoming=looking] [role=dialog]')?.textContent.includes('Loading')")
    return menu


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


def adopt_visitor(page, poll, tick, keep, shot=None):
    """Adopt Now with the visitor out: its naming dialog shows its own name, not editable; the owner is
    asked as usual. Other slot pets are declined."""
    hold(page, poll, tick, native(page, BUTTON, ['global66aacc', 0x3c80, None]), False)
    shown, deadline = None, time.monotonic() + 120
    while native(page, AREA) != 'Family Room':
        assert time.monotonic() < deadline, 'Adopt Now did not finish'
        dialog = page.locator('[role=dialog][data-native-dialog-id]')
        if dialog.count():
            identity = dialog.last.get_attribute('data-native-dialog-id')
            field = page.locator('[role=dialog] [data-native-control-id="1102"]').last
            if identity == '163' and shown is None and field.input_value() == keep:
                shown = {'name': field.input_value(), 'disabled': field.is_disabled(), 'owner': page.locator('[role=dialog] [data-native-control-id="1103"]').last.input_value()}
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
        assert geometry['rect'][2] == geometry['goTo'][0] and geometry['rect'][0] + 30 == geometry['goTo'][0], geometry
        # A pet out in a room cannot be returned (the Petz Profile's Return rule); Adopt Now puts
        # the pets that were out away, so the first pet is put away when the second is adopted.
        adopt(a, a_poll, a_tick, 'Calico', 'Biscuit', 'Owner Alpha')
        to_adoption_center(a, a_poll, a_tick)
        adopt(a, a_poll, a_tick, 'Siamese', 'Pepper', 'Owner Alpha')
        to_adoption_center(a, a_poll, a_tick)
        open_rehome(a, a_poll, a_tick)
        a.locator('[data-rehoming=rehome] [role=option]').nth(1).wait_for()
        rows = a.locator('[data-rehoming=rehome] [role=option]').all_text_contents()
        # A walk-in stray can take the slot first, so the breed is not fixed.
        assert len(rows) == 2 and rows[0].startswith('Biscuit the ') and '(' not in rows[0] and rows[1].startswith('Pepper the ') and rows[1].endswith('(out: put Pepper away in the Case first)'), rows
        a.get_by_role('button', name='Cancel').click()
        done = return_pet(a, a_poll, a_tick, 'Biscuit', True, shot=f'desktop-{runtime}')
        listed = server_pets(origin)
        assert native(a, ROSTER) == ['Pepper'] and len(listed) == 1 and listed[0]['name'] == 'Biscuit' and set(listed[0]) == {'id', 'name', 'breed', 'species'}, (listed, done)
        assert [f for f in a.evaluate(FILES) if f['name'].lower().startswith('biscuit')] == [], 'no file left with player A'
        stored = list((directory / 'on' / 'available').glob('*.pet'))
        assert len(stored) == 1 and b'Owner Alpha' not in stored[0].read_bytes() and b'Adoption Center' in stored[0].read_bytes()
        # The box remembers the last confirmed choice: across openings and a page reload.
        assert share_box(a, a_poll, a_tick) is True
        reload_page(a, a_poll, a_tick)
        assert share_box(a, a_poll, a_tick) is True and a.evaluate("()=>localStorage.getItem('petz-port.rehome-share')") == 'true'
        result['shared'] = {'done': done, 'listed': listed}
        adopt(a, a_poll, a_tick, 'Calico', 'Clover', 'Owner Alpha')
        to_adoption_center(a, a_poll, a_tick)
        done = return_pet(a, a_poll, a_tick, 'Pepper', False, remembered=True)
        assert share_box(a, a_poll, a_tick) is False
        assert native(a, ROSTER) == ['Clover'] and [p['name'] for p in server_pets(origin)] == ['Biscuit'], done
        assert [f for f in a.evaluate(FILES) if f['name'].lower().startswith('pepper')] == []
        result['private'] = {'done': done, 'folderFlags': refocus(a, a_poll, a_tick)}

        # B meets the pet: it comes out of the Door as a visitor and is claimed (off the list).
        b, b_errors, b_poll, b_tick = start(b_context, origin, runtime)
        c, c_errors, c_poll, c_tick = start(c_context, origin, runtime)
        # Both lock the Door: a visitor still comes out, can be sent back and goes back by itself.
        result['lock'] = [lock_door(b, b_poll, b_tick), lock_door(c, c_poll, c_tick, True)]
        visitor = meet(b, b_poll, b_tick, 'Biscuit', shot=f'desktop-{runtime}')
        assert server_pets(origin) == [] and len(list((directory / 'on' / 'claimed').glob('*.pet'))) == 1
        result['visit'] = visitor
        # While it visits, a third player does not see it.
        open_looking(c, c_poll, c_tick, phone=True)
        assert 'No petz are looking for a home right now.' in c.locator('[data-rehoming=looking]').text_content()
        c.screenshot(path=str(OUT / f'phone-{runtime}-looking-empty.png'))
        tap(c, c.get_by_role('button', name='OK'), True)
        # B sends it back through the Door: it goes in and is listed again.
        drop_at_door(b, b_poll, b_tick)
        result['door'] = wait_home(b)
        wait_listed(origin, 'Biscuit', True)

        # C (phone) meets it: the naming dialog is prefilled; cancelled, the visit goes on, its clock held
        # while the dialog was open; at the limit (30 seconds here) it goes back in by itself.
        visitor = meet(c, c_poll, c_tick, 'Biscuit', phone=True, shot=f'phone-{runtime}')
        assert server_pets(origin) == []
        hold(c, c_poll, c_tick, native(c, BUTTON, ['global66aacc', 0x3c80, None]), True)
        prefilled = None
        until = time.monotonic() + 60
        while prefilled is None:
            assert time.monotonic() < until, 'naming dialog'
            if c.locator('[role=dialog][data-native-dialog-id="163"]').count():
                value = c.locator('[role=dialog] [data-native-control-id="1102"]').last.input_value()
                if value == 'Biscuit':
                    prefilled = value; held = native(c, VISITOR)['status']['seconds']
                    c.screenshot(path=str(OUT / f'phone-{runtime}-naming.png'))
                    c.wait_for_timeout(3000)
                    assert native(c, VISITOR)['status']['seconds'] == held, 'the visit clock waits while the dialog is open'
                tap(c, c.locator('[role=dialog] [data-native-control-id="2"]').last, True)
            c.wait_for_timeout(100)
        result['timeout'] = wait_home(c, 240)
        wait_listed(origin, 'Biscuit', True)
        # The notice comes only when the pet went home by itself (Goal 25), not when it was removed.
        c.locator('[data-game-status]:has-text("went back into the Adoption Center")').wait_for(timeout=10000)
        assert native(c, LOCK)['shell'] == 1 and native(b, LOCK)['shell'] == 1, 'the lock is the players\' own and stays'

        # A opens the list; B meets the pet first; A is told it was already taken.
        open_looking(a, a_poll, a_tick)
        a.locator('[data-rehoming=looking] [role=option]:has-text("Biscuit")').click()
        meet(b, b_poll, b_tick, 'Biscuit')
        a.get_by_role('button', name='Meet This Pet').click()
        try:
            a.locator('[data-rehoming=looking] [role=alert]:has-text("already adopted")').wait_for(timeout=30000)
        except Exception:
            a.screenshot(path=str(OUT / f'failure-{runtime}-third.png'))
            raise AssertionError({'alert': a.locator('[data-rehoming] [role=alert]').all_text_contents(), 'panels': a.evaluate("()=>[...document.querySelectorAll('[data-rehoming]')].map(e=>e.dataset.rehoming+': '+e.textContent)")})
        result['third'] = a.locator('[data-rehoming=looking] [role=alert]').text_content()
        a.get_by_role('button', name='Cancel').click()
        # B adopts it with Adopt Now: the naming dialog shows its own name, which cannot be changed.
        shown = adopt_visitor(b, b_poll, b_tick, 'Biscuit', shot=f'desktop-{runtime}')
        assert shown and shown['name'] == 'Biscuit' and shown['disabled'], shown
        until = time.monotonic() + 60
        while 'Biscuit' not in native(b, ROSTER):
            assert time.monotonic() < until, native(b, ROSTER)
            b.wait_for_timeout(200)
        assert [n for n in native(b, ROSTER) if n.lower() == 'biscuit'] == ['Biscuit'], native(b, ROSTER)
        b_files = [f for f in b.evaluate(FILES) if f['name'] == 'Biscuit.pet']
        assert len(b_files) == 1 and server_pets(origin) == [] and list((directory / 'on').rglob('*.pet')) == [], server_pets(origin)
        kept = base64.b64decode(b_files[0]['data'])
        assert b'Owner Alpha' not in kept and kept[2:2 + len(b'Biscuit\0')] == b'Biscuit\0'
        result['adoptedFlags'] = refocus(b, b_poll, b_tick)
        b.reload(); b.evaluate("async()=>{window.entryModule=await import('/app.js');}")
        b_poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert 'Biscuit' in native(b, ROSTER), native(b, ROSTER)
        result['adopted'] = {'shown': shown, 'roster': native(b, ROSTER), 'bytes': len(kept)}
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
        adopt(page, poll, tick, 'Calico', 'Clover', 'Owner Delta')
        to_adoption_center(page, poll, tick)
        _, menu = pick_a_pet(page, poll, tick)
        assert 0xef02 not in [m[0] for m in menu] and menu[0][:2] == [0xef01, 'Random'], menu[:3]
        page.mouse.click(5, 5)
        poll("()=>document.querySelector('[data-native-popup=true]')===null")
        open_rehome(page, poll, tick)
        page.locator('[data-rehoming=rehome] [role=option]:has-text("Clover")').wait_for()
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
