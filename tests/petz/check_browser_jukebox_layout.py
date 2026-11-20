"""Music Box Jukebox panel: classic list box layout, focus, button enabling and phone sizes.

Takes the Music Box from the Case with real mouse input, opens the lid and presses its
button, then asserts on the panel the browser actually laid out: the Tracks label is not
overlapped, the list shows whole rows with the classic highlight and scroll bar, nothing
overflows the window, focus stays inside it (Escape keeps working after clicks and keys),
the media-player row is Previous, one Play/Pause toggle that follows the game, Next and Repeat
(no Stop); panel playback outlasts the box's own play time; Repeat all (default) starts the list
again after the last track without the lid's sound, Repeat one keeps a track past its end, Repeat
off stops at the end of the list; a song started from the lid keeps its original play time; the
room's Mouse is kept in its holes (General Options, Mouse Holes Closed) so that only the check shuts the box; the
mode survives a reload and an old Loop value migrates; the volume trackbar takes the wheel, and at 390x844 and 844x390 with touch the panel fits the screen with reachable
44-pixel controls. Run once per runtime:
  .venv\\Scripts\\python.exe -X utf8 tests/petz/check_browser_jukebox_layout.py --runtime worker --out local/jukebox-ui/check-worker
"""
import argparse,json,threading,time,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start as start
from tests.petz.check_browser_native_goto import travel
from tests.petz.check_browser_native_scene_soak import Session
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.native_application_context import native, application_worker, wait_native
from tests.petz.check_browser_native_options import open_general, DIALOG
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_music_box_tracks import STATE
COUNTDOWN=r"""async(R,C,G,left)=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{manager:m}=R.owners;const a=m.actors.slice(0,m.actorCount).find(a=>a&&nativeFamilyRoomToyKind(a.execution?.field0)==='musicbox');a.execution.field3cac=left;return true;}"""
# The open panel's session is the only one the controller still answers.
JUKEBOX=r"""async R=>{for(let i=200;i>0;i--){const s=await R.jukebox.snapshot(i);if(s.available)return s;}return null;}"""
# Sounds of the box other than its song (the lid and button Foley) that are playing now.
FOLEY=r"""async R=>{const{nativeSoundCacheStorage}=await import('/petz/native-sound-cache-storage.js');const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,audio}=R.owners;const a=m.actors.slice(0,m.actorCount).find(a=>a&&nativeFamilyRoomToyKind(a.execution?.field0)==='musicbox');const mixer=h.token(a.execution.field28)>>>0,c=nativeSoundCacheStorage(w.getNativeSoundMixerGlobals()),rows=[];for(let i=0;i<c.count;i++){const row=c.slots[i],handle=Array.from(row.handle);if(!(handle[2]&255)||(handle[4]>>>0)!==mixer||String(row.field0).toLowerCase().includes('songz'))continue;if(audio.inspect(row.field120).playing)rows.push(String(row.field0));}return rows;}"""
# Records the events the Music Box pushes to the pets (PushEventToAllPetz 4cefd0) through the seam the toy modules read; off returns them.
EVENTS=r"""async(R,C,G,on)=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{createNativeAlpoDestruction}=await import('/petz/native-alpo-destruction.js');const w=R.owners.world;
if(!on){const log=w.notifyNativeToyEvent4cefd0?.log??null;delete w.notifyNativeToyEvent4cefd0;return log;}
const log=[];w.notifyNativeToyEvent4cefd0=(event,actor,other,value)=>{if(nativeFamilyRoomToyKind(actor?.execution?.field0)==='musicbox')log.push(event);return createNativeAlpoDestruction(w).notify(event,actor,other,value);};w.notifyNativeToyEvent4cefd0.log=log;return true;}"""
HOLES="R=>R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x3ef,1)[0]===1"
SHUT=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{manager:m}=R.owners;const a=m.actors.slice(0,m.actorCount).find(a=>a&&nativeFamilyRoomToyKind(a.execution?.field0)==='musicbox');a.execution.flag3c70=1;return true;}"""
# Rectangles of the laid-out panel (page pixels). The list's frame is its parent (the sunken edge).
LAYOUT=r"""()=>{const o=document.querySelector('[data-jukebox]');if(!o)return null;const d=o.querySelector('[role=dialog]'),R=b=>({left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height}),r=e=>R(e.getBoundingClientRect());
const list=d.querySelector('[role=listbox]'),rows=[...list.querySelectorAll('[role=option]')],sel=rows.find(x=>x.getAttribute('aria-selected')==='true'),body=d.querySelector(':scope>.nd-scroll'),caption=d.querySelector('.nd-caption');
const label=[...d.querySelectorAll('div')].find(e=>e.childElementCount===0&&e.textContent==='Tracks'),range=document.createRange();range.selectNodeContents(label);
const dr=d.getBoundingClientRect(),outside=[...d.querySelectorAll('*')].filter(e=>!list.contains(e)||e===list).filter(e=>{const b=e.getBoundingClientRect();return (b.width||b.height)&&(b.left<dr.left-0.5||b.top<dr.top-0.5||b.right>dr.right+0.5||b.bottom>dr.bottom+0.5);}).map(e=>e.tagName+':'+e.textContent.slice(0,16));
const lcs=getComputedStyle(list),scs=sel&&getComputedStyle(sel),a=document.activeElement;
return{viewport:[innerWidth,innerHeight],dialog:R(dr),caption:r(caption),label:R(range.getBoundingClientRect()),frame:r(list.parentElement),list:{...r(list),client:list.clientHeight,clientWidth:list.clientWidth,offsetWidth:list.offsetWidth,scrollHeight:list.scrollHeight,outline:lcs.outlineStyle,classes:list.className},
rowHeights:[...new Set(rows.map(x=>x.getBoundingClientRect().height))],selected:sel?{text:sel.textContent,background:scs.backgroundColor,color:scs.color,...r(sel)}:null,
body:{scrollHeight:body.scrollHeight,clientHeight:body.clientHeight,scrollWidth:body.scrollWidth,clientWidth:body.clientWidth},outside,
close:r(d.querySelector('.nd-close')),buttons:Object.fromEntries([...d.querySelectorAll('.nd-push')].map(b=>[b.dataset.jukeboxControl||b.textContent,{disabled:b.disabled,text:b.textContent,label:b.getAttribute('aria-label'),title:b.title,repeat:b.dataset.jukeboxRepeat||null,svg:!!b.querySelector('svg path'),...r(b)}])),
active:a===list?'list':a?.closest?.('[data-jukebox]')?(a.textContent||a.getAttribute('aria-label')||a.tagName):'outside:'+a?.tagName,status:d.querySelector('[role=status]').textContent,error:d.querySelector('[role=alert]').textContent};}"""
def child():
 p=argparse.ArgumentParser();p.add_argument('--child',action='store_true');p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);args=p.parse_args()
 result={'runtime':args.runtime,'checks':[]};save=lambda:(args.out/'evidence.json').write_text(json.dumps(result,indent=1,default=str),encoding='utf-8')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   # Headless Chromium hides scroll bars by default; the classic list scroll bar is part of what is checked.
   browser=pw.chromium.launch(channel='msedge',headless=True,ignore_default_args=['--hide-scrollbars']);context=browser.new_context(viewport={'width':1200,'height':900},has_touch=True);page=None;closed=False
   try:
    page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',args.runtime);result['observedRuntime']='worker' if application_worker(page) is not None else 'main';assert result['observedRuntime']==args.runtime
    session=Session.__new__(Session);session.page=page;session.context=context;session.errors=errors;session.notices=[];session.dialogs=[];session.log=print;session.limited=True;session.runtime=args.runtime
    def prepare():
     # The room's Mouse bumps the toys it runs into and uses one in four of them (MouseSprite::BumpAnyToys 52e200); for the Music Box
     # that shuts the lid and picks a random song, which ended this check's playback steps in some runs. General Options' Mouse Holes
     # Closed (the original's own box, Shell +3ef) keeps the Mouse in; the choice is saved with the profile, so it holds after the
     # reload too. Nothing else here can use the box: the profile has no pets and the Family Room has no host characters.
     if not native(page,HOLES):
      open_general(page);box=page.locator(DIALOG+' [data-native-control-id="1019"]');box.wait_for(state='visible');box.click()
      page.locator(DIALOG+' [data-native-control-id="1"]').click();page.locator(DIALOG).wait_for(state='detached');wait_native(page,HOLES)
     travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
     if (native(page,STATE) or {}).get('inArea'):return
     row=native(page,CASE_ROW,'Music Box.toy')
     for _ in range(4):
      if row:break
      nav=native(page,NAV,'Music Box.toy');assert nav['index']>=0,nav;session.move(*centre(nav['knob']));page.mouse.down();session.wait(3)
      for _ in range(6):
       nav=native(page,NAV,'Music Box.toy');target=min(nav['max']-.1,nav['index']//nav['columns']+.5);session.move(nav['start']+(nav['end']-nav['start'])*target/nav['max'],centre(nav['knob'])[1],1)
       if native(page,CASE_ROW,'Music Box.toy'):break
      page.mouse.up();session.wait(5);row=native(page,CASE_ROW,'Music Box.toy')
     assert row;session.move(row['x'],row['y']);page.mouse.down();session.wait(3);session.move(750,500,steps=12,ticks=6);page.mouse.up();session.wait(30);session.rest();assert native(page,STATE)['inArea']
    def click(rect):session.move(*centre(rect),ticks=0);page.mouse.down();page.wait_for_timeout(150);page.mouse.up()
    prepare()
    if not native(page,STATE)['open']:click(native(page,STATE)['lid']);session.wait(12)
    assert native(page,STATE)['open']
    panel=page.locator('[data-jukebox]');listbox=panel.locator('[role=listbox]');track=lambda name:panel.get_by_role('option',name=name,exact=True);button=lambda name:panel.get_by_role('button',name=name,exact=True)
    def open_panel():
     st=native(page,STATE);assert st['open'] and native(page,HOLES),('the box shut without this check or a Mouse shutting it',st)
     click(native(page,STATE)['button']);panel.wait_for(state='visible',timeout=10000);page.wait_for_timeout(400);return layout()
    def layout():return page.evaluate(LAYOUT)
    def engine(predicate,what,limit=10):
     deadline=time.monotonic()+limit
     while True:
      value=native(page,STATE);assert not errors,errors
      if predicate(value):return value
      assert time.monotonic()<=deadline,{'timeout':what,'state':value};page.wait_for_timeout(50)
    def settled(predicate,what,limit=5):
     deadline=time.monotonic()+limit
     while True:
      value=layout()
      if value and predicate(value):return value
      assert time.monotonic()<=deadline,{'timeout':what,'layout':value};page.wait_for_timeout(50)
    def check(name,value):result['checks'].append(name);print('ok',name,flush=True);return value
    def shot(name):page.screenshot(path=str(args.out/f'{name}.png'))
    def classic(l,rows_max=8):
     row=l['rowHeights'];assert len(row)==1,row;row=row[0];rows=l['list']['client']/row
     assert rows==int(rows) and 3<=rows<=rows_max,('whole rows',l['list'],row);assert l['frame']['top']>=l['label']['bottom'],('label overlapped by list frame',l['label'],l['frame'])
     assert l['label']['top']>=l['caption']['bottom'],l;assert not l['outside'],l['outside'];assert l['body']['scrollWidth']<=l['body']['clientWidth'],l['body'];assert l['list']['outline']=='none',l['list']
     assert 'nd-scroll' in l['list']['classes'] and l['list']['offsetWidth']-l['list']['clientWidth']==16,('classic scroll bar',l['list'])
     assert l['selected'] and l['selected']['background']=='rgb(10, 36, 106)' and l['selected']['color']=='rgb(255, 255, 255)',l['selected']
     assert l['list']['top']-0.5<=l['selected']['top'] and l['selected']['bottom']<=l['list']['bottom']+0.5,('selected row visible',l['selected'],l['list'])
     return row,int(rows)
    # Desktop.
    l=open_panel();shot('desktop-open');result['desktop']=l;row,rows=classic(l);assert (row,rows)==(13,8),(row,rows);assert l['body']['scrollHeight']<=l['body']['clientHeight'],l['body'];assert l['active']=='list',l['active'];check('desktop classic list box',l)
    state=native(page,STATE);names=page.evaluate("()=>[...document.querySelectorAll('[data-jukebox] [role=option]')].map(r=>r.textContent)");assert names==[p.rsplit('\\',1)[-1][:-4] for p in state['paths']],names
    target=3 if state['index']!=3 else 4;track(names[target]).click();engine(lambda s:s['index']==target and s['playing'],'click selects');l=settled(lambda l:l['selected']['text']==names[target],'click mark');assert l['active']=='list',l['active']
    page.keyboard.press('ArrowDown');engine(lambda s:s['index']==target+1,'ArrowDown');page.keyboard.press('End');engine(lambda s:s['index']==len(names)-1,'End');l=settled(lambda l:l['selected']['text']==names[-1],'End mark');classic(l);assert l['active']=='list',l['active'];shot('desktop-end')
    page.keyboard.press('Escape');panel.wait_for(state='detached');check('Escape closes after clicks and keys',None)
    l=open_panel();classic(l);assert l['selected']['text']==names[-1],l['selected'];check('reopening scrolls the selected last track into view',l)
    page.keyboard.press('Home');engine(lambda s:s['index']==0,'Home');l=settled(lambda l:l['selected']['text']==names[0],'Home mark');classic(l);check('click and keys select, focus stays in the list',l)
    page.keyboard.press('Escape');panel.wait_for(state='detached')
    l=open_panel();icons=[k for k in l['buttons'] if k!='Close'];assert icons in (['previous','play','next','repeat'],['previous','pause','next','repeat']),icons
    assert panel.get_by_role('button',name='Stop',exact=True).count()==0
    for k in icons:assert l['buttons'][k]['svg'] and l['buttons'][k]['text']=='' and l['buttons'][k]['label'] and l['buttons'][k]['title']==l['buttons'][k]['label'],l['buttons'][k]
    repeat=lambda:layout()['buttons']['repeat']
    assert repeat()['label']=='Repeat: all' and repeat()['repeat']=='all' and native(page,JUKEBOX)['repeat']=='all',('Repeat all by default',repeat())
    if l['status']!='Playing':button('Play').click()  # the box's own play time may have ended the song
    l=settled(lambda l:l['status']=='Playing' and 'pause' in l['buttons'],'playing shows Pause')
    button('Pause').focus();page.keyboard.press('Space');l=settled(lambda l:l['status']=='Paused' and 'play' in l['buttons'],'paused shows Play');assert l['active']=='Play',('focus stays on the toggle',l['active']);shot('desktop-paused')
    button('Play').click();l=settled(lambda l:l['status']=='Playing' and 'pause' in l['buttons'],'resumed shows Pause');assert native(page,JUKEBOX)['driven'] is True
    native(page,COUNTDOWN,5);page.wait_for_timeout(1500);st=native(page,STATE);assert layout()['status']=='Playing' and st['playing'] and st['countdown']>60,('the box play time does not end panel playback',st)
    check('one Play/Pause toggle, no Stop; panel playback outlasts the box play time',st['countdown'])
    last=len(names)-1;native(page,EVENTS,True);track(names[last]).click();engine(lambda s:s['index']==last and s['playing'],'last track plays');shot('desktop-repeat-all')
    deadline=time.monotonic()+25;foley=[]
    while True:
     st=native(page,STATE);foley+=native(page,FOLEY)
     if st['index']==0 and st['playing']:break
     assert time.monotonic()<deadline,('Repeat all wraps to the first track',st);page.wait_for_timeout(50)
    for _ in range(10):foley+=native(page,FOLEY);page.wait_for_timeout(50)
    seen=native(page,EVENTS,False);assert not foley and layout()['status']=='Playing',('no lid or button sound when the playlist moves on',foley)
    assert seen.count(17)==1 and all(e in (13,17) for e in seen),('event 17 for the picked track only: the list moving on between two ordinary songs tells the pets nothing',seen)
    check('Repeat all: after the 6.2-second last track the list starts again, without the lid sound or an event 17',seen)
    # The pets are told of a song start (event 17) when the player starts one, and when the list moves on by itself only if the love
    # class changes: not from one love song to the next, but from an ordinary song to a love song.
    one='LovePiano';i1=names.index(one);assert names[i1+1].lower().startswith('love'),names;settled(lambda l:l['selected']['text']==names[0],'wrap shown');native(page,EVENTS,True);track(one).click();engine(lambda s:s['index']==i1 and s['playing'] and s['love'],'love song picked')
    st=engine(lambda s:s['index']==i1+1 and s['playing'],'the list moves on from the 5.8-second love song',limit=20);seen=native(page,EVENTS,False)
    assert st['love'] and seen.count(17)==1 and all(e in (13,17) for e in seen),('event 17 for the picked love song, none for the love song after it; event 13 only from the play time',seen,st)
    before=names[i1-2];assert not before.lower().startswith('love') and names[i1-1].lower().startswith('love'),names;settled(lambda l:l['selected']['text']==names[i1+1],'advance shown');native(page,EVENTS,True)
    track(before).click();engine(lambda s:s['index']==i1-2 and s['playing'] and not s['love'],'the song before the love songs picked');st=engine(lambda s:s['index']==i1-1 and s['playing'],'the list reaches the first love song by itself',limit=30);told=native(page,EVENTS,False)
    assert st['love'] and told.count(17)==2 and all(e in (13,17) for e in told),('event 17 for the picked song and for the love song the list reached',told,st)
    check('the list moving on tells the pets only of a change of the love class (event 17)',[seen,told])
    # The original's Play Sound Effects option stops the song (the port shows no control for it; a stored value still applies): the box plays
    # silently, the status says so and the list waits. Sound Options' Mute and volumes are page output only and do not hold the list.
    quiet=native(page,'R=>R.soundOptions.snapshot()');assert quiet['soundEffects'] is True and quiet['muted'] is False,quiet
    try:
     settled(lambda l:l['selected']['text']==names[i1-1],'advance shown');native(page,'R=>R.soundOptions.apply({soundEffects:false})');track(one).click();st=engine(lambda s:s['index']==i1 and s['playing'] and not s['sound'],'silent box')
     l=settled(lambda l:l['status']=='Playing (game sounds are off)' and 'pause' in l['buttons'],'silent status');shot('desktop-game-sounds-off');page.wait_for_timeout(8000);st=native(page,STATE)
     assert st['index']==i1 and st['playing'] and not st['sound'] and layout()['status']=='Playing (game sounds are off)',('with the game sounds off the 5.8-second track is not followed',st)
    finally:native(page,'R=>R.soundOptions.apply({soundEffects:true})')
    settled(lambda l:l['status']=='Playing','sound back on');native(page,'R=>R.soundOptions.apply({muted:true,effectsVolume:0})')
    try:engine(lambda s:s['index']==i1+1 and s['playing'] and s['sound'],'muted output: the list still moves on',limit=20)
    finally:native(page,'R=>R.soundOptions.apply({muted:false,effectsVolume:%d})'%quiet['effectsVolume'])
    check('game sounds off: silent, said so, list waits; sound back on or Mute: the list moves on',None)
    button('Repeat: all').click();assert settled(lambda l:l['buttons']['repeat']['repeat']=='one','Repeat one')['buttons']['repeat']['label']=='Repeat: one'
    assert page.evaluate("localStorage.getItem('petz-port.jukebox-loop')")=='one' and native(page,JUKEBOX)['repeat']=='one'
    one='LovePiano';i1=names.index(one);track(one).click();engine(lambda s:s['index']==i1 and s['playing'],'Repeat one track plays');native(page,COUNTDOWN,5);shot('desktop-repeat-one')
    page.wait_for_timeout(9000);st=native(page,STATE);assert st['index']==i1 and st['playing'] and layout()['status']=='Playing',('Repeat one keeps the track',st)
    check('Repeat one keeps the 5.8-second track past its end and past the box play time',None)
    button('Repeat: one').click();assert settled(lambda l:l['buttons']['repeat']['repeat']=='off','Repeat off')['buttons']['repeat']['label']=='Repeat: off'
    assert page.evaluate("localStorage.getItem('petz-port.jukebox-loop')")=='off' and native(page,JUKEBOX)['repeat']=='off'
    began=time.monotonic();track(names[last]).click();engine(lambda s:s['index']==last and s['playing'],'last track plays')
    l=settled(lambda l:l['status']=='Stopped' and 'play' in l['buttons'],'Repeat off stops at the end of the list',limit=20);played=time.monotonic()-began;st=native(page,STATE)
    assert 4<played<16 and not st['playing'] and st['open'] and st['index']==last,(played,st);shot('desktop-repeat-off-ended')
    check('Repeat off: the list ends after its last track and the toggle shows Play',round(played,1))
    volume=panel.get_by_role('slider');before=native(page,'R=>R.soundOptions.snapshot()')['musicVolume'];box=volume.bounding_box();page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
    page.mouse.wheel(0,100 if before==0 else -100);expected=before+1 if before==0 else before-1;deadline=time.monotonic()+5
    while native(page,'R=>R.soundOptions.snapshot()')['musicVolume']!=expected:assert time.monotonic()<deadline,'wheel volume';page.wait_for_timeout(50)
    check('wheel moves the music volume one step',expected)
    o=layout()['dialog'];page.mouse.click(max(2,o['left']-40),o['top']+20);page.wait_for_timeout(200);assert layout()['active']!='outside:BODY',layout()['active'];page.keyboard.press('Escape');panel.wait_for(state='detached');check('press beside the window keeps focus',None)
    open_panel();native(page,SHUT);panel.wait_for(state='detached',timeout=5000);session.wait(30);click(native(page,STATE)['lid']);engine(lambda s:s['open'] and s['playing'],'reopened lid');check('panel closes when the Music Box shuts under it',None)
    l=open_panel();jb=native(page,JUKEBOX);assert jb['driven'] is False and l['status']=='Playing',('a song started from the lid is not driven by the panel',jb)
    native(page,COUNTDOWN,5);settled(lambda l:l['status']=='Stopped' and 'play' in l['buttons'],'the lid-started song ends with the box play time');assert native(page,STATE)['index']==jb['index']
    check('a song started from the lid keeps its original play time; opening the panel changes nothing',None);page.keyboard.press('Escape');panel.wait_for(state='detached')
    # Phones (touch emulation; the page fits the 1024x768 game and the panel uses the screen).
    result['phones']={}
    for width,height in [(390,844),(844,390)]:
     page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(800);l=open_panel();shot(f'phone-{width}x{height}')
     row,rows=classic(l);assert row==40,row;d=l['dialog'];assert d['left']>=0 and d['top']>=0 and d['right']<=width and d['bottom']<=height,('dialog on screen',d)
     assert l['close']['width']>=44 and l['close']['height']>=44,l['close'];assert all(b['height']>=44 for b in l['buttons'].values()),l['buttons']
     media=[b for k,b in l['buttons'].items() if k!='Close'];assert len(media)==4 and all(b['width']>=44 and b['height']>=44 for b in media) and len({b['top'] for b in media})==1 and media[-1]['right']<=d['right'],('media row: 44-pixel icons on one row',media)
     for control in [listbox,*panel.locator('.nd-push').all(),panel.get_by_role('slider')]:
      control.scroll_into_view_if_needed();box=control.bounding_box();x,y=box['x']+box['width']/2,box['y']+box['height']/2;assert 0<=x<=width and 0<=y<=height,('reachable',box)
     listbox.scroll_into_view_if_needed();state=native(page,STATE);lb=listbox.bounding_box();inside=lambda r:r and lb['y']<=r['y'] and r['y']+r['height']<=lb['y']+lb['height'] and r['y']+r['height']<=height
     pick=next(i for i,n in enumerate(names) if i!=state['index'] and inside(track(n).bounding_box()))  # a row the list shows
     box=track(names[pick]).bounding_box();page.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2);engine(lambda s:s['index']==pick,'tap selects')
     if width==390:
      for _ in range(3):
       r=panel.locator('[data-jukebox-control=repeat]').bounding_box();page.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2);page.wait_for_timeout(300);shot(f'phone-{width}x{height}-repeat-{layout()["buttons"]["repeat"]["repeat"]}')
     result['phones'][f'{width}x{height}']={'layout':l,'rows':rows};check(f'phone {width}x{height}: fits, whole rows, 44-pixel targets, tap selects',rows)
     c=panel.locator('.nd-close').bounding_box();page.touchscreen.tap(c['x']+c['width']/2,c['y']+c['height']/2);panel.wait_for(state='detached')
    l=open_panel();page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(800);l=layout();d=l['dialog'];assert d['right']<=390 and d['bottom']<=844 and d['left']>=0 and d['top']>=0,d;classic(l);shot('phone-rotated-while-open')
    check('panel refits when the screen turns while it is open',d);page.keyboard.press('Escape');panel.wait_for(state='detached')
    page.set_viewport_size({'width':1200,'height':900});page.wait_for_timeout(500)
    # Repeat survives a reload (off, from the steps above): close the game, start a new page in the same browser profile.
    assert page.evaluate("localStorage.getItem('petz-port.jukebox-loop')")=='off'
    assert not errors,errors;result['closeBeforeReload']=close_game(page,poll);page.close()
    page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',args.runtime);session.page=page;session.errors=errors;panel=page.locator('[data-jukebox]')
    prepare()
    if not native(page,STATE)['open']:click(native(page,STATE)['lid']);session.wait(12)
    l=open_panel();assert l['buttons']['repeat']['repeat']=='off' and native(page,JUKEBOX)['repeat']=='off',('Repeat off after reload',l['buttons']['repeat']);shot('desktop-after-reload');page.keyboard.press('Escape');panel.wait_for(state='detached')
    for old,mode in (('true','all'),('false','off')):
     page.evaluate(f"localStorage.setItem('petz-port.jukebox-loop','{old}')");l=open_panel();assert l['buttons']['repeat']['repeat']==mode and native(page,JUKEBOX)['repeat']==mode,(old,l['buttons']['repeat']);page.keyboard.press('Escape');panel.wait_for(state='detached')
    check('Repeat survives a reload; a stored Loop true or false opens as Repeat all or off',None)
    assert not errors,errors;result['close']=close_game(page,poll);closed=True;result['passed']=True
   except BaseException as error:
    result['failure']=repr(error)
    if page:
     try:page.screenshot(path=str(args.out/'failure.png'));result['failureLayout']=page.evaluate(LAYOUT)
     except Exception as capture:result['captureError']=repr(capture)
    raise
   finally:
    if page and not closed:
     try:
      if page.locator('[data-jukebox]').count():page.keyboard.press('Escape')
      result['failureClose']=close_game(page,poll)
     except Exception as e:result['closeError']=str(e)
    save()
    for owner in (context,browser):
     try:owner.close()
     except Exception as error:result.setdefault('cleanupErrors',[]).append(str(error))
    save()
 finally:server.shutdown();server.server_close()
 print('passed',args.runtime,flush=True)
def main():
 import subprocess
 p=argparse.ArgumentParser();p.add_argument('--runtime',choices=['worker','main'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args()
 if a.child:return child()
 a.out=a.out.resolve();assert not a.out.exists(),'Fresh output required';a.out.mkdir(parents=True);begin=time.monotonic();timed=False
 with (a.out/'run.log').open('w',encoding='utf8') as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT)
  try:code=proc.wait(timeout=480)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':round(time.monotonic()-begin,1)};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
