"""Real File menu ZIP download/restore, invalid archive, cancellation and reload."""
import argparse, io, json, threading, time, traceback, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_manual_close import GAME_FILE_MENU
from tests.petz.check_browser_player_backup import STORES, STORE_PHOTO, PHOTO, STORAGE
from tests.petz.check_browser_native_goto import built_cat
from tests.petz.backup_window_download import press_download, download_button, UI

ROOT=Path(__file__).parents[2]
CAT_FILE=None  # the file (a Path) of the cat built for the run (tests/petz/built_pets.py); main() builds it
# The Backup window as the page draws it: its status line; the Download button (tag, classes, disabled, width, height)
# and its look; the drop-down (class, computed appearance); the window's rectangle; and how far the window's centre is
# from the centre of the shown game area (the game area from the game view's top down, inside the browser window).
WINDOW="""()=>{const d=document.querySelector('[data-player-transfer=backup]'),b=[...d.querySelectorAll('.nd-msg-buttons>*')].find(x=>x.textContent==='Download'),s=d.querySelector('label[data-export-target] select'),r=d.getBoundingClientRect(),q=b.getBoundingClientRect(),c=getComputedStyle(b);
 const g=document.querySelector('[data-game-view] [aria-label="Petz game"]').getBoundingClientRect(),v=document.querySelector('[data-game-view]').getBoundingClientRect(),left=Math.max(0,g.left),top=Math.max(0,g.top,v.top),right=Math.min(innerWidth,g.right),bottom=Math.min(innerHeight,g.bottom);
 return{status:d.querySelector('[role=status]').textContent,download:[b.tagName,b.className,b.disabled,q.width,q.height],look:[c.padding,c.lineHeight,c.fontWeight,c.boxShadow,c.color,c.textDecorationLine,q.left-r.left,q.top-r.top],combo:[s.className,getComputedStyle(s).appearance],rect:[r.left,r.top,r.width,r.height],centre:[(r.left+r.right)/2-(left+right)/2,(r.top+r.bottom)/2-(top+bottom)/2]};}"""

def file_panel(page, kind):
 page.locator(GAME_FILE_MENU).click()
 page.locator('[data-port-command="'+kind+'"]').click()
 panel=page.locator('[data-player-transfer="'+kind+'"]');panel.wait_for(state='visible');return panel

def wait_playing(page):
 page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
 page.wait_for_function("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}",timeout=240000)

