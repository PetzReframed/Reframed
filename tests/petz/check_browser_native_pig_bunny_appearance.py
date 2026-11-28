"""Controlled-seed public adoption appearance and saved-pet replay.

One fresh profile per invocation; only the normal initializer's LnZ seed input
is controlled. All selection, adoption, save and shutdown actions use the UI.
"""
import os
import subprocess
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from tests.petz.native_manual_save import save_petz
import argparse
import hashlib
import json
from pathlib import Path
import threading
import time
import traceback

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_pigs_bunnies import press_adoption
from tests.petz.built_pets import names
from tests.petz.check_browser_native_goto import AREA
from tests.petz.check_browser_native_pet_portrait import save_png
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.check_browser_native_scene_soak import CASE_SLOT
from tests.petz.native_application_context import native, wait_native

ROOT = Path(__file__).resolve().parents[2]
FIXTURE = '/tests/petz/native-pig-bunny-appearance-fixture.mjs'
FREE = "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}"
PICTURE = """async(R,C,G,slot)=>{const {world,heap}=R.owners,a=world.global66aacc.execution['field'+(0x3cf0+slot*16).toString(16)];const {createNativePetPicture}=await import('/petz/native-pet-picture.js');createNativePetPicture(world).capture(a);const x=heap.readPointer(a.execution.field4b64,0x1404),h=heap.readPointer(x,4),b=Array.from(world.globalLock(h));world.globalUnlock(h);return b;}"""
ROSTER = """async(R,C,G,name)=>{const {signatureForInfo}=await import('"""+FIXTURE+"""'),{world,heap}=R.owners,r=world.getNativePetRegistry(),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));const i=r.descriptorRows().slice(0,world.global66aa04).findIndex(row=>text(row.field2)===name);return i<0?null:signatureForInfo(r.infoRows()[i].fieldc,heap);} """


def start(context,origin,runtime):
 from tests.petz.check_browser_native_goto import SNAPSHOT
 from tests.petz.native_application_context import application_worker
 page=context.new_page();errors=[]
 page.on('pageerror',lambda e:errors.append(getattr(e,'stack',None) or str(e)))
 page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'))
 page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
 def poll(expression,arg=None,timeout=180):
  deadline=time.monotonic()+timeout
  while time.monotonic()<deadline:
   s=page.evaluate(SNAPSHOT)
   if s['error'] or errors:raise RuntimeError(s['error'] or errors)
   if page.evaluate(expression,arg):return
   button=page.get_by_role('button',name='Start game',exact=True)
   if button.is_visible():button.click()
   page.wait_for_timeout(50)
  raise AssertionError('Timed out: '+expression)
 poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
 assert ('worker' if application_worker(page) else 'main')==runtime,'Observed runtime differs'
 return page,errors,poll,lambda:page.evaluate(SNAPSHOT)['tick']

def original_rows(game_dir):
 from server.petz.assets import PeFile
 b=PeFile(game_dir/'Resource/Catz/Bunny.cat')
 r=PeFile(game_dir/'Resource/Petz 5 Rez.dll')
 rows={x.name.upper():b.data[x.offset:x.offset+x.size].decode('latin1') for x in b.resources if x.kind=='LNZ'}
 texture=next(x for x in r.resources if x.kind=='BMP' and x.name.upper()=='TERRYPINK')
 raw=r.data[texture.offset:texture.offset+texture.size]
 assert hashlib.sha256(raw[54:1074]).hexdigest()=='1f9e15d73701d114f4eadb027e8667139d05039c604854ec6f32f9a3b1d7580e'
 return {'profiles':rows,'authored':list(raw[54:1074])}

def assert_appearance_equal(before, after):
    # Native materialized LnZ text rounds PaintBall direction components;
    # reading normalizes them again. All discrete appearance fields stay exact.
    for age in ('adult', 'young'):
        assert before[age].keys() == after[age].keys()
        for key, expected in before[age].items():
            actual = after[age][key]
            if key != 'paint':
                assert expected == actual, (age, key, expected, actual)
                continue
            assert len(expected) == len(actual), (age, key)
            for old, new in zip(expected, actual):
                assert old[:1] == new[:1] and old[4:] == new[4:], (age, key, old, new)
                assert all(abs(a-b) <= 1e-6 for a, b in zip(old[1:4], new[1:4])), (age, key, old, new)


