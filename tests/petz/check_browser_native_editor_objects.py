"""Create, edit, save and reopen an above-horizon area in the original Editor
with real page input, in either browser runtime.

Uses the ordinary skip-pregame configuration and no native state, biology,
randomness or procedure overrides. From the Adoption Center's Go To the check
enters the Editor, uses the Goto menu to reach Areas Above Horizon (page 13)
and presses New Area: Sprite_Surface_Above 10003e20 places a five-point
rectangle with 10001c80 and shows it. The real mouse drags one corner
(Sprite_Outline RunClicks 100025a0); a right press inside the area queues its
popup (10015150, exe menu 205), which the Editor timer tracks; Hangable > Yes
and Gazeable > Yes set +3cc1 and +3cc0 (WM_COMMAND 0x4e6d/0x4e6f). On Define
Mousehole (page 17) New Mousehole (0x4df) builds Sprite_Mousehole_Outline
10004980: a 40x40 rectangle whose own Sprite_Lair joins the Area's +680 list;
a corner drag keeps it square and moves the Lair (100051c0). The playscene is saved (its +d18 row is 1000cf75: +3cc0,
+3cc1, StreamOut; +d00 rows are StreamOut only), the page is reloaded, the
Editor opens the playscene from the page-0 list (1000d910 reads the rows
back) and pages 13 and 17 show the same area and mousehole (with its Lair):
same points, flags and menu. Before the save, a second New Mousehole
deselects the dragged one; a right press inside the dragged one shows its popup
(base 10002340, exe menu 202) with the original rows and the same look as the
area popup. Select This Mousehole (0x4e8a) selects it, and Delete This
Mousehole (0x4e51) marks it; the Editor update deletes it and its Lair leaves
the Area's +680 list (10004df0). The second mousehole is the one saved.
On Define Ledges (page 3) New Ledge (0x4d6) builds Sprite_Ledge 10007a80: a
70x8 rectangle from the static 200,150,270,158, with an exe Ledge (Editor
subclass 1f834, pets allowed) appended to the Area's +658 list. A corner drag
keeps it square and moves the Ledge (10008080: bounds less 8). A second New
Ledge deselects it; its popup (base 10002340, exe menu 200) has the original
rows and the area popup's look. Select This Ledge (0x4e8a) selects it and
Delete This Ledge (0x4e4f) marks it: the Editor update deletes it (10007ed0),
and its Ledge stays in +658, moved to the screen's bottom-right pixel. A third
New Ledge takes that one-pixel-wide Ledge back. The second and third ledges
are saved (StreamOut rows) and read back by 1000d910's +cf4 row.
On Areas Below Horizon (page 12) New Area builds Sprite_Surface_Below
100041f0 from the scene defaults (Editor +c84). A corner drag and a whole-area
drag move it; its popup (10015210, exe menu 204) sets Footprint > Dirt,
Hole > Dark, Rollable > Yes and Growable > Yes, and Contact Soundz shows the
10017650 row 'NO SOUNDS SELECTED' (id 10, no command row). A second New Area
is deleted with Delete This Area (0x4e50). The first is saved (1000cee4) and
read back by 1000d910's +d0c row with the same points and desc.
On Define Paths (page 14) New Path (0x4ec, 168e9) builds Sprite_Path 10005820:
the open line (0,75)-(1024,75), exe menu 220, kind 14. Left presses on the
line insert points (InsertPtAt 100067d0) that the real mouse drags; a point
is dragged again. A second New Path at the original spot deselects it. A
right press over a segment of the first (away from the Case handle and the
mice) shows its popup (InitOutlineMenu 100064d0): without bitmaps Start
Sprite Now, Travel Speed, Offscreen Pause and the Travel Direction and
Transparent Color submenus are grayed, and Frame Rate and Frame Direction
are removed. Select This Path (0x4e8a) selects it. Grayed rows cannot be
chosen with the mouse: after Escape closes the popup (+f74 is kept), the
check sends their WM_COMMAND (lParam 0) to the dialog as the menu would, and
ProcessOutlineMenu 100078c0 sets Right to Left, Frame Direction Back and
Forth and Upper Left Corner; Frame Rate and Travel Speed change nothing.
Delete This Path (0x4ef6) on the second path marks it and the Editor update
deletes it (10005c80). The first is saved (+31c 10006320) and read back by
1000d910's +d24 row (+318 10005fe0) with the same points and fields; after
the reload Start Sprite Now clears its +3cf4.
On Define Interactions (page 15) New Interaction (0x4f3, 16923) builds
Sprite_Interaction 10008190: a closed five-point area placed from
100,100,200,200 (10001c80), exe menu 207, kind 15. The real mouse drags a
corner and then the whole area (s_UserStop is the interaction, so the Editor
update's hit test runs: no sounds, no Sprite_BMP). A right press inside it
(away from the Case handle and the mice) shows its popup (InitOutlineMenu
10008690): Play Sound... holds only Add / Remove Sounds (10017650 is given
submenu 0, so no sound row is inserted), Frame Rate and Play Animation Once
are removed and Transparent Color is grayed without a Sprite_BMP. Show Bitmap >
Show While Clicked and then Toggle on Click set +3cc4 (ProcessOutlineMenu
10008ae0); after Escape the check sends the removed and grayed rows'
WM_COMMAND: Play Animation Once sets +3cc4 to 2, Upper Left Corner sets +3cd8
to -2, and Frame Rate changes nothing. A second New Interaction is placed at
the original spot; Select This Interaction selects the first and Delete this
Interaction (0x4e86) deletes the second (100084a0). The first is saved (+318
100089d0) and read back by 1000d910's +d30 row (+314 10008840).
--custom-scene then leaves the Editor and enters the saved playscene from Go
To > Custom Scenes (mode 22, 1000d910 flag 0): the path and the interaction
are rebuilt out of the scene, the path's +314 runs each update, a press inside
the interaction reaches the Editor update's hit test, and the scene is left
again.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_editor_objects --runtime worker
"""
import argparse
import json
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import SNAPSHOT,travel,press,arrive
from tests.petz.check_browser_native_editor_save import session,start

ROOT=Path(__file__).parents[2]
NAME='Browser Shelf'
OBJECTS="""R=>{const{world,heap}=R.owners,a=world.global66a820,b=heap.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length),n=d.getInt32(0xd1c,true),rows=heap.readPointer(a,0xd18),out=[];
 for(let i=0;i<n;i++){const o=heap.readPointer(rows,i*4),ob=heap.bytes(o),od=new DataView(ob.buffer,ob.byteOffset,ob.length),pc=od.getInt32(0x3c68,true),pp=heap.readPointer(o,0x3c64),pb=heap.bytes(pp),pd=new DataView(pb.buffer,pb.byteOffset,pb.length),pts=[];
  for(let k=0;k<pc;k++)pts.push([pd.getInt32(k*8,true),pd.getInt32(k*8+4,true)]);
  const scene=heap.readPointer(o,0x3b64);out.push({gazeable:ob[0x3cc0],hangable:ob[0x3cc1],selected:ob[0x3cb4],deleted:ob[0x3cac],dragging:ob[0x3c70],points:pts,menu:od.getInt32(0x3cb0,true),kind:od.getInt32(0x3cb8,true),inScene:scene!==null&&scene!==0});}
 const name=heap.readPointer(a,0xdbc);return{page:a.fielddd4,count:n,objects:out,name:name?String.fromCharCode(...heap.bytes(name).subarray(0,heap.bytes(name).indexOf(0))):null,saved:b[0xce4],stack:heap.stackDiagnostics()};}"""
