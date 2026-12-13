"""The Picture Gallery (File > Picture Gallery..., an alternate press on the camera, Select a Picture's Picture Gallery...), in the
real game and against real IndexedDB, in either runtime; and with --idle on the page before Run, at a desktop's size
and a phone's.

In the game (--runtime main|worker):
1. A pet is adopted, and the game moves to the Family Room. A generated picture goes into the room's first picture
   frame through its own Select a Picture; a photo taken with the Space bar is saved as petz0.jxl (JPEG XL, the
   default): the store keeps the .jxl file itself and the game's folder holds that file; and a BMP photo (petz90.bmp)
   is stored through the photo store. The window, opened from File, shows the three as drawn thumbnails, and the frame
   picture's details in the viewer name the frame of this room that shows it; the photo's say JPEG XL.
2. Download gives the frame picture's BMP; the JPEG XL photo's download as BMP holds exactly the photo's pixels
   with the pet's name and number. Download all gives one ZIP of the three, Photos/ and Frame Pictures/.
3. Put in a frame...: the BMP photo goes into the frame through the frame's own Select a Picture; the window closes and
   the frame shows the picture.
4. Deleting that picture, which the frame shows, asks first and names this room's frame; the frame then shows the game's
   own picture at once and the store no longer holds it. Deleting petz0.jxl takes it out of the store and the folder.
5. A photo taken with the Space bar and saved takes the number petz0.jxl again (the original's free-name search counts
   from 0) and is stored with no conflict. Its .jxl file, chosen from the computer in the frame's Select a Picture, is
   decoded in the page's codec worker: the frame shows it as the picture normalized from that file, which is stored.
6. The camera button has no tab and no menu: the page has only a zone without a picture over it. The secondary mouse
   button on it opens the window and takes no photo. Select a Picture's Picture Gallery... gives the BMP photo to the
   frame, then the JPEG XL photo, which is the same frame picture as its file chosen in 5.
7. After a reload the frame still shows that photo and the deleted pictures stay deleted.
8. No pet is out after the reload (the pet is in the Case). The secondary button on the camera still opens the window.
   The camera button itself opens the Petz Photo dialog without a photo (its line says no Petz are out, the Take and
   Postcards buttons are disabled, the Background box is stored as it is marked, there is no Save or Cancel) and gives
   no message. No photo is stored by any of it.

Before Run (--idle): the page's File menu opens the window on the stored pictures alone (no engine starts). Two photos
are then deleted behind the open window through a second connection to the store, as another tab's: Download on one
and Delete on the other each say that the picture was changed or deleted in another tab, and the window then reads
its list again by itself (the viewer goes back to the grid, or on to the next picture after a delete; the photo is gone
from the grid). Then the advanced gallery's parts: the grid is one tab stop with its keys (arrows, Space, Ctrl+A, Shift,
Enter, Escape), a name given with F2 and found by the search, a favorite with F and Show, Sort, Add pictures... (a BMP
and a PNG stored, a file that is no picture refused by name; later a .jxl stored as the frame picture its PNG is, a
cut-off and an oversized .jxl refused with their reasons), a click that selects and a second one that opens,
Download as with its four formats in view (JPEG XL first, then PNG, BMP and GIF, one and several in a ZIP), the
viewer's zoom, details and slideshow, protected favorites, and mixed bulk deletion keeping the favorite.
Display names strip repeated image extensions; export collisions use numbered names with one target extension. A download
and a deletion work, and Put in a frame... says the game is not running. At 390 x 844 and 844 x 390 with touch, the grid
has three and four columns, the window is inside the screen and every button is a 44-pixel target; so is Select a
Picture with its Picture Gallery... button.

No actor, native flag or RNG result is written; pictures enter through the page's own stores and the frame's own boxes.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_picture_gallery --runtime worker --out local\\picture-gallery\\check-worker
  .venv\\Scripts\\python.exe -m tests.petz.check_browser_picture_gallery --idle --out local\\picture-gallery\\check-idle
"""
import argparse, hashlib, io, json, threading, time, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.shared.browser_gallery_replacement import verify_replaced_thumbnail
from tests.petz.native_application_context import native
from tests.petz.check_browser_frame_picture_backup import Game
from tests.petz.check_browser_native_picture_selection import picture
from tests.petz.check_browser_native_picture_frames import STATE
from tests.petz.check_browser_native_garden import centre
from tests.petz.check_browser_native_photo_formats import adopt, take, keep, bare_camera, ZONE, jxl_header
from tests.petz.built_pets import names
from tests.petz.check_browser_mobile_file_transfer import tap, TOUCH, idle
import tests.petz.check_browser_native_photo as petz_photo

# Two photos as the game stores them: a 24-bit BMP photo and the photo writer's PNG of another picture.
# The BMP photo alone (the game part takes its PNG photo itself).
SEED_BMP = r"""async()=>{const {openBrowserNativePhotoStorage}=await import('/shared/browser-native-photo-storage.js');
 const w=40,h=30,stride=(w*3+3)&~3,b=new Uint8Array(54+stride*h),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,w,true);d.setInt32(22,h,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*h,true);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=54+y*stride+x*3;b[o]=(x*5+9)&255;b[o+1]=(y*7+9)&255;b[o+2]=(x*y+9)&255;}
 const s=await openBrowserNativePhotoStorage(),t=Math.trunc(Date.now()/1000);try{await s.commit({name:'petz90.bmp',bytes:b,stat:{ctime:t,mtime:t},expectedId:null});}finally{s.close();}return[...b];}"""
SEED = r"""async()=>{const [{openBrowserNativePhotoStorage},{encodePhotoPng}]=await Promise.all(['/shared/browser-native-photo-storage.js','/shared/browser-photo-encoding.js'].map(m=>import(m)));
 const bmp=(w,h,seed)=>{const stride=(w*3+3)&~3,b=new Uint8Array(54+stride*h),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,w,true);d.setInt32(22,h,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*h,true);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=54+y*stride+x*3;b[o]=(x*5+seed)&255;b[o+1]=(y*7+seed)&255;b[o+2]=(x*y+seed)&255;}return b;};
 const s=await openBrowserNativePhotoStorage(),photo=bmp(40,30,9),png=encodePhotoPng(bmp(20,16,3).subarray(14)),t=Math.trunc(Date.now()/1000);
 try{await s.commit({name:'petz90.bmp',bytes:photo,stat:{ctime:t,mtime:t},expectedId:null});await s.commit({name:'petz0.png',bytes:png,stat:{ctime:t,mtime:t},expectedId:null});}finally{s.close();}
 return{photo:[...photo],png:[...png]};}"""
