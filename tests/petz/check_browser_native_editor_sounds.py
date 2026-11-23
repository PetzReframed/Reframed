"""Choose sounds for an Editor interaction with the original Add / Remove Sounds dialog, play them, save the playscene
with the sound files embedded and play the embedded copies after a page reload, in either browser runtime.

Uses the ordinary skip-pregame configuration and no native state, biology, randomness or procedure overrides. The
check only observes DirectSound buffer plays (it wraps the platform's buffer dispatch to record them).

- Define Interactions (page 15): New Interaction, then the popup's Play Sound... > Add / Remove Sounds ... (0x4e71,
  1001642e): dialog 208 (AddRemoveDlgProc 10012300). Its list 0x4dd (100112f0) holds the .wav files that FindFiles finds
  in <root>\\resource\\playscene editor (each passes CWave::QuickCheckValid 43c180).
- The port's Add Sound Files... panel adds a generated .wav to that folder, kept in this browser; the list is filled again.
- A press on a row toggles it (10017170 -> 10015300; 1000f910 copies the selection into the interaction's +3ccc).
- A right press on a row opens the popup of 10015390; Preview Sound plays it (15c30 row 1000 -> XSoundPlay 1000ec30).
- Port bug fix ("Double-Click a sound to play!"): a double-click toggles the row once and its LBN_DBLCLK plays it.
- On page 20 the saved file carries the interaction's sound names and, after the backdrop/icon flags, the sound list
  1000d452: "more", "\\resource\\playscene editor\\<name>" and the XMemory copy of each file, then "done".
- After a page reload the playscene is entered from Go To > Custom Scenes (1000d910 flag 0): 1000e16d reads the files
  into +d84/+d90 (the Editor XMemory table 1f804); presses inside the interaction (1000c030) play its sounds from the
  embedded copies (XSound::XSoundPlay 48c3a0). The uploaded .wav is still in the folder (kept in this browser).

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_editor_sounds --runtime worker
"""
import argparse
import json
import math
import os
import struct
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from server.petz.import_assets import ASSET_ROOT
from server.petz.native_application_bundle import export_application_bundle
from server.petz.native_application_resources import application_startup_payload
from server.petz.native_font_transport import load_native_font_packet
from tools.petz.bundle_jxl import tree_pictures
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import SNAPSHOT, travel, press, arrive
from tests.petz.check_browser_native_editor_save import session, start
from tests.petz.check_browser_native_editor_media import MOUSE, FILE, i32, mystring

ROOT = Path(__file__).parents[2]
GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
NAME = 'Browser Sounds'
OUT = ROOT / 'local/editor-media'
UPLOAD = 'chime.wav'


def wav8(n, rate=11025):
    """A mono 8-bit PCM RIFF/WAVE file of n samples."""
    data = bytes(int(128 + 100 * math.sin(i * 2 * math.pi * 880 / rate)) & 255 for i in range(n))
    fmt = struct.pack('<HHIIHH', 1, 1, rate, rate, 1, 8)
    body = b'WAVE' + b'fmt ' + i32(len(fmt)) + fmt + b'data' + i32(len(data)) + data
    return b'RIFF' + i32(len(body)) + body


# Editor state: the interactions' sounds, the embedded sound list (+d84 names, +d90 memories) and the dialog owner +f00.
STATE = r"""R=>{const{world,heap}=R.owners,a=world.global66a820,i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);},text=p=>{if(!p)return null;const b=heap.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const n=i32(a,0xd34),rows=heap.readPointer(a,0xd30),objects=[];
 for(let i=0;i<n;i++){const o=heap.readPointer(rows,i*4),pc=i32(o,0x3c68),pp=heap.readPointer(o,0x3c64),pts=[];for(let k=0;k<pc;k++)pts.push([i32(pp,k*8),i32(pp,k*8+4)]);const sn=i32(o,0x3cd0),sd=heap.readPointer(o,0x3ccc);
  objects.push({points:pts,selected:heap.bytes(o)[0x3cb4],transparent:i32(o,0x3cd8),mode:i32(o,0x3cc4),bmp:heap.readPointer(o,0x3cc8)!==null,sounds:Array.from({length:sn},(_,k)=>text(heap.readPointer(sd,k*4)))});}
 const en=i32(a,0xd88),ed=heap.readPointer(a,0xd84),md=heap.readPointer(a,0xd90),embedded=Array.from({length:en},(_,k)=>{const m=heap.readPointer(md,k*4);return{name:text(heap.readPointer(ed,k*4)),table:m?m.field0:null,size:m?m.field8:null};});
 return{page:a.fielddd4,count:n,objects,embedded,memories:i32(a,0xd94),active:world.getNativeEditorModuleStaticBytes(a.field0.module,0x24f20,1)[0],stack:heap.stackDiagnostics()};}"""