# Client transform and the Shell mouse point, to map world points to page pixels.
MOUSE=r"""R=>{const{world:w,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect();return{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight,x:sh.field2f8,y:sh.field2fc,popup:sh.flag554};}"""
ABOVE='Areas Above Horizon'
# Page 17 mouseholes (+d00) and the Area's Lair list (+680): each Lair's draw rectangle.
HOLES="""R=>{const{world,heap}=R.owners,a=world.global66a820,b=heap.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length),i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);},rect=p=>[0x140,0x144,0x148,0x14c].map(o=>i32(p,o));
 const n=d.getInt32(0xd04,true),rows=heap.readPointer(a,0xd00),out=[],ln=d.getInt32(0x684,true),lrows=heap.readPointer(a,0x680),lairs=[];
 for(let i=0;i<ln;i++)lairs.push(rect(heap.readPointer(lrows,i*4)));
 for(let i=0;i<n;i++){const o=heap.readPointer(rows,i*4),ob=heap.bytes(o),pc=i32(o,0x3c68),pp=heap.readPointer(o,0x3c64),pts=[];for(let k=0;k<pc;k++)pts.push([i32(pp,k*8),i32(pp,k*8+4)]);
  const lair=heap.readPointer(o,0x3cc0),scene=heap.readPointer(o,0x3b64);out.push({selected:ob[0x3cb4],deleted:ob[0x3cac],dragging:ob[0x3c70],rectangle:ob[0x3c60],closed:ob[0x3c61],points:pts,menu:i32(o,0x3cb0),kind:i32(o,0x3cb8),bounds:rect(o),lairIndex:[...Array(ln).keys()].find(j=>heap.readPointer(lrows,j*4)===lair)??-1,lair:lair?rect(lair):null,inScene:scene!==null&&scene!==0});}
 return{page:a.fielddd4,count:n,objects:out,lairs,stack:heap.stackDiagnostics()};}"""
MOUSEHOLE='Define Mousehole'
# Page 3 ledges (+cf4) and the Area's Ledge list (+658): each Ledge's rectangle (+c), table, +28/+29 and watcher count (+20).
LEDGES="""R=>{const{world,heap}=R.owners,a=world.global66a820,b=heap.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length),i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);},rect=(p,o)=>[0,4,8,12].map(k=>i32(p,o+k)),sr=world.getShlGlobals().field2ac;
 const n=d.getInt32(0xcf8,true),rows=heap.readPointer(a,0xcf4),out=[],ln=d.getInt32(0x65c,true),lrows=heap.readPointer(a,0x658),ledges=[];
 for(let i=0;i<ln;i++){const l=heap.readPointer(lrows,i*4),t=heap.readPointer(l,0),lb=heap.bytes(l);ledges.push({rect:rect(l,0xc),table:t?.module?t.rva:t?.address??null,allowed:[lb[0x28],lb[0x29]],watchers:i32(l,0x20)});}
 for(let i=0;i<n;i++){const o=heap.readPointer(rows,i*4),ob=heap.bytes(o),pc=i32(o,0x3c68),pp=heap.readPointer(o,0x3c64),pts=[];for(let k=0;k<pc;k++)pts.push([i32(pp,k*8),i32(pp,k*8+4)]);
  const ledge=heap.readPointer(o,0x3cc0),scene=heap.readPointer(o,0x3b64);out.push({selected:ob[0x3cb4],deleted:ob[0x3cac],dragging:ob[0x3c70],rectangle:ob[0x3c60],closed:ob[0x3c61],points:pts,menu:i32(o,0x3cb0),kind:i32(o,0x3cb8),bounds:rect(o,0x140),ledgeIndex:[...Array(ln).keys()].find(j=>heap.readPointer(lrows,j*4)===ledge)??-1,ledge:ledge?rect(ledge,0xc):null,inScene:scene!==null&&scene!==0});}
 return{page:a.fielddd4,count:n,objects:out,ledges,screen:[sr.field0??sr.left,sr.field4??sr.top,sr.field8??sr.right,sr.fieldc??sr.bottom],stack:heap.stackDiagnostics()};}"""
LEDGE='Define Ledges'
# Page 12 below-horizon areas (+d0c): points, flags and the BelowSurfaceDesc (+3cc0..+3ccc, sounds +3cd0).
BELOWS="""R=>{const{world,heap}=R.owners,a=world.global66a820,i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);},text=p=>{const b=heap.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const n=i32(a,0xd10),rows=heap.readPointer(a,0xd0c),out=[];
 for(let i=0;i<n;i++){const o=heap.readPointer(rows,i*4),ob=heap.bytes(o),pc=i32(o,0x3c68),pp=heap.readPointer(o,0x3c64),pts=[];for(let k=0;k<pc;k++)pts.push([i32(pp,k*8),i32(pp,k*8+4)]);
  const sn=i32(o,0x3cd4),sd=heap.readPointer(o,0x3cd0),scene=heap.readPointer(o,0x3b64);
  out.push({selected:ob[0x3cb4],deleted:ob[0x3cac],dragging:ob[0x3c70],rectangle:ob[0x3c60],closed:ob[0x3c61],points:pts,menu:i32(o,0x3cb0),kind:i32(o,0x3cb8),size:ob.length,
   desc:[i32(o,0x3cc0),i32(o,0x3cc4),ob[0x3cc8],ob[0x3cc9],i32(o,0x3ccc)],sounds:Array.from({length:sn},(_,k)=>text(heap.readPointer(sd,k*4))),inScene:scene!==null&&scene!==0});}
 return{page:a.fielddd4,count:n,objects:out,defaults:[i32(a,0xc84),i32(a,0xc88),heap.bytes(a)[0xc8c],heap.bytes(a)[0xc8d],i32(a,0xc90)],stack:heap.stackDiagnostics()};}"""
BELOW='Areas Below Horizon'
# Page 14 paths (+d24): points, flags, the Sprite_Path fields (+3cc0..+3cec) and +3cf4/+3d1c.
PATHS="""R=>{const{world,heap}=R.owners,a=world.global66a820,i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);};
 const n=i32(a,0xd28),rows=heap.readPointer(a,0xd24),out=[];
 for(let i=0;i<n;i++){const o=heap.readPointer(rows,i*4),ob=heap.bytes(o),pc=i32(o,0x3c68),pp=heap.readPointer(o,0x3c64),pts=[];for(let k=0;k<pc;k++)pts.push([i32(pp,k*8),i32(pp,k*8+4)]);
  const scene=heap.readPointer(o,0x3b64);out.push({selected:ob[0x3cb4],deleted:ob[0x3cac],dragging:ob[0x3c70],flags:[ob[0x3c60],ob[0x3c61],ob[0x3c62],ob[0x3c63]],points:pts,menu:i32(o,0x3cb0),kind:i32(o,0x3cb8),size:ob.length,
   fields:[0x3cc0,0x3cc4,0x3cc8,0x3cd0,0x3cdc,0x3ce4,0x3ce8].map(k=>i32(o,k)).concat([ob[0x3cec]]),start:i32(o,0x3cf4),sign:i32(o,0x3d1c),sprite:heap.readPointer(o,0x3cf0)??0,inScene:scene!==null&&scene!==0});}
 return{page:a.fielddd4,count:n,objects:out,target:heap.readPointer(a,0xf74)===null?null:[...Array(n).keys()].find(j=>heap.readPointer(rows,j*4)===heap.readPointer(a,0xf74))??-2,stack:heap.stackDiagnostics()};}"""
