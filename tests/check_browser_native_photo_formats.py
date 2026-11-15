"""Petz Photo picture formats, the PNG picture readers and the camera options tab (port additions), on the production page.

Own server on a free port with PETZ_SKIP_PREGAME: the game starts in the Adoption Center and each
browser profile makes its own pet there (Pick A Pet, Adopt Now, the naming dialogs), which arrives in
the Family Room. The original Space camera shortcut (403590, DlgGlobals +29, DoPhotoDialog 418900)
opens the Petz Photo dialog 135.
- Fresh profile (1200 by 900): nothing is stored, the dialog's Format select shows PNG and Save writes
  C:\\Petz\\PetzPix\\petz0.png: the download, the mounted file and the browser's photo store hold the
  same bytes, a PNG whose IHDR size is the photo DIB's and which the browser decodes to the DIB's exact
  pixels. Showing the default stores nothing. Postcards' Browse For Picture refuses unusable files
  (not a picture, a PNG named .bmp, a cut-off, damaged interlaced, animated or oversized PNG) with the picker's
  message; then petz0.png and the same photo as the BMP the game writes give byte-identical background
  and postcard blocks, and the converted BMP is kept as Uploads/petz0.bmp. Format BMP in the dialog
  stores the choice at once; the next Save writes petz0.bmp (the original header and the DIB). Format
  GIF with Auto Save Photos checked: Save writes petz0.gif and the next camera press saves petz1.gif
  with no dialog. With Auto Save on, the Case's camera options tab opens its menu (Photo Options...,
  Picture Gallery...), whose Photo Options... opens the dialog instead (its Auto Save box checked and
  without the General Options note); unchecking it and Save stores Auto Save off, the tab stays (the
  camera's menu) and the camera opens the dialog again. General Options shows no Camera Options group,
  Auto Save or background box, and OK keeps the game's Auto Save and background values even when they
  changed while it was open; Cancel changes nothing. After a reload the stored choice is GIF and all
  files are back.
- Stored-BMP profile (390 by 844, touch): a stored BMP choice and PetzPix\\petz0.bmp written before the
  game starts. The file is mounted unchanged, the dialog shows BMP, its Format select and buttons are
  44-pixel targets (the select with 16-pixel text), tapping Save writes petz1.bmp. Auto Save turned on
  in the dialog shows the camera options tab as a target of at least 44 pixels; tapping it opens its
  menu, whose Photo Options... row (a 44-pixel target) opens the dialog, where Auto Save goes off again.
  General Options at phone size has no camera boxes. The player
  backup ZIP holds every stored photo with its exact bytes.
Screenshots of the dialog, the tab, the postcard and General Options at both sizes are written to --out.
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


def save(page,name,tap=False):
 """Save in the dialog: the download and the mounted PetzPix file hold the same bytes."""
 with page.expect_download(timeout=60000)as info:
  if tap:photo.control(page,1).tap()
  else:photo.control(page,1).click()
 data=Path(info.value.path()).read_bytes();assert info.value.suggested_filename==name,info.value.suggested_filename
 page.locator(photo.DIALOG).wait_for(state='detached',timeout=60000);assert bytes(native(page,photo.FILE,name))==data;return data


# Postcards' Browse For Picture (port addition: PNG too). A movable block's bytes and its handle's token.
BLOCK=r"""(R,C,G,name)=>{const{world,heap}=R.owners,h=world[name];if(!h)return null;const p=world.globalLock(h);try{return{token:heap.token(h),bytes:[...heap.bytes(p,0,world.globalSize(h))]};}finally{world.globalUnlock(h);}}"""
CONVERT=r"""async bytes=>{const {browserPngToBmp}=await import('/browser-picture-png.js');return [...browserPngToBmp(Uint8Array.from(bytes))];}"""
UPLOADED=r"""async name=>{const {openBrowserNativeUploadStorage}=await import('/browser-native-upload-storage.js'),s=await openBrowserNativeUploadStorage();try{const f=(await s.loadFiles()).find(f=>f.name===name);return f?[...f.bytes]:null;}finally{s.close();}}"""
UNREADABLE='This file is not a BMP or PNG picture the game can use.'
def png_file(width,height,depth,color,interlace=0,extra=b'',rows=None):
 chunk=lambda kind,data:struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data))
 rows=rows if rows is not None else b''.join(b'\0'+bytes(width*3)for _ in range(height))
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,depth,color,0,0,interlace))+extra+chunk(b'IDAT',zlib.compress(rows))+chunk(b'IEND',b'')
def browse(page,name,data,refused=None):
 """Browse For Picture with one file: refused shows the picker's message and leaves the background; else the new background block."""
 before=native(page,BLOCK,'global659768');page.locator(photo.POSTCARD+' [data-native-control-id="1304"]').click()
 picker=page.locator('[data-native-open-file="true"]');picker.wait_for(state='visible',timeout=60000);field=picker.locator('input[type=file]')
 assert field.get_attribute('accept')=='.bmp,.png,image/bmp,image/png',field.get_attribute('accept')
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
 """The photo dialog's Postcards: the saved PNG and the same photo as the BMP the game writes give the same background and postcard."""
 photo.control(page,0x4f3).click();page.locator(photo.POSTCARD).wait_for(state='visible',timeout=60000)
 header=b'BM'+struct.pack('<I',14+len(dib))+bytes(4)+struct.pack('<I',54)
 for name,data,message in[('notes.png',b'not a picture at all',UNREADABLE),('photo.bmp',png,UNREADABLE),('cut.png',png[:len(png)//2],UNREADABLE),('lace.png',png_file(4,4,8,2,1),UNREADABLE),
  ('anim.png',png_file(2,2,8,2,extra=struct.pack('>I',8)+b'acTL'+bytes([0,0,0,2,0,0,0,0])+struct.pack('>I',zlib.crc32(b'acTL'+bytes([0,0,0,2,0,0,0,0])))),'Choose a still PNG picture, not an animated one.'),
  ('huge.png',png_file(5000,1,8,2,rows=b''),'Choose a picture up to 4096 pixels on each side and 4 megapixels.')]:browse(page,name,data,message)
 from_png=browse(page,'petz0.png',png);card_png=bytes(native(page,BLOCK,'global659760')['bytes']);page.locator(photo.POSTCARD).screenshot(path=str(out/'postcard-png.png'))
 kept=page.evaluate(UPLOADED,'petz0.bmp');assert kept is not None and bytes(kept)==bytes(page.evaluate(CONVERT,list(png))),'the converted BMP is kept as Uploads/petz0.bmp'
 from_bmp=browse(page,'same.bmp',header+dib);card_bmp=bytes(native(page,BLOCK,'global659760')['bytes'])
 assert from_png==from_bmp and card_png==card_bmp,'PNG and BMP of the same photo differ in the postcard'
 page.locator(photo.POSTCARD+' [data-native-control-id="3"]').click();page.locator(photo.POSTCARD).wait_for(state='detached',timeout=60000)
 page.locator(photo.DIALOG).wait_for(state='visible',timeout=60000);photo.control(page,2).click();page.locator(photo.DIALOG).wait_for(state='detached',timeout=60000)
 return{'background':len(from_png),'postcard':hashlib.sha256(card_png).hexdigest(),'kept':len(kept)}


# The camera options tab on the Case (browser-camera-options.js) and the Shell option bytes (+3e4 Auto Save, +3e5 background).
TAB='[data-camera-options-button]'
MENU='[data-camera-menu-row]'  # the tab's menu (Photo Options..., Picture Gallery...)
SHELL=r"""(R,C,G,[offset,value])=>{const s=R.owners.world.getShlGlobals(),b=R.owners.heap.bytes(s,offset,1);if(value!==null)b[0]=value;return b[0];}"""
def near(page,tab,path):
 b=tab.bounding_box();page.screenshot(path=str(path),clip={'x':max(0,b['x']-70),'y':max(0,b['y']-30),'width':260,'height':170})
def general_options(page,path):
 """General Options without the Camera Options group or its two boxes."""
 open_general(page);general=page.locator('[data-native-dialog-id="128"]')
 seen={'format':general.get_by_role('combobox',name='Format').count(),'extension':general.locator('[data-port-photo-format]').count(),'cameraGroup':general.get_by_text('Camera Options',exact=True).locator('visible=true').count(),'autoSave':general.locator('[data-native-control-id="1018"]').is_visible(),'background':general.locator('[data-native-control-id="1026"]').is_visible(),'startup':general.get_by_text('Startup',exact=True).first.is_visible()}
 assert seen=={'format':0,'extension':0,'cameraGroup':0,'autoSave':False,'background':False,'startup':True},seen
 if path:page.wait_for_timeout(300);page.screenshot(path=str(path))
 return seen
def general_close(page,id):
 general=page.locator('[data-native-dialog-id="128"]');general.locator(f'[data-native-control-id="{id}"]').click();general.wait_for(state='detached',timeout=60000)


def postcard_leaks(c,picture):
 """The original Postcards dialog never frees its bitmap 233 (659420) or a browsed picture (659768; a second Browse
 overwrites the first), and each browsed picture stays locked twice. This profile browses twice: exactly those
 blocks may remain at Close; everything else must be released. Both browsed pictures are the photo (`picture` bytes as a DIB, a size that follows the pet's pose); bitmap 233 is the rest."""
 heap,gdi=c['heap'],c['graphics'];assert heap['heapAllocations']<=1 and heap['globalAllocations']<=2 and heap['globalLocks']<=4 and heap['allocatedBytes']<=2*picture+8192,(heap,picture)
 assert gdi['ownedBitmaps']<=1 and gdi['ownedBytes']<=8192,gdi
 return{**c,'heap':{k:0 for k in heap},'graphics':{k:0 for k in gdi}}
def check_png(page,data,dib):
 w,h,rgb=pixels(dib)
 assert data[:8]==b'\x89PNG\r\n\x1a\n' and data[12:16]==b'IHDR',data[:16]
 assert(int.from_bytes(data[16:20],'big'),int.from_bytes(data[20:24],'big'))==(w,h)
 decoded=page.evaluate(DECODE,{'bytes':list(data),'expected':list(rgb)});assert(decoded['width'],decoded['height'])==(w,h)and decoded['opaque']and decoded['mse']==0,decoded
 return{'width':w,'height':h,**decoded}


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
    # Fresh profile: PNG by default, then BMP chosen in the dialog.
    context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True);contexts.append(context)
    page,errors,poll,tick=start(context);assert page.evaluate(STORED)is None and native(page,FORMAT)=='png'
    record('adopted',named=adopt(page,poll,tick,'Shutter'))
    dib=take(page,poll);assert select(page).input_value()=='png' and select(page).is_enabled();page.locator(photo.DIALOG).screenshot(path=str(out/'dialog-desktop.png'))
    png=save(page,'petz0.png');e['png']={'size':len(png),'sha256':hashlib.sha256(png).hexdigest(),**check_png(page,png,dib)};(out/'petz0.png').write_bytes(png)
    assert stored_photos(page,['petz0.png'])=={'petz0.png':png} and page.evaluate(STORED)is None,'the default was stored';record('saved-png')
    first=dib;take(page,poll);e['postcard']=postcard(page,png,first,out);record('postcard-png')
    dib=take(page,poll);select(page).select_option('bmp')
    poll(f"()=>localStorage.getItem('{KEY}')==='bmp'",timeout=15);assert native(page,FORMAT)=='bmp' and select(page).input_value()=='bmp'
    page.locator(photo.DIALOG).screenshot(path=str(out/'dialog-desktop-bmp.png'))
    bmp=save(page,'petz0.bmp');assert bmp[:2]==b'BM' and bmp[14:]==dib and int.from_bytes(bmp[2:6],'little')==len(bmp),bmp[:14];(out/'petz0.bmp').write_bytes(bmp)
    e['bmp']={'size':len(bmp),'sha256':hashlib.sha256(bmp).hexdigest()};files={'petz0.png':png,'petz0.bmp':bmp};assert stored_photos(page,files)==files;record('saved-bmp')
    # GIF with Auto Save Photos checked: Save writes petz0.gif, then the camera saves petz1.gif with no dialog.
    dib=take(page,poll);select(page).select_option('gif');poll(f"()=>localStorage.getItem('{KEY}')==='gif'",timeout=15);photo.control(page,0x41b).click()
    gif=save(page,'petz0.gif');w,h,rgb=pixels(dib);decoded=page.evaluate(DECODE,{'bytes':list(gif),'expected':list(rgb)});assert gif[:6]==b'GIF89a' and(decoded['width'],decoded['height'])==(w,h)and decoded['mse']<1200,decoded
    with page.expect_download(timeout=60000)as info:
     client=page.locator('[data-native-window-class] > [tabindex="0"]:visible');client.focus();wait_native(page,"R=>R.owners.world.getForegroundWindow()===R.owners.world.getShlGlobals().field540");page.keyboard.down('Space');photo.wait_ticks(page,poll,2);page.keyboard.up('Space')
    auto=Path(info.value.path()).read_bytes();assert info.value.suggested_filename=='petz1.gif' and auto[:6]==b'GIF89a' and page.locator(photo.DIALOG).count()==0 and bytes(native(page,photo.FILE,'petz1.gif'))==auto
    e['gif']={'manual':decoded,'auto':len(auto)};files.update({'petz0.gif':gif,'petz1.gif':auto});assert stored_photos(page,files)==files;record('saved-gif')
    # Auto Save is on: the Case's camera options tab opens its menu, whose Photo Options... opens the Petz Photo dialog
    # instead of auto-saving.
    tab=page.locator(TAB);tab.wait_for(state='visible',timeout=30000);near(page,tab,out/'case-tab-desktop.png')
    tab.click();rows=page.locator(MENU);rows.first.wait_for(timeout=30000);assert rows.all_inner_texts()==['Photo Options...','Picture Gallery...'],rows.all_inner_texts()
    rows.first.click();page.locator(photo.DIALOG).wait_for(state='visible',timeout=60000);box=photo.control(page,0x41b)
    assert box.get_attribute('aria-checked')=='true' and 'General Options' not in box.inner_text(),box.inner_text();page.wait_for_timeout(800);page.locator(photo.DIALOG).screenshot(path=str(out/'dialog-from-tab.png'))
    box.click();extra=save(page,'petz2.gif');files['petz2.gif']=extra;assert native(page,SHELL,[0x3e4,None])==0;page.wait_for_timeout(500);assert tab.is_visible() #the camera's menu stays
    take(page,poll);photo.control(page,2).click();page.locator(photo.DIALOG).wait_for(state='detached',timeout=60000);assert stored_photos(page,files)==files;record('camera-options-tab')
    # General Options: no Camera Options; OK keeps the game's Auto Save and background values, which the hidden boxes do not write back.
    background=native(page,SHELL,[0x3e5,None]);e['general']=general_options(page,out/'general-options.png')
    native(page,SHELL,[0x3e4,1]);general_close(page,1);assert native(page,SHELL,[0x3e4,None])==1 and native(page,SHELL,[0x3e5,None])==background
    native(page,SHELL,[0x3e4,0]);general_options(page,None);general_close(page,1);assert native(page,SHELL,[0x3e4,None])==0 and native(page,SHELL,[0x3e5,None])==background
    general_options(page,None);general_close(page,2);assert native(page,SHELL,[0x3e4,None])==0 and native(page,SHELL,[0x3e5,None])==background;assert not errors,errors;record('general')
    # The shared Close asserts empty heaps; this profile may keep the original Postcards leaks (postcard_leaks).
    try:close_observed(page,poll,lambda c:None)
    except AssertionError:pass
    shut=page.evaluate('entryModule.applicationSession.snapshot()');assert shut['phase']=='closed',shut;e['freshCloseRaw']=shut['application'];closed('freshClose',postcard_leaks(shut['application'],len(first)));page.close();page=None;poll=None
    page,errors,poll,tick=start(context);assert page.evaluate(STORED)=='gif' and native(page,FORMAT)=='gif'
    for name,data in files.items():assert bytes(native(page,photo.FILE,name))==data,name
    assert stored_photos(page,files)==files and not errors,errors;record('reloaded')
    close_observed(page,poll,lambda c:closed('reloadClose',c));page.close();page=None;poll=None
    # Stored-BMP profile on a phone: the stored picture and choice are unchanged.
    context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,accept_downloads=True);contexts.append(context)
    seeded=photo.picture_bytes(6,4,(10,20,200));seed=context.new_page();seed.goto(origin+'/api/runtime-config');seed.evaluate(SEED,{'bytes':list(seeded),'key':KEY});seed.close()
    page,errors,poll,tick=start(context);assert page.evaluate(STORED)=='bmp' and native(page,FORMAT)=='bmp' and bytes(native(page,photo.FILE,'petz0.bmp'))==seeded
    record('phone-adopted',named=adopt(page,poll,tick,'Flash'))
    dib=take(page,poll);field=select(page);assert field.input_value()=='bmp'
    page.wait_for_timeout(500);metrics=field.evaluate("e=>{const r=e.getBoundingClientRect();return{width:r.width,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom,font:getComputedStyle(e).fontSize};}")
    e['phoneSelect']=metrics;page.screenshot(path=str(out/'dialog-phone.png'))
    assert metrics['height']>=44 and metrics['font']=='16px' and metrics['left']>=0 and metrics['right']<=390 and metrics['bottom']<=844,metrics
    for id in(1,2,0x41c,0x41f,0x41b):
     box=photo.control(page,id).bounding_box();assert box and box['height']>=44 and box['x']>=0 and box['x']+box['width']<=390,(id,box)
    phone=save(page,'petz1.bmp',tap=True);assert phone[:2]==b'BM' and phone[14:]==dib;files={'petz0.bmp':seeded,'petz1.bmp':phone}
    # Auto Save on from the dialog, then the camera options tab: a 44-pixel target that opens the dialog; Auto Save off again.
    take(page,poll);photo.control(page,0x41b).tap();files['petz2.bmp']=save(page,'petz2.bmp',tap=True);assert native(page,SHELL,[0x3e4,None])==1
    tab=page.locator(TAB);tab.wait_for(state='visible',timeout=30000);page.wait_for_timeout(500);area=tab.bounding_box();e['phoneTab']=area;page.screenshot(path=str(out/'case-tab-phone.png'))
    assert area['width']>=44 and area['height']>=44 and area['x']>=0 and area['x']+area['width']<=390,area
    tab.tap();row=page.locator(MENU).first;row.wait_for(timeout=30000);e['phoneMenuRow']=row.bounding_box();assert e['phoneMenuRow']['height']>=44 and e['phoneMenuRow']['x']>=0 and e['phoneMenuRow']['x']+e['phoneMenuRow']['width']<=390,e['phoneMenuRow']
    row.tap();page.locator(photo.DIALOG).wait_for(state='visible',timeout=60000);photo.control(page,0x41b).tap();files['petz3.bmp']=save(page,'petz3.bmp',tap=True);assert native(page,SHELL,[0x3e4,None])==0;page.wait_for_timeout(500);assert tab.is_visible()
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
