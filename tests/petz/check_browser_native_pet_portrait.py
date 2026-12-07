"""Pet pictures (CreateHeadShot 4d3620) of a mother cat and her litter on the production page.

Reported case: the Case's Pick A Pet row of a mother cat showed a black picture
in which her head peeked out beside a kitten. CreateHeadShot renders the pet
into a 108x80 Snapshot (45a960) filled with palette index 4; a mother raising a
litter (+4900, the last newborn's id) gets that newborn drawn at 72x53 into the
picture's bottom-right corner, and both steps treat exactly the index-4 colour
as transparent. The port's 24-bit fill read index 4 from the BITMAPINFO 662cb0,
whose colour table the browser never fills (in the original it is the game
palette 662cd8 itself), so every picture had a black background and the
newborn's whole black box covered the mother.

The built test pair (female and male cat) is imported and admitted through the
page; the cheat service makes the female pregnant, Cheat Options finish the pregnancy, and the
resumed game delivers the litter in the Nursery. The check requires every live
picture (each newborn's from the child factory, the parents') to have the
palette index-4 background, goes to the Family Room (4d0220 retakes the mother's
picture with her newborn and saves it as the family leaves the Nursery), and
reads the stored mother file: her picture and the embedded newborn pictures.
The Case popup's selected mother row must show exactly the stored picture as
BitmapFromDibWithRemap 43d290 converts it; the Petz Profile's Pick A Pet shows it
again and the profile of the mother then paints it; a fresh page shows it again.
Screenshots and PNG copies of the pictures go to local/pet-portrait/."""
import argparse, json, struct, threading, time, zlib
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel, press
from tests.petz.built_pets import names, pet_files_named, newborn_names
from tests.petz.native_application_context import native, application_worker, pair_cheat

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'pet-portrait'
FIXTURE = '/tests/petz/native-browser-cheat-fixture.js'
W, H, PW, PH = 108, 80, 72, 53
MARK = b'PFMAGICPETZIII\0'
PROFILE = '[data-native-dialog-id="183"]'
PALETTE4 = "R=>{const p=R.owners.world.global662cd8;return [p[16],p[17],p[18]];}"
PALETTE243 = "R=>{const p=R.owners.world.global662cd8;return [p[972],p[973],p[974],p[975]];}"
LIVE = r"""async R=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{world,heap,manager}=R.owners,out=[];
 for(const a of manager.actors.slice(0,manager.actorCount)){if(!a||!isNativeBreedVtable(a.execution?.field0)||(a.execution.field39a8&0x200)||!a.execution.field4b64)continue;
  const s=a.execution,info=s.field4b64,x=heap.readPointer(info,0x1404),h=x?heap.readPointer(x,4):null;if(!h)continue;const b=world.globalLock(h),dib=Array.from(b);world.globalUnlock(h);const n=heap.bytes(info.field5bbb4.field8);
  out.push({id:s.field3694&65535,partner:(s.field4900<<16)>>16,mother:(s.field4902<<16)>>16,dependent:heap.bytes(info,0x5bbb2,1)[0],name:String.fromCharCode(...n.subarray(0,n.indexOf(0))),dib});}
 return out;}"""
STORED = r"""async(R,C,G,name)=>{
 const [{openBrowserNativePetStorage},{createNativePetSaveDeserialization},{createNativePetSaveInput,nativePetSaveInputHostServices},{constructNativePetzInfo},{createNativePetzInfoDestruction}]=await Promise.all([import('/petz/browser-native-pet-storage.js'),import('/petz/native-pet-save-deserialization.js'),import('/petz/native-pet-save-input.js'),import('/petz/native-petz-info-construction.js'),import('/petz/native-petz-info-destruction.js')]);
 const {world,heap}=R.owners,store=await openBrowserNativePetStorage();let file;try{file=(await store.loadFiles()).find(f=>f.name===name);}finally{store.close();}if(!file)return null;
 const dib=i=>{const x=heap.readPointer(i,0x1404),h=x?heap.readPointer(x,4):null;if(!h)return null;const b=world.globalLock(h),c=Array.from(b);world.globalUnlock(h);return c;};
 const info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 try{if(!createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1))||input.position!==file.bytes.length)throw Error('Complete native readback required');
  const kids=[];for(let i=0;i<4;i++){const c=info['field'+(0x5bc10+i*16).toString(16)];if(c)kids.push(dib(c));}return{bytes:Array.from(file.bytes),picture:dib(info),kids};}
 finally{createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);}}"""
MENU_PICTURE = r"""()=>{const c=document.querySelector('[data-native-popup=true] canvas[data-menu-picture]');if(!c)return null;const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,out=[];for(let i=0;i<d.length;i+=4)out.push(d[i],d[i+1],d[i+2]);return{width:c.width,height:c.height,rgb:out};}"""


