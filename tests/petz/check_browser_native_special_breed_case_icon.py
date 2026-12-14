"""The Case popup with special breed pets (a Bunny cat and a Pig dog) in the roster.

Bunny.cat and Pig.dog are the two installed breeds whose LoadInfo flags (0x19)
send PetzIcons::GetIcon 4d70a0 through the breed icon cache 4d6950, which loads
the breed module and asks it for bitmap 0x41a (LoadAnIcon 4d6bf0) and strings
0x44c/0x44d. Petz 5's modules lack those resources (the original then falls
back to the species icon and text); the port restores Petz 4's bitmap 1050 and
life-stage string 1100 beside them (always on, from the tree's
breeds/<species>/restored-rows.json). An isolated profile with no
pets, with the pigs and bunnies switch off, imports a Petz 4 Bunny cat and a
Petz 4 Pig dog: the test doe and boar, each built for the run through the port's
adoption with the switch off and written in Petz 4's form by the port's Petz 4
writer (tests/petz/build-test-pets.mjs, petz4) under --out,
by uploading each in File > File Manager... (the Petz folder: identified as a Petz 3
or Petz 4 pet and imported by the Petz 3 importer with the file already chosen,
which File > Import From > Petz 3... was), opens the Case popup with
the pointer and checks both rows: listed, the cache holds both breeds with the
restored bitmap and life-stage words, each row's icon is that bitmap and draws
non-empty, and the game keeps running. The server is this check's own, on a free port."""
import argparse
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeoutError
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_import_from import ROSTER, CASE_SLOT, PETZ4_BUNNY
from tests.petz.native_application_context import native, wait_native
from tests.petz.built_pets import build_pets

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'special-breed-icon' / 'browser'
# The Petz 4 pig: the test boar with the pigs and bunnies switch off (his file names Petz 4's \Resource\Dogz\Pig.dog),
# in Petz 4's form. Each is built alone, as each was adopted in a home of its own.
PETZ4_PIG = {'role': 'boar', 'pigsBunnies': False, 'petz4': True}
# The icon each roster row gets (4d70a0), the species defaults (66a968) and the 4d6950 cache rows.
ICONS = """async R=>{const {world,heap}=R.owners,{createNativeCasePetPopup}=await import('/petz/native-case-pet-popup.js'),popup=createNativeCasePetPopup(world);
 const word=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getUint32(0,true);};
 const defaults=[heap.readPointer(world.global66a968,0),heap.readPointer(world.global66a968,4)];
 // What the popup's row drawing reads of a cached bitmap (surface.bitmapRgba, its readBitmap): its size and colours, or the error.
 const pixels=handle=>{if(handle===null||handle===0)return null;try{const r=R.owners.surface.bitmapRgba(handle);const colors=new Set();for(let i=0;i<r.data.length;i+=4)colors.add(r.data[i]<<16|r.data[i+1]<<8|r.data[i+2]);return{width:r.width,height:r.height,colors:colors.size};}catch(e){return{error:String(e)};}};
 const rows=Array.from({length:world.global66aa04},(_,i)=>{const d=heap.bytes(world.global66aa00,i*0x430,0x430),icon=popup.selectIcon(world.global66a968,d);return{name:String.fromCharCode(...d.subarray(2,d.indexOf(0,2))),type:word(world.global66aa00,i*0x430+0x310),flags:word(world.global66aa00,i*0x430+0x314),species:icon===defaults[0]?0:icon===defaults[1]?1:-1};});
 const vector=world.global66a920,count=vector.field4,cache=Array.from({length:count},(_,i)=>{const b=heap.bytes(vector.field0,i*16,16),text=at=>{const p=heap.readPointer(vector.field0,i*16+at);if(p===null||p===0)return null;const s=heap.bytes(p);return String.fromCharCode(...s.subarray(0,s.indexOf(0)));};return{id:new DataView(b.buffer,b.byteOffset,16).getUint16(0,true),bitmap:heap.readPointer(vector.field0,i*16+4)===null?null:'bitmap',text:[text(8),text(12)],pixels:pixels(heap.readPointer(vector.field0,i*16+4))};});
 return{rows,cache,defaultsDistinct:defaults[0]!==defaults[1]};}"""
