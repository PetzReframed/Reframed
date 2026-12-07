"""Real picture-frame Case acquisition, wall mounting, floor placement, refresh and Close.

Only the isolated resource inventory is extended. No actors, native flags,
traits, timers or RNG results are injected. Empty roster avoids
pet interference; this checks player toy use, not autonomous pet behavior.

Build once with ``python -m tests.petz.prepare_native_picture_frame_candidate``.
Run this module with ``--runtime main`` or ``--runtime worker``. Both modes
use a new temporary browser profile and a separate ephemeral HTTP server.
"""
import argparse,hashlib,json,struct,threading,time,zlib
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.prepare_native_picture_frame_candidate import served
ROOT=Path(__file__).parents[2]

from tests.petz.check_browser_native_flower_seeds import NAV,CASE_STATE
from tests.petz.check_browser_native_picture_selection import picture,STORED,ENCODE_JXL
from tests.petz.check_browser_native_photo_formats import jxl_header
STATE=r"""async (R,C,G)=>{const{isNativePictureFrameTable}=await import('/petz/native-family-room-picture-frame.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,area=w.global66a820,region=h.bytes(area.field668,3*52,52),rv=new DataView(region.buffer,region.byteOffset,52),rows=h.readPointer(area.field668,3*52),count=rv.getInt32(4,true),rects=[];for(let i=0;i<count;i++){const bytes=h.bytes(rows,i*16,16),d=new DataView(bytes.buffer,bytes.byteOffset,16);rects.push([0,4,8,12].map(o=>d.getInt32(o,true)));}return{tick:sh.field368,roster:w.global66aa04,wall:{rects,modifier:tok(h.readPointer(area.field668,3*52+44))},transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&isNativePictureFrameTable(a.execution.field0)).map(a=>{const s=a.execution;return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],face:[s.field3c68,s.field3c6c,s.field3c70,s.field3c74],inArea:tok(s.field3b64)===tok(area),held:tok(s.field3c38)===tok(w.global66a338),physical:s.flag3669,depth:s.field3b6c,speed:new DataView(h.bytes(a,0x3bd0,8).buffer,h.bytes(a,0x3bd0,8).byteOffset,8).getFloat64(0,true),file:String.fromCharCode(...h.bytes(a,0x3c78,260)).split('\0')[0],frame:s.field3c24?.field112,group:String.fromCharCode(...s.field3c24.field10).split('\0')[0],head:s.field4020.field0.rva};})};}"""
NAMES=['Blue Picture Frame','Brown Picture Frame','Green Picture Frame','Red Picture Frame']

PHOTO=r"""async(R,C,G,name)=>{const{world:w,heap:h,manager:m}=R.owners,a=m.actors.slice(0,m.actorCount).find(a=>a&&a.execution.field0?.module?.container==='Toyz/'+name+'.toy'&&h.token(a.execution.field3b64)===h.token(w.global66a820));if(!a)throw Error('Frame absent');const s=a.execution,b=s.field3d7c,d=b.field11c,pixels=d.fieldc?new Uint8Array(d.fieldc):new Uint8Array();return{file:String.fromCharCode(...h.bytes(a,0x3c78,260)).split('\0')[0],type:b.fieldc,width:d.field4,height:d.field0,depth:d.field8,pixels:pixels.length?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels)),x=>x.toString(16).padStart(2,'0')).join(''):null,modal:w.getShlGlobals().field550};}"""

from tests.petz.native_manual_close import request_close