from tests.petz.native_manual_close import request_close

def pixel(dib, x, row):
    o = 40 + (row * W + x) * 3; return tuple(dib[o:o + 3])


def rgb_rows(dib):
    """Top-down RGB rows of a bottom-up 24-bit 108x80 DIB."""
    return [b''.join(bytes((pixel(dib, x, row)[2], pixel(dib, x, row)[1], pixel(dib, x, row)[0])) for x in range(W)) for row in range(H - 1, -1, -1)]


def save_png(dib, path, scale=3):
    rows = [b''.join(bytes(r[i:i + 3]) * scale for i in range(0, len(r), 3)) for r in rgb_rows(dib) for _ in range(scale)]
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', W * scale, H * scale, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(b''.join(b'\0' + r for r in rows))) + chunk(b'IEND', b''))


def check_picture(dib, navy, label, paired=False):
    head = struct.unpack_from('<IiiHH', bytes(dib), 0)
    assert head == (40, W, H, 1, 24), (label, head)
    corners = [pixel(dib, x, y) for x, y in ((0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1))]
    assert all(c == navy for c in corners), (label, 'background is palette index 4', corners, navy)
    foreground = sum(pixel(dib, x, y) != navy for y in range(H) for x in range(W))
    assert foreground > 500, (label, foreground)
    result = {'foreground': foreground}
    if paired:
        # The newborn's 72x53 box (columns 36..107, DIB rows 1..53) keeps background where
        # neither pet is drawn; a box filled by its own background would hold none.
        box = [pixel(dib, x, y) for y in range(1, PH + 1) for x in range(W - PW, W)]
        result['boxBackground'] = sum(p == navy for p in box)
        assert result['boxBackground'] > 100, (label, result)
        # The mother is shifted to start at column 1 (4d3b3a): column 0 is background.
        assert all(pixel(dib, 0, y) == navy for y in range(H)), (label, 'column 0')
        assert any(pixel(dib, 1, y) != navy for y in range(H)), (label, 'mother starts at column 1')
    return result


def start(context, origin, runtime, timeout=900):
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


