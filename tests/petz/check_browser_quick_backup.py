"""The menu bar's download and save icons (port additions): File > Back Up... and Save Petz in one press each, a pair at
the right end of the game's menu bar.

Own servers on free ports, one per deployment setting; Edge headless; --runtime main|worker; evidence and screenshots
in --out. Every pet, photo and file is made by the check in a fresh browser profile.
- Before play (the idle page, no game): no icon, in the idle File menu bar or the touch bar; the idle File menu has
  Picture Gallery..., Back Up... and Restore..., and neither File Manager... nor Save Petz (the page's own File menu
  omits both: petz/interface/menus.md, Download and save icons).
- Desktop (1200x900, mouse), in play: the menu bar ends with the download icon, then 6 pixels further the save icon, its
  right edge on the bar's, or, where the browser lets a page fill the screen, 6 pixels left of the Full screen icon
  that then ends the bar; on the row of File, Options, Web and Help; each 24 by 22 with a 16 by 16 picture (the arrow
  into a tray; the floppy disk), a menuitem named and titled "Download a backup of your Petz" and "Save Petz". The File
  menu has Back Up... and Restore... and no Save Petz. Under the pointer an icon shows a raised edge, pressed a sunken
  one with the picture one pixel down and right; a press moved off it does nothing. Tab goes File, Options, Web, Help,
  the download icon, the save icon; on each the arrow keys and Alt open nothing and leave the focus there, Escape takes
  it to File.
- The save icon: a pet adopted in the Adoption Center (Pick A Pet, Adopt Now, the naming dialogs), then one press: the
  status box says Save Petz's "Saved <n> pet(s) in this browser.", the pet files are stored, nothing downloads, and the
  icon was busy meanwhile ("Saving…", disabled). Enter and Space on it save again (Space takes no photo), download
  nothing and leave the focus on it.
- Content: a photo taken with the Space bar and saved from the Petz Photo dialog.
- The download icon: Enter and Space each download a backup (Space takes no photo) and the focus stays on it. With the
  game paused (Options > Game Speed > Pause), File > Back Up...'s link and then one press of the icon download ZIPs
  with the same members in the same order and the same bytes, apart from timestamps: the file name, each file's times
  in backup.json, and the neglect ledger's times in Settings/storage.json (hence that member's SHA-256 and size in
  backup.json). The pet and the photo are in it with their stored bytes; the name has Back Up's form. The status box
  says "Backup downloaded (<size>): ...", the size being the downloaded ZIP's.
- A double press, then a third press, while the backup is held unfinished: the download icon is disabled and busy
  (aria-busy, the hourglass picture, a sunken edge, the progress cursor) and the save icon disabled, one backup is
  being made and exactly one ZIP downloads.
- When the press's user activation has run out (navigator.userActivation made to say so), the press opens File >
  Back Up...'s window with the made file's link, and that link downloads the same backup.
- A backup that fails (the page's File constructor made to throw for it) shows File > Back Up...'s own message, the
  same text as through File > Back Up....
- After File > Exit no icon remains.
- Deployment settings, each its own server and profile: menu.save_now hidden with menu.back_up_now disabled (no save
  icon; File > Save Petz is back and saves; the download icon greyed at the bar's end, a press downloads nothing);
  menu.save_now disabled with menu.back_up_now hidden (the save icon greyed at the bar's end, a press saves nothing;
  File > Save Petz is back, usable); command.61402 and toolbar.back_up disabled (both icons greyed, File > Save Petz and
  Back Up... disabled); toolbar.save_pets and menu.file.back_up hidden (no icons, no Save Petz or Back Up... row).
- Phone sizes 390x844 and 844x390 (touch emulation), in play: the menu bar keeps its height and has no icons; the touch
  bar's two 44-pixel buttons, download then save, are on the screen, outside the game, side by side at least 12 pixels
  apart; a tap on the save button gives Save Petz's notice and no download, a tap on the download button downloads a
  backup.
- Narrow windows without touch, 390x844 and 844x390: the fitted game's menu bar ends with the pair inside it, the save
  icon at its right end, right of Help and clear of it, 6 pixels apart; a press of the save icon saves.
Chromium emulation only; no physical phone; Safari's and Firefox's download rules are not exercised.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,hashlib,io,json,re,threading,time,traceback,zipfile
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_photo_formats import adopt,take,keep as save
from tests.petz.built_pets import names as test_pet_names
from tests.petz.check_browser_game_speed import choose
from tests.petz.check_browser_player_backup import STORES
from tests.petz.check_browser_touch_bar import PROBE,outside,touch
from tests.petz.native_manual_close import GAME_FILE_MENU,request_close
from tests.petz.backup_window_download import press_download,download_button,BACKUP_ROW,UI
import tests.petz.check_browser_native_photo as photo

SAVE_LABEL='Save Petz';LABEL='Download a backup of your Petz'
BAR='[data-native-window-class] > [role=menubar]'
SAVE=BAR+' > [data-port-command="save-now"]'
ICON=BAR+' > [data-port-command="back-up-now"]'
TOUCH_SAVE='[data-touch-bar] [data-mobile-files] > [data-port-command="save-now"]'
TOUCH='[data-touch-bar] [data-mobile-files] > [data-port-command="back-up-now"]'
NAME=re.compile(r'^petz-player-backup-\d{8}T\d{6}\.\d{3}Z\.zip$')
SAVED=re.compile(r'^Saved [1-9][0-9]* pets? in this browser\.$')
NEGLECT='petz-native.application.v1:neglect-timing'
# An icon's place and look; null when there is none. last: nothing follows it but the Full screen icon; end: where the
# pair's right edge belongs (the bar's, or 6 pixels left of a shown Full screen icon, whose box is full).
LOOK="""s=>{const e=document.querySelector(s);if(!e)return null;const box=n=>{const r=n.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];},c=getComputedStyle(e),g=e.firstElementChild,bar=e.parentElement;
 // The Full screen icon follows the pair where the browser offers full screen: the pair then ends 6 pixels left of it.
 const full=[...bar.children].find(n=>n.dataset?.portCommand==='full-screen'&&n.getClientRects().length);
 return{box:box(e),glyph:g?box(g):null,picture:g?getComputedStyle(g).backgroundImage:null,shift:g?getComputedStyle(g).transform:null,shown:e.getClientRects().length>0,hidden:e.hidden,disabled:e.disabled,busy:e.getAttribute('aria-busy'),title:e.title,label:e.getAttribute('aria-label'),role:e.getAttribute('role'),control:e.dataset.uiControl??null,
  edge:c.boxShadow,cursor:c.cursor,opacity:c.opacity,last:!e.nextElementSibling||e.nextElementSibling.dataset?.portCommand==='full-screen',full:full?box(full):null,end:full?box(full)[0]-6:box(bar)[2],next:e.nextElementSibling?.dataset?.portCommand??null,bar:box(bar),barHeight:bar.getBoundingClientRect().height,view:[innerWidth,innerHeight],menus:[...bar.children].filter(n=>n.tagName==='BUTTON'&&!n.dataset.portCommand).map(n=>({text:n.textContent,box:box(n)}))};}"""
# Which of the icon sheet's pictures its picture span shows, read from the sheet's own rules.
PICTURE="""s=>{const e=document.querySelector(s+' > span');if(!e)return null;const shown=getComputedStyle(e).backgroundImage,rules=[];
 for(const sheet of document.adoptedStyleSheets)for(const r of sheet.cssRules)if(/save-now|back-up-now/.test(r.selectorText??'')&&r.style?.backgroundImage.startsWith('url('))rules.push([r.selectorText,r.style.backgroundImage]);
 const rule=rules.find(([,url])=>url===shown);if(!rule)return 'none';const [selector]=rule;
 return selector.includes('aria-busy')?'busy':(selector.includes('save-now')?'disk':'download')+(selector.includes(':disabled')?'Disabled':'');}"""
FOCUS="()=>{const e=document.activeElement;return e?{port:e.dataset?.portCommand??null,control:e.dataset?.uiControl??null,text:e.textContent}:null;}"
OPEN_MENUS="()=>document.querySelectorAll('[role=menubar] [role=menu]').length"
FILE_ROWS="()=>[...document.querySelectorAll('[role=menubar] [role=menu] button')].map(b=>({text:b.textContent,port:b.dataset.portCommand??null,disabled:b.disabled}))"
# Records an icon's attribute changes with their former values (a busy spell shows as values that came and went).
WATCH="""s=>{const e=document.querySelector(s);window.iconLog=[];new MutationObserver(rows=>{for(const r of rows)iconLog.push([r.attributeName,r.oldValue]);}).observe(e,{attributes:true,attributeOldValue:true,attributeFilter:['aria-busy','title','disabled']});}"""
# Holds the backup's own SHA-256 (browser-player-backup.js hashes its settings member) until open(); counts the backups.
GATE="""()=>{const subtle=crypto.subtle,original=SubtleCrypto.prototype.digest;let release;const opened=new Promise(r=>release=r);window.backUpGate={count:0,open(){release();},restore(){delete subtle.digest;}};
 subtle.digest=function(...a){if(!String(new Error().stack).includes('browser-player-backup.js'))return original.apply(subtle,a);window.backUpGate.count++;return opened.then(()=>original.apply(subtle,a));};}"""
EXPIRED="()=>Object.defineProperty(navigator,'userActivation',{configurable:true,get:()=>({isActive:false,hasBeenActive:true})})"
FAILING="""()=>{const F=window.File;window.restoreFile=()=>{window.File=F;};window.File=class extends F{constructor(bits,name,options){if(String(name).startsWith('petz-player-backup'))throw Error('Test backup failure');super(bits,name,options);}};}"""
CLEAR_STATUS="()=>{const s=document.querySelector('[data-game-status]');if(s)s.hidden=true;}"


def serve(hidden=(),disabled=(),skip=True):
 base=handler_for(load_project_assets(),runtime_config={'hidden':list(hidden),'disabled':list(disabled),'skipPregame':skip})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server


def normalized(data):
 """A backup ZIP with its timestamps blanked: each file's ctime and mtime in backup.json, the neglect ledger's times in
 Settings/storage.json, and that member's SHA-256 and size in backup.json, which follow them. Members keep their order
 and every other byte (a member other than these two is its SHA-256)."""
 with zipfile.ZipFile(io.BytesIO(data)) as z:names=z.namelist();members={n:z.read(n) for n in names}
 manifest=json.loads(members['backup.json'])
 for rows in manifest.values():
  for row in rows if isinstance(rows,list) else []:row.pop('ctime',None);row.pop('mtime',None)
 if 'settings' in manifest:manifest['settings']={'keys':manifest['settings']['keys']}
 out={'members':names,'backup.json':manifest}
 for n in names:
  if n=='Settings/storage.json':
   record=json.loads(members[n]);entries=[]
   for key,value in record['entries']:
    if key==NEGLECT:
     value=json.loads(value);value['checkpoint']=0
     for pet in value.get('pets',{}).values():pet['spans']=[[0,0] for _ in pet.get('spans',[])]
    entries.append([key,value])
   out[n]={**record,'entries':entries}
  elif n!='backup.json':out[n]=hashlib.sha256(members[n]).hexdigest()
 return out


def differences(a,b):
 x,y=normalized(a),normalized(b)
 return [k for k in sorted(set(x)|set(y)) if x.get(k)!=y.get(k)]


def size_text(n):
 return f'{max(1,int(n/1024+0.5))} KB' if n<1048576 else f'{n/1048576:.1f} MB'


def look(page,selector=ICON):
 return page.evaluate(LOOK,selector)


def wait_for(page,check,what,timeout=60):
 until=time.monotonic()+timeout
 while time.monotonic()<until:
  value=check()
  if value:return value
  page.wait_for_timeout(100)
 raise AssertionError('Timed out waiting for '+what)


def status(page):
 """The status box's text and role, read together (a new notice replaces both)."""
 return page.evaluate("()=>{const s=document.querySelector('[data-game-status]');return s&&!s.hidden?{text:s.innerText,role:s.getAttribute('role')}:null;}")


