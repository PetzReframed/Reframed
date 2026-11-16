"""The Petz Photo dialog as the port shows it: every photo kept, no Save or Cancel, Format, Toyz, Transparent, Gallery,
the PNG picture readers and the camera's alternate press (port additions), on the production page.

Own server on a free port with PETZ_SKIP_PREGAME: the game starts in the Adoption Center and each
browser profile makes its own pet there (Pick A Pet, Adopt Now, the naming dialogs), which arrives in
the Family Room. The original Space camera shortcut (403590, DlgGlobals +29, DoPhotoDialog 418900)
takes a photo and opens the Petz Photo dialog 135.
- Fresh profile (1200 by 900): the Format is JPEG XL (none chosen; the list is JPEG XL, BMP, GIF, PNG) and the
  photo is in the browser's photo store as soon as it is taken, petz0.jxl in PetzPix (a JPEG XL file, no package,
  which the codec decodes to the DIB's exact pixels, opaque), and the game's own PetzPix file is that JPEG XL file once
  it is stored; nothing is handed to the computer, then or later. The dialog shows no Auto Save box and no
  Save or Cancel button, its background box reads Background, Toyz is ticked, Transparent is not, Gallery is
  a button where Cancel was, and its first line says the photo is in the Picture Gallery. Marking the
  Background box stores the option at once. The close box closes the dialog and the photo stays stored. With
  Transparent ticked (Background unticked), Take Another Photo keeps a JPEG XL photo whose alpha is 0 exactly where
  nothing was drawn and whose colours, under a clear pixel too, are the photo's. PNG chosen then: the next photo is
  petz0.png (a PNG whose IHDR size is the photo DIB's and which the browser decodes to the DIB's exact pixels).
  Postcards' Browse For Picture refuses unusable files (not a picture, a PNG named .bmp, a cut-off, damaged
  interlaced, animated or oversized PNG; not a picture, a PNG named .jxl, a JPEG XL file named .png, a cut-off,
  animated or oversized .jxl) with the picker's message; then petz0.png and the same photo as
  the BMP the game writes give byte-identical background and postcard blocks, and the converted BMP is kept
  as Uploads/petz0.bmp; the same photo as a lossless .jxl (the page's codec) is answered as shot.bmp, the BMP the
  page converts it to (kept as Uploads/shot.bmp), whose DIB is the game's background block (the PNG's blocks too
  when the decoder gives every colour back). Format BMP chosen in the dialog is stored at once and the next photo is kept as
  petz0.bmp (the original header and the DIB); GIF likewise. Transparent is greyed, with its reason, while
  Background is ticked or the Format is neither JPEG XL nor PNG. With it ticked, Take Another Photo keeps an RGBA PNG whose
  clear pixels are exactly the game's mask (where nothing was drawn) and whose colours are the photo's; a
  photo taken with the Format BMP has no mask. Gallery opens the Picture Gallery over the dialog, which
  stays; the Transparent photo is marked there. Toyz unticked reaches the game: over the whole game window
  the room drawn without toys differs from the screen copy only on sprites (toys left out; a pet or a
  moving thing of the room), never on the still room, and every toy in view differs; without background no
  toy is gathered, and that list's photo has a mask. The camera button has no tab and no menu (the page has
  a zone without a picture over it): the secondary mouse button on it, and Alt with the primary button,
  open the Picture Gallery and take no photo; the primary button takes one and opens the dialog. The
  Options menu has no Photo Options row. General Options shows no Camera Options group, Auto Save or
  background box. After a reload the stored choices and all files are back.
- Stored-BMP profile (390 by 844, touch): a stored BMP choice, Toyz stored unticked and petz0.bmp written
  to the photo store before the game starts. The file is mounted unchanged, the dialog shows BMP and Toyz
  unticked, its Format select, Take button, boxes and Gallery are 44-pixel targets inside the screen (the
  select with 16-pixel text), and the photo taken is stored as petz1.bmp. A finger held on the camera
  button opens the Picture Gallery and takes no photo; a tap on the camera takes one and opens the dialog,
  whose Gallery opens the gallery over it. General Options at phone size has no camera boxes. The player
  backup ZIP holds every stored photo with its exact bytes.
Screenshots of the dialog, the camera, the postcard, the gallery and General Options at both sizes are written to --out.
Each page ends with a strict native Close (the fresh profile allows only the original Postcards dialog's
unfreed bitmap 233 and browsed pictures). Default worker runtime; --runtime main pins the main thread."""
import argparse,hashlib,io,json,struct,subprocess,sys,threading,time,traceback,zipfile,zlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from petz.server import handler_for,PetzHTTPServer
from petz.import_assets import load_project_assets
from tests.check_browser_native_salon_towel import activated_start
from tests.check_browser_native_snow_decoration import close_observed
from tests.check_browser_native_pig_environment import strict_close
from tests.check_browser_native_pigs_bunnies import press_adoption
from tests.native_application_context import native,application_worker,wait_native
from tests.check_browser_native_options import open_general
from tests.check_browser_native_goto import AREA
import tests.check_browser_native_photo as photo

KEY='petz-port.photo-format'
DIB=r"""R=>{const{world,heap}=R.owners,h=world.global65975c;if(!h)throw Error('No native photo');const p=world.globalLock(h);try{return [...heap.bytes(p,0,world.globalSize(h))];}finally{world.globalUnlock(h);}}"""
DECODE=r"""async({bytes,expected})=>{const bitmap=await createImageBitmap(new Blob([Uint8Array.from(bytes)])),c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const rgba=ctx.getImageData(0,0,c.width,c.height).data,rgb=new Uint8Array(c.width*c.height*3);let alpha=true,error=0;for(let i=0;i<c.width*c.height;i++){alpha&&=rgba[i*4+3]===255;for(let j=0;j<3;j++){rgb[i*3+j]=rgba[i*4+j];error+=(rgb[i*3+j]-expected[i*3+j])**2;}}return{width:c.width,height:c.height,opaque:alpha,mse:error/rgb.length};}"""
FREE="R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}"
SLOT_TAKEN="(R,C,G,i)=>R.owners.world.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]!==null"
FORMAT="R=>R.owners.world.getBrowserPhotoFormat()"
STORED=f"()=>localStorage.getItem('{KEY}')"
# Before the game starts (a page of the same origin that does not run it): a stored photo and choice.
SEED=r"""async({bytes,key})=>{const {openBrowserNativePhotoStorage}=await import('/browser-native-photo-storage.js'),s=await openBrowserNativePhotoStorage();try{await s.commit({name:'petz0.bmp',bytes:Uint8Array.from(bytes),stat:{ctime:1700000100,mtime:1700000200},expectedId:null});}finally{s.close();}localStorage.setItem(key,'bmp');}"""
BACKUP=r"""async()=>{const [{exportBrowserPlayerBackup},{openBrowserNativePetStorage},{openBrowserNativePlaysceneStorage},{openBrowserNativePhotoStorage}]=await Promise.all(['/browser-player-backup.js','/browser-native-pet-storage.js','/browser-native-playscene-storage.js','/browser-native-photo-storage.js'].map(u=>import(u)));
 const stores={pets:await openBrowserNativePetStorage(),playscenes:await openBrowserNativePlaysceneStorage(),photos:await openBrowserNativePhotoStorage()};try{const r=await exportBrowserPlayerBackup(stores);return[...new Uint8Array(await r.file.arrayBuffer())];}finally{for(const s of Object.values(stores))s.close();}}"""


