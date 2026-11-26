"""Import, back up and restore authored saves from the production idle Petz page.

This intentionally covers the idle page and post-restore idle reload. Native
Close and the resulting closed page belong to the full engine File checker.
"""
import argparse,hashlib,io,json,threading,zipfile
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.mods import ModsConfig
from server.petz.rehoming import RehomingConfig
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.backup_window_download import UI,press_download,download_button

# Valid 2x2, 24-bit PetzPix BMP; generated fixture, no external photo.
PHOTO=bytes([0x42,0x4d,70,0,0,0,0,0,0,0,54,0,0,0,40,0,0,0,2,0,0,0,2,0,0,0,1,0,24,0,0,0,0,0,16,0,0,0])+bytes(16)+bytes([9,8,7,6,5,4,0,0,3,2,1,0,1,2,0,0])
SEED="""async bytes=>{const {openBrowserNativePhotoStorage}=await import('/shared/browser-native-photo-storage.js'),s=await openBrowserNativePhotoStorage();try{await s.commit({name:'petz0.bmp',bytes:Uint8Array.from(bytes),stat:{ctime:1700000100,mtime:1700000200},expectedId:null});}finally{s.close();}}"""
READ="""async()=>{const {openBrowserNativePhotoStorage}=await import('/shared/browser-native-photo-storage.js'),s=await openBrowserNativePhotoStorage();try{return(await s.loadFiles()).map(f=>({path:f.path,id:f.id,stat:f.stat,bytes:Array.from(f.bytes)}));}finally{s.close();}}"""

PET_INPUT = 'input[type=file][accept=".pet"]'
PET_BYTES = """async()=>{
 const {petFixture}=await import('/tests/petz/browser-file-library.test.js');
 return [1,2].map(guid=>{
  const bytes=petFixture(),header=new DataView(bytes.buffer);
  bytes[0x320]=guid;
  header.setUint16(0x31c,0,true);
  header.setUint16(0x31c,bytes.subarray(0,0x330).reduce((sum,byte)=>sum+byte,0)&65535,true);
  return Array.from(bytes);
 });
}"""
READ_PETS = """async()=>{
 const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js');
 const pets=await openBrowserNativePetStorage();
 try{return (await pets.loadFiles()).map(f=>({name:f.name,path:f.path,id:f.id,stat:f.stat,bytes:Array.from(f.bytes)}));}
 finally{pets.close();}
}"""
PICK_QUEUED = """(input,files)=>{
 const status=document.querySelector('[data-game-status]');
 window.importMessages=[];
 const observer=new MutationObserver(()=>window.importMessages.push(status.textContent));
 observer.observe(status,{childList:true});
 for(const [name,bytes] of files){
  const pick=new DataTransfer();
  pick.items.add(new File([Uint8Array.from(bytes)],name));
  input.files=pick.files;
  input.dispatchEvent(new Event('change'));
 }
}"""

def import_pets(page):
 first,second=page.evaluate(PET_BYTES)
 first_name,second_name='First queued pet.pet','Second queued pet.pet'
 picker=page.locator(PET_INPUT)
 picker.evaluate(PICK_QUEUED,[[first_name,first],['Malformed.pet',[1]],[second_name,second]])
 expected=[UI['import.idle'],UI['import.failed'],UI['import.idle']]
 page.wait_for_function('()=>window.importMessages?.length>=3',timeout=15000)
 assert page.evaluate('window.importMessages')==expected
 seed=page.evaluate(READ_PETS)
 assert len(seed)==2,seed
 for row,name,content in zip(seed,[first_name,second_name],[first,second],strict=True):
  assert row['name']==name and row['path']=='C:\\Petz\\Adopted Petz\\'+name,row
  assert row['bytes']==content and row['id']==hashlib.sha256(bytes(content)).hexdigest(),name
  assert row['stat']['ctime']==row['stat']['mtime']>0,row['stat']
 picker.set_input_files({'name':first_name.upper(),'mimeType':'application/octet-stream','buffer':bytes(second)})
 page.get_by_role('alert').filter(has_text=UI['import.conflict']).wait_for(timeout=15000)
 assert page.evaluate(READ_PETS)==seed
 return seed

def idle(page):
 page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
 page.wait_for_function("()=>entryModule.applicationSession?.snapshot().phase==='idle'",timeout=30000)
 state=page.evaluate('entryModule.applicationSession.snapshot()');assert state['phase']=='idle' and state['application'] is None,state
 # No engine worker; the picture codec's worker (browser-picture-keep-worker.js), started for a photo's JPEG XL package
 # and ended a few seconds after its last job, is not the engine.
 assert not [w.url for w in page.workers if not w.url.endswith('/shared/browser-picture-keep-worker.js')],[w.url for w in page.workers]
 assert page.get_by_role('button',name='Run',exact=True).is_visible()
 return state

def panel(page,kind):
 page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click()
 page.locator('[data-port-command="'+kind+'"]').click()
 p=page.locator('[data-player-transfer="'+kind+'"]');p.wait_for(state='visible');return p

def restore(page,data):
 p=panel(page,'restore');p.locator('input[type=file]').set_input_files({'name':'petz-player-backup.zip','mimeType':'application/zip','buffer':data})
 with page.expect_navigation(wait_until='domcontentloaded',timeout=30000):p.get_by_role('button',name='Restore and reload',exact=True).click()
 return idle(page)