# Record every DirectSound buffer Play (+30) that succeeds, with the routed file name.
SOUNDS = r"""async(R,C,G)=>{const{world:w}=R.owners,audio=w.invokeNativeSoundBuffer,route=w.routeNativeSoundBuffer,names=new Map();if(G.editorSounds)return G.editorSounds.length;G.editorSounds=[];
 if(route)w.routeNativeSoundBuffer=function(buffer,metadata){const r=route.call(this,buffer,metadata);names.set(buffer,String(metadata?.name));return r;};
 w.invokeNativeSoundBuffer=function(buffer,table,slot,...args){const r=audio.call(this,buffer,table,slot,...args);if(slot===0x30&&r===0)G.editorSounds.push({tick:R.snapshot().tick,name:names.get(buffer)??null});return r;};return 0;}"""
PLAYED = r"""(R,C,G)=>G.editorSounds??null"""
# The size of a file in the native filesystem, or null.
KEPT = r"""(R,C,G,path)=>R.owners.filesystem.fileBytes(path)?.length??null"""
LIST = """()=>[...document.querySelectorAll('[data-native-dialog-id="208"] [data-native-control-id="1245"] [role=option]')].map(e=>({text:e.textContent,selected:e.getAttribute('aria-selected')==='true'}))"""


def run(browser, origin, runtime, upload):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll = session(context)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n)
        state = lambda: native(page, STATE)
        played = lambda: native(page, PLAYED)

        def dialog(n):
            poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null")
            return page.locator(f'[data-native-dialog-id="{n}"]')

        def menu(d, top, row):
            d.get_by_role('menuitem', name=top, exact=True).click()
            d.locator('[role=menu] button', has_text=row).first.click()

        offset = {}

        def to(x, y, steps=6):
            m = native(page, MOUSE)
            if not offset:
                page.mouse.move(m['left'] + 100 * m['sx'], m['top'] + 100 * m['sy']); wait(3)
                n = native(page, MOUSE); offset.update(dx=n['x'] - 100, dy=n['y'] - 100)
            page.mouse.move(m['left'] + (x - offset['dx']) * m['sx'], m['top'] + (y - offset['dy']) * m['sy'], steps=steps); wait(3)

        def choose(paths):
            poll("()=>document.querySelector('[data-native-open-file=true]')!==null")
            picker = page.locator('[data-native-open-file="true"]')
            out['picker'] = {'title': picker.locator('h2').inner_text(), 'multiple': picker.locator('input[type=file]').evaluate('e=>e.multiple'), 'accept': picker.locator('input[type=file]').get_attribute('accept')}
            picker.locator('input[type=file]').set_input_files([str(p) for p in paths])
            poll("()=>!document.querySelector('[data-native-open-file=true] button').disabled")
            picker.get_by_role('button', name='Open').click()
            poll("()=>document.querySelector('[data-native-open-file=true]')===null"); wait(4)

        def row(name):
            return page.locator('[data-native-dialog-id="208"] [data-native-control-id="1245"] [role=option]', has_text=name).first

        start(page, poll, runtime, origin)
        native(page, SOUNDS)
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Editor'); d = dialog(252)
        menu(d, 'Goto', 'Define Interactions'); d = dialog(267); wait(3)
        d.locator('[data-native-control-id="1267"]').click(); wait(4)
        o = state()['objects'][0]; (l, t), (r, _), (_, b) = o['points'][0], o['points'][1], o['points'][2]
        cx, cy = (l + r) // 2, (t + b) // 2
        # Play Sound... > Add / Remove Sounds ... (0x4e71): dialog 208 under s_EditorDialogBoxActive.
        to(cx, cy); page.mouse.down(button='right'); wait(3); page.mouse.up(button='right')
        poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        page.locator('[data-native-track-popup="true"] [data-native-submenu="Play Sound..."]').click()
        page.locator('[data-native-submenu-panel="true"] button', has_text='Add / Remove Sounds').first.click()
        dialog(208); wait(4)
        out['opened'] = s = state()
        assert s['active'] == 1, out
        shipped = sorted(p.name for p in (GAME / 'Resource' / 'Playscene Editor').iterdir() if p.suffix.lower() == '.wav')
        out['rows'] = rows = page.evaluate(LIST)
        # FindFiles' order is the folder's: the installed NTFS directory order (upper-case names).
        assert [r['text'] for r in rows] == sorted(shipped, key=str.upper) and not any(r['selected'] for r in rows), out
        # The port's panel: the generated .wav joins the folder and the list is filled again.
        page.locator('[data-port-editor-sounds="true"] button').click(); choose([upload])
        assert out['picker'] == {'title': 'Add Sound Files', 'multiple': True, 'accept': '.wav'}, out
        poll(f"()=>[...document.querySelectorAll('[data-native-dialog-id=\"208\"] [role=option]')].some(e=>e.textContent==='{UPLOAD}')")
        out['refilled'] = page.evaluate(LIST)
        assert sorted(r['text'] for r in out['refilled']) == sorted(shipped + [UPLOAD]), out
        # A press on a row toggles it and copies the selection into the interaction's sounds (list order). The two
        # presses on Wind1.wav are further apart than GetDoubleClickTime (500 ms), so neither is a WM_LBUTTONDBLCLK.
        row('Bird1.wav').click(); wait(2); row(UPLOAD).click(); wait(2); row('Wind1.wav').click(); wait(2); page.wait_for_timeout(600); row('Wind1.wav').click(); wait(3)
        order = [r['text'] for r in out['refilled']]
        expected = sorted(['Bird1.wav', UPLOAD], key=order.index)
        out['chosen'] = s = state()
        assert s['objects'][0]['sounds'] == expected, out
        assert [r['text'] for r in page.evaluate(LIST) if r['selected']] == expected, out
        # A right press on a row: the popup of 10015390; Preview Sound plays the file.
        before = len(played())
        box = row(UPLOAD).bounding_box(); page.mouse.move(box['x'] + 10, box['y'] + box['height'] / 2); page.mouse.down(button='right'); page.mouse.up(button='right')
        poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        out['previewRows'] = page.evaluate("()=>[...document.querySelectorAll('[data-native-track-popup=true] button')].map(e=>e.textContent)")
        assert out['previewRows'][0] == f"Preview Sound: '{UPLOAD}'" and 'Stop Sound' in out['previewRows'][1] and 'Remove All' in out['previewRows'][-1], out
        page.locator('[data-native-track-popup="true"] button').first.click(); wait(10)
        out['preview'] = played()[before:]
        assert any(UPLOAD.lower() in (p['name'] or '').lower() for p in out['preview']), out
        # Port bug fix: a double-click on Wind1.wav toggles it once (on, then off again) and plays it each time.
        for _ in range(2):
            page.wait_for_timeout(600); before = len(played()); row('Wind1.wav').dblclick(); wait(8)
            out.setdefault('double', []).append([(p['name'] or '').split('\\')[-1].lower() for p in played()[before:]])
        assert out['double'] == [['wind1.wav'], ['wind1.wav']] and state()['objects'][0]['sounds'] == expected, out
        dialog(208).locator('[data-native-control-id="1"]').click(); poll("()=>document.querySelector('[data-native-dialog-id=\"208\"]')===null"); wait(4)
        assert state()['active'] == 0 and state()['objects'][0]['sounds'] == expected, out
        # Save on page 20.
        menu(d, 'Goto', 'Save Your Playscene'); d = dialog(272)
        out['beforeSave'] = state()
        d.locator('[data-native-control-id="1269"]').fill(NAME); d.locator('[data-native-control-id="10001"]').click()
        alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=120000)
        alert.get_by_role('button', name='OK').click(); alert.wait_for(state='detached', timeout=60000)
        saved = bytes(native(page, FILE, NAME))
        it = out['beforeSave']['objects'][0]
        interaction = i32(len(it['points'])) + b''.join(i32(x) + i32(y) for x, y in it['points']) + bytes([it['selected']]) + i32(it['transparent']) + i32(2) + b''.join(mystring(n) for n in expected) + i32(it['mode']) + b'\x00'
        assert saved.count(interaction) == 1, 'interaction row'
        files = {'Bird1.wav': (GAME / 'Resource' / 'Playscene Editor' / 'Bird1.wav').read_bytes(), UPLOAD: Path(upload).read_bytes()}
        memory = lambda data: i32(0x15aa7) + i32(len(data)) + data
        tail = b''.join(mystring('more') + mystring('\\resource\\playscene editor\\' + n) + memory(files[n]) for n in expected) + mystring('done')
        out['tailAt'] = saved.find(tail)
        if not saved.endswith(tail):
            (OUT / f'saved-sounds-{runtime}.env').write_bytes(saved)
        assert saved.endswith(tail), out['tailAt']
        out['savedLength'] = len(saved)
        # Reload; enter the playscene from Go To > Custom Scenes (flag 0): the sound files come from the saved copies.
        page.close(); page, errors, poll = session(context); start(page, poll, runtime, origin); offset.clear()
        native(page, SOUNDS)
        out['keptUpload'] = native(page, KEPT, 'C:\\Petz\\Resource\\Playscene Editor\\' + UPLOAD)
        assert out['keptUpload'] == len(Path(upload).read_bytes()), out
        press(page, poll, tick, 'global66aacc', 0x3c90); poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]').click()
        poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null")
        page.locator(f'[data-native-submenu-panel] [role=menuitem]:text-is("{NAME}")').click()
        poll("()=>document.querySelector('[data-native-track-popup=true]')===null"); arrive(page, poll, tick, NAME)
        out['custom'] = k = state()
        assert k['page'] == 22 and k['objects'][0]['sounds'] == expected, out
        assert k['embedded'] == [{'name': '\\resource\\playscene editor\\' + n, 'table': 0x1001f804, 'size': len(files[n])} for n in expected] and k['memories'] == 2, out
        wait(20)
        # Presses inside the interaction (1000c030): each plays one of its two sounds at random (CRT rand).
        heard = set(); presses = 0
        while len(heard) < 2 and presses < 16:
            before = len(played()); to(cx, cy); page.mouse.down(); wait(3); page.mouse.up(); wait(6); presses += 1
            heard |= {(p['name'] or '').split('\\')[-1].lower() for p in played()[before:]}
        out['heard'] = sorted(heard); out['presses'] = presses
        assert {n.lower() for n in expected} <= heard, out
        assert state()['stack'] == {'frames': 0, 'bytes': 0} and not errors, errors
        print(json.dumps({'stage': 'editor-sounds-accepted', 'result': out}), flush=True)
        return out
    finally:
        context.close()


def main():
    if not os.environ.get('PETZ_GAME_DIR'):
        raise SystemExit('Set PETZ_GAME_DIR to the original Petz 5 folder.')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--rebuild', action='store_true', help='rebuild the private application bundle')
    args = parser.parse_args()
    folder = Path(tempfile.mkdtemp(prefix='editor-sounds-'))
    upload = folder / UPLOAD; upload.write_bytes(wav8(4000))
    OUT.mkdir(parents=True, exist_ok=True)
    store = load_project_assets()
    # The application bundle from this tree (it carries the Playscene Editor sounds), built into a private folder so the
    # shared build/resources/petz/native-application bundle is left as it is. As shipped, a byte file with pictures is written
    # only as its JPEG XL form (tools/petz/bundle_jxl.py).
    bundle = OUT / 'bundle'
    if args.rebuild or not (bundle / 'manifest.json').exists():
        payload = application_startup_payload(store, fonts=load_native_font_packet(ASSET_ROOT / 'native-application-fonts.json'))
        export_application_bundle(payload, bundle, pictures=tree_pictures(ROOT / 'resources/petz'))
    base = handler_for(store, application_bundle_root=bundle, runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, upload)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