# The Adoption Center's Pick A Pet rows (4dddc0): breeds 66a598 up to count 66a59c less 1 (+1 when Shell+278 is 2).
ADOPTION = """R=>{const {world,heap}=R.owners,skip=(world.getShlGlobals().field278===2?1:0)+1;return{skip,breeds:Array.from({length:world.global66a59c},(_,i)=>{const b=heap.bytes(world.global66a598,i*0x430+0x330,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));})};}"""
# The roster rows' breed file paths (LoadInfo +202): moved with the pigs and bunnies switch on.
PATHS = """R=>{const {world,heap}=R.owners;return Array.from({length:world.global66aa04},(_,i)=>{const b=heap.bytes(world.global66aa00,i*0x430+0x202,260);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));});}"""
# Chromosome 2 (the LnZ genes 4c8260 reads; 4bed10 builds them only for cats and dogs) of every roster pet.
GENES = """async R=>{const {world,heap}=R.owners,{nativeGenomeValues}=await import('/petz/native-genome-startup.js'),reg=world.getNativePetRegistry(),t=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 return reg.descriptorRows().slice(0,world.global66aa04).map((r,i)=>{const info=reg.infoRows()[i].fieldc;try{const g=info.field5bb88,half=heap.pointerWords(g.field0),vals=nativeGenomeValues(half[2].field4);return{name:t(r.field2),female:info.flag5bbb0,neutered:info.flag5bbb1,genes:Array.from({length:Math.min(vals.length,25)},(_,k)=>vals[k].field4)};}catch(e){return{name:t(r.field2),female:info.flag5bbb0,neutered:info.flag5bbb1,error:String(e)};}});}"""
# Every row's icon canvas holds its drawing (an opaque pixel). In the worker runtime a canvas reaches the page before its
# pixels (browser-native-popup-look.js draws a worker canvas once it is inserted), so a row sampled as soon as the popup
# is visible can still be the blank 300 by 150 default canvas.
ROWS_DRAWN = """()=>{const c=[...document.querySelectorAll('[data-native-popup="true"] [data-command-id] canvas[data-menu-icon]')];return c.length>0&&c.every(e=>{if(!e.width||!e.height)return false;const d=e.getContext('2d').getImageData(0,0,e.width,e.height).data;for(let i=3;i<d.length;i+=4)if(d[i])return true;return false;});}"""
ROW_ICONS = """()=>[...document.querySelectorAll('[data-native-popup="true"] [data-command-id]')].map(row=>{const c=row.querySelector('canvas[data-menu-icon]');if(!c)return{text:row.innerText,icon:null};const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<d.length;i+=4)colors.add(d[i]<<16|d[i+1]<<8|d[i+2]);let sum=0;for(const v of d)sum=(sum*31+v)>>>0;return{text:row.innerText,icon:{width:c.width,height:c.height,colors:colors.size,hash:sum}};})"""