PATH='Define Paths'
# Page 15 interactions (+d30): points, flags, the Sprite_Interaction fields (+3cc0 byte, +3cc4, +3cc8, +3cd8, sound count +3cd0).
INTERACTIONS="""R=>{const{world,heap}=R.owners,a=world.global66a820,i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);};
 const n=i32(a,0xd34),rows=heap.readPointer(a,0xd30),out=[];
 for(let i=0;i<n;i++){const o=heap.readPointer(rows,i*4),ob=heap.bytes(o),pc=i32(o,0x3c68),pp=heap.readPointer(o,0x3c64),pts=[];for(let k=0;k<pc;k++)pts.push([i32(pp,k*8),i32(pp,k*8+4)]);
  const scene=heap.readPointer(o,0x3b64);out.push({selected:ob[0x3cb4],deleted:ob[0x3cac],dragging:ob[0x3c70],flags:[ob[0x3c60],ob[0x3c61],ob[0x3c62],ob[0x3c63]],points:pts,menu:i32(o,0x3cb0),kind:i32(o,0x3cb8),size:ob.length,
   fields:[ob[0x3cc0],i32(o,0x3cc4),heap.readPointer(o,0x3cc8)??0,i32(o,0x3cd8),i32(o,0x3cd0)],bounds:[0x140,0x144,0x148,0x14c].map(k=>i32(o,k)),inScene:scene!==null&&scene!==0});}
 return{page:a.fielddd4,count:n,objects:out,target:heap.readPointer(a,0xf74)===null?null:[...Array(n).keys()].find(j=>heap.readPointer(rows,j*4)===heap.readPointer(a,0xf74))??-2,stack:heap.stackDiagnostics()};}"""
INTERACTION='Define Interactions'
# WM_COMMAND (lParam 0) to the Editor dialog (+f60), as TrackPopupMenu sends a chosen row.
COMMAND="""(R,C,G,id)=>{const{world,heap,windows}=R.owners,a=world.global66a820,h=heap.readPointer(a,0xf60);if(windows.hostServices.isWindow(h))windows.sendMessage(h,0x111,id,0);else world.sendMessageA(h,0x111,id,0);return true;}"""
# The open TrackPopupMenu panel: its direct rows and its computed look.
TRACK="""()=>{const p=document.querySelector('[data-native-track-popup=true]'),s=getComputedStyle(p),b=p.querySelector('button'),r=getComputedStyle(b);
 return{rows:[...p.children].map(e=>[e.tagName,e.innerText.trim()]),look:{font:s.font,background:s.backgroundColor,color:s.color,shadow:s.boxShadow,border:`${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`,padding:s.paddingTop,rowFont:r.font,rowColor:r.color,rowHeight:b.offsetHeight}};}"""

