"""The page's Back up and Restore controls (one ZIP of every stored pet,
Editor playscene and photo) against real IndexedDB, with real page input.

Storage part (no game): pets, playscenes and photos committed to fresh stores are
exported and restored into empty ones with exact bytes, folders, order and
times; a second restore is all duplicates, a changed same-name item is kept,
and a rejected archive changes nothing.

Page part, in the default worker runtime or with --runtime main:
1. A fresh profile starts with PETZ_SKIP_PREGAME, imports the saved test male
   cat (a read-only copy) through the page, saves a playscene in the original
   Editor and presses Back up. The downloaded ZIP, read with Python's zipfile,
   must hold backup.json, Pets/<the cat's file name> with its exact installed
   bytes, Playscenes/<name>.env with the playscene's exact saved bytes and
   Photos/petz0.bmp with the exact bytes of a photo in the game's photo store.
2. A second fresh profile starts the game: Restore is disabled while it runs.
   After Close game, Restore adds all three items; a second Restore keeps them.
   After a reload the native filesystem holds the cat's exact bytes, Go To >
   Custom Scenes lists the playscene, the Editor reads its exact bytes and
   C:\\Petz\\PetzPix\\petz0.bmp holds the photo's exact bytes;
   after another reload the cat is in the Case list and is admitted from it.
3. A third fresh profile without PETZ_SKIP_PREGAME restores before Run, and
   Back up then downloads a byte-identical archive.
"""
import argparse
import io
import json
import re
import threading
import time
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.native_application_context import native,application_worker
from tests.native_case_admission_browser import admit_native_case_pet
from tests.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.check_browser_native_editor_save import EDITOR,FILE,NAME,session,find_again
from tests.fixture_pets import fixture_pet_path

ROOT=Path(__file__).parents[1]
SAVED_PET=fixture_pet_path('Pouncer')
LOGS=ROOT/'local'/'combined-backup'
STORES="""async()=>{const [{openBrowserNativePetStorage},{openBrowserNativePlaysceneStorage},{openBrowserNativePhotoStorage}]=await Promise.all([import('/browser-native-pet-storage.js'),import('/browser-native-playscene-storage.js'),import('/browser-native-photo-storage.js')]),pets=await openBrowserNativePetStorage(),scenes=await openBrowserNativePlaysceneStorage(),photos=await openBrowserNativePhotoStorage();
 try{const row=f=>({path:f.path,name:f.name,id:f.id,stat:f.stat,bytes:Array.from(f.bytes)});return{pets:(await pets.loadFiles()).map(row),playscenes:(await scenes.loadFiles()).map(row),photos:(await photos.loadFiles()).map(row)};}finally{pets.close();scenes.close();photos.close();}}"""
# A photo as WriteDIB 43cd10 writes it ("BM", the file size, offset 54, a 2 by 2 24-bit DIB).
PHOTO=bytes([0x42,0x4d,70,0,0,0,0,0,0,0,54,0,0,0,40,0,0,0,2,0,0,0,2,0,0,0,1,0,24,0,0,0,0,0,16,0,0,0])+bytes(16)+bytes([9,8,7,6,5,4,0,0,3,2,1,0,1,2,0,0])
# Puts a photo into the game's photo store, as closing a PetzPix file does (browser-native-photo-storage.js).
STORE_PHOTO="""async bytes=>{const {openBrowserNativePhotoStorage}=await import('/browser-native-photo-storage.js'),store=await openBrowserNativePhotoStorage();try{await store.commit({name:'petz0.bmp',bytes:Uint8Array.from(bytes),stat:{ctime:1700000100,mtime:1700000200},expectedId:null});}finally{store.close();}}"""
# Reads a file through the native ifstream where the Application runs.
NATIVE_FILE="""(R,C,G,path)=>{const{world}=R.owners,z=s=>Uint8Array.from(s+'\\0',c=>c.charCodeAt(0)),input=world.constructNativePetSaveFileInput(z(path),0xa1,world.getNativePetSaveFileOpenProtection(),1);if(input.fileDescriptor===-1){world.destroyNativePetSaveFileInput(input);return null;}const bytes=Array.from(input.copyOriginal());world.closeNativePetSaveFileInput(input);world.destroyNativePetSaveFileInput(input);return bytes;}"""