def file_rows(page):
 """The File menu's rows, read with the menu open, then closed again."""
 page.locator(GAME_FILE_MENU).click();page.locator(BAR+' [role=menu]').first.wait_for()
 rows=wait_for(page,lambda:page.evaluate(FILE_ROWS),'the File menu');page.keyboard.press('Escape');page.wait_for_timeout(100);return rows


def file_backup(page):
 """File > Backup... and its Download button, which makes the backup when it is pressed."""
 page.locator(GAME_FILE_MENU).click();page.locator('[role=menubar] [data-port-command="backup"]').click()
 panel=page.locator('[data-player-transfer="backup"]');panel.wait_for(state='visible')
 made,_=press_download(page,panel)
 data=Path(made.path()).read_bytes();name=made.suggested_filename
 panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached');return name,data


def press(page,how=lambda icon:icon.click(),selector=ICON):
 """One press of the download icon; the status box's words afterwards."""
 icon=page.locator(selector)
 with page.expect_download(timeout=60000) as pending:how(icon)
 data=Path(pending.value.path()).read_bytes();name=pending.value.suggested_filename
 wait_for(page,lambda:page.evaluate("s=>document.querySelector(s)?.getAttribute('aria-busy')==='false'",selector),'the icon to rest')
 said=wait_for(page,lambda:(s:=status(page)) and s['text'].startswith('Backup downloaded') and s,'the downloaded notice')
 return name,data,said