# Another photo as the game stores it, and a photo deleted through a connection of its own (what another tab does).
ADD = r"""async([name,seed])=>{const {openBrowserNativePhotoStorage}=await import('/shared/browser-native-photo-storage.js');
 const w=24,h=18,stride=(w*3+3)&~3,b=new Uint8Array(54+stride*h),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,w,true);d.setInt32(22,h,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*h,true);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=54+y*stride+x*3;b[o]=(x*9+seed)&255;b[o+1]=(y*11+seed)&255;b[o+2]=seed;}
 const s=await openBrowserNativePhotoStorage(),t=Math.trunc(Date.now()/1000);try{await s.commit({name,bytes:b,stat:{ctime:t,mtime:t},expectedId:null});}finally{s.close();}}"""
ELSEWHERE = r"""async name=>{const {openBrowserNativePhotoStorage}=await import('/shared/browser-native-photo-storage.js'),s=await openBrowserNativePhotoStorage();try{const row=(await s.catalog()).find(r=>r.name===name);return await s.remove({key:row.key,expectedId:row.id});}finally{s.close();}}"""
ROWS = r"""async()=>{const [{openBrowserPictureStorage},{openBrowserNativePhotoStorage}]=await Promise.all(['/petz/browser-picture-storage.js','/shared/browser-native-photo-storage.js'].map(m=>import(m)));
 const a=await openBrowserPictureStorage(),b=await openBrowserNativePhotoStorage();try{return{frames:(await a.catalog()).map(r=>r.id),photos:(await b.catalog()).map(r=>r.name),ids:Object.fromEntries((await b.catalog()).map(r=>[r.name,r.id]))};}finally{a.close();b.close();}}"""
PNG_BMP = r"""async bytes=>{const {browserPngToBmp}=await import('/shared/browser-picture-png.js');return[...browserPngToBmp(Uint8Array.from(bytes))];}"""
NORMALIZED = r"""async bytes=>{const {normalizeBrowserPicture}=await import('/petz/browser-picture-picker.js');const out=await normalizeBrowserPicture(new File([Uint8Array.from(bytes)],'p.bmp',{type:'image/bmp'}),window);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',out)),x=>x.toString(16).padStart(2,'0')).join('');}"""
DRAWN = r"""()=>[...document.querySelectorAll('[data-gallery-cell]')].map(c=>{const canvas=c.querySelector('canvas');if(!canvas)return null;const d=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let lit=0;for(let i=0;i<d.length;i+=4)if(d[i]||d[i+1]||d[i+2])lit++;return{cell:c.dataset.galleryCell,width:canvas.width,height:canvas.height,lit};})"""
# The window's layout on a phone: the grid's columns, the window's box, every shown button's box and the text sizes.
LAYOUT = r"""()=>{const w=document.querySelector('[data-browser-options=picture-gallery] [role=dialog]'),g=w.querySelector('[data-gallery-grid]'),r=w.getBoundingClientRect();
 return{columns:Number(g.getAttribute('aria-colcount')),rect:[r.left,r.top,r.right,r.bottom],viewport:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,innerWidth],
  buttons:[...w.querySelectorAll('button')].filter(b=>b.offsetParent!==null).map(b=>{const q=b.getBoundingClientRect();return{text:b.textContent.slice(0,30),rect:[q.left,q.top,q.right,q.bottom]};})};}"""


# On a failure: what lies at the gallery's first cell, which elements are inert, the open dialogs and the window's layer.
STACK = r"""()=>{const c=document.querySelector('[data-gallery-cell]'),r=c?.getBoundingClientRect(),at=r?document.elementFromPoint(r.left+r.width/2,r.top+r.height/2):null,o=document.querySelector('[data-browser-options=picture-gallery]');
 const describe=e=>e?e.tagName+(e.id?'#'+e.id:'')+' '+JSON.stringify({...e.dataset}).slice(0,120):null;
 return{at:describe(at),overlay:o?{z:getComputedStyle(o).zIndex,pe:getComputedStyle(o).pointerEvents,inert:o.inert,covered:o.dataset.portCovered??null,owned:o.dataset.portOwned??null,parent:describe(o.parentElement)}:null,
  inert:[...document.querySelectorAll('*')].filter(e=>e.inert).map(describe).slice(0,10),dialogs:[...document.querySelectorAll('dialog')].map(d=>({d:describe(d),open:d.open,modal:d.matches(':modal')}))};}"""


# Select a Picture made on the page with a gallery that answers nothing, and its layout.
PICKER = r"""async()=>{const {createBrowserPicturePicker}=await import('/petz/browser-picture-picker.js');void createBrowserPicturePicker({container:document.body,gallery:async()=>null}).open({kind:'open-picture'});}"""
PICKED = r"""()=>{const d=document.querySelector('dialog[open]'),r=d.getBoundingClientRect();return{rect:[r.left,r.top,r.right,r.bottom],buttons:[...d.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&b.textContent).map(b=>{const q=b.getBoundingClientRect();return{text:b.textContent,rect:[q.left,q.top,q.right,q.bottom]};})};}"""

ACTIVE = "()=>{const g=document.querySelector('[data-browser-options=picture-gallery] [data-gallery-grid]'),a=document.getElementById(g.getAttribute('aria-activedescendant')??'');return{focused:document.activeElement===g,cell:a?.dataset.galleryCell??null,selected:[...g.querySelectorAll('[aria-selected=true]')].map(c=>c.dataset.galleryCell),stops:[...g.querySelectorAll('[tabindex]')].length,rows:g.getAttribute('aria-rowcount'),columns:g.getAttribute('aria-colcount')};}"
# The viewer's canvas as shown now (read at once: the thumbnail's canvas is replaced by the picture's when it has been decoded).
SHOWN = "()=>document.querySelector('[data-browser-options=picture-gallery] [data-gallery-big] canvas').getBoundingClientRect().width"
CAPTIONS = "()=>[...document.querySelectorAll('[data-browser-options=picture-gallery] [data-gallery-cell]')].map(c=>c.querySelector('[data-gallery-caption]').textContent)"
# A small 24-bit BMP (width a multiple of four) and the PNG of another picture, as files a player has; and a file that is neither.
# A JPEG XL file as the picture codec shows it, against a PNG photo's own pixels (the decoder's one level of red allowed).
JXL = r"""async({jxl,png})=>{const [{browserPictureKeeper},{browserPictureGalleryPngPixels}]=await Promise.all(['/shared/browser-picture-keep.js','/shared/browser-picture-gallery.js'].map(u=>import(u)));
 const a=await browserPictureKeeper().pixels(Uint8Array.from(jxl)),b=browserPictureGalleryPngPixels(Uint8Array.from(png));return{width:a.width,height:a.height,same:a.rgba.length===b.rgba.length&&a.rgba.every((v,i)=>Math.abs(v-b.rgba[i])<=(i%4===0?1:0))};}"""
