"""Bounded real-pointer Tortoise facing observation at20/40/60 presentation FPS.
Stationary center/edge holds precede small horizontal movements. Scalar actor
identity, native viewport, rectangle, heading, film and held state are sampled.
Optional original factory spawn is explicitly controlled setup; no facing,
state, animation, clock or RNG overrides and no repaint/retirement operations.
"""
import os,sys,pathlib,json,time,threading,hashlib,struct,zlib,argparse
if not os.environ.get('PETZ_GAME_DIR'):sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.')
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from tests.petz.native_tortoise_facing_oracle import stationary_window
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_options import open_general,close_general,control,DIALOG
from tests.petz.check_browser_native_salon_towel import activated_start as start
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.check_browser_native_goto import travel,AREA,SNAPSHOT
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_snow_decoration import close_observed
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--runtime',choices=['main','worker'],default='worker')
parser.add_argument('--out',type=pathlib.Path,required=True)
parser.add_argument('--child',action='store_true')
args=parser.parse_args();RUNTIME=args.runtime;OUT=args.out.resolve();assert args.child or not OUT.exists(),'Fresh output required';OUT.mkdir(parents=True,exist_ok=args.child)
STATE=r'''(R,C,G)=>{const {world:w,heap:h}=R.owners,a=w.global66a820.fieldc98,sh=w.getShlGlobals();if(!a)return{tick:R.snapshot().tick,tortoise:null};if(G.tortoiseFacingOwner&&G.tortoiseFacingOwner!==a)throw Error('Original Tortoise allocation changed');const s=a.execution,b=h.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length),client=R.owners.windows.clientElement(sh.field540),r=client.getBoundingClientRect(),cs=w.global66ab54.execution;return{tick:R.snapshot().tick,viewport:[sh.field2ac.left,sh.field2ac.top,sh.field2ac.right,sh.field2ac.bottom],mouse:[sh.field2f8,sh.field2fc],caseRect:[cs.field140,cs.field144,cs.field148,cs.field14c],tortoise:{sameOriginalOwner:G.tortoiseFacingOwner===a,token:h.token(a),module:s.field0.module.container,rva:s.field0.rva,rect:[s.field140,s.field144,s.field148,s.field14c],state:s.field3c6c,held:s.field3c38===w.global66a338,heading:d.getFloat64(0x3c78,true),film:h.token(s.field3c24),left:h.token(s.field3c80),right:h.token(s.field3c84),frame:s.field3c24.field112},transform:{left:r.left,top:r.top,sx:r.width/client.clientWidth,sy:r.height/client.clientHeight}};}'''