STORAGE=r"""async petBytes=>{
 const [{openBrowserNativePetStorage},{openBrowserNativePlaysceneStorage},{exportBrowserPlayerBackup,restoreBrowserPlayerBackup},{decodeBackupArchive,encodeBackupArchive},{openBrowserNativePhotoStorage}]=await Promise.all(['/browser-native-pet-storage.js','/browser-native-playscene-storage.js','/browser-player-backup.js','/browser-file-backup.js','/browser-native-photo-storage.js'].map(m=>import(m)));
 const id=crypto.randomUUID(),check=(v,n)=>{if(!v)throw Error(n);},equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),cat=Uint8Array.from(petBytes);
 const sig='Playscene Editor (c) 2002 Ubi Soft Inc.',scene=tail=>{const b=new Uint8Array(8+sig.length+tail.length),d=new DataView(b.buffer);b.set([0,0,0,5]);d.setInt32(4,sig.length,true);for(let i=0;i<sig.length;i++)b[8+i]=sig.charCodeAt(i);b.set(tail,8+sig.length);return b;};
 const photo=tail=>{const b=new Uint8Array(54+tail.length),d=new DataView(b.buffer);b.set([0x42,0x4d]);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);b.set(tail,54);return b;};
 const open=async suffix=>({pets:await openBrowserNativePetStorage({name:'player-backup-pets-'+id+suffix}),playscenes:await openBrowserNativePlaysceneStorage({name:'player-backup-scenes-'+id+suffix}),photos:await openBrowserNativePhotoStorage({name:'player-backup-photos-'+id+suffix})});
 const files=async store=>(await store.loadFiles()).map(f=>({path:f.path,id:f.id,stat:f.stat,bytes:f.bytes})),list=async s=>({pets:await files(s.pets),playscenes:await files(s.playscenes),photos:await files(s.photos)});
 const same=(a,b)=>a.length===b.length&&a.every((f,i)=>f.path===b[i].path&&f.id===b[i].id&&f.stat.ctime===b[i].stat.ctime&&f.stat.mtime===b[i].stat.mtime&&equal(f.bytes,b[i].bytes));
 const source=await open('');
 const adopted=await source.pets.commit({name:'Backup Cat.pet',bytes:cat,stat:{ctime:-7,mtime:1700000000},expectedId:null});
 await source.pets.commit({name:'\u20ac Cat.pet',bytes:cat,stat:{ctime:3,mtime:4},expectedId:null});
 await source.pets.move({source:'C:\\Petz\\Adopted Petz\\\x80 Cat.pet',target:'C:\\Petz\\RunAway Petz\\\x80 Cat.pet',expectedId:adopted.id});
 await source.playscenes.commit({name:'Garden.env',bytes:scene([1,2,3]),stat:{ctime:100,mtime:202},expectedId:null});
 await source.playscenes.commit({name:'Park.env',bytes:scene([4]),stat:{ctime:5,mtime:6},expectedId:null});
 await source.photos.commit({name:'petz0.bmp',bytes:photo([1,2,3]),stat:{ctime:7,mtime:8},expectedId:null});
 await source.photos.commit({name:'petz1.bmp',bytes:photo([4,5]),stat:{ctime:-9,mtime:10},expectedId:null});
 const before=await list(source),backup=await exportBrowserPlayerBackup(source),{manifest,members}=await decodeBackupArchive(backup.file,'backup.json',/^/);
 check(before.pets.map(f=>f.path).join()==='C:\\Petz\\Adopted Petz\\Backup Cat.pet,C:\\Petz\\RunAway Petz\\\x80 Cat.pet','source pets '+JSON.stringify(before.pets.map(f=>f.path)));
 check(backup.pets===2&&backup.playscenes===2&&backup.photos===2&&manifest.pets[1].path==='RunAway Petz\\\u20ac Cat.pet'&&manifest.photos.map(f=>f.path).join()==='PetzPix\\petz0.bmp,PetzPix\\petz1.bmp','manifest '+JSON.stringify(manifest));
 // Each pet, playscene and photo is its own named member holding its exact stored bytes.
 const names=['Pets/Backup Cat.pet','Pets/RunAway Petz/€ Cat.pet','Playscenes/Garden.env','Playscenes/Park.env','Photos/petz0.bmp','Photos/petz1.bmp'];
 check([...members.keys()].join('|')===names.join('|')&&[...before.pets,...before.playscenes,...before.photos].every((f,i)=>equal(members.get(names[i]),f.bytes)),'members '+JSON.stringify([...members.keys()]));
 const target=await open('-restore');check(JSON.stringify(await restoreBrowserPlayerBackup({...target,file:backup.file}))===JSON.stringify({pets:{imported:2,duplicates:0,kept:0,total:2},playscenes:{imported:2,duplicates:0,kept:0,total:2},photos:{imported:2,duplicates:0,kept:0,total:2}}),'restore into empty stores');
 for(const s of Object.values(target))s.close();const reopened=await open('-restore'),after=await list(reopened);
 check(same(after.pets,before.pets)&&same(after.playscenes,before.playscenes)&&same(after.photos,before.photos),'reopened exact bytes, folders, order and times');
 const again=await exportBrowserPlayerBackup(reopened);check(equal(new Uint8Array(await again.file.arrayBuffer()),new Uint8Array(await backup.file.arrayBuffer())),'re-export after restore is byte-identical');
 check(JSON.stringify(await restoreBrowserPlayerBackup({...reopened,file:backup.file}))===JSON.stringify({pets:{imported:0,duplicates:2,kept:0,total:2},playscenes:{imported:0,duplicates:2,kept:0,total:2},photos:{imported:0,duplicates:2,kept:0,total:2}}),'second restore is all duplicates');
 const garden=after.playscenes[0];await reopened.playscenes.commit({name:'Garden.env',bytes:scene([7]),stat:{ctime:1,mtime:2},expectedId:garden.id});
 await reopened.photos.commit({name:'petz1.bmp',bytes:photo([6]),stat:{ctime:1,mtime:2},expectedId:after.photos[1].id});
 const removed=await reopened.pets.remove({name:'Backup Cat.pet',expectedId:after.pets[0].id});check(removed,'removed one pet');
 check(JSON.stringify(await restoreBrowserPlayerBackup({...reopened,file:backup.file}))===JSON.stringify({pets:{imported:1,duplicates:1,kept:0,total:2},playscenes:{imported:0,duplicates:1,kept:1,total:2},photos:{imported:0,duplicates:1,kept:1,total:2}}),'a missing pet returns and a changed playscene or photo is kept');
 check(equal((await reopened.playscenes.loadFiles())[0].bytes,scene([7]))&&equal((await reopened.photos.loadFiles())[1].bytes,photo([6])),'kept playscene and photo bytes unchanged');
 // A rejected archive changes nothing: a bad playscene section stops the valid pets too.
 const empty=await open('-empty'),bad=scene([9]);bad[10]^=1;const badId=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bad)),x=>x.toString(16).padStart(2,'0')).join('');
 const broken=new File([encodeBackupArchive('backup.json',{...manifest,playscenes:[{id:badId,path:'Resource\\Area\\Bad.env',size:bad.length,ctime:1,mtime:1}]},{[names[0]]:members.get(names[0]),[names[1]]:members.get(names[1]),'Playscenes/Bad.env':bad})],'broken.zip');
 let message=null;try{await restoreBrowserPlayerBackup({...empty,file:broken});}catch(e){message=e.message;}check(message?.includes('Editor playscene'),'rejected '+message);
 // A bad photo section stops the valid pets and playscenes too.
 const notPhoto=scene([8]),notPhotoId=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',notPhoto)),x=>x.toString(16).padStart(2,'0')).join('');
 const brokenPhoto=new File([encodeBackupArchive('backup.json',{...manifest,photos:[{id:notPhotoId,path:'PetzPix\\petz9.bmp',size:notPhoto.length,ctime:1,mtime:1}]},{...Object.fromEntries([...members].filter(([n])=>!n.startsWith('Photos/'))),'Photos/petz9.bmp':notPhoto})],'broken-photo.zip');
 let photoMessage=null;try{await restoreBrowserPlayerBackup({...empty,file:brokenPhoto});}catch(e){photoMessage=e.message;}check(photoMessage?.includes('saved Petz Photo bitmap'),'rejected photo '+photoMessage);
 const untouched=await list(empty);check(!untouched.pets.length&&!untouched.playscenes.length&&!untouched.photos.length,'rejected restore changes nothing');
 for(const s of[source,reopened,empty])for(const store of Object.values(s))store.close();
 for(const suffix of['','-restore','-empty'])for(const db of['player-backup-pets-'+id+suffix,'player-backup-pets-'+id+suffix+'.blobs','player-backup-scenes-'+id+suffix,'player-backup-photos-'+id+suffix])indexedDB.deleteDatabase(db);
 return{roundTrip:true,folders:before.pets.map(f=>f.path),archiveMembers:[...members.keys()],reexportIdentical:true,duplicates:true,kept:true,rejectedUnchanged:message,rejectedPhoto:photoMessage};
}"""