# The PNG of OWN's second picture and a lossless .jxl of it (the project's own encoder, in the page's codec worker); and a named
# file as Select a Picture or Add pictures... normalizes it, by its SHA-256 (the frame picture's name).
OWN_JXL = r"""async()=>{const [{encodePhotoPng},{browserPictureKeeper}]=await Promise.all(['/shared/browser-photo-encoding.js','/shared/browser-picture-keep.js'].map(u=>import(u)));const w=30,h=22,stride=(w*3+3)&~3,d=new Uint8Array(40+stride*h),v=new DataView(d.buffer);v.setUint32(0,40,true);v.setInt32(4,w,true);v.setInt32(8,h,true);v.setUint16(12,1,true);v.setUint16(14,24,true);v.setUint32(20,stride*h,true);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=40+y*stride+x*3;d[o]=(x*7+90)&255;d[o+1]=(y*5+90)&255;d[o+2]=90;}const png=encodePhotoPng(d);return{png:[...png],jxl:[...(await browserPictureKeeper().photo(png)).file]};}"""
NORMALIZED_FILE = r"""async({bytes,name})=>{const {normalizeBrowserPicture}=await import('/petz/browser-picture-picker.js');const out=await normalizeBrowserPicture(new File([Uint8Array.from(bytes)],name),window);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',out)),x=>x.toString(16).padStart(2,'0')).join('');}"""
OWN = r"""async()=>{const {encodePhotoPng}=await import('/shared/browser-photo-encoding.js');const dib=(w,h,k)=>{const stride=(w*3+3)&~3,b=new Uint8Array(40+stride*h),d=new DataView(b.buffer);d.setUint32(0,40,true);d.setInt32(4,w,true);d.setInt32(8,h,true);d.setUint16(12,1,true);d.setUint16(14,24,true);d.setUint32(20,stride*h,true);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=40+y*stride+x*3;b[o]=(x*7+k)&255;b[o+1]=(y*5+k)&255;b[o+2]=k;}return b;};
 const file=d=>{const out=new Uint8Array(14+d.length),v=new DataView(out.buffer);out[0]=0x42;out[1]=0x4d;v.setUint32(2,out.length,true);v.setUint32(10,54,true);out.set(d,14);return out;};return{bmp:[...file(dib(32,20,40))],png:[...encodePhotoPng(dib(30,22,90))]};}"""


def picture_actions(page, window):
    """Inspect the clipboard payload without changing the system clipboard."""
    page.evaluate("""() => {
        window.galleryCopies = [];
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async write([item]) {
            const png = await item.getType('image/png'), image = await createImageBitmap(png);
            window.galleryCopies.push([png.type,image.width,image.height]);
            image.close();
        }}});
    }""")
    try:
        menu = window.locator('[role=menu]')
        grid = window.locator('[data-gallery-grid]')
        grid.focus()
        page.keyboard.press('Control+a')
        cell(window, 'photo', 'petz0.png').click(button='right')
        menu.get_by_role('menuitem', name='Copy Picture').click()
        page.wait_for_function("() => window.galleryCopies.length===1")
        assert page.evaluate("window.galleryCopies[0]") == ['image/png', 20, 16]
        assert len(page.evaluate(ACTIVE)['selected']) == 2
        page.keyboard.press('Shift+F10')
        menu.wait_for()
        page.keyboard.press('ArrowDown')
        assert page.evaluate('document.activeElement.textContent') == 'Copy Picture'
        page.keyboard.press('Escape')
        menu.wait_for(state='hidden')
        assert page.evaluate(ACTIVE)['focused']
        page.keyboard.press('Escape')
        cell(window, 'photo', 'petz90.bmp').click(button='right')
        menu.get_by_role('menuitem', name='Open', exact=True).click()
        big = window.locator('[data-gallery-big]')
        big.locator('canvas').wait_for()
        big.click(button='right')
        menu.get_by_role('menuitem', name='Copy Picture').click()
        page.wait_for_function("() => window.galleryCopies.length===2")
        big.press('Control+c')
        page.wait_for_function("() => window.galleryCopies.length===3")
        assert page.evaluate("window.galleryCopies.slice(1)") == [['image/png', 40, 30]] * 2
        page.evaluate("""() => {navigator.clipboard.write = async () => {
            throw new DOMException('Denied', 'NotAllowedError');
        };}""")
        window.get_by_role('button', name='Copy Picture', exact=True).click()
        window.get_by_text('Could not copy the picture.', exact=False).wait_for()
        page.keyboard.press('Escape')
        grid.wait_for()
    finally:
        page.evaluate("() => {delete navigator.clipboard; delete window.galleryCopies;}")


