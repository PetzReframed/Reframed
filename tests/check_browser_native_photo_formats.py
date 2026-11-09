"""Public General BMP/GIF/PNG preference and original Space camera, real24bit photo output, autosave naming, reload and strict Close. No camera poses/RNG/writes are forced."""
import argparse,hashlib,json,subprocess,sys,threading,time,traceback
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from petz.server import handler_for,PetzHTTPServer
from petz.import_assets import load_project_assets
from tests.check_browser_native_salon_towel import activated_start
from tests.check_browser_native_snow_decoration import close_observed
from tests.check_browser_native_pig_environment import strict_close
from tests.native_application_context import native,application_worker,wait_native
from tests.fixture_pets import fixture_pet_path
from tests.check_browser_native_options import open_general
from tests.check_browser_native_goto import AREA,travel
import tests.check_browser_native_photo as photo

DIB=r"""R=>{const{world,heap}=R.owners,h=world.global65975c;if(!h)throw Error('No native photo');const p=world.globalLock(h);try{return [...heap.bytes(p,0,world.globalSize(h))];}finally{world.globalUnlock(h);}}"""
DECODE=r"""async({bytes,expected})=>{const bitmap=await createImageBitmap(new Blob([Uint8Array.from(bytes)])),c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const rgba=ctx.getImageData(0,0,c.width,c.height).data,rgb=new Uint8Array(c.width*c.height*3),colors=new Set();let alpha=true,error=0;for(let i=0;i<c.width*c.height;i++){alpha&&=rgba[i*4+3]===255;for(let j=0;j<3;j++){rgb[i*3+j]=rgba[i*4+j];if(expected)error+=(rgb[i*3+j]-expected[i*3+j])**2;}colors.add(rgb[i*3]*65536+rgb[i*3+1]*256+rgb[i*3+2]);}return{width:c.width,height:c.height,opaque:alpha,colors:colors.size,mse:expected?error/rgb.length:null,sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',rgb)),x=>x.toString(16).padStart(2,'0')).join('')};}"""
INPUT=r"""R=>{const{world,heap}=R.owners,s=world.getShlGlobals(),d=world.getNativeApplicationGlobals(),describe=a=>{if(a===null||a===0||a===undefined)return null;const x=a.execution??a,t=x.field0;return{token:heap.token(a),module:t?.module?.container??null,rva:t?.rva??t?.address??null,rect:[x.field140,x.field144,x.field148,x.field14c]};};return{tick:s.field368,mouse:[s.field2f8,s.field2fc],held:describe(world.global66a088?.fieldc),selected:describe(world.global66a098?.fieldc),foregroundMain:world.getForegroundWindow()===s.field540,capture:R.owners.clientInput.diagnostics().captured,photoOpen:d.flag28,photoWanted:d.flag29,blocked:d.flag30,mode:s.field274};}"""
def pixels(dib):
 width=int.from_bytes(dib[4:8],'little',signed=True);height=int.from_bytes(dib[8:12],'little',signed=True);assert width>0 and height>0 and int.from_bytes(dib[14:16],'little')==24
 stride=(width*3+3)&~3;rgb=bytearray()
 for y in range(height):
  for x in range(width):
   p=40+(height-1-y)*stride+x*3;rgb.extend(dib[p:p+3][::-1])
 return width,height,bytes(rgb)
def pins():
 paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('web/content').rglob('*.json'),*ROOT.joinpath('petz').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),Path(__file__),fixture_pet_path('Pouncer')]
 return{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in sorted(set(paths))}