def press_save(page,how=lambda icon:icon.click(),selector=SAVE,settle=1500):
 """One press of the save icon: Save Petz's notice (the status box is cleared first, so it is a new one), the icon's
 attribute history meanwhile, and the downloads that started (none expected)."""
 downloads=[];caught=lambda d:downloads.append(d.suggested_filename);page.on('download',caught)
 try:
  page.evaluate(CLEAR_STATUS);page.evaluate(WATCH,selector);how(page.locator(selector))
  said=wait_for(page,lambda:(s:=status(page)) and (SAVED.match(s['text']) or s['text']=='No pets are ready to save.' or s['role']=='alert') and s,'Save Petz\'s notice')
  wait_for(page,lambda:page.evaluate("s=>{const e=document.querySelector(s);return e&&e.getAttribute('aria-busy')==='false'&&!e.disabled;}",selector),'the save icon to rest')
  page.wait_for_timeout(settle)
 finally:page.remove_listener('download',caught)
 return said,page.evaluate('iconLog'),downloads


def check_saved(said,log,downloads,roster=True):
 assert said['role']=='status' and (SAVED.match(said['text']) if roster else said['text'] in ('No pets are ready to save.',) or SAVED.match(said['text'])),said
 assert not downloads,downloads
 busy=[old for name,old in log if name=='aria-busy'];titles=[old for name,old in log if name=='title']
 assert 'true' in busy and 'Saving…' in titles,('the icon was busy while the save ran',log)


def check_notice(said,data):
 assert said['role']=='status' and said['text'].startswith(f'Backup downloaded ({size_text(len(data))}): ') and said['text'].endswith('Pets are included as last saved.'),(said,len(data))


def close(page):
 """File > Exit, answering the original's questions Yes."""
 request_close(page);until=time.monotonic()+150
 while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
  assert time.monotonic()<until,'native Close timeout'
  yes=page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True)
  if yes.count() and yes.is_visible():yes.click()
  page.wait_for_timeout(100)


def idle(browser,origin,result):
 context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(origin+'/petz/');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");page.wait_for_function("()=>entryModule.applicationSession?.snapshot().phase==='idle'",timeout=60000)
  row=page.evaluate("""()=>({inBars:document.querySelectorAll('[role=menubar] :is([data-port-command="save-now"],[data-port-command="back-up-now"])').length,shown:[...document.querySelectorAll(':is([data-port-command="save-now"],[data-port-command="back-up-now"])')].filter(e=>e.getClientRects().length).length,
   bars:[...document.querySelectorAll('[role=menubar]')].filter(e=>e.getClientRects().length).map(e=>[...e.children].map(c=>c.textContent))})""")
  # The page's own bar before Run: File, Options (Online Options) and Web (attachBrowserIdleFileMenu); no quick icons.
  assert row['inBars']==0 and row['shown']==0 and row['bars']==[['File','Options','Web']],row
  page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click();page.locator('[role=menubar] [role=menu]').first.wait_for()
  row['fileRows']=page.evaluate(FILE_ROWS);result['beforePlay']=row
  # The page's own File menu offers File Manager... and omits Save Petz (attachBrowserIdleFileMenu, browser-application-menu-platform.js).
  assert [(r['text'],r['disabled']) for r in row['fileRows']]==[('File Manager...',False),('Picture Gallery...',False),(BACKUP_ROW,False),('Restore...',False)],row
  assert not errors,errors
 finally:context.close()


