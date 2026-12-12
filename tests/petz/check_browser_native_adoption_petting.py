"""Petting a slot pet in the Adoption Center on the production page.

A slot pet's Host (+3b64) is the module's Area_AdoptionCenter, so HandlePetting's
dynamic_cast<AlpoSprite*> (51ed79) is null and petting starts normally. The
check hovers the pet, then strokes it sideways across the middle of its
projected rectangle (Pet +328) with the left button held, one move per game
tick, as the Node petting observation does. It requires no fault, StatePetting
(0x34..0x37) within the strokes, a touched contact ball (+4a4c) and the pet
leaving the petting states again after release."""
import json, threading, time
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer

WORLD = 'entryModule.applicationSession.runtime.owners.world'
PETTING = (0x34, 0x35, 0x36, 0x37)


def main():
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                page = browser.new_context(viewport={'width': 1200, 'height': 900}).new_page()
                print(json.dumps(run(page, f'http://127.0.0.1:{server.server_port}')), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


def run(page, origin):
    errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    page.goto(origin + '/petz/?runtime=main')
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');window.awareness=await import('/petz/native-pet-social-awareness.js');}")
    snapshot = "()=>{const s=entryModule.applicationSession.snapshot();return{tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null};}"

    def poll(expression, arg=None, timeout=240):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            state = page.evaluate(snapshot)
            if state['error'] or errors:
                raise RuntimeError(state['error'] or '\n'.join(errors))
            if page.evaluate(expression, arg):
                return
            page.wait_for_timeout(20)
        raise AssertionError('Timed out waiting for ' + expression)

    def wait(ticks):
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", page.evaluate(snapshot)['tick'] + ticks)

    def to_page(x, y):
        return page.evaluate("""([x,y])=>{const {world,windows}=entryModule.applicationSession.runtime.owners,c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();
            return{x:r.left+x*r.width/c.clientWidth,y:r.top+y*r.height/c.clientHeight};}""", [x, y])

    def press(index):
        point = page.evaluate(f"""i=>{{const {{world,heap}}=entryModule.applicationSession.runtime.owners,b=heap.bytes(world.global66aacc,0x3c60+i*16,16),d=new DataView(b.buffer,b.byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))/2,(d.getInt32(4,true)+d.getInt32(12,true))/2];}}""", index)
        target = to_page(*point)
        page.mouse.move(target['x'], target['y']); page.mouse.down(); wait(2); page.mouse.up()

    pet = f"i=>{WORLD}.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]"
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    slot = page.evaluate(f"()=>{{const s={WORLD}.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]!==null)??-1;}}")
    if slot < 0:
        slot = 0
        press(0)
        poll("()=>document.querySelector('[data-native-popup=true]')!==null")
        page.locator('[data-native-popup="true"] [data-command-id="3015"]').click()
        page.locator('[data-native-submenu-panel] [data-command-id="3015"]').click()
        poll(f"i=>({pet})(i)!==null", 0)
    wait(80)  # walk in through the Door
    host = page.evaluate(f"i=>{{const p=({pet})(i),h=p.execution.field3b64;return h?{{rva:h.field0?.rva??null,module:h.field0?.module?.container??null}}:null;}}", slot)
    assert host == {'rva': 0x5CC0, 'module': 'Area/Adoption Center.env'}, host
    state = f"i=>({pet})(i).stateMachine.field4"
    rect = f"""i=>{{const p=({pet})(i),r=awareness.createNativePetSocialAwareness({WORLD}).invoke(p,p.execution.field0,0x328,{{}},p);return[r.field0,r.field4,r.field8,r.field0c??r.fieldc];}}"""
    before = page.evaluate(state, slot)
    assert before not in PETTING, before
    left, top, right, bottom = page.evaluate(rect, slot)
    start = to_page((left + right) / 2, (top + bottom) / 2)
    page.mouse.move(start['x'], start['y'])  # hover
    wait(3)
    entered, contacts, states = -1, set(), []
    page.mouse.down()
    for stroke in range(60):
        left, top, right, bottom = page.evaluate(rect, slot)
        point = to_page((left + right) / 2 + (6 if stroke % 2 else -6), (top + bottom) / 2)
        page.mouse.move(point['x'], point['y'])
        wait(1)
        current = page.evaluate(state, slot)
        states.append(current)
        if current in PETTING:
            entered = stroke if entered < 0 else entered
            contacts.add(page.evaluate(f"i=>({pet})(i).execution.field4a4c", slot))
    page.mouse.up()
    page.mouse.move(2, 2)
    released = False
    for _ in range(200):
        wait(1)
        if page.evaluate(state, slot) not in PETTING:
            released = True
            break
    assert entered >= 0, states
    assert any(ball >= 0 for ball in contacts), contacts
    assert released, 'pet stayed in StatePetting after release'
    assert not errors, errors
    return {'host': host, 'stateBefore': before, 'enteredAtStroke': entered, 'contacts': sorted(contacts),
            'states': sorted(set(states)), 'tick': page.evaluate(snapshot)['tick']}


if __name__ == '__main__':
    main()
