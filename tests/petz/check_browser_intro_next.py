"""The Welcome page (Discord and Files buttons, Play, no Help, the smaller logo, the changelog's history) and the
intro.next key, at real startup.

Default settings: Welcome is the last opening page and Play is the default; no Intro page shows Help; Done reads Play; the Welcome
page (Intro dialog 2006) alone carries the Discord push button, in Help's place and of the other buttons' size, which
opens the invitation in a new tab by click and by touch, and the Files button, which opens File Manager over the page
and lists a pet and a song stored before Run, as in the game (closed again, the page goes on); the page is larger than
its template, centred in the game area, its row centred; its logo is drawn two thirds as large and the box below it,
16 pixels in from the sides and 8 above the row, shows the changelog
(combined from web/content/changelog/), every entry headed by its date with its change lines, with a classic
scroll bar; each line after its type's mark, the Discord announcement's (tools/shared/publish_changelog_discord.py), in a
column of its own: the shipped lines with their own types, the fixture's plain-string lines as tweaks. A 40-entry
changelog (a fixture, given through a browser route) scrolls inside the box by the wheel, the
bar's arrow and thumb, the keyboard and, on a phone, by touch, and the dialog does not grow; the Run overlay has no
link. With PETZ_UI_HIDDEN=intro.next (the production deployment's keys), Files opens File Manager, it closes, and Play starts the game.
PETZ_UI_DISABLED=intro.next / PETZ_UI_HIDDEN=intro.next: Next is disabled (or
not shown), Play is the default button, Enter finishes the page and the game
starts without showing the gift page.
The Discord address is answered locally; nothing leaves the machine.
--chooser on gives the server the game chooser (PETZ_GAME_CHOOSER=true): the Welcome page then has a Games button
after Discord, the size of the others (seven buttons share the row), which opens the chooser's page /games/ in the
same tab, by click and by touch. --chooser off (the default here, whatever a local .env says): no Games button, and
everything above as stated.
"""
import sys
from server.shared.changelog import read_changelog
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,base64,json,struct,threading
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.test_rehoming import build_pet, pet_name
from tools.shared.publish_changelog_discord import MARKS
from datetime import date, timedelta

DISCORD='https://discord.gg/6YS8SAqZsV'
CHOOSER=False  # --chooser on: the server's game chooser
PAGE='[role=dialog][data-native-dialog-id="%d"]'
READ="""d=>{const box=e=>{const r=e.getBoundingClientRect();return[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];},shown=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden';};
 const buttons=Object.fromEntries([...d.querySelectorAll('button[data-native-control-id]')].map(b=>[b.textContent,{id:Number(b.dataset.nativeControlId),disabled:b.disabled,shown:shown(b),isDefault:b.classList.contains('nd-default'),box:box(b)}]));
 const link=d.querySelector('a[data-intro-discord]'),files=d.querySelector('button[data-intro-files]'),games=d.querySelector('[data-intro-games]'),notes=d.querySelector('[data-intro-changelog]'),version=d.querySelector('[data-intro-date]'),first=d.querySelector('[data-intro-entry]'),logo=d.querySelector('[data-native-control-id="6000"]');
 return{caption:d.querySelector('.nd-caption')?.textContent,buttons,focus:document.activeElement?.textContent??null,dialog:box(d),client:box(d.querySelector('canvas').parentElement),view:box(document.querySelector('[data-game-view]')),link:link&&{text:link.textContent,href:link.href,target:link.target,rel:link.rel,className:link.className,box:box(link)},games:games&&{tag:games.tagName,text:games.textContent,href:games.getAttribute('href'),target:games.target,className:games.className,box:box(games)},
  files:files&&{text:files.textContent,disabled:files.disabled,className:files.className,shown:shown(files),box:box(files)},logo:logo&&['left','top','width','height'].map(k=>Math.round(parseFloat(logo.style[k]))),
  version:version&&{text:version.textContent,box:box(version)},changes:first?[...first.querySelectorAll('[data-intro-change]')].map(e=>e.textContent):[],
  notes:notes&&{box:box(notes),local:['left','top','width','height'].map(k=>Math.round(parseFloat(notes.style[k]))),overflowY:getComputedStyle(notes).overflowY,className:notes.className,bar:notes.offsetWidth-notes.clientWidth,scroll:[notes.scrollHeight,notes.clientHeight],entries:[...notes.querySelectorAll('[data-intro-entry]')].map(e=>e.dataset.introEntry)}};}"""
