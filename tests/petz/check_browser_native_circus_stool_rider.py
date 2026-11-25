"""Public room-owned Short Stool rider lifecycle in Circus.
Published resources, mandatory physical Ball attachment/release, refresh and
strict Close. No actor, physics, goal, timing or RNG writes. The first two post-release updates capture the actual native release; a
declared35-update settling window precedes the bounded rider observation.
"""
import argparse,hashlib,json,threading,time,sys,traceback,os
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.check_browser_case_search import STATE as CASE_SEARCH
from tests.petz.check_browser_native_family_mode_upgrade import close_game
def rectangles_disjoint(a,b):
 return not(a[0]<b[2]and a[1]<b[3]and a[2]>b[0]and a[3]>b[1])
def release_geometry_valid(rect,floor,ledge,bounds):
 l,t,r,b=rect;left,top,right,bottom=ledge;extra=(r-l)//4
 return (r>l and b>t and bounds[0]<=l and bounds[1]<=t and r<bounds[2] and b<bounds[3] and b<floor and l>left-extra and r<right+extra and b<bottom+15 and b>top-27)


STATE=r"""R=>{const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),sb=h.bytes(sh),sd=new DataView(sb.buffer,sb.byteOffset,sb.byteLength),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,area=w.global66a820,ledges=[];for(let i=0;i<area.field65c;i++)ledges.push(tok(h.readPointer(area.field658,i*4)));const boundary=x=>x?{token:tok(x),rect:[x.fieldc,x.field10,x.field14,x.field18],flag:x.flag29,occupant:tok(x.field2c)}:null;return{tick:sh.field368,roster:w.global66aa04,screen:[0x2ac,0x2b0,0x2b4,0x2b8].map(o=>sd.getInt32(o,true)),mouse:[sh.field2f8,sh.field2fc],ledges,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&['Toyz/Short Stool.toy','Toyz/Tennis Ball.toy'].includes(a.execution.field0.module?.container)).map(a=>{const s=a.execution;return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(area),held:tok(s.field3c38)===tok(w.global66a338),ledge:tok(s.field367c),rider:tok(s.field3b7c.fieldc),holder:tok(s.field3b88),grabbable:s.flag3667,caseable:s.flag365d,frame:s.field3c24?.field112,group:String.fromCharCode(...s.field3c24.field10).split('\0')[0],...(s.field0.module.container==='Toyz/Short Stool.toy'?{boundaries:[boundary(s.field3c68),boundary(s.field3c6c)],resting:s.flag3c70,head:s.field3c78.field0.rva}:{})};})};}"""
GEOMETRY=r"""async(R,C,G,span)=>{const{world:w,windows}=R.owners,client=windows.clientElement(w.getShlGlobals().field540),area=w.global66a820;const{createNativeAreaSurfaceMap}=await import('/petz/native-area-surface-map.js');return{bounds:[0,0,client.clientWidth,client.clientHeight],floor:span?createNativeAreaSurfaceMap(w).lowestHorizon(area.fieldc28,...span):null};}"""
FRAMES=r"""async(R,C,G,token)=>{const{world:w,heap:h,manager:m}=R.owners,{createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js'),a=m.actors.slice(0,m.actorCount).find(a=>a&&h.token(a)===token);if(!a)throw Error('Exact actor missing');const s=a.execution,film=s.field3c24,f=createNativeFilmstripFrames(w),get=i=>{const r={};f.rectangle(film,r,i);return[r.field0,r.field4,r.field8,r.fieldc];},groups={};for(const name of ['RestingA','DroppedA']){const first=f.find(film,name);groups[name]=first<0?[]:Array.from({length:f.count(film,first)},(_,i)=>get(first+i));}return{token,rect:[s.field140,s.field144,s.field148,s.field14c],mouse:[w.getShlGlobals().field2f8,w.getShlGlobals().field2fc],frame:film.field112,groups,flag3663:s.flag3663,property22:s.field3b1c};}"""
ARM=r"""(R,C,G,token)=>{G.__stoolReleaseTrace={token,releaseCount:0,rows:[]};return true;}"""
READ_TRACE=r"""(R,C,G)=>G.__stoolReleaseTrace?{token:G.__stoolReleaseTrace.token,releaseCount:G.__stoolReleaseTrace.releaseCount,rows:G.__stoolReleaseTrace.rows}:null"""
NAME='Short Stool' 

