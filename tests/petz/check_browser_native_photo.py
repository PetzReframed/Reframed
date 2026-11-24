"""Petz Photo on the production page: the Case's camera button in the Family Room and the Circus.

An isolated browser profile starts in the Adoption Center (PETZ_SKIP_PREGAME) and
makes two pets of its own: Pick A Pet fills each free slot (the other slot may
already hold a stray, which is adopted with it), Adopt Now names both (the
photo formats check's adopt) and they arrive in the Family Room. Pressing the
Case's camera button (Sprite_Case button 2, rectangle +3c94) pushes Shell
request 5 (4e17a0 case 2), whose 402fb0 arm sets DlgGlobals +29; the next
WM_TIMER (404310) runs DoPhotoDialog 418900 with DlgGlobals +38. The check
requires the modeless Petz Photo dialog 135 as the port shows it: the photo
(65975c, a 24-bit DIB) kept at once as petz0.jxl in the JPEG XL format a fresh
profile has (a JPEG XL file with the photo's exact pixels, in the browser's
photo store and, once stored, the game's PetzPix file), the line saying it is
in the Picture Gallery, no Auto Save box and no Save or Cancel button,
Background, Toyz (ticked) and Transparent (not), Gallery, and Take Another
Photo, Take Next Petz Photo (the original's Take Other Petz Photo, control
0x41d), Take Both Petz Photo and Postcards enabled. Take
Next Petz Photo, Take Both Petz Photo and, with Background ticked (stored at
once), Take Another Photo each keep a new photo (petz1 to petz3.jxl). The close
box closes the dialog; the photos stay kept and nothing is handed to the
computer. The same press then runs in the Circus (petz4.jxl). The game keeps
running throughout. In the Circus the
Postcards button opens dialog 225 (417010) over the hidden photo dialog: its
three owner-drawn choices show the postcard pictures, a choice puts its picture
under the photo, > scrolls the strip, Right moves the photo, Browse For
Picture takes a 432 by 306 BMP through the page's file picker as the
background, and Save writes the postcard as petz5.jxl (a JPEG XL file of its
432 by 306 pixels, stored, and not handed to the computer); the photo
dialog then shows again. After a reload the six files are back in
C:\\Petz\\PetzPix with their exact bytes and the next free name is petz6.jxl.
A pet over a Case button takes the press, as it takes a player's
(Sprite_Case::RunClicks 4e17a0 leaves its buttons alone while another sprite
holds s_UserStop): each Case press waits for the button to be clear and is
repeated when a pet covered it (press_until). A pet the game brought to the
Case's Door by itself holds a Case slot while it waits behind the closed Door,
then comes out or goes back into the Case, and the Case does not fold while a
pet of its slots is at its Door (Sprite_Case::SetSize 4e2b90, states 13 to 16):
the pets are taken out until both are in the room, and each fold waits until no
slot pet is at the Door. An arrow moves the photo 4
pixels only as far as the postcard keeps the photo inside it (417010).
The page runs in its default worker runtime; --runtime main pins the main thread."""
import argparse
import hashlib
import os
import json
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel, press_until
from tests.petz.native_application_context import native, application_worker, wait_native
from tests.petz.native_case_admission_browser import WAITING
from tests.petz.built_pets import names

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'photo-capture'
def read_postcard_frame_229():
    """Read the verified 24-bit DIB for the middle choice at strip index 1."""
    path = Path(os.environ.get('PETZ_GAME_DIR', '')) / 'Petz 5.exe'
    with path.open('rb') as source:
        source.seek(6631688)
        frame = source.read(396618)
    if hashlib.sha256(frame).hexdigest() != '920011be3674bf42813fc670334ccc4a5aa2031499ae963f0b5d914fdccb1de9':
        raise ValueError(f'Unexpected original postcard bitmap 229 in {path}')
    return frame


