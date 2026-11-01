"""The Case popup with special breed pets (a Bunny cat and a Pig dog) in the roster.

Bunny.cat and Pig.dog are the two installed breeds whose LoadInfo flags (0x19)
send PetzIcons::GetIcon 4d70a0 through the breed icon cache 4d6950, which loads
the breed module and asks it for bitmap 0x41a (LoadAnIcon 4d6bf0) and strings
0x44c/0x44d. Neither module has those resources, so the original falls back to
the species icon and text. An isolated profile with no pets imports read-only
copies of a Petz 4 Bunny cat and a Petz 4 Pig dog from local/import-from/pets
with File > Import From > Petz 3... (Manual Search), opens the Case popup with
the pointer and checks both rows: listed, the cache holds both breeds with no
bitmap, each row's icon is its species default and draws non-empty, and the
game keeps running. The server is this check's own, on a free port."""
import argparse
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start
from tests.check_browser_native_goto import AREA, travel
from tests.check_browser_native_import_from import ROSTER, CASE_SLOT
from tests.native_application_context import native, wait_native

ROOT = Path(__file__).parents[1]
OUT = ROOT / 'local' / 'special-breed-icon' / 'browser'
PETS = ROOT / 'local' / 'import-from' / 'pets'
# The icon each roster row gets (4d70a0), the species defaults (66a968) and the 4d6950 cache rows.
ICONS = """async R=>{const {world,heap}=R.owners,{createNativeCasePetPopup}=await import('/native-case-pet-popup.js'),popup=createNativeCasePetPopup(world);
 const word=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getUint32(0,true);};
 const defaults=[heap.readPointer(world.global66a968,0),heap.readPointer(world.global66a968,4)];
 const rows=Array.from({length:world.global66aa04},(_,i)=>{const d=heap.bytes(world.global66aa00,i*0x430,0x430),icon=popup.selectIcon(world.global66a968,d);return{name:String.fromCharCode(...d.subarray(2,d.indexOf(0,2))),type:word(world.global66aa00,i*0x430+0x310),flags:word(world.global66aa00,i*0x430+0x314),species:icon===defaults[0]?0:icon===defaults[1]?1:-1};});
 const vector=world.global66a920,count=vector.field4,cache=Array.from({length:count},(_,i)=>{const b=heap.bytes(vector.field0,i*16,16);return{id:new DataView(b.buffer,b.byteOffset,16).getUint16(0,true),bitmap:heap.readPointer(vector.field0,i*16+4)===null?null:'bitmap'};});
 return{rows,cache,defaultsDistinct:defaults[0]!==defaults[1]};}"""
# The Adoption Center's Pick A Pet rows (4dddc0): breeds 66a598 up to count 66a59c less 1 (+1 when Shell+278 is 2).
ADOPTION = """R=>{const {world,heap}=R.owners,skip=(world.getShlGlobals().field278===2?1:0)+1;return{skip,breeds:Array.from({length:world.global66a59c},(_,i)=>{const b=heap.bytes(world.global66a598,i*0x430+0x330,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));})};}"""
ROW_ICONS = """()=>[...document.querySelectorAll('[data-native-popup="true"] [data-command-id]')].map(row=>{const c=row.querySelector('canvas[data-menu-icon]');if(!c)return{text:row.innerText,icon:null};const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<d.length;i+=4)colors.add(d[i]<<16|d[i+1]<<8|d[i+2]);let sum=0;for(const v of d)sum=(sum*31+v)>>>0;return{text:row.innerText,icon:{width:c.width,height:c.height,colors:colors.size,hash:sum}};})"""


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')

        def dialog(template):
            box = page.locator(f'[data-native-dialog-id="{template}"]'); box.wait_for(state='visible', timeout=60000); return box

        def import_pet(path, count):
            page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
            page.get_by_role('menuitem', name='Import From', exact=True).click()
            page.get_by_role('menuitem', name='Petz 3...', exact=True).click()
            page.locator('[data-native-dialog-id="189"],[data-native-dialog-id="168"]').first.wait_for(state='visible', timeout=60000)
            if page.locator('[data-native-dialog-id="189"]').count():
                name = dialog(189); name.locator('[data-native-control-id="1211"]').click(); page.keyboard.press('Control+A'); page.keyboard.type('Robin')
                name.locator('[data-native-control-id="1"]').click(); name.wait_for(state='detached', timeout=60000)
            choice = dialog(168); choice.locator('[data-native-control-id="1137"]').click(); choice.wait_for(state='detached', timeout=60000)
            picker = page.locator('dialog[data-native-open-file="true"]'); picker.wait_for(state='visible', timeout=60000)
            picker.locator('input[type=file]').set_input_files(str(path))
            poll("()=>!document.querySelector('dialog[data-native-open-file] button.nd-push').disabled")
            picker.get_by_role('button', name='Open', exact=True).click(); picker.wait_for(state='detached', timeout=60000)
            confirm = dialog(192); confirm.locator('[data-native-control-id="1"]').click(); confirm.wait_for(state='detached', timeout=60000)
            wait_native(page, f"R=>R.owners.world.global66aa04==={count}", timeout=240)

        import_pet(PETS / 'Cotton.pet', 1); import_pet(PETS / 'Wilbur.pet', 2)
        out['roster'] = sorted(native(page, ROSTER)); assert out['roster'] == ['Cotton', 'Wilbur'], out
        out['adoption'] = native(page, ADOPTION)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
        slot = native(page, CASE_SLOT); page.mouse.move(slot['x'], slot['y']); page.mouse.down()
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2); page.mouse.up()
        poll("()=>document.querySelector('[data-native-popup=\"true\"]')!==null"); popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
        out['rows'] = page.evaluate(ROW_ICONS); page.screenshot(path=str(OUT / f'case-{runtime}.png'))
        out['native'] = native(page, ICONS)
        page.keyboard.press('Escape'); popup.wait_for(state='detached', timeout=60000)
        before = tick(); poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", before + 20)
        rows = {r['name']: r for r in out['native']['rows']}
        assert rows['Cotton']['type'] == 0 and rows['Wilbur']['type'] == 1, out
        assert all(r['flags'] & 0x19 == 0x19 for r in rows.values()), out
        # The breed modules have no bitmap 0x41a: GetIcon returns the species default, 66a968+4 for type 0 and +0 otherwise.
        assert rows['Cotton']['species'] == 1 and rows['Wilbur']['species'] == 0, out
        assert out['native']['defaultsDistinct'] and len(out['native']['cache']) == 2 and all(c['bitmap'] is None for c in out['native']['cache']), out
        assert len(out['rows']) == 2 and all(r['icon'] and r['icon']['colors'] > 1 for r in out['rows']), out
        assert out['rows'][0]['icon']['hash'] != out['rows'][1]['icon']['hash'], out
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors
        print(json.dumps(out), flush=True)
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    args = parser.parse_args()
    for name in ('Cotton.pet', 'Wilbur.pet'):
        if not (PETS / name).is_file(): raise SystemExit(f'Copy the Petz 4 pet to {PETS / name} first (read-only source D:\\Others\\Petz 4\\Adopted Petz).')
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
