"""Real Tortoise pickup/release with a same-pose native repaint pixel oracle.

Uses the original room factory if the natural optional spawn is absent. No RNG,
actor pose, or animation state is overridden. Diagnostic pause, display lease,
and canonical output-vector repaint leave simulation time unchanged.
Finally retire the turtle through its native deferred removal path and verify
that automatic ticks, a checkpoint and strict Close remain safe.
"""
import sys,pathlib,json,time,threading,hashlib,struct,zlib,argparse
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_options import start,open_general,close_general,control,DIALOG
from tests.petz.check_browser_native_goto import travel,AREA,SNAPSHOT
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_snow_decoration import close_observed
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--runtime',choices=['main','worker'],default='worker')
parser.add_argument('--fps',type=int,choices=[20,40,60],default=40)
parser.add_argument('--out',type=pathlib.Path,required=True)
parser.add_argument('--retire-only',action='store_true',help='Check deferred retirement and checkpoints without the rendering samples')
args=parser.parse_args();RUNTIME=args.runtime;OUT=args.out.resolve();OUT.mkdir(parents=True,exist_ok=True)
STATE=r'''async R=>{const {world:w,heap:h}=R.owners,a=w.global66a820.fieldc98;if(!a)return{tick:R.snapshot().tick,tortoise:null};const {createNativeTextureSprite}=await import('/petz/native-texture-sprite.js'),api=createNativeTextureSprite(w),s=a.execution,film=f=>{if(!f)return null;const out={},sel=api.bounds(f.field148,out,f.field112),row=sel?f.field148.field84[sel.index]:null;return{token:h.token(f),type:f.fieldc,frame:f.field112,selection:sel,rect:out,group:row?String.fromCharCode(...row.field10).split('\0')[0]:null,descriptor:row?[...row.field18.subarray(sel.frame*24,sel.frame*24+24)]:null};},client=R.owners.windows.clientElement(w.getShlGlobals().field540),b=client.getBoundingClientRect();const cs=w.global66ab54.execution;return{tick:R.snapshot().tick,caseRect:[cs.field140,cs.field144,cs.field148,cs.field14c],tortoise:{token:h.token(a),rect:[s.field140,s.field144,s.field148,s.field14c],state:s.field3c6c,held:s.field3c38===w.global66a338,depth:s.field3b6c,film:film(s.field3c24),left:film(s.field3c80),right:film(s.field3c84)},transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight}};}'''
INSTALL=r"""R=>{const{world:w,heap:h}=R.owners;
const actor=()=>w.global66a820.fieldc98,rect=(a,o)=>{const b=h.bytes(a,o,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(i=>d.getInt32(i,true));},region=(a,o)=>{const b=h.bytes(a,o,52),d=new DataView(b.buffer,b.byteOffset,52),count=d.getInt32(4,true),p=h.readPointer(a,o),delegated=h.readPointer(a,o+44);return{count,delegated:h.token(delegated),bounds:[28,32,36,40].map(i=>d.getInt32(i,true)),rects:p&&!delegated?Array.from({length:Math.min(Math.max(count,0),20)},(_,i)=>rect(p,i*16)):[]};};
const read=()=>{const a=actor();if(!a)return null;const b=h.bytes(a),q=a.execution;return{tick:R.snapshot().tick,token:h.token(a),film:h.token(q.field3c24),left:h.token(q.field3c80),right:h.token(q.field3c84),frame:q.field3c24.field112,state:q.field3c6c,held:q.field3c38===w.global66a338,flags:Object.fromEntries([0x136,0x137,0x13c,0x13d,0x3690].map(o=>[o.toString(16),b[o]])),current:rect(a,0x140),old:rect(a,0x150),dirty:region(a,0x160),previousDirty:region(a,0x194)};};
w.tortoiseProbe={read,restore(){delete w.tortoiseProbe;}};return read();}"""
RAW=r"""R=>{const{world:w,heap:h,surface}=R.owners,a=w.global66a820.fieldc98,q=a.execution,rect=[q.field140,q.field144,q.field148,q.field14c],x=Math.max(0,rect[0]-50),y=Math.max(0,rect[1]-50),width=rect[2]-rect[0]+100,height=rect[3]-rect[1]+100,out={state:w.tortoiseProbe.read()};for(const[name,offset]of[['backbuffer',8],['nativeOutput',12]]){const source=h.readPointer(w.global668e30,offset),bitmap=surface.bitmapForSurface(source),rgba=surface.bitmapRgba(bitmap),origin=surface.bitmapOriginForSurface(source),pixels=[];for(let row=0;row<height;row++){const at=((y+origin.y+row)*rgba.width+x+origin.x)*4;pixels.push(...rgba.data.subarray(at,at+width*4));}out[name]={x,y,width,height,origin,sourceSize:[rgba.width,rgba.height],pixels};}return out;}"""
REPAINT=r"""async R=>{const{world:w,heap:h,manager:m}=R.owners,{createNativeWorldBackdrop}=await import('/petz/native-world-backdrop.js'),{createNativeWorldFramePublication}=await import('/petz/native-world-frame-publication.js'),a=w.global66a820,before=w.tortoiseProbe.read(),bitmap=h.readPointer(a,[0x698,0x69c,0x6a0,0x69c][a.field6a4]);const {createNativeApplicationUpdate}=await import('/petz/native-application-update.js'),{nativeWorldFrameOutputVector}=await import('/petz/native-world-frame-output.js'),vector=nativeWorldFrameOutputVector(m),actors=h.pointerWords(vector.field0).slice(0,vector.field4);if(!actors.includes(a.fieldc98))throw new Error('Tortoise missing from native output vector');const display=createNativeApplicationUpdate(w);if(display.acquireDisplay())throw new Error('Diagnostic display acquisition failed');try{createNativeWorldBackdrop(w).set(w.global668e30,bitmap);createNativeWorldFramePublication(w).publish(w.global668e30,vector);}finally{display.releaseDisplay();}return{before,after:w.tortoiseProbe.read(),actorCount:vector.field4,tortoiseIncluded:true,scope:'Normal native backdrop reload and frame publication; no actor update or actor-flag edits.'};}"""
def png(path,row):
 data=bytes(row['pixels']);w,h=row['width'],row['height'];assert len(data)==w*h*4
 def chunk(kind,payload):return struct.pack('>I',len(payload))+kind+payload+struct.pack('>I',zlib.crc32(kind+payload)&0xffffffff)
 encoded=b''.join(b'\0'+data[y*w*4:(y+1)*w*4] for y in range(h))
 path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(encoded))+chunk(b'IEND',b''))
