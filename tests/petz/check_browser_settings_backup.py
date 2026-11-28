"""Game settings, room contents and Case toys through File > Back up / Restore.

Idle page (no engine): the backup carries the game's own localStorage keys as
Settings/storage.json; Restore asks once, replaces exactly those keys on OK,
keeps them on Cancel, and never asks for a backup without the section.
Engine (--runtime main|worker): toys unlocked with the public cheat are backed
up while playing and reach a fresh browser profile's Case through Restore.
Isolated browser contexts and an ephemeral server; no pet is involved.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,io,json,threading,zipfile
from collections import Counter
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start,menu
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.native_application_context import native
from tests.petz.backup_window_download import press_download

NS='petz-native.application.v1'
REMINDER_STARTED='petz-backup-reminder.started'
CHECKPOINT=json.dumps({'version':1,'entries':[[NS+':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00','{"version":1,"values":[]}'],[NS+'-files:lkv:c:\\petz\\resource\\keys\\case.lkv','[1,2,3]']]})
PLAYED={NS+':world-checkpoint.v1':CHECKPOINT,'petz-port.frame-rate':'60','petz-port.room-weather':'{"rooms":{}}',NS+':max-pets':'4','unrelated.key':'source'}
OTHER={NS+':world-checkpoint.v1':'{"version":1,"entries":[]}','petz-port.frame-rate':'20','petz-port.fps-overlay':'true','unrelated.key':'target'}
STORE="()=>Object.fromEntries(Array.from({length:localStorage.length},(_,i)=>[localStorage.key(i),localStorage.getItem(localStorage.key(i))]))"
OWNED="()=>Object.fromEntries(Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k.startsWith('petz-native.application.v1')||k.startsWith('petz-port.')).map(k=>[k,localStorage.getItem(k)]))"
CHEATS='R=>R.cheatOptions.snapshot()'
PLAYING="()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}"

def serve(skip):
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':skip})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def idle(page):
 page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
 page.wait_for_function("()=>entryModule.applicationSession?.snapshot().phase==='idle'",timeout=30000)

def transfer(page,kind):
 page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click();page.locator('[data-port-command="'+kind+'"]').click()
 panel=page.locator('[data-player-transfer="'+kind+'"]');panel.wait_for(state='visible');return panel

def download(page):
 panel=transfer(page,'backup');made,_=press_download(page,panel)
 data=Path(made.path()).read_bytes();panel.get_by_role('button',name='Close',exact=True).click();return data

def idle_page(browser,origin,result):
 def seeded(values,**options):
  context=browser.new_context(viewport={'width':900,'height':850},**options);page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(origin+'/petz/');page.evaluate("v=>{localStorage.clear();for(const [k,x] of Object.entries(v))localStorage.setItem(k,x);}",values);page.goto(origin+'/petz/');idle(page);return context,page
 def restore(page,data):
  panel=transfer(page,'restore');panel.locator('input[type=file]').set_input_files({'name':'backup.zip','mimeType':'application/zip','buffer':data})
  with page.expect_navigation(wait_until='domcontentloaded',timeout=30000):panel.get_by_role('button',name='Restore and reload',exact=True).click()
  idle(page);return page.evaluate(STORE)
 errors=[];context,page=seeded(PLAYED,accept_downloads=True);before=page.evaluate(STORE);data=download(page)
 status=page.locator('[data-game-status]').inner_text();assert 'game settings, room contents and Case toys' in status,status
 with zipfile.ZipFile(io.BytesIO(data)) as archive:names=archive.namelist();manifest=json.loads(archive.read('backup.json'));member=json.loads(archive.read('Settings/storage.json'))
 expected=sorted([k,v] for k,v in before.items() if k!='unrelated.key')
 assert names==['backup.json','Settings/storage.json'],names
 assert member=={'format':'petz-browser-settings','version':1,'entries':expected},member
 assert manifest['settings']['keys']==len(expected) and manifest['settings']['size']==len(zipfile.ZipFile(io.BytesIO(data)).read('Settings/storage.json')),manifest
 # A backup changes no setting. It writes one key of this browser's own, outside the backup's prefixes: the time the
 # backup reminder's countdown starts from (shared/browser-backup-reminder.js; petz-backup-reminder.started).
 after=page.evaluate(STORE);stamp=after.pop(REMINDER_STARTED,None);assert after==before and stamp and stamp.isdigit(),(stamp,after)
 context.close();result.update(members=names,keys=[k for k,_ in expected],status=status,reminderStamp=stamp)
 # Another browser profile with its own settings: OK replaces the game's keys only, Cancel keeps them.
 for keep in (False,True):
  context,page=seeded(OTHER);mine=page.evaluate(STORE);asked=[]
  page.on('dialog',lambda d,keep=keep:(asked.append([d.type,d.message]),d.dismiss() if keep else d.accept()))
  after=restore(page,data);assert len(asked)==1 and asked[0][0]=='confirm',asked;result['prompt']=asked[0][1]
  assert after==(mine if keep else {**dict(expected),'unrelated.key':'target'}),after
  result['kept' if keep else 'replaced']=sorted(after);context.close()
 # A backup made before the settings section existed asks nothing and changes nothing.
 context,page=seeded(OTHER);mine=page.evaluate(STORE);asked=[];page.on('dialog',lambda d:(asked.append(d.message),d.dismiss()));old=io.BytesIO()
 with zipfile.ZipFile(old,'w',zipfile.ZIP_STORED) as archive:archive.writestr('backup.json',json.dumps({'format':'petz-player-backup','version':1,'pets':[],'playscenes':[],'photos':[]}))
 assert restore(page,old.getvalue())==mine and not asked,asked;context.close();result['olderBackupAsked']=False
 assert not errors,errors

def engine(browser,origin,runtime,out,result):
 # Source profile: unlock the Case's toys with the public cheat, then back up while playing.
 context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True);page,errors,poll,tick=start(context,origin,runtime)
 initial=native(page,CHEATS);menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible',timeout=60000)
 settled=lambda:poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'");settled()
 panel.get_by_role('tab',name='Toys',exact=True).click();panel.get_by_role('button',name='Unlock supported toys',exact=True).click();settled();assert panel.locator('[role=alert]').inner_text()==''
 panel.get_by_role('button',name='Close window',exact=True).click();panel.wait_for(state='detached')
 unlocked=native(page,CHEATS);case=native(page,CASE);result['toys']={'initial':initial['inventory']['toys'],'unlocked':unlocked['inventory']['toys']}
 assert unlocked['inventory']['toys']['available']==unlocked['inventory']['toys']['total']>initial['inventory']['toys']['available'],result['toys']
 # A port setting beside the native ones; then let a room checkpoint commit.
 page.evaluate("localStorage.setItem('petz-port.frame-rate','60')");page.wait_for_timeout(2500);data=download(page)
 with zipfile.ZipFile(io.BytesIO(data)) as archive:names=archive.namelist();entries=dict(json.loads(archive.read('Settings/storage.json'))['entries'])
 assert NS+':world-checkpoint.v1' in entries and entries['petz-port.frame-rate']=='60',sorted(entries)
 result['backup']={'members':names,'keys':sorted(entries),'settingsBytes':len(json.dumps(entries))};assert not errors,errors;context.close()
 # Fresh profile: the default Case; restore while playing, accept the settings prompt and the original's close prompt.
 context=browser.new_context(viewport={'width':1200,'height':900});page,errors,poll,tick=start(context,origin,runtime);asked=[];page.on('dialog',lambda d:(asked.append(d.message),d.accept()))
 fresh=native(page,CHEATS);result['freshProfileToys']=fresh['inventory']['toys'];assert fresh['inventory']['toys']==initial['inventory']['toys'],fresh['inventory']
 panel=transfer(page,'restore');panel.locator('input[type=file]').set_input_files({'name':'backup.zip','mimeType':'application/zip','buffer':data})
 with page.expect_navigation(wait_until='domcontentloaded',timeout=240000):
  panel.get_by_role('button',name='Restore and reload',exact=True).click()
  yes=page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True);yes.wait_for(state='visible',timeout=150000);yes.click()
 page.wait_for_load_state('load');assert len(asked)==1,asked;result['restoredKeys']=sorted(page.evaluate(OWNED))
 page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll(PLAYING)
 restored=native(page,CHEATS);result['restoredToys']=restored['inventory']['toys']
 assert restored['inventory']['toys']==unlocked['inventory']['toys'],(restored['inventory'],unlocked['inventory'])
 assert Counter(native(page,CASE)['rows'])==Counter(case['rows']),'The restored profile has different Case rows'
 assert page.evaluate("localStorage.getItem('petz-port.frame-rate')")=='60'
 assert not errors,errors;page.screenshot(path=str(out/'restored-playing.png'));context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path);parser.add_argument('--idle-only',action='store_true')
 args=parser.parse_args();out=args.out or Path('local/settings-backup')/args.runtime;out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'scope':'Chromium; localStorage settings only, no pets; the engine part unlocks toys with the public cheat','idle':{},'engine':{},'status':'running'}
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    server=serve(False)
    try:idle_page(browser,f'http://127.0.0.1:{server.server_port}',result['idle'])
    finally:server.shutdown();server.server_close()
    if not args.idle_only:
     server=serve(True)
     try:engine(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,result['engine'])
     finally:server.shutdown();server.server_close()
    result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 print(json.dumps(result))
if __name__=='__main__':main()
