"""Petting a newborn kitten or puppy in the Nursery on the production page.

Reproduces a game stop: stroking a newborn kitten in the Nursery stopped the
game with "Native petting requires mapAndPlayPetSound". HandlePetting calls
Pet +988 (PetSprite::ILoveYouMom 581840) with goal 0x22 for a newborn (+47c).

The test pair (female and male cat, or female and male dog, built for the run) is imported
and admitted through the page; the cheat service makes the female pregnant
and the Cheat Options panel finishes the pregnancy, and the resumed game delivers the litter
in the Nursery. The check then strokes one newborn with the left button held,
one move per game tick, over balls of each petting region class (4d5bfc cat /
4d5c60 dog tables), and requires no fault, a petting state (0x34..0x37) and
the mother's goal 0x22 at 99 toward the newborn."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.built_pets import names, pet_files_named, newborn_names
from tests.petz.native_application_context import native, application_worker, pair_cheat

FIXTURE = '/tests/petz/native-browser-cheat-fixture.js'
# The pair of each species: roles of tests/petz/test-pets.js, built together for the run (tests/petz/built_pets.py).
PAIRS = {'cat': ('femaleCat', 'maleCat'), 'dog': ('femaleDog', 'maleDog')}
PETTING = (0x34, 0x35, 0x36, 0x37)
# WhichRegionBeingPet tables 4d5bfc (cat) and 4d5c60 (dog), indexed by ball + 1.
REGIONS = {
    'cat': [0,4,4,6,7,2,2,2,2,1,1,1,1,6,6,1,1,3,3,3,3,3,3,3,3,1,7,7,1,1,2,2,2,6,6,3,3,2,2,2,2,2,4,4,5,5,5,5,5,5,4,4,4,4,4,4,2,2,1,1,1,1,1,1,3,3],
    'dog': [0,4,1,1,1,1,1,1,6,1,3,3,3,4,3,1,2,6,1,2,7,4,4,4,3,4,1,1,1,1,1,1,6,1,3,3,3,4,3,1,2,6,1,2,7,4,4,4,3,6,7,2,2,1,2,2,1,2,5,5,5,5,5,5,2,2],
}
# The newborn (mother id +4902), its client rectangle (+328), the mother's goals and a page point over a ball of `balls`.
PROBE = r"""async(R,C,G,arg)=>{
 const [{createNativePetSocialAwareness},{createNativePettingContact},{isNativeBreedVtable}]=await Promise.all([import('/petz/native-pet-social-awareness.js'),import('/petz/native-petting-contact.js'),import('/petz/native-breed-startup-values.js')]);
 const {world,manager,windows}=R.owners,pets=manager.actors.slice(0,manager.actorCount).filter(a=>a&&isNativeBreedVtable(a.execution?.field0)&&!(a.execution.field39a8&0x200));
 const mother=pets.find(a=>(a.execution.field3694&65535)===arg.mother),kids=mother?pets.filter(a=>(a.execution.field4902&65535)===arg.mother&&a!==mother):[];
 const kid=kids.find(a=>(a.execution.field3694&65535)===arg.kid)??kids[0];if(!kid)return{mother:Boolean(mother),kids:0};
 const s=kid.execution,r=createNativePetSocialAwareness(world).invoke(kid,s.field0,0x328,{},kid),rect={left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};
 let point=null;if(arg.balls){const contact=createNativePettingContact(kid,world),hits=[];for(let y=rect.top;y<rect.bottom;y+=2)for(let x=rect.left;x<rect.right;x+=2)if(arg.balls.includes(contact.pickCartesianBall(s.field3080,{x:rect.left,y:rect.top},{x,y})))hits.push({x,y});
  if(hits.length){const p=hits[hits.length>>1],c=windows.clientElement(world.getShlGlobals().field540),b=c.getBoundingClientRect();point={x:b.left+p.x*b.width/c.clientWidth,y:b.top+p.y*b.height/c.clientHeight,sx:b.width/c.clientWidth};}}
 const goals=mother.execution.field3d50.field14.filter(g=>g.field4>0).map(g=>[g.field4,g.field38,g.field8.fieldc===world.global66acf8?'Empty':g.field8.fieldc===kid?'kid':'other',g.field18.fieldc===kid?'kid':g.field18.fieldc===world.global66acf8?'Empty':'other']);
 return{mother:true,kids:kids.length,kid:s.field3694&65535,state:kid.stateMachine.field4,goals,point,ball:s.field4a4c};}"""


from tests.petz.native_manual_close import request_close

def start(context, origin, runtime, timeout=900):
    """check_browser_native_options.start with a longer startup wait for a loaded machine."""
    page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'), timeout=timeout * 1000)
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    def poll(expression, arg=None, timeout=timeout):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            if page.evaluate(expression, arg): return
            page.wait_for_timeout(50)
        raise AssertionError('Timed out waiting for ' + expression)
    tick = lambda: page.evaluate(SNAPSHOT)['tick']
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    return page, errors, poll, tick


def run(browser, origin, runtime, species):
    files = pet_files_named(*PAIRS[species]); female, male = (names()[role] for role in PAIRS[species])
    originals = {n: files[n].read_bytes() for n in (female, male)}
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime, 'species': species}
    errors = []; page = None
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        nat = lambda expression, arg=None: native(page, expression, arg, fixtures=FIXTURE)
        def respond():
            nodes = page.locator('[role=dialog][data-native-dialog-id]')
            if not nodes.count(): return
            node = nodes.last; identity = node.get_attribute('data-native-dialog-id')
            if identity == '188':
                for i, key in enumerate(('1197', '1393', '1394', '1395')):
                    field = node.locator(f'[data-native-control-id="{key}"]')
                    if field.count() and field.is_enabled(): field.fill(newborn_names()[i])
                node.locator('[data-native-control-id="1198"]').fill('Family'); node.locator('[data-native-control-id="1"]').click()
            elif identity in ('2006', '2007'):
                for key in ('10001', '10002'):
                    button = node.locator(f'[data-native-control-id="{key}"]')
                    if button.count() and button.is_enabled(): button.click(); return
            else: raise AssertionError({'unexpected dialog': identity, 'text': node.inner_text()})
        def wait(expression, arg=None, timeout=600):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                if errors: raise RuntimeError('\n'.join(errors))
                state = page.evaluate(SNAPSHOT)
                if state['error']: raise RuntimeError(state['error'])
                respond()
                if nat(expression, arg): return
                page.wait_for_timeout(100)
            raise AssertionError({'timeout': expression, 'state': nat('(R,C)=>C.inspectCheats(R)')})
        def settled(kind='cheat'):
            poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'", kind, timeout=300)
            alert = page.locator(f'[data-browser-options="{kind}"] [role=alert]').inner_text(); assert alert == '', alert
        def panel(kind='cheat'):
            menu(page, '^' + kind.title() + ' Options'); node = page.locator(f'[data-browser-options="{kind}"]'); node.wait_for(state='visible', timeout=60000); settled(kind); return node
        def dismiss(node): node.get_by_role('button', name='Close window', exact=True).click(); node.wait_for(state='detached')
        def debug(label):
            node = panel('debug'); node.get_by_role('button', name=label, exact=True).click(); settled('debug'); dismiss(node)
        def close_game():
            request_close(page); alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=60000); alert.get_by_role('button', name='Yes', exact=True).click()
            poll("()=>entryModule.applicationSession.snapshot().phase==='closed'", timeout=180); assert not errors, errors
        def admit(name):
            rows = nat('(R,C)=>C.inspectCheats(R)')['rows']; pet = next(r for r in rows if r['name'] == name)
            slot = native(page, """R=>{const{world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)throw Error('No empty Case slot');const b=heap.bytes(a,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""")
            page.mouse.move(slot['x'], slot['y']); page.mouse.down(); pressed = tick(); poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', pressed + 2); page.mouse.up()
            poll("()=>document.querySelector('[data-native-popup=true]')!==null"); page.locator(f'[data-native-popup=true] [data-command-id="{pet["id"]}"]').click()
            wait('(R,C,G,name)=>C.inspectCheats(R).pets.some(p=>p.name===name)', name)
        def act(node, label): node.get_by_role('button', name=label, exact=True).click(); settled()
        def choose(node, label, value): node.get_by_label(label, exact=True).select_option(str(value))
        def ticks(n):
            t = tick(); poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', t + n, timeout=300)

        for name, data in originals.items():
            page.locator('input[type=file]').set_input_files({'name': name + '.pet', 'mimeType': 'application/octet-stream', 'buffer': data})
            page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        close_game(); page.close(); page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        admit(male); admit(female); debug('Pause')
        ids = {r['name']: r['id'] for r in native(page, 'R=>R.cheatOptions.snapshot()')['pets']}
        # Make pregnant has no button in the window; the cheat service takes it (pair_cheat) while the window is open,
        # as its button did, and Refresh shows the window the pregnancy.
        cheat = panel(); choose(cheat, 'Pet', ids[female])
        assert 'now pregnant' in pair_cheat(page, 'make-pregnant', ids[female], ids[male]); act(cheat, 'Refresh')
        count = next(p for p in nat('(R,C)=>C.inspectCheats(R)')['pets'] if p['name'] == female)['offspringCount']
        act(cheat, 'Finish current pregnancy'); dismiss(cheat); debug('Resume')
        wait("(R,C,G,[name,n])=>{const s=C.inspectCheats(R),m=s.rows.find(p=>p.name===name);return m&&!m.pregnant&&m.children===n&&s.scene==='Nursery';}", [female, count])
        # The birth certificate (dialog 188) may already have been answered inside wait().
        settle = time.monotonic() + 20
        while time.monotonic() < settle: respond(); page.wait_for_timeout(200)
        mother = next(p for p in nat('(R,C)=>C.inspectCheats(R)')['pets'] if p['name'] == female)['id'] & 65535
        ticks(40)
        probe = nat(PROBE, {'mother': mother}); assert probe['kids'] == count, probe
        kid = probe['kid']; table = REGIONS[species]
        classes = {'stroke': [b for b in range(65) if table[b + 1] in (1, 2)], 'three': [b for b in range(65) if table[b + 1] == 3],
                   'four': [b for b in range(65) if table[b + 1] == 4], 'five': [b for b in range(65) if table[b + 1] == 5]}
        strokes = []; states = set(); goal22 = None
        for label, balls in classes.items():
            for attempt in range(60):
                p = nat(PROBE, {'mother': mother, 'kid': kid, 'balls': balls})
                if p['point'] is None: ticks(1); continue
                # State 2 (StateMaltoscript) is a scripted sequence with the mother; a stroke then does not pet the
                # newborn, so the check waits for the sequence to end before it presses.
                if p['state'] == 2: ticks(5); continue
                x, y, step = p['point']['x'], p['point']['y'], 6 * p['point']['sx']
                page.mouse.move(x, y); ticks(2); page.mouse.down(); seen = []
                for n in range(24):
                    page.mouse.move(x + (step if n & 1 else -step), y); ticks(1)
                    q = nat(PROBE, {'mother': mother, 'kid': kid}); states.add(q['state']); seen.append(q['state'])
                    if goal22 is None and any(g[0] == 0x22 for g in q['goals']): goal22 = q['goals']
                page.mouse.up(); ticks(10); strokes.append({'region': label, 'states': sorted(set(seen))})
                # A stroke that met the newborn moving (State 1) did not pet it: up to five strokes per region.
                if set(seen) & set(PETTING) or sum(s['region'] == label for s in strokes) >= 5: break
        assert not errors, errors
        assert page.evaluate(SNAPSHOT)['error'] is None
        assert len(strokes) >= 2, strokes
        assert states & set(PETTING), sorted(states)
        assert goal22 and any(g == [0x22, 99, 'Empty', 'kid'] for g in goal22), goal22
        result.update(strokes=strokes, states=sorted(states), motherGoals=goal22, litter=count, tick=tick())
        close_game()
        for name, data in originals.items(): assert files[name].read_bytes() == data, 'A built pet file changed'
        print(json.dumps({'stage': 'newborn-petting-accepted', 'result': result}), flush=True); return result
    except Exception:
        try: print(json.dumps({'stage': 'newborn-petting-failure', 'runtime': runtime, 'species': species, 'errors': errors, 'snapshot': page.evaluate(SNAPSHOT)}), flush=True)
        except Exception as error: print('Failure diagnostics: ' + str(error), flush=True)
        raise
    finally: context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both'); parser.add_argument('--species', choices=['cat', 'dog', 'both'], default='both'); args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    body_path = Path(__file__).parents[2] / 'tests/petz/native-browser-cheat-fixture.js'
    class Handler(base):
        def log_message(self, *args): pass
        def do_GET(self):
            if self.path.split('?')[0] != FIXTURE: return super().do_GET()
            body = body_path.read_bytes(); self.send_response(200); self.send_header('Content-Type', 'text/javascript; charset=utf-8'); self.send_header('Content-Length', str(len(body))); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(body)
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for runtime in (['worker', 'main'] if args.runtime == 'both' else [args.runtime]):
                    for species in (['cat', 'dog'] if args.species == 'both' else [args.species]):
                        run(browser, f'http://127.0.0.1:{server.server_port}', runtime, species)
            finally: browser.close()
    finally: server.shutdown(); server.server_close()


if __name__ == '__main__': main()
