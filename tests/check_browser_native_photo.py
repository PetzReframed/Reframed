"""Petz Photo on the production page: the Case's camera button in the Family Room and the Circus.

An isolated browser profile imports read-only copies of the saved test male cat
and the saved Siamese female cat, reloads in the Family Room and takes both out
of the Case with the pointer. Pressing the Case's camera button (Sprite_Case
button 2, rectangle +3c94) pushes Shell request 5 (4e17a0 case 2), whose
402fb0 arm sets DlgGlobals +29; the next WM_TIMER (404310) runs DoPhotoDialog
418900 with DlgGlobals +38. The check requires the modeless Petz Photo dialog
135 with the photo (65975c, a 24-bit DIB) and its size line (string 0x1b5e),
then Take Another Photo, Take Other Petz Photo and Take Both Petz Photo, then
Include Background In Photo, and Save, which writes C:\\Petz\\PetzPix\\petz0.bmp
and offers its exact bytes as a download. With Auto Save Photos checked, the
next camera press saves petz1.bmp without a dialog. The same press then runs in
the Circus. The game keeps running throughout, and General Options shows the two
photo options as the photo dialog stored them.
The saved photo is in the browser's photo store (IndexedDB). In the Circus the
Postcards button opens dialog 225 (417010) over the hidden photo dialog: its
three owner-drawn choices show the postcard pictures, a choice puts its picture
under the photo, > scrolls the strip, Right moves the photo, Browse For
Picture takes a 432 by 306 BMP through the page's file picker as the
background, and Save writes petz1.bmp (the postcard, 432 by 306) and downloads
it; the photo dialog then shows again. After a reload both files are back in
C:\\Petz\\PetzPix with their exact bytes and the next free name is petz2.bmp.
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
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start, open_general, checked
from tests.check_browser_native_goto import AREA, travel, press_until
from tests.native_application_context import native, application_worker, wait_native
from tests.native_case_admission_browser import WAITING
from tests.fixture_pets import fixture_pet_path

ROOT = Path(__file__).parents[1]
OUT = ROOT / 'local' / 'photo-capture'
PETS = ['Pouncer', 'Jeep']
# The middle choice's picture at strip index 1 (bitmap 229, a BI_RGB 24-bit DIB), from the original executable.
FRAME_229 = (Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5')) / 'Petz 5.exe').read_bytes()[6631688:6631688 + 396618]
assert hashlib.sha256(FRAME_229).hexdigest() == '920011be3674bf42813fc670334ccc4a5aa2031499ae963f0b5d914fdccb1de9'
DIALOG = '[data-native-dialog-id="135"]'
STORED_NAMES = r"""async()=>{const {openBrowserNativePetStorage}=await import('/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return (await store.loadFiles()).map(f=>f.name).sort();}finally{store.close();}}"""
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
STORED_PHOTOS = r"""async()=>{const {openBrowserNativePhotoStorage}=await import('/browser-native-photo-storage.js'),store=await openBrowserNativePhotoStorage();try{return (await store.loadFiles()).map(f=>({name:f.name,path:f.path,bytes:Array.from(f.bytes)}));}finally{store.close();}}"""
# The Postcards state: strip index 6590c0, photo offset 659770/659774, background flag 65976c, the chosen
# picture's slot in 658acc, and the postcard 659760 (a packed 24-bit DIB) with its first pixels.
CARD = r"""R=>{const {world,heap}=R.owners,h=world.global659760;let card=null;if(h){const p=world.globalLock(h),b=heap.bytes(p,0,46),v=new DataView(b.buffer,b.byteOffset,40);card={width:v.getInt32(4,true),height:v.getInt32(8,true),bits:v.getUint16(14,true),size:world.globalSize(h),first:[...b.subarray(40,46)]};world.globalUnlock(h);}
 const frames=world.global658acc??[];return{index:world.global6590c0,x:world.global659770,y:world.global659774,file:world.global65976c,chosen:frames.indexOf(world.global659764),loaded:frames.map(f=>f!==0&&f!==null),card,open:world.getNativeApplicationGlobals().flag28};}"""
# Pixels drawn into an owner-drawn choice (its own canvas inside the button).
CHOICE = "id=>{const c=document.querySelector(`[data-native-dialog-id=\"225\"] [data-native-control-id=\"${id}\"] canvas`);if(!c)return -1;const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,seen=new Set();for(let i=0;i<d.length;i+=4)if(d[i+3])seen.add(d[i]<<16|d[i+1]<<8|d[i+2]);return seen.size;}"
CWD = "R=>{const b=new Uint8Array(260);R.owners.world.getCurrentDirectoryA(260,b);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));}"
FREE_NAME = "async R=>{const {createNativePhotoDialog}=await import('/native-photo-dialog.js'),b=new Uint8Array(256);return createNativePhotoDialog(R.owners.world).freeName(b);}"


def picture_bytes(width, height, bgr):
    """A plain 24-bit BMP file of one colour (for Browse For Picture)."""
    stride = (width * 3 + 3) & ~3; image = (bytes(bgr) * width + bytes(stride - width * 3)) * height
    return b'BM' + (54 + len(image)).to_bytes(4, 'little') + bytes(4) + (54).to_bytes(4, 'little') + (40).to_bytes(4, 'little') + width.to_bytes(4, 'little') + height.to_bytes(4, 'little') + (1).to_bytes(2, 'little') + (24).to_bytes(2, 'little') + bytes(24) + image


def kept(offset, half, limit):
    """An arrow's move as 417010 keeps the photo inside the postcard (native-postcard-dialog.js move): the offset is
    raised to half - limit, then lowered to limit - half (limit 212 across, 149 down)."""
    return min(max(offset, half - limit), limit - half)


def postcards(page, poll, out, runtime):
    """Dialog 225 from the open photo dialog, then Save: returns the downloaded postcard."""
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
    assert chosen['card']['first'] == list(FRAME_229[40:46]) and chosen['file'] == 0, out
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
    with page.expect_download(timeout=60000) as info: page.locator(f'{POSTCARD} [data-native-control-id="4"]').click()
    page.locator(POSTCARD).wait_for(state='detached', timeout=60000)
    page.locator(DIALOG).wait_for(state='visible', timeout=60000)
    card = Path(info.value.path()).read_bytes(); out['postcardDownload'] = info.value.suggested_filename
    assert info.value.suggested_filename == 'petz1.bmp' and card[:2] == b'BM' and len(card) == 14 + 40 + 1296 * 306, out
    assert int.from_bytes(card[18:22], 'little') == 432 and int.from_bytes(card[22:26], 'little') == 306 and card[54:57] == bytes([30, 200, 10]), out
    assert bytes(run(page, FILE, 'petz1.bmp')) == card, out
    return card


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


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True)
    # This workflow checks the original's BMP files: the player has chosen BMP in the Petz Photo dialog.
    context.add_init_script("try{localStorage.setItem('petz-port.photo-format','bmp');}catch{}")
    out = {'runtime': runtime}
    page = None; errors = []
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
        ids = {row['name']: row['id'] for row in native(page, IDS)}; out['ids'] = ids
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        out['admitted'] = admit(page, poll, tick, [ids[name] for name in PETS])
        wait_ticks(page, poll, 40)

        # The Case camera: request 5 -> DlgGlobals +29 -> 418900(0) on the next WM_TIMER -> dialog 135.
        camera(page, poll, tick, 'family-' + runtime)
        page.locator(DIALOG).wait_for(state='visible', timeout=120000)
        first = native(page, PHOTO); out['first'] = first
        assert first['open'] == 1 and first['window'] and first['dib'] and first['dib']['bits'] == 24, out
        assert first['dib']['size'] == first['dib']['image'] + 0x13c8, out  # 440a60: GlobalAlloc(image + 0x428 + 0xfa0)
        out['line'] = size_line(page)
        assert out['line'] == f"Do you want to save this photo?\n  It will take {first['dib']['size'] // 1000}K of disk space.", out
        out['buttons'] = {hex(i): control(page, i).is_enabled() for i in (0x41c, 0x41d, 0x41e, 0x4f3, 1, 2)}
        # Two pets: Take Other/Both enabled; Postcards (dialog 225) is enabled.
        assert out['buttons'] == {'0x41c': True, '0x41d': True, '0x41e': True, '0x4f3': True, '0x1': True, '0x2': True}, out
        page.screenshot(path=str(OUT / f'dialog-{runtime}.png'))
        wait_ticks(page, poll, 20)  # the game keeps running behind the modeless dialog

        # Take Other Petz Photo: the next pet in adopted order becomes the photographed pet.
        before = first['target']; control(page, 0x41d).click(); wait_ticks(page, poll, 5)
        other = native(page, PHOTO); out['other'] = other
        assert other['target'] != before and other['type'] == 0 and other['dib'], out
        # Take Both Petz Photo: every pet's draw rectangle; DlgGlobals +38 is 2 afterwards.
        control(page, 0x41e).click(); wait_ticks(page, poll, 5)
        both = native(page, PHOTO); out['both'] = both
        assert both['type'] == 2 and both['dib'] and both['open'] == 1, out
        # Include Background In Photo, then Take Another Photo: the screen copy (440750).
        control(page, 0x41f).click(); control(page, 0x41c).click(); wait_ticks(page, poll, 5)
        background = native(page, PHOTO); out['background'] = background
        assert background['background'] == 1 and background['type'] == 0 and background['dib'], out
        out['backgroundLine'] = size_line(page)
        page.screenshot(path=str(OUT / f'dialog-background-{runtime}.png'))

        # Save: GetSaveFileNameA takes the suggested PetzPix\petz0.bmp; the file is written and downloaded.
        with page.expect_download(timeout=60000) as info: control(page, 1).click()
        download = info.value; saved = Path(download.path()).read_bytes(); out['download'] = download.suggested_filename
        page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        stored = native(page, FILE, 'petz0.bmp')
        assert download.suggested_filename == 'petz0.bmp' and stored is not None and bytes(stored) == saved, out
        assert saved[:2] == b'BM' and int.from_bytes(saved[2:6], 'little') == len(saved) == background['dib']['size'] + 14, out
        assert int.from_bytes(saved[10:14], 'little') == 54, out
        width, height = int.from_bytes(saved[18:22], 'little'), int.from_bytes(saved[22:26], 'little'); stride = (width * 3 + 3) & ~3
        out['savedColours'] = len({saved[54 + y * stride + x * 3:57 + y * stride + x * 3] for y in range(height) for x in range(width)})
        assert out['savedColours'] > 50, out  # the screen around the pet, not a blank copy
        closed = native(page, PHOTO); out['closed'] = closed
        assert closed['open'] == 0 and not closed['window'] and closed['dib'] is None, out
        (OUT / f'petz0-{runtime}.bmp').write_bytes(saved)
        # The photo is in the browser's photo store, with its exact bytes.
        for _ in range(120):
            if [r['name'] for r in page.evaluate(STORED_PHOTOS)] == ['petz0.bmp']: break
            page.wait_for_timeout(250)
        rows = page.evaluate(STORED_PHOTOS); out['storedPhotos'] = [r['name'] for r in rows]
        assert [(r['name'], r['path'], bytes(r['bytes']) == saved) for r in rows] == [('petz0.bmp', 'C:\\Petz\\PetzPix\\petz0.bmp', True)], out

        # General Options shows the two photo options as the dialog stored them.
        open_general(page)
        out['general'] = {'autoSave': checked(page, 0x3fa), 'background': checked(page, 0x402)}
        assert out['general'] == {'autoSave': False, 'background': True}, out
        page.locator('[data-native-dialog-id="128"] [data-native-control-id="2"]').click()
        page.locator('[data-native-dialog-id="128"]').wait_for(state='detached', timeout=60000)

        # The Circus: the same camera press with Auto Save off opens the dialog again; Cancel closes it.
        press_until(page, poll, tick, 'global66ab54', 0x3cd4, lambda: native(page, UNFOLDED))  # the open Case again: Go To (button 3) is enabled there
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Circus')
        wait_ticks(page, poll, 60)
        camera(page, poll, tick, 'circus-' + runtime)
        page.locator(DIALOG).wait_for(state='visible', timeout=120000)
        circus = native(page, PHOTO); out['circus'] = circus
        assert circus['dib'] and circus['open'] == 1, out
        page.screenshot(path=str(OUT / f'circus-{runtime}.png'))
        card = postcards(page, poll, out, runtime)
        (OUT / f'petz1-postcard-{runtime}.bmp').write_bytes(card)
        # Cancel: the photo is discarded.
        control(page, 2).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        wait_ticks(page, poll, 40)
        assert not errors, errors
        # A reload: both files return to C:\Petz\PetzPix from the photo store and the next photo is petz2.bmp.
        page.close(); page, errors, poll, tick = start(context, origin, runtime)
        out['reloaded'] = {'petz0': bytes(native(page, FILE, 'petz0.bmp') or []) == saved, 'petz1': bytes(native(page, FILE, 'petz1.bmp') or []) == card, 'petz2': native(page, FILE, 'petz2.bmp'), 'free': native(page, FREE_NAME)}
        assert out['reloaded'] == {'petz0': True, 'petz1': True, 'petz2': None, 'free': 2}, out
        assert sorted(r['name'] for r in page.evaluate(STORED_PHOTOS)) == ['petz0.bmp', 'petz1.bmp'], out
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