def desktop(browser,origin,runtime,out,result):
 context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True)
 page=None
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  # Place, names and look of the two icons.
  rest,saving=look(page),look(page,SAVE);rest['pictureName']=page.evaluate(PICTURE,ICON);saving['pictureName']=page.evaluate(PICTURE,SAVE);result['rest']={'save':saving,'download':rest}
  b,s,bar=rest['box'],saving['box'],rest['bar']
  assert rest['pictureName']=='download' and rest['shown'] and rest['next']=='save-now' and rest['role']=='menuitem' and rest['control']=='menu.back_up_now' and rest['title']==LABEL and rest['label']==LABEL and not rest['disabled'] and rest['busy']=='false',rest
  assert saving['pictureName']=='disk' and saving['shown'] and saving['last'] and saving['role']=='menuitem' and saving['control']=='menu.save_now' and saving['title']==SAVE_LABEL and saving['label']==SAVE_LABEL and not saving['disabled'] and saving['busy']=='false',saving
  assert abs(s[2]-saving['end'])<=0.5 and (saving['full'] is None or abs(saving['full'][2]-bar[2])<=0.5) and abs(b[1]-bar[1])<=0.5 and abs(s[1]-bar[1])<=0.5 and rest['barHeight']==22,(rest,saving)
  for box in (b,s):assert abs((box[3]-box[1])-22)<=0.5 and abs((box[2]-box[0])-24)<=0.5,(box,rest)
  result['gap']=s[0]-b[2];assert abs(result['gap']-6)<=0.5,result['gap']
  assert [m['text'] for m in rest['menus']]==['File','Options','Tools','Scene','Web','Help'] and all(abs(m['box'][1]-b[1])<=0.5 and m['box'][2]<=b[0] for m in rest['menus']),rest
  for icon in (rest,saving):
   g,box=icon['glyph'],icon['box'];assert (g[2]-g[0],g[3]-g[1])==(16,16) and abs((g[0]+g[2])/2-(box[0]+box[2])/2)<=1 and abs((g[1]+g[3])/2-(box[1]+box[3])/2)<=1,icon
  assert page.get_by_role('menuitem',name=LABEL,exact=True).count()==1 and page.get_by_role('menuitem',name=SAVE_LABEL,exact=True).count()==1
  page.screenshot(path=str(out/'desktop-menu-bar.png'),clip={'x':b[0]-260,'y':b[1]-4,'width':s[2]-b[0]+290,'height':40})
  # The File menu: Back Up... and Restore..., no Save Petz.
  page.locator(GAME_FILE_MENU).click();page.locator(BAR+' [role=menu]').first.wait_for();rows=wait_for(page,lambda:page.evaluate(FILE_ROWS),'the File menu')
  page.screenshot(path=str(out/'desktop-file-menu.png'),clip={'x':bar[0],'y':bar[1],'width':420,'height':260});page.keyboard.press('Escape')
  result['fileRows']=[r['text'] for r in rows]
  assert 'Save Petz' not in result['fileRows'] and not any(r['port']=='save' for r in rows) and result['fileRows'][-3:]==[BACKUP_ROW,'Restore...','Exit'],rows  # Exit ends the File menu (the menu platform's file footer)
  # Pointer looks: under the pointer, pressed, and a press moved off the icon.
  looks={}
  for name,selector in (('download',ICON),('save',SAVE)):
   box=look(page,selector)['box'];x,y=(box[0]+box[2])/2,(box[1]+box[3])/2;page.mouse.move(x,y);page.wait_for_timeout(150);hover=look(page,selector)
   page.mouse.down();page.wait_for_timeout(150);pressed=look(page,selector)
   if name=='download':page.screenshot(path=str(out/'desktop-icon-pressed.png'),clip={'x':box[0]-40,'y':box[1]-4,'width':110,'height':30})
   page.mouse.move(x-300,y+300);page.mouse.up();page.wait_for_timeout(150)
   looks[name]={'hover':hover['edge'],'pressed':[pressed['edge'],pressed['shift']]}
   assert hover['edge']=='rgb(128, 128, 128) -1px -1px 0px 0px inset, rgb(255, 255, 255) 1px 1px 0px 0px inset' and rest['edge']=='none' and saving['edge']=='none',(name,hover['edge'])
   assert pressed['edge']=='rgb(128, 128, 128) 1px 1px 0px 0px inset, rgb(255, 255, 255) -1px -1px 0px 0px inset' and pressed['shift']=='matrix(1, 0, 0, 1, 1, 1)',(name,pressed)
   assert page.evaluate(OPEN_MENUS)==0 and look(page,selector)['busy']=='false','a press moved off the icon does nothing'
  result['pointer']=looks;page.evaluate(CLEAR_STATUS);page.wait_for_timeout(500);assert status(page) is None,'no save came from a press moved off'
  # The save icon: an adopted pet, saved with one press; nothing downloads.
  result['adopted']=adopt(page,poll,tick,test_pet_names()['adopted'])
  said,log,downloads=press_save(page);check_saved(said,log,downloads);result['save']={'notice':said['text'],'log':log,'downloads':downloads}
  page.screenshot(path=str(out/'desktop-saved.png'),clip={'x':0,'y':0,'width':1200,'height':200})
  stored=page.evaluate(STORES);pets={f['name']:bytes(f['bytes']) for f in stored['pets'] if f['path'].startswith('C:\\Petz\\Adopted Petz\\')};assert len(pets)>=1,list(pets)
  # The photo.
  take(page,poll);shot=save(page,'petz0.jxl')  # a photo taken is kept as JPEG XL (check_browser_native_photo_formats.py)
  # The photo is stored once it is packed (browser-native-photo-storage.js), a moment after its save.
  stored=wait_for(page,lambda:(s:=page.evaluate(STORES))['photos'] and s,'the photo to be stored')
  pets={f['name']:bytes(f['bytes']) for f in stored['pets'] if f['path'].startswith('C:\\Petz\\Adopted Petz\\')}
  assert len(pets)>=1 and [f['name'] for f in stored['photos']]==['petz0.jxl'] and bytes(stored['photos'][0]['bytes'])==shot,(list(pets),[f['name'] for f in stored['photos']])
  result['content']={'pets':sorted(pets),'photo':len(shot)}
  # Keyboard: Tab order, keys that open nothing, Escape; Enter and Space on each icon.
  page.locator(BAR+' [data-ui-control="menu.file"]').focus();order=[]
  # Scene is in the order here: the adopted pet's room, the Family Room, has mouse holes, so the menu is not greyed out.
  for _ in range(7):page.keyboard.press('Tab');order.append(page.evaluate(FOCUS))
  assert [o['control'] for o in order]==['menu.options','menu.tools','menu.scene','menu.web','menu.help','menu.back_up_now','menu.save_now'],order
  for selector,port in ((ICON,'back-up-now'),(SAVE,'save-now')):
   page.locator(selector).focus()
   for key in ('ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Alt'):
    page.keyboard.press(key);page.wait_for_timeout(100);assert page.evaluate(OPEN_MENUS)==0 and page.evaluate(FOCUS)['port']==port,(key,page.evaluate(FOCUS))
   page.keyboard.press('Escape');assert page.evaluate(FOCUS)['control']=='menu.file',page.evaluate(FOCUS)
  keyboard={'tabOrder':[o['control'] for o in order],'save':{},'download':{}}
  page.locator(SAVE).focus()
  for key in ('Enter','Space'):
   said,log,downloads=press_save(page,lambda icon,key=key:page.keyboard.press(key));check_saved(said,log,downloads)
   assert page.evaluate(FOCUS)['port']=='save-now' and page.locator(photo.DIALOG).count()==0,(key,page.evaluate(FOCUS))
   keyboard['save'][key]=said['text']
  page.locator(ICON).focus()
  for key in ('Enter','Space'):
   name,data,said=press(page,lambda icon,key=key:page.keyboard.press(key));check_notice(said,data)
   assert NAME.match(name) and page.evaluate(FOCUS)['port']=='back-up-now' and page.locator(photo.DIALOG).count()==0,(key,name,page.evaluate(FOCUS))
   keyboard['download'][key]=name
  result['keyboard']=keyboard
  # The same moment: File > Back Up..., then the download icon, with the game paused.
  choose(page,'pause');page.wait_for_timeout(500);attempts=[]
  stored=page.evaluate(STORES);pets={f['name']:bytes(f['bytes']) for f in stored['pets'] if f['path'].startswith('C:\\Petz\\Adopted Petz\\')}  # as the saves above left them
  for attempt in range(3):
   a_name,a=file_backup(page);b_name,b,said=press(page);diff=differences(a,b);attempts.append({'backUp':a_name,'icon':b_name,'differences':diff})
   if not diff:break
  result['sameMoment']=attempts;assert not attempts[-1]['differences'],attempts
  assert NAME.match(a_name) and NAME.match(b_name),(a_name,b_name);check_notice(said,b);result['notice']=said['text']
  with zipfile.ZipFile(io.BytesIO(b)) as z:
   names=z.namelist();assert names[0]=='backup.json' and 'Settings/storage.json' in names and z.read('Photos/petz0.jxl')==shot,names
   for pet,data in pets.items():assert z.read('Pets/'+pet)==data,(pet,names)
  result['members']=names;(out/'icon-backup.zip').write_bytes(b);(out/'file-menu-backup.zip').write_bytes(a)
  # A double press and a third one while the backup is held: busy, one backup, one download.
  rest=look(page);page.evaluate(GATE);downloads=[];caught=lambda d:downloads.append(d);page.on('download',caught)
  box=rest['box'];x,y=(box[0]+box[2])/2,(box[1]+box[3])/2;page.mouse.dblclick(x,y)
  wait_for(page,lambda:look(page)['busy']=='true','the busy icon');page.mouse.click(x,y);page.wait_for_timeout(600)
  busy=look(page);busy['pictureName']=page.evaluate(PICTURE,ICON);count=page.evaluate('backUpGate.count');page.screenshot(path=str(out/'desktop-icon-busy.png'),clip={'x':box[0]-40,'y':box[1]-4,'width':110,'height':30})
  result['busy']={'look':{k:busy[k] for k in ('disabled','busy','title','label','edge','cursor','pictureName')},'backupsMade':count,'downloadsWhileHeld':len(downloads),'saveIconMeanwhile':{k:look(page,SAVE)[k] for k in ('disabled','busy')}}
  assert busy['disabled'] and busy['busy']=='true' and busy['title']=='Backing up…' and busy['label']=='Backing up…' and busy['cursor']=='progress' and busy['pictureName']=='busy' and busy['edge'].startswith('rgb(128, 128, 128) 1px 1px'),busy
  assert count==1 and not downloads,(count,len(downloads))
  assert result['busy']['saveIconMeanwhile']=={'disabled':True,'busy':'false'},'Save Petz waits for the backup, as during File > Back Up...'
  page.evaluate('backUpGate.open();backUpGate.restore()')
  wait_for(page,lambda:len(downloads)>=1,'the download');page.wait_for_timeout(2500);result['busy']['downloads']=len(downloads)
  assert len(downloads)==1 and NAME.match(downloads[0].suggested_filename),[d.suggested_filename for d in downloads]
  wait_for(page,lambda:look(page)['busy']=='false','the icon to rest');page.remove_listener('download',caught)
  data=Path(downloads[0].path()).read_bytes();assert not differences(b,data),differences(b,data)
  check_notice(wait_for(page,lambda:(s:=status(page)) and s['text'].startswith('Backup downloaded') and s,'the notice'),data)
  # The press's user activation has run out: File > Backup...'s window offers the made file, and a press of its
  # Download button (a new activation: nothing is asked of the browser first) downloads it without making another.
  page.evaluate(EXPIRED);early=[];caught=lambda d:early.append(d);page.on('download',caught);page.locator(ICON).click()
  panel=page.locator('[data-player-transfer="backup"]');panel.wait_for(state='visible');link=download_button(panel);link.wait_for()
  assert not early,'no download before the press';page.remove_listener('download',caught)
  assert panel.locator('[role=status]').inner_text()==UI['transfer.ready'] and link.is_enabled()
  said=status(page);assert said['text'].startswith('Backed up ') and said['text'].endswith('Keep the file outside this browser.'),said
  page.screenshot(path=str(out/'desktop-expired-activation.png'))
  with page.expect_download(timeout=60000) as pending:link.click()
  late=Path(pending.value.path()).read_bytes();assert NAME.match(pending.value.suggested_filename) and not differences(b,late),differences(b,late)
  assert panel.locator('[role=status]').inner_text()==UI['transfer.started']
  # The window's own Download, with the activation still said to be over: the backup is made, kept, and the next press downloads it.
  early=[];page.on('download',caught);link.click();page.wait_for_function("ready=>document.querySelector('[data-player-transfer=backup] [role=status]').textContent===ready",arg=UI['transfer.ready'],timeout=60000)
  assert not early and link.is_enabled(),'no download before the second press';page.remove_listener('download',caught)
  with page.expect_download(timeout=60000) as again:link.click()
  assert NAME.match(again.value.suggested_filename),again.value.suggested_filename
  panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached');page.evaluate('()=>{delete navigator.userActivation;}')
  result['expiredActivation']={'notice':said['text'],'file':pending.value.suggested_filename,'windowSecondPress':again.value.suggested_filename}
  # A failing backup says what File > Back Up... says.
  page.evaluate(FAILING);page.locator(ICON).click()
  failed=wait_for(page,lambda:(s:=status(page)) and s['role']=='alert' and s['text'].startswith('The backup could not be made') and s,'the failure')
  wait_for(page,lambda:look(page)['busy']=='false' and not look(page)['disabled'],'the icon after the failure')
  page.locator(GAME_FILE_MENU).click();page.locator('[role=menubar] [data-port-command="backup"]').click()
  panel=page.locator('[data-player-transfer="backup"]');panel.wait_for(state='visible');download_button(panel).click()
  wait_for(page,lambda:panel.locator('[role=status]').inner_text()=='Test backup failure','the window\'s message')
  assert download_button(panel).is_enabled(),'Download can be pressed again after a failure'
  by_menu=status(page);panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached');page.evaluate('restoreFile()')
  result['failure']={'icon':failed,'fileBackUp':by_menu};assert failed==by_menu=={'text':'The backup could not be made: Test backup failure','role':'alert'},result['failure']
  choose(page,'normal');assert not errors,errors
  # After File > Exit both icons are gone with the game's window.
  close(page);gone=page.evaluate("()=>document.querySelectorAll('[role=menubar] :is([data-port-command=\"save-now\"],[data-port-command=\"back-up-now\"])').length")
  result['afterExit']=gone;assert gone==0
 except BaseException:
  if page and not page.is_closed():page.screenshot(path=str(out/'desktop-failure.png'))
  raise
 finally:context.close()