def adopt(page, poll, tick, breed, name):
    press_adoption(page, poll, tick, 2)
    deadline = time.monotonic() + 120
    adopted = False
    while time.monotonic() < deadline:
        if native(page, AREA) == 'Family Room':
            assert adopted
            return
        dialogs = page.locator('[role=dialog][data-native-dialog-id]')
        if dialogs.count():
            node = dialogs.last
            identity = node.get_attribute('data-native-dialog-id')
            if identity == '163' and not node.get_attribute('data-appearance-answered'):
                node.evaluate("e=>e.setAttribute('data-appearance-answered','1')")
                heading = node.locator('[data-native-control-id="1108"]').text_content()
                if heading.endswith(' ' + breed) and not adopted:
                    for control, value in [('1102', name), ('1103', 'Appearance test')]:
                        field = node.locator(f'[data-native-control-id="{control}"]')
                        field.click(); page.keyboard.press('Control+A'); page.keyboard.type(value)
                    node.locator('[data-native-control-id="1"]').click()
                    confirm = page.locator('[data-native-dialog-id="164"]')
                    confirm.wait_for(timeout=30000)
                    confirm.locator('[data-native-control-id="1"]').click()
                    adopted = True
                else:
                    node.locator('[data-native-control-id="2"]').click()
        page.wait_for_timeout(100)
    raise AssertionError('Public adoption did not complete')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='main')
    parser.add_argument('--breed', choices=['Pig', 'Bunny'], required=True)
    parser.add_argument('--seed', type=int, required=True)
    parser.add_argument('--group', required=True)
    parser.add_argument('--persist', action='store_true')
    parser.add_argument('--out', type=Path, default=ROOT/'local/pig-bunny-appearance')
    parser.add_argument('--verify-palette', action='store_true', help='Verify original Bunny palette colors; no effect on Pig/default workflows')
    parser.add_argument('--game-dir', type=Path, default=os.environ.get('PETZ_GAME_DIR'), required=not os.environ.get('PETZ_GAME_DIR'),
                        help='the original Petz 5 folder (default: PETZ_GAME_DIR)')
    parser.add_argument('--baseline-evidence', type=Path, help='Optional retained white Bunny appearance evidence')
    parser.add_argument('--child', action='store_true', help=argparse.SUPPRESS)
    args = parser.parse_args()
    assert not args.verify_palette or args.breed == 'Bunny', 'Palette verification requires Bunny'
    assert not args.baseline_evidence or args.breed == 'Bunny' and args.group == 'white', 'Baseline comparison is white Bunny only'
    assert args.seed > 0, 'Zero is the native random-seed sentinel'
    out = args.out/args.runtime/(args.breed.lower()+'-'+args.group)
    if not args.child:
        assert not out.exists(), 'Fresh output required; preserve previous evidence'
        out.mkdir(parents=True)
        (out/'checker.py').write_bytes(Path(__file__).read_bytes())
        begun=time.monotonic(); timed=False
        with (out/'run.log').open('w', encoding='utf8') as log:
            child=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),*sys.argv[1:],'--child'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT)
            print(json.dumps({'pid':child.pid,'out':str(out)}),flush=True)
            try: code=child.wait(timeout=600 if args.persist else 300)
            except subprocess.TimeoutExpired:
                timed=True
                subprocess.run(['taskkill','/PID',str(child.pid),'/T','/F'],capture_output=True)
                code=child.wait(timeout=30)
        terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-begun}
        (out/'terminal.json').write_text(json.dumps(terminal,indent=2),encoding='utf8')
        print(json.dumps(terminal)); raise SystemExit(code if code else int(timed))
    out.mkdir(parents=True, exist_ok=True)
    sources = sorted((ROOT/'web').rglob('*.js')) + sorted((ROOT/'web/content').rglob('*.json')) + sorted((ROOT/'server').rglob('*.py')) + sorted((ROOT/'tests').rglob('*.py')) + [Path(__file__), ROOT/FIXTURE.lstrip('/')]
    if args.verify_palette: sources += [args.game_dir/name for name in ['Resource/Catz/Bunny.cat','Resource/Petz 5 Rez.dll','Petz 5.exe']]
    if args.baseline_evidence: sources.append(args.baseline_evidence)
    pins = lambda: {str(p.resolve()): hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    before = pins()
    evidence = {'runtime': args.runtime, 'breed': args.breed, 'seed': args.seed, 'group': args.group, 'controlledSeed': True}
    def record(stage, **values):
        evidence.update(values)
        (out/'evidence.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
        print(json.dumps({'stage': stage, 'breed': args.breed, 'seed': args.seed, 'group': args.group}), flush=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'pigsBunnies': True})
    class Handler(base):
        def log_message(self, *args): pass
        def do_GET(self):
            if self.path == FIXTURE:
                payload = (ROOT/FIXTURE.lstrip('/')).read_text(encoding='utf-8').replace("'../../web/", "'/").encode('utf-8')
                self.send_response(200)
                self.send_header('Content-Type', 'text/javascript; charset=utf-8')
                self.send_header('Content-Length', str(len(payload)))
                self.end_headers(); self.wfile.write(payload)
                return
            super().do_GET()
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            context = browser.new_context(viewport={'width': 1200, 'height': 900})
            page = None
            try:
                record('starting', origin=origin)
                page, errors, poll, tick = start(context, origin, args.runtime)
                assert native(page, AREA) == 'Adoption Center'
                slot = native(page, FREE); assert slot >= 0
                native(page, "async(R,C,G,a)=>{const {installSeed}=await import('"+FIXTURE+"');installSeed(R,a);}", {'breed': args.breed, 'seed': args.seed})
                try:
                    press_adoption(page, poll, tick, slot)
                    poll("()=>document.querySelector('[data-native-popup=true]')!==null", timeout=30)
                    rows = page.locator('[data-native-popup=true] [data-command-id]')
                    command = next(row for row in rows.all() if row.text_content() == args.breed)
                    command.click()
                    wait_native(page, "(R,C,G,i)=>R.owners.world.pigBunnyAppearanceSeed?.completed&&!!R.owners.world.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]?.execution.field4b64", slot, timeout=60)
                    sample = native(page, "async(R,C,G,slot)=>{const {snapshotSample}=await import('"+FIXTURE+"');return snapshotSample(R,{slot});}", slot)
                    record('generated', sample=sample)
                    if args.verify_palette:
                        oracle=native(page, "async(R,C,G,a)=>{const {verifyPalette}=await import('"+FIXTURE+"');return verifyPalette(R,a);}", {'slot':slot,'group':args.group,**original_rows(args.game_dir)})
                        record('palette-verified', paletteOracle=oracle)
                    if args.baseline_evidence:
                        prior=json.loads(args.baseline_evidence.read_text(encoding='utf8'))['sample']
                        assert_appearance_equal(prior['signature'],sample['signature'])
                        record('baseline-verified', baselineEvidence=str(args.baseline_evidence))
                finally:
                    native(page, 'R=>R.owners.world.pigBunnyAppearanceSeed?.restore()')
                assert sample['seed'] == args.seed, sample
                assert sample['group'] == args.group, sample
                adult, young = sample['signature']['adult'], sample['signature']['young']
                assert adult['textures'] == young['textures']
                assert [b[0] for b in adult['balls']] == [b[0] for b in young['balls']]
                poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+10, timeout=30)
                picture = native(page, PICTURE, slot)
                save_png(picture, out/'portrait.png')
                page.screenshot(path=str(out/'preview.png'))
                record('appearance-captured', portraitHash=hashlib.sha256(bytes(picture)).hexdigest(), observedRuntime=args.runtime)
                if args.persist:
                    name = names()['adopted']
                    adopt(page, poll, tick, args.breed, name)
                    initial = native(page, ROSTER, name)
                    assert initial == sample['signature'], {'preview':sample['signature'], 'adopted':initial}
                    save_petz(page)
                    poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved \\d+ pets? in this browser\\.$/.test(e.textContent))", timeout=90)
                    files = page.evaluate("async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),s=await openBrowserNativePetStorage();try{return(await s.loadFiles()).map(f=>({name:f.name,bytes:Array.from(f.bytes)}));}finally{s.close();}}")
                    saved = next(f for f in files if f['name'] == name+'.pet')
                    (out/(name+'.pet')).write_bytes(bytes(saved['bytes']))
                    record('saved', savedFileHash=hashlib.sha256(bytes(saved['bytes'])).hexdigest(), adoptedSignature=initial)
                    close_observed(page, poll, lambda value: record('closed-before-reload', closed=value))
                    page.close()
                    page, errors, poll, tick = start(context, origin, args.runtime)
                    # Saved LnZ text is parsed lazily when the pet is admitted.
                    # A roster-only PetzInfo has empty parsed arrays at startup.
                    if not native(page, ROSTER, name)['adult']['balls']:
                        target = native(page, CASE_SLOT); assert target
                        page.mouse.move(target['x'], target['y']); page.mouse.down()
                        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+2)
                        page.mouse.up()
                        poll("()=>document.querySelector('[data-native-popup=true]')!==null", timeout=30)
                        pet_id = native(page, "(R,C,G,name)=>{const w=R.owners.world,t=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));return w.getNativePetRegistry().descriptorRows().slice(0,w.global66aa04).find(r=>t(r.field2)===name).field0;}", name)
                        page.locator(f'[data-native-popup=true] [data-command-id="{pet_id}"]').click()
                        until = time.monotonic()+60
                        while time.monotonic()<until:
                            restored = native(page, ROSTER, name)
                            if restored and restored['adult']['balls']: break
                            page.wait_for_timeout(100)
                    restored = native(page, ROSTER, name)
                    record('readback-observed', restoredSignature=restored)
                    assert_appearance_equal(initial, restored)
                    record('reloaded', restoredSignature=restored)
                assert not errors, errors
                close_observed(page, poll, lambda value: record('closed', finalClosed=value))
                record('passed', status='passed')
            except BaseException as error:
                record('failed', status='failed', error=repr(error), traceback=traceback.format_exc())
                if page:
                    try:
                        page.screenshot(path=str(out/'failure.png'), timeout=5000)
                        native(page, 'R=>R.owners.world.pigBunnyAppearanceSeed?.restore()')
                        close_observed(page, poll, lambda value: record('failure-closed', failureClosed=value))
                    except BaseException as close_error: record('failure-close-error', closeError=repr(close_error))
                raise
            finally:
                context.close(); browser.close()
    finally:
        server.shutdown(); server.server_close()
        after = pins()
        (out/'pins.json').write_text(json.dumps({'before':before, 'after':after, 'unchanged':before==after}, indent=2), encoding='utf-8')
        assert before == after, 'Sources changed during profile'


if __name__ == '__main__':
    main()