def advanced(page, window, png):
    """The stored pictures are petz90.bmp and petz0.png (run_idle). Leaves them as they were, the window on its grid."""
    out = {}; grid = window.locator('[data-gallery-grid]'); button = lambda name: window.get_by_role('button', name=name, exact=True)
    status = lambda: ' | '.join(window.locator('[role=status]').all_inner_texts()); asked = window.locator('[data-gallery-question]')
    names = page.evaluate("""async()=>{const {browserPictureGalleryName,browserPictureGalleryTitle}=await import('/shared/browser-picture-gallery.js');const taken=new Set(),items=[{kind:'photo',name:'Tabby.PNG.bmp.gif.jxl'},{kind:'photo',name:'Tabby.png'},{kind:'photo',name:'old.bmp',label:'Tabby.gif.JXL'}];return{titles:items.map(i=>browserPictureGalleryTitle(i)),names:items.map(i=>browserPictureGalleryName(i,taken,'png'))};}""")
    assert names == {'titles': ['Tabby', 'Tabby', 'Tabby'], 'names': ['Tabby.png', 'Tabby (2).png', 'Tabby (3).png']}, names
    # One tab stop; arrows move the active picture; Space selects; Ctrl+A all; Escape clears; Enter opens; Escape goes back.
    if button('Clear selection').is_enabled(): button('Clear selection').click()
    picture_actions(page, window)
    grid.focus(); page.keyboard.press('Control+Home'); state = page.evaluate(ACTIVE); assert state['focused'] and state['stops'] == 0 and state['rows'] == '1' and state['selected'] == [], state
    first = state['cell']; page.keyboard.press('ArrowRight'); second = page.evaluate(ACTIVE)['cell']; assert first and second and first != second, (first, second)
    page.keyboard.press('Space'); assert page.evaluate(ACTIVE)['selected'] == [second]; page.keyboard.press('Control+a'); assert len(page.evaluate(ACTIVE)['selected']) == 2 and '2 of 2 selected' in status(), status()
    page.keyboard.press('Escape'); assert page.evaluate(ACTIVE)['selected'] == [] and window.is_visible(), 'Escape clears the selection before it closes the window'
    page.keyboard.press('Home'); assert page.evaluate(ACTIVE)['cell'] == first; page.keyboard.press('Shift+ArrowRight'); assert len(page.evaluate(ACTIVE)['selected']) == 2; page.keyboard.press('Escape')
    page.keyboard.press('Enter'); button('Back').wait_for(); place = window.locator('[data-gallery-place]'); assert place.inner_text().startswith('2 of 2: '), place.inner_text()
    page.keyboard.press('ArrowRight'); page.wait_for_function("()=>document.querySelector('[data-gallery-place]').textContent.startsWith('1 of 2')"); page.keyboard.press('Escape'); button('Back').wait_for(state='hidden')
    assert page.evaluate(ACTIVE)['focused'], 'the grid has the focus again'; out['keys'] = 'passed'
    # A name (F2), found by the search, and a favorite (F), shown alone by Show.
    cell(window, 'photo', 'petz0.png').locator('[data-gallery-pick]').click(); page.keyboard.press('Escape'); grid.focus(); assert page.evaluate(ACTIVE)['cell'] == 'photo:petz0.png'
    page.keyboard.press('F2'); asked.wait_for(); page.keyboard.type('Tabby on the sofa.PNG.bmp.gif.jxl'); page.keyboard.press('Enter'); said(window, 'It is now called Tabby on the sofa.PNG.bmp.gif.jxl.')
    assert 'Tabby on the sofa' in page.evaluate(CAPTIONS) and sorted(page.evaluate(ROWS)['photos']) == ['petz0.png', 'petz90.bmp'], 'the file keeps its name'
    search = window.get_by_role('searchbox'); search.fill('tabby sofa'); page.wait_for_function("()=>document.querySelectorAll('[data-browser-options=picture-gallery] [data-gallery-cell]').length===1"); assert '1 of 2 pictures' in status(), status()
    search.fill('nothing like this'); window.get_by_text('No picture matches what is shown and searched for.').wait_for(); search.fill(''); page.wait_for_function("()=>document.querySelectorAll('[data-browser-options=picture-gallery] [data-gallery-cell]').length===2")
    cell(window, 'photo', 'petz0.png').locator('[data-gallery-pick]').click(); page.keyboard.press('Escape'); page.keyboard.press('f'); said(window, '1 picture(s) marked as favorite.'); cell(window, 'photo', 'petz0.png').locator('[data-gallery-star]').wait_for()
    show = window.get_by_role('combobox', name='Show', exact=True); assert 'Favorites (1)' in show.inner_text(); show.select_option('favorites'); page.wait_for_function("()=>document.querySelectorAll('[data-browser-options=picture-gallery] [data-gallery-cell]').length===1")
    show.select_option('photos'); assert window.locator('[data-gallery-cell]').count() == 2; show.select_option('frames'); window.get_by_text('No picture matches what is shown and searched for.').wait_for(); show.select_option('all')
    sort = window.get_by_role('combobox', name='Sort', exact=True); sort.select_option('name'); assert page.evaluate(CAPTIONS) == ['petz90', 'Tabby on the sofa'], page.evaluate(CAPTIONS)
    sort.select_option('newest'); assert page.evaluate("()=>localStorage.getItem('petz-port.gallery-sort')") == 'newest'; out['names'] = page.evaluate(CAPTIONS)
    # Add pictures...: a BMP and a PNG are stored as frame pictures under their file names; a file that is no picture is named with its reason.
    own = page.evaluate(OWN); before = len(page.evaluate(ROWS)['frames'])
    window.locator('[data-gallery-add]').set_input_files([{'name': 'garden.bmp', 'mimeType': 'image/bmp', 'buffer': bytes(own['bmp'])}, {'name': 'beach day.png', 'mimeType': 'image/png', 'buffer': bytes(own['png'])}, {'name': 'notes.png', 'mimeType': 'image/png', 'buffer': b'not a picture'}])
    said(window, 'Added 2 picture(s) to your frame pictures.', timeout=120); assert '1 file(s) could not be used (notes.png: ' in status(), status()
    rows = page.evaluate(ROWS); assert len(rows['frames']) == before + 2 and window.locator('[data-gallery-cell]').count() == 4; captions = page.evaluate(CAPTIONS); assert 'garden' in captions and 'beach day' in captions, captions  # named by their file names, without the extension
    out['added'] = captions
    # A click selects (alone) and opens nothing; a second click opens. Download as shows its four formats, JPEG XL chosen first.
    cell(window, 'photo', 'petz90.bmp').click(); cell(window, 'photo', 'petz0.png').click(); page.wait_for_timeout(700); state = page.evaluate(ACTIVE)
    assert state['selected'] == ['photo:petz0.png'] and state['cell'] == 'photo:petz0.png' and not button('Back').is_visible() and '1 of 4 selected' in status(), (state, status())
    cell(window, 'photo', 'petz90.bmp').click(modifiers=['Control']); assert len(page.evaluate(ACTIVE)['selected']) == 2; cell(window, 'photo', 'petz0.png').click(); page.wait_for_timeout(700)
    form = lambda value: window.locator(f'[data-gallery-format="{value}"]'); shown = window.locator('[data-gallery-formats]')
    assert [b.inner_text().strip() for b in shown.get_by_role('radio').all()] == ['JPEG XL', 'PNG', 'BMP', 'GIF'] and all(b.is_visible() for b in shown.get_by_role('radio').all()) and shown.inner_text().startswith('Download as')
    assert [b.get_attribute('aria-checked') for b in shown.get_by_role('radio').all()] == ['true', 'false', 'false', 'false'] and page.evaluate("()=>localStorage.getItem('petz-port.gallery-download')") is None, 'JPEG XL until another is chosen'
    got, name = download(page, lambda: button('Download (1)').click()); assert name == 'Tabby on the sofa.jxl' and got[:2] == bytes([0xff, 0x0a]), name
    seen = page.evaluate(JXL, {'jxl': list(got), 'png': list(png)}); assert seen == {'width': 20, 'height': 16, 'same': True}, seen
    form('png').click(); assert page.evaluate("()=>localStorage.getItem('petz-port.gallery-download')") == 'png' and form('png').get_attribute('aria-checked') == 'true' and form('jxl').get_attribute('aria-checked') == 'false'
    got, name = download(page, lambda: button('Download (1)').click()); assert name == 'Tabby on the sofa.png' and got == png, name
    form('png').focus(); page.keyboard.press('ArrowRight'); assert form('bmp').get_attribute('aria-checked') == 'true' and page.evaluate("()=>document.activeElement.dataset.galleryFormat") == 'bmp', 'the arrows move the choice'
    got, name = download(page, lambda: button('Download (1)').click()); assert name == 'Tabby on the sofa.bmp' and got == bytes(page.evaluate(PNG_BMP, list(png))), name
    form('bmp').focus(); page.keyboard.press('ArrowRight'); got, name = download(page, lambda: button('Download (1)').click()); assert name == 'Tabby on the sofa.gif' and got[:6] == b'GIF89a', name
    button('Select all').click(); button('Download (4)').click(); save_button = window.locator('[data-gallery-save]'); save_button.wait_for(timeout=120000)
    got, name = download(page, lambda: save_button.click()); members = zipfile.ZipFile(io.BytesIO(got)).namelist(); assert sorted(members) == sorted(['Photos/Tabby on the sofa.gif', 'Photos/petz90.gif', 'Frame Pictures/garden.gif', 'Frame Pictures/beach day.gif']), members
    form('bmp').click(); button('Clear selection').click(); out['formats'] = members
    cell(window, 'photo', 'petz0.png').dblclick(); button('Back').wait_for()
    # The viewer: its place, zoom and fit; the details beside it; a slideshow that a key stops.
    big = window.locator('[data-gallery-big]'); page.wait_for_function("()=>document.querySelector('[data-gallery-big] canvas')?.width===20"); assert big.get_attribute('data-gallery-zoom') == 'fit'
    fit = page.evaluate(SHOWN); button('Zoom in').click(); zoomed = page.evaluate(SHOWN); assert zoomed > fit and big.get_attribute('data-gallery-zoom') != 'fit', (fit, zoomed)
    page.keyboard.press('0'); assert big.get_attribute('data-gallery-zoom') == 'fit'; page.keyboard.press('-'); assert page.evaluate(SHOWN) < fit; button('Fit').click()
    facts = {f.get_attribute('data-gallery-fact'): f.inner_text() for f in window.locator('[data-gallery-fact]').all()}; assert facts['kind'] == 'Photo' and facts['format'] == 'PNG' and facts['pixels'] == '20 x 16 pixels' and facts['file'] == 'petz0.png' and facts['room'] == 'not recorded', facts
    assert button('Delete').is_disabled(), 'favorites cannot be deleted from the viewer'
    page.keyboard.press('Delete'); said(window, 'Favorite pictures are protected. Remove the favorite mark before deleting a picture.')
    assert not asked.is_visible() and 'petz0.png' in page.evaluate(ROWS)['photos']
    out['facts'] = facts; button('Back').click()
    button('Slideshow').click(); pause = button('Pause'); pause.wait_for(); shown = window.locator('[data-gallery-place]').inner_text(); assert window.locator('[data-gallery-place]').get_attribute('aria-live') == 'off'
    page.wait_for_function("t=>document.querySelector('[data-gallery-place]').textContent!==t", arg=shown, timeout=15000); page.keyboard.press('ArrowRight'); button('Play').wait_for(); assert window.locator('[data-gallery-place]').get_attribute('aria-live') == 'polite'
    still = window.locator('[data-gallery-place]').inner_text(); page.wait_for_timeout(5000); assert window.locator('[data-gallery-place]').inner_text() == still, 'a key stops the slideshow'; button('Back').click(); out['slideshow'] = 'passed'
    # A mixed selection deletes the two frame pictures and keeps the favorite, with Cancel first.
    if button('Clear selection').is_enabled(): button('Clear selection').click()  # the picture opened above is still selected
    for key in ('garden', 'beach day'): window.locator('[data-gallery-cell]', has_text=key).locator('[data-gallery-pick]').click()
    cell(window, 'photo', 'petz0.png').locator('[data-gallery-pick]').click()
    assert '3 of 4 selected' in status(); button('Delete (2)').click(); asked.wait_for(); assert asked.inner_text().startswith('Delete 2 pictures for good?') and 'Favorites kept: 1.' in asked.inner_text() and asked.get_by_role('button').first.inner_text() == 'Cancel', asked.inner_text()
    assert page.evaluate("()=>document.activeElement.textContent") == 'Cancel'; asked.get_by_role('button', name='Delete', exact=True).click(); said(window, 'Deleted 2 picture(s).')
    assert len(page.evaluate(ROWS)['frames']) == before and window.locator('[data-gallery-cell]').count() == 2
    button('Clear selection').click(); cell(window, 'photo', 'petz0.png').locator('[data-gallery-pick]').click(); button('Favorite (1)').click(); said(window, '1 picture(s) no longer marked as favorite.'); page.keyboard.press('Escape'); grid.focus()
    assert page.evaluate(ACTIVE)['cell'] == 'photo:petz0.png'; page.keyboard.press('F2'); asked.wait_for(); page.keyboard.press('Control+a'); page.keyboard.press('Delete'); page.keyboard.press('Enter'); said(window, 'The picture has its own name again.')
    assert sorted(page.evaluate(CAPTIONS)) == ['petz0', 'petz90']
    # Add pictures... takes JPEG XL too: a .jxl (the project's own encoder, a width that is no multiple of four) is stored as the
    # frame picture its PNG is, under its file's name; a cut-off and an oversized .jxl are refused with their reasons.
    made = page.evaluate(OWN_JXL); jxl = bytes(made['jxl']); before = page.evaluate(ROWS)['frames']
    window.locator('[data-gallery-add]').set_input_files([{'name': 'sunset.jxl', 'mimeType': 'image/jxl', 'buffer': jxl}, {'name': 'cut.jxl', 'mimeType': 'image/jxl', 'buffer': jxl[:len(jxl) // 2]}])
    said(window, 'Added 1 picture(s) to your frame pictures. 1 file(s) could not be used (cut.jxl: This file is not a BMP, PNG or JPEG XL picture the game can use.)', timeout=120)
    window.locator('[data-gallery-add]').set_input_files([{'name': 'huge.jxl', 'mimeType': 'image/jxl', 'buffer': jxl_header(5000, 1)}])
    said(window, '1 file(s) could not be used (huge.jxl: Choose a picture up to 4096 pixels on each side and 4 megapixels.)')
    added = [key for key in page.evaluate(ROWS)['frames'] if key not in before]; assert added == [page.evaluate(NORMALIZED_FILE, {'bytes': made['png'], 'name': 'sunset.png'})], (added, before)
    assert sorted(page.evaluate(CAPTIONS)) == ['petz0', 'petz90', 'sunset'], page.evaluate(CAPTIONS); out['jxl'] = {'size': len(jxl), 'added': added}
    return out


def gallery_from_file(page, touch=False):
    menu = page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True); row = page.locator('[data-port-command="picture-gallery"]')
    for attempt in range(3):  # a press on a busy machine can open and close the menu at once: open it again
        if touch: tap(page, menu)
        else: menu.click()
        try: row.wait_for(state='visible', timeout=10000); break
        except Exception:
            if attempt == 2: raise
            page.keyboard.press('Escape'); page.wait_for_timeout(300)
    if touch: tap(page, row)
    else: row.click()
    window = page.locator('[data-browser-options="picture-gallery"]'); window.wait_for(state='visible'); return window


def cell(window, kind, key):
    return window.locator(f'[data-gallery-cell="{kind}:{key}"]')


def to_grid(window):
    back = window.get_by_role('button', name='Back', exact=True)
    if back.count() and back.is_visible(): back.click()


def download(page, press):
    with page.expect_download(timeout=60000) as info: press()
    return Path(info.value.path()).read_bytes(), info.value.suggested_filename


def said(window, text, timeout=60):
    """Waits until the window's status line says text."""
    until = time.monotonic() + timeout
    while text not in window.locator('[role=status]').all_inner_texts().__str__():
        assert time.monotonic() < until, (text, window.locator('[role=status]').all_inner_texts())
        window.page.wait_for_timeout(100)


def stored(page, name, data):
    """Waits until the photo store holds data under name (a photo is stored once it is packed)."""
    until, want = time.monotonic() + 120, hashlib.sha256(data).hexdigest()
    while page.evaluate(ROWS)['ids'].get(name) != want:
        assert time.monotonic() < until, page.evaluate(ROWS); page.wait_for_timeout(250)


def folder(page, name, data):
    """Waits until the game's own PetzPix file of that name holds data."""
    until = time.monotonic() + 60
    while bytes(native(page, petz_photo.FILE, name) or []) != data:
        assert time.monotonic() < until, (name, len(native(page, petz_photo.FILE, name) or [])); page.wait_for_timeout(250)


def run(browser, origin, runtime, out):
    result = {'runtime': runtime}; data, digest = picture()
    game = Game(browser, origin, runtime); page = game.page
    try:
        # 1. A pet, a frame picture, the game's own JPEG XL photo, a BMP photo, and the window with its thumbnails.
        adopted = names()['adopted']
        result['named'] = adopt(page, game.poll, game.tick, adopted)
        title = adopted + ' - petz0'
        chosen = game.choose('gallery-test.bmp', data, 'image/bmp'); frame_id = chosen['file'][len('C:\\Petz\\Pictures\\'):-4]
        assert frame_id in page.evaluate(ROWS)['frames']
        dib = take(page, game.poll); jxl = keep(page, 'petz0.jxl'); stored(page, 'petz0.jxl', jxl); assert jxl[:2] == bytes([0xff, 0x0a]), jxl[:12]
        folder(page, 'petz0.jxl', jxl); width, height = int.from_bytes(dib[4:8], 'little'), int.from_bytes(dib[8:12], 'little'); rows_bytes = ((width * 3 + 3) & ~3) * height
        photo = bytes(page.evaluate(SEED_BMP))
        window = gallery_from_file(page)
        for kind, key in [('frame', frame_id), ('photo', 'petz90.bmp'), ('photo', 'petz0.jxl')]: cell(window, kind, key).wait_for(timeout=60000)
        chosen_format = [b.get_attribute('aria-checked') for b in window.locator('[data-gallery-format]').all()]; assert chosen_format == ['true', 'false', 'false', 'false'], chosen_format  # JPEG XL first
        window.locator('[data-gallery-format="bmp"]').click()  # the stages below check the BMP files
        game.poll("()=>{const d=("+DRAWN+")();return d.length>=3&&d.every(x=>x&&x.lit>0);}", timeout=120)
        result['thumbnails'] = page.evaluate(DRAWN)
        cell(window, 'frame', frame_id).dblclick(); details = window.locator('[data-gallery-fact="frames"]')
        details.wait_for(); assert details.inner_text().endswith('(this room)') and 'Picture Frame' in details.inner_text(), details.inner_text()
        # 2. Downloads: one at a time, and all in one ZIP.
        got, name = download(page, lambda: window.get_by_role('button', name='Download', exact=True).click())
        assert got == data and name == 'picture-' + frame_id[:12] + '.bmp', name
        window.get_by_role('button', name='Back', exact=True).click(); cell(window, 'photo', 'petz0.jxl').dblclick()
        assert window.locator('[data-gallery-fact="format"]').inner_text() == 'JPEG XL'
        got, name = download(page, lambda: window.get_by_role('button', name='Download', exact=True).click())
        assert name == title + '.bmp' and got[:2] == b'BM' and got[54:54 + rows_bytes] == dib[40:40 + rows_bytes], name  # the photo's own pixels
        window.get_by_role('button', name='Back', exact=True).click(); window.get_by_role('button', name='Clear selection', exact=True).click()  # the picture opened is selected
        window.get_by_role('button', name='Download all', exact=True).click()
        save_button = window.locator('[data-gallery-save]'); save_button.wait_for(timeout=120000)
        got, name = download(page, lambda: save_button.click()); members = zipfile.ZipFile(io.BytesIO(got)).namelist()
        assert sorted(members) == sorted(['Frame Pictures/picture-' + frame_id[:12] + '.bmp', 'Photos/petz90.bmp', 'Photos/' + title + '.bmp']), members
        result['zip'] = {'name': name, 'members': members}
        # 3. Put in a frame: the frame's own Select a Picture takes the photo.
        cell(window, 'photo', 'petz90.bmp').dblclick(); window.get_by_role('button', name='Put in a frame...', exact=True).click()
        question = window.locator('[data-gallery-question]'); question.wait_for(); question.get_by_role('button').first.click()
        window.wait_for(state='detached', timeout=60000); game.wait(10)
        target = page.evaluate(NORMALIZED, list(photo)); shown = game.photo()
        assert shown['file'].lower() == ('C:\\Petz\\Pictures\\' + target + '.bmp').lower(), shown
        result['put'] = {'file': shown['file']}
        # 4. Deleting the picture the frame shows: asked, then the frame shows the game's own picture; then the JPEG XL photo.
        until = time.monotonic() + 120
        while target not in page.evaluate(ROWS)['frames']:
            assert time.monotonic() < until, 'the photo put in the frame was not stored'; page.wait_for_timeout(250)
        window = gallery_from_file(page); cell(window, 'frame', target).dblclick(); window.get_by_role('button', name='Delete', exact=True).click()
        question = window.locator('[data-gallery-question]'); question.wait_for(); text = question.inner_text()
        assert 'shown by 1 frame(s) in this room' in text, text
        question.get_by_role('button', name='Delete', exact=True).click(); said(window, 'Deleted ')
        game.wait(10); emptied = game.photo(); assert emptied['file'].lower() == '\\art\\autobuild\\picture.bmp', emptied
        assert target not in page.evaluate(ROWS)['frames']; result['emptied'] = emptied['file']
        to_grid(window); cell(window, 'photo', 'petz0.jxl').wait_for(); cell(window, 'photo', 'petz0.jxl').dblclick()
        window.get_by_role('button', name='Delete', exact=True).click()
        question = window.locator('[data-gallery-question]'); question.wait_for(); question.get_by_role('button', name='Delete', exact=True).click()
        said(window, 'Deleted ' + title + '.')
        assert page.evaluate(ROWS)['photos'] == ['petz90.bmp'], page.evaluate(ROWS)
        window.get_by_role('button', name='Close window', exact=True).click(); window.wait_for(state='detached')
        # 5. The next JPEG XL photo takes the deleted photo's number and is stored with no conflict.
        take(page, game.poll); shot = keep(page, 'petz0.jxl'); stored(page, 'petz0.jxl', shot); folder(page, 'petz0.jxl', shot)
        assert shot != jxl; result['reused'] = 'petz0.jxl'
        # Select a Picture takes that photo's .jxl file from the computer: decoded in the page's codec worker, the frame gets the
        # picture normalized as its PNG or BMP would be, and it is stored.
        expected = page.evaluate(NORMALIZED_FILE, {'bytes': list(shot), 'name': 'petz0.jxl'}); picked = game.choose('petz0.jxl', shot, 'image/jxl')
        assert picked['file'].lower() == ('C:\\Petz\\Pictures\\' + expected + '.bmp').lower() and expected in page.evaluate(ROWS)['frames'], picked
        result['jxlFile'] = picked['file']
        # 6. No tab and no menu; the secondary button on the camera opens the window and takes no photo. Select a Picture's
        # Picture Gallery... gives the BMP photo to the frame, then the JPEG XL photo (the same picture as its file above).
        result['camera'] = bare_camera(page); before = page.evaluate(ROWS)['photos']
        page.locator(ZONE).click(button='right')
        window = page.locator('[data-browser-options="picture-gallery"]'); window.wait_for(state='visible')
        game.wait(10); assert page.locator(petz_photo.DIALOG).count() == 0 and page.evaluate(ROWS)['photos'] == before, 'the secondary button took a photo'
        window.get_by_role('button', name='Close window', exact=True).click(); window.wait_for(state='detached')
        def from_gallery(key):
            state = native(page, STATE); t = state['transform']
            x, y = centre(game.frame()['rect']); page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=8); game.wait(2); page.mouse.down(button='right')
            try: game.poll("()=>!!document.querySelector('dialog[open] [data-picture-gallery]')", timeout=30)
            finally: page.mouse.up(button='right')
            page.locator('dialog[open] [data-picture-gallery]').click(); window = page.locator('[data-browser-options="picture-gallery"]'); window.wait_for(state='visible')
            cell(window, 'photo', key).dblclick(); window.get_by_role('button', name='Use this picture', exact=True).click(); window.wait_for(state='detached', timeout=60000)
            game.wait(10); return game.photo()
        again = from_gallery('petz90.bmp'); assert again['file'].lower() == ('C:\\Petz\\Pictures\\' + target + '.bmp').lower(), again
        again = from_gallery('petz0.jxl'); assert again['file'].lower() == picked['file'].lower(), again
        # 7. A reload: the frame keeps the photo; the deleted pictures stay deleted.
        until = time.monotonic() + 120
        while target not in page.evaluate(ROWS)['frames']:
            assert time.monotonic() < until, 'the chosen photo was not stored'; page.wait_for_timeout(250)
        game.wait(40); page.reload(); game.reloaded(); kept = game.photo(); assert kept['file'].lower() == again['file'].lower() and kept['pixels'] == again['pixels'], kept
        rows = page.evaluate(ROWS); assert sorted(rows['photos']) == ['petz0.jxl', 'petz90.bmp'] and rows['ids']['petz0.jxl'] == hashlib.sha256(shot).hexdigest(), rows
        assert bytes(native(page, petz_photo.FILE, 'petz0.jxl')) == shot, 'after a reload the game mounts the .jxl file itself'
        result['reload'] = {'frame': kept['file'], 'photos': rows['photos']}
        # 8. No pet out: the secondary button opens the window; the camera itself opens its dialog without a photo.
        bare_camera(page); zone = page.locator(ZONE); zone.click(button='right')
        window = page.locator('[data-browser-options="picture-gallery"]'); window.wait_for(state='visible'); window.get_by_role('button', name='Close window', exact=True).click(); window.wait_for(state='detached')
        zone.click(); page.locator(petz_photo.DIALOG).wait_for(state='visible', timeout=60000); page.wait_for_timeout(500)
        empty = {'photo': native(page, "R=>R.owners.world.global65975c?1:0"), 'line': petz_photo.control(page, 0x455).inner_text(), 'messages': page.locator('[role=alertdialog]').count(),
                 'enabled': {str(i): petz_photo.control(page, i).is_enabled() for i in (0x41f, 0x41c, 0x41d, 0x41e, 0x4f3)}}
        result['noPet'] = empty; page.locator(petz_photo.DIALOG).screenshot(path=str(out / f'no-pet-dialog-{runtime}.png'))
        assert empty['photo'] == 0 and empty['messages'] == 0 and empty['line'].startswith('There are no Petz out to photograph.'), empty
        assert empty['enabled'] == {str(0x41f): True, str(0x41c): False, str(0x41d): False, str(0x41e): False, str(0x4f3): False}, empty
        background = petz_photo.control(page, 0x41f).get_attribute('aria-checked'); petz_photo.control(page, 0x41f).click()
        page.wait_for_timeout(800)  # the box is stored as it is marked
        assert native(page, "R=>R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x3e5,1)[0]") == (0 if background == 'true' else 1)
        assert not petz_photo.control(page, 1).is_visible() and not petz_photo.control(page, 2).is_visible(), 'the dialog has no Save or Cancel'
        page.locator(petz_photo.DIALOG + ' .nd-close').click(); page.locator(petz_photo.DIALOG).wait_for(state='detached', timeout=60000)
        game.wait(10); assert page.locator('[role=alertdialog]').count() == 0 and page.locator(petz_photo.DIALOG).count() == 0
        assert sorted(page.evaluate(ROWS)['photos']) == sorted(rows['photos']), 'a photo was stored with no pet out'
        assert not game.errors, game.errors
        page.screenshot(path=str(out / f'gallery-{runtime}.png')); return result
    except BaseException:
        page.screenshot(path=str(out / f'failure-{runtime}.png'))
        try: (out / f'failure-{runtime}.json').write_text(json.dumps(page.evaluate(STACK), indent=1))
        except Exception: pass
        raise
    finally:
        game.close()


def run_idle(browser, origin, out):
    """Before Run: the stored pictures alone, then the phone layout."""
    result = {}
    context = browser.new_context(viewport={'width': 1200, 'height': 850}, accept_downloads=True); page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    try:
        page.goto(origin + '/petz/'); idle(page); verify_replaced_thumbnail(page)
        seeds = page.evaluate(SEED); png = bytes(seeds['png'])
        for row in [['petz91.bmp', 60], ['petz92.bmp', 120]]: page.evaluate(ADD, row)
        window = gallery_from_file(page)
        for key in ['petz90.bmp', 'petz0.png', 'petz91.bmp', 'petz92.bmp']: cell(window, 'photo', key).wait_for(timeout=60000)
        said(window, 'The game is not running')
        # Deleted in another tab behind the open window: the action says so, then the list is read again by itself.
        gone = 'That picture was changed or deleted in another tab.'; back = window.get_by_role('button', name='Back', exact=True)
        cell(window, 'photo', 'petz91.bmp').dblclick(); back.wait_for(); assert page.evaluate(ELSEWHERE, 'petz91.bmp') is True
        window.get_by_role('button', name='Download', exact=True).click(); said(window, gone)
        cell(window, 'photo', 'petz91.bmp').wait_for(state='detached', timeout=30000); back.wait_for(state='hidden', timeout=30000)
        assert cell(window, 'photo', 'petz92.bmp').is_visible() and cell(window, 'photo', 'petz0.png').is_visible(), 'the grid after the list was read again'
        cell(window, 'photo', 'petz92.bmp').dblclick(); back.wait_for(); assert page.evaluate(ELSEWHERE, 'petz92.bmp') is True
        window.get_by_role('button', name='Delete', exact=True).click()
        question = window.locator('[data-gallery-question]'); question.wait_for(); question.get_by_role('button', name='Delete', exact=True).click(); said(window, gone)
        cell(window, 'photo', 'petz92.bmp').wait_for(state='detached', timeout=30000); back.click(); back.wait_for(state='hidden', timeout=30000)  # after a delete the viewer goes on to the next picture
        assert sorted(page.evaluate(ROWS)['photos']) == ['petz0.png', 'petz90.bmp'] and window.locator('[data-gallery-cell]').count() == 2
        result['otherTab'] = 'passed'
        # The advanced gallery, on the stored pictures alone: one tab stop and the grid's keys, names, favorites, Show, Sort,
        # search, the player's own files, the two download forms, the viewer's zoom and slideshow, and a bulk delete.
        result['advanced'] = advanced(page, window, png)
        cell(window, 'photo', 'petz0.png').dblclick()
        got, name = download(page, lambda: window.get_by_role('button', name='Download', exact=True).click())
        assert got == bytes(page.evaluate(PNG_BMP, list(png))) and name == 'petz0.bmp', name
        window.get_by_role('button', name='Put in a frame...', exact=True).click(); said(window, 'Start the game to put a picture in a frame.')
        window.get_by_role('button', name='Delete', exact=True).click()
        question = window.locator('[data-gallery-question]'); question.wait_for(); question.get_by_role('button', name='Delete', exact=True).click()
        said(window, 'Deleted petz0.'); assert page.evaluate(ROWS)['photos'] == ['petz90.bmp'], page.evaluate(ROWS)
        page.screenshot(path=str(out / 'idle-desktop.png'))
        window.get_by_role('button', name='Close window', exact=True).click(); window.wait_for(state='detached')
        assert page.evaluate("entryModule.applicationSession.snapshot().phase") == 'idle'; idle(page)
        result['desktop'] = 'passed'; assert not errors, errors
    finally:
        context.close()
    # The phone: touch, upright and sideways.
    context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=1, accept_downloads=True); page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    try:
        page.goto(origin + '/petz/'); TOUCH[page] = page.context.new_cdp_session(page); idle(page); page.evaluate(SEED)
        window = gallery_from_file(page, touch=True); cell(window, 'photo', 'petz0.png').wait_for(timeout=60000)
        rows = []
        for width, height, columns in [(390, 844, 3), (844, 390, 4)]:
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(300)
            layout = page.evaluate(LAYOUT); rows.append({'size': [width, height], **layout})
            assert layout['columns'] == columns, layout
            l, t, r, b = layout['rect']; assert l >= -1 and t >= -1 and r <= width + 1 and b <= height + 1, layout
            assert layout['scroll'][0] <= layout['scroll'][1] + 1, layout
            assert all(q['rect'][3] - q['rect'][1] >= 43.9 for q in layout['buttons']), [q for q in layout['buttons'] if q['rect'][3] - q['rect'][1] < 43.9]
            page.screenshot(path=str(out / f'idle-phone-{width}x{height}.png'))
        tap(page, cell(window, 'photo', 'petz90.bmp')); assert page.evaluate(ACTIVE)['selected'] == ['photo:petz90.bmp'], 'a tap selects'
        page.wait_for_timeout(700); tap(page, cell(window, 'photo', 'petz90.bmp')); tap(page, cell(window, 'photo', 'petz90.bmp')); window.get_by_role('button', name='Back', exact=True).wait_for()  # two taps open
        # Select a Picture with its Picture Gallery... button, at both sizes: inside the screen, 44-pixel buttons.
        tap(page, window.get_by_role('button', name='Close window', exact=True)); window.wait_for(state='detached')
        page.evaluate(PICKER); boxes = []
        for width, height in [(390, 844), (844, 390)]:
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(300)
            box = page.evaluate(PICKED); boxes.append({'size': [width, height], **box}); page.screenshot(path=str(out / f'idle-picker-{width}x{height}.png'))
            l, t, r, b = box['rect']; assert l >= -1 and t >= -1 and r <= width + 1 and b <= height + 1, box
            assert [q['text'] for q in box['buttons']] == ['Picture Gallery...', 'Use picture', 'Cancel'], box
            assert all(q['rect'][3] - q['rect'][1] >= 43.9 and q['rect'][0] >= -1 and q['rect'][2] <= width + 1 for q in box['buttons']), box
        page.keyboard.press('Escape'); result['picker'] = boxes
        result['phone'] = rows; assert not errors, errors
    finally:
        TOUCH.pop(page, None); context.close()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker'); parser.add_argument('--idle', action='store_true')
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args(); args.out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': not args.idle})

    class Handler(base):
        def log_message(self, *args):
            pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                origin = f'http://127.0.0.1:{server.server_port}'
                result = run_idle(browser, origin, args.out) if args.idle else run(browser, origin, args.runtime, args.out)
                (args.out / 'result.json').write_text(json.dumps(result, indent=1)); print(json.dumps({'stage': 'picture-gallery-accepted', 'part': 'idle' if args.idle else args.runtime}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