def run(browser,origin,out):
 result={};requests=[];errors=[]
 def watch(page):
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url))
  page.goto(origin+'/petz/');return idle(page)
 def save(): (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 context=browser.new_context(viewport={'width':900,'height':850},accept_downloads=True);page=context.new_page()
 try:
  result['beforeRun']=watch(page);pet_seed=import_pets(page);page.evaluate(SEED,list(PHOTO));seed=page.evaluate(READ)
  p=panel(page,'backup');assert p.locator('[role=status]').inner_text()=='','nothing is made before Download is pressed'
  download,_=press_download(page,p,timeout=30000);data=Path(download.path()).read_bytes()
  with zipfile.ZipFile(io.BytesIO(data)) as archive:
   assert archive.read('Photos/petz0.bmp')==PHOTO
   result['members']=archive.namelist()
   assert sorted(name for name in archive.namelist() if name.startswith('Pets/'))==['Pets/'+row['name'] for row in pet_seed]
   for row in pet_seed:
    assert archive.read('Pets/'+row['name'])==bytes(row['bytes']),row['name']
  result['filename']=download.suggested_filename;page.screenshot(path=str(out/'idle-backup.png'));p.get_by_role('button',name='Close',exact=True).click();idle(page)
  p=panel(page,'restore');p.get_by_role('button',name='Close',exact=True).click();idle(page)
  p=panel(page,'restore');p.locator('input[type=file]').set_input_files({'name':'invalid.zip','mimeType':'application/zip','buffer':b'not a ZIP'});p.get_by_role('button',name='Restore and reload',exact=True).click();p.wait_for(state='visible');page.wait_for_function("()=>document.querySelector('[data-player-transfer=restore] [role=status]')?.textContent.length>0")
  result['invalid']=p.locator('[role=status]').inner_text();assert page.evaluate(READ)==seed and page.evaluate(READ_PETS)==pet_seed;p.get_by_role('button',name='Close',exact=True).click();idle(page)
 except BaseException:
  page.screenshot(path=str(out/'source-failure.png'));raise
 finally:context.close();save()
 context=browser.new_context(viewport={'width':900,'height':850},accept_downloads=True);page=context.new_page()
 try:
  watch(page);assert page.evaluate(READ)==[] and page.evaluate(READ_PETS)==[]
  result['restoredIdle']=restore(page,data);first=page.evaluate(READ);assert first==seed
  assert page.evaluate(READ_PETS)==pet_seed
  result['duplicateIdle']=restore(page,data);assert page.evaluate(READ)==first and page.evaluate(READ_PETS)==pet_seed
  result['photoSha256']=hashlib.sha256(bytes(first[0]['bytes'])).hexdigest();result['exactPhotoAndMetadata']=True
  result['petHashes']={row['name']:row['id'] for row in pet_seed}
  # Reopen after the second navigation: catches stale transfer ownership/menu
  # callbacks independently of native startup prompts or active-game state.
  p=panel(page,'backup');download_button(p).wait_for(state='visible');page.screenshot(path=str(out/'restored-idle-backup.png'));p.get_by_role('button',name='Close',exact=True).click();idle(page)
  assert not errors,errors;assert not any('browser-native-application-worker.js' in url or '/native-application/' in url for url in requests),requests
  result.update(status='passed',engineStarted=False,workerCount=len(page.workers),pageErrors=errors)
 except BaseException:
  page.screenshot(path=str(out/'restore-failure.png'));result['failureState']=page.evaluate('entryModule.applicationSession.snapshot()');raise
 finally:context.close();save()
 return result

@contextmanager
def idle_file_transfer_server(*,game_chooser=False,skip_pregame=False):
 with TemporaryDirectory() as directory:
  root=Path(directory)
  base=handler_for(SimpleNamespace(),root/'audio',root/'textures',pet_sample_root=root/'pets',
                   font_packet_path=root/'fonts.json',voice_root=root/'voice',kept_voice_root=root/'voice',
                   runtime_config={'skipPregame':skip_pregame},public_url='',game_chooser=game_chooser,
                   oddballz_bundle_root=root/'oddballz',oddballz_max_creatures=1,
                   mods_config=ModsConfig(),rehoming_config=RehomingConfig(directory=root/'rehoming'),
                   crash_report_config=CrashReportConfig(directory=root/'reports'))
  class Handler(base):
   def log_message(self,*args):pass
  with PetzHTTPServer(('127.0.0.1',0),Handler) as server:
   thread=threading.Thread(target=server.serve_forever,daemon=True)
   thread.start()
   try:yield f'http://127.0.0.1:{server.server_port}'
   finally:
    server.shutdown();thread.join()

def main():
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument('--out',type=Path,default=Path('local/idle-file-transfer'))
 p.add_argument('--browser',choices=('msedge','chromium'),default='msedge')
 a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
 paths=[Path('web')/n for n in ['petz/native-application-page.js','shared/browser-application-menu-platform.js','petz/browser-player-transfer-panel.js','shared/browser-player-transfer-panel.js','petz/browser-player-backup.js','shared/browser-backup-core.js','shared/browser-native-photo-storage.js']];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths};before=pins()
 try:
  with idle_file_transfer_server() as origin,sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge' if a.browser=='msedge' else None,headless=True,args=['--disable-gpu'])
   try:result=run(browser,origin,a.out)
   finally:browser.close()
 finally:
  after=pins();(a.out/'pins.json').write_text(json.dumps({'before':before,'after':after},indent=2),encoding='utf-8');assert before==after
 print(json.dumps(result),flush=True)
if __name__=='__main__':main()