def policy(browser,origin,runtime,out,name,result):
 """One deployment setting: each icon (null when absent: its place, look and picture), the File menu's rows, and what a
 press of a greyed icon did."""
 context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True)
 try:
  page,errors,poll,tick=start(context,origin,runtime);row={}
  for kind,selector in (('save',SAVE),('download',ICON)):
   icon=look(page,selector);row[kind]=None if icon is None else {**{k:icon[k] for k in ('shown','disabled','title','last','box','bar','end')},'picture':page.evaluate(PICTURE,selector)}
  row['fileRows']=[(r['text'],r['disabled']) for r in file_rows(page)]
  for kind,selector in (('save',SAVE),('download',ICON)):
   if row[kind] and row[kind]['shown'] and row[kind]['disabled']:
    box=row[kind]['box'];downloads=[];caught=lambda d:downloads.append(d);page.on('download',caught);page.evaluate(CLEAR_STATUS)
    page.mouse.click((box[0]+box[2])/2,(box[1]+box[3])/2);page.wait_for_timeout(2500);page.remove_listener('download',caught)
    row[kind]['afterPress']={'downloads':len(downloads),'status':status(page)}
  page.screenshot(path=str(out/f'policy-{name}.png'),clip={'x':800,'y':0,'width':400,'height':60})
  assert not errors,errors;result[name]=row;return page,context,row
 except BaseException:
  context.close();raise