def run(browser,origin,runtime,out):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'status':'running','stages':[]};closed=False
 def record(stage):
  result['stages'].append(stage);(out/'result.json').write_text(json.dumps(result,indent=2));print(stage,flush=True)
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  def wait(n):
   poll("t=>entryModule.applicationSession.snapshot().application.tick>=t||!!document.querySelector('[role=alertdialog]')",tick()+n,timeout=180)
   alert=page.get_by_role('alertdialog')
   if alert.count():raise AssertionError({'unexpectedNativeDialog':alert.inner_text(),'snapshot':page.evaluate(SNAPSHOT)})
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def toy(name):
   rows=[r for r in state()['toys']if r['module']==f'Toyz/{name}.toy'];assert len(rows)==1,state();return rows[0]
  def pickup(name):
   l,t,r,b=toy(name)['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy(name)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy(name)})
  def acquire(name):
   # One public search and one inventory press; no scrollbar retries.
   page.locator('[data-case-search-button=true]').click()
   page.locator('[data-case-search-field=true] input').fill(name);wait(5)
   case=native(page,CASE_SEARCH)
   matches=[i for i,index in enumerate(case['shown'])if index>=0 and case['paths'][index].replace('\\','/').lower().endswith('/'+name.lower()+'.toy')]
   assert len(matches)==1,{'search':name,'case':case}
   result['acquisitionSearch']={'query':name,'case':case,'cell':matches[0]};record('ball-search-verified')
   move(*case['cells'][matches[0]]);page.mouse.down();wait(3)
   held=toy(name);assert held['held'] and held['module']=='Toyz/'+name+'.toy',held
   result['acquiredBall']=held;record('ball-acquired')
  def drop(x,y):move(x,y);wait(5);page.mouse.up();wait(35)
  def position_for_sequence(token,group,desired):
   adjustments=[]
   # Two bounded movements during ONE hold account for actual cursor anchors.
   for _ in range(2):
    frame=native(page,FRAMES,token);predicted=(frame['rect'] if group=='Current' else project_sequence(frame['rect'],queued_frames(frame,group)));dx=desired[0]-predicted[0];dy=desired[1]-predicted[1]
    if not dx and not dy:break
    point=[frame['mouse'][0]+dx,frame['mouse'][1]+dy];bounds=native(page,GEOMETRY,None)['bounds'];assert bounds[0]<=point[0]<bounds[2]and bounds[1]<=point[1]<bounds[3],point
    move(*point);wait(3);adjustments.append(point)
   frame=native(page,FRAMES,token);predicted=(frame['rect'] if group=='Current' else project_sequence(frame['rect'],queued_frames(frame,group)));assert predicted==desired,{'predicted':predicted,'desired':desired,'frame':frame}
   return {'frame':frame,'predicted':predicted,'adjustments':adjustments}
  def place_stool(side):
   current=state();row=next(r for r in current['toys']if r['module']=='Toyz/Short Stool.toy');assert row['held'],row
   frame=native(page,FRAMES,row['token']);shape=project_sequence(frame['rect'],queued_frames(frame,'RestingA'));width=shape[2]-shape[0];height=shape[3]-shape[1];bounds=native(page,GEOMETRY,None)['bounds']
   center=(bounds[0]+bounds[2])/2 if side==0 else bounds[2]-width/2-1;left=round(center-width/2);floor=native(page,GEOMETRY,[left,left+width])['floor']
   top=floor-height//2;desired=[left,top,left+width,top+height];assert bounds[0]<=left and bounds[1]<=top and desired[2]<bounds[2]and desired[3]<bounds[3],desired
   placement=position_for_sequence(row['token'],'RestingA',desired);placement.update(floor=floor,visibleBounds=bounds)
   result.setdefault('placements',[]).append(placement);page.mouse.up();wait(35)
   actual=toy(NAME);assert actual['rect']==desired,{'restingPredictionFailed':actual,'placement':placement};record('stool-geometry-verified')
  def drop_ball_on_seat():
   current=state();st=next(r for r in current['toys']if r['module']=='Toyz/Short Stool.toy');ball=next(r for r in current['toys']if r['module']=='Toyz/Tennis Ball.toy');assert ball['held'],ball
   frame=native(page,FRAMES,ball['token']);shape=frame['rect'];width=shape[2]-shape[0];height=shape[3]-shape[1];seat=st['boundaries'][1]['rect'];left=round((seat[0]+seat[2]-width)/2);bottom=seat[1]-1;desired=[left,bottom-height,left+width,bottom]
   placement=position_for_sequence(ball['token'],'Current',desired);g=native(page,GEOMETRY,[desired[0],desired[2]]);floor=min(g['floor']+placement['frame']['property22'],state()['screen'][3]-4)
   possible=[placement['frame']['rect']]+project_sequence_steps(placement['frame']['rect'],queued_frames(placement['frame'],'RestingA'))
   prerequisites=[]
   for rect in possible:
    fg=native(page,GEOMETRY,[rect[0],rect[2]]);boundary=min(fg['floor']+placement['frame']['property22'],state()['screen'][3]-4);prerequisites.append({'rect':rect,'floor':boundary});assert placement['frame']['flag3663']and release_geometry_valid(rect,boundary,seat,fg['bounds'])and rectangles_disjoint(rect,st['rect']),{'invalidBeforeRelease':placement,'candidate':prerequisites[-1],'seat':seat}
   placement['possibleReleaseFrames']=prerequisites;placement['stoolBody']=st['rect']
   placement.update(floor=floor,seat=seat,visibleBounds=g['bounds']);result['preRelease']=placement;record('pre-release-verified')
   native(page,ARM,ball['token']);page.mouse.up();wait(2)
   trace=native(page,READ_TRACE);result['releaseFrame']=trace;result['immediateReleasedState']=state();record('actual-release-frame')
   rows=[r for r in trace['rows']if r['kind']=='release'];assert rows,trace
   actual=rows[0];assert actual['token']==ball['token']and release_geometry_valid(actual['rect'],actual['floor'],seat,g['bounds']),{'actualReleasePrerequisiteFailed':trace}
   obstruction=[r for r in trace['rows']if r['kind']=='obstruction'];assert [(r['offset'],bool(r['result']))for r in obstruction[:2]]==[(0x1c0,False),(0x1d0,False)],{'actualObstructionGate':trace}
   enumerated=[r for r in trace['rows']if r['kind']=='ledges'];assert enumerated and not enumerated[0]['omitted']and {b['token']for b in st['boundaries']}<={b['token']for b in enumerated[0]['candidates']},{'actualLedgeEnumerationGate':trace}
   wait(35)
  def validate():
   s=state();row=toy(NAME);l,t,r,b=row['rect'];assert not row['held']and row['group']=='RestingA',row
   assert r>l and b>t and row['inArea'],row
   assert [v['rect']for v in row['boundaries']]==[[l+5,t,r-5,t+12],[l+20,t,r-20,t+12]],row
   assert [v['flag']for v in row['boundaries']]==[0,1],row
   assert all(s['ledges'].count(v['token'])==1 for v in row['boundaries']),s
   assert row['resting']==1 and row['head']==0x243c,row
   return row
  print(json.dumps({'stage':'stool-started','runtime':runtime,'tick':tick()}),flush=True)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  unlock_supported_toys(panel);poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Circus');wait(25)
  assert state()['roster']==0
  pickup(NAME);place_stool(0);before=validate();result['placed']=before;record('placed')
  print(json.dumps({'stage':'stool-placed','runtime':runtime,'state':state()}),flush=True)
  pickup(NAME);wait(5);held=toy(NAME);assert not held['resting'],held
  screen=state()['screen'];offscreen=[screen[2]-1,screen[3]-1,screen[2],screen[3]]
  assert ledges_offscreen(held,screen,[b['token']for b in before['boundaries']]),held
  place_stool(0);validate()
  acquire('Tennis Ball');ball_token=toy('Tennis Ball')['token'];drop_ball_on_seat();result['postDropSettled']={'updatesWaited':35,'state':state()};record('post-drop-settled')
  start_tick=tick();started=time.monotonic();observed=None
  while True:
   current=state();now=time.monotonic();st=next(r for r in current['toys']if r['module']=='Toyz/Short Stool.toy');ball=next(r for r in current['toys']if r['module']=='Toyz/Tennis Ball.toy')
   decision={'updates':current['tick']-start_tick,'elapsed':now-started}
   if decision['updates']>240 or decision['elapsed']>30:break
   if rider_matches(st,ball,before['token'],ball_token):observed={'stool':st,'ball':ball,'decision':decision};break
   wait(2)
  result['riderObserved']=observed;result['releaseTraceAfterObservation']=native(page,READ_TRACE);record('rider-observation');assert observed,{'riderMissing':current,'decision':decision}
  assert any(r['kind']=='mount'and r['target']in[b['token']for b in observed['stool']['boundaries']]for r in result['releaseTraceAfterObservation']['rows']),result['releaseTraceAfterObservation']
  pickup(NAME);wait(5);held=toy(NAME);assert held['held']and not held['resting'],held
  screen=state()['screen'];assert ledges_offscreen(held,screen,[b['token']for b in before['boundaries']]),held
  # Returning the Stool to RestingA runs the original query that detaches riders.
  place_stool(1);validate();start_tick=tick();started=time.monotonic();released=None
  while True:
   current=state();now=time.monotonic();st=next(r for r in current['toys']if r['module']=='Toyz/Short Stool.toy');ball=next(r for r in current['toys']if r['module']=='Toyz/Tennis Ball.toy')
   decision={'updates':current['tick']-start_tick,'elapsed':now-started}
   if decision['updates']>120 or decision['elapsed']>20:break
   if not ball['rider']and not ball['holder']and ball['ledge']not in [b['token']for b in st['boundaries']]:released={'stool':st,'ball':ball,'decision':decision};break
   wait(2)
  result['released']=released;record('release-observation');assert released,{'releaseMissing':current,'decision':decision}
  page.screenshot(path=str(out/'placed.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=180);wait(20)
  assert ('worker'if application_worker(page)else'main')==runtime
  if native(page,AREA)!='Circus':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Circus');wait(25)
  restored=validate();assert restored['id']==before['id']and restored['module']==before['module'],restored;result['restored']=restored;record('refreshed')
  pickup(NAME);place_stool(0);validate()
  print(json.dumps({'stage':'stool-restored','runtime':runtime,'state':state()}),flush=True)
  result['closed']=close_game(page,poll);closed=True;assert result['closed']['input']['windows']==0 and not result['closed']['input']['captured'];assert not errors,errors
  result['status']='passed';record('accepted')
 except Exception:
  result['status']='failed';result['traceback']=traceback.format_exc()
  if 'page'in locals():
   try:result['failureReleaseTrace']=native(page,READ_TRACE);print(json.dumps({'stage':'stool-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(out/'failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:
  if 'page'in locals()and not closed:
   try:
    snapshot=page.evaluate('entryModule.applicationSession.snapshot()')
    if snapshot.get('phase')!='closed':result['failureClose']=close_game(page,poll)
    else:result['failureCloseSnapshot']=snapshot
   except Exception as e:result['cleanupError']=str(e)
  (out/'result.json').write_text(json.dumps(result,indent=2));context.close()

def queued_frames(frame,group):
 # ToyPickup.release4ebb50 resets once then appends DroppedA and RestingA.
 # Missing named groups append nothing; there is no reset between groups.
 return frame['groups']['DroppedA']+frame['groups']['RestingA'] if group=='RestingA' else frame['groups'][group]
def project_sequence_steps(rect,frames):
 assert frames,'Required original release sequences missing'
 def half(a,b):return int((a+b)/2)
 first=frames[0];dx=half(rect[0],rect[2])-half(first[0],first[2]);dy=half(rect[1],rect[3])-half(first[1],first[3]);out=[first[0]+dx,first[1]+dy,first[2]+dx,first[3]+dy];steps=[out]
 previous=first
 for row in frames[1:]:
  left=out[0]+row[0]-previous[0];top=out[1]+row[1]-previous[1];out=[left,top,left-row[0]+row[2],top-row[1]+row[3]];steps.append(out);previous=row
 return steps
def project_sequence(rect,frames):
 # Actual ToyPickup.release (not selectNamed itself) resets field118 to0.
 return project_sequence_steps(rect,frames)[-1]

def instrument_physics(source):
 release="function releaseState(){"
 capture="""function releaseState(){const tr=globalThis.__stoolReleaseTrace;if(tr&&tr.token===heap.token(actor)){tr.releaseCount++;if(tr.rows.length<16){const b=heap.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.byteLength);tr.rows.push({kind:'release',index:tr.releaseCount,token:tr.token,rect:[rect.field0,rect.field4,rect.field8,rect.fieldc],floor:c.floor,collision:[collision.field0,collision.field4,collision.field8,collision.fieldc],flag3663:s.flag3663,speed:d.getFloat64(0x3bd0,true),state:s.field3c10,property22:s.field3b1c});}}"""
 mount="mount:(entry,r)=>{s.field367c=entry.target;"
 mounted="""mount:(entry,r)=>{const tr=globalThis.__stoolReleaseTrace;if(tr&&tr.token===heap.token(actor)&&tr.rows.length<16)tr.rows.push({kind:'mount',token:tr.token,target:heap.token(entry.target),rect:[rect.field0,rect.field4,rect.field8,rect.fieldc],bounds:[r.field0,r.field4,r.field8,r.fieldc]});s.field367c=entry.target;"""
 assert source.count(release)==1 and source.count(mount)==1
 source=source.replace(release,capture).replace(mount,mounted)
 old="caseObstructed:(offset=0x150)=>reference(offset,target=>target!==actor&&overlap(collision,v(0x28))&&collision.fieldc>((v(0x28).fieldc+10)|0)),"
 new="caseObstructed:(offset=0x150)=>{const result=reference(offset,target=>target!==actor&&overlap(collision,v(0x28))&&collision.fieldc>((v(0x28).fieldc+10)|0));const tr=globalThis.__stoolReleaseTrace;if(tr&&tr.token===heap.token(actor)&&tr.rows.length<16)tr.rows.push({kind:'obstruction',offset,result,collision:[collision.field0,collision.field4,collision.field8,collision.fieldc]});return result;},"
 assert source.count(old)==1;source=source.replace(old,new)
 old="ledges:()=>{area(world.global66a820,0xac,retained,0,1);return Array.from({length:retained.field4},(_,i)=>{const r=createNativeHeapRecordViews(heap,retained.field0);r.pointers.add(i*16+12);const target=r.record(i*16,16).fieldc;return{target,bounds:mountedRect(target)};});},"
 new="ledges:()=>{area(world.global66a820,0xac,retained,0,1);const result=Array.from({length:retained.field4},(_,i)=>{const r=createNativeHeapRecordViews(heap,retained.field0);r.pointers.add(i*16+12);const target=r.record(i*16,16).fieldc;return{target,bounds:mountedRect(target)};});const tr=globalThis.__stoolReleaseTrace;if(tr&&tr.token===heap.token(actor)&&tr.rows.length<16)tr.rows.push({kind:'ledges',count:result.length,candidates:result.slice(0,64).map(e=>({token:heap.token(e.target),flag29:e.target.flag29,rect:[e.bounds.field0,e.bounds.field4,e.bounds.field8,e.bounds.fieldc]})),omitted:Math.max(0,result.length-64)});return result;},"
 assert source.count(old)==1;source=source.replace(old,new)
 return source


def ledges_offscreen(stool,screen,expected_tokens):
 expected=[screen[2]-1,screen[3]-1,screen[2],screen[3]]
 return [b['token']for b in stool['boundaries']]==expected_tokens and len(stool['boundaries'])==2 and len({b['token']for b in stool['boundaries']})==2 and all(b['token']and b['rect']==expected for b in stool['boundaries'])

def rider_matches(stool,ball,expected_stool,expected_ball):
 return bool(stool['token']==expected_stool and ball['token']==expected_ball and ball['ledge']in[b['token']for b in stool['boundaries']]and ball['rider']==stool['token']and ball['holder']==stool['token']and not ball['held'])

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--runtime',choices=['main','worker'],required=True);parser.add_argument('--output',required=True);args=parser.parse_args()
 out=Path(args.output).resolve();assert out.is_relative_to(ROOT/'local');out.mkdir(parents=True,exist_ok=False)
 files=sorted(p for folder in ['web','tests','petz','build/resources/petz/native-application']for p in(ROOT/folder).rglob('*')if p.is_file()and '__pycache__'not in p.parts)+[Path(__file__)]
 original=Path(os.environ.get('PETZ_GAME_DIR') or sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.'));files += [original/x for x in ['Petz 5.exe','Resource/Area/Circus.env','Resource/Toyz/Short Stool.toy','Resource/Toyz/Tennis Ball.toy']]
 assert all(p.is_file()for p in files),'All original and maintained provenance inputs must exist'
 def hashes():
  result={}
  for p in files:
   h=hashlib.sha256()
   with p.open('rb')as f:
    while b:=f.read(1024*1024):h.update(b)
   result[str(p)]=h.hexdigest()
  return result
 served=instrument_physics((ROOT/'web/petz/native-alpo-physics.js').read_text()).encode();requests=[];(out/'served-native-alpo-physics.mjs').write_bytes(served)
 proof={'before':hashes(),'servedPhysicsSha256':hashlib.sha256(served).hexdigest()};base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   if self.path.split('?',1)[0]=='/petz/native-alpo-physics.js':requests.append(self.path);self.send_data(200,served,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out)
    if len(requests)<2:
     path=out/'result.json';result=json.loads(path.read_text());result['status']='failed';result['observerCoverageFailure']=requests;path.write_text(json.dumps(result,indent=2));raise AssertionError({'observerRequests':requests})
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();proof['servedPhysicsRequests']=requests;proof['after']=hashes();proof['changedSource']=[p for p,h in proof['before'].items()if proof['after'].get(p)!=h];(out/'provenance.json').write_text(json.dumps(proof,indent=2))
  if proof['changedSource']:
   path=out/'result.json';result=json.loads(path.read_text())if path.exists()else {};result['status']='failed';result['changedSource']=proof['changedSource'];path.write_text(json.dumps(result,indent=2));raise AssertionError(proof['changedSource'])
if __name__=='__main__':main()