def storage_check(browser,origin):
 page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto(origin+'/browser-player-backup.js');result=page.evaluate(STORAGE,list(SAVED_PET.read_bytes()));assert not errors,errors;return result
 finally:page.close()


def wait_status(page,text,timeout=60000):
 page.get_by_role('status').filter(has_text=text).wait_for(timeout=timeout)
 return page.get_by_role('status').filter(has_text=text).inner_text()


def back_up(page):
 with page.expect_download(timeout=60000) as download:page.get_by_role('button',name='Back up',exact=True).click()
 data=Path(download.value.path()).read_bytes()
 return download.value.suggested_filename,data


def restore(page,data):
 with page.expect_file_chooser(timeout=30000) as chooser:page.get_by_role('button',name='Restore',exact=True).click()
 chooser.value.set_files({'name':'petz-player-backup.zip','mimeType':'application/zip','buffer':data})


def archive(data):
 with zipfile.ZipFile(io.BytesIO(data)) as z:
  return json.loads(z.read('backup.json')),{name:z.read(name) for name in z.namelist()}


def save_playscene(page,poll):
 """The original Editor flow of check_browser_native_editor_save.py: Advanced on, Roll and Grow ticked, description and author, name, Save."""
 tick=lambda:page.evaluate(SNAPSHOT)['tick']
 def dialog(n):
  poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null");return page.locator(f'[data-native-dialog-id="{n}"]')
 def menu(d,top,row):
  d.get_by_role('menuitem',name=top,exact=True).click();d.locator('[role=menu] button',has_text=row).first.click()
 travel(page,poll,tick,'global66aacc',0x3c90,'Editor')
 d=dialog(252);menu(d,'Advanced','Advanced Options On');poll("()=>document.querySelector('[data-native-dialog-id=\"252\"] [role=menu]')===null")
 menu(d,'Goto','Roll');d=dialog(261);d.locator('[data-native-control-id="1234"]').click()
 menu(d,'Goto','Grow');d=dialog(262);d.locator('[data-native-control-id="1254"]').click()
 menu(d,'Goto','Write About Your Playscene');d=dialog(271)
 d.locator('[data-native-control-id="1269"]').fill('A sunny garden made in the browser.');d.locator('[data-native-control-id="1211"]').fill('Tester')
 d.locator('[data-native-control-id="10001"]').click();d=dialog(272)
 d.locator('[data-native-control-id="1269"]').fill(NAME);d.locator('[data-native-control-id="10001"]').click()
 alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=120000)
 assert f"Your playscene '{NAME}' has been saved." in alert.inner_text()
 alert.get_by_role('button',name='OK').click();alert.wait_for(state='detached',timeout=60000)
 dialog(252);state=native(page,EDITOR);assert state['page']==0 and state['saved']==1 and state['name']==NAME,state
 return native(page,FILE,NAME)['bytes']