def run(browser, origin, runtime, out_dir, bunny, pig):
    """bunny, pig: the built Petz 4 pets' rows (build_pets)."""
    out_dir.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')

        def dialog(template):
            box = page.locator(f'[data-native-dialog-id="{template}"]'); box.wait_for(state='visible', timeout=60000); return box

        files = page.locator('[data-browser-options=local-files]')

        def idle_files():
            page.wait_for_function("()=>{const d=document.querySelector('[data-browser-options=local-files] [role=dialog]');return !d||d.getAttribute('aria-busy')==='false';}", timeout=240000)

        def open_files():
            if not files.count():
                page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
                page.get_by_role('menuitem', name='File Manager...', exact=True).click(); files.wait_for(state='visible', timeout=30000)
            idle_files()

        def close_files():
            """The window is closed once its import has ended, before the game area or the menus are used."""
            if files.count():
                idle_files(); files.get_by_role('button', name='Close window', exact=True).last.click(); files.wait_for(state='detached', timeout=30000)


        def import_pet(path, count):
            """Uploaded in the Petz folder: the owner's name first when the game asks it (dialog 189), then dialog 192."""
            open_files(); files.locator('input[type=file]').set_input_files(str(path))
            page.locator('[data-native-dialog-id="189"],[data-native-dialog-id="192"]').first.wait_for(state='visible', timeout=60000)
            if page.locator('[data-native-dialog-id="189"]').count():
                name = dialog(189); name.locator('[data-native-control-id="1211"]').click(); page.keyboard.press('Control+A'); page.keyboard.type('Robin')
                name.locator('[data-native-control-id="1"]').click(); name.wait_for(state='detached', timeout=60000)
            confirm = dialog(192); confirm.locator('[data-native-control-id="1"]').click(); confirm.wait_for(state='detached', timeout=60000)
            wait_native(page, f"R=>R.owners.world.global66aa04==={count}", timeout=240)
            idle_files(); line = files.locator(f'[data-local-files-results] [data-name="{path.name}"]')
            assert line.get_attribute('data-code') == 'pet-imported-now', line.inner_text()

        import_pet(bunny['file'], 1); import_pet(pig['file'], 2); close_files()
        out['roster'] = sorted(native(page, ROSTER)); assert out['roster'] == sorted([bunny['name'], pig['name']]), out
        out['adoption'] = native(page, ADOPTION)
        out['genes'] = native(page, GENES)
        out['paths'] = native(page, PATHS)
        # Both animals on: the page gives the switches as {pig, bunny} (nativePigsBunniesValue), tests and older callers true.
        moved = native(page, "R=>{const v=R.owners.world.nativePigsBunnies;return v===true||(v?.pig===true&&v?.bunny===true);}")
        # A roster row keeps the LoadInfo path its file was saved with; the catalog (4bbb70) has the moved files.
        catalog = native(page, "R=>{const {world,heap}=R.owners;return Array.from({length:world.global66a59c},(_,i)=>{const b=heap.bytes(world.global66a598,i*0x430+0x202,260);return String.fromCharCode(...b.subarray(0,b.indexOf(0))).toLowerCase().replaceAll(String.fromCharCode(92),'/');});}")
        out['catalogPaths'] = [c for c in catalog if 'pig' in c or 'bunny' in c]
        assert sorted('/'.join(c.split('/')[-2:]) for c in out['catalogPaths']) == (['bunnyz/bunny.bunny', 'pigz/pig.pig'] if moved else ['catz/bunny.cat', 'dogz/pig.dog']), out
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
        slot = native(page, CASE_SLOT); page.mouse.move(slot['x'], slot['y']); page.mouse.down()
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2); page.mouse.up()
        poll("()=>document.querySelector('[data-native-popup=\"true\"]')!==null"); popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
        try: page.wait_for_function(ROWS_DRAWN, timeout=10000)
        except PlaywrightTimeoutError: pass  # sampled as they are: the assertion below shows what was not drawn
        # The rows are read before the native cache below (its bitmap readback is not on the popup's drawing path).
        out['rows'] = page.evaluate(ROW_ICONS); page.screenshot(path=str(out_dir / f'case-{runtime}.png'))
        out['native'] = native(page, ICONS)
        page.keyboard.press('Escape'); popup.wait_for(state='detached', timeout=60000)
        before = tick(); poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", before + 20)
        rows = {r['name']: r for r in out['native']['rows']}
        assert rows[bunny['name']]['type'] == 0 and rows[pig['name']]['type'] == 1, out
        assert all(r['flags'] & 0x19 == 0x19 for r in rows.values()), out
        # The breed's bitmap 0x41a (port-drawn, native-pig-bunny-icons.js) is the icon, in place of the species default
        # (66a968+4 for type 0 and +0 otherwise), and the cache holds Petz 4's life-stage words.
        assert rows[bunny['name']]['species'] == -1 and rows[pig['name']]['species'] == -1, out
        assert out['native']['defaultsDistinct'] and len(out['native']['cache']) == 2 and all(c['bitmap'] == 'bitmap' for c in out['native']['cache']), out
        assert sorted(tuple(c['text']) for c in out['native']['cache']) == [('Newborn Infant Baby-Bunny Adult',) * 2, ('Newborn Infant Piglet Adult',) * 2], out
        assert len(out['rows']) == 2 and all(r['icon'] and r['icon']['colors'] > 1 for r in out['rows']), {
            'out': out, 'pageErrors': errors, 'session': page.evaluate("()=>entryModule.applicationSession.snapshot().error")}
        # The port-drawn pig and bunny icons (native-pig-bunny-icons.js) replace Petz 4's star,
        # which both modules shared, so the two rows draw different icons.
        assert out['rows'][0]['icon']['hash'] != out['rows'][1]['icon']['hash'], out
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors
        print(json.dumps(out), flush=True)
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--pigs-bunnies', action='store_true', help='with the pigs and bunnies switch on (Pig.pig and Bunny.bunny moved)')
    parser.add_argument('--out', type=Path, default=OUT, help='screenshots and the built Petz 4 pets (bunny/, pig/)')
    args = parser.parse_args()
    bunny, pig = build_pets(args.out / 'bunny', PETZ4_BUNNY)[0], build_pets(args.out / 'pig', PETZ4_PIG)[0]
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'pigsBunnies': args.pigs_bunnies})

    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.out, bunny, pig)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