# Each change line in the box: its type, its mark and words, and where its words start against the row (the mark's column).
TYPED="""d=>[...d.querySelectorAll('[data-intro-change]')].map(r=>{const [m,w]=r.children;return{type:r.dataset.introChangeType,mark:m.textContent,words:w.textContent,markWidth:Math.round(m.getBoundingClientRect().width),wordsLeft:Math.round(w.getClientRects()[0].left-r.getBoundingClientRect().left)};})"""
def typed_lines(dialog,expected):
 lines=dialog.evaluate(TYPED);shown=[(l['type'],l['mark'],l['words']) for l in lines]
 assert shown==[(t,MARKS[t]+' ',m) for t,m in expected] and all(abs(l['wordsLeft']-l['markWidth'])<=1 for l in lines),(shown[:3],expected[:3],lines[:3])
 return {t:sum(1 for l in lines if l['type']==t) for t in MARKS}
LOCAL='[data-browser-options="local-files"]'
# What the File Manager window lists in its chosen folder, and its usage line.
ROWS="""s=>{const w=document.querySelector(s+' [role=dialog]');return{rows:[...w.querySelectorAll('[data-local-files-list] [data-local-files-row]')].map(r=>r.innerText.replace(/\\s+/g,' ').trim()),usage:w.querySelector('[data-local-files-usage]')?.textContent??null};}"""
UNAVAILABLE=json.loads((ROOT/'web/content/ui-en.json').read_text(encoding='utf-8'))['localFiles.gameUnavailable']
# Before Run: a pet (made here by tests/test_rehoming.build_pet, named by test_rehoming.pet_name) in the pet store, as
# <its name>.pet, and a song of the player's in File Manager.
SEED="""async([pet,song,file])=>{const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),now=Math.floor(Date.now()/1000);
 const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),pets=await openBrowserNativePetStorage();
 try{await pets.commit({name:file,bytes:bytes(pet),stat:{ctime:now,mtime:now},expectedId:null});}finally{pets.close?.();}
 const lf=await import('/petz/browser-local-files-store.js'),store=await lf.openBrowserLocalFilesStore();
 try{await store.put({folder:'songz',name:'Tune.wav',bytes:bytes(song),stat:{ctime:now,mtime:now}});lf.setBrowserLocalFilesActive(localStorage,(await store.list()).length);}finally{store.close?.();}}"""
def wav(samples=400):
 data=bytes(128+(i*7)%64 for i in range(samples))
 return b'RIFF'+struct.pack('<I',36+len(data))+b'WAVEfmt '+struct.pack('<IHHIIHH',16,1,1,8000,8000,1,8)+b'data'+struct.pack('<I',len(data))+data
# A changelog of 40 entries (a fixture, not the shipped file), newest first.
HISTORY=json.dumps({'entries':[{'date':(date(2026,11,16)-timedelta(days=i)).isoformat(),'changes':[f'Change {k} of day {40-i}' for k in range(1,4)]} for i in range(40)]})

PHONE="""d=>{const box=e=>{const r=e.getBoundingClientRect();return[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];},client=d.querySelector('canvas').parentElement,marker=d.querySelector('[data-native-control-id="6000"]'),canvas=client.querySelector(':scope > canvas'),progress=document.querySelector('p[role=status][aria-live=polite]:not([data-game-status])');
 let picture=null;if(marker){const c=canvas.getBoundingClientRect(),k=c.width/parseFloat(canvas.width),x=parseFloat(marker.style.left),y=parseFloat(marker.style.top);picture=[Math.round(c.left+x*k),Math.round(c.top+y*k),Math.round(parseFloat(marker.style.width)*k),Math.round(parseFloat(marker.style.height)*k)];}
 return{fonts:[...client.querySelectorAll(':scope > .nd-static')].filter(e=>e.textContent.trim()&&getComputedStyle(e).display!=='none'&&e!==marker).concat([...client.querySelectorAll('[data-intro-changelog]')]).map(e=>getComputedStyle(e).fontSize),sideways:[getComputedStyle(client).overflowX,client.scrollLeft],picture,progress:progress&&!progress.hidden?getComputedStyle(progress).visibility:null};}"""