def play(page,poll,runtime,origin):
 page.goto(origin+('/?runtime=main' if runtime=='main' else '/'));page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
 poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
 assert ('worker' if application_worker(page) else 'main')==runtime
 return native(page,AREA)


def close_game(page):
 page.get_by_role('button',name='Close game',exact=True).click()
 dialog=page.get_by_role('alertdialog');dialog.wait_for(state='visible',timeout=60000);dialog.get_by_role('button',name='Yes',exact=True).click()
 page.wait_for_function("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=120000);wait_status(page,'Game closed.')


def page_check(browser,origin,idle_origin,runtime):
 cat=SAVED_PET.read_bytes();out={'runtime':runtime}
 # 1. Import the cat and save a playscene, then Back up.
 context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True)
 try:
  page,errors,poll=session(context);assert play(page,poll,runtime,origin)=='Adoption Center'
  assert page.get_by_role('button',name='Restore',exact=True).is_disabled(),'Restore is disabled while the game runs'
  page.locator('input[type=file]').set_input_files({'name':SAVED_PET.name,'mimeType':'application/octet-stream','buffer':cat});wait_status(page,'Pet imported.')
  saved=save_playscene(page,poll);page.evaluate(STORE_PHOTO,list(PHOTO))
  name,data=back_up(page);out['backupStatus']=wait_status(page,'Backed up')
  assert re.fullmatch(r'petz-player-backup-\d{8}T\d{6}\.\d{3}Z\.zip',name) and out['backupStatus'].startswith('Backed up 1 pet, 1 playscene and 1 photo.'),out
  manifest,files=archive(data);out['manifest']=manifest
  out['members']=list(files);assert out['members']==['backup.json','Pets/'+SAVED_PET.name,'Playscenes/'+NAME+'.env','Photos/petz0.bmp'],out['members']
  assert files['Pets/'+SAVED_PET.name]==cat and list(files['Playscenes/'+NAME+'.env'])==saved and files['Photos/petz0.bmp']==PHOTO,'members hold the exact stored bytes'
  assert [(p['path'],p['size'],p['ctime'],p['mtime']) for p in manifest['photos']]==[('PetzPix\\petz0.bmp',len(PHOTO),1700000100,1700000200)],manifest
  assert [p['path'] for p in manifest['pets']]==['Adopted Petz\\'+SAVED_PET.name] and [p['path'] for p in manifest['playscenes']]==['Resource\\Area\\'+NAME+'.env'],manifest
  assert not errors,errors
 finally:context.close()
 (LOGS/f'player-backup-{runtime}.zip').write_bytes(data)
 # 2. Restore after Close game in an empty profile, then reload.
 context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True)
 try:
  page,errors,poll=session(context);play(page,poll,runtime,origin)
  assert page.get_by_role('button',name='Restore',exact=True).is_disabled(),'Restore is disabled while the game runs'
  close_game(page);restore(page,data)
  out['restoreStatus']=wait_status(page,'Restored');assert out['restoreStatus']=='Restored 1 pet, 1 playscene and 1 photo. Reload this page to make them available.',out
  stored=page.evaluate(STORES)
  assert [(f['name'],bytes(f['bytes'])==cat,f['stat']) for f in stored['pets']]==[(SAVED_PET.name,True,{'ctime':manifest['pets'][0]['ctime'],'mtime':manifest['pets'][0]['mtime']})],stored['pets'][0]['stat']
  assert [(f['name'],f['bytes']==saved) for f in stored['playscenes']]==[(NAME+'.env',True)],[f['name'] for f in stored['playscenes']]
  assert [(f['name'],bytes(f['bytes'])==PHOTO,f['stat']) for f in stored['photos']]==[('petz0.bmp',True,{'ctime':1700000100,'mtime':1700000200})],stored['photos']
  restore(page,data);out['secondRestoreStatus']=wait_status(page,'Restored 0')
  assert out['secondRestoreStatus']=='Restored 0 pets, 0 playscenes and 0 photos. 3 items already stored under the same name were kept. Reload this page to make them available.',out
  assert not errors,errors
  page.close();page,errors,poll=session(context);out['reloadedArea']=play(page,poll,runtime,origin)
  out['nativePetBytes']=native(page,NATIVE_FILE,'C:\\Petz\\Adopted Petz\\'+SAVED_PET.name)==list(cat);assert out['nativePetBytes'],out
  out['nativePhotoBytes']=native(page,NATIVE_FILE,'C:\\Petz\\PetzPix\\petz0.bmp')==list(PHOTO);assert out['nativePhotoBytes'],out
  tick=lambda:page.evaluate(SNAPSHOT)['tick']
  if out['reloadedArea']!='Adoption Center':travel(page,poll,tick,'global66ab54',0x3ca4,'Adoption Center')
  out['reloaded']=find_again(page,poll,saved);assert not errors,errors
  page.close();page,errors,poll=session(context);area=play(page,poll,runtime,origin)
  tick=lambda:page.evaluate(SNAPSHOT)['tick']
  if area!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
  slot,path,_=admit_native_case_pet(page,poll);out['caseAdmission']={'slot':slot['index'],'path':path}
  page.screenshot(path=str(LOGS/f'player-backup-restored-{runtime}.png'));assert not errors,errors
 finally:context.close()
 # 3. Restore before Run (no skip-pregame); Back up then gives the same archive.
 context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True)
 try:
  page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(idle_origin+('/?runtime=main' if runtime=='main' else '/'));page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
  page.get_by_role('button',name='Run',exact=True).wait_for()
  page.get_by_role('button',name='Back up',exact=True).click();wait_status(page,'There are no saved pets, playscenes or photos to back up.')
  restore(page,data);out['idleRestoreStatus']=wait_status(page,'Restored')
  assert out['idleRestoreStatus']=='Restored 1 pet, 1 playscene and 1 photo. Run the game to make them available.',out
  _,again=back_up(page);out['idleReexportIdentical']=again==data;assert out['idleReexportIdentical'],out
  assert page.evaluate("()=>entryModule.applicationSession.snapshot().phase")=='idle' and not errors,errors
 finally:context.close()
 return out


def main():
 parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['worker','main'],default='worker');parser.add_argument('--storage-only',action='store_true');args=parser.parse_args()
 LOGS.mkdir(parents=True,exist_ok=True);assets=load_project_assets();servers=[]
 for skip in(True,False):
  base=handler_for(assets,runtime_config={'hidden':[],'disabled':[],'skipPregame':skip})
  class Handler(base):
   def log_message(self,*args):pass
  server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();servers.append(server)
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    origins=[f'http://127.0.0.1:{s.server_port}' for s in servers]
    result={'storage':storage_check(browser,origins[1])}
    print(json.dumps(result),flush=True)
    if not args.storage_only:
     result['page']=page_check(browser,origins[0],origins[1],args.runtime);print(json.dumps({'stage':'player-backup-accepted','result':result}),flush=True)
   finally:browser.close()
 finally:
  for s in servers:s.shutdown();s.server_close()

if __name__=='__main__':main()