DIALOG = '[data-native-dialog-id="135"]'
IDS = r"""R=>{const {world,heap}=R.owners,rows=[];for(let i=0;i<world.global66aa04;i++){const b=heap.bytes(world.global66aa00,i*0x430,0x102),d=new DataView(b.buffer,b.byteOffset,2);rows.push({name:String.fromCharCode(...b.subarray(2,b.indexOf(0,2))),id:d.getUint16(0,true)});}return rows;}"""
EMPTY_SLOT = """R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,s=actor.execution,shell=world.getShlGlobals(),index=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(index===undefined)throw Error('No empty native Case slot');const b=heap.bytes(actor,0x3c74+index*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{index,x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight};}"""
# The states (+3d04) of the Case's slot pets, extra slots included: Sprite_Case::SetSize (4e2b90) does not fold the Case
# while one of them is at its Door, in states 13 to 16 (going out, brought there, coming out).
SLOT_STATES = "R=>{const {world}=R.owners,s=world.global66ab54.execution,slots=world.nativeCaseSlots,pets=[s.field3d98.fieldc,s.field3da8.fieldc];if(slots)for(let k=2;k<slots.max;k++)pets.push(slots.target(s,k));return pets.filter(p=>p!==null&&p!==0&&p!==undefined).map(p=>(p.execution??p).field3d04);}"
POPUP = "()=>document.querySelector('[data-native-popup=true]')!==null"
# The photo handle 65975c as a BMP file would hold it, the DlgGlobals photo state and the two Shell options.
PHOTO = r"""R=>{const {world,heap}=R.owners,d=world.getNativeApplicationGlobals(),s=world.getShlGlobals(),h=world.global65975c;let dib=null;
 if(h!==null&&h!==0){const size=world.globalSize(h),p=world.globalLock(h),b=heap.bytes(p,0,40),v=new DataView(b.buffer,b.byteOffset,40);dib={size,width:v.getInt32(4,true),height:v.getInt32(8,true),bits:v.getUint16(14,true),image:v.getUint32(20,true)};world.globalUnlock(h);}
 const t=heap.bytes(s,0x2c8,4);return{dib,open:d.flag28,wanted:d.flag29,type:d.field38,window:d.field24!==null&&d.field24!==0,autoSave:heap.bytes(s,0x3e4,1)[0],background:heap.bytes(s,0x3e5,1)[0],target:heap.readPointer(s,0x2c8)?.execution?.field3694&65535};}"""
FILE = r"""(R,C,G,name)=>{const {world}=R.owners,fs=world,f=fs.fopen('C:\\Petz\\PetzPix\\'+name+'\0','rb\0');if(!f)return null;const out=[];const b=new Uint8Array(4096);let n;while((n=fs.fread(b,1,4096,f))>0)out.push(...b.subarray(0,n));fs.fclose(f);return out;}"""
TICK = "()=>entryModule.applicationSession.snapshot().application.tick"
POSTCARD = '[data-native-dialog-id="225"]'
STORED_PHOTOS = r"""async()=>{const {openBrowserNativePhotoStorage}=await import('/shared/browser-native-photo-storage.js'),store=await openBrowserNativePhotoStorage();try{return (await store.loadFiles()).map(f=>({name:f.name,path:f.path,bytes:Array.from(f.bytes)}));}finally{store.close();}}"""
# The Postcards state: strip index 6590c0, photo offset 659770/659774, background flag 65976c, the chosen
# picture's slot in 658acc, and the postcard 659760 (a packed 24-bit DIB) with its first pixels.
CARD = r"""R=>{const {world,heap}=R.owners,h=world.global659760;let card=null;if(h){const p=world.globalLock(h),b=heap.bytes(p,0,46),v=new DataView(b.buffer,b.byteOffset,40);card={width:v.getInt32(4,true),height:v.getInt32(8,true),bits:v.getUint16(14,true),size:world.globalSize(h),first:[...b.subarray(40,46)]};world.globalUnlock(h);}
 const frames=world.global658acc??[];return{index:world.global6590c0,x:world.global659770,y:world.global659774,file:world.global65976c,chosen:frames.indexOf(world.global659764),loaded:frames.map(f=>f!==0&&f!==null),card,open:world.getNativeApplicationGlobals().flag28};}"""