def pixels(dib):
 width=int.from_bytes(dib[4:8],'little',signed=True);height=int.from_bytes(dib[8:12],'little',signed=True);assert width>0 and height>0 and int.from_bytes(dib[14:16],'little')==24
 stride=(width*3+3)&~3;rgb=bytearray()
 for y in range(height):
  for x in range(width):
   p=40+(height-1-y)*stride+x*3;rgb.extend(dib[p:p+3][::-1])
 return width,height,bytes(rgb)


def adopt(page,poll,tick,name):
 """Pick A Pet in a free Adoption Center slot, then Adopt Now; every pet that comes (a stray may be in
 the other slot) is named, and the game moves to the Family Room."""
 wait=lambda n:poll("t=>entryModule.applicationSession.snapshot().application.tick>=t",tick()+n)
 def help_boxes():
  while page.locator('[role=alertdialog] button').count():page.locator('[role=alertdialog] button').first.click();page.wait_for_timeout(300)
 assert native(page,AREA)=='Adoption Center';free=native(page,FREE);assert free>=0
 for attempt in range(4):
  help_boxes();press_adoption(page,poll,tick,free)
  try:poll("()=>document.querySelector('[data-native-popup=true]')!==null",timeout=20);break
  except AssertionError:
   if attempt==3:raise
   wait(20)
 page.locator('[data-native-popup="true"] [data-command-id="3015"]').click()
 wait_native(page,SLOT_TAKEN,free);wait(40);help_boxes();press_adoption(page,poll,tick,2)
 until=time.monotonic()+180;named=0
 while native(page,AREA)!='Family Room':
  assert time.monotonic()<until,native(page,AREA)
  dialog=page.locator('[role=dialog][data-native-dialog-id]');identity=dialog.last.get_attribute('data-native-dialog-id')if dialog.count()else None
  if identity=='163':
   field=page.locator('[role=dialog] [data-native-control-id="1102"]').last;field.focus();page.keyboard.press('Control+A');page.keyboard.press('Delete');page.keyboard.type(name+(str(named)if named else''))
   page.locator('[role=dialog] [data-native-control-id="1"]').last.click();page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
   page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click();named+=1
  elif identity=='177':page.locator('[role=dialog][data-native-dialog-id="177"] [data-native-control-id="1"]').click()
  elif identity not in(None,'164'):raise AssertionError('Unexpected dialog '+identity)
  page.wait_for_timeout(100)
 wait(30);help_boxes();return named


def take(page,poll):
 """The Space bar on the focused game client; the Petz Photo dialog opens with the photo."""
 assert page.locator(photo.DIALOG).count()==0
 client=page.locator('[data-native-window-class] > [tabindex="0"]:visible');assert client.count()==1;client.focus()
 wait_native(page,"R=>R.owners.world.getForegroundWindow()===R.owners.world.getShlGlobals().field540")
 page.keyboard.down('Space')
 try:photo.wait_ticks(page,poll,2)
 finally:page.keyboard.up('Space')
 page.locator(photo.DIALOG).wait_for(state='visible',timeout=60000);return bytes(native(page,DIB))


def select(page):
 return page.locator(photo.DIALOG).get_by_role('combobox',name='Format',exact=True)


def stored_photos(page,names):
 for _ in range(120):
  rows={r['name']:bytes(r['bytes'])for r in page.evaluate(photo.STORED_PHOTOS)}
  if sorted(rows)==sorted(names):return rows
  page.wait_for_timeout(250)
 raise AssertionError(('stored photos',sorted(rows),sorted(names)))


# Postcards' Browse For Picture (port addition: PNG and JPEG XL too). A movable block's bytes and its handle's token.
BLOCK=r"""(R,C,G,name)=>{const{world,heap}=R.owners,h=world[name];if(!h)return null;const p=world.globalLock(h);try{return{token:heap.token(h),bytes:[...heap.bytes(p,0,world.globalSize(h))]};}finally{world.globalUnlock(h);}}"""
CONVERT=r"""async bytes=>{const {browserPngToBmp}=await import('/browser-picture-png.js');return [...browserPngToBmp(Uint8Array.from(bytes))];}"""
UPLOADED=r"""async name=>{const {openBrowserNativeUploadStorage}=await import('/browser-native-upload-storage.js'),s=await openBrowserNativeUploadStorage();try{const f=(await s.loadFiles()).find(f=>f.name===name);return f?[...f.bytes]:null;}finally{s.close();}}"""
# The photo writer's PNG as a lossless .jxl (the project's own encoder, in the page's codec worker), and a .jxl as the
# page's reader converts it (decoded in the codec worker, alpha on white).
MAKE_JXL=r"""async bytes=>{const {browserPictureKeeper}=await import('/browser-picture-keep.js');return [...(await browserPictureKeeper().photo(Uint8Array.from(bytes))).file];}"""
CONVERT_JXL=r"""async bytes=>{const {browserPictureFromJxl}=await import('/browser-picture-picker.js');return [...await browserPictureFromJxl(Uint8Array.from(bytes),'shot.jxl')];}"""
UNREADABLE='This file is not a BMP, PNG or JPEG XL picture the game can use.'
DIMENSIONS='Choose a picture up to 4096 pixels on each side and 4 megapixels.';ANIMATED='Choose a still PNG or JPEG XL picture, not an animated one.'
def jxl_header(width,height,animated=False):
 """The start of a JPEG XL codestream of that size (two 30-bit sides), animated or not, then bytes no decoder takes."""
 bits=[];put=lambda x,n:bits.extend((x>>i)&1 for i in range(n))
 put(0,1);put(3,2);put(height-1,30);put(0,3);put(3,2);put(width-1,30)
 if animated:put(0,1);put(1,1);put(0,3);put(0,1);put(0,1);put(1,1)  # not all default; extra fields: orientation 1, no intrinsic size, no preview, an animation
 else:put(1,1)
 data=bytearray((len(bits)+7)//8)
 for i,b in enumerate(bits):data[i>>3]|=b<<(i&7)
 return b'\xff\x0a'+bytes(data)+b'\x55'*16
def png_file(width,height,depth,color,interlace=0,extra=b'',rows=None):
 chunk=lambda kind,data:struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data))
 rows=rows if rows is not None else b''.join(b'\0'+bytes(width*3)for _ in range(height))
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,depth,color,0,0,interlace))+extra+chunk(b'IDAT',zlib.compress(rows))+chunk(b'IEND',b'')
def browse(page,name,data,refused=None):
 """Browse For Picture with one file: refused shows the picker's message and leaves the background; else the new background block."""
 before=native(page,BLOCK,'global659768');page.locator(photo.POSTCARD+' [data-native-control-id="1304"]').click()
 picker=page.locator('[data-native-open-file="true"]');picker.wait_for(state='visible',timeout=60000);field=picker.locator('input[type=file]')
 assert field.get_attribute('accept')=='.bmp,.png,.jxl,image/bmp,image/png,image/jxl',field.get_attribute('accept')
 field.set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':data})
 if refused:
  picker.get_by_role('status').get_by_text(refused,exact=True).wait_for(timeout=30000);assert picker.get_by_role('button',name='Open',exact=True).is_disabled()
  picker.get_by_role('button',name='Cancel',exact=True).click();picker.wait_for(state='detached',timeout=60000)
  assert native(page,BLOCK,'global659768')==before;return None
 picker.get_by_role('button',name='Open',exact=True).wait_for(state='visible');page.wait_for_function("()=>!document.querySelector('[data-native-open-file] .nd-msg-buttons button').disabled")
 picker.get_by_role('button',name='Open',exact=True).click();picker.wait_for(state='detached',timeout=60000)
 wait_native(page,"(R,C,G,t)=>{const w=R.owners.world,h=w.global659768;return h&&R.owners.heap.token(h)!==t&&w.global65976c===1;}",before['token']if before else None)
 # Browse leaves the rebuild to the next paint: Up then Down (4 pixels and back) repaints the postcard.
 y=native(page,"R=>R.owners.world.global659774")
 for id,want in[(1314,y+4),(1317,y)]:page.locator(photo.POSTCARD+f' [data-native-control-id="{id}"]').click();wait_native(page,"(R,C,G,y)=>R.owners.world.global659774===y&&R.owners.world.global63b474===0",want)
 return bytes(native(page,BLOCK,'global659768')['bytes'])
