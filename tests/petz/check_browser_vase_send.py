"""Send a Marble Vase with flowers to another room (port addition), with real input.

Production page, empty roster, isolated browser storage; nothing saved is used.
The check makes what it needs itself: Cheat Options "Unlock supported toys"
supplies the Case rows, the Editor saves a custom playscene, and in the Family
Room a Marble Vase and the Flowers toy's potted flower come out of the Case and
the flower is released over the Vase mouth.

Desktop (1200x900):
- a right press on the empty Vase offers nothing;
- the left press still picks the filled Vase up, carries its flower and puts it down;
- a right press on the filled Vase opens the room list; its rooms are the Go To
  popup's scene rows without the current room, then the custom playscene;
  Cancel changes nothing;
- a right press on the flower opens it too; Kitchen and Send move the Vase: it
  is hosted by the Kitchen's Area with its flower still inside, and is no longer
  in the Family Room;
- Go To the Kitchen: the Vase stands in the Kitchen's first-fill rectangle with
  its flower, and the left press picks it up and puts it down there;
- File > Exit (zero owners), the page is opened again: the same Vase and flower
  are in the Kitchen and nowhere else;
- from the Kitchen a double-click on the custom playscene's row sends the Vase
  there; Go To > Custom Scenes shows it with its flower; from there Enter on the
  Family Room row sends it back, where it is found and carried again.
- wherever it arrives it stands clear of the Case.

Phone (390x844, touch; the stored state of the desktop part): Go To the Family
Room by touch, Lift and a touch on the Vase open the list; it lies inside the
screen with 44-pixel rows and buttons at 390x844 and at 844x390; a touch on a
room and on Send moves the Vase. Two seconds later the page is reloaded without
closing the game: the Vase and its flower are in the room it was sent to.

--config hidden|disabled runs the page with vase.send hidden or disabled: the
right press on the filled Vase opens nothing.

--phase desktop stops after the desktop part and keeps its stored state in the
output folder; --phase phone runs the phone part from that state (same bundle).

Default worker; --runtime main runs the same input on the main thread.
"""
import argparse,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,BUTTON,travel,press,arrive
from tests.petz.check_browser_native_marble_vase_flowers import STATE,CASE_STATE,CASE_ROW,NAV,centre
from tests.petz.native_manual_close import request_close
ROOT=Path(__file__).parents[2]
SCENE='Flower Corner'
VASE_AT=(560,560)
# Every registered Marble Vase and what its Host holds, with the Area that hosts it (null when another Host does).
VASES=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js'),{nativeOberonSceneReferences}=await import('/petz/native-oberon-construction.js');const{world:w,heap:h,manager:m}=R.owners,t=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),areas=new Map();
 const refs=nativeOberonSceneReferences(m.field34);for(let i=0;i<m.field38;i++){const a=refs[i].fieldc;if(a)areas.set(a,t(a.field32a));}
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 return all.filter(a=>nativeFamilyRoomToyKind(a.execution.field0)==='vase').map(a=>{const s=a.execution,host=s.field3430;return{token:h.token(a),id:s.field3694&65535,area:areas.get(s.field3b64)??null,rect:rect(s),held:!!s.field3c38&&h.token(s.field3c38)===h.token(w.global66a338),
  flowers:all.filter(c=>c.execution.field3b64===host).map(c=>({token:h.token(c),module:c.execution.field0.module?.container,id:c.execution.field3694&65535,rect:rect(c.execution)}))};});}"""
# The Area's floor line at the client's centre (DownloadArea +bc), for the first-fill rectangle.
FLOOR=r"""async R=>{const{createNativePetRestoredAdmission}=await import('/petz/native-pet-restored-admission.js');const w=R.owners.world,a=w.global66a820,s=w.getShlGlobals();return{floor:createNativePetRestoredAdmission(w).floor(a,a.field0,{field0:Math.trunc((s.field2b4+s.field2ac.left)/2),field4:Math.trunc((s.field2b0+s.field2b8)/2)}),client:[s.field2ac.left,s.field2b0,s.field2b4,s.field2b8]};}"""
PANEL='[data-vase-send] [role=dialog]'
ROOMS="()=>[...document.querySelectorAll('[data-vase-send] [role=listbox] > *')].map(e=>e.getAttribute('role')==='separator'?'-':e.textContent)"
# The list as the player sees it: the dialog and its touch targets on the screen.
LAYOUT="""()=>{const d=document.querySelector('[data-vase-send] [role=dialog]'),r=e=>{const b=e.getBoundingClientRect();return{x:b.x,y:b.y,width:b.width,height:b.height};},v=window.visualViewport;
 return{viewport:[innerWidth,innerHeight],dialog:r(d),font:getComputedStyle(d).fontSize,rows:[...d.querySelectorAll('[role=option]')].map(e=>({text:e.textContent,...r(e)})),list:r(d.querySelector('[role=listbox]')),buttons:[...d.querySelectorAll('button')].map(e=>({text:e.getAttribute('aria-label')||e.textContent,...r(e)}))};}"""

def session(context,origin,runtime):
 page,errors,poll,tick=start(context,origin,runtime)
 assert ('worker'if application_worker(page)else'main')==runtime
 wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
 return page,errors,poll,tick,wait

def close_game(page,errors):
 request_close(page);until=time.monotonic()+180
 while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
  snap=page.evaluate(SNAPSHOT)
  if snap['error']or errors:raise RuntimeError(snap['error']or errors)
  alert=page.get_by_role('alertdialog')
  if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
  assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
 closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed
 assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
 return True

def desktop(browser,origin,runtime,out,config):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'config':config}
 page=None
 def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
 try:
  page,errors,poll,tick,wait=session(context,origin,runtime)
  state=lambda:native(page,STATE)
  vases=lambda:native(page,VASES)
  def to_page(x,y):
   t=state()['transform'];return t['left']+x*t['sx'],t['top']+y*t['sy']
  def move(x,y,steps=8):page.mouse.move(*to_page(x,y),steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def toy(token):
   found=[x for x in state()['toys']if x['token']==token];return found[0]if found else None
  def pickup(token,points=((.5,.85),(.3,.8),(.7,.8),(.5,.95),(.5,.5))):
   l,t,r,b=toy(token)['rect']
   for fx,fy in points:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy(token)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy(token)})
  def right_press(x,y):
   move(x,y);page.mouse.down(button='right');wait(3);page.mouse.up(button='right');wait(3)
  def uncovered(v):
   """The Case does not lie over the Vase or its flowers (it keeps its place near the top left)."""
   case=native(page,CASE_STATE)['rect']
   for l,t,r,bt in [v['rect'],*[f['rect']for f in v['flowers']]]:assert case[3]<=t or case[2]<=l or case[0]>=r or case[1]>=bt,{'case':case,'vase':v}
  def case_row(name):
   row=native(page,CASE_ROW,name)
   for _ in range(6):
    if row:return row
    nav=native(page,NAV,name);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(6):
     nav=native(page,NAV,name);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,name):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,name)
   if row:return row
   raise AssertionError({'case':native(page,NAV,name)})
  def from_case(name):
   before={x['token']for x in state()['toys']};row=case_row(name);move(row['x'],row['y']);page.mouse.down();wait(3)
   made=[x for x in state()['toys']if x['token']not in before and x['module']=='Toyz/'+name+'.toy'and x['held']];assert len(made)==1,{'name':name,'made':made}
   return made[0]['token']
  def go(destination):
   current=native(page,AREA)
   if current==destination:return None
   return travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,destination)
  def go_custom(name):
   current=native(page,AREA);press(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4)
   poll("()=>document.querySelector('[data-native-track-popup=true]')!==null");page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]').click()
   poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null");page.locator(f'[data-native-submenu-panel] [role=menuitem]:text-is("{name}")').click()
   poll("()=>document.querySelector('[data-native-track-popup=true]')===null");arrive(page,poll,tick,name)
  def the_vase():
   found=vases();assert len(found)==1,found;return found[0]
  def open_list(x,y):
   uncovered(the_vase());right_press(x,y);page.locator(PANEL).wait_for(state='visible',timeout=20000);return page.evaluate(ROOMS)
  def no_list(x,y):
   right_press(x,y);wait(20);assert page.locator('[data-vase-send]').count()==0,'the room list opened'
  def vase_point(v,fy=.75):l,t,r,b=v['rect'];return (l+r)/2,t+(b-t)*fy
  def sent(v,room):
   """After a send: the list is gone, the notice names the room, the same Vase and flowers are hosted by the room."""
   page.locator('[data-vase-send]').wait_for(state='detached',timeout=20000)
   notice=page.locator('[data-game-status=true]');assert room in notice.inner_text(),notice.inner_text()
   wait(5);after=the_vase();assert after['token']==v['token']and after['area']==room and not after['held'],after
   assert sorted((f['module'],f['id'])for f in after['flowers'])==sorted((f['module'],f['id'])for f in v['flowers'])and after['flowers'],after
   assert native(page,AREA)!=room;assert not any(t['kind']=='vase'and t['inArea']for t in state()['toys']),state()['toys']
   return after
  def arrived(v):
   """In the room the Vase was sent to: it stands in the first-fill rectangle with its flowers in it."""
   f=native(page,FLOOR);l,t,r,b=f['client'];top=min(b-50,max(b-250,f['floor'])+50);now=the_vase();cx,cy=centre(now['rect'])
   assert now['area']==native(page,AREA)and now['token']==v['token'],now
   assert l+50<=cx<r-50 and top-1<=cy<=b-50,{'vase':now,'floor':f,'top':top}
   for flower in now['flowers']:
    fl,ft,fr,fb=flower['rect'];assert fr>now['rect'][0]and fl<now['rect'][2]and fb>now['rect'][1]-5 and ft<now['rect'][3],{'flower':flower,'vase':now['rect']}
   assert sorted((x['module'],x['id'])for x in now['flowers'])==sorted((x['module'],x['id'])for x in v['flowers']),now
   uncovered(now);return {'vase':now,**f}
  def carry(v,x,y):
   """The ordinary left press picks the Vase up; its flowers move with it; it is put down at (x,y)."""
   old={f['token']:f['rect']for f in v['flowers']};pickup(v['token']);move(x,y,10)
   held=the_vase();assert held['held']and all(f['rect']!=old[f['token']]for f in held['flowers']),held
   drop(x,y);wait(20);down=the_vase();assert not down['held']and down['area']==native(page,AREA)and len(down['flowers'])==len(v['flowers']),down
   return down

  # What the check needs: Case rows and a custom playscene.
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  busy="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
  poll(busy);panel.get_by_role('tab',name='Toys',exact=True).click();panel.get_by_role('button',name='Unlock supported toys',exact=True).click();poll(busy)
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  if config=='default':
   def dialog(n):
    poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null");return page.locator(f'[data-native-dialog-id="{n}"]')
   def editor_menu(d,top,row):
    d.get_by_role('menuitem',name=top,exact=True).click();d.locator('[role=menu] button',has_text=row).first.click()
   go('Editor');d=dialog(252);editor_menu(d,'Advanced','Advanced Options On');poll("()=>document.querySelector('[data-native-dialog-id=\"252\"] [role=menu]')===null")
   editor_menu(d,'Goto','Write About Your Playscene');d=dialog(271);d.locator('[data-native-control-id="1269"]').fill('A corner for flowers.');d.locator('[data-native-control-id="1211"]').fill('Tester')
   d.locator('[data-native-control-id="10001"]').click();d=dialog(272);d.locator('[data-native-control-id="1269"]').fill(SCENE);d.locator('[data-native-control-id="10001"]').click()
   alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=120000);assert f"Your playscene '{SCENE}' has been saved." in alert.inner_text(),alert.inner_text()
   alert.get_by_role('button',name='OK').click();alert.wait_for(state='detached',timeout=60000);dialog(252);wait(20);progress('playscene-saved',name=SCENE)
  entry=go('Family Room');wait(25);assert state()['roster']==0
  # The Go To popup's scene rows as presented (home 0x2b5c.., travel 0x2cec..), without rows that cannot be chosen.
  scene_rows=[r['text']for r in entry['rows']if r['id']and 0x2b5c<=int(r['id'])<0x2ee0 and r['text']!='Family Room']
  result['gotoSceneRows']=scene_rows;assert 'Kitchen'in scene_rows and 'Arabia'in scene_rows,entry['rows']

  vase=from_case('Marble Vase');drop(*VASE_AT);wait(20);empty=the_vase();assert empty['area']=='Family Room'and not empty['flowers'],empty
  no_list(*vase_point(empty));progress('empty-vase-right-press',opened=False)
  pot=from_case('Flowers');v=toy(vase)
  for _ in range(3):move(*centre(v['mouth']),10)
  page.mouse.up();wait(12);filled=the_vase();assert len(filled['flowers'])==1 and filled['flowers'][0]['module']=='Toyz/Flowers.toy',filled
  result['filled']=filled;progress('vase-filled',vase=filled)
  filled=carry(filled,710,565);result['carried']=filled;progress('left-press-carries',vase=filled)

  if config!='default':
   no_list(*vase_point(filled));flower=filled['flowers'][0]['rect'];no_list((flower[0]+flower[2])/2,flower[1]+8)
   again=carry(filled,590,580);result['policy']={'opened':False,'carriedAfter':again['rect']};progress('policy-no-list',config=config)
   page.screenshot(path=str(out/f'vase-send-{runtime}-{config}.png'));result['closed']=close_game(page,errors);assert not errors,errors
   return result,None

  # The room list from the Vase.
  rooms=open_list(*vase_point(filled));result['rooms']=rooms
  assert rooms==[*[r for r in entry['groups'][0]if r in scene_rows],'-',*[r for r in entry['groups'][1]if r in scene_rows],'-',SCENE],{'rooms':rooms,'groups':entry['groups'],'scene':scene_rows}
  assert [r for r in rooms if r!='-']==[*scene_rows,SCENE]and 'Family Room'not in rooms and 'Editor'not in rooms and 'Adoption Center'not in rooms,rooms
  listed=the_vase();assert not listed['held']and listed['rect']==filled['rect']and listed['area']=='Family Room',listed
  d=page.locator(PANEL);assert d.get_by_role('button',name='Send',exact=True).is_disabled();page.screenshot(path=str(out/f'vase-send-{runtime}-list.png'))
  d.get_by_role('button',name='Cancel',exact=True).click();page.locator('[data-vase-send]').wait_for(state='detached');wait(10);assert the_vase()==listed
  progress('room-list',rooms=rooms)
  # A right press on the flower opens it too. Kitchen, Send.
  flower=filled['flowers'][0]['rect'];open_list((flower[0]+flower[2])/2,flower[1]+8);d=page.locator(PANEL)
  d.get_by_role('option',name='Kitchen',exact=True).click();send=d.get_by_role('button',name='Send',exact=True);assert send.is_enabled();send.click()
  moved=sent(filled,'Kitchen');result['sentToKitchen']=moved;page.screenshot(path=str(out/f'vase-send-{runtime}-family-room-after.png'));progress('sent',room='Kitchen',vase=moved)
  go('Kitchen');wait(25);result['kitchen']=arrived(filled);page.screenshot(path=str(out/f'vase-send-{runtime}-kitchen.png'));progress('arrived',**result['kitchen'])
  in_kitchen=carry(result['kitchen']['vase'],600,600);result['kitchenCarried']=in_kitchen
  # Close the game, open it again: the Vase is where it was put down.
  wait(40);result['closed']=close_game(page,errors);assert not errors,errors;page.close()
  page,errors,poll,tick,wait=session(context,origin,runtime)
  reopened=the_vase();assert reopened['area']=='Kitchen'and reopened['id']==in_kitchen['id']and reopened['rect']==in_kitchen['rect'],{'before':in_kitchen,'after':reopened}
  assert [(f['module'],f['id'])for f in reopened['flowers']]==[(f['module'],f['id'])for f in in_kitchen['flowers']],reopened
  go('Kitchen');wait(25);here=the_vase();assert here['area']=='Kitchen'and len(here['flowers'])==1,here
  result['reopened']=here;page.screenshot(path=str(out/f'vase-send-{runtime}-reopened.png'));progress('reopened',vase=here)
  # On to the custom playscene by double-click.
  rooms=open_list(*vase_point(here));assert rooms[-2:]==['-',SCENE]and 'Kitchen'not in rooms and 'Family Room'in rooms,rooms
  page.locator(PANEL).get_by_role('option',name=SCENE,exact=True).dblclick();custom=sent(here,SCENE);result['sentToCustom']=custom;progress('sent',room=SCENE,vase=custom)
  go_custom(SCENE);wait(25);result['custom']=arrived(here);page.screenshot(path=str(out/f'vase-send-{runtime}-custom.png'));progress('arrived',**result['custom'])
  # Back to the Family Room with the keyboard.
  there=result['custom']['vase'];rooms=open_list(*vase_point(there));assert SCENE not in rooms and 'Kitchen'in rooms,rooms
  page.locator(PANEL).get_by_role('option',name='Family Room',exact=True).click();page.keyboard.press('Enter');home=sent(there,'Family Room');result['sentHome']=home;progress('sent',room='Family Room',vase=home)
  go('Family Room');wait(25);result['home']=arrived(there);carry(result['home']['vase'],600,600);page.screenshot(path=str(out/f'vase-send-{runtime}-home.png'))
  wait(40);assert not errors,errors
  profile=context.storage_state();return result,profile
 except Exception:
  if page:
   try:print(json.dumps({'stage':'vase-send-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'vases':native(page,VASES)}),flush=True);page.screenshot(path=str(out/f'vase-send-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def phone(browser,origin,runtime,out,profile):
 for entry in profile['origins']:entry['origin']=origin
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,storage_state=profile);result={'scope':'Chromium mobile emulation, not a physical device','layouts':[]};page=None
 try:
  page,errors,poll,tick,wait=session(context,origin,runtime);cdp=context.new_cdp_session(page)
  def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i}for i,x,y in points]})
  def tap_point(x,y):touch('touchStart',[(1,x,y)]);page.wait_for_timeout(120);touch('touchEnd',[])
  def tap(locator):
   locator.wait_for(state='visible');locator.scroll_into_view_if_needed();page.wait_for_timeout(80);r=locator.bounding_box();assert r;tap_point(r['x']+r['width']/2,r['y']+r['height']/2)
  def go(name):
   area=native(page,AREA);point=native(page,BUTTON,['global66aacc'if area=='Adoption Center'else'global66ab54',0x3c90 if area=='Adoption Center'else 0x3ca4,None]);tap_point(point['x'],point['y']);p=page.locator('[data-native-track-popup=true]');p.wait_for(state='visible');tap(p.get_by_role('menuitem',name=name,exact=True));until=time.monotonic()+120
   while native(page,AREA)!=name:
    assert time.monotonic()<until;page.wait_for_timeout(100)
   wait(25)
  def the_vase():
   found=native(page,VASES);assert len(found)==1,found;return found[0]
  go('Family Room');v=the_vase();assert v['area']=='Family Room'and len(v['flowers'])==1,v
  case=native(page,CASE_STATE)['rect'];assert case[3]<=v['rect'][1]or case[2]<=v['rect'][0]or case[0]>=v['rect'][2],{'case':case,'vase':v} # the Case does not cover the Vase
  t=native(page,STATE)['transform'];l,tp,r,b=v['rect'];x,y=t['left']+(l+r)/2*t['sx'],t['top']+(tp+(b-tp)*.75)*t['sy']
  # Without Lift a touch is the left button: a short touch on the Vase opens nothing.
  tap_point(x,y);wait(20);assert page.locator('[data-vase-send]').count()==0
  v=the_vase();t=native(page,STATE)['transform'];l,tp,r,b=v['rect'];x,y=t['left']+(l+r)/2*t['sx'],t['top']+(tp+(b-tp)*.75)*t['sy']
  tap(page.get_by_role('button',name='Lift / right-click',exact=True));assert page.locator('[data-touch-mode=lift]').count()==1
  tap_point(x,y);page.locator(PANEL).wait_for(state='visible',timeout=20000);page.wait_for_timeout(400)
  # The touch that opened the list ended over it: it chose nothing.
  assert page.locator(PANEL+' [role=option][aria-selected=true]').count()==0 and page.locator(PANEL).get_by_role('button',name='Send',exact=True).is_disabled()
  for width,height in [(390,844),(844,390)]:
   page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(400);m=page.evaluate(LAYOUT);d=m['dialog']
   assert d['x']>=-1 and d['x']+d['width']<=width+1 and d['y']>=-1 and d['y']+d['height']<=height+1,m
   assert m['font']=='16px'and all(row['height']>=43.9 for row in m['rows'])and all(bt['height']>=43.9 and bt['width']>=43.9 for bt in m['buttons']),m
   # Every room can be reached: the list scrolls inside the dialog, and Send and Cancel are on the screen.
   for bt in m['buttons']:assert bt['x']>=-1 and bt['x']+bt['width']<=width+1 and bt['y']>=-1 and bt['y']+bt['height']<=height+1,m
   assert m['list']['height']>=44 and m['list']['y']>=d['y']and m['list']['y']+m['list']['height']<=d['y']+d['height']+1,m
   page.screenshot(path=str(out/f'vase-send-{runtime}-phone-{width}x{height}.png'));result['layouts'].append({'viewport':[width,height],'dialog':d,'rows':len(m['rows']),'rowHeight':m['rows'][0]['height'],'buttons':m['buttons'],'list':m['list']})
  d=page.locator(PANEL);tap(d.get_by_role('option',name='Kitchen',exact=True));tap(d.get_by_role('button',name='Send',exact=True))
  page.locator('[data-vase-send]').wait_for(state='detached',timeout=20000);wait(5);after=the_vase();assert after['area']=='Kitchen'and len(after['flowers'])==1 and after['token']==v['token'],after
  result['sent']=after
  # An abrupt reload two seconds later (no Close): the room checkpoint alone kept the move.
  wait(50);page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}",timeout=600)
  kept=the_vase();assert kept['area']=='Kitchen'and kept['id']==after['id']and kept['rect']==after['rect']and[(f['module'],f['id'])for f in kept['flowers']]==[(f['module'],f['id'])for f in after['flowers']],{'before':after,'after':kept}
  result['reloaded']=kept;assert not errors,errors;return result
 except Exception:
  if page:
   try:print(json.dumps({'stage':'vase-send-phone-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'vases':native(page,VASES)}),flush=True);page.screenshot(path=str(out/f'vase-send-{runtime}-phone-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker')
 parser.add_argument('--config',choices=['default','hidden','disabled'],default='default');parser.add_argument('--phase',choices=['all','desktop','phone'],default='all');parser.add_argument('--out',type=Path,default=ROOT/'local/vase-send/check');args=parser.parse_args()
 out=args.out;out.mkdir(parents=True,exist_ok=True)
 keys={'default':([],[]),'hidden':(['vase.send'],[]),'disabled':([],['vase.send'])}[args.config]
 base=handler_for(load_project_assets(),runtime_config={'hidden':keys[0],'disabled':keys[1],'skipPregame':True})
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    origin=f'http://127.0.0.1:{server.server_port}';saved=out/f'vase-send-{args.runtime}-profile.json'
    if args.phase=='phone':result,profile={'runtime':args.runtime,'config':args.config},json.loads(saved.read_text())
    else:
     result,profile=desktop(browser,origin,args.runtime,out,args.config)
     if profile is not None:saved.write_text(json.dumps(profile))
    if profile is not None and args.phase!='desktop':result['phone']=phone(browser,origin,args.runtime,out,profile)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
 (out/f'vase-send-{args.runtime}-{args.config}-{args.phase}.json').write_text(json.dumps(result,indent=1))
 print(json.dumps({'stage':'vase-send-accepted','runtime':args.runtime,'config':args.config,'phase':args.phase,'rooms':result.get('rooms'),'phone':[(l['viewport'],l['rowHeight'])for l in result.get('phone',{}).get('layouts',[])]}),flush=True)
if __name__=='__main__':main()