def child(a):
 out=a.out;before=pins();e={'status':'running','runtime':a.runtime,'photos':[]};cleanup=[];page=None;poll=None;context=None;browser=None;server=None;photo.OUT=out
 (out/'checker.py').write_bytes(Path(__file__).read_bytes())
 def record(stage,**kw):e.update(kw);e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2));print(stage,flush=True)
 def closed(stage,c):record(stage,**{stage:c});strict_close(c)
 try:
  base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
  class Handler(base):
   def log_message(self,*args):pass
  server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900},accept_downloads=True)
   try:
    page=None;poll=None
    page,errors,poll,tick=activated_start(context,origin,a.runtime);assert('worker'if application_worker(page)else'main')==a.runtime
    sample=fixture_pet_path('Pouncer').read_bytes();record('import',sample={'name':'Pouncer.pet','size':len(sample),'sha256':hashlib.sha256(sample).hexdigest()})
    page.locator('input[type=file]').first.set_input_files({'name':'Pouncer.pet','mimeType':'application/octet-stream','buffer':sample})
    for _ in range(120):
     if page.evaluate(photo.STORED_NAMES)==['Pouncer.pet']:break
     page.wait_for_timeout(250)
    assert page.evaluate(photo.STORED_NAMES)==['Pouncer.pet'];assert not errors,errors
    close_observed(page,poll,lambda c:closed('importClose',c));page.close()
    page=None;poll=None
    page,errors,poll,tick=activated_start(context,origin,a.runtime);assert('worker'if application_worker(page)else'main')==a.runtime
    ids={r['name']:r['id']for r in native(page,photo.IDS)}
    if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
    record('admitted',admission=photo.admit(page,poll,ids['Pouncer']));photo.wait_ticks(page,poll,40)
    def general(value=None,commit=True,auto=None):
     open_general(page);d=page.locator('[data-native-dialog-id="128"]');select=d.get_by_role('combobox',name='Format',exact=True);select.wait_for(state='visible');assert select.is_enabled();opening=select.input_value()
     if value:select.select_option(value)
     if auto is not None:
      actual=bool(native(page,photo.PHOTO)['autoSave']);poll("""want=>document.querySelector('[data-native-dialog-id=\"128\"] [data-native-control-id=\"1018\"]')?.getAttribute('aria-checked')===String(want)""",actual,timeout=15)
      if actual!=auto:d.locator('[data-native-control-id="1018"]').click()
      poll("""want=>document.querySelector('[data-native-dialog-id=\"128\"] [data-native-control-id=\"1018\"]')?.getAttribute('aria-checked')===String(want)""",auto,timeout=15)
     page.screenshot(path=str(out/('general-'+(value or opening)+('-ok'if commit else'-cancel')+'.png')))
     d.locator('[data-native-control-id="'+('1'if commit else'2')+'"]').click();d.wait_for(state='detached',timeout=60000);return opening
    assert general()=='bmp';general('png',False);assert general()=='bmp'
    files={}
    def committed():
     for _ in range(120):
      rows=page.evaluate(photo.STORED_PHOTOS)
      if{r['name']:bytes(r['bytes'])for r in rows}==files:return
      page.wait_for_timeout(250)
     raise AssertionError('Photo durable bytes did not commit')
    def trigger(name):
     assert page.evaluate("entryModule.applicationSession.snapshot().phase")=='playing'
     assert page.locator('[data-native-dialog-id]:visible').count()==0
     # Public DOM focus of the existing bound client; no native foreground/state write.
     client=page.locator('[data-native-window-class] > [tabindex="0"]:visible');assert client.count()==1;client.focus()
     wait_native(page,"R=>R.owners.world.getForegroundWindow()===R.owners.world.getShlGlobals().field540")
     before=native(page,INPUT);assert before['foregroundMain']and before['held']is None and not before['capture']and not before['blocked']and not before['photoOpen'],before
     row={'name':name,'source':'public Space key (native application messages256/257)','before':before};e.setdefault('inputs',[]).append(row);record('camera-input-'+name)
     try:
      page.keyboard.down('Space');photo.wait_ticks(page,poll,2);row['heldKey']=native(page,INPUT)
     finally:page.keyboard.up('Space')
     row['released']=native(page,INPUT);record('camera-released-'+name)
    def manual(format):
     trigger(format);page.locator(photo.DIALOG).wait_for(state='visible',timeout=60000);raw=bytes(native(page,DIB));w,h,rgb=pixels(raw);beforePhoto=native(page,photo.PHOTO)
     with page.expect_download(timeout=60000)as info:photo.control(page,1).click()
     download=info.value;data=Path(download.path()).read_bytes();name='petz0.'+format;assert download.suggested_filename==name;page.locator(photo.DIALOG).wait_for(state='detached',timeout=60000);assert bytes(native(page,photo.FILE,name))==data
     decoded=page.evaluate(DECODE,{'bytes':list(data),'expected':list(rgb)});assert(decoded['width'],decoded['height'])==(w,h)and decoded['opaque'];assert decoded['colors']>1
     if format=='bmp':assert data[14:]==raw and data[:2]==b'BM' and len(data)==len(raw)+14
     if format!='gif':assert decoded['mse']==0 and decoded['sha256']==hashlib.sha256(rgb).hexdigest()
     else:assert decoded['colors']<=256 and decoded['mse']<1200,decoded
     files[name]=data;(out/name).write_bytes(data);e['photos'].append({'name':name,'sha256':hashlib.sha256(data).hexdigest(),'size':len(data),'native':beforePhoto,'decoded':decoded});committed();record('saved-'+format)
    manual('bmp');general('png');manual('png')
    general(auto=True)
    with page.expect_download(timeout=60000)as info:trigger('png-auto')
    data=Path(info.value.path()).read_bytes();assert info.value.suggested_filename=='petz1.png';assert bytes(native(page,photo.FILE,'petz1.png'))==data;assert page.locator(photo.DIALOG).count()==0
    decoded=page.evaluate(DECODE,{'bytes':list(data),'expected':None});assert decoded['opaque']and decoded['colors']>1;files['petz1.png']=data;(out/'petz1.png').write_bytes(data);e['photos'].append({'name':'petz1.png','sha256':hashlib.sha256(data).hexdigest(),'size':len(data),'decoded':decoded});committed()
    general('gif',auto=False);manual('gif');assert not errors,errors;record('before-reload',errors=errors)
    close_observed(page,poll,lambda c:closed('photoClose',c));page.close()
    page=None;poll=None
    page,errors,poll,tick=activated_start(context,origin,a.runtime);assert('worker'if application_worker(page)else'main')==a.runtime
    assert general()=='gif';committed()
    for name,data in files.items():assert bytes(native(page,photo.FILE,name))==data
    # Original free-name function is a read-only fopen scan plus idempotent directory creation.
    free=native(page,photo.FREE_NAME);assert type(free)is int and free==1,free
    record('reloaded',reloadedNames=sorted(files),nextGifIndex=free,errors=errors);assert not errors,errors
    close_observed(page,poll,lambda c:closed('reloadClose',c));record('passed',status='passed')
   except BaseException as exc:
    if page and not page.is_closed():
     try:e['failureRuntime']=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?.stack??s.error?.message??null,tick:s.application?.tick};}")
     except BaseException as secondary:e['failureReadError']=repr(secondary)
    record('failed',status='failed',error=repr(exc),traceback=traceback.format_exc())
    if page and not page.is_closed():
     try:page.screenshot(path=str(out/'failure.png'))
     except BaseException as other:cleanup.append(repr(other))
     if poll:
      try:close_observed(page,poll,lambda c:closed('failureClose',c))
      except BaseException as other:cleanup.append(repr(other))
    raise
   finally:
    for obj in[context,browser]:
     if obj:
      try:obj.close()
      except BaseException as exc:cleanup.append(repr(exc))
 finally:
  if server:
   for fn in[server.shutdown,server.server_close]:
    try:fn()
    except BaseException as exc:cleanup.append(repr(exc))
  after=pins();(out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));record('cleanup',cleanupErrors=cleanup)
 assert before==after and not cleanup,(before==after,cleanup)

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['worker','main'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:return child(a)
 assert not a.out.exists(),'Fresh output required';a.out.mkdir(parents=True);start=time.monotonic();timed=False
 with (a.out/'run.log').open('w',encoding='utf8') as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':proc.pid}),flush=True)
  try:code=proc.wait(timeout=480)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-start};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