# Pixels drawn into an owner-drawn choice (its own canvas inside the button).
CHOICE = "id=>{const c=document.querySelector(`[data-native-dialog-id=\"225\"] [data-native-control-id=\"${id}\"] canvas`);if(!c)return -1;const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,seen=new Set();for(let i=0;i<d.length;i+=4)if(d[i+3])seen.add(d[i]<<16|d[i+1]<<8|d[i+2]);return seen.size;}"
CWD = "R=>{const b=new Uint8Array(260);R.owners.world.getCurrentDirectoryA(260,b);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));}"
FREE_NAME = "async R=>{const {createNativePhotoDialog}=await import('/petz/native-photo-dialog.js'),b=new Uint8Array(256);return createNativePhotoDialog(R.owners.world).freeName(b);}"


def picture_bytes(width, height, bgr):
    """A plain 24-bit BMP file of one colour (for Browse For Picture)."""
    stride = (width * 3 + 3) & ~3; image = (bytes(bgr) * width + bytes(stride - width * 3)) * height
    return b'BM' + (54 + len(image)).to_bytes(4, 'little') + bytes(4) + (54).to_bytes(4, 'little') + (40).to_bytes(4, 'little') + width.to_bytes(4, 'little') + height.to_bytes(4, 'little') + (1).to_bytes(2, 'little') + (24).to_bytes(2, 'little') + bytes(24) + image


def kept(offset, half, limit):
    """An arrow's move as 417010 keeps the photo inside the postcard (native-postcard-dialog.js move): the offset is
    raised to half - limit, then lowered to limit - half (limit 212 across, 149 down)."""
    return min(max(offset, half - limit), limit - half)


def postcards(page, poll, out, runtime, formats, files):
    """Dialog 225 from the open photo dialog, then Save: answers the stored photos, the postcard's file among them."""
    run = native
    photo = run(page, PHOTO)['dib']; out['postcardPhoto'] = photo
    assert photo['width'] <= 0x1b0 and photo['height'] <= 0x132, out  # a larger photo is message 0x20a3 instead
    control(page, 0x4f3).click()
    page.locator(POSTCARD).wait_for(state='visible', timeout=60000)
    page.locator(DIALOG).wait_for(state='hidden', timeout=60000)
    poll("()=>[1305,1306,1307].every(id=>{const c=document.querySelector(`[data-native-dialog-id=\"225\"] [data-native-control-id=\"${id}\"] canvas`);if(!c)return false;const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i])return true;return false;})")
    start = run(page, CARD); out['postcardStart'] = start
    assert start['index'] == 1 and start['loaded'] == [True] * 4 and start['open'] == 1 and start['card']['width'] == 432 and start['card']['height'] == 306, out
    out['choiceColours'] = [page.evaluate(CHOICE, i) for i in (1305, 1306, 1307)]
    assert all(n > 50 for n in out['choiceColours']), out  # the postcard pictures, scaled into the choices
    page.screenshot(path=str(OUT / f'postcard-{runtime}.png'))
    # The middle choice: picture index 1 (bitmap 229) under the photo; its bottom-left pixel is the postcard's.
    page.locator(f'{POSTCARD} [data-native-control-id="1306"]').click()
    wait_native(page, "R=>R.owners.world.global63b474===0&&(R.owners.world.global658acc??[]).indexOf(R.owners.world.global659764)===1")
    chosen = run(page, CARD); out['postcardChosen'] = chosen
    assert chosen['card']['first'] == list(read_postcard_frame_229()[40:46]) and chosen['file'] == 0, out
    # > scrolls the strip (index 2); Right moves the photo 4 pixels, less when the photo nearly fills the postcard.
    right, down = kept(4, int(photo['width'] / 2), 0xd4), kept(4, int(photo['height'] / 2), 0x95)
    page.locator(f'{POSTCARD} [data-native-control-id="1268"]').click(); wait_native(page, "R=>R.owners.world.global6590c0===2")
    page.locator(f'{POSTCARD} [data-native-control-id="1315"]').click(); wait_native(page, f"R=>R.owners.world.global659770==={right}")
    # Browse For Picture: the page's file picker; a 432 by 306 picture becomes the background (65976c).
    before_browse = run(page, CWD); page.locator(f'{POSTCARD} [data-native-control-id="1304"]').click()
    picker = page.locator('[data-native-open-file="true"]'); picker.wait_for(state='visible', timeout=60000)
    out['pickerTitle'] = picker.locator('h2').inner_text(); assert out['pickerTitle'] == 'Select Photo', out
    picker.locator('input[type=file]').set_input_files({'name': 'card.bmp', 'mimeType': 'image/bmp', 'buffer': picture_bytes(432, 306, (30, 200, 10))})
    picker.get_by_role('button', name='Open').click(); picker.wait_for(state='detached', timeout=60000)
    wait_native(page, "R=>R.owners.world.global65976c===1")
    page.locator(f'{POSTCARD} [data-native-control-id="1314"]').click(); wait_native(page, f"R=>R.owners.world.global63b474===0&&R.owners.world.global659774==={down}")
    browsed = run(page, CARD); out['postcardBrowsed'] = browsed
    assert browsed['card']['first'] == [30, 200, 10, 30, 200, 10], out
    out['currentDirectory'] = [before_browse, run(page, CWD)]
    assert out['currentDirectory'][0] == out['currentDirectory'][1], out  # OFN_NOCHANGEDIR (Flags 0xe): the upload leaves it
    page.screenshot(path=str(OUT / f'postcard-browsed-{runtime}.png'))
    # Save: the postcard (659760) under the next free name of the photo format, kept as a photo is: in the photo store
    # (the Picture Gallery), and not handed to the computer (the caller's download list stays empty).
    dib = bytes(run(page, formats.BLOCK, 'global659760')['bytes'])
    page.locator(f'{POSTCARD} [data-native-control-id="4"]').click()
    page.locator(POSTCARD).wait_for(state='detached', timeout=60000)
    page.locator(DIALOG).wait_for(state='visible', timeout=60000)
    files = formats.stored_photos(page, [*files, 'petz5.jxl']); card = files['petz5.jxl']
    out['postcardStored'] = {'name': 'petz5.jxl', 'size': len(card), 'head': card[:16].hex()}
    out['postcardJxl'] = formats.check_jxl(page, card, dib)  # a JPEG XL file of the postcard's exact pixels, 432 by 306
    assert (out['postcardJxl']['width'], out['postcardJxl']['height']) == (432, 306), out
    formats.in_folder(page, 'petz5.jxl', card)  # the game's own PetzPix file is the stored JPEG XL file
    return files


