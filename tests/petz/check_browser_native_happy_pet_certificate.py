"""The Happy Pet Certificate earned on the production page.

An isolated browser profile imports the test male cat and the two test female
cats, built through the port's adoption (tests/petz/built_pets.py; the Calico
without the certificate a built pet of 50 or more carries), through the page's import control, reloads,
and, when the page did not start there, travels to the Family Room. A pet the
game brings to the Case's Door by itself holds a Case slot while it waits behind
the closed Door, then comes out or goes back into the Case: the check waits for
the Calico female cat to be in the room, or for her certificate, and takes her
out of the Case with the pointer (Pick A Pet from an empty slot) if she is in the
Case or went back (the photo check's admit). She has not
earned the certificate (PetzInfo +5bc80 is 0), her brain +134 is at most 10
and +160 at least 50, and her owner text (+5bbb8) is not the static empty text
0x5b6428 (Adopt Now gave her the name its naming dialog offers in a new home,
string 0x1c02), so her first PetSprite::RunUpdate (4d2d90) outside the
Adoption Center takes the certificate branch 4d2e0a..4d2f12: it
sets +5bc80, asks her v+8fc (GetMyAdoptedPetIndex 57e3b0, with 1) for her
adopted index and posts message 0x865/0x84a50000 with it to the Shell window
(or queues CommandList request 12 while DoWM_TIMER runs). Both reach 40a750,
which opens dialog 235 with procedure 40a480: the "%s" string 0x20b1 formatted
with her name in control 0x52c and bitmap 237 painted in control 0x529. The
check requires that dialog for her, presses OK with the pointer, and requires
the game to keep running with +5bc80 set and no second certificate.
She qualifies by her own built state, which the check requires first: growth (+160, biorhythm 8) is her
age in tests/petz/test-pets.js (51) and neglect (+134, biorhythm 7) a new pet's; the male cat (33) and
the Siamese female cat (45) are younger than 50. No cheat stands in for the award: Cheat Options' Award
certificate only sets +5bc80, without this branch, its message or dialog 235.
The server sets hideHappyPetCertificate to False so the certificate window opens
rather than following the port default that hides it.
The page runs in its default worker runtime; --runtime main pins the main thread."""
import argparse
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_photo import admit
from tests.petz.native_case_admission_browser import CAT_ID
from tests.petz.built_pets import names, build_pets

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'happy-pet-certificate'
PETS = [(names()['maleCat']), (names()['femaleCat']), (names()['secondFemaleCat'])]
# Built together in this order, the Calico female cat has an ID of her own (3001); the Siamese female cat gets the male
# cat's 3000 again, and the game gives the one of them it loads second a new ID (tests/petz/built_pets.py). The check
# finds her by name. A built pet of 50 or more carries the certificate, as one that grew up in a home does
# (tests/petz/native-built-pet-fixture.js); she is built without it (certificate: False), so she earns it here.
BUILT = ('maleCat', {'role': 'secondFemaleCat', 'certificate': False}, 'femaleCat')
DIALOG = '[data-native-dialog-id="235"]'
STORED_NAMES = r"""async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return (await store.loadFiles()).map(f=>f.name).sort();}finally{store.close();}}"""
# Every adopted pet: roster name, +5bc80, and the brain +134/+160 values the branch reads.
ROSTER = r"""async R=>{const {world,heap}=R.owners,{getNativePetUpdateBrainValue}=await import('/petz/native-pet-update.js'),rows=[];
 for(let i=0;i<world.global66aa04;i++){const b=heap.bytes(world.global66aa00,i*0x430+2,256),info=heap.readPointer(world.global66aa10,i*16+12);
  const brain=info.field9b0,value=o=>getNativePetUpdateBrainValue(null,brain,o,world);
  rows.push({name:String.fromCharCode(...b.subarray(0,b.indexOf(0))),id:heap.bytes(world.global66aa00,i*0x430,2)[0]|heap.bytes(world.global66aa00,i*0x430,2)[1]<<8,certificate:heap.bytes(info,0x5bc80,1)[0],b134:value(0x134),b160:value(0x160)});}
 return rows;}"""