def run(browser, origin, runtime, out, with_editor=False, cat_file=None):
 cat_file=Path(cat_file or CAT_FILE)  # a caller's built cat (check_browser_player_backup), else the one main() built
 result={'runtime':runtime};data=None
 def failure(stage):
  page.screenshot(path=str(out/(stage+'-failure.png')))
  result['failure']={'stage':stage,'trace':traceback.format_exc(),'errors':errors,'state':page.evaluate('entryModule.applicationSession.snapshot()'),
                     'menus':page.locator('[role=menubar],[role=menu]').evaluate_all('(rows)=>rows.map(e=>e.outerHTML)'),
                     'dialogs':page.locator('[role=dialog],[role=alertdialog]').evaluate_all('(rows)=>rows.map(e=>({text:e.textContent,visible:!!e.getClientRects().length,html:e.outerHTML}))'),
                     'focus':page.evaluate('document.activeElement?.outerHTML'),
                     'report':page.locator('textarea[aria-label="Error report"]').evaluate_all('rows=>rows.map(e=>e.value)')}
  (out/'failure.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8')
 context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True)
 try:
  page,errors,poll,_=start(context,origin,runtime)
  print(runtime,'source-started',flush=True)
  assert page.get_by_text('Development build.',exact=False).count()==0
  assert page.get_by_role('button',name=UI['action.backup'],exact=True).count()==0
  assert page.get_by_role('button',name='Restore',exact=True).count()==0
  # Existing storage boundary proof also covers playscenes, duplicate names,
  # rejected archives, exact bytes and signed file times.
  result['storage']=page.evaluate(STORAGE,list(cat_file.read_bytes()))
  page.locator('input[type=file][accept=".pet"]').set_input_files(cat_file)
  # The page shows its notices in the game's status box (createBrowserGameStatus): a visible role=status panel over the game area.
  page.locator('[data-game-status][role=status]').filter(has_text='Pet imported. Reload this page to make it available.').wait_for(state='visible',timeout=60000)
  saved_scene=None
  if with_editor:
   from tests.petz.check_browser_player_backup import save_playscene
   saved_scene=save_playscene(page,poll)
  page.evaluate(STORE_PHOTO,list(PHOTO))
  # Opening the window makes nothing: no status line, Download a classic push button that can be pressed, as wide and
  # as high under the pointer as at rest, and the window in the middle of the game area, moved by its caption.
  panel=file_panel(page,'backup');download=download_button(panel)
  result['window']=window=page.evaluate(WINDOW);page.screenshot(path=str(out/'backup-opened.png'))
  assert window['status']=='' and window['download']==['BUTTON','nd-push',False,75,23] and window['combo']==['nd-combo','none'],window
  assert abs(window['centre'][0])<=1 and abs(window['centre'][1])<=1,window
  download.hover();hovered=page.evaluate(WINDOW);assert hovered['rect']==window['rect'] and hovered['download']==window['download'] and hovered['look']==window['look'],(window,hovered)
  caption=panel.locator('.nd-caption').bounding_box();page.mouse.move(caption['x']+60,caption['y']+8);page.mouse.down();page.mouse.move(caption['x']+160,caption['y']+48,steps=4);page.mouse.up()
  moved=page.evaluate(WINDOW);assert [round(moved['rect'][0]-window['rect'][0]),round(moved['rect'][1]-window['rect'][1])]==[100,40],(window,moved)
  downloaded,result['presses']=press_download(page,panel);data=Path(downloaded.path()).read_bytes();result['filename']=downloaded.suggested_filename
  assert page.evaluate(WINDOW)['download']==window['download'],'Download is the same button after the download'
  with zipfile.ZipFile(io.BytesIO(data)) as archive:
   assert archive.read('Pets/'+cat_file.name)==cat_file.read_bytes()
   assert archive.read('Photos/petz0.bmp')==PHOTO
   if with_editor:
    from tests.petz.check_browser_native_editor_save import NAME
    assert list(archive.read('Playscenes/'+NAME+'.env'))==saved_scene
   result['members']=archive.namelist()
  # The game the download is made for: Reframed (the backup above) unless chosen. Petz 5 gives a set of files in the
  # folders of a Petz 5 installation (no backup.json; the cat's file and the BMP photo as they are), Petz 4 a set in
  # Petz 4's folders (every pet in Petz 4's version); each says it is no backup and lists what is left out. Then
  # Reframed again.
  choice=panel.locator('label[data-export-target] select');settled="()=>!document.querySelector('[data-player-transfer=backup] select').disabled"
  assert choice.evaluate('s=>[s.value,[...s.options].map(o=>o.textContent)]')==['reframed',['Reframed','Petz 5','Petz 4']]
  # Changing the choice makes nothing either: its note shows, the status line is empty, and Download waits for a press.
  choice.select_option('petz5');page.wait_for_function(settled,timeout=60000);noted=panel.inner_text()
  assert 'not a backup' in noted and 'original Petz 5' in noted and 'Left out' not in noted and panel.locator('[role=status]').inner_text()=='' and download.is_enabled() and page.evaluate("()=>localStorage.getItem('petz-port.export-target')")=='petz5',noted
  made,_=press_download(page,panel);said=panel.inner_text();page.screenshot(path=str(out/'backup-petz5.png'))
  assert 'not a backup' in said and 'Left out' in said,said
  result['petz5']={'text':said,'members':None}
  assert made.suggested_filename.startswith('petz-5-files-'),made.suggested_filename
  with zipfile.ZipFile(io.BytesIO(Path(made.path()).read_bytes())) as archive:
   names=archive.namelist();result['petz5']['members']=names
   assert names and 'backup.json' not in names and all(n.split('/')[0] in ('Adopted Petz','RunAway Petz','Returned Petz','Invalid Petz II Petz','Petz Missing Breedz','PetzPix','Resource','Skinz') for n in names),names
   assert archive.read('Adopted Petz/'+cat_file.name)==cat_file.read_bytes()
   assert archive.read('PetzPix/petz0.bmp')==PHOTO
   if with_editor:
    assert list(archive.read('Resource/Area/'+NAME+'.env'))==saved_scene
  choice.select_option('petz4');page.wait_for_function(settled,timeout=60000);noted=panel.inner_text()
  assert 'not a backup' in noted and 'Left out' not in noted and panel.locator('[role=status]').inner_text()=='' and download.is_enabled() and page.evaluate("()=>localStorage.getItem('petz-port.export-target')")=='petz4',noted
  made,_=press_download(page,panel);said=panel.inner_text();page.screenshot(path=str(out/'backup-petz4.png'))
  assert 'not a backup' in said and 'Left out' in said,said
  result['petz4']={'text':said,'members':None}
  assert made.suggested_filename.startswith('petz-4-files-'),made.suggested_filename
  with zipfile.ZipFile(io.BytesIO(Path(made.path()).read_bytes())) as archive:
   names=archive.namelist();result['petz4']['members']=names
   assert names and 'backup.json' not in names and all(n.split('/')[0] in ('Adopted Petz','PetzPix','Resource') for n in names),names
   assert archive.read('PetzPix/petz0.bmp')==PHOTO
   for n in names:
    if n.startswith('Adopted Petz/'):assert archive.read(n)[0x318:0x31c]==bytes([2,0,0xcb,0x0a]),n
  choice.select_option('reframed');page.wait_for_function(settled,timeout=60000);assert panel.locator('[role=status]').inner_text()=='' and download.is_enabled() and 'Left out' not in panel.inner_text()
  assert page.evaluate("()=>localStorage.getItem('petz-port.export-target')") is None
  page.screenshot(path=str(out/'backup.png'));panel.get_by_role('button',name='Close',exact=True).click()
  panel=file_panel(page,'restore');panel.get_by_role('button',name='Close',exact=True).click()
  assert page.evaluate('entryModule.applicationSession.snapshot().phase')=='playing'
  panel=file_panel(page,'restore');panel.locator('input[type=file]').set_input_files({'name':'bad.zip','mimeType':'application/zip','buffer':b'not a ZIP'})
  panel.get_by_role('button',name='Restore and reload',exact=True).click();panel.wait_for(state='visible')
  page.wait_for_function("()=>document.querySelector('[data-player-transfer=restore] [role=status]')?.textContent.length>0")
  result['invalid']=panel.locator('[role=status]').inner_text();assert page.evaluate('entryModule.applicationSession.snapshot().phase')=='playing'
  page.screenshot(path=str(out/'invalid-restore.png'));panel.get_by_role('button',name='Close',exact=True).click()
  result['close1']=close_game(page,poll);assert not errors,errors
  print(runtime,'export-invalid-and-close-passed',flush=True)
 except Exception:failure('export');raise
 finally:context.close()
 context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True)
 try:
  page,errors,poll,_=start(context,origin,runtime)
  print(runtime,'restore-target-started',flush=True)
  def restore():
   previous_document=page.evaluate('performance.timeOrigin')
   panel=file_panel(page,'restore');panel.locator('input[type=file]').set_input_files({'name':'backup.zip','mimeType':'application/zip','buffer':data})
   with page.expect_navigation(wait_until='domcontentloaded',timeout=240000):
    panel.get_by_role('button',name='Restore and reload',exact=True).click()
    until=time.monotonic()+150;observed=False
    while time.monotonic()<until:
     yes=page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True)
     if yes.count() and yes.is_visible():yes.click();observed=True;break
     page.wait_for_timeout(100)
    assert observed,'native Close confirmation did not open'
   page.wait_for_function('previous=>performance.timeOrigin!==previous',arg=previous_document,timeout=240000)
   wait_playing(page)
  restore();first=page.evaluate(STORES)
  assert len(first['pets'])==1 and bytes(first['pets'][0]['bytes'])==cat_file.read_bytes()
  assert len(first['photos'])==1 and bytes(first['photos'][0]['bytes'])==PHOTO
  if with_editor:
   assert len(first['playscenes'])==1 and first['playscenes'][0]['bytes']==saved_scene
   from tests.petz.check_browser_native_editor_save import find_again
   from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
   from tests.petz.native_application_context import native
   tick=lambda:page.evaluate(SNAPSHOT)['tick']
   if native(page,AREA)!='Adoption Center':travel(page,poll,tick,'global66ab54',0x3ca4,'Adoption Center')
   result['restoredEditor']=find_again(page,poll,saved_scene)
  result['restored']={key:len(value) for key,value in first.items()}
  print(runtime,'restore-reload-exact-bytes-passed',flush=True)
  restore();second=page.evaluate(STORES)
  # Native Close legitimately saves refreshed pet metadata. Archive duplicate
  # byte preservation is checked independently by STORAGE above; here assert
  # that another live restore adds no duplicate paths and keeps the photo.
  assert {key:[f['path'] for f in rows] for key,rows in second.items()}=={key:[f['path'] for f in rows] for key,rows in first.items()}
  assert second['photos']==first['photos']
  result['duplicatePathsKept']=True;page.screenshot(path=str(out/'restored.png'))
  result['close2']=close_game(page,poll);assert not errors,errors
  print(runtime,'duplicate-and-close-passed',flush=True)
 except Exception:failure('restore');raise
 finally:context.close()
 result['status']='passed';return result

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path,default=ROOT/'local/file-transfer-menu',help='folder of the run (one per runtime), with the cat built for it');args=parser.parse_args();out=args.out/args.runtime;out.mkdir(parents=True,exist_ok=True)
 global CAT_FILE;CAT_FILE=Path(built_cat(out))
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:result=run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out)
   finally:browser.close()
  (out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8');print(json.dumps(result),flush=True)
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