def admit(page, poll, tick, ids, done=lambda: False):
    """Brings the pets out into the room through the Case's Pick A Pet, with the pointer. A pet the game brought to the
    Case's Door by itself holds a Case slot and is disabled in Pick A Pet while it waits behind the closed Door (states 14
    and 15), then comes out or goes back into the Case: it is waited for (four minutes at most for all) and taken out
    through Pick A Pet if it went back, as admit_native_case_pet does. done() ends the wait early (the certificate check's
    dialog). Answers how each pet came out."""
    paths, until = {pet_id: [] for pet_id in ids}, time.monotonic() + 240
    while True:
        states = {pet_id: native(page, WAITING, pet_id) for pet_id in ids}
        for pet_id, state in states.items():
            if state['present'] and not state['out'] and not paths[pet_id]: paths[pet_id].append('at the Door')  # or coming out of it
        if all(state['out'] for state in states.values()) or done(): return [', '.join(paths[pet_id]) or 'already out' for pet_id in ids]
        assert time.monotonic() < until, {'notOut': states, 'paths': paths}
        for pet_id, state in states.items():
            if state['present']: continue
            slot = native(page, EMPTY_SLOT)  # Case button 0 or 1
            press_until(page, poll, tick, 'global66ab54', 0x3c74 + slot['index'] * 16, lambda: page.evaluate(POPUP))
            row = page.locator(f'[data-native-popup="true"] [data-command-id="{pet_id}"]')
            if row.is_enabled(): row.click(); paths[pet_id].append('Case slot %d' % slot['index'])
            else: page.keyboard.press('Escape')  # brought to the Door meanwhile
            poll("()=>document.querySelector('[data-native-popup=true]')===null")
        page.wait_for_timeout(200)


def control(page, id):
    return page.locator(f'{DIALOG} [data-native-control-id="{id}"]')


def size_line(page):
    return control(page, 0x455).inner_text()


