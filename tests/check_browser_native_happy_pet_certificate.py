"""The Happy Pet Certificate earned on the production page.

An isolated browser profile imports read-only copies of the saved test male cat
and the two saved female cats through the page's import control, reloads,
and, when the page did not start there, travels to the Family Room. Unless the
Case's door timer has already brought the Calico female cat out, the check takes
her out of the Case with the pointer (an empty door slot's popup). She has not
earned the certificate (PetzInfo +5bc80 is 0), and her brain +134 is at most 10
and +160 at least 50, so her first PetSprite::RunUpdate (4d2d90) outside the
Adoption Center takes the certificate branch 4d2e0a..4d2f12: it
sets +5bc80, asks her v+8fc (GetMyAdoptedPetIndex 57e3b0, with 1) for her
adopted index and posts message 0x865/0x84a50000 with it to the Shell window
(or queues CommandList request 12 while DoWM_TIMER runs). Both reach 40a750,
which opens dialog 235 with procedure 40a480: the "%s" string 0x20b1 formatted
with her name in control 0x52c and bitmap 237 painted in control 0x529. The
check requires that dialog for her, presses OK with the pointer, and requires
the game to keep running with +5bc80 set and no second certificate.
The page runs in its default worker runtime; --runtime main pins the main thread."""
import argparse
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start
from tests.check_browser_native_goto import AREA, travel
from tests.native_application_context import native, application_worker, wait_native
from tests.fixture_pets import fixture_pet_path

ROOT = Path(__file__).parents[1]
OUT = ROOT / 'local' / 'happy-pet-certificate'
PETS = ['Pouncer', 'Jeep', 'Jester']
DIALOG = '[data-native-dialog-id="235"]'
STORED_NAMES = r"""async()=>{const {openBrowserNativePetStorage}=await import('/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return (await store.loadFiles()).map(f=>f.name).sort();}finally{store.close();}}"""
# Every adopted pet: roster name, +5bc80, and the brain +134/+160 values the branch reads.
ROSTER = r"""async R=>{const {world,heap}=R.owners,{getNativePetUpdateBrainValue}=await import('/native-pet-update.js'),rows=[];
 for(let i=0;i<world.global66aa04;i++){const b=heap.bytes(world.global66aa00,i*0x430+2,256),info=heap.readPointer(world.global66aa10,i*16+12);
  const brain=info.field9b0,value=o=>getNativePetUpdateBrainValue(null,brain,o,world);
  rows.push({name:String.fromCharCode(...b.subarray(0,b.indexOf(0))),id:heap.bytes(world.global66aa00,i*0x430,2)[0]|heap.bytes(world.global66aa00,i*0x430,2)[1]<<8,certificate:heap.bytes(info,0x5bc80,1)[0],b134:value(0x134),b160:value(0x160)});}
 return rows;}"""


JESTER = 3001  # the Calico female cat's saved registry id
TEXT = "R=>{const {world}=R.owners,b=world.global65898c;return{buffer:String.fromCharCode(...b.subarray(0,b.indexOf(0))),index:world.global659098,bitmap:world.global6590c4!==null};}"
EMPTY_SLOT = """R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,s=actor.execution,shell=world.getShlGlobals(),index=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(index===undefined)throw Error('No empty native Case slot');const b=heap.bytes(actor,0x3c74+index*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{index,x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight};}"""
OUT_OF_CASE = "(R,C,G,id)=>R.owners.manager.actors.slice(0,R.owners.manager.actorCount).some(a=>a&&(a.execution.field3694&65535)===id&&!(a.execution.field39a8&0x200))"


def admit(page, poll, pet_id):
    """Takes the pet out of the Case with the pointer: an empty door slot's popup lists the pets by registry id.
    The Case's door timer may already have brought her out (her row is then disabled): the popup is closed."""
    if native(page, OUT_OF_CASE, pet_id): return 'already out'
    slot = native(page, EMPTY_SLOT)
    page.mouse.move(slot['x'], slot['y']); page.mouse.down()
    pressed = page.evaluate("()=>entryModule.applicationSession.snapshot().application.tick")
    poll("tick=>entryModule.applicationSession.snapshot().application.tick>=tick+2", pressed)
    page.mouse.up(); poll("()=>document.querySelector('[data-native-popup=true]')!==null")
    row = page.locator(f'[data-native-popup="true"] [data-command-id="{pet_id}"]')
    if not row.is_enabled():
        page.keyboard.press('Escape'); wait_native(page, OUT_OF_CASE, pet_id); return 'door timer'
    row.click(); wait_native(page, OUT_OF_CASE, pet_id)
    return 'Case slot %d' % slot['index']


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        for index, name in enumerate(PETS):
            page.locator('input[type=file]').set_input_files({'name': f'{name}.pet', 'mimeType': 'application/octet-stream', 'buffer': fixture_pet_path(name).read_bytes()})
            want = sorted(f'{n}.pet' for n in PETS[:index + 1])
            for _ in range(120):
                if page.evaluate(STORED_NAMES) == want: break
                page.wait_for_timeout(250)
            assert page.evaluate(STORED_NAMES) == want, page.evaluate(STORED_NAMES)
        page.close(); page, errors, poll, tick = start(context, origin, runtime)
        out['roster'] = native(page, ROSTER); print(json.dumps({'stage': 'roster', **out}), flush=True)
        # The saved pets wait at the Family Room's Petz door, where RunUpdate reaches them.
        if page.locator(DIALOG).count() == 0:
            if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            out['admitted'] = admit(page, poll, JESTER)
        poll("()=>document.querySelector('[data-native-dialog-id=\"235\"]')!==null", timeout=480)
        page.screenshot(path=str(OUT / f'certificate-{runtime}.png'))
        # Control 0x52c is hidden (0x40000007): 40a480 paints its text itself.
        out['text'] = native(page, TEXT)
        out['roster'] = native(page, ROSTER)
        earned = [row for row in out['roster'] if row['certificate']]
        assert [row['name'] for row in earned] == ['Jester'], out
        assert out['text'] == {'buffer': 'Jester has achieved a perfect state of happiness.', 'index': 2, 'bitmap': True}, out
        page.locator(f'{DIALOG} [data-native-control-id="1"]').click()
        poll("()=>!document.querySelector('[data-native-dialog-id=\"235\"]')")
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 100)
        assert page.locator(DIALOG).count() == 0, out
        out['after'] = native(page, ROSTER)
        assert [row['name'] for row in out['after'] if row['certificate']] == ['Jester'], out
        assert not errors, errors
        print(json.dumps({'stage': 'happy-pet-certificate', **out}), flush=True)
        return out
    except Exception:
        try:
            page.screenshot(path=str(OUT / f'failure-{runtime}.png'))
            print(json.dumps({'stage': 'happy-pet-certificate-failure', 'errors': errors, 'state': page.evaluate("()=>entryModule.applicationSession.snapshot().error?.message??null")}), flush=True)
        except Exception as error:
            print('Failure diagnostics: ' + str(error), flush=True)
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    args = parser.parse_args()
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