def phone(browser,origin,runtime,out,label,size,result):
 context=browser.new_context(viewport=size,is_mobile=True,has_touch=True,accept_downloads=True)
 page=None
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  # Emulation can report the coarse pointer late or not at all; a touch then shows the bar. (A string wait_for_function
  # would be evaluated in the page, which its CSP refuses during play, stopping the game.)
  try:wait_for(page,lambda:page.evaluate("matchMedia('(pointer: coarse)').matches"),'a coarse pointer',3)
  except AssertionError:touch(context,page,2,2)
  wait_for(page,lambda:all((t:=look(page,s)) and t['shown'] for s in (TOUCH_SAVE,TOUCH)),'the touch bar\'s buttons')
  if page.evaluate(OPEN_MENUS):page.keyboard.press('Escape')  # that touch can land on File (the browser moves a touch to a control near it)
  page.wait_for_timeout(500);assert page.evaluate(OPEN_MENUS)==0;bar_icons=[look(page,s) for s in (SAVE,ICON)];touch_save,touch_icon,bar=look(page,TOUCH_SAVE),look(page,TOUCH),page.evaluate(PROBE,False)
  group=page.evaluate("()=>{const r=document.querySelector('[data-touch-bar] [data-mobile-controls]').getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];}")
  row={'menuBarIcons':[{k:i[k] for k in ('shown','hidden','barHeight')} for i in bar_icons],'touchSave':{**{k:touch_save[k] for k in ('box','glyph','title','label','disabled')},'picture':page.evaluate(PICTURE,TOUCH_SAVE)},
   'touchIcon':{**{k:touch_icon[k] for k in ('box','glyph','title','label','disabled')},'picture':page.evaluate(PICTURE,TOUCH)},'bar':{k:bar[k] for k in ('game','group','view')},'controls':group}
  outside(bar);(w,h)=bar['view'];g=bar['game']
  assert all(not i['shown'] and i['hidden'] and abs(i['barHeight']-22)<=0.5 for i in bar_icons),row  # the bar keeps its 22 pixels (counter-scaled)
  for t in (touch_save['box'],touch_icon['box']):
   assert t[2]-t[0]>=44 and t[3]-t[1]>=44 and t[0]>=0 and t[1]>=0 and t[2]<=w and t[3]<=h,row
   assert not (t[0]<g[2] and t[2]>g[0] and t[1]<g[3] and t[3]>g[1]),'the buttons lie outside the game'
  a,b=touch_icon['box'],touch_save['box'];row['gap']=b[0]-a[2]
  assert abs(a[1]-b[1])<=0.5 and row['gap']>=12,('side by side, download then save, at least 12 pixels apart',row)
  assert group[3]<=h+0.5 and group[2]<=w+0.5,('the whole touch bar is on the screen',row)
  assert touch_save['title']==SAVE_LABEL and touch_save['label']==SAVE_LABEL and not touch_save['disabled'] and row['touchSave']['picture']=='disk',row
  assert touch_icon['title']==LABEL and touch_icon['label']==LABEL and not touch_icon['disabled'] and row['touchIcon']['picture']=='download',row
  page.screenshot(path=str(out/f'{label}.png'))
  said,log,downloads=press_save(page,lambda icon:icon.tap(),TOUCH_SAVE);check_saved(said,log,downloads,roster=False);row['save']={'notice':said['text'],'downloads':downloads}
  name,data,said=press(page,lambda icon:icon.tap(),TOUCH);check_notice(said,data)
  with zipfile.ZipFile(io.BytesIO(data)) as z:row['members']=z.namelist()
  assert NAME.match(name) and row['members'][0]=='backup.json' and 'Settings/storage.json' in row['members'],row
  row['notice']=said['text'];page.screenshot(path=str(out/f'{label}-after.png'))
  assert not errors,errors;result[label]=row
 except BaseException:
  if page and not page.is_closed():page.screenshot(path=str(out/f'{label}-failure.png'))
  raise
 finally:context.close()