def run(browser,origin,runtime,custom=False):
 context=browser.new_context(viewport={'width':1200,'height':900});out={'runtime':runtime}
 try:
  page,errors,poll=session(context)
  tick=lambda:page.evaluate(SNAPSHOT)['tick']
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  def dialog(n):
   poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null");return page.locator(f'[data-native-dialog-id="{n}"]')
  def menu(d,top,row):
   d.get_by_role('menuitem',name=top,exact=True).click();d.locator('[role=menu] button',has_text=row).first.click()
  def objects():return native(page,OBJECTS)
  offset={}
  def to(x,y,steps=6):
   # World point to page pixels; the offset is measured from the Shell mouse point once.
   m=native(page,MOUSE)
   if not offset:
    page.mouse.move(m['left']+100*m['sx'],m['top']+100*m['sy']);wait(3);n=native(page,MOUSE);offset.update(dx=n['x']-100,dy=n['y']-100)
   page.mouse.move(m['left']+(x-offset['dx'])*m['sx'],m['top']+(y-offset['dy'])*m['sy'],steps=steps);wait(3)
  def above_page(d):
   menu(d,'Goto',ABOVE);d=dialog(265);wait(3);return d
  def hole_page(d):
   menu(d,'Goto',MOUSEHOLE);d=dialog(269);wait(3);return d
  def holes():return native(page,HOLES)
  def ledge_page(d):
   menu(d,'Goto',LEDGE);d=dialog(255);wait(3);return d
  def ledges():return native(page,LEDGES)
  def below_page(d):
   menu(d,'Goto',BELOW);d=dialog(264);wait(3);return d
  def belows():return native(page,BELOWS)
  def path_page(d):
   menu(d,'Goto',PATH);d=dialog(266);wait(3);return d
  def paths():return native(page,PATHS)
  def interaction_page(d):
   menu(d,'Goto',INTERACTION);d=dialog(267);wait(3);return d
  def interactions():return native(page,INTERACTIONS)
  def interaction_popup(px,py,sub,row,stage):
   to(px,py);page.mouse.down(button='right');wait(3);page.mouse.up(button='right')
   try:poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
   except Exception:
    page.screenshot(path=str(ROOT/f'local/editor-objects/{stage}-popup-failure-{runtime}.png'));print(json.dumps({'stage':stage+'-popup','press':[px,py],'mouse':native(page,MOUSE),'interactions':interactions(),'out':out}),flush=True);raise
   shape=page.evaluate(TRACK);shape['enabled']=page.evaluate("()=>[...document.querySelectorAll('[data-native-track-popup=true] button')].map(b=>[b.innerText.trim(),!b.disabled])");shape['submenu']=None
   if sub is not None:
    page.locator(f'[data-native-track-popup="true"] [data-native-submenu="{sub}"]').click()
    shape['submenu']=page.evaluate("()=>[...document.querySelector('[data-native-submenu-panel=true]').children].map(e=>[e.tagName,e.innerText.trim()])")
   if row is None:
    # TrackPopupMenu: Escape closes only an open submenu, so a second Escape closes the menu.
    page.keyboard.press('Escape')
    if sub is not None:poll("()=>document.querySelector('[data-native-submenu-panel=true]')===null");page.keyboard.press('Escape')
   elif sub is None:page.locator('[data-native-track-popup="true"] button',has_text=row).first.click()
   else:page.locator('[data-native-submenu-panel="true"] button',has_text=row).first.click()
   poll("()=>document.querySelector('[data-native-track-popup=true]')===null");wait(4)
   assert native(page,MOUSE)['popup']==0,'Shell +554 is cleared when the popup closes'
   return shape
  def path_popup(px,py,row,stage):
   to(px,py);page.mouse.down(button='right');wait(3);page.mouse.up(button='right')
   try:poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
   except Exception:
    page.screenshot(path=str(ROOT/f'local/editor-objects/{stage}-popup-failure-{runtime}.png'));print(json.dumps({'stage':stage+'-popup','press':[px,py],'mouse':native(page,MOUSE),'paths':paths(),'out':out}),flush=True);raise
   shape=page.evaluate(TRACK);shape['enabled']=page.evaluate("()=>[...document.querySelectorAll('[data-native-track-popup=true] button')].map(b=>[b.innerText.trim(),!b.disabled])")
   if row is None:page.keyboard.press('Escape')
   else:page.locator('[data-native-track-popup="true"] button',has_text=row).first.click()
   poll("()=>document.querySelector('[data-native-track-popup=true]')===null");wait(4)
   assert native(page,MOUSE)['popup']==0,'Shell +554 is cleared when the popup closes'
   return shape
  def drag(x,y,tx,ty):
   to(x,y);page.mouse.down();wait(4);to(tx,ty,steps=10);page.mouse.up();wait(4)
  def below_popup(px,py,sub,row,stage):
   to(px,py);page.mouse.down(button='right');wait(3);page.mouse.up(button='right')
   try:poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
   except Exception:
    page.screenshot(path=str(ROOT/f'local/editor-objects/{stage}-popup-failure-{runtime}.png'));print(json.dumps({'stage':stage+'-popup','press':[px,py],'mouse':native(page,MOUSE),'belows':belows(),'stop':native(page,"R=>{const w=R.owners.world,s=w.global66a098?.fieldc,t=s?.execution?.field0;return s?[t?.rva??t?.address??null,t?.module?.container??'exe']:null;}"),'out':out}),flush=True);raise
   shape=page.evaluate(TRACK)
   if sub is None:page.locator('[data-native-track-popup="true"] button',has_text=row).first.click();rows=None
   else:
    page.locator(f'[data-native-track-popup="true"] [data-native-submenu="{sub}"]').click()
    rows=page.evaluate("()=>[...document.querySelector('[data-native-submenu-panel=true]').children].map(e=>[e.tagName,e.innerText.trim()])")
    page.locator('[data-native-submenu-panel="true"] button',has_text=row).first.click()
   poll("()=>document.querySelector('[data-native-track-popup=true]')===null");wait(4)
   assert native(page,MOUSE)['popup']==0,'Shell +554 is cleared when the popup closes'
   shape['submenu']=rows;return shape
  def outline_popup(px,py,row,stage,shot=None):
   to(px,py);page.mouse.down(button='right');wait(3);page.mouse.up(button='right')
   try:poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
   except Exception:
    page.screenshot(path=str(ROOT/f'local/editor-objects/{stage}-popup-failure-{runtime}.png'));print(json.dumps({'stage':stage+'-popup','press':[px,py],'mouse':native(page,MOUSE),'ledges':ledges(),'out':out}),flush=True);raise
   shape=page.evaluate(TRACK)
   if shot:page.screenshot(path=str(ROOT/f'local/editor-objects/{shot}-{runtime}.png'))
   page.locator('[data-native-track-popup="true"] button',has_text=row).first.click()
   poll("()=>document.querySelector('[data-native-track-popup=true]')===null");wait(4)
   assert native(page,MOUSE)['popup']==0,'Shell +554 is cleared when the popup closes'
   return shape
  start(page,poll,runtime,origin)
  travel(page,poll,tick,'global66ab54', 0x3ca4,'Editor');d=dialog(252)
  d=above_page(d);out['empty']=objects();assert out['empty']['page']==13 and out['empty']['count']==0,out
  d.locator('[data-native-control-id="1258"]').click();wait(4)
  out['created']=objects();o=out['created']['objects']
  assert out['created']['count']==1 and len(o[0]['points'])==5 and o[0]['points'][0]==o[0]['points'][4] and o[0]['menu']==0xcd and o[0]['kind']==12 and o[0]['inScene'] and o[0]['selected']==1,out
  (l,t),(r,_),(_,b)=o[0]['points'][0],o[0]['points'][1],o[0]['points'][2]
  # Drag the top-left corner up and left with the left button.
  to(l,t);page.mouse.down();wait(4);out['grabbed']=objects()['objects'][0]
  assert out['grabbed']['dragging']==1,out
  to(l-30,t-20,steps=10);page.mouse.up();wait(4)
  out['dragged']=objects();p=out['dragged']['objects'][0]['points']
  assert p[0]==[l-30,t-20] and p[4]==p[0] and p[1:4]==o[0]['points'][1:4] and out['dragged']['objects'][0]['dragging']==0,out
  # Right press inside the area: its popup is tracked by the Editor timer.
  for sub in ('Hangable','Gazeable'):
   to((l+r)//2,(t+b)//2);page.mouse.down(button='right');wait(3);page.mouse.up(button='right')
   poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
   out.setdefault('popup',page.evaluate("()=>[...document.querySelectorAll('[data-native-track-popup] button')].map(e=>e.innerText.trim())"))
   out.setdefault('popupLook',page.evaluate(TRACK)['look'])
   page.locator(f'[data-native-track-popup="true"] [data-native-submenu="{sub}"]').click()
   page.locator('[data-native-submenu-panel="true"] button',has_text='Yes').first.click()
   poll("()=>document.querySelector('[data-native-track-popup=true]')===null");wait(4)
   assert native(page,MOUSE)['popup']==0,'Shell +554 is cleared when the popup closes'
  out['described']=objects();e=out['described']['objects'][0]
  assert (e['hangable'],e['gazeable'])==(1,1) and e['points']==p,out
  assert out['popup']==['Select This Area','Hangable','Gazeable','Delete This Area'],out
  # Page 12: New Area (1683e) builds Sprite_Surface_Below 100041f0 (0x3cec, exe menu 204, kind 0xd)
  # from the Horizon at x=100 with the scene's defaults (Editor +c84..+c9f).
  d=below_page(d);out['belowEmpty']=belows();assert out['belowEmpty']['page']==12 and out['belowEmpty']['count']==0,out
  d.locator('[data-native-control-id="1258"]').click();wait(4)
  out['below']=belows();w=out['below']['objects']
  assert out['below']['count']==1 and len(w[0]['points'])==5 and w[0]['points'][0]==w[0]['points'][4] and (w[0]['rectangle'],w[0]['closed'],w[0]['menu'],w[0]['kind'],w[0]['selected'],w[0]['size'])==(0,1,0xcc,0xd,1,0x3cec) and w[0]['inScene'],out
  assert w[0]['desc']==out['below']['defaults'] and w[0]['sounds']==[],out
  (bl,bt),(br,_),(_,bb)=w[0]['points'][0],w[0]['points'][1],w[0]['points'][2]
  # Drag the top-right corner, then the whole area (a press inside it, away from its points and edges).
  to(br,bt);page.mouse.down();wait(4);to(br+20,bt-10,steps=10);page.mouse.up();wait(4)
  p0=belows()['objects'][0]['points'];assert p0==[[bl,bt],[br+20,bt-10],[br,bb],[bl,bb],[bl,bt]],out
  to((bl+br)//2,(bt+bb)//2);page.mouse.down();wait(4);to((bl+br)//2+200,(bt+bb)//2,steps=12);page.mouse.up();wait(4)
  out['belowMoved']=belows();g=out['belowMoved']['objects'][0];assert g['points']==[[x+200,y] for x,y in p0] and (g['dragging'],g['deleted'])==(0,0),out
  # Its popup (exe menu 204): one choice in each submenu. Contact Soundz' only row without sounds is
  # 10017650's 'NO SOUNDS SELECTED' (id 10), which the dialog ignores; Add / Remove Sounds is not recovered.
  cx,cy=(bl+br)//2+200,bt+12
  for sub,row in (('Footprint','Dirt'),('Hole','Dark'),('Rollable','Yes'),('Growable','Yes'),('Contact Soundz','NO SOUNDS SELECTED')):
   shape=below_popup(cx,cy,sub,row,'below');out.setdefault('belowPopup',shape['rows']);out.setdefault('belowLook',shape['look'])
   if sub=='Contact Soundz':out['belowSounds']=shape['submenu']
  assert [r for r in out['belowPopup'] if r[0]=='BUTTON']==[['BUTTON',x] for x in ('Select This Area','Bounciness','Footprint','Hole','Rollable','Growable','Contact Soundz','Delete This Area')] and out['belowLook']==out['popupLook'],out
  assert out['belowSounds']==[['BUTTON','Add / Remove Sounds...'],['HR',''],['BUTTON','NO SOUNDS SELECTED']],out
  out['belowDescribed']=belows();e=out['belowDescribed']['objects'][0]
  assert e['desc']==[2,2,1,1,out['below']['defaults'][4]] and e['points']==g['points'] and e['sounds']==[],out
  # A second New Area at the original spot; Delete This Area (0x4e50) marks it and the Editor update deletes it.
  d.locator('[data-native-control-id="1258"]').click();wait(4)
  out['belowAdded']=belows();a=out['belowAdded']['objects'];assert out['belowAdded']['count']==2 and (a[0]['selected'],a[1]['selected'])==(0,1) and a[1]['points']==w[0]['points'],out
  below_popup((bl+br)//2,bt+12,None,'Delete This Area','below-delete')
  for _ in range(15):
   out['belowDeleted']=belows()
   if out['belowDeleted']['count']==1:break
   wait(4)
  assert out['belowDeleted']['count']==1 and out['belowDeleted']['objects'][0]['points']==e['points'] and out['belowDeleted']['objects'][0]['desc']==e['desc'] and out['belowDeleted']['stack']=={'frames':0,'bytes':0},out
  savedBelows=belows();page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-below-{runtime}.png'))
  # Page 17: New Mousehole (0x4df) builds Sprite_Mousehole_Outline 10004980, a
  # 40x40 rectangle with its own Lair appended to Area +680 (bounds less 8).
  d=hole_page(d);out['holesEmpty']=holes();assert out['holesEmpty']['page']==17 and out['holesEmpty']['count']==0 and len(out['holesEmpty']['lairs'])==1,out
  d.locator('[data-native-control-id="1247"]').click();wait(4)
  out['hole']=holes();h=out['hole']['objects']
  assert out['hole']['count']==1 and len(h[0]['points'])==5 and h[0]['points'][0]==h[0]['points'][4] and (h[0]['rectangle'],h[0]['closed'],h[0]['menu'],h[0]['kind'],h[0]['selected'])==(1,1,0xca,0xb,1) and h[0]['inScene'],out
  (hl,ht),(hr,_),(_,hb)=h[0]['points'][0],h[0]['points'][1],h[0]['points'][2]
  assert (hr-hl,hb-ht)==(40,40) and h[0]['lairIndex']==1 and len(out['hole']['lairs'])==2 and h[0]['lair']==[hl-1,ht-1,hr+1,hb+1] and h[0]['bounds']==[hl-9,ht-9,hr+9,hb+9],out
  # Drag the bottom-right corner: the rectangle stays square (10002220) and the Lair follows (100051c0).
  to(hr,hb);page.mouse.down();wait(4);to(hr+30,hb+20,steps=10);page.mouse.up();wait(4)
  out['holeDragged']=holes();g=out['holeDragged']['objects'][0]
  assert g['points']==[[hl,ht],[hr+30,ht],[hr+30,hb+20],[hl,hb+20],[hl,ht]] and g['lair']==[hl-1,ht-1,hr+31,hb+21] and (g['dragging'],g['deleted'])==(0,0),out
  # A second New Mousehole selects itself and deselects the first (10001990).
  # It is placed at the original spot, overlapping the dragged mousehole's
  # top-left; the press point below is inside the dragged one only, near its
  # top: its bottom edge reaches the Case's handle, and a press over the Case
  # (or a mouse) gives it s_UserStop first, so the outline would see no press.
  d.locator('[data-native-control-id="1247"]').click();wait(4)
  out['holeAdded']=holes();a=out['holeAdded']['objects'];r0=a[0]
  assert out['holeAdded']['count']==2 and (r0['selected'],a[1]['selected'])==(0,1) and r0['points']==g['points'] and len(out['holeAdded']['lairs'])==3,out
  (ml,mt),(mr,_),(_,mb)=r0['points'][0],r0['points'][1],r0['points'][2];px,py=mr-10,mt+9
  nb=a[1]['bounds'];assert not(nb[0]<=px<nb[2] and nb[1]<=py<nb[3]),out
  # A right press inside it loads exe menu 202 (base popup 10002340); the Editor timer tracks it.
  def hole_popup(row,shot=None):
   to(px,py);page.mouse.down(button='right');wait(3);page.mouse.up(button='right')
   try:poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
   except Exception:
    page.screenshot(path=str(ROOT/f'local/editor-objects/mousehole-popup-failure-{runtime}.png'));print(json.dumps({'stage':'mousehole-popup','press':[px,py],'mouse':native(page,MOUSE),'holes':holes(),'stop':native(page,"R=>{const w=R.owners.world,s=w.global66a098?.fieldc,t=s?.execution?.field0;return s?[t?.rva??t?.address??null,t?.module?.container??'exe']:null;}"),'out':out}),flush=True);raise
   shape=page.evaluate(TRACK)
   if shot:page.screenshot(path=str(ROOT/f'local/editor-objects/{shot}-{runtime}.png'))
   page.locator('[data-native-track-popup="true"] button',has_text=row).first.click()
   poll("()=>document.querySelector('[data-native-track-popup=true]')===null");wait(4)
   assert native(page,MOUSE)['popup']==0,'Shell +554 is cleared when the popup closes'
   return shape
  out['holePopup']=hole_popup('Select This Mousehole','browser-editor-mousehole-popup')
  assert out['holePopup']['rows']==[['BUTTON','Select This Mousehole'],['HR',''],['BUTTON','Delete This Mousehole']] and out['holePopup']['look']==out['popupLook'],out
  # Select This Mousehole (0x4e8a, 16594) deselects the page and selects it.
  out['holeSelected']=holes();s=out['holeSelected']['objects']
  assert out['holeSelected']['count']==2 and (s[0]['selected'],s[1]['selected'])==(1,0) and s[0]['deleted']==0 and s[0]['points']==r0['points'] and out['holeSelected']['lairs']==out['holeAdded']['lairs'],out
  # Delete This Mousehole (0x4e51) marks +3cac; the Editor update deletes the
  # mousehole, and its Lair (one of three) leaves Area +680 and is deleted.
  hole_popup('Delete This Mousehole')
  for _ in range(15):
   out['holeDeleted']=holes()
   if out['holeDeleted']['count']==1:break
   wait(4)
  kept=[l for i,l in enumerate(out['holeAdded']['lairs']) if i!=r0['lairIndex']];left=out['holeDeleted']['objects']
  assert out['holeDeleted']['count']==1 and left[0]['points']==a[1]['points'] and out['holeDeleted']['lairs']==kept and left[0]['lair']==a[1]['lair'] and out['holeDeleted']['stack']=={'frames':0,'bytes':0},out
  g=left[0]
  savedHoles=holes();assert savedHoles['objects'][0]['points']==g['points'] and savedHoles['stack']=={'frames':0,'bytes':0},savedHoles
  # Page 3: New Ledge (0x4d6, 16748) builds Sprite_Ledge 10007a80 with its exe Ledge in Area +658.
  d=ledge_page(d);out['ledgesEmpty']=ledges();base=out['ledgesEmpty']['ledges'];assert out['ledgesEmpty']['page']==3 and out['ledgesEmpty']['count']==0,out
  d.locator('[data-native-control-id="1238"]').click();wait(4)
  out['ledge']=ledges();e=out['ledge']['objects']
  assert out['ledge']['count']==1 and len(e[0]['points'])==5 and e[0]['points'][0]==e[0]['points'][4] and (e[0]['rectangle'],e[0]['closed'],e[0]['menu'],e[0]['kind'],e[0]['selected'])==(1,1,0xc8,2,1) and e[0]['inScene'],out
  (el,et),(er,_),(_,eb)=e[0]['points'][0],e[0]['points'][1],e[0]['points'][2];L=out['ledge']['ledges']
  assert (er-el,eb-et)==(70,8) and e[0]['ledge']==[el-1,et-1,er+1,eb+1] and e[0]['bounds']==[el-9,et-9,er+9,eb+9] and len(L)==len(base)+1 and L[e[0]['ledgeIndex']]=={'rect':e[0]['ledge'],'table':0x1f834,'allowed':[1,1],'watchers':0},out
  # Drag the bottom-right corner: the rectangle stays square (10002220) and the Ledge follows (10008080).
  to(er,eb);page.mouse.down();wait(4);to(er+30,eb+20,steps=10);page.mouse.up();wait(4)
  out['ledgeDragged']=ledges();g=out['ledgeDragged']['objects'][0]
  assert g['points']==[[el,et],[er+30,et],[er+30,eb+20],[el,eb+20],[el,et]] and g['ledge']==[el-1,et-1,er+31,eb+21] and (g['dragging'],g['deleted'])==(0,0),out
  # A second New Ledge selects itself and deselects the first (10001990).
  d.locator('[data-native-control-id="1238"]').click();wait(4)
  out['ledgeAdded']=ledges();a=out['ledgeAdded']['objects'];r0=a[0]
  assert out['ledgeAdded']['count']==2 and (r0['selected'],a[1]['selected'])==(0,1) and r0['points']==g['points'] and len(out['ledgeAdded']['ledges'])==len(base)+2,out
  # A right press inside the first and outside the second loads exe menu 200 (base popup 10002340).
  px,py=er+20,eb+12;nb=a[1]['bounds'];assert not(nb[0]<=px<nb[2] and nb[1]<=py<nb[3]),out
  out['ledgePopup']=outline_popup(px,py,'Select This Ledge','ledge','browser-editor-ledge-popup')
  assert out['ledgePopup']['rows']==[['BUTTON','Select This Ledge'],['HR',''],['BUTTON','Delete This Ledge']] and out['ledgePopup']['look']==out['popupLook'],out
  out['ledgeSelected']=ledges();s=out['ledgeSelected']['objects']
  assert out['ledgeSelected']['count']==2 and (s[0]['selected'],s[1]['selected'])==(1,0) and s[0]['deleted']==0 and s[0]['points']==r0['points'],out
  # Delete This Ledge (0x4e4f) marks +3cac; the Editor update deletes the Sprite_Ledge (10007ed0)
  # and its Ledge stays in +658, moved to the screen's bottom-right pixel.
  outline_popup(px,py,'Delete This Ledge','ledge')
  for _ in range(15):
   out['ledgeDeleted']=ledges()
   if out['ledgeDeleted']['count']==1:break
   wait(4)
  k=out['ledgeDeleted'];W,H=k['screen'][2],k['screen'][3];kept=k['ledges'][r0['ledgeIndex']]
  assert k['count']==1 and k['objects'][0]['points']==a[1]['points'] and len(k['ledges'])==len(base)+2 and kept['rect']==[W-1,H-1,W,H] and kept['allowed']==[1,1] and k['stack']=={'frames':0,'bytes':0},out
  # A third New Ledge reuses that one-pixel-wide Ledge instead of building one.
  d.locator('[data-native-control-id="1238"]').click();wait(4)
  out['ledgeReused']=ledges();t=out['ledgeReused']['objects']
  assert out['ledgeReused']['count']==2 and t[1]['ledgeIndex']==r0['ledgeIndex'] and len(out['ledgeReused']['ledges'])==len(base)+2 and t[1]['ledge']==[t[1]['points'][0][0]-1,t[1]['points'][0][1]-1,t[1]['points'][2][0]+1,t[1]['points'][2][1]+1] and t[1]['points']!=t[0]['points'],out
  savedLedges=ledges();assert savedLedges['stack']=={'frames':0,'bytes':0},savedLedges
  page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-ledges-{runtime}.png'))
  # Page 14: New Path (0x4ec, 168e9) builds Sprite_Path 10005820, the open line (0,75)-(1024,75).
  d=path_page(d);out['pathsEmpty']=paths();assert out['pathsEmpty']['page']==14 and out['pathsEmpty']['count']==0,out
  d.locator('[data-native-control-id="1260"]').click();wait(4)
  out['path']=paths();q=out['path']['objects']
  assert out['path']['count']==1 and q[0]['points']==[[0,75],[1024,75]] and (q[0]['flags'],q[0]['menu'],q[0]['kind'],q[0]['size'],q[0]['selected'])==([0,0,1,0],0xdc,0xe,0x3d34,1) and q[0]['inScene'],out
  assert q[0]['fields']==[50,14,0,0,0,-1,50,0] and q[0]['start']==0 and q[0]['sign'] in (1,-1) and q[0]['sprite']==0,out
  # Left presses on the line insert a point (+310 100067d0) under the mouse and drag it; then a point is dragged again.
  drag(200,75,200,160);drag(600,119,600,250);drag(200,160,250,180)
  out['pathEdited']=paths();e=out['pathEdited']['objects'][0]
  assert e['points']==[[0,75],[250,180],[600,250],[1024,75]] and (e['dragging'],e['deleted'])==(0,0),out
  # A second New Path at the original spot (the first no longer has two points) selects itself.
  d.locator('[data-native-control-id="1260"]').click();wait(4)
  out['pathAdded']=paths();a=out['pathAdded']['objects'];assert out['pathAdded']['count']==2 and (a[0]['selected'],a[1]['selected'])==(0,1) and a[1]['points']==[[0,75],[1024,75]],out
  # A right press over the first path's last segment (div(-175*200,424)+250 = 168 at x=800) shows menu 220.
  out['pathPopup']=path_popup(800,168,'Select This Path','path')
  assert out['pathPopup']['rows']==[['BUTTON','Select This Path'],['BUTTON','Start Sprite Now'],['HR',''],['BUTTON','Load Bitmap...'],['BUTTON','Travel Speed'],['BUTTON','Offscreen Pause'],
   ['BUTTON','Travel Direction'],['BUTTON','Transparet Color'],['HR',''],['BUTTON','Delete This Path']] and out['pathPopup']['look']==out['popupLook'],out
  assert out['pathPopup']['enabled']==[['Select This Path',True],['Start Sprite Now',False],['Load Bitmap...',True],['Travel Speed',False],['Offscreen Pause',False],
   ['Travel Direction',False],['Transparet Color',False],['Delete This Path',True]],out
  out['pathSelected']=paths();s=out['pathSelected']['objects'];assert (s[0]['selected'],s[1]['selected'])==(1,0) and out['pathSelected']['target'] is None,out
  # Escape keeps +f74; the grayed rows' commands reach ProcessOutlineMenu 100078c0 through the dialog (165f4).
  path_popup(800,168,None,'path-commands');assert paths()['target']==0,out
  for ident in (0x4eed,0x4ef2,0x4ef4,0x4ef0,0x4eea,0x4eeb):native(page,COMMAND,ident)
  wait(4);out['pathCommanded']=paths();c=out['pathCommanded']['objects'][0]
  assert c['fields']==[50,14,1,0,0,-2,50,1] and c['sign']==-1 and c['points']==e['points'],out
  # Delete This Path (0x4ef6) on the second path: the Editor update deletes it (10005c80).
  path_popup(500,75,'Delete This Path','path-delete')
  for _ in range(15):
   out['pathDeleted']=paths()
   if out['pathDeleted']['count']==1:break
   wait(4)
  assert out['pathDeleted']['count']==1 and out['pathDeleted']['objects'][0]['points']==e['points'] and out['pathDeleted']['stack']=={'frames':0,'bytes':0},out
  savedPaths=paths();page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-paths-{runtime}.png'))
  # Page 15: New Interaction (0x4f3, 16923) builds Sprite_Interaction 10008190 from 100,100,200,200 (10001c80).
  d=interaction_page(d);out['interactionsEmpty']=interactions();assert out['interactionsEmpty']['page']==15 and out['interactionsEmpty']['count']==0,out
  d.locator('[data-native-control-id="1267"]').click();wait(4)
  out['interaction']=interactions();q=out['interaction']['objects']
  assert out['interaction']['count']==1 and len(q[0]['points'])==5 and q[0]['points'][0]==q[0]['points'][4] and (q[0]['flags'],q[0]['menu'],q[0]['kind'],q[0]['size'],q[0]['selected'])==([0,1,1,0],0xcf,0xf,0x3cec,1) and q[0]['inScene'],out
  assert q[0]['fields']==[0,0,0,-1,0] and out['interaction']['stack']=={'frames':0,'bytes':0},out
  (il,it),(ir,_),(_,ib)=q[0]['points'][0],q[0]['points'][1],q[0]['points'][2];assert (ir-il,ib-it)==(100,100),out
  # Drag the bottom-right corner (an area, not a rectangle: only that point moves), then the whole interaction.
  drag(ir,ib,ir+40,ib+30);p0=interactions()['objects'][0]['points'];assert p0==[[il,it],[ir,it],[ir+40,ib+30],[il,ib],[il,it]],out
  drag(il+30,it+40,il+130,it+40);out['interactionMoved']=interactions();g=out['interactionMoved']['objects'][0]
  assert g['points']==[[x+100,y] for x,y in p0] and (g['dragging'],g['deleted'])==(0,0) and out['interactionMoved']['stack']=={'frames':0,'bytes':0},out
  cx,cy=il+130,it+40
  # Its popup (exe menu 207) without a Sprite_BMP: Frame Rate and Play Animation Once removed, Transparent Color grayed.
  shape=interaction_popup(cx,cy,'Play Sound...',None,'interaction');out['interactionPopup']=shape['rows'];out['interactionEnabled']=shape['enabled'];out['interactionSounds']=shape['submenu']
  assert out['interactionPopup']==[['BUTTON','Select This Interaction'],['HR',''],['BUTTON','Play Sound...'],['HR',''],['BUTTON','Load Bitmap...'],['BUTTON','Show Bitmap'],['BUTTON','Transparent Color'],['HR',''],['BUTTON','Delete this Interaction']] and shape['look']==out['popupLook'],out
  assert out['interactionEnabled']==[['Select This Interaction',True],['Play Sound...',True],['Load Bitmap...',True],['Show Bitmap',True],['Transparent Color',False],['Delete this Interaction',True]],out
  assert out['interactionSounds']==[['BUTTON','Add / Remove Sounds ...'],['HR','']],out
  # Show Bitmap > Show While Clicked, then Toggle on Click (ProcessOutlineMenu 10008ae0 through 165f4).
  shape=interaction_popup(cx,cy,'Show Bitmap','Show While Clicked','interaction-show');out['interactionShow']=shape['submenu'];assert interactions()['objects'][0]['fields']==[0,1,0,-1,0],out
  assert out['interactionShow']==[['BUTTON','Toggle on Click'],['BUTTON','Show While Clicked']],out
  interaction_popup(cx,cy,'Show Bitmap','Toggle on Click','interaction-toggle');assert interactions()['objects'][0]['fields']==[0,0,0,-1,0],out
  # Escape keeps +f74; the removed and grayed rows' commands reach +2f4: Play Animation Once, Upper Left Corner; Frame Rate and 0x4e84 do nothing.
  interaction_popup(cx,cy,None,None,'interaction-commands');assert interactions()['target']==0,out
  for ident in (0x4e8f,0x4e8d,0x4e8b,0x4e84):native(page,COMMAND,ident)
  wait(4);out['interactionCommanded']=interactions();c=out['interactionCommanded']['objects'][0]
  assert c['fields']==[0,2,0,-2,0] and c['points']==g['points'],out
  # A second New Interaction at the original spot selects itself; Select This Interaction selects the first again.
  d.locator('[data-native-control-id="1267"]').click();wait(4)
  out['interactionAdded']=interactions();a=out['interactionAdded']['objects'];assert out['interactionAdded']['count']==2 and (a[0]['selected'],a[1]['selected'])==(0,1) and a[1]['points']==q[0]['points'],out
  nb=a[1]['bounds'];assert not(nb[0]<=cx+60<nb[2] and nb[1]<=cy<nb[3]),out
  interaction_popup(cx+60,cy,None,'Select This Interaction','interaction-select')
  s_=interactions()['objects'];assert (s_[0]['selected'],s_[1]['selected'])==(1,0) and interactions()['target'] is None,out
  # Delete this Interaction (0x4e86) on the second: the Editor update deletes it (100084a0).
  interaction_popup(il+20,it+20,None,'Delete this Interaction','interaction-delete')
  for _ in range(15):
   out['interactionDeleted']=interactions()
   if out['interactionDeleted']['count']==1:break
   wait(4)
  assert out['interactionDeleted']['count']==1 and out['interactionDeleted']['objects'][0]['points']==g['points'] and out['interactionDeleted']['objects'][0]['fields']==c['fields'] and out['interactionDeleted']['stack']=={'frames':0,'bytes':0},out
  savedInteractions=interactions();page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-interactions-{runtime}.png'))
  # Save the playscene from page 20.
  page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-objects-described-{runtime}.png'))
  menu(d,'Goto','Save Your Playscene');d=dialog(272);page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-objects-page20-{runtime}.png'))
  out['page20']=objects()['page'];d.locator('[data-native-control-id="1269"]').fill(NAME)
  try:d.locator('[data-native-control-id="10001"]').click(timeout=60000)
  except Exception:
   page.screenshot(path=str(ROOT/f'local/editor-objects/save-failure-{runtime}.png'))
   print(json.dumps({'stage':'editor-objects-save-button','controls':d.locator('[data-native-control-id]').evaluate_all('(n)=>n.map(e=>({id:e.dataset.nativeControlId,tag:e.tagName,disabled:e.disabled,hidden:e.hidden,text:e.innerText}))'),'dialogs':page.locator('[data-native-dialog-id]').evaluate_all('(n)=>n.map(e=>e.dataset.nativeDialogId)'),'native':objects()}),flush=True);raise
  alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=120000);out['message']=alert.inner_text()
  assert f"Your playscene '{NAME}' has been saved." in out['message'],out
  alert.get_by_role('button',name='OK').click();alert.wait_for(state='detached',timeout=60000);d=dialog(252)
  out['shot']=str(ROOT/f'local/editor-objects/browser-editor-objects-{runtime}.png')
  d=above_page(d);page.screenshot(path=out['shot']);assert not errors,errors
  saved=objects()['objects']
  # Reload, open the playscene from the page-0 list and look at page 13 again.
  page.close();page,errors,poll=session(context);start(page,poll,runtime,origin)
  travel(page,poll,tick,'global66ab54', 0x3ca4,'Editor');d=dialog(252)
  d.locator('[data-native-control-id="1379"]').select_option(label=NAME);wait(3);d=dialog(252)
  d=above_page(d);out['reopened']=objects()
  strip=lambda rows:[{k:v for k,v in x.items() if k not in('selected','inScene')} for x in rows]
  assert out['reopened']['name']==NAME and out['reopened']['count']==1 and strip(out['reopened']['objects'])==strip(saved),out
  assert out['reopened']['objects'][0]['inScene'] and out['reopened']['stack']=={'frames':0,'bytes':0},out
  wait(20);assert objects()['count']==1 and not errors,errors
  # Page 17 again: 1000d910's +d00 row rebuilt the mousehole and its Lair.
  d=hole_page(d);out['holesReopened']=holes()
  strip=lambda rows:[{k:v for k,v in x.items() if k not in('selected','inScene')} for x in rows]
  assert out['holesReopened']['count']==1 and strip(out['holesReopened']['objects'])==strip(savedHoles['objects']) and out['holesReopened']['lairs']==savedHoles['lairs'],out
  assert out['holesReopened']['objects'][0]['inScene'] and out['holesReopened']['stack']=={'frames':0,'bytes':0},out
  wait(20);assert holes()['count']==1 and not errors,errors
  page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-mousehole-reopened-{runtime}.png'))
  # Page 3 again: 1000d910's +cf4 rows rebuilt both ledges, each with a new exe Ledge in +658.
  d=ledge_page(d);out['ledgesReopened']=ledges()
  strip=lambda rows:[{k:v for k,v in x.items() if k not in('selected','inScene','ledgeIndex')} for x in rows]
  re_=out['ledgesReopened'];assert re_['count']==2 and strip(re_['objects'])==strip(savedLedges['objects']),out
  assert [re_['ledges'][o['ledgeIndex']] for o in re_['objects']]==[savedLedges['ledges'][o['ledgeIndex']] for o in savedLedges['objects']] and len(re_['ledges'])==len(base)+2,out
  assert all(o['inScene'] for o in re_['objects']) and re_['stack']=={'frames':0,'bytes':0},out
  wait(20);assert ledges()['count']==2 and not errors,errors
  page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-ledges-reopened-{runtime}.png'))
  # Page 12 again: 1000d910's +d0c row rebuilt the below-horizon area with its desc.
  d=below_page(d);out['belowReopened']=belows()
  strip=lambda rows:[{k:v for k,v in x.items() if k not in('selected','inScene')} for x in rows]
  assert out['belowReopened']['count']==1 and strip(out['belowReopened']['objects'])==strip(savedBelows['objects']),out
  assert out['belowReopened']['objects'][0]['inScene'] and out['belowReopened']['stack']=={'frames':0,'bytes':0},out
  wait(20);assert belows()['count']==1 and not errors,errors
  page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-below-reopened-{runtime}.png'))
  # Page 14 again: 1000d910's +d24 row rebuilt the path (+318 sets +3cf4 from rand, the pause and the tick count).
  d=path_page(d);out['pathsReopened']=paths()
  strip=lambda rows:[{k:v for k,v in x.items() if k not in('selected','inScene','start','sign')} for x in rows]
  assert out['pathsReopened']['count']==1 and strip(out['pathsReopened']['objects'])==strip(savedPaths['objects']),out
  assert out['pathsReopened']['objects'][0]['inScene'] and out['pathsReopened']['objects'][0]['start']!=0 and out['pathsReopened']['stack']=={'frames':0,'bytes':0},out
  path_popup(800,168,None,'path-reopened');native(page,COMMAND,0x4ee8);wait(4);assert paths()['objects'][0]['start']==0,out #Start Sprite Now
  wait(20);assert paths()['count']==1 and not errors,errors
  page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-paths-reopened-{runtime}.png'))
  # Page 15 again: 1000d910's +d30 row rebuilt the interaction (+314 10008840).
  d=interaction_page(d);out['interactionsReopened']=interactions()
  strip=lambda rows:[{k:v for k,v in x.items() if k not in('selected','inScene')} for x in rows]
  assert out['interactionsReopened']['count']==1 and strip(out['interactionsReopened']['objects'])==strip(savedInteractions['objects']),out
  assert out['interactionsReopened']['objects'][0]['inScene'] and out['interactionsReopened']['stack']=={'frames':0,'bytes':0},out
  shape=interaction_popup(cx,cy,None,None,'interaction-reopened');assert shape['rows']==out['interactionPopup'] and shape['enabled']==out['interactionEnabled'],out
  wait(20);assert interactions()['count']==1 and not errors,errors
  page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-interactions-reopened-{runtime}.png'))
  page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-objects-reopened-{runtime}.png'))
  if custom:
   # Mode 22: leave the Editor, enter the saved playscene from Go To > Custom Scenes, run updates, leave.
   out['leave']=travel(page,poll,tick,'global66ab54',0x3ca4,'Adoption Center');del out['leave']['rows']
   press(page,poll,tick,'global66ab54', 0x3ca4);poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
   page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]').click()
   poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null")
   page.locator(f'[data-native-submenu-panel] [role=menuitem]:text-is("{NAME}")').click()
   poll("()=>document.querySelector('[data-native-track-popup=true]')===null");arrive(page,poll,tick,NAME)
   out['customPaths']=paths();k=out['customPaths']
   assert k['page']==22 and k['count']==1 and k['objects'][0]['points']==savedPaths['objects'][0]['points'] and not k['objects'][0]['inScene'],out
   wait(60);out['customUpdated']=paths();assert out['customUpdated']['count']==1 and not errors,errors
   out['customInteractions']=interactions();k=out['customInteractions']
   assert k['page']==22 and k['count']==1 and strip(k['objects'])==strip(savedInteractions['objects']) and not k['objects'][0]['inScene'],out
   # A press inside the interaction reaches the Editor update's hit test (1000c030); without sounds or a Sprite_BMP nothing plays.
   to(cx,cy);page.mouse.down();wait(4);page.mouse.up();wait(20);assert interactions()['count']==1 and not errors,errors
   page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-custom-scene-{runtime}.png'))
   out['left']=travel(page,poll,tick,'global66ab54',0x3ca4,'Adoption Center');del out['left']['rows']
   wait(20);assert not errors,errors
  print(json.dumps({'stage':'editor-objects-accepted','result':out}),flush=True);return out
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker')
 parser.add_argument('--custom-scene',action='store_true',help='then enter the saved playscene from Go To > Custom Scenes and leave it');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.custom_scene)),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