def wait_ticks(page, poll, n):
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", page.evaluate(TICK) + n)


RECTS = "R=>{const {world,heap}=R.owners,actor=world.global66ab54;return Array.from({length:10},(_,i)=>{const b=heap.bytes(actor,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(o=>d.getInt32(o,true));});}"


ENABLED = "R=>{const {world,heap}=R.owners;return [...heap.bytes(world.global66ab54,0x3e30,10)];}"


FLAGS = "R=>{const {world,heap}=R.owners,d=world.getNativeApplicationGlobals(),s=world.global66ab54.execution;return{tick:R.owners.world.global6587c0?null:null,f28:d.flag28,f29:d.flag29,f30:d.flag30,f34:d.field34,f38:d.field38,dialog:d.field24,photo:world.global65975c!==0&&world.global65975c!==null&&world.global65975c!==undefined,states:[0,1,2,3].map(i=>s['field'+(0x3d14+i*4).toString(16)]),pressCount:s.field3d3c};}"
SIZE = "R=>R.owners.world.global66ab54.execution.field3c60"
FOLDED = "R=>R.owners.world.global66ab54.execution.field3c60===2"
UNFOLDED = "R=>R.owners.world.global66ab54.execution.field3c60!==2"
# The camera press took: Shell request 5 set DlgGlobals +29, or 418900 has already opened the dialog (+28).
CAMERA_TAKEN = "R=>{const d=R.owners.world.getNativeApplicationGlobals();return d.flag28!==0||d.flag29!==0;}"


def at_door(page):
    return [state for state in native(page, SLOT_STATES) if 13 <= state <= 16]


def camera(page, poll, tick, name):
    """Intentionally tests the folded Case camera (button 2, +3c94).
    Size 2 retains buttons 2, 4 and 6; the separate camera-bar check covers sizes 0/1. The Case does not fold while a
    pet of its slots is at its Door: a fold press waits until none is (four minutes at most), and one the Case refused
    because a pet came to the Door meanwhile is repeated (eight presses at most)."""
    door = set()
    for _ in range(8):
        if native(page, SIZE) == 2: break
        until = time.monotonic() + 240
        while waiting := at_door(page):
            assert time.monotonic() < until, {'petsAtTheCaseDoor': waiting}
            door.update(waiting); page.wait_for_timeout(200)
        press_until(page, poll, tick, 'global66ab54', 0x3cd4, lambda: native(page, FOLDED) or bool(at_door(page)))
    rects = native(page, RECTS); enabled = native(page, ENABLED)
    print(json.dumps({'stage': 'case-buttons', 'rects': rects, 'enabled': enabled, 'doorStates': sorted(door)}), flush=True)
    assert native(page, SIZE) == 2 and enabled[2] == 1 and enabled[3] == 0, {'enabled': enabled, 'doorStates': sorted(door)}
    page.screenshot(path=str(OUT / f'case-{name}.png'))
    press_until(page, poll, tick, 'global66ab54', 0x3c94, lambda: native(page, CAMERA_TAKEN))
    for _ in range(20):
        state = native(page, FLAGS); print(json.dumps({'stage': 'camera-pressed', **state}), flush=True)
        if state['dialog'] or state['photo']: break
        page.wait_for_timeout(500)


NEXT_KEPT = "(R,C,G,name)=>typeof R.owners.world.browserPhotoKept==='string'&&R.owners.world.browserPhotoKept!==name"


def adopt_two(page, poll, tick, formats):
    """Two pets of the check's own: while both Adoption Center slots are free one gets Pick A Pet's breed row 15
    (command 3015, as the photo formats check picks; the other slot may already hold a stray), then the formats check's
    adopt fills the free one, presses Adopt Now and names every pet that comes; the game moves to the Family Room.
    Answers how many pets were named."""
    taken = lambda i: native(page, formats.SLOT_TAKEN, i)
    if not taken(0) and not taken(1):
        for attempt in range(4):
            while page.locator('[role=alertdialog] button').count(): page.locator('[role=alertdialog] button').first.click(); page.wait_for_timeout(300)
            formats.press_adoption(page, poll, tick, 0)
            try: poll(POPUP, timeout=20); break
            except AssertionError:
                if attempt == 3: raise
                wait_ticks(page, poll, 20)
        page.locator('[data-native-popup="true"] [data-command-id="3015"]').click()
        wait_native(page, formats.SLOT_TAKEN, 0); wait_ticks(page, poll, 40)
    return formats.adopt(page, poll, tick, names()['adopted'])