def serve(hidden,disabled):
 base=handler_for(load_project_assets(),runtime_config={'hidden':hidden,'disabled':disabled,'skipPregame':False},game_chooser=CHOOSER)
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def welcome(browser,origin,runtime,changelog=None,seed=False,**options):
 context=browser.new_context(**{'viewport':{'width':1200,'height':900},**options});context.route('https://discord.gg/**',lambda route:route.fulfill(status=200,content_type='text/html',body='<title>invitation</title>'))
 if changelog is not None:context.route('**/content/changelog.json',lambda route:route.fulfill(status=200,content_type='application/json',body=changelog,headers={'Cache-Control':'no-store'}))
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def idle():
  page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");page.wait_for_function("()=>entryModule.applicationSession?.snapshot().phase==='idle'",timeout=30000)
 page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));idle()
 if seed:page.evaluate(SEED,[base64.b64encode(build_pet()).decode(),base64.b64encode(wav()).decode(),pet_name()+'.pet']);page.reload();idle()  # the player's files, stored before Run
 assert page.get_by_role('link').count()==0 and 'Discord' not in page.locator('main').inner_text(),'the Run overlay must not carry the Discord link'
 run=page.get_by_role('button',name='Run',exact=True)
 if options.get('has_touch'):run.tap()
 else:run.click()
 dialog=page.locator(PAGE%2006);dialog.wait_for(timeout=300000);page.wait_for_timeout(500);return context,page,dialog,errors

def opens(context,page,dialog,touch=False):
 link=dialog.locator('a[data-intro-discord]')
 with context.expect_page(timeout=30000) as pending:
  if touch:link.tap()
  else:link.click()
 popup=pending.value;popup.wait_for_load_state('domcontentloaded');url=popup.url;assert url==DISCORD,url
 assert popup.evaluate('window.opener')is None;popup.close();assert dialog.is_visible();return url

def games_button(row,play):
 # Chooser off: the page has no Games button. On: a link drawn as the page's push buttons, after Discord, to /games/ in this tab.
 games=row['games']
 if not CHOOSER:assert games is None,games;return []
 assert games and games['tag']=='A' and games['text']=='Games' and games['href']=='/games/' and games['target']=='' and games['className']=='nd-push',games
 if play is not None:assert games['box'][1]==play[1] and games['box'][2:]==play[2:] and row['link']['box'][0]+row['link']['box'][2]<games['box'][0],(games,row['link'],play)
 return [games['box']]

def games_opens(browser,origin,runtime,**options):
 # Games opens the chooser in the same tab, whose Petz 5 tile leads back to /petz/.
 context,page,dialog,errors=welcome(browser,origin,runtime,**options);games=dialog.locator('a[data-intro-games]')
 with page.expect_navigation():
  if options.get('has_touch'):games.tap()
  else:games.click()
 page.wait_for_function("()=>document.querySelectorAll('a[data-game]').length===3");assert page.url==origin+'/games/' and len(context.pages)==1,(page.url,len(context.pages))
 tiles=[a.get_attribute('href') for a in page.locator('a[data-game]').all()];assert tiles==['/petz/','/oddballz/','/online/'],tiles
 assert not errors,errors;context.close();return page.url