def narrow(browser,origin,runtime,out,label,size,result):
 """A narrow window without touch: the fitted game's menu bar keeps both icons at its right end, clear of the menus."""
 context=browser.new_context(viewport=size,accept_downloads=True)
 page=None
 try:
  page,errors,poll,tick=start(context,origin,runtime);page.wait_for_timeout(500)
  saving,rest=look(page,SAVE),look(page,ICON);s,b,bar=saving['box'],rest['box'],rest['bar'];help_right=max(m['box'][2] for m in rest['menus'])
  row={'download':b,'save':s,'bar':bar,'end':saving['end'],'full':saving['full'],'menus':rest['menus'],'view':rest['view'],'gap':s[0]-b[2],'clear':b[0]-help_right}
  assert saving['shown'] and rest['shown'] and saving['last'] and rest['next']=='save-now' and abs(rest['barHeight']-22)<=0.5,row
  assert abs(row['gap']-6)<=0.5 and row['clear']>=8 and abs(s[2]-saving['end'])<=0.5 and bar[2]<=rest['view'][0]+0.5,row
  assert all(bar[1]-0.5<=box[1] and box[3]<=bar[3]+0.5 for box in (s,b)),row
  page.screenshot(path=str(out/f'{label}.png'));page.screenshot(path=str(out/f'{label}-bar.png'),clip={'x':max(0,bar[0]),'y':max(0,bar[1]-2),'width':min(bar[2],rest['view'][0])-max(0,bar[0]),'height':28})
  said,log,downloads=press_save(page);check_saved(said,log,downloads,roster=False);row['save']=said['text']
  assert not errors,errors;result[label]=row
 except BaseException:
  if page and not page.is_closed():page.screenshot(path=str(out/f'{label}-failure.png'))
  raise
 finally:context.close()