def take_again(page, formats, id):
    """A Take button of the open dialog: the new photo is kept; answers its name."""
    before = formats.kept(page); control(page, id).click(); wait_native(page, NEXT_KEPT, before)
    return formats.kept(page)


def run(browser, origin, runtime):
    # The adoption, the dialog's boxes and the kept photos are the photo formats check's (imported here: it imports this module).
    import tests.petz.check_browser_native_photo_formats as formats
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True)
    out = {'runtime': runtime}
    page = None; errors = []
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        given = []; page.on('download', lambda download: given.append(download.suggested_filename))
        # A fresh profile: no photo format chosen (JPEG XL) and the game in the Adoption Center, where it adopts two pets.
        assert page.evaluate(formats.STORED) is None and native(page, formats.FORMAT) == 'jxl' and native(page, AREA) == 'Adoption Center', out
        out['named'] = adopt_two(page, poll, tick, formats)
        ids = {row['name']: row['id'] for row in native(page, IDS)}; out['ids'] = ids
        assert out['named'] == 2 and len(ids) == 2 and native(page, AREA) == 'Family Room', out
        out['admitted'] = admit(page, poll, tick, list(ids.values()))
        wait_ticks(page, poll, 40)

        # The Case camera: request 5 -> DlgGlobals +29 -> 418900(0) on the next WM_TIMER -> dialog 135.
        camera(page, poll, tick, 'family-' + runtime)
        page.locator(DIALOG).wait_for(state='visible', timeout=120000)
        first = native(page, PHOTO); out['first'] = first
        assert first['open'] == 1 and first['window'] and first['dib'] and first['dib']['bits'] == 24, out
        assert first['dib']['size'] == first['dib']['image'] + 0x13c8, out  # 440a60: GlobalAlloc(image + 0x428 + 0xfa0)
        # The photo is kept at once, as JPEG XL, and the dialog says so; it has no Auto Save box, Save or Cancel.
        # (The dialog has had no Format selector since photos are always JPEG XL, 2026-11-16: the format is the game's
        # own, read from it, as the photo formats check reads it; this line still asked the selector until 2026-11-22.)
        assert formats.select(page).count() == 0 and native(page, formats.FORMAT) == 'jxl' and formats.kept(page) == 'petz0.jxl', out
        out['line'] = size_line(page); assert out['line'] == formats.KEPT, out
        shown = formats.boxes(page); out['boxes'] = shown; ticked = shown['background'][1] == 'true'
        assert shown['autoSave'] == shown['save'] == shown['cancel'] == 'none' and shown['background'][0] == 'Background' and shown['toys'] == ['Toyz', True, False] and shown['transparent'][:3] == ['Transparent', False, ticked] and shown['nameTags'] == ['Name tags', False, False] and shown['gallery'] == ['BUTTON', 'Gallery', False], out
        out['buttons'] = {hex(i): control(page, i).is_enabled() for i in (0x41c, 0x41d, 0x41e, 0x4f3)}
        # Two pets: Take Other/Both enabled; Postcards (dialog 225) is enabled.
        assert out['buttons'] == {'0x41c': True, '0x41d': True, '0x41e': True, '0x4f3': True}, out
        dibs = {'petz0.jxl': bytes(native(page, formats.DIB))}
        page.screenshot(path=str(OUT / f'dialog-{runtime}.png'))
        wait_ticks(page, poll, 20)  # the game keeps running behind the modeless dialog

        # Take Next Petz Photo (the original's Take Other Petz Photo): the next pet in adopted order becomes the photographed pet; each take keeps its photo.
        out['captions'] = [control(page, i).inner_text().strip() for i in (0x41d, 0x41e)]; assert out['captions'] == ['Take Next Petz Photo', 'Take Both Petz Photo'], out
        before = first['target']; name = take_again(page, formats, 0x41d)
        other = native(page, PHOTO); out['other'] = other; dibs[name] = bytes(native(page, formats.DIB))
        assert name == 'petz1.jxl' and other['target'] != before and other['type'] == 0 and other['dib'], out
        # Take Both Petz Photo: every pet's draw rectangle; DlgGlobals +38 is 2 afterwards.
        name = take_again(page, formats, 0x41e)
        both = native(page, PHOTO); out['both'] = both; dibs[name] = bytes(native(page, formats.DIB))
        assert name == 'petz2.jxl' and both['type'] == 2 and both['dib'] and both['open'] == 1, out
        # Background, stored as it is marked, then Take Another Photo: the screen copy (440750).
        if not ticked: control(page, 0x41f).click()
        wait_native(page, "R=>R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x3e5,1)[0]===1")
        name = take_again(page, formats, 0x41c)
        background = native(page, PHOTO); out['background'] = background; dibs[name] = bytes(native(page, formats.DIB))
        assert name == 'petz3.jxl' and background['background'] == 1 and background['type'] == 0 and background['dib'], out
        width, height, rgb = formats.pixels(dibs[name])
        out['backgroundColours'] = len({rgb[i:i + 3] for i in range(0, len(rgb), 3)})
        assert out['backgroundColours'] > 50, out  # the screen around the pet, not a blank copy
        page.screenshot(path=str(OUT / f'dialog-background-{runtime}.png'))
        # Each photo is in the browser's photo store as a JPEG XL file of its exact pixels, and is the game's own file.
        files = formats.stored_photos(page, list(dibs))
        out['jxl'] = {name: formats.check_jxl(page, files[name], dib) for name, dib in dibs.items()}
        for name, data in files.items(): formats.in_folder(page, name, data)
        # The close box: the dialog goes and its photos stay kept; nothing was handed to the computer.
        formats.close_dialog(page)
        closed = native(page, PHOTO); out['closed'] = closed
        assert closed['open'] == 0 and not closed['window'] and closed['dib'] is None, out
        assert formats.stored_photos(page, files) == files and given == [], out

        # The Circus: the same camera press keeps a photo and opens the dialog again.
        press_until(page, poll, tick, 'global66ab54', 0x3cd4, lambda: native(page, UNFOLDED))  # the open Case again: Go To (button 3) is enabled there
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Circus')
        wait_ticks(page, poll, 60)
        camera(page, poll, tick, 'circus-' + runtime)
        page.locator(DIALOG).wait_for(state='visible', timeout=120000)
        circus = native(page, PHOTO); out['circus'] = circus
        assert circus['dib'] and circus['open'] == 1 and formats.kept(page) == 'petz4.jxl', out
        files = formats.stored_photos(page, [*files, 'petz4.jxl'])
        page.screenshot(path=str(OUT / f'circus-{runtime}.png'))
        files = postcards(page, poll, out, runtime, formats, files)
        (OUT / f'petz5-postcard-{runtime}.jxl').write_bytes(files['petz5.jxl'])
        wait_ticks(page, poll, 10)
        assert given == [], out  # nothing is handed to the computer: neither the photos nor the postcard
        formats.close_dialog(page)
        wait_ticks(page, poll, 40)
        assert not errors, errors
        # A reload: the six files return to C:\Petz\PetzPix from the photo store and the next photo is petz6.jxl.
        page.close(); page, errors, poll, tick = start(context, origin, runtime)
        out['reloaded'] = {name: bytes(native(page, FILE, name) or []) == data for name, data in files.items()}
        out['free'] = native(page, FREE_NAME)
        assert len(files) == 6 and all(out['reloaded'].values()) and out['free'] == 6 and native(page, FILE, 'petz6.jxl') is None, out
        assert formats.stored_photos(page, files) == files, out
        assert not errors, errors
        print(json.dumps({'stage': 'photo', **out}), flush=True)
        return out
    except Exception:
        try:
            if page:
                page.screenshot(path=str(OUT / f'failure-{runtime}.png'))
                print(json.dumps({'stage': 'photo-failure', 'out': out, 'errors': errors, 'state': page.evaluate("()=>entryModule.applicationSession.snapshot().error?.stack??null")}, default=str), flush=True)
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