def files_flow(page,dialog,out,name,touch=False,seeded=False):
 # Files opens File > File Manager... over the Intro page: on top and usable; its Close brings the page back.
 files=dialog.locator('button[data-intro-files]')
 if touch:files.tap()
 else:files.click()
 window=page.locator(LOCAL);window.wait_for(state='visible',timeout=60000);page.wait_for_timeout(800)
 listed=None
 if seeded:
  # It lists what the player has, as in the game: the pet (Petz, the folder it opens on) and the song (Music, the
  # player's own), and its usage line has no word of the game being out of reach.
  page.wait_for_function("([s,name])=>[...document.querySelectorAll(s+' [data-local-files-row]')].some(r=>r.innerText.includes(name))",arg=[LOCAL,pet_name()],timeout=60000)
  petz=page.evaluate(ROWS,LOCAL);assert any(r.startswith(pet_name()+' the ') for r in petz['rows']) and (petz['usage'] or '').startswith('Yours: 1 file,') and UNAVAILABLE not in petz['usage'],petz
  page.screenshot(path=str(out/f'files-{name}-petz.png'))
  music=page.locator(LOCAL+' [data-local-files-folders] [role=option]',has_text='Songz').first
  if touch:music.tap()
  else:music.click()
  page.wait_for_function("s=>[...document.querySelectorAll(s+' [data-local-files-row]')].some(r=>r.innerText.includes('Tune.wav'))",arg=LOCAL,timeout=60000)
  songs=page.evaluate(ROWS,LOCAL);assert any(r.startswith('Tune.wav') and r.endswith('Yours') for r in songs['rows']),songs
  page.screenshot(path=str(out/f'files-{name}-music.png'));listed={'petz':petz['rows'],'music':[r for r in songs['rows'] if r.startswith('Tune.wav')],'usage':petz['usage']}
 # Above the Welcome dialog: what lies at the window's centre (where the dialog is too) is the window's.
 seen=page.evaluate("""s=>{const w=document.querySelector(s+' [role=dialog]'),r=w.getBoundingClientRect(),d=document.querySelector('[role=dialog][data-native-dialog-id="2006"]').getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2),u=w.querySelector('[data-local-files-usage]');
  return{onTop:w.contains(e),overDialog:r.left+r.width/2>d.left&&r.left+r.width/2<d.right&&r.top+r.height/2>d.top&&r.top+r.height/2<d.bottom,title:w.getAttribute('aria-label'),box:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],usage:u?.textContent??null,reload:w.querySelector('[data-local-files-reload]')?.disabled??null,focusInside:w.contains(document.activeElement)};}""",LOCAL)
 assert seen['onTop'] and seen['overDialog'] and seen['title']=='File Manager',seen
 if listed:seen['listed']=listed
 folders=page.locator(LOCAL+' [data-local-files-folders] [role=option]')
 if folders.count()>1:
  second=folders.nth(1)
  if touch:second.tap()
  else:second.click()
  seen['folderChosen']=second.get_attribute('aria-selected')
 page.screenshot(path=str(out/f'files-{name}.png'))
 close=page.locator(LOCAL).get_by_role('button',name='Close window',exact=True)
 if touch:close.tap()
 else:close.click()
 window.wait_for(state='hidden',timeout=30000);assert dialog.is_visible() and dialog.get_by_role('button',name='Play',exact=True).is_enabled(),'the Welcome page is back'
 seen['dialogOnTop']=dialog.evaluate("d=>{const r=d.getBoundingClientRect();return d.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}");assert seen['dialogOnTop'],seen
 return seen

def history(browser,runtime,out):
 # The production deployment's keys and a 40-entry changelog: every entry in the box, which keeps its size and scrolls by every means.
 server=serve(['intro.next','intro.how_to_order'],[]);result={}
 try:
  for name,options in (('desktop',{}),('phone',{'viewport':{'width':390,'height':844},'is_mobile':True,'has_touch':True})):
   context,page,dialog,errors=welcome(browser,f'http://127.0.0.1:{server.server_port}',runtime,changelog=HISTORY,**options)
   if name=='phone':page.wait_for_timeout(400)
   row=dialog.evaluate(READ);notes=row['notes'];box=dialog.locator('[data-intro-changelog]');top=lambda:box.evaluate('n=>n.scrollTop')
   dates=[e['date'] for e in json.loads(HISTORY)['entries']]  # each entry is named by its date, newest first
   assert notes and notes['entries']==dates and notes['overflowY']=='scroll' and notes['className']=='nd-scroll' and notes['bar']>=12,notes
   assert notes['scroll'][0]>3*notes['scroll'][1] and row['version']['text']==dates[0],row
   typed=typed_lines(dialog,[('tweak',f'Change {k} of day {40-i}') for i in range(40) for k in range(1,4)])  # plain strings: tweaks
   d=row['dialog'];assert notes['box'][1]+notes['box'][3]<=min(b['box'][1] for b in row['buttons'].values() if b['shown'])+1 and d[1]+d[3]<=options.get('viewport',{'height':900})['height'],row
   steps={};b=box.bounding_box()
   if name=='desktop':
    page.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2);page.mouse.wheel(0,240);page.wait_for_timeout(400);steps['wheel']=top();box.evaluate('n=>{n.scrollTop=0;}')
    page.mouse.move(b['x']+b['width']-8,b['y']+b['height']-8);page.mouse.down();page.wait_for_timeout(300);page.mouse.up();page.wait_for_timeout(600);steps['arrow']=top();box.evaluate('n=>{n.scrollTop=0;}')  # the bar's down arrow, held a moment
    page.mouse.move(b['x']+b['width']-8,b['y']+16+4);page.mouse.down();page.mouse.move(b['x']+b['width']-8,b['y']+16+4+50,steps=6);page.mouse.up();page.wait_for_timeout(400);steps['drag']=top();box.evaluate('n=>{n.scrollTop=0;}')
    box.focus();page.keyboard.press('PageDown');page.wait_for_timeout(400);steps['keyboard']=top();steps['focused']=box.evaluate('n=>document.activeElement===n')
   else:
    # A finger drawn up the box (real touch events: the page sees touchstart, touchmove and touchend, and the browser scrolls).
    cdp=context.new_cdp_session(page);x,y=b['x']+b['width']/2,b['y']+b['height']*0.8
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    for i in range(1,9):cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y-i*12}]});page.wait_for_timeout(16)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.wait_for_timeout(800);steps['touch']=top()
   assert all(v>0 for k,v in steps.items() if k!='focused') and steps.get('focused',True),steps
   page.screenshot(path=str(out/f'history-{name}.png'));result[name]={'notes':notes,'dialog':row['dialog'],'steps':steps,'typed':typed}
   assert not errors,errors;context.close()
 finally:server.shutdown();server.server_close()
 return result