def policies(browser,server,runtime,out,result):
 rows=result.setdefault('policy',{})
 # No save icon: File > Save Petz is back and saves; the download icon is greyed at the bar's end and downloads nothing.
 page,context,row=policy(browser,server(hidden=['menu.save_now'],disabled=['menu.back_up_now']),runtime,out,'save-hidden-download-disabled',rows)
 try:
  d=row['download'];assert row['save'] is None and d['shown'] and d['disabled'] and d['last'] and abs(d['box'][2]-d['end'])<=0.5 and d['picture']=='downloadDisabled' and d['afterPress']['downloads']==0,row
  assert row['fileRows'][-4:]==[('Save Petz',False),(BACKUP_ROW,False),('Restore...',False),('Exit',False)],row  # Exit ends the File menu (its footer)
  page.evaluate(CLEAR_STATUS);page.locator(GAME_FILE_MENU).click();page.locator('[role=menubar] [role=menu] [data-port-command="save"]').click()
  said=wait_for(page,lambda:(s:=status(page)) and s,'File > Save Petz\'s notice');row['fileSave']=said;assert said=={'text':'No pets are ready to save.','role':'status'},said
 finally:context.close()
 # The save icon greyed, at the bar's end; File > Save Petz is back and usable; no download icon.
 page,context,row=policy(browser,server(disabled=['menu.save_now'],hidden=['menu.back_up_now']),runtime,out,'save-disabled-download-hidden',rows)
 try:
  v=row['save'];assert row['download'] is None and v['shown'] and v['disabled'] and v['last'] and abs(v['box'][2]-v['end'])<=0.5 and v['picture']=='diskDisabled' and v['afterPress']['downloads']==0 and v['afterPress']['status'] is None,row
  assert row['fileRows'][-4:]==[('Save Petz',False),(BACKUP_ROW,False),('Restore...',False),('Exit',False)],row  # Exit ends the File menu (its footer)
 finally:context.close()
 # Save Petz's command and Back Up's alias disabled: both icons greyed, both rows disabled.
 page,context,row=policy(browser,server(disabled=['command.61402','toolbar.back_up']),runtime,out,'save-and-back-up-disabled',rows)
 try:
  assert all(row[k]['shown'] and row[k]['disabled'] and row[k]['afterPress']['downloads']==0 and row[k]['afterPress']['status'] is None for k in ('save','download')),row
  assert row['save']['picture']=='diskDisabled' and row['download']['picture']=='downloadDisabled' and row['fileRows'][-4:]==[('Save Petz',True),(BACKUP_ROW,True),('Restore...',False),('Exit',False)],row
 finally:context.close()
 # Save Petz's alias and Back Up's key hidden: no icons, no rows.
 page,context,row=policy(browser,server(hidden=['toolbar.save_pets','menu.file.back_up']),runtime,out,'save-and-back-up-hidden',rows)
 try:
  assert row['save'] is None and row['download'] is None and not any(t in ('Save Petz',BACKUP_ROW) for t,_ in row['fileRows']) and row['fileRows'][-2:]==[('Restore...',False),('Exit',False)],row
 finally:context.close()


def main():
 parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path)
 args=parser.parse_args();out=args.out or ROOT/'local'/'quick-backup'/args.runtime;out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'scope':'Chromium (Edge) emulation; no physical phone; other browsers\' download rules not exercised','status':'running'}
 servers=[];started=time.monotonic()
 def server(**config):servers.append(serve(**config));return f'http://127.0.0.1:{servers[-1].server_port}'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    idle(browser,server(skip=False),result);print('before play passed',flush=True)
    origin=server();desktop(browser,origin,args.runtime,out,result.setdefault('desktop',{}));print('desktop passed',flush=True)
    policies(browser,server,args.runtime,out,result);print('policies passed',flush=True)
    for label,size in (('phone-390x844',{'width':390,'height':844}),('phone-844x390',{'width':844,'height':390})):phone(browser,origin,args.runtime,out,label,size,result.setdefault('phone',{}));print(label,'passed',flush=True)
    for label,size in (('narrow-390x844',{'width':390,'height':844}),('narrow-844x390',{'width':844,'height':390})):narrow(browser,origin,args.runtime,out,label,size,result.setdefault('narrow',{}));print(label,'passed',flush=True)
    result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error),trace=traceback.format_exc());raise
 finally:
  for s in servers:s.shutdown();s.server_close()
  result['seconds']=round(time.monotonic()-started);(out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8')
 print(json.dumps({'status':result['status'],'runtime':args.runtime,'seconds':result['seconds']}))
if __name__=='__main__':main()