def postcard(page,png,dib,out):
 """The photo dialog's Postcards: the saved PNG and the same photo as the BMP the game writes give the same background and postcard;
 the same photo as a lossless .jxl is answered as the BMP the page converts it to, which the game reads as it reads any BMP."""
 photo.control(page,0x4f3).click();page.locator(photo.POSTCARD).wait_for(state='visible',timeout=60000)
 header=b'BM'+struct.pack('<I',14+len(dib))+bytes(4)+struct.pack('<I',54);jxl=bytes(page.evaluate(MAKE_JXL,list(png)))
 for name,data,message in[('notes.png',b'not a picture at all',UNREADABLE),('photo.bmp',png,UNREADABLE),('cut.png',png[:len(png)//2],UNREADABLE),('lace.png',png_file(4,4,8,2,1),UNREADABLE),
  ('anim.png',png_file(2,2,8,2,extra=struct.pack('>I',8)+b'acTL'+bytes([0,0,0,2,0,0,0,0])+struct.pack('>I',zlib.crc32(b'acTL'+bytes([0,0,0,2,0,0,0,0])))),ANIMATED),
  ('huge.png',png_file(5000,1,8,2,rows=b''),DIMENSIONS),
  ('notes.jxl',b'not a picture at all',UNREADABLE),('photo.jxl',png,UNREADABLE),('shot.png',jxl,UNREADABLE),('cut.jxl',jxl[:len(jxl)//2],UNREADABLE),('anim.jxl',jxl_header(4,4,animated=True),ANIMATED),('huge.jxl',jxl_header(5000,1),DIMENSIONS)]:browse(page,name,data,message)
 from_png=browse(page,'petz0.png',png);card_png=bytes(native(page,BLOCK,'global659760')['bytes']);page.locator(photo.POSTCARD).screenshot(path=str(out/'postcard-png.png'))
 kept=page.evaluate(UPLOADED,'petz0.bmp');assert kept is not None and bytes(kept)==bytes(page.evaluate(CONVERT,list(png))),'the converted BMP is kept as Uploads/petz0.bmp'
 from_bmp=browse(page,'same.bmp',header+dib);card_bmp=bytes(native(page,BLOCK,'global659760')['bytes'])
 assert from_png==from_bmp and card_png==card_bmp,'PNG and BMP of the same photo differ in the postcard'
 # JPEG XL: answered as shot.bmp, kept in Uploads, read into the game's block byte for byte (the DIB after the file header).
 from_jxl=browse(page,'shot.jxl',jxl);card_jxl=bytes(native(page,BLOCK,'global659760')['bytes']);page.locator(photo.POSTCARD).screenshot(path=str(out/'postcard-jxl.png'))
 converted=bytes(page.evaluate(CONVERT_JXL,list(jxl)));kept_jxl=page.evaluate(UPLOADED,'shot.bmp');assert kept_jxl is not None and bytes(kept_jxl)==converted,'the converted BMP is kept as Uploads/shot.bmp'
 assert from_jxl==converted[14:],'the game read the converted BMP';same=converted==bytes(kept)  # the vendored decoder gives a rare colour one level of red darker
 if same:assert from_jxl==from_png and card_jxl==card_png,'JPEG XL and PNG of the same photo differ in the postcard'
 page.locator(photo.POSTCARD+' [data-native-control-id="3"]').click();page.locator(photo.POSTCARD).wait_for(state='detached',timeout=60000)
 page.locator(photo.DIALOG).wait_for(state='visible',timeout=60000);page.locator(photo.DIALOG+' .nd-close').click();page.locator(photo.DIALOG).wait_for(state='detached',timeout=60000)
 return{'background':len(from_png),'postcard':hashlib.sha256(card_png).hexdigest(),'kept':len(kept),'jxl':{'size':len(jxl),'kept':len(kept_jxl),'sameAsPng':same,'postcard':hashlib.sha256(card_jxl).hexdigest()}}


# The camera button's zone on the Case (browser-camera-options.js) and the Shell option bytes (+3e4 Auto Save, +3e5 background).
ZONE='[data-camera-zone]'  # over the camera button, nothing painted: the secondary button, Alt+primary or a held finger opens the Picture Gallery
GALLERY='[data-browser-options="picture-gallery"]'
SHELL=r"""(R,C,G,[offset,value])=>{const s=R.owners.world.getShlGlobals(),b=R.owners.heap.bytes(s,offset,1);if(value!==null)b[0]=value;return b[0];}"""
# The camera's page parts: what each is and whether anything of it is painted.
CAMERA=r"""()=>{const root=document.querySelector('[data-camera-options]'),box=e=>{const q=e.getBoundingClientRect();return[q.left,q.top,q.width,q.height];};
 return{hidden:root.hidden,parts:[...root.children].map(c=>{const s=getComputedStyle(c);return{tag:c.tagName,zone:c.dataset.cameraZone??null,box:box(c),
  painted:s.backgroundColor!=='rgba(0, 0, 0, 0)'||s.backgroundImage!=='none'||s.boxShadow!=='none'||parseFloat(s.borderTopWidth)>0||parseFloat(s.outlineWidth)>0&&s.outlineStyle!=='none'||c.children.length>0||c.textContent!==''};})};}"""
def bare_camera(page):
 """No tab and no menu: over the camera button the page has one zone and nothing painted."""
 page.wait_for_selector(ZONE,state='attached',timeout=60000);camera=page.evaluate(CAMERA)
 assert not camera['hidden'] and len(camera['parts'])==1 and camera['parts'][0]['zone'] and not camera['parts'][0]['painted'] and camera['parts'][0]['box'][2]>0 and camera['parts'][0]['box'][3]>0,camera
 assert page.locator('[data-camera-options] button,[data-camera-options] span,[data-camera-menu-row]').count()==0,'a tab or a menu'
 return camera
def hold(page,cdp,locator,milliseconds=800):
 """A finger held still on the element, then lifted."""
 box=locator.bounding_box();x,y=box['x']+box['width']/2,box['y']+box['height']/2
 cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]});page.wait_for_timeout(milliseconds);cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
def close_gallery(page,tap=False):
 """The Picture Gallery window is open: Close."""
 window=page.locator(GALLERY);window.wait_for(state='visible',timeout=30000);close=window.get_by_role('button',name='Close',exact=True)
 if tap:close.tap()
 else:close.click()
 window.wait_for(state='detached',timeout=30000)
def near(page,tab,path):
 b=tab.bounding_box();page.screenshot(path=str(path),clip={'x':max(0,b['x']-70),'y':max(0,b['y']-80),'width':260,'height':170})
def general_options(page,path):
 """General Options without the Camera Options group or its two boxes."""
 open_general(page);general=page.locator('[data-native-dialog-id="128"]')
 seen={'format':general.get_by_role('combobox',name='Format').count(),'extension':general.locator('[data-port-photo-format]').count(),'cameraGroup':general.get_by_text('Camera Options',exact=True).locator('visible=true').count(),'autoSave':general.locator('[data-native-control-id="1018"]').is_visible(),'background':general.locator('[data-native-control-id="1026"]').is_visible(),'startup':general.get_by_text('Startup',exact=True).first.is_visible()}
 assert seen=={'format':0,'extension':0,'cameraGroup':0,'autoSave':False,'background':False,'startup':True},seen
 if path:page.wait_for_timeout(300);page.screenshot(path=str(path))
 return seen
def general_close(page,id):
 general=page.locator('[data-native-dialog-id="128"]');general.locator(f'[data-native-control-id="{id}"]').click();general.wait_for(state='detached',timeout=60000)


def postcard_leaks(c,picture,browsed=3):
 """The original Postcards dialog never frees its bitmap 233 (659420) or a browsed picture (659768; a second Browse
 overwrites the first), and each browsed picture stays locked twice. This profile browses three times (PNG, BMP, JPEG XL): exactly those
 blocks may remain at Close; everything else must be released. Every browsed picture is the photo (`picture` bytes as a DIB, a size that follows the pet's pose); bitmap 233 is the rest."""
 heap,gdi=c['heap'],c['graphics'];assert heap['heapAllocations']<=1 and heap['globalAllocations']<=browsed and heap['globalLocks']<=2*browsed and heap['allocatedBytes']<=browsed*picture+8192,(heap,picture)
 assert gdi['ownedBitmaps']<=1 and gdi['ownedBytes']<=8192,gdi
 return{**c,'heap':{k:0 for k in heap},'graphics':{k:0 for k in gdi}}
def check_png(page,data,dib):
 w,h,rgb=pixels(dib)
 assert data[:8]==b'\x89PNG\r\n\x1a\n' and data[12:16]==b'IHDR',data[:16]
 assert(int.from_bytes(data[16:20],'big'),int.from_bytes(data[20:24],'big'))==(w,h)
 decoded=page.evaluate(DECODE,{'bytes':list(data),'expected':list(rgb)});assert(decoded['width'],decoded['height'])==(w,h)and decoded['opaque']and decoded['mse']==0,decoded
 return{'width':w,'height':h,**decoded}


KEPT='This photo is in your Picture Gallery.\n  Open the gallery to download or delete it.'
# A JPEG XL photo as the page's codec decodes it, against the photo's pixels: a JPEG XL file, its size, how many pixels are
# clear and opaque, how many colour samples differ (redStep: one level of red darker, the vendored decoder's own deviation).
JXL_PIXELS=r"""async({bytes,expected})=>{const [{browserPictureKeeper},{browserPictureJxlFile}]=await Promise.all(['/browser-picture-keep.js','/browser-picture-jxl.js'].map(u=>import(u))),b=Uint8Array.from(bytes),p=await browserPictureKeeper().pixels(b);
 let clear=0,solid=0,wrong=0,redStep=0;for(let i=0;i<p.width*p.height;i++){const a=p.rgba[i*4+3];if(a===0)clear++;else if(a===255)solid++;for(let j=0;j<3;j++){const d=p.rgba[i*4+j]-expected[i*3+j];if(d){if(j===0&&d===-1)redStep++;else wrong++;}}}
 return{file:browserPictureJxlFile(b),width:p.width,height:p.height,clear,solid,wrong,redStep};}"""
def check_jxl(page,data,dib,clear=0):
 w,h,rgb=pixels(dib);seen=page.evaluate(JXL_PIXELS,{'bytes':list(data),'expected':list(rgb)})
 assert seen['file'] and(seen['width'],seen['height'])==(w,h)and seen['wrong']==0 and seen['clear']==clear and seen['solid']==w*h-clear,seen
 return seen
def in_folder(page,name,data):
 """Waits until the game's own PetzPix file of that name is data (a JPEG XL photo's file replaces the PNG written for the moment)."""
 for _ in range(240):
  if bytes(native(page,photo.FILE,name)or[])==data:return
  page.wait_for_timeout(250)
 raise AssertionError(('game folder',name))
TOYS_KEY='petz-port.photo-toys';CLEAR_KEY='petz-port.photo-transparent'
# The dialog's boxes as shown: the original's Auto Save box (1051) and background box (1055), and the port's controls.
CONTROLS=r"""e=>{const own=id=>e.querySelector('[data-native-control-id="'+id+'"]'),port=n=>e.querySelector('[data-photo-control="'+n+'"]'),box=n=>port(n)?.querySelector('input');
 return{autoSave:getComputedStyle(own(1051)).display,save:getComputedStyle(own(1)).display,cancel:getComputedStyle(own(2)).display,background:[own(1055).innerText.trim(),own(1055).getAttribute('aria-checked')],toys:[port('toys').innerText.trim(),box('toys').checked,box('toys').disabled],
  transparent:[port('transparent').innerText.trim(),box('transparent').checked,box('transparent').disabled,box('transparent').title],gallery:[port('gallery').tagName,port('gallery').innerText.trim(),port('gallery').disabled]};}"""
OPTIONS="R=>R.owners.world.getBrowserPhotoOptions()"
MASK="R=>{const m=R.owners.world.browserPhotoMask;return m?{width:m.width,height:m.height,clear:m.clear.reduce((a,b)=>a+b,0)}:null;}"
# A PNG as the browser decodes it against the photo's pixels: how many pixels are clear, and whether every colour (under a clear pixel too) is the photo's.
DECODE_ALPHA=r"""async({bytes,expected})=>{const {browserPictureGalleryPngPixels}=await import('/browser-picture-gallery.js'),own=browserPictureGalleryPngPixels(Uint8Array.from(bytes));
 const bitmap=await createImageBitmap(new Blob([Uint8Array.from(bytes)]),{premultiplyAlpha:'none'}),c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const rgba=ctx.getImageData(0,0,c.width,c.height).data;
 let clear=0,solid=0,wrong=0,shown=0;for(let i=0;i<own.width*own.height;i++){const a=own.rgba[i*4+3];if(a===0)clear++;else if(a===255)solid++;if((rgba[i*4+3]===0)!==(a===0))shown++;for(let j=0;j<3;j++)if(own.rgba[i*4+j]!==expected[i*3+j])wrong++;}
 return{width:own.width,height:own.height,clear,solid,wrong,browserDisagrees:shown};}"""
# The room drawn again without its toys (Toyz unticked with Background) against the screen copy of the same moment, over the whole
# game window: every pixel that differs lies on a sprite (a toy that is left out; a pet or a moving thing of the room, which the
# screen shows as last presented), within MARGIN pixels of its rectangle (a clock's pendulum swings below its own), most of them
# on toys, and every toy that is in view differs somewhere.
ROOM=r"""async(R,C,G,margin)=>{const [{createNativePhotoDialog},{createNativeApplicationUpdate},{createNativeHeapRecordViews,createNativeActorStorage}]=await Promise.all(['/native-photo-dialog.js','/native-application-update.js','/native-actor-storage.js'].map(u=>import(u)));
 const {world,heap}=R.owners,api=createNativePhotoDialog(world),shell=world.getShlGlobals(),raw=heap.registerStackStorage(new Uint8Array(0x20)),nil=x=>x===null||x===0||x===undefined;
 try{
  const area=createNativeHeapRecordViews(heap,raw).record(0,16);world.getClientRect(shell.field540,area);
  const update=createNativeApplicationUpdate(world),list={field0:null,field4:0};let a,b;update.acquireDisplay();try{a=api.capture(world.global668e30,list,area,1,{toys:true});b=api.capture(world.global668e30,list,area,1,{toys:false});}finally{update.releaseDisplay();}
  const bytes=h=>{const p=world.globalLock(h);try{return heap.bytes(p,0,world.globalSize(h)).slice();}finally{world.globalUnlock(h);}},A=bytes(a),B=bytes(b);world.globalFree(a);world.globalFree(b);
  const d=new DataView(A.buffer),width=d.getInt32(4,true),height=d.getInt32(8,true),stride=(width*3+3)&~3,toys=[],others=[],registry=world.global66a85c,n=world.global66a860|0;
  for(let i=0;i<n;i++){const pointer=heap.readPointer(registry,i*4);if(nil(pointer))continue;const actor=pointer.execution?pointer:createNativeActorStorage(heap,pointer),s=actor.execution,name=String(s.field0?.module?.container??'exe');
   if(nil(s.field3b64)||heap.token(s.field3b64)!==heap.token(world.global66a820))continue;const q=heap.bytes(actor,0x140,16),v=new DataView(q.buffer,q.byteOffset,16),rect=[0,4,8,12].map(o=>v.getInt32(o,true));(/\.toy$/i.test(name)?toys:others).push({name,rect,differ:0});}
  const inside=(t,x,y,m)=>x>=t.rect[0]-m&&x<t.rect[2]+m&&y>=t.rect[1]-m&&y<t.rect[3]+m;let differ=0,onToys=0,onOthers=0,nowhere=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const o=40+(height-1-y)*stride+x*3;if(A[o]===B[o]&&A[o+1]===B[o+1]&&A[o+2]===B[o+2])continue;differ++;
   const toy=toys.filter(t=>inside(t,x,y,margin));if(toy.length){onToys++;for(const t of toy)t.differ++;}else if(others.some(t=>inside(t,x,y,margin)))onOthers++;else nowhere++;}
  return{width,height,sameSize:A.length===B.length,differ,onToys,onOthers,nowhere,toys:toys.map(t=>({name:t.name,rect:t.rect,differ:t.differ,inView:t.rect[2]>0&&t.rect[3]>0&&t.rect[0]<width&&t.rect[1]<height&&t.rect[2]>t.rect[0]}))};
 }finally{heap.releaseStackStorage(raw);}}"""
# Without background: the sprites the camera gathers around the whole game window, with and without toys, and the photo of the
# list without toys with its Transparent mask.
GATHER=r"""async R=>{const [{createNativePhotoDialog},{createNativeHeapRecordViews}]=await Promise.all(['/native-photo-dialog.js','/native-actor-storage.js'].map(u=>import(u)));
 const {world,heap}=R.owners,api=createNativePhotoDialog(world),shell=world.getShlGlobals(),raw=heap.registerStackStorage(new Uint8Array(0x30));
 const names=v=>Array.from({length:v.field4},(_,i)=>String(heap.readPointer(v.field0,i*4).execution.field0?.module?.container??'exe'));
 try{
  const views=createNativeHeapRecordViews(heap,raw);for(const o of [16,28])views.pointers.add(o);const area=views.record(0,16),out={};
  for(const [key,toys,at] of [['all',true,16],['bare',false,28]]){const list=views.record(at,12);list.field0=world.allocateNativePetConstruction(1);list.field4=0;list.field8=0;world.getClientRect(shell.field540,area);api.collect(null,area,list,toys);out[key]=names(list);
   if(!toys){const handle=api.capture(world.global668e30,list,area,0,{transparent:true}),mask=world.browserPhotoMask;out.mask=mask?{pixels:mask.clear.length,clear:mask.clear.reduce((a,b)=>a+b,0)}:null;world.globalFree(handle);world.browserPhotoMask=null;}
   world.freeNativePetConstruction(list.field0);}
  return out;
 }finally{heap.releaseStackStorage(raw);}}"""


def boxes(page):return page.locator(photo.DIALOG).evaluate(CONTROLS)
def port(page,name):return page.locator(photo.DIALOG+f' [data-photo-control="{name}"]')
def close_dialog(page,tap=False):
 """The dialog's close box: the dialog goes; its photo stays kept."""
 box=page.locator(photo.DIALOG+' .nd-close')
 if tap:box.tap()
 else:box.click()
 page.locator(photo.DIALOG).wait_for(state='detached',timeout=60000)
def keep(page,name,tap=False):
 """The open dialog's photo, kept under that name: the dialog is closed and the stored bytes are answered."""
 assert kept(page)==name,kept(page);close_dialog(page,tap)
 for _ in range(240):
  rows={r['name']:bytes(r['bytes'])for r in page.evaluate(photo.STORED_PHOTOS)}
  if name in rows:return rows[name]
  page.wait_for_timeout(250)
 raise AssertionError(('not stored',name))
def kept(page):
 """The name the open dialog's photo was kept under."""
 wait_native(page,"R=>typeof R.owners.world.browserPhotoKept==='string'");return native(page,"R=>R.owners.world.browserPhotoKept")


def child(a):
 out=a.out;e={'status':'running','runtime':a.runtime};cleanup=[];page=None;poll=None;contexts=[];browser=None;server=None
 (out/'checker.py').write_bytes(Path(__file__).read_bytes())
 def record(stage,**kw):e.update(kw);e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2));print(stage,flush=True)
 def closed(stage,c):record(stage,**{stage:c});strict_close(c)
 try:
  base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
  class Handler(base):
   def log_message(self,*args):pass
  server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
  def start(context):
   p,errors,poll,tick=activated_start(context,origin,a.runtime);assert('worker'if application_worker(p)else'main')==a.runtime;return p,errors,poll,tick
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    # Fresh profile: every photo is kept as it is taken, JPEG XL by default (a .jxl file, no package); nothing is handed to the computer.
    context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True);contexts.append(context)
    page,errors,poll,tick=start(context);assert page.evaluate(STORED)is None and native(page,FORMAT)=='jxl' and native(page,OPTIONS)=={'toys':True,'transparent':False}
    given=[];page.on('download',lambda d:given.append(d.suggested_filename))
    record('adopted',named=adopt(page,poll,tick,'Shutter'))
    dib=take(page,poll);assert select(page).input_value()=='jxl' and select(page).is_enabled();assert kept(page)=='petz0.jxl'
    assert select(page).locator('option').evaluate_all('o=>o.map(x=>[x.value,x.textContent])')==[['jxl','JPEG XL'],['bmp','BMP (Original)'],['gif','GIF'],['png','PNG']]
    files=stored_photos(page,['petz0.jxl']);jxl=files['petz0.jxl'];assert given==[],'a photo taken is not handed to the computer by itself'
    e['jxl']={'size':len(jxl),'sha256':hashlib.sha256(jxl).hexdigest(),**check_jxl(page,jxl,dib)};(out/'petz0.jxl').write_bytes(jxl);in_folder(page,'petz0.jxl',jxl)
    shown=boxes(page);e['boxes']=shown;background=shown['background'][1]=='true'
    assert shown['autoSave']==shown['save']==shown['cancel']=='none' and shown['background'][0]=='Background' and shown['toys']==['Toyz',True,False] and shown['transparent'][:2]==['Transparent',False] and shown['transparent'][2]==background and shown['gallery']==['BUTTON','Gallery',False],shown
    assert photo.size_line(page)==KEPT,photo.size_line(page);page.wait_for_timeout(300);page.locator(photo.DIALOG).screenshot(path=str(out/'dialog-desktop.png'))
    # The background box is stored as it is marked, with no button; closing the dialog keeps the photo and hands nothing over.
    own=photo.control(page,0x41f);was=native(page,SHELL,[0x3e5,None]);assert was==int(background);own.click();wait_native(page,"(R,C,G,v)=>R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x3e5,1)[0]===v",1-was);own.click();wait_native(page,"(R,C,G,v)=>R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x3e5,1)[0]===v",was)
    close_dialog(page);assert given==[] and stored_photos(page,files)==files and page.evaluate(STORED)is None;record('kept-jxl')
    take(page,poll);assert kept(page)=='petz1.jxl';close_dialog(page);files=stored_photos(page,['petz0.jxl','petz1.jxl']);assert files['petz0.jxl']==jxl and given==[];record('close-keeps')
    # Transparent with JPEG XL (Background unticked): Take Another Photo keeps a .jxl whose alpha is 0 exactly where nothing was drawn.
    take(page,poll);assert kept(page)=='petz2.jxl';own=photo.control(page,0x41f)
    if own.get_attribute('aria-checked')=='true':own.click()
    clear=port(page,'transparent').locator('input');poll("()=>!document.querySelector('[data-photo-control=transparent] input').disabled",timeout=15)
    clear.check();poll(f"()=>localStorage.getItem('{CLEAR_KEY}')==='true'",timeout=15);wait_native(page,"R=>R.owners.world.getBrowserPhotoOptions().transparent===true")
    before=kept(page);photo.control(page,0x41c).click();wait_native(page,"(R,C,G,name)=>typeof R.owners.world.browserPhotoKept==='string'&&R.owners.world.browserPhotoKept!==name&&R.owners.world.browserPhotoMask!=null",before)
    name=kept(page);assert name=='petz3.jxl',name;mask=native(page,MASK);dib=bytes(native(page,DIB));w,h,rgb=pixels(dib);files=stored_photos(page,[*files,'petz2.jxl',name]);see=files[name]
    assert(mask['width'],mask['height'])==(w,h)and 0<mask['clear']<w*h,mask;e['transparentJxl']={'name':name,**check_jxl(page,see,dib,clear=mask['clear'])};in_folder(page,name,see);(out/'petz3-transparent.jxl').write_bytes(see)
    clear.uncheck();poll(f"()=>localStorage.getItem('{CLEAR_KEY}')==='false'",timeout=15)
    # PNG chosen in the dialog is stored at once; the photos below are kept as PNG.
    select(page).select_option('png');poll(f"()=>localStorage.getItem('{KEY}')==='png'",timeout=15);assert native(page,FORMAT)=='png';close_dialog(page);record('transparent-jxl')
    dib=take(page,poll);assert select(page).input_value()=='png' and kept(page)=='petz0.png'
    files=stored_photos(page,[*files,'petz0.png']);png=files['petz0.png'];assert given==[]
    e['png']={'size':len(png),'sha256':hashlib.sha256(png).hexdigest(),**check_png(page,png,dib)};(out/'petz0.png').write_bytes(png);close_dialog(page);record('kept-png')
    take(page,poll);assert kept(page)=='petz1.png';close_dialog(page);files=stored_photos(page,[*files,'petz1.png']);assert files['petz0.png']==png and given==[]
    first=dib;take(page,poll);assert kept(page)=='petz2.png';e['postcard']=postcard(page,png,first,out);files=stored_photos(page,[*files,'petz2.png']);record('postcard-png')
    # Format BMP chosen in the dialog is stored at once: this photo was kept as PNG; the next photo is kept as the BMP the game writes.
    dib=take(page,poll);assert kept(page)=='petz3.png';select(page).select_option('bmp')
    poll(f"()=>localStorage.getItem('{KEY}')==='bmp'",timeout=15);assert native(page,FORMAT)=='bmp' and select(page).input_value()=='bmp'
    page.locator(photo.DIALOG).screenshot(path=str(out/'dialog-desktop-bmp.png'))
    close_dialog(page);files=stored_photos(page,[*files,'petz3.png'])
    dib=take(page,poll);assert kept(page)=='petz0.bmp';files=stored_photos(page,[*files,'petz0.bmp']);bmp=files['petz0.bmp'];assert bmp[:2]==b'BM' and bmp[14:]==dib and int.from_bytes(bmp[2:6],'little')==len(bmp) and int.from_bytes(bmp[10:14],'little')==54,bmp[:14];(out/'petz0.bmp').write_bytes(bmp)
    e['bmp']={'size':len(bmp),'sha256':hashlib.sha256(bmp).hexdigest()};record('saved-bmp')
    # Format GIF: the next photo is kept as GIF.
    select(page).select_option('gif');poll(f"()=>localStorage.getItem('{KEY}')==='gif'",timeout=15);close_dialog(page)
    dib=take(page,poll);assert kept(page)=='petz0.gif';files=stored_photos(page,[*files,'petz0.gif']);gif=files['petz0.gif'];w,h,rgb=pixels(dib);decoded=page.evaluate(DECODE,{'bytes':list(gif),'expected':list(rgb)});assert gif[:6]==b'GIF89a' and(decoded['width'],decoded['height'])==(w,h)and decoded['mse']<1200,decoded
    e['gif']={'kept':decoded,'size':len(gif)};record('saved-gif')
    # Transparent: greyed with its reason while Background is ticked or the Format is neither JPEG XL nor PNG.
    clear=port(page,'transparent').locator('input');why='Transparent needs Background unticked and the JPEG XL or PNG format.'
    if own.get_attribute('aria-checked')=='true':own.click()
    assert clear.is_disabled() and boxes(page)['transparent'][3]==why,'GIF carries no transparency here'
    select(page).select_option('png');poll(f"()=>localStorage.getItem('{KEY}')==='png'",timeout=15);poll("()=>!document.querySelector('[data-photo-control=transparent] input').disabled",timeout=15)
    own.click();poll("()=>document.querySelector('[data-photo-control=transparent] input').disabled",timeout=15);assert boxes(page)['transparent'][3]==why;own.click();poll("()=>!document.querySelector('[data-photo-control=transparent] input').disabled",timeout=15)
    clear.check();poll(f"()=>localStorage.getItem('{CLEAR_KEY}')==='true'",timeout=15);wait_native(page,"R=>R.owners.world.getBrowserPhotoOptions().transparent===true")
    page.wait_for_timeout(300);page.locator(photo.DIALOG).screenshot(path=str(out/'dialog-transparent.png'))
    # Take Another Photo without background: the kept PNG is RGBA, clear exactly where nothing was drawn, and its colours are the photo's.
    before=kept(page);photo.control(page,0x41c).click();wait_native(page,"(R,C,G,name)=>typeof R.owners.world.browserPhotoKept==='string'&&R.owners.world.browserPhotoKept!==name&&R.owners.world.browserPhotoMask!=null",before)
    name=kept(page);assert name=='petz4.png',name;mask=native(page,MASK);dib=bytes(native(page,DIB));w,h,rgb=pixels(dib);files=stored_photos(page,[*files,name]);rgba=files[name]
    assert rgba[25]==6 and(mask['width'],mask['height'])==(w,h)and 0<mask['clear']<w*h,mask
    seen=page.evaluate(DECODE_ALPHA,{'bytes':list(rgba),'expected':list(rgb)});assert seen=={'width':w,'height':h,'clear':mask['clear'],'solid':w*h-mask['clear'],'wrong':0,'browserDisagrees':0},seen
    (out/'petz4-transparent.png').write_bytes(rgba);e['transparent']={'name':name,**seen};record('transparent')
    # With the Format BMP at the moment of the photo there is no transparency: no mask, a plain BMP.
    select(page).select_option('bmp');poll(f"()=>localStorage.getItem('{KEY}')==='bmp'",timeout=15);close_dialog(page)
    take(page,poll);assert native(page,MASK)is None and kept(page)=='petz1.bmp','a BMP photo has no mask';select(page).select_option('png');poll(f"()=>localStorage.getItem('{KEY}')==='png'",timeout=15)
    clear.uncheck();poll(f"()=>localStorage.getItem('{CLEAR_KEY}')==='false'",timeout=15);files=stored_photos(page,[*files,'petz1.bmp'])
    # Toyz unticked is kept at once and reaches the game.
    toys=port(page,'toys').locator('input');toys.uncheck();poll(f"()=>localStorage.getItem('{TOYS_KEY}')==='false'",timeout=15);wait_native(page,"R=>R.owners.world.getBrowserPhotoOptions().toys===false")
    # Gallery: the Picture Gallery opens over the dialog, which stays; the Transparent photos are shown as such.
    port(page,'gallery').click();window=page.locator(GALLERY);window.wait_for(state='visible',timeout=30000);poll("()=>document.querySelectorAll('[data-browser-options=picture-gallery] [data-gallery-alpha] canvas').length>=1",timeout=60)
    assert page.locator(photo.DIALOG).count()==1 and window.locator('[data-gallery-cell]').count()==len(files),(window.locator('[data-gallery-cell]').count(),len(files))
    page.screenshot(path=str(out/'gallery-over-dialog.png'));close_gallery(page);assert page.locator(photo.DIALOG).is_visible();page.locator(photo.DIALOG).screenshot(path=str(out/'dialog-final.png'));close_dialog(page);record('gallery-button')
    # Toyz unticked: with background the photo is the room without its toys; without background no toy is gathered.
    photo.wait_ticks(page,poll,10);room=native(page,ROOM,48);e['room']=room;inview=[t for t in room['toys']if t['inView']]
    assert room['sameSize'] and room['nowhere']==0 and inview and all(t['differ']>0 for t in inview) and room['onToys']>20*room['onOthers'],room
    gathered=native(page,GATHER);e['gathered']=gathered;toy=lambda n:n.lower().endswith('.toy')
    assert any(toy(n)for n in gathered['all'])and not any(toy(n)for n in gathered['bare'])and gathered['bare']==[n for n in gathered['all']if not toy(n)]and gathered['bare'],gathered
    assert gathered['mask']and 0<gathered['mask']['clear']<gathered['mask']['pixels'],gathered
    # A real photo with Background ticked and Toyz unticked is kept and shown (the room around the pet, no toy asked).
    dib=take(page,poll);own=photo.control(page,0x41f)
    if own.get_attribute('aria-checked')!='true':own.click()
    before=kept(page);photo.control(page,0x41c).click();wait_native(page,"(R,C,G,name)=>typeof R.owners.world.browserPhotoKept==='string'&&R.owners.world.browserPhotoKept!==name",before)
    name=kept(page);dib=bytes(native(page,DIB));w,h,rgb=pixels(dib);assert len(set(rgb[i:i+3]for i in range(0,len(rgb),3)))>50,'a blank picture';files=stored_photos(page,[*files,before,name]);check_png(page,files[name],dib)
    page.wait_for_timeout(300);page.locator(photo.DIALOG).screenshot(path=str(out/'dialog-room-without-toys.png'));own.click();port(page,'toys').locator('input').check();poll(f"()=>localStorage.getItem('{TOYS_KEY}')==='true'",timeout=15);close_dialog(page);record('toys')
    # The camera button has no tab and no menu; the secondary button on it, and Alt with the primary button, open the
    # Picture Gallery and take no photo. The primary button takes a photo and opens the dialog.
    e['camera']=bare_camera(page);zone=page.locator(ZONE);near(page,zone,out/'case-camera-desktop.png')
    zone.click(button='right');close_gallery(page);zone.click(modifiers=['Alt']);close_gallery(page)
    photo.wait_ticks(page,poll,10);assert page.locator(photo.DIALOG).count()==0 and stored_photos(page,files)==files,'an alternate press took a photo'
    page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click();page.locator('[data-port-command="sound-options"]').wait_for(state='visible',timeout=30000)
    assert page.locator('[data-port-command="photo-options"]').count()==0,'the Photo Options row is gone';page.keyboard.press('Escape');poll("()=>document.querySelector('[data-port-command=\"sound-options\"]')===null",timeout=15)
    zone.click();page.locator(photo.DIALOG).wait_for(state='visible',timeout=60000);assert page.locator(GALLERY).count()==0;name=kept(page);close_dialog(page);files=stored_photos(page,[*files,name]);record('camera-gallery')
    # General Options: no Camera Options; OK and Cancel keep the game's background value.
    background=native(page,SHELL,[0x3e5,None]);e['general']=general_options(page,out/'general-options.png');general_close(page,1);assert native(page,SHELL,[0x3e5,None])==background
    general_options(page,None);general_close(page,2);assert native(page,SHELL,[0x3e5,None])==background;assert not errors,errors;record('general')
    assert given==[],('the dialog hands nothing to the computer',given)
    # The shared Close asserts empty heaps; this profile may keep the original Postcards leaks (postcard_leaks).
    try:close_observed(page,poll,lambda c:None)
    except AssertionError:pass
    shut=page.evaluate('entryModule.applicationSession.snapshot()');assert shut['phase']=='closed',shut;e['freshCloseRaw']=shut['application'];closed('freshClose',postcard_leaks(shut['application'],len(first)));page.close();page=None;poll=None
    page,errors,poll,tick=start(context);assert page.evaluate(STORED)=='png' and native(page,FORMAT)=='png' and native(page,OPTIONS)=={'toys':True,'transparent':False}
    assert page.evaluate(f"()=>[localStorage.getItem('{TOYS_KEY}'),localStorage.getItem('{CLEAR_KEY}')]")==['true','false']
    for name,data in files.items():assert bytes(native(page,photo.FILE,name))==data,name
    assert stored_photos(page,files)==files and not errors,errors;e['kept']=sorted(files);record('reloaded')
    close_observed(page,poll,lambda c:closed('reloadClose',c));page.close();page=None;poll=None
    # Stored-BMP profile on a phone: the stored picture and choice are unchanged, and Toyz unticked before the start is the game's.
    context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,accept_downloads=True);contexts.append(context)
    seeded=photo.picture_bytes(6,4,(10,20,200));seed=context.new_page();seed.goto(origin+'/api/runtime-config');seed.evaluate(SEED,{'bytes':list(seeded),'key':KEY});seed.evaluate(f"()=>localStorage.setItem('{TOYS_KEY}','false')");seed.close()
    page,errors,poll,tick=start(context);assert page.evaluate(STORED)=='bmp' and native(page,FORMAT)=='bmp' and bytes(native(page,photo.FILE,'petz0.bmp'))==seeded and native(page,OPTIONS)=={'toys':False,'transparent':False}
    record('phone-adopted',named=adopt(page,poll,tick,'Flash'))
    dib=take(page,poll);field=select(page);assert field.input_value()=='bmp' and kept(page)=='petz1.bmp'
    page.wait_for_timeout(500);metrics=field.evaluate("e=>{const r=e.getBoundingClientRect();return{width:r.width,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom,font:getComputedStyle(e).fontSize};}")
    e['phoneSelect']=metrics;page.screenshot(path=str(out/'dialog-phone.png'))
    assert metrics['height']>=44 and metrics['font']=='16px' and metrics['left']>=0 and metrics['right']<=390 and metrics['bottom']<=844,metrics
    targets={str(id):photo.control(page,id).bounding_box()for id in(0x41c,0x41f)};targets.update({n:port(page,n).bounding_box()for n in('toys','transparent','gallery')});e['phoneTargets']=targets
    for id,box in targets.items():assert box and box['height']>=44 and box['x']>=0 and box['x']+box['width']<=390,(id,box)
    assert not any(photo.control(page,id).is_visible()for id in(1,2,0x41b)) and boxes(page)['toys'][1]is False and boxes(page)['transparent'][2]is True
    files=stored_photos(page,['petz0.bmp','petz1.bmp']);phone=files['petz1.bmp'];assert phone[:2]==b'BM' and phone[14:]==dib and files['petz0.bmp']==seeded;close_dialog(page,tap=True)
    # No tab; a finger held on the camera button opens the Picture Gallery and takes no photo, though the press had reached the game.
    page.wait_for_timeout(500);e['phoneCamera']=bare_camera(page);zone=page.locator(ZONE);cdp=context.new_cdp_session(page);page.screenshot(path=str(out/'case-camera-phone.png'))
    hold(page,cdp,zone);page.locator(GALLERY).wait_for(state='visible',timeout=30000);page.screenshot(path=str(out/'gallery-from-camera-phone.png'))
    photo.wait_ticks(page,poll,10);assert page.locator(photo.DIALOG).count()==0 and stored_photos(page,files)==files,'the held finger took a photo'
    close_gallery(page,tap=True)
    # A tap on the camera is the camera's: the photo is kept and the dialog opens; its Gallery button opens the gallery over it.
    zone.tap();page.locator(photo.DIALOG).wait_for(state='visible',timeout=60000);assert kept(page)=='petz2.bmp';files=stored_photos(page,[*files,'petz2.bmp'])
    port(page,'gallery').tap();page.locator(GALLERY).wait_for(state='visible',timeout=30000);page.wait_for_timeout(500);page.screenshot(path=str(out/'gallery-over-dialog-phone.png'));close_gallery(page,tap=True);assert page.locator(photo.DIALOG).is_visible();close_dialog(page,tap=True)
    e['phoneGeneral']=general_options(page,out/'general-options-phone.png');general_close(page,2)
    assert stored_photos(page,files)==files and page.evaluate(STORED)=='bmp'
    with zipfile.ZipFile(io.BytesIO(bytes(page.evaluate(BACKUP))))as archive:
     members=sorted(n for n in archive.namelist()if n.startswith('Photos/'));assert members==sorted('Photos/'+n for n in files),members
     for name,data in files.items():assert archive.read('Photos/'+name)==data,name
    assert not errors,errors;record('phone-saved',backup=members)
    close_observed(page,poll,lambda c:closed('phoneClose',c));record('passed',status='passed')
   except BaseException as exc:
    if page and not page.is_closed():
     try:e['failureRuntime']=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?.stack??s.error?.message??null,tick:s.application?.tick};}")
     except BaseException as secondary:e['failureReadError']=repr(secondary)
    record('failed',status='failed',error=repr(exc),traceback=traceback.format_exc())
    if page and not page.is_closed():
     try:page.screenshot(path=str(out/'failure.png'))
     except BaseException as other:cleanup.append(repr(other))
     if poll:
      try:close_observed(page,poll,lambda c:closed('failureClose',c))
      except BaseException as other:cleanup.append(repr(other))
    raise
   finally:
    for obj in[*contexts,browser]:
     if obj:
      try:obj.close()
      except BaseException as exc:cleanup.append(repr(exc))
 finally:
  if server:
   for fn in[server.shutdown,server.server_close]:
    try:fn()
    except BaseException as exc:cleanup.append(repr(exc))
  record('cleanup',cleanupErrors=cleanup)
 assert not cleanup,cleanup

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['worker','main'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:return child(a)
 assert not a.out.exists(),'Fresh output required';a.out.mkdir(parents=True);start=time.monotonic();timed=False
 with (a.out/'run.log').open('w',encoding='utf8') as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':proc.pid}),flush=True)
  try:code=proc.wait(timeout=600)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-start};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
