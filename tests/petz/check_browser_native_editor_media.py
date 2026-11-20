"""Load bitmaps into the original Editor with the page file picker, save the
playscene with the bitmaps embedded, and read them back, in either browser
runtime.

Uses the ordinary skip-pregame configuration and no native state, biology,
randomness or procedure overrides. The check writes three small 24-bit BMP
files into a temporary folder and chooses them with the page's Open dialog,
which stands in for GetOpenFileNameA (template 0xfa, hook 100170c0): each
chosen file becomes C:\\Uploads\\<name>.

- Import Bitmap (page 1, dialog 253): Browse (control 0x4c5, 10013cb0) sets
  the backdrop name (+ce8) and the backdrop is rebuilt from it (1000f2f0).
- Define Interactions (page 15, dialog 267): New Interaction (0x4f3), then the
  popup's Load Bitmap... (0x4e87, ProcessOutlineMenu 10008ae0 -> Browse with
  OFN_ALLOWMULTISELECT): two files. The interaction gets a Sprite_BMP
  (10009030) whose Load (10009410) builds one Petz5Filmstrip per file; on page
  15 its draw (1000a240) frames the image box, draws the last bitmap and the
  50x32 handle above it.
- Save (page 20): the saved file carries the backdrop row (1000d0d8) and the
  interaction row (100089d0) with the Sprite_BMP's StreamOut (10009970), both
  with the original XMemory::StreamOut copies of the chosen files. The check
  rebuilds those rows from the live state and finds them in the file.
- The Editor opens the playscene again in the same session (1000d910 flag 1:
  the Sprite_BMP reloads its files by name).
- After a page reload the playscene is entered from Go To > Custom Scenes
  (mode 22, 1000d910 flag 0): the backdrop and both bitmaps come from the
  embedded copies. A press inside the interaction (Editor update 1000c030 ->
  10009de0) shows the Sprite_BMP and its frames step (10009e70).

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_editor_media --runtime worker
"""
import argparse
import json
import struct
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import SNAPSHOT, travel, press, arrive
from tests.petz.check_browser_native_editor_save import session, start

ROOT = Path(__file__).parents[2]
NAME = 'Browser Pictures'
OUT = ROOT / 'local/editor-media'


def bmp24(width, height, pixel):
    """A bottom-up 24-bit BI_RGB bitmap; pixel(x, y) gives (r, g, b) with y from the top."""
    pitch = (width * 3 + 3) & ~3
    rows = bytearray()
    for y in range(height - 1, -1, -1):
        row = bytearray()
        for x in range(width):
            r, g, b = pixel(x, y)
            row += bytes((b, g, r))
        rows += row + bytes(pitch - len(row))
    header = struct.pack('<2sIHHI', b'BM', 54 + len(rows), 0, 0, 54)
    info = struct.pack('<IiiHHIIiiII', 40, width, height, 1, 24, 0, len(rows), 2835, 2835, 0, 0)
    return header + info + bytes(rows)