# Every live pet: +5bc80 and brain +134/+160 through the update's own reader (with its actor), and BYTE 6587d0, under
# which RunUpdate queues the certificate notice instead of posting message 0x865.
LIVE = r"""async R=>{const {world,heap,manager}=R.owners,{getNativePetUpdateBrainValue}=await import('/petz/native-pet-update.js'),pets=[];
 for(const a of manager.actors.slice(0,manager.actorCount)){let s,info;try{s=a.execution;info=s.field4b64;}catch{continue;}if(!info?.field9b0)continue;
  try{pets.push({id:s.field3694&65535,state:a.stateMachine?.field4??null,certificate:heap.bytes(info,0x5bc80,1)[0],b134:getNativePetUpdateBrainValue(a,info.field9b0,0x134,world),b160:getNativePetUpdateBrainValue(a,info.field9b0,0x160,world)});}catch(e){pets.push({id:s.field3694&65535,error:String(e)});}}
 return{pets,noticesQueued:world.global6587d0??null};}"""


TEXT = "R=>{const {world}=R.owners,b=world.global65898c;return{buffer:String.fromCharCode(...b.subarray(0,b.indexOf(0))),index:world.global659098,bitmap:world.global6590c4!==null};}"


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        files = {row['name']: row['file'] for row in build_pets(OUT / 'pets', *BUILT, reuse=True)}
        for index, name in enumerate(PETS):
            page.locator('input[type=file]').set_input_files({'name': f'{name}.pet', 'mimeType': 'application/octet-stream', 'buffer': files[name].read_bytes()})
            want = sorted(f'{n}.pet' for n in PETS[:index + 1])
            for _ in range(120):
                if page.evaluate(STORED_NAMES) == want: break
                page.wait_for_timeout(250)
            assert page.evaluate(STORED_NAMES) == want, page.evaluate(STORED_NAMES)
        page.close(); page, errors, poll, tick = start(context, origin, runtime)
        out['roster'] = native(page, ROSTER); print(json.dumps({'stage': 'roster', **out}), flush=True)
        # The branch's state: the Calico female cat alone has neglect at most 10 and growth at least 50 (her flag may
        # already be set, if she came out by herself before this read).
        qualifying = [row['name'] for row in out['roster'] if row['b134'] <= 10 and row['b160'] >= 50]
        assert qualifying == [names()['secondFemaleCat']], out
        # The built pets wait at the Family Room's Petz door, where RunUpdate reaches them.
        if page.locator(DIALOG).count() == 0:
            if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            out['admitted'] = admit(page, poll, tick, [native(page, CAT_ID, names()['secondFemaleCat'])], done=lambda: page.locator(DIALOG).count() > 0)[0]
        try: poll("()=>document.querySelector('[data-native-dialog-id=\"235\"]')!==null", timeout=480)
        except AssertionError:
            print(json.dumps({'stage': 'certificate-timeout', 'area': native(page, AREA), 'roster': native(page, ROSTER), 'live': native(page, LIVE)}), flush=True)
            raise
        page.screenshot(path=str(OUT / f'certificate-{runtime}.png'))
        # Control 0x52c is hidden (0x40000007): 40a480 paints its text itself.
        out['text'] = native(page, TEXT)
        out['roster'] = native(page, ROSTER)
        earned = [row for row in out['roster'] if row['certificate']]
        assert [row['name'] for row in earned] == [(names()['secondFemaleCat'])], out
        assert out['text'] == {'buffer': (names()['secondFemaleCat']+' has achieved a perfect state of happiness.'), 'index': 2, 'bitmap': True}, out
        page.locator(f'{DIALOG} [data-native-control-id="1"]').click()
        poll("()=>!document.querySelector('[data-native-dialog-id=\"235\"]')")
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 100)
        assert page.locator(DIALOG).count() == 0, out
        out['after'] = native(page, ROSTER)
        assert [row['name'] for row in out['after'] if row['certificate']] == [(names()['secondFemaleCat'])], out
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
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'hideHappyPetCertificate': False})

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
