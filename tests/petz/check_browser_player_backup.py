"""Combined player ZIP storage validation and File-menu browser acceptance.

Storage checks cover exact bytes/times for pets, playscenes and photos, duplicate
names and rejected archives. The page check delegates to the current File-menu
checker, including invalid input, native Close, reload and duplicate restore.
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
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel,built_cat
from tests.petz.check_browser_native_editor_save import EDITOR,FILE,NAME,session,find_again
from tests.petz.backup_window_download import press_download

ROOT=Path(__file__).parents[2]
CAT_FILE=None  # the file (a Path) of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out
LOGS=ROOT/'local'/'combined-backup'
STORES="""async()=>{const [{openBrowserNativePetStorage},{openBrowserNativePlaysceneStorage},{openBrowserNativePhotoStorage}]=await Promise.all([import('/petz/browser-native-pet-storage.js'),import('/petz/browser-native-playscene-storage.js'),import('/shared/browser-native-photo-storage.js')]),pets=await openBrowserNativePetStorage(),scenes=await openBrowserNativePlaysceneStorage(),photos=await openBrowserNativePhotoStorage();
 try{const row=f=>({path:f.path,name:f.name,id:f.id,stat:f.stat,bytes:Array.from(f.bytes)});return{pets:(await pets.loadFiles()).map(row),playscenes:(await scenes.loadFiles()).map(row),photos:(await photos.loadFiles()).map(row)};}finally{pets.close();scenes.close();photos.close();}}"""
# A photo as WriteDIB 43cd10 writes it ("BM", the file size, offset 54, a 2 by 2 24-bit DIB).
PHOTO=bytes([0x42,0x4d,70,0,0,0,0,0,0,0,54,0,0,0,40,0,0,0,2,0,0,0,2,0,0,0,1,0,24,0,0,0,0,0,16,0,0,0])+bytes(16)+bytes([9,8,7,6,5,4,0,0,3,2,1,0,1,2,0,0])
# Puts a photo into the game's photo store, as closing a PetzPix file does (browser-native-photo-storage.js).
STORE_PHOTO="""async bytes=>{const {openBrowserNativePhotoStorage}=await import('/shared/browser-native-photo-storage.js'),store=await openBrowserNativePhotoStorage();try{await store.commit({name:'petz0.bmp',bytes:Uint8Array.from(bytes),stat:{ctime:1700000100,mtime:1700000200},expectedId:null});}finally{store.close();}}"""
# Reads a file through the native ifstream where the Application runs.
NATIVE_FILE="""(R,C,G,path)=>{const{world}=R.owners,z=s=>Uint8Array.from(s+'\\0',c=>c.charCodeAt(0)),input=world.constructNativePetSaveFileInput(z(path),0xa1,world.getNativePetSaveFileOpenProtection(),1);if(input.fileDescriptor===-1){world.destroyNativePetSaveFileInput(input);return null;}const bytes=Array.from(input.copyOriginal());world.closeNativePetSaveFileInput(input);world.destroyNativePetSaveFileInput(input);return bytes;}"""

STORAGE=r"""async petBytes=>{
 const [{openBrowserNativePetStorage},{openBrowserNativePlaysceneStorage},{exportBrowserPlayerBackup,restoreBrowserPlayerBackup},{decodeBackupArchive,encodeBackupArchive},{openBrowserNativePhotoStorage}]=await Promise.all(['/petz/browser-native-pet-storage.js','/petz/browser-native-playscene-storage.js','/petz/browser-player-backup.js','/shared/browser-file-backup.js','/shared/browser-native-photo-storage.js'].map(m=>import(m)));
 const id=crypto.randomUUID(),check=(v,n)=>{if(!v)throw Error(n);},equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),cat=Uint8Array.from(petBytes);
 const sig='Playscene Editor (c) 2002 Ubi Soft Inc.',scene=tail=>{const out=[0,0,0,5],i32=v=>out.push(v&255,v>>8&255,v>>16&255,v>>>24),text=s=>{i32(s.length);for(const c of s)out.push(c.charCodeAt(0));};text(sig);out.push(0);text('');text(Array.from(tail,v=>v.toString(16).padStart(2,'0')).join(''));out.push(0);text('');text('Scene');i32(1);out.push(1);text('');text('');i32(0);i32(0);out.push(0,0);i32(50);i32(0);out.push(0,0);i32(0);i32(2);i32(0);i32(256);i32(1024);i32(256);out.push(0);for(let i=0;i<10;i++)i32(0);for(const v of[15,42,62,85])i32(v);out.push(0);text('done');return Uint8Array.from(out);};
 // A photo as WriteDIB writes it: one row of 24-bit grey pixels, one for each value of tail.
 const photo=tail=>{const stride=(tail.length*3+3)&~3,b=new Uint8Array(54+stride),d=new DataView(b.buffer);b.set([0x42,0x4d]);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,tail.length,true);d.setInt32(22,1,true);d.setUint16(26,1,true);d.setUint16(28,24,true);tail.forEach((v,i)=>b.fill(v,54+i*3,57+i*3));return b;};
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
 // A playscene the game cannot read is left out by name and everything else is restored: the pets, the good playscene, the photos.
 const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
 const bad=scene([9]).slice(0,-6),badId=await digest(bad);
 const partly=new File([encodeBackupArchive('backup.json',{...manifest,playscenes:[manifest.playscenes[0],{id:badId,path:'Resource\\Area\\Bad.env',size:bad.length,ctime:1,mtime:1}]},{...Object.fromEntries([...members].filter(([n])=>n!=='Playscenes/Park.env')),'Playscenes/Bad.env':bad})],'partly.zip');
 const skipping=await open('-skip'),partial=await restoreBrowserPlayerBackup({...skipping,file:partly});
 check(JSON.stringify(partial)===JSON.stringify({pets:{imported:2,duplicates:0,kept:0,total:2},playscenes:{imported:1,duplicates:0,kept:0,total:1,skipped:[{name:'Bad.env',reason:'damaged'}]},photos:{imported:2,duplicates:0,kept:0,total:2}}),'one playscene left out '+JSON.stringify(partial));
 const arrived=await list(skipping);check(same(arrived.pets,before.pets)&&same(arrived.photos,before.photos)&&same(arrived.playscenes,[before.playscenes[0]]),'the pets, the photos and the good playscene arrived; the bad one did not');
 // A rejected archive changes nothing: a playscenes section that does not describe the archive stops the valid pets too.
 const empty=await open('-empty');
 const broken=new File([encodeBackupArchive('backup.json',{...manifest,playscenes:[{...manifest.playscenes[0],size:manifest.playscenes[0].size+1},manifest.playscenes[1]]},Object.fromEntries(members))],'broken.zip');
 let message=null;try{await restoreBrowserPlayerBackup({...empty,file:broken});}catch(e){message=e.message;}check(message?.includes('Playscene backup size mismatch'),'rejected '+message);
 // A bad photo section stops the valid pets and playscenes too.
 const notPhoto=scene([8]),notPhotoId=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',notPhoto)),x=>x.toString(16).padStart(2,'0')).join('');
 const brokenPhoto=new File([encodeBackupArchive('backup.json',{...manifest,photos:[{id:notPhotoId,path:'PetzPix\\petz9.bmp',size:notPhoto.length,ctime:1,mtime:1}]},{...Object.fromEntries([...members].filter(([n])=>!n.startsWith('Photos/'))),'Photos/petz9.bmp':notPhoto})],'broken-photo.zip');
 let photoMessage=null;try{await restoreBrowserPlayerBackup({...empty,file:brokenPhoto});}catch(e){photoMessage=e.message;}check(photoMessage?.includes('saved Petz Photo bitmap'),'rejected photo '+photoMessage);
 const untouched=await list(empty);check(!untouched.pets.length&&!untouched.playscenes.length&&!untouched.photos.length,'rejected restore changes nothing');
 for(const s of[source,reopened,empty,skipping])for(const store of Object.values(s))store.close();
 for(const suffix of['','-restore','-empty','-skip'])for(const db of['player-backup-pets-'+id+suffix,'player-backup-pets-'+id+suffix+'.blobs','player-backup-scenes-'+id+suffix,'player-backup-photos-'+id+suffix])indexedDB.deleteDatabase(db);
 return{roundTrip:true,folders:before.pets.map(f=>f.path),archiveMembers:[...members.keys()],reexportIdentical:true,duplicates:true,kept:true,skippedPlayscenes:partial.playscenes.skipped,rejectedUnchanged:message,rejectedPhoto:photoMessage};
}"""


def storage_check(browser,origin):
 page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto(origin+'/petz/browser-player-backup.js');result=page.evaluate(STORAGE,list(CAT_FILE.read_bytes()));assert not errors,errors;return result
 finally:page.close()


def wait_status(page,text,timeout=60000):
 page.get_by_role('status').filter(has_text=text).wait_for(timeout=timeout)
 return page.get_by_role('status').filter(has_text=text).inner_text()


def file_panel(page,kind):
 page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click()
 page.locator('[data-port-command="'+kind+'"]').click()
 panel=page.locator('[data-player-transfer="'+kind+'"]');panel.wait_for(state='visible');return panel


def back_up(page):
 panel=file_panel(page,'backup');download,_=press_download(page,panel)
 data=Path(download.path()).read_bytes();panel.get_by_role('button',name='Close',exact=True).click()
 return download.suggested_filename,data


def restore(page,data):
 panel=file_panel(page,'restore');panel.locator('input[type=file]').set_input_files({'name':'petz-player-backup.zip','mimeType':'application/zip','buffer':data})
 playing=page.evaluate("entryModule.applicationSession.snapshot().phase") in ('playing','stopped')
 with page.expect_navigation(wait_until='domcontentloaded',timeout=240000):
  panel.get_by_role('button',name='Restore and reload',exact=True).click()
  if playing:page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True).click(timeout=150000)
 page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")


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
 travel(page,poll,tick,'global66ab54', 0x3ca4,'Editor')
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
 page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
 poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
 assert ('worker' if application_worker(page) else 'main')==runtime
 return native(page,AREA)


def page_check(browser,origin,idle_origin,runtime):
 from tests.petz.check_browser_file_transfer_menu import run
 out=LOGS/runtime;out.mkdir(parents=True,exist_ok=True)
 return run(browser,origin,runtime,out,with_editor=True,cat_file=CAT_FILE)


def main():
 parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['worker','main'],default='worker');parser.add_argument('--storage-only',action='store_true');parser.add_argument('--out',type=Path,default=LOGS,help='folder for the cat built for the run (pets/)');args=parser.parse_args()
 LOGS.mkdir(parents=True,exist_ok=True);assets=load_project_assets();servers=[]
 global CAT_FILE;CAT_FILE=Path(built_cat(args.out))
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