def raw_capture(name):
 result=native(page,RAW)
 for key in ['backbuffer','nativeOutput']:
  if result[key]:png(OUT/(name+'-'+key+'.png'),result[key]);result[key].pop('pixels')
 save(name,**{name:result})
 return result

evidence={};files=sorted((ROOT/'web').rglob('*.js'))+[pathlib.Path(__file__)];pin=lambda:{str(x):hashlib.sha256(x.read_bytes()).hexdigest() for x in files};before=pin();page=None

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
   def capture(name):
    live_before=native(page,STATE);page.screenshot(path=str(OUT/(name+'-live.png')));live_after=native(page,STATE);save(name+'-live',**{name+'Live':{'before':live_before,'after':live_after}})
    runtime=page.evaluate(SNAPSHOT);assert not runtime['error'],runtime['error'];native(page,'R=>R.debugOptions.pause()');row=native(page,STATE);page.screenshot(path=str(OUT/(name+'.png')));save(name,**{name:row});
    # Compare the existing native pixels against a same-pose complete repaint.
    raw_before=raw_capture(name+'-before-full-repaint');save('diagnostic-repaint',repaint=native(page,REPAINT));page.wait_for_timeout(200);page.screenshot(path=str(OUT/(name+'-after-full-repaint.png')));raw_after=raw_capture(name+'-after-full-repaint');assert raw_before['state']['tick']==raw_after['state']['tick'];assert raw_before['state']['film']==raw_after['state']['film'];assert (OUT/(name+'-before-full-repaint-nativeOutput.png')).read_bytes()==(OUT/(name+'-after-full-repaint-nativeOutput.png')).read_bytes(), 'Native dirty repaint differs from full repaint: '+name;save(name+'-pixel-equal',**{name+'PixelEqual':True})
    native(page,'R=>R.debugOptions.resume()');return row
   current=native(page,AREA);travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Wild West');wait(5);row=native(page,STATE)
   if not row['tortoise']:
    spawned=native(page,r"""async R=>{const{world:w,heap:h}=R.owners,a=w.global66a820,{createNativeHostToyInitialization}=await import('/petz/native-host-toy-initialization.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),raw=h.registerStackStorage(new Uint8Array(8)),p=createNativeHeapRecordViews(h,raw).record(0,8);try{p.field0=600;p.field4=500;const name=Uint8Array.from('Desert Tortoise\0',c=>c.charCodeAt(0));a.fieldc98=w.invokeNativeWildWestContentsAreaVirtual?w.invokeNativeWildWestContentsAreaVirtual(a,a.field0,0x20,name,0,p):createNativeHostToyInitialization(w).initialize(a,name,0,p);return{token:h.token(a.fieldc98),scope:'Exact original Host InitFillToyz and temporary room ownership; random branch selected diagnostically.'};}finally{h.releaseStackStorage(raw);}}""")
    save('controlled-original-spawn',spawn=spawned);wait(5)
   save('spawned',initial=native(page,STATE))
   save('trace-installed',traceInitial=native(page,INSTALL))
   if not args.retire_only:
    for fps in [args.fps]:
     open_general(page);page.locator(DIALOG).get_by_label('Presentation FPS',exact=True).select_option(str(fps));close_general(page);page.locator(DIALOG).wait_for(state='detached');wait(8)
     for i in range(4):capture(f'fps{fps}-natural-{i}');wait(10)
     row=native(page,STATE);r=row['tortoise']['rect'];t=row['transform'];page.mouse.move(t['left']+(r[0]+r[2])/2*t['sx'],t['top']+(r[1]+r[3])/2*t['sy']);page.mouse.down();wait(3);pressed=native(page,STATE)
     if pressed['tortoise']['held']:
      page.mouse.move(t['left']+450*t['sx'],t['top']+350*t['sy'],steps=8);wait(4)
     held=capture(f'fps{fps}-pressed');assert held['tortoise']['held'],held;page.mouse.up();wait(10);capture(f'fps{fps}-released')
   wait(3)
   retired=native(page,r"""async R=>{const {world:w,heap:h}=R.owners,a=w.global66a820.fieldc98,{createNativeActorRemoval}=await import('/petz/native-actor-removal.js'),token=h.token(a);createNativeActorRemoval(w).invoke(a,a.execution.field0,0x6c,1);return{token,scope:'Native deferred removal used by Tortoise below-bottom exit; no actor fields or allocations fabricated.'};}""")
   save('retirement-requested',retired=retired);wait(30)
   checked=native(page,r"""async (R,_C,_G,token)=>{const{world:w,heap:h}=R.owners;if(w.global66a820.fieldc98!==null)throw Error('Wild West retains retired turtle');let freed=false;try{h.resolvePointer(token);}catch(error){if(!error.message.includes('has not been freed'))throw error;freed=true;}if(!freed)throw Error('Turtle did not retire');const{createBrowserWorldCheckpoint}=await import('/petz/browser-world-checkpoint.js');return{freed,slot:w.global66a820.fieldc98,checkpoint:createBrowserWorldCheckpoint(w).capture(),runtime:R.snapshot()};}""",retired['token'])
   assert checked['checkpoint']['captured'],checked
   save('retirement-checkpoint',retirementCheckpoint=checked)
   native(page,'R=>R.owners.world.tortoiseProbe.restore()');close_observed(page,poll,lambda x:save('closed',closed=x));assert before==pin(),'Source changed during acceptance';save('completed',status='completed')
  except BaseException as error:
   save('failed',error=repr(error))
   if page:
    try:
     page.mouse.up();native(page,'R=>R.owners.world.tortoiseProbe?.restore()');page.screenshot(path=str(OUT/'failure.png'));close_observed(page,poll,lambda x:save('failure-closed',closed=x))
    except BaseException as exc:save('close-error',closeError=repr(exc))
   raise
  finally:context.close();browser.close()
finally:
 server.shutdown();server.server_close();after=pin();(OUT/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2))
