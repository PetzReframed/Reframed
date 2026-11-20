"""Pump-base toy contact: real pickup/drop and a labelled native rolling impulse.

Fresh profile, original White Pillow factory, normal toy physics. The diagnostic
impulse sets only native speed/heading after a public drop; no collision, floor,
position or rendering hooks are replaced. No adopted user pet is loaded.
"""
import argparse,hashlib,json,pathlib,sys,threading,time,math
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import travel,AREA,SNAPSHOT
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_snow_decoration import close_observed

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--runtime',choices=['main','worker'],default='worker')
parser.add_argument('--out',type=pathlib.Path,required=True)
parser.add_argument('--toy',choices=['pillow','ball'],default='ball')
args=parser.parse_args();OUT=args.out.resolve();OUT.mkdir(parents=True,exist_ok=True)
POINT="(R,C,G,p)=>{const c=R.owners.windows.clientElement(R.owners.world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+p[0]*r.width/c.clientWidth,y:r.top+p[1]*r.height/c.clientHeight};}"
READ=r'''R=>{const{world:w,heap:h}=R.owners,a=w.pumpCollisionToy,s=a.execution,b=h.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length);return{tick:R.snapshot().tick,token:h.token(a),held:s.field3c38===w.global66a338,inArea:s.field3b64===w.global66a820,mode:s.field3c10,rect:[s.field140,s.field144,s.field148,s.field14c],speed:d.getFloat64(0x3bd0,true),angle:d.getFloat64(0x3bd8,true),depth:d.getFloat64(0x3bf0,true),depthSpeed:d.getFloat64(0x3bf8,true),rebound:d.getInt32(0x3ac4+26*4,true),frictionAdjective:d.getInt32(0x3ac4+10*4,true),physical:[0x3c00,0x3c04,0x3c08,0x3c0c].map(o=>d.getInt32(o,true))};}'''
SPAWN=r'''async (R,C,G,name)=>{const{world:w,heap:h}=R.owners,{createNativeHostToyInitialization}=await import('/petz/native-host-toy-initialization.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),raw=h.registerStackStorage(new Uint8Array(8)),p=createNativeHeapRecordViews(h,raw).record(0,8);try{p.field0=450;p.field4=600;w.pumpCollisionToy=createNativeHostToyInitialization(w).initialize(w.global66a820,Uint8Array.from(name+String.fromCharCode(0),c=>c.charCodeAt(0)),0,p);return{token:h.token(w.pumpCollisionToy),name,scope:'Original Host toy factory; native scene owns actor.'};}finally{h.releaseStackStorage(raw);}}'''
files=[ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name for name in ['native-alpo-physics.js','native-alpo-physics-motion.js','native-wild-west-area-construction.js','native-wild-west-area-initialization.js','native-wild-west-pump.js','native-world-scene-order.js']]+[pathlib.Path(__file__)];pin=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files};before=pin();evidence={'runtime':args.runtime,'toy':args.toy,'stages':[]};page=None
def save(stage,**values):
 evidence['stages'].append({'stage':stage,**values});(OUT/'evidence.json').write_text(json.dumps(evidence,indent=2));print(json.dumps({'stage':stage,**values}),flush=True)
base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':60,'frameInterpolation':'pose'})
class Handler(base):
 def log_message(self,*args):pass