# Editor state: the backdrop name, the interactions and their Sprite_BMP.
MEDIA = r"""R=>{const{world,heap}=R.owners,a=world.global66a820,i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);},text=p=>{if(!p)return null;const b=heap.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));},rect=(p,o)=>[0,4,8,12].map(k=>i32(p,o+k));
 const n=i32(a,0xd34),rows=heap.readPointer(a,0xd30),out=[];
 for(let i=0;i<n;i++){const o=heap.readPointer(rows,i*4),ob=heap.bytes(o),pc=i32(o,0x3c68),pp=heap.readPointer(o,0x3c64),pts=[];for(let k=0;k<pc;k++)pts.push([i32(pp,k*8),i32(pp,k*8+4)]);
  const b=heap.readPointer(o,0x3cc8);let bmp=null;
  if(b){const bb=heap.bytes(b),nn=i32(b,0x3c74),nd=heap.readPointer(b,0x3c70),fn=i32(b,0x3c8c),fd=heap.readPointer(b,0x3c88),films=[];
   for(let k=0;k<fn;k++){const f=heap.readPointer(fd,k*4);films.push({kind:i32(f,0xc),width:i32(f,0x120),height:i32(f,0x11c),frame:new DataView(heap.bytes(f).buffer,heap.bytes(f).byteOffset).getInt16(0x112,true),table:heap.readPointer(f,0)?.rva??null});}
   bmp={names:Array.from({length:nn},(_,k)=>text(heap.readPointer(nd,k*4))),films,image:rect(b,0x3c60),rate:i32(b,0x3c7c),step:i32(b,0x3c84),index:i32(b,0x3c94),counter:i32(b,0x3c98),handle:bb[0x3667],draw:rect(b,0x140),grab:rect(b,0x3bb0),inScene:(heap.readPointer(b,0x3b64)??0)!==0,table:heap.readPointer(b,0)?.rva??null};}
  out.push({selected:ob[0x3cb4],points:pts,shown:ob[0x3cc0],mode:i32(o,0x3cc4),transparent:i32(o,0x3cd8),sounds:i32(o,0x3cd0),bounds:rect(o,0x140),bmp});}
 const surface=world.global668e30?.field4;
 return{page:a.fielddd4,backdrop:text(heap.readPointer(a,0xce8)),backdropSurface:Boolean(surface),embedded:i32(a,0xda4),count:n,objects:out,target:(()=>{try{const t=heap.readPointer(a,0xf74);return t===null?null:[...Array(n).keys()].find(j=>heap.readPointer(rows,j*4)===t)??-2;}catch{return 'freed';}})(),stack:heap.stackDiagnostics()};}"""
# Page 18: the icon name and the preview filmstrip (+d3c: kind, width, height).
ICON = r"""R=>{const{world,heap}=R.owners,a=world.global66a820,i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);},n=heap.readPointer(a,0xd40),f=heap.readPointer(a,0xd3c);
 return{page:a.fielddd4,name:n?String.fromCharCode(...heap.bytes(n).subarray(0,heap.bytes(n).indexOf(0))):null,preview:f?[i32(f,0xc),i32(f,0x120),i32(f,0x11c)]:null,stack:heap.stackDiagnostics()};}"""
MOUSE = r"""R=>{const{world:w,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect();return{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight,x:sh.field2f8,y:sh.field2fc,popup:sh.flag554};}"""
# The Editor's Browse (GetOpenFileNameA with its hook 100170c0 and template 250): the dialog platform's Explorer Open
# window on C:\Uploads, with the hook's child dialog 250 inside. Add Files... asks the page file picker; the chosen
# files join C:\Uploads and are chosen in the file list, the file name edit 0x480 shows them and the hook is notified.
# after() is read while the window is still open (the hook's preview); Open then answers Browse.
PREVIEW = r"""()=>{const d=document.querySelector('[data-native-dialog-id="250"]');if(!d)return null;const c=d.querySelector('canvas'),s=d.querySelector('[data-native-control-id="1375"]'),t=id=>d.querySelector(`[data-native-control-id="${id}"]`)?.textContent??null;
 const x=s.offsetLeft+3,y=s.offsetTop+3,w=s.offsetWidth-6,h=s.offsetHeight-6,p=c.getContext('2d').getImageData(x,y,w,h).data;let n=0;for(let i=3;i<p.length;i+=4)if(p[i])n++;
 return{painted:n,width:t(8270),height:t(8269),checked:d.querySelector('[data-native-control-id="1231"]').getAttribute('aria-checked'),hint:t(31882)};}"""


def explorer_choose(page, poll, paths, after=None):
    poll("()=>document.querySelector('[data-native-explorer-open=true]')!==null")
    win = page.locator('[data-native-explorer-open="true"]')
    info = {'title': win.locator('.nd-caption').first.inner_text(), 'hook': win.locator('[data-native-dialog-id="250"]').count()}
    win.locator('[data-native-control-id="32512"]').click()
    poll("()=>document.querySelector('[data-native-open-file=true]')!==null")
    picker = page.locator('[data-native-open-file="true"]')
    info['picker'] = {'title': picker.locator('h2').inner_text(), 'multiple': picker.locator('input[type=file]').evaluate('e=>e.multiple'), 'accept': picker.locator('input[type=file]').get_attribute('accept')}
    picker.locator('input[type=file]').set_input_files([str(p) for p in paths])
    poll("()=>!document.querySelector('[data-native-open-file=true] button').disabled")
    picker.get_by_role('button', name='Open').click()
    poll("()=>document.querySelector('[data-native-open-file=true]')===null")
    poll("()=>document.querySelector('[data-native-explorer-open=true] [data-native-control-id=\"1152\"]').value!==''")
    info['edit'] = win.locator('[data-native-control-id="1152"]').input_value()
    if after:
        info['after'] = after()
    win.locator('[data-native-control-id="1"]').click()
    poll("()=>document.querySelector('[data-native-explorer-open=true]')===null")
    return info