def run(browser,runtime,out):
 result={}
 # Default settings: the original page order, plus the Discord button and the changelog on the Welcome page only.
 server=serve([],[])
 try:
  context,page,dialog,errors=welcome(browser,f'http://127.0.0.1:{server.server_port}',runtime,seed=True);row=dialog.evaluate(READ);result['default']=row
  result['typed']=typed_lines(dialog,[(c['type'],c['message']) for e in read_changelog() for c in e['changes']])
  assert row['buttons']['Next']=={**row['buttons']['Next'],'disabled':True,'shown':True,'isDefault':False} and row['buttons']['Play']['isDefault'],row
  assert not row['buttons']['Help']['shown'] and row['buttons']['Help']['disabled'] and 'Done' not in row['buttons'],row
  link,play,order,box=row['link'],row['buttons']['Play']['box'],row['buttons']['How to Order']['box'],row['dialog']
  assert link and link['text']=='Discord' and link['href']==DISCORD and link['target']=='_blank' and link['rel']=='noopener noreferrer' and link['className']=='nd-push',link
  # In the button row, in Help's place (between Play and How to Order), the size of the other buttons, inside the dialog.
  assert link['box'][1]==play[1] and link['box'][2:]==play[2:] and play[0]+play[2]<link['box'][0] and link['box'][0]+link['box'][2]<order[0] and link['box'][0]+link['box'][2]<box[0]+box[2],(link,play,order,box)
  # Every button of the row inside the dialog, in its order, apart (the six share it when How to Order is shown).
  extra=games_button(row,play)
  lefts=[b['box'] for b in (row['buttons']['Next'],row['buttons']['Previous'],row['buttons']['Play'],row['files'],row['link'])]+extra+[row['buttons']['How to Order']['box']]
  assert all(box[0]<=x[0] and x[0]+x[2]<=box[0]+box[2] for x in lefts) and all(a[0]+a[2]<b[0] for a,b in zip(lefts,lefts[1:])),(lefts,box)
  # Play, Files, Discord, the same size, before How to Order; all six share the row without overlapping.
  files=row['files'];assert files and files['text']=='Files' and not files['disabled'] and files['className']=='nd-push' and files['box'][1]==play[1] and files['box'][2:]==play[2:] and play[0]+play[2]<files['box'][0] and files['box'][0]+files['box'][2]<link['box'][0],(files,link,play)
  # The logo two thirds as large (85 of 127 dialog units high), and the changelog box from just below it to above the buttons.
  assert row['logo'] and abs(row['logo'][3]-138)<=2 and row['notes']['local'][1]==row['logo'][1]+row['logo'][3]+8 and row['notes']['box'][1]+row['notes']['box'][3]<=play[1],row
  assert row['version'] and row['version']['text'][:10] == read_changelog()[0]['date'] and row['notes']['overflowY']=='scroll' and row['notes']['bar']>=12 and row['notes']['entries'],row
  # The page larger than its template (512 by 434) by about 200 by 180 pixels, centred in the visible game view,
  # which already excludes the native caption's top 26 rows; the box 16 pixels in from the client's sides, 8 above the row;
  # the row centred, evenly apart.
  d,c,v,n=row['dialog'],row['client'],row['view'],row['notes']['box']
  assert abs(d[2]-714)<=2 and abs(d[3]-617)<=2 and v[0]<=d[0] and d[0]+d[2]<=v[0]+v[2] and v[1]<=d[1] and d[1]+d[3]<=v[1]+v[3],(d,v)
  assert abs(d[0]+d[2]/2-(v[0]+v[2]/2))<=1 and abs(d[1]+d[3]/2-(v[1]+v[3]/2))<=1,(d,v)
  assert abs(n[0]-c[0]-16)<=1 and abs(c[0]+c[2]-n[0]-n[2]-16)<=1 and abs(play[1]-n[1]-n[3]-8)<=1,(n,c,play)
  shown=sorted([b['box'] for b in row['buttons'].values() if b['shown']]+[row['files']['box'],link['box']]+extra);gaps=[b[0]-a[0]-a[2] for a,b in zip(shown,shown[1:])]
  assert len(shown)==6+len(extra) and max(gaps)-min(gaps)<=1 and abs(shown[0][0]-c[0]-(c[0]+c[2]-shown[-1][0]-shown[-1][2]))<=2,(shown,c)
  result['opened']=opens(context,page,dialog);page.screenshot(path=str(out/'welcome-default.png'))
  result['files']=files_flow(page,dialog,out,'desktop',seeded=True)
  dialog.get_by_role('button',name='Play',exact=True).click();dialog.wait_for(state='detached',timeout=60000)
  assert page.locator(PAGE%2007).count()==0 and not errors,errors;context.close()
  context,page,dialog,errors=welcome(browser,f'http://127.0.0.1:{server.server_port}',runtime,viewport={'width':2552,'height':1274})
  row=dialog.evaluate(READ);result['largeViewport']=row;d,v=row['dialog'],row['view']
  assert v[0]<=d[0] and d[0]+d[2]<=v[0]+v[2] and v[1]<=d[1] and d[1]+d[3]<=v[1]+v[3],(d,v)
  assert abs(d[0]+d[2]/2-(v[0]+v[2]/2))<=1 and abs(d[1]+d[3]/2-(v[1]+v[3]/2))<=1,(d,v)
  page.screenshot(path=str(out/'welcome-large-viewport.png'))
  dialog.get_by_role('button',name='Play',exact=True).click();dialog.wait_for(state='detached',timeout=60000)
  assert not errors,errors;context.close()
  # A phone: the link opens by touch.
  context,page,dialog,errors=welcome(browser,f'http://127.0.0.1:{server.server_port}',runtime,seed=True,viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  result['phone']={}
  def phone(identity,name):
   node=page.locator(PAGE%identity);node.wait_for(timeout=60000);page.wait_for_timeout(400);row=node.evaluate(READ);row.update(node.evaluate(PHONE));result['phone'][name]=row
   # One readable column inside the screen: 16-pixel text, 44-pixel targets, the picture inside the panel, no startup line over it.
   d=row['dialog'];assert d[0]>=0 and d[1]>=0 and d[0]+d[2]<=391 and d[1]+d[3]<=845,row
   shown=[b for b in row['buttons'].values() if b['shown']];assert shown and all(b['box'][3]>=44 and b['box'][0]>=d[0] and b['box'][0]+b['box'][2]<=d[0]+d[2] for b in shown),row
   assert row['fonts'] and all(f=='16px' for f in row['fonts']) and row['sideways']==['hidden',0] and row['progress'] in ('hidden',None),row
   if row['picture']:assert row['picture'][0]>=d[0] and row['picture'][0]+row['picture'][2]<=d[0]+d[2]+1 and row['picture'][2]>200,row
   page.screenshot(path=str(out/f'phone-{name}.png'));return node,row
  dialog,row=phone(2006,'welcome');d=row['dialog'];assert row['link']['box'][3]>=44 and row['link']['box'][1]>=row['buttons']['Play']['box'][1] and d[0]<=row['link']['box'][0] and row['link']['box'][0]+row['link']['box'][2]<=d[0]+d[2],row
  files=row['files'];assert files and files['box'][3]>=44 and files['box'][1]>=row['buttons']['Play']['box'][1] and row['link']['box'][1]>=files['box'][1] and d[0]<=files['box'][0] and files['box'][0]+files['box'][2]<=d[0]+d[2],row
  for g in games_button(row,None):assert g[3]>=44 and g[1]>=row['link']['box'][1] and d[0]<=g[0] and g[0]+g[2]<=d[0]+d[2],row
  n=row['notes']['box'];assert row['notes'] and row['notes']['overflowY']=='scroll' and abs(min(b['box'][1] for b in row['buttons'].values() if b['shown'])-n[1]-n[3]-8)<=1 and n[0]>=d[0] and n[0]+n[2]<=d[0]+d[2],row
  result['openedByTouch']=opens(context,page,dialog,touch=True)
  result['filesByTouch']=files_flow(page,dialog,out,'phone',touch=True,seeded=True)
  dialog.get_by_role('button',name='How to Order',exact=True).tap();order,_=phone(2000,'order');order.get_by_role('button',name='OK',exact=True).tap();order.wait_for(state='detached',timeout=60000)
  dialog.get_by_role('button',name='Play',exact=True).tap();dialog.wait_for(state='detached',timeout=60000)
  assert page.locator(PAGE%2007).count()==0
  assert not errors,errors;context.close()
  if CHOOSER:
   origin=f'http://127.0.0.1:{server.server_port}';result['gamesOpened']=games_opens(browser,origin,runtime);result['gamesOpenedByTouch']=games_opens(browser,origin,runtime,viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 finally:server.shutdown();server.server_close()
 # intro.next disabled, then hidden: the Welcome page is the only startup page.
 for label,hidden,disabled in (('disabled',[],['intro.next']),('hidden',['intro.next'],[])):
  server=serve(hidden,disabled)
  try:
   context,page,dialog,errors=welcome(browser,f'http://127.0.0.1:{server.server_port}',runtime);row=dialog.evaluate(READ);result[label]=row
   assert row['buttons']['Next']['disabled'] and not row['buttons']['Next']['isDefault'] and row['buttons']['Next']['shown']==(label=='disabled'),row
   assert row['buttons']['Play']['isDefault'] and not row['buttons']['Play']['disabled'] and row['focus']=='Play' and row['buttons']['Previous']['disabled'],row
   assert row['link'] and row['link']['href']==DISCORD,row
   games_button(row,row['buttons']['Play']['box'])
   dialog.locator('[data-native-control-id="10001"]').evaluate('b=>b.click()');page.wait_for_timeout(1000)  # a script click; a disabled control ignores it
   assert dialog.is_visible() and page.locator(PAGE%2007).count()==0,'a disabled Next must not open the gift page'
   page.screenshot(path=str(out/f'welcome-{label}.png'))
   if label=='hidden':
    # The production deployment's keys: Files opens File Manager over the page, it closes, and Play starts the game.
    result['filesHidden']=files_flow(page,dialog,out,'hidden')
    dialog.get_by_role('button',name='Play',exact=True).click();dialog.wait_for(state='detached',timeout=60000)
    page.wait_for_function("()=>{const s=entryModule.applicationSession.snapshot();return s.error||s.phase==='playing'&&s.application.tick>=20;}",timeout=300000)
    state=page.evaluate('entryModule.applicationSession.snapshot()');assert state['phase']=='playing' and not state['error'],state;result['startedAfterFiles']=True
   if label=='disabled':
    # Enter is Play's: the page closes and the game starts with no further Intro page.
    page.keyboard.press('Enter');dialog.wait_for(state='detached',timeout=60000)
    page.wait_for_function("()=>{const s=entryModule.applicationSession.snapshot();return s.error||s.phase==='playing'&&s.application.tick>=20;}",timeout=300000)
    state=page.evaluate('entryModule.applicationSession.snapshot()');assert state['phase']=='playing' and not state['error'],state
    assert page.locator(PAGE%2007).count()==0;result['startedAfterPlay']=True
   assert not errors,errors;context.close()
  finally:server.shutdown();server.server_close()
 result['history']=history(browser,runtime,out)
 return result

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path);parser.add_argument('--chooser',choices=['on','off'],default='off')
 args=parser.parse_args();global CHOOSER;CHOOSER=args.chooser=='on';out=args.out or Path('local/intro-next')/args.runtime;out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'chooser':args.chooser,'scope':'Chromium; the Discord address is answered locally; phone is emulation','status':'running'}
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True,ignore_default_args=['--hide-scrollbars'])  # the box's scroll bar is drawn and takes presses
   try:result.update(run(browser,args.runtime,out));result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 print(json.dumps(result))
if __name__=='__main__':main()