def run(browser, origin, runtime):
    female, male = (names()['femaleCat']), (names()['maleCat'])
    OUT.mkdir(parents=True, exist_ok=True)
    originals = {n: pet_files_named('femaleCat', 'maleCat')[n].read_bytes() for n in (female, male)}
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime}
    errors = []; page = None; named = []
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
                node.locator('[data-native-control-id="1198"]').fill('Family'); node.locator('[data-native-control-id="1"]').click(); named.append(True)
            elif identity in ('2006', '2007'):
                for key in ('10001', '10002'):
                    button = node.locator(f'[data-native-control-id="{key}"]')
                    if button.count() and button.is_enabled(): button.click(); return
            elif identity == '183': return
            else: raise AssertionError({'unexpected dialog': identity, 'text': node.inner_text()})
        def wait(expression, arg=None, timeout=900):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                if errors: raise RuntimeError('\n'.join(errors))
                state = page.evaluate(SNAPSHOT)
                if state['error']: raise RuntimeError(state['error'])
                respond()
                if nat(expression, arg): return
                page.wait_for_timeout(100)
            raise AssertionError({'timeout': expression})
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
            poll("()=>entryModule.applicationSession.snapshot().phase==='closed'", timeout=600); assert not errors, errors
        def open_case_popup():
            slot = native(page, """R=>{const{world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)throw Error('No empty Case slot');const b=heap.bytes(a,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""")
            page.mouse.move(slot['x'], slot['y']); page.mouse.down(); pressed = tick(); poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', pressed + 2); page.mouse.up()
            popup = page.locator('[data-native-popup=true]'); popup.wait_for(state='visible', timeout=60000); return popup
        def admit(name):
            pet = next(r for r in nat('(R,C)=>C.inspectCheats(R)')['rows'] if r['name'] == name)
            open_case_popup().locator(f'[data-command-id="{pet["id"]}"]').click()
            wait('(R,C,G,name)=>C.inspectCheats(R).pets.some(p=>p.name===name)', name)
        def act(node, label): node.get_by_role('button', name=label, exact=True).click(); settled()
        def choose(node, label, value): node.get_by_label(label, exact=True).select_option(str(value))
        def ticks(n):
            t = tick(); poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', t + n, timeout=300)
        def hover_picture(popup, id, label):
            row = popup.locator(f'[data-command-id="{id}"]'); box = row.bounding_box()
            page.mouse.move(box['x'] + box['width'] / 2, box['y'] + min(8, box['height'] / 2))
            poll("()=>document.querySelector('[data-native-popup=true] canvas[data-menu-picture]')!==null", timeout=60)
            shot = OUT / f'{runtime}-{label}.png'; page.screenshot(path=str(shot)); return page.evaluate(MENU_PICTURE), str(shot)

        # Session 1: import the pair, deliver a litter, read the live pictures.
        for name, data in originals.items():
            page.locator('input[type=file]').set_input_files({'name': name + '.pet', 'mimeType': 'application/octet-stream', 'buffer': data})
            page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        close_game(); page.close(); page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        navy = tuple(native(page, PALETTE4)); assert navy == (0x80, 0, 0), navy
        entry243 = native(page, PALETTE243)
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        admit(male); admit(female); debug('Pause')
        ids = {r['name']: r['id'] for r in native(page, 'R=>R.cheatOptions.snapshot()')['pets']}
        rows = {r['name']: r['id'] for r in nat('(R,C)=>C.inspectCheats(R)')['rows']}  # Pick A Pet command ids
        adults = {p['name']: p for p in native(page, LIVE)}
        for name in (female, male):
            result[f'live-{name}'] = check_picture(adults[name]['dib'], navy, f'live {name}'); save_png(adults[name]['dib'], OUT / f'{runtime}-live-{name}.png')
        # Make pregnant has no button in the window; the cheat service takes it (pair_cheat) while the window is open,
        # as its button did, and Refresh shows the window the pregnancy.
        cheat = panel(); choose(cheat, 'Pet', ids[female])
        assert 'now pregnant' in pair_cheat(page, 'make-pregnant', ids[female], ids[male]); act(cheat, 'Refresh')
        count = next(p for p in nat('(R,C)=>C.inspectCheats(R)')['pets'] if p['name'] == female)['offspringCount']
        act(cheat, 'Finish Current Pregnancy'); dismiss(cheat); debug('Resume')
        wait("(R,C,G,[name,n])=>{const s=C.inspectCheats(R),m=s.rows.find(p=>p.name===name);return m&&!m.pregnant&&m.children===n&&s.scene==='Nursery';}", [female, count])
        # The birth certificate (188) follows the birth; wait() may already have answered it.
        settle = time.monotonic() + 180
        while not named and time.monotonic() < settle: respond(); page.wait_for_timeout(200)
        assert named, 'birth certificate 188'
        settle = time.monotonic() + 10
        while time.monotonic() < settle: respond(); page.wait_for_timeout(200)
        ticks(20); live = native(page, LIVE)
        mother = next(p for p in live if p['name'] == female); kids = [p for p in live if p['mother'] == mother['id']]
        assert len(kids) == count and mother['partner'] in [k['id'] for k in kids], (count, [(p['name'], p['id'], p['partner'], p['mother']) for p in live])
        for i, kid in enumerate(kids):
            result[f'live-newborn-{i}'] = check_picture(kid['dib'], navy, f'live newborn {i}'); save_png(kid['dib'], OUT / f'{runtime}-live-newborn-{i}.png')
        page.screenshot(path=str(OUT / f'{runtime}-nursery.png')); save_png(mother['dib'], OUT / f'{runtime}-live-mother-after-birth.png')
        # Leaving the Nursery retires the newborns; 4d0220's prelude first retires their
        # mother (+4902), whose picture is retaken with her last newborn (+4900) and saved.
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room')
        wait('(R,C,G,name)=>!C.inspectCheats(R).pets.some(p=>p.name===name)', female)
        stored = native(page, STORED, female + '.pet'); assert stored and stored['picture'] and len(stored['kids']) == count, stored and len(stored['kids'])
        raw = bytes(stored['bytes']); at = raw.rfind(MARK); size = struct.unpack_from('<I', raw, at + len(MARK))[0]
        assert list(raw[at + len(MARK) + 4:at + len(MARK) + 4 + size]) == stored['picture'], 'file bytes hold the read picture'
        save_png(stored['picture'], OUT / f'{runtime}-stored-mother.png')
        assert stored['picture'] != mother['dib'], 'the mother picture is retaken when she leaves'
        result['stored-mother'] = check_picture(stored['picture'], navy, 'stored mother with newborn', paired=True)
        for i, kid in enumerate(stored['kids']):
            result[f'stored-newborn-{i}'] = check_picture(kid, navy, f'stored newborn {i}'); save_png(kid, OUT / f'{runtime}-stored-newborn-{i}.png')
        # XDib::Init 45f6c0 builds the shown bitmap with BitmapFromDibWithRemap 43d290(253, 243) from a
        # copy: it stores palette entry 243 at header+243*4 (for this 24-bit DIB, pixel bytes 1012..1015)
        # and turns every image byte 253 into 243. The saved DIB keeps the unconverted bytes.
        shown_dib = list(stored['picture']); shown_dib[40 + 243 * 4:40 + 244 * 4] = entry243
        shown_dib[40:40 + W * H * 3] = [243 if v == 253 else v for v in shown_dib[40:40 + W * H * 3]]
        expected = [v for r in rgb_rows(shown_dib) for v in r]
        def same_picture(rgb):
            differing = [((i // 3) % W, i // 3 // W, rgb[i:i + 3], expected[i:i + 3]) for i in range(0, len(expected), 3) if rgb[i:i + 3] != expected[i:i + 3]]
            print(json.dumps({'stage': 'displayed-picture', 'differing': len(differing), 'first': differing[:12]}), flush=True)
            return not differing
        def case_popup(label):
            # The Case's Pick A Pet popup (4e3420): the selected mother row shows her stored picture.
            popup = open_case_popup(); shown, shot = hover_picture(popup, rows[female], label)
            assert shown and (shown['width'], shown['height']) == (W, H) and same_picture(shown['rgb']), 'Case popup draws the stored picture'
            page.keyboard.press('Escape'); poll("()=>document.querySelector('[data-native-popup=true]')===null"); return shot
        result['casePopup'] = case_popup('case-popup-mother')
        # Petz Profile (command 14, the species icon of the father's Case slot); its Pick A Pet (0x4a2, 412e50).
        # The family's departure put the father away too: take him out again.
        if not any(p['name'] == male for p in nat('(R,C)=>C.inspectCheats(R)')['pets']): admit(male)
        if page.locator('[data-native-popup="true"]').count():
            page.mouse.click(1190, 890); poll("()=>document.querySelector('[data-native-popup=true]')===null")
        index = native(page, "R=>{const s=R.owners.world.global66ab54.execution;return [s.field3d98,s.field3da8].findIndex(r=>r.fieldc&&(r.fieldc.execution.field3694&65535)===%d);}" % (rows[male] & 65535)); assert index in (0, 1), index
        ticks(20); press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * index)
        page.locator(PROFILE).wait_for(state='visible', timeout=60000); page.screenshot(path=str(OUT / f'{runtime}-profile-father.png'))
        page.locator(f'{PROFILE} [data-native-control-id="1186"]').click()
        popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
        shown, shot = hover_picture(popup, rows[female], 'profile-pick-mother')
        assert shown and same_picture(shown['rgb']), 'Pick A Pet draws the stored picture'
        result['profilePick'] = shot
        popup.locator(f'[data-command-id="{rows[female]}"]').click(); popup.wait_for(state='detached', timeout=60000)
        assert page.locator(f'{PROFILE} [data-native-control-id="1183"]').inner_text().startswith(female), page.locator(f'{PROFILE} [data-native-control-id="1183"]').inner_text()
        page.wait_for_timeout(500); shot = OUT / f'{runtime}-profile-mother.png'; page.locator(PROFILE).screenshot(path=str(shot)); result['profileMother'] = str(shot)
        page.locator(f'{PROFILE} [data-native-control-id="1"]').click(); page.locator(PROFILE).wait_for(state='detached', timeout=60000)
        assert not errors, errors
        father = native(page, STORED, male + '.pet'); result['stored-father'] = check_picture(father['picture'], navy, 'stored adult male')
        close_game(); page.close()
        # A fresh page reads the same saved picture into the Case popup.
        page, errors, poll, tick = start(context, origin, runtime)
        assert native(page, STORED, female + '.pet')['picture'] == stored['picture'], 'closing keeps the saved picture'
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        result['casePopupReloaded'] = case_popup('case-popup-mother-reloaded')
        assert not errors, errors
        close_game()
        for name, data in originals.items(): assert pet_files_named('femaleCat', 'maleCat')[name].read_bytes() == data, 'A built pet file changed'
        print(json.dumps({'stage': 'pet-portrait-accepted', 'result': result}), flush=True); return result
    except Exception:
        try:
            if page: page.screenshot(path=str(OUT / f'{runtime}-failure.png'))
            print(json.dumps({'stage': 'pet-portrait-failure', 'runtime': runtime, 'errors': errors, 'snapshot': page.evaluate(SNAPSHOT) if page else None}), flush=True)
        except Exception as error: print('Failure diagnostics: ' + str(error), flush=True)
        raise
    finally: context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both'); args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    body_path = ROOT / 'tests/petz/native-browser-cheat-fixture.js'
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
                    run(browser, f'http://127.0.0.1:{server.server_port}', runtime)
            finally: browser.close()
    finally: server.shutdown(); server.server_close()


if __name__ == '__main__': main()