server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
save('server-ready',port=server.server_port)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900})
  try:
   page,errors,initial_poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',args.runtime)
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
   save('startup',runtimeSnapshot=page.evaluate(SNAPSHOT),configuration={'fps':60,'frameInterpolation':'pose','skipPregame':True,'roster':'fresh empty profile'});current=native(page,AREA);travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Wild West');wait(5)
   case_js="R=>{const{world:w,heap:h}=R.owners,a=w.global66ab54,s=a.execution,b=h.bytes(a,0x3bb0,16),d=new DataView(b.buffer,b.byteOffset,16);return{handle:[0,4,8,12].map(i=>d.getInt32(i,true)),rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338};}"
   case=native(page,case_js);handle=case['handle'];pt=native(page,POINT,[(handle[0]+handle[2])/2,(handle[1]+handle[3])/2]);page.mouse.move(pt['x'],pt['y']);page.mouse.down();wait(3);assert native(page,case_js)['held'];page.mouse.move(pt['x']+580,pt['y']-40,steps=20);wait(4);page.mouse.up();wait(5);assert native(page,case_js)['rect'][0]>400
   save('spawn',spawn=native(page,SPAWN,'Rubber Star Ball' if args.toy=='ball' else 'White Pillow'));
   bands=native(page,"async R=>(await import('/petz/native-wild-west-area-construction.js')).NATIVE_WILD_WEST_PUMP_BASE_BANDS")
   def inside(row):
    l,_,r,bottom=row['rect'];return any(l<br and r>bl and bt<=bottom<bb for bl,bt,br,bb in bands)
   wait(8);save('initial',toy=native(page,READ))
   def place_held(x,bottom):
    row=native(page,READ);r=row['rect'];p=native(page,POINT,[(r[0]+r[2])/2,(r[1]+r[3])/2]);page.mouse.move(p['x'],p['y']);page.mouse.down();wait(3);assert native(page,READ)['held'],'public toy pickup failed'
    for _ in range(6):
     row=native(page,READ);r=row['rect'];a=native(page,POINT,[(r[0]+r[2])/2,r[3]]);b=native(page,POINT,[x,bottom]);p={'x':p['x']+b['x']-a['x'],'y':p['y']+b['y']-a['y']};page.mouse.move(p['x'],p['y'],steps=6);wait(4)
    wait(6);held=native(page,READ);assert held['held']
    return held
   def release(name):
    page.mouse.up();rows=[]
    for _ in range(28):wait(1);rows.append(native(page,READ))
    native(page,'R=>R.debugOptions.pause()');page.screenshot(path=str(OUT/(name+'.png')));last=native(page,READ);native(page,'R=>R.debugOptions.resume()');save(name,trace=rows,final=last);assert not last['held'];return last,rows
   held=place_held(180,620);save('held-inside-base',toy=held);assert inside(held),held
   dropped,_=release('drop-base');assert not inside(dropped),dropped
   held=place_held(430,620);save('rolling-setup-held',toy=held);settled,_=release('rolling-setup');assert settled['rect'][0]>329,settled
   native(page,r'''R=>{const{world:w,heap:h}=R.owners,b=h.bytes(w.pumpCollisionToy),d=new DataView(b.buffer,b.byteOffset,b.length);d.setFloat64(0x3bd0,35,true);d.setFloat64(0x3bd8,Math.PI,true);return true;}''');save('controlled-native-impulse',scope='Diagnostic input writes only native speed+3bd0=35 and heading+3bd8=pi; original physics, coefficients, position and collision code run unchanged.')
   rolling,trace=release('rolling-contact');assert not inside(rolling),rolling
   assert all(not inside(row) for row in trace),{'penetratingRollingSamples':[row for row in trace if inside(row)]}
   if args.toy=='ball':assert any(row['speed']>1 and math.cos(row['angle'])>0.1 for row in trace),'Ball did not rebound from the base'
   else:assert any(row['rect'][0]<settled['rect'][0] for row in trace),'Loose item did not approach the base'
   held=place_held(170,550);save('held-behind',toy=held);behind,_=release('drop-behind');assert behind['rect'][3]<578,behind
   native(page,'R=>{delete R.owners.world.pumpCollisionToy;}');close_observed(page,poll,lambda row:save('closed',closed=row));assert before==pin(),'Source changed during acceptance';save('completed')
  except BaseException as error:
   save('failed',error=repr(error))
   if page:
    try:page.mouse.up();native(page,'R=>{delete R.owners.world.pumpCollisionToy;}');page.screenshot(path=str(OUT/'failure.png'));close_observed(page,poll,lambda row:save('failure-closed',closed=row))
    except BaseException as close_error:save('close-error',error=repr(close_error))
   raise
  finally:context.close();browser.close()
finally:
 server.shutdown();server.server_close();after=pin();(OUT/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2))