FILE = r"""(R,C,G,name)=>{const{world}=R.owners,path='C:\\Petz\\Resource\\Area\\'+name+'.env',z=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),input=world.constructNativePetSaveFileInput(z(path),0xa1,world.getNativePetSaveFileOpenProtection(),1);
 if(input.fileDescriptor===-1){world.destroyNativePetSaveFileInput(input);return null;}const bytes=Array.from(input.copyOriginal());world.closeNativePetSaveFileInput(input);world.destroyNativePetSaveFileInput(input);return bytes;}"""


def i32(n):
    return struct.pack('<i', n)


def mystring(s):
    b = s.encode('latin-1')
    return i32(len(b)) + b


def run(browser, origin, runtime, files):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll = session(context)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n)

        def dialog(n):
            poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null")
            return page.locator(f'[data-native-dialog-id="{n}"]')

        def menu(d, top, row):
            d.get_by_role('menuitem', name=top, exact=True).click()
            d.locator('[role=menu] button', has_text=row).first.click()

        def media():
            return native(page, MEDIA)

        offset = {}

        def to(x, y, steps=6):
            m = native(page, MOUSE)
            if not offset:
                page.mouse.move(m['left'] + 100 * m['sx'], m['top'] + 100 * m['sy']); wait(3)
                n = native(page, MOUSE); offset.update(dx=n['x'] - 100, dy=n['y'] - 100)
            page.mouse.move(m['left'] + (x - offset['dx']) * m['sx'], m['top'] + (y - offset['dy']) * m['sy'], steps=steps); wait(3)

        def choose(paths, after=None):
            info = explorer_choose(page, poll, paths, after); wait(6)
            out.setdefault('explorers', []).append(info); out.setdefault('pickers', []).append({**info['picker'], 'title': info['title']})
            return info

        def preview_toggle():
            # The hook's preview of the chosen file; its checkbox 0x4cf clears it and, checked again, shows it again.
            hook = page.locator('[data-native-dialog-id="250"] [data-native-control-id="1231"]')
            # The WM_PAINT follows the invalidation once the queue is empty, and the worker runtime presents it later still.
            painted = lambda on: page.wait_for_function(f"()=>(({PREVIEW})()?.painted>0)==={'true' if on else 'false'}", timeout=30000)
            painted(True); shown = page.evaluate(PREVIEW); hook.click(); wait(4); painted(False); cleared = page.evaluate(PREVIEW)
            hook.click(); wait(4); painted(True)
            return {'shown': shown, 'cleared': cleared, 'again': page.evaluate(PREVIEW)}

        start(page, poll, runtime, origin)
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Editor'); d = dialog(252)
        # Page 1: Browse sets the backdrop name and rebuilds the backdrop.
        menu(d, 'Goto', 'Import Bitmap'); d = dialog(253); wait(3)
        d.locator('[data-native-control-id="1221"]').click(); pick = choose([files['backdrop']], preview_toggle)
        out['backdrop'] = media()
        # The Explorer window held the hook's dialog 250; the edit showed the name as Windows writes it, and the preview
        # (10014500) showed the 64x48 bitmap with its size, was cleared by the checkbox and shown again.
        assert pick['hook'] == 1 and pick['edit'] == 'backdrop.bmp' and pick['picker']['title'] == 'Add Files', out
        pv = pick['after']
        assert pv['shown']['painted'] > 0 and (pv['shown']['width'], pv['shown']['height'], pv['shown']['checked']) == ('64 pixels', '48 pixels', 'true'), out
        assert pv['cleared']['painted'] == 0 and (pv['cleared']['width'], pv['cleared']['height'], pv['cleared']['checked']) == ('', '', 'false'), out
        assert pv['again']['painted'] > 0 and pv['again']['width'] == '64 pixels', out
        assert out['backdrop']['backdrop'] == 'C:\\Uploads\\backdrop.bmp' and out['backdrop']['backdropSurface'], out
        assert out['pickers'][0] == {'title': 'Select a picture', 'multiple': False, 'accept': '.bmp'}, out
        out['pathText'] = d.locator('[data-native-control-id="1374"]').evaluate("e=>e.querySelector('input,textarea')?.value??e.value??e.textContent")
        assert out['pathText'].strip() == 'C:\\Uploads\\backdrop.bmp', out
        # Page 15: New Interaction, then Load Bitmap... from its popup with two files.
        # Page 18: Browse sets the icon name (+d40); 10012420 loads the preview (+d3c), which the dialog paints (100138f0).
        menu(d, 'Goto', 'Import Icon'); d = dialog(270); wait(3)
        d.locator('[data-native-control-id="1221"]').click(); choose([files['icon']]); wait(6)
        out['icon'] = native(page, ICON)
        assert out['icon']['name'] == 'C:\\Uploads\\icon.bmp' and out['icon']['preview'] == [2, 40, 40] and out['icon']['stack'] == {'frames': 0, 'bytes': 0} and not errors, out
        page.screenshot(path=str(OUT / f'browser-editor-media-icon-{runtime}.png'))
        menu(d, 'Goto', 'Define Interactions'); d = dialog(267); wait(3)
        d.locator('[data-native-control-id="1267"]').click(); wait(4)
        o = media()['objects'][0]; (l, t), (r, _), (_, b) = o['points'][0], o['points'][1], o['points'][2]
        cx, cy = (l + r) // 2, (t + b) // 2
        to(cx, cy); page.mouse.down(button='right'); wait(3); page.mouse.up(button='right')
        poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        page.locator('[data-native-track-popup="true"] button', has_text='Load Bitmap...').first.click()
        pick = choose([files['a'], files['b']])
        assert pick['edit'] == '"frame-a.bmp" "frame-b.bmp"', out  # several files: quoted, in the list's order
        out['loaded'] = m = media(); bmp = m['objects'][0]['bmp']
        assert out['pickers'][1]['multiple'] is False and out['pickers'][2]['multiple'] is True, out
        assert bmp and bmp['names'] == ['C:\\Uploads\\frame-a.bmp', 'C:\\Uploads\\frame-b.bmp'] and bmp['table'] == 0x1ff98, out
        assert [(f['kind'], f['width'], f['height'], f['frame'], f['table']) for f in bmp['films']] == [(2, 40, 30, 0, 0x1f130), (2, 36, 24, 0, 0x1f130)], out
        ib = m['objects'][0]['bounds']
        assert bmp['image'] == [ib[0], ib[1], ib[0] + 36, ib[1] + 24] and bmp['handle'] == 1, out
        assert bmp['grab'] == [ib[0] - 2, ib[1] - 34, ib[0] + 48, ib[1] - 2], out
        assert bmp['draw'] == [ib[0] - 2, ib[1] - 34, max(ib[0] + 48, ib[0] + 38), ib[1] + 26], out
        assert m['stack'] == {'frames': 0, 'bytes': 0} and not errors, errors
        # Transparent Color > Specify... (0x4e8e -> 10008b8a): dialog 0xdd (GetRGBDialogProc 10007750) shows the current
        # colour; OK with red 10, green 20, blue 30 stores 0x800a141e in +3cd8.
        to(cx, cy); page.mouse.down(button='right'); wait(3); page.mouse.up(button='right')
        poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        page.locator('[data-native-track-popup="true"] [data-native-submenu="Transparent Color"]').click()
        page.locator('[data-native-submenu-panel="true"] button', has_text='Specify...').first.click()
        rgb = dialog(221)
        out['rgbShown'] = [rgb.locator(f'[data-native-control-id="{n}"]').evaluate("e=>e.querySelector('input')?.value??e.value") for n in (1302, 1300, 1301)]
        for n, value in ((1302, '10'), (1300, '20'), (1301, '30')):
            box = rgb.locator(f'[data-native-control-id="{n}"]'); (box.locator('input') if box.locator('input').count() else box).fill(value)
        rgb.locator('[data-native-control-id="1"]').click(); poll("()=>document.querySelector('[data-native-dialog-id=\"221\"]')===null"); wait(4)
        out['specified'] = media()['objects'][0]['transparent']
        assert out['rgbShown'] == ['255', '255', '255'] and out['specified'] == (0x800a141e - (1 << 32)), out
        wait(10); page.screenshot(path=str(OUT / f'browser-editor-media-page15-{runtime}.png'))
        # Save on page 20.
        menu(d, 'Goto', 'Save Your Playscene'); d = dialog(272)
        out['beforeSave'] = media()
        d.locator('[data-native-control-id="1269"]').fill(NAME); d.locator('[data-native-control-id="10001"]').click()
        alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=120000)
        out['message'] = alert.inner_text(); alert.get_by_role('button', name='OK').click(); alert.wait_for(state='detached', timeout=60000)
        saved = bytes(native(page, FILE, NAME))
        # The backdrop row: 1, then XMemory::StreamOut of the file.
        raw = {k: Path(v).read_bytes() for k, v in files.items()}
        memory = lambda data: i32(0x15aa7) + i32(len(data)) + data
        backdrop_row = b'\x01' + memory(raw['backdrop'])
        assert saved.count(backdrop_row) == 1, 'backdrop row'
        # The header's icon (1000d742): 1, then the DIB (no file header) resized to 32x32 by XResizeDib (nearest samples), its
        # header keeping the file's image size.
        dib = raw['icon'][14:]; hdr = bytearray(dib[:40]); struct.pack_into('<ii', hdr, 4, 32, 32); px = bytearray()
        for y in range(32):
            for x in range(32): o = 40 + (y * 40 // 32) * 120 + (x * 40 // 32) * 3; px += dib[o:o + 3]
        icon_row = b'\x01' + memory(bytes(hdr) + bytes(px))
        out['iconAt'] = saved.find(icon_row); assert 0 < out['iconAt'] < 200 and saved.count(icon_row) == 1, 'icon row'
        # The interaction row: points, +3cb4, +3cd8, no sounds, +3cc4, 1, then the Sprite_BMP's StreamOut.
        it = out['beforeSave']['objects'][0]; bm = it['bmp']
        row = i32(len(it['points'])) + b''.join(i32(x) + i32(y) for x, y in it['points']) + bytes([it['selected']]) + i32(it['transparent']) + i32(0) + i32(it['mode']) + b'\x01'
        # Leaving page 15 hid the interaction (10008fd0 -> 10009c90): the handle is gone and the draw rectangle is the
        # current bitmap centred on the image, which StreamOut writes; with the handle placed it writes the image rectangle.
        assert bm['handle'] == 0 and bm['index'] == 0 and bm['draw'] == [bm['image'][0] + 18 - 20, bm['image'][1] + 12 - 15, bm['image'][0] + 18 + 20, bm['image'][1] + 12 + 15], out
        row += b''.join(i32(v) for v in (bm['image'] if bm['handle'] else bm['draw'])) + i32(bm['rate']) + i32(2) + mystring(bm['names'][0]) + mystring(bm['names'][1])
        row += i32(2) + memory(raw['a']) + memory(raw['b'])
        out['rowAt'] = saved.find(row)
        if out['rowAt'] < 0 or saved.count(row) != 1:
            (OUT / f'saved-{runtime}.env').write_bytes(saved); (OUT / f'row-{runtime}.bin').write_bytes(row)
        assert out['rowAt'] > 0 and saved.count(row) == 1, ('interaction row', out['beforeSave'])
        out['savedLength'] = len(saved)
        # Open it again from the wizard in this session (flag 1: the files by name).
        # The saved name is the current one (1000fc80 compares it), so start a new playscene first, then open it.
        d = dialog(252); d.locator('[data-native-control-id="1379"]').select_option(index=0); wait(4)
        assert media()['count'] == 0, out
        d = dialog(252); d.locator('[data-native-control-id="1379"]').select_option(label=NAME); wait(4); d = dialog(252)
        menu(d, 'Goto', 'Define Interactions'); d = dialog(267); wait(6)
        out['reopened'] = media(); rb = out['reopened']['objects'][0]['bmp']
        assert rb and rb['names'] == bm['names'] and [(f['kind'], f['width'], f['height']) for f in rb['films']] == [(2, 40, 30), (2, 36, 24)] and rb['image'] == bm['draw'], out  # StreamIn reads the saved rectangle into +3c60
        assert out['reopened']['backdrop'] == 'C:\\Uploads\\backdrop.bmp' and out['reopened']['stack'] == {'frames': 0, 'bytes': 0} and not errors, errors
        # Reload; enter the saved playscene from Go To > Custom Scenes (flag 0: the embedded copies).
        page.close(); page, errors, poll = session(context); start(page, poll, runtime, origin); offset.clear()
        press(page, poll, tick, 'global66aacc', 0x3c90); poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]').click()
        poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null")
        page.locator(f'[data-native-submenu-panel] [role=menuitem]:text-is("{NAME}")').click()
        poll("()=>document.querySelector('[data-native-track-popup=true]')===null"); arrive(page, poll, tick, NAME)
        out['custom'] = k = media(); cb = k['objects'][0]['bmp']
        assert k['page'] == 22 and k['embedded'] == len(raw['backdrop']) and cb and cb['names'] == bm['names'], out
        assert [(f['kind'], f['width'], f['height']) for f in cb['films']] == [(2, 40, 30), (2, 36, 24)] and cb['index'] == 1 and not cb['inScene'], out
        wait(20)
        # A press inside the interaction shows the Sprite_BMP from its first frame (10009de0) and steps it.
        to(cx, cy); page.mouse.down(); wait(4); page.mouse.up(); wait(4)
        out['pressed'] = p = media(); pb = p['objects'][0]['bmp']
        assert pb['inScene'] and pb['step'] == 1, out
        wait(40); out['stepped'] = media()
        page.screenshot(path=str(OUT / f'browser-editor-media-custom-{runtime}.png'))
        assert out['stepped']['stack'] == {'frames': 0, 'bytes': 0} and not errors, errors
        # The uploads are kept in this browser: after the reload the Editor reopens the playscene (flag 1, the files
        # by name) and finds the uploaded backdrop and both bitmaps in C:\Uploads again (another reload, from the start).
        page.close(); page, errors, poll = session(context); start(page, poll, runtime, origin); offset.clear()
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Editor'); d = dialog(252)
        d.locator('[data-native-control-id="1379"]').select_option(label=NAME); wait(4); d = dialog(252)
        menu(d, 'Goto', 'Define Interactions'); d = dialog(267); wait(6)
        out['reloadedEditor'] = r = media(); rb = r['objects'][0]['bmp']
        assert r['backdrop'] == 'C:\\Uploads\\backdrop.bmp' and r['backdropSurface'] and rb and [(f['kind'], f['width'], f['height']) for f in rb['films']] == [(2, 40, 30), (2, 36, 24)], out
        assert r['stack'] == {'frames': 0, 'bytes': 0} and not errors, errors
        print(json.dumps({'stage': 'editor-media-accepted', 'result': out}), flush=True)
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    folder = Path(tempfile.mkdtemp(prefix='editor-media-'))
    files = {'backdrop': folder / 'backdrop.bmp', 'a': folder / 'frame-a.bmp', 'b': folder / 'frame-b.bmp'}
    files['backdrop'].write_bytes(bmp24(64, 48, lambda x, y: (x * 4, y * 5, 128)))
    files['a'].write_bytes(bmp24(40, 30, lambda x, y: (255, x * 6, y * 8)))
    files['b'].write_bytes(bmp24(36, 24, lambda x, y: (x * 7, 255, y * 10)))
    files['icon'] = folder / 'icon.bmp'; files['icon'].write_bytes(bmp24(40, 40, lambda x, y: (x * 6, y * 6, (x * y) & 255)))
    OUT.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, files)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