ENCODE="""async bytes=>{const {encodePhotoPng}=await import('/shared/browser-photo-encoding.js');return [...encodePhotoPng(Uint8Array.from(bytes))];}"""
UNREADABLE='This file is not a BMP, PNG or JPEG XL picture the game can use.'
def png_file(width,height,interlace=0):
 chunk=lambda kind,data:struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data))
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,8,2,0,0,interlace))+chunk(b'IDAT',zlib.compress(b''))+chunk(b'IEND',b'')

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real Case, wall/floor input and abrupt refresh; no native state or RNG writes'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  print(json.dumps({'stage':'frame-started','runtime':runtime,'tick':tick()}),flush=True)
  state=lambda:native(page,STATE)
  def wait(n):
   poll("t=>entryModule.applicationSession.snapshot().application.tick>=t||!!document.querySelector('[role=alertdialog]')",tick()+n,timeout=180)
   alert=page.get_by_role('alertdialog')
   if alert.count():raise AssertionError({'unexpectedNativeDialog':alert.inner_text(),'snapshot':page.evaluate(SNAPSHOT)})
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def toy(name):
   rows=[r for r in state()['toys']if r['inArea']and r['module']==f'Toyz/{name}.toy'];assert len(rows)==1,state();return rows[0]
  def pickup(name):
   l,t,r,b=toy(name)['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy(name)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy(name)})
  def acquire(name):
   filename=name+'.toy';row=native(page,CASE_ROW,filename)
   for _ in range(3):
    if row:break
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     move(nav['start']+(nav['end']-nav['start'])*target/nav['max'],centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   assert row,{'case':native(page,NAV,filename)}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert toy(name)['held']
  def mount(name,which):
   walls=state()['wall'];assert not walls['modifier'],walls
   if not toy(name)['held']:pickup(name)
   # Read the actual held rectangle after real cursor motion: frame hold points
   # are near the top, so cursor coordinates are not the rectangle center.
   move(500,200);wait(12);held=toy(name);l,t,r,b=held['rect'];dx,dy=500-l,200-t;width,height=r-l,b-t
   points=[]
   for left,top,right,bottom in sorted(walls['rects'],key=lambda v:(v[2]-v[0])*(v[3]-v[1]),reverse=True):
    sparex=right-left-width;sparey=bottom-top-height-7
    if sparex<4 or sparey<4:continue
    for fy in [.5,.25,.75]:
     for fx in ([.2,.8,.5]if which%2==0 else[.8,.2,.5]):points.append((left+sparex*fx+dx,top+sparey*fy+dy))
   points=[(380,20),(680,20),(160,20)]+points
   for x,y in points:
    if not(0<x<1024 and 0<y<700):continue
    if not toy(name)['held']:pickup(name)
    move(x,y);wait(12);print(json.dumps({'stage':'frame-before-release','runtime':runtime,'name':name,'point':[x,y],'held':toy(name)}),flush=True);page.mouse.up();wait(20)
    row=toy(name)
    if row['physical']==0 and row['depth']==-50000:
     assert not row['held'];assert row['group']in['MountedA','HangingA'];return row
   raise AssertionError({'mount':toy(name),'walls':walls,'points':points})
  def floor(name,which):
   if not toy(name)['held']:pickup(name)
   move(440+which*170,550);wait(12);page.mouse.up();wait(40)
   row=toy(name);assert row['physical']==1 and row['depth']==0 and not row['held'],row
   return row
  def choose_picture(name):
   def open_picker():
    # The inherited Alpo Host invokes frame +194 on the secondary button;
    # the primary button instead grabs the frame. Do not wait native ticks
    # while the real picture dialog has suspended that input task.
    move(*centre(toy(name)['rect']));page.mouse.down(button='right')
    try:poll("()=>!!document.querySelector('dialog[open] input[type=file][accept*=bmp]')",timeout=30)
    finally:page.mouse.up(button='right')
    return page.get_by_role('dialog',name='Select a Picture',exact=True)
   baseline=native(page,PHOTO,name);dialog=open_picker();dialog.get_by_role('button',name='Cancel',exact=True).click();wait(3);assert native(page,PHOTO,name)['file']==baseline['file']
   data,digest=picture();dialog=open_picker();dialog.locator('input[type=file]').set_input_files({'name':'frame-test.bmp','mimeType':'image/bmp','buffer':data})
   poll("()=>{const d=document.querySelector('dialog[open]');return d&&[...d.querySelectorAll('button')].some(b=>b.textContent==='Use picture'&&!b.disabled);}")
   dialog.get_by_role('button',name='Use picture',exact=True).click();wait(5);selected=native(page,PHOTO,name)
   assert(selected['type'],selected['width'],selected['height'],selected['depth'],selected['pixels'])==(2,32,24,24,digest),selected
   # The row is written once the picture is packed (browser-picture-storage.js), a moment after the frame shows it.
   until=time.monotonic()+120
   while page.evaluate(STORED)!=[{'path':selected['file'],'size':len(data)}]:assert time.monotonic()<until,page.evaluate(STORED);page.wait_for_timeout(100)
   # PNG (port addition): unusable files are refused in the picker and the frame keeps its picture; the same
   # picture as the PNG the game saves for a photo (its photo encoder) is the same frame picture and stored file.
   png=bytes(page.evaluate(ENCODE,list(data[14:])));result['png']={'size':len(png),'refused':[]}
   for file,bad,message in[('notes.png',b'not a picture '*8,UNREADABLE),('frame.bmp',png,UNREADABLE),('cut.png',png[:len(png)//2],UNREADABLE),('lace.png',png_file(4,4,1),UNREADABLE),('huge.png',png_file(5000,1),'Choose a picture up to 4096 pixels on each side and 4 megapixels.')]:
    dialog=open_picker();dialog.locator('input[type=file]').set_input_files({'name':file,'mimeType':'application/octet-stream','buffer':bad});dialog.get_by_role('status').get_by_text(message,exact=True).wait_for(timeout=30000)
    assert dialog.get_by_role('button',name='Use picture',exact=True).is_disabled();dialog.get_by_role('button',name='Cancel',exact=True).click();wait(3);assert native(page,PHOTO,name)==selected;result['png']['refused'].append(file)
   # JPEG XL (port addition): decoded in the page's codec worker; unusable files are refused the same way, and the same
   # picture as a lossless .jxl (its colours come back exactly) is the same frame picture and stored file.
   jxl=bytes(page.evaluate(ENCODE_JXL,list(data[14:])));result['jxl']={'size':len(jxl),'refused':[]}
   for file,bad,message in[('cut.jxl',jxl[:len(jxl)//2],UNREADABLE),('frame.png',jxl,UNREADABLE),('huge.jxl',jxl_header(5000,1),'Choose a picture up to 4096 pixels on each side and 4 megapixels.'),('anim.jxl',jxl_header(4,4,animated=True),'Choose a still PNG or JPEG XL picture, not an animated one.')]:
    dialog=open_picker();dialog.locator('input[type=file]').set_input_files({'name':file,'mimeType':'application/octet-stream','buffer':bad});dialog.get_by_role('status').get_by_text(message,exact=True).wait_for(timeout=30000)
    assert dialog.get_by_role('button',name='Use picture',exact=True).is_disabled();dialog.get_by_role('button',name='Cancel',exact=True).click();wait(3);assert native(page,PHOTO,name)==selected;result['jxl']['refused'].append(file)
   dialog=open_picker();dialog.locator('input[type=file]').set_input_files({'name':'frame-test.jxl','mimeType':'image/jxl','buffer':jxl})
   poll("()=>{const d=document.querySelector('dialog[open]');return d&&[...d.querySelectorAll('button')].some(b=>b.textContent==='Use picture'&&!b.disabled);}")
   dialog.get_by_role('button',name='Use picture',exact=True).click();wait(5);again=native(page,PHOTO,name);assert again==selected,{'jxl':again,'bmp':selected}
   dialog=open_picker();dialog.locator('input[type=file]').set_input_files({'name':'frame-test.png','mimeType':'image/png','buffer':png})
   poll("()=>{const d=document.querySelector('dialog[open]');return d&&[...d.querySelectorAll('button')].some(b=>b.textContent==='Use picture'&&!b.disabled);}")
   dialog.get_by_role('button',name='Use picture',exact=True).click();wait(5);again=native(page,PHOTO,name);assert again==selected,{'png':again,'bmp':selected}
   assert page.evaluate(STORED)==[{'path':selected['file'],'size':len(data)}];(ROOT/'local/photo-format-camera').mkdir(parents=True,exist_ok=True);page.screenshot(path=str(ROOT/f'local/photo-format-camera/frame-png-{runtime}.png'))
   return selected
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  if panel.locator('[data-cheat-tab="toys"]').count():panel.locator('[data-cheat-tab="toys"]').click() # the panel's Toys tab, where it has tabs
  panel.get_by_role('button',name='Unlock Supported Toys',exact=True).click();poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  assert state()['roster']==0
  before={}
  for i,name in enumerate(NAMES):
   acquire(name);mounted=mount(name,i);assert mounted['head']==0x2448,mounted
   print(json.dumps({'stage':'frame-mounted','runtime':runtime,'name':name,'toy':mounted}),flush=True)
   before[name]=floor(name,i)
  # Keep wall slots free while each variant demonstrates mounting. The existing
  # Yellow frame and Cuckoo Clock are legitimate native overlap obstacles.
  for i in [0,2]:before[NAMES[i]]=mount(NAMES[i],i)
  result['picture']=choose_picture(NAMES[0]);before[NAMES[0]]=toy(NAMES[0])
  result['before']=before
  print(json.dumps({'stage':'frames-before-refresh','runtime':runtime,'tick':tick(),'toys':before}),flush=True)
  page.screenshot(path=str(ROOT/f'local/picture-frames-{runtime}-placed.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  result['restored']={}
  assert native(page,PHOTO,NAMES[0])['pixels']==result['picture']['pixels']
  print(json.dumps({'stage':'frames-after-refresh','runtime':runtime,'tick':tick(),'toys':state()['toys']}),flush=True)
  for i,name in enumerate(NAMES):
   row=toy(name);old=before[name];assert row['id']==old['id']and row['module']==old['module'];assert row['rect']==old['rect'],{'restored':row,'before':old};assert not row['held'];assert row['physical']==old['physical']and row['depth']==old['depth'],{'restored':row,'before':old};assert row['file']==old['file'];result['restored'][name]=row
   pickup(name);floor(name,i)if i%2==0 else mount(name,i)
  request_close(page);until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'picture-frames-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'frame-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/picture-frames-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 bundle,overlays=served();base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=bundle)
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   if self.path in overlays:self.send_data(200,overlays[self.path],'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  origin=f'http://127.0.0.1:{server.server_port}'
  with urlopen(origin+'/api/native-application/manifest.json')as r:assert json.load(r)==json.loads((bundle/'manifest.json').read_text())
  for path,data in overlays.items():
   with urlopen(origin+path)as r:assert r.read()==data,path
  print(json.dumps({'stage':'picture-frame-candidate-provenance','manifestSha256':hashlib.sha256((bundle/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