evidence={};files=sorted(set(list((ROOT/'web').rglob('*.js'))+list((ROOT/'web').rglob('*.wasm'))+list((ROOT/'web/content').rglob('*.json'))+list((ROOT/'server').rglob('*.py'))+list((ROOT/'tests').rglob('*.py'))+[pathlib.Path(__file__),pathlib.Path(__file__).with_name('check_browser_native_tortoise_facing.py'),pathlib.Path(__file__).with_name('native_tortoise_facing_oracle.py'),pathlib.Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Desert Tortoise.toy']));pin=lambda:{str(x):hashlib.sha256(x.read_bytes()).hexdigest() for x in files};before=pin();page=None;cleanup_errors=[]
(OUT/'checker.py').write_bytes(pathlib.Path(__file__).read_bytes());(OUT/'oracle.py').write_bytes(pathlib.Path(__file__).with_name('native_tortoise_facing_oracle.py').read_bytes());(OUT/'pins-before.json').write_text(json.dumps(before,indent=2),encoding='utf8')

def record_close(stage,x):
 save(stage,closed=x);strict_close(x)

def save(stage,**data):
 evidence.update(data);(OUT/'evidence.json').write_text(json.dumps(evidence,indent=2));print(json.dumps({'stage':stage,**data}),flush=True)
base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':60,'frameInterpolation':'pose'})
class Handler(base):
 def log_message(self,*args):pass
server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900})
  try:
   page,errors,initial_poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',RUNTIME)
   def poll(expression,arg=None,timeout=90):
    until=time.monotonic()+timeout
    while time.monotonic()<until:
     status=page.evaluate(SNAPSHOT)
     if status['error'] or errors:raise AssertionError(status['error'] or errors)
     notice=page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
     if notice.count() and notice.is_visible():notice.get_by_role('button',name='OK',exact=True).click()
     if page.evaluate(expression,arg):return
     page.wait_for_timeout(50)
    raise AssertionError(expression)
   def wait(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
   def capture(name,n=12,held_required=False,stationary=None):
    rows=[];end=time.monotonic()+8;last=None
    while len(rows)<n and time.monotonic()<end:
     row=native(page,STATE)
     a=row.get('tortoise');assert a and a['token']==original_token and a['module']=='Toyz/Desert Tortoise.toy' and a['rva']==original_rva and a['sameOriginalOwner'],row
     if held_required:assert a['held'],row
     if stationary is not None:assert row['mouse']==stationary,row
     if row['tick']!=last:rows.append(row);last=row['tick']
     page.wait_for_timeout(20)
    assert len(rows)==n,'Bounded sample did not reach required native ticks'
    save(name,**{name:rows})
    if stationary is not None:save(name+'-stable',**{name+'-stable':stationary_window(rows,token=original_token,rva=original_rva,mouse=stationary,samples=12)})
    page.screenshot(path=str(OUT/(name+'.png')))
    return rows[-1]
   current=native(page,AREA);travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Wild West');wait(5);row=native(page,STATE)
   if not row['tortoise']:
    spawned=native(page,r"""async R=>{const{world:w,heap:h}=R.owners,a=w.global66a820,{createNativeHostToyInitialization}=await import('/petz/native-host-toy-initialization.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),raw=h.registerStackStorage(new Uint8Array(8)),p=createNativeHeapRecordViews(h,raw).record(0,8);try{p.field0=600;p.field4=500;const name=Uint8Array.from('Desert Tortoise\0',c=>c.charCodeAt(0));a.fieldc98=w.invokeNativeWildWestContentsAreaVirtual?w.invokeNativeWildWestContentsAreaVirtual(a,a.field0,0x20,name,0,p):createNativeHostToyInitialization(w).initialize(a,name,0,p);return{token:h.token(a.fieldc98),scope:'Exact original Host InitFillToyz and temporary room ownership; random branch selected diagnostically.'};}finally{h.releaseStackStorage(raw);}}""")
    save('controlled-original-spawn',spawn=spawned);wait(5)
   native(page,'(R,C,G)=>{G.tortoiseFacingOwner=R.owners.world.global66a820.fieldc98;return true;}')
   initial=native(page,STATE);assert initial['tortoise'] and initial['tortoise']['module']=='Toyz/Desert Tortoise.toy',initial
   original_token=initial['tortoise']['token'];original_rva=initial['tortoise']['rva'];save('spawned',initial=initial,originalToken=original_token)
   for fps in [20,40,60]:
    open_general(page);page.locator(DIALOG).get_by_label('Presentation FPS',exact=True).select_option(str(fps));close_general(page);page.locator(DIALOG).wait_for(state='detached');wait(8)
    row=native(page,STATE);r=row['tortoise']['rect'];t=row['transform'];page.mouse.move(t['left']+(r[0]+r[2])/2*t['sx'],t['top']+(r[1]+r[3])/2*t['sy']);page.mouse.down();wait(3)
    assert native(page,STATE)['tortoise']['held'],'One public pickup missed; no retry'
    try:
     for label,x,y in [('center',500,350),('left-edge',2,350),('right-edge',1018,350),('upper-edge',500,2)]:
      page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=8)
      until=time.monotonic()+5
      while native(page,STATE)['mouse']!=[x,y] and time.monotonic()<until:page.wait_for_timeout(20)
      assert native(page,STATE)['mouse']==[x,y],'Native cursor did not settle'
      held=capture(f'fps{fps}-{label}-still',held_required=True,stationary=[x,y]);assert held['tortoise']['held'],held
      for dx in [-4,4,-4,4]:
       page.mouse.move(t['left']+(x+dx)*t['sx'],t['top']+y*t['sy'])
       held=capture(f'fps{fps}-{label}-move{dx}-{time.monotonic_ns()}',3,held_required=True);assert held['tortoise']['held'],held
     page.mouse.move(t['left']+500*t['sx'],t['top']+350*t['sy'],steps=8)
    finally:page.mouse.up()
    wait(10);capture(f'fps{fps}-released')
   close_observed(page,poll,lambda x:record_close('closed',x));assert before==pin(),'Source changed during acceptance';save('completed',status='completed')
  except BaseException as error:
   save('failed',error=repr(error))
   if page:
    try:
     for button in ['left','right']:
      try:page.mouse.up(button=button)
      except BaseException as exc:cleanup_errors.append(repr(exc))
     try:page.screenshot(path=str(OUT/'failure.png'))
     except BaseException as exc:cleanup_errors.append(repr(exc))
     close_observed(page,poll,lambda x:record_close('failure-closed',x))
    except BaseException as exc:save('close-error',closeError=repr(exc))
   raise
  finally:
   for action in [context.close,browser.close]:
    try:action()
    except BaseException as exc:cleanup_errors.append(repr(exc))
finally:
 for action in [server.shutdown,server.server_close]:
  try:action()
  except BaseException as exc:cleanup_errors.append(repr(exc))
 save('cleanup',cleanupErrors=cleanup_errors)
 after=pin();(OUT/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2))

assert not cleanup_errors,cleanup_errors
assert before==after,"Source pins changed"
