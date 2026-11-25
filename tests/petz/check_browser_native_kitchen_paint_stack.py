"""Bounded public Kitchen Can/Brush nested persistence, with passive source-guarded observers."""
import sys,json,hashlib,time,struct
from collections import Counter
from pathlib import Path
HERE=Path(__file__).resolve().parent;ROOT=HERE.parents[1];sys.path.insert(0,str(ROOT))
import tests.petz.check_browser_native_castle_contained_theme as base
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.native_kitchen_paint_stack import instrument,instrument_retirement,projected_away,nearest_empty,ensured_id,paint_color,saved_projection
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_kitchen_cabinet_toys import CABINET,TOYS
from tests.petz.check_browser_case_search import STATE as CASE_SEARCH
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_goto import BUTTON
from tests.petz.native_case_clear_subject import clear_case_subject
MODULE='Toyz/Paint Can.toy'
def stack_can(page,wait,move,save):
    rows=lambda:native(page,TOYS,MODULE)
    find=lambda token:next(r for r in rows() if r['token']==token)
    centre=lambda r:((r[0]+r[2])/2,(r[1]+r[3])/2)
    def drop(point):move(*point);wait(8);page.mouse.up();wait(15)
    def pick(token):
        for fx,fy in [(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3),(.5,.2),(.2,.2),(.8,.2)]:
            r=find(token)['rect'];assert r[0]<r[2] and r[1]<r[3],r
            move(r[0]+fx*(r[2]-r[0]),r[1]+fy*(r[3]-r[1]));page.mouse.down();wait(3)
            if find(token)['held']:return
            page.mouse.up();wait(3)
        raise AssertionError(('Exact actor not picked',token,rows()))
    def open_cabinet():
        c=native(page,CABINET)
        if c['state']!=2:move(*centre(c['shut']));page.mouse.down();wait(2);page.mouse.up();wait(6)
        c=native(page,CABINET);assert c['state']==2,c
        return c
    assert rows()==[],('Fresh workflow has preexisting Paint actors',rows())
    if native(page,CASE)['size']!=1:
        point=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(point['x'],point['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
    assert native(page,CASE)['size']==1
    page.locator('[data-case-search-button=true]').click();page.locator('[data-case-search-field=true] input').fill('Paint Can');wait(5)
    c=native(page,CASE_SEARCH);matches=[i for i,index in enumerate(c['shown']) if index>=0 and c['paths'][index].replace(chr(92),'/').lower().endswith('/paint can.toy')];assert len(matches)==1,c
    save('paint-search',search=c,cell=matches[0]);move(*c['cells'][matches[0]]);page.mouse.down();wait(3)
    paints=rows();assert len(paints)==2,paints
    brush=next(r for r in paints if r['root']==0x356c);can=next(r for r in paints if brush['token'] in r['children']);assert can['held'],paints
    drop((420,600));wait(20)
    clear_case_subject(page,move,wait,lambda:[find(brush['token'])['rect'],find(can['token'])['rect']],save)
    pick(brush['token']);drop((620,620));wait(15)
    assert brush['token'] not in find(can['token'])['children'],rows()
    cab=open_cabinet();free=[i for i,r in enumerate(cab['stored']) if r is None];assert len(free)>=2,cab
    pick(can['token']);drop(centre(cab['cells'][free[0]]));wait(10);assert find(can['token'])['inCabinet'],rows()
    cab=open_cabinet();free=[i for i,r in enumerate(cab['stored']) if r is None];assert free,cab
    pick(brush['token']);drop(centre(cab['cells'][free[-1]]));wait(10)
    outer,inner=find(can['token']),find(brush['token'])
    assert outer['inCabinet'] and inner['inHost']==outer['hostToken'] and outer['children']==[inner['token']],rows()
    save('paint-stacked',can=outer,brush=inner,cabinet=native(page,CABINET));return outer,inner

STATE="async R=>{const{inspect}=await import('/tests/kitchen-paint-stack-observer.mjs');return inspect(R);}"
FIELDS=['module','id','selector','properties','rect']
served={}
def raw_rows(stored,name):
 data=checkpoint_option(stored,f"Host {name}'s AlpoInfo");count=checkpoint_option(stored,f"Host {name}'s ListSize")
 if count is None:assert data is None,(name,data);return []
 assert len(count)==4,(name,count)
 n=struct.unpack('<i',count)[0];assert n>=0
 if not n:assert data in (None,b'');return []
 assert data is not None and len(data)==n*0x2b4,(name,n,data)
 return [data[i*0x2b4:(i+1)*0x2b4] for i in range(n)]
def decode(raw):
 return {'module':'Toyz/'+raw[:260].split(b'\0')[0].decode('latin1').replace(chr(92),'/').split('/')[-1],'id':struct.unpack_from('<H',raw,0x20c)[0],'selector':struct.unpack_from('<i',raw,0x208)[0],'properties':list(struct.unpack_from('<37i',raw,0x220)),'rect':list(struct.unpack_from('<4i',raw,0x210))}
STOCK=[['Milk Bottle','Cheese','Plate of Leftovers'],['Flea Spray Bottle'],[],['Bone'],['Chicken Treat Box','Fish Treat Box']]
def stock_graph(s,added):
 assert len(s['cabinets'])==5,s
 for i,cab in enumerate(s['cabinets']):
  expected=['Toyz/'+n+'.toy' for n in STOCK[i]]+(['Toyz/Paint Can.toy'] if added and i==0 else [])
  assert Counter(r['module'] for r in s['hosts'][cab['hostName']])==Counter(expected),(i,s)
def graph(s):
 assert s['area']=='Kitchen' and s['mode']==2 and s['roster']==0,s
 assert len(s['cabinets'])==5 and len({c['token'] for c in s['cabinets']})==5,s
 for i,c in enumerate(s['cabinets']):assert c['canonical'] and c['registered'] and c['uniqueId'] and c['inArea'] and c['slot']==0xc6c+4*i and c['name']=='Kitchen_Cabinet '+chr(65+i),c
 stock_graph(s,True)
 assert len(s['paint'])==2,s
 can=next(r for r in s['paint'] if r['root']!=0x356c);brush=next(r for r in s['paint'] if r['root']==0x356c)
 assert can['parent']==s['cabinets'][0]['host'] and brush['parent']==can['host'],s
 allrows=[r for rows in s['hosts'].values() for r in rows];assert len({r['token'] for r in allrows})==len(allrows)
 assert len({r['id'] for r in allrows})==len(allrows)
 for rows in s['hosts'].values():
  for r in rows:assert r['registered'] and r['parent']==r['referenceParent'],r
 assert [r['token'] for r in s['hosts'][can['hostName']]]==[brush['token']],s
 assert brush['grab']==can['mouth'],(can,brush)
 return can,brush

def verify_load(expected,trace):
 assert trace and not trace['overflow'],trace
 records=[r for r in trace['rows'] if r['readHostName'] in expected]
 for name,rows in expected.items():
  actual=[r for r in records if r['readHostName']==name]
  assert [bytes(r['raw']) for r in actual]==rows,(name,'exact raw rows not consumed',actual)
  for record in actual:
   parsed=decode(bytes(record['raw']));assert record['ensuredId']==ensured_id(record),record
   for k in ['module','selector','properties']:assert record['beforeParent'][k]==parsed[k],(k,record)
   assert record['after']['id']==record['ensuredId'],record
   if 'cells' in record:
    assert record['cell']==nearest_empty(record['beforeParent']['rect'],record['cells']),record
    assert -3<=record['jitter'][0]<=2 and record['jitter'][1]==-5,record
    assert record['after']['rect']==projected_away(record['cells'][record['cell']]['rect'],record['awayFrame'],record['jitter']),record
 return records

def run(browser,origin,runtime,out,species=1):
 context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block');page=None;closed=False;poll=None;e={'status':'running','runtime':runtime,'scope':__doc__}
 def save(stage,**data):e.update(stage=stage,**data);(out/'evidence.json').write_text(json.dumps(e,indent=2));print(json.dumps({'stage':stage,'status':e['status']}),flush=True)
 def close():
  nonlocal closed
  def record(raw):
   nonlocal closed
   closed=True;save('close-observed',closed=raw)
  return close_observed(page,poll,record)
 try:
  page,errors,_,tick=start(context,origin,runtime);assert ('worker' if application_worker(page) else 'main')==runtime
  def bind(w):w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
  page.on('worker',bind)
  for w in page.workers:bind(w)
  def poll(expression,arg=None,timeout=180):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    snap=page.evaluate(SNAPSHOT)
    if snap['error'] or errors:raise RuntimeError(snap['error'] or errors)
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError(('bounded wait',expression))
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  def move(x,y,steps=8):
   t=native(page,VIEW)['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def go(scene):
   current=native(page,AREA)
   if current!=scene:travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,scene)
   wait(25)
  def snapshot():return native(page,STATE)
  def durable(label):
   for _ in range(60):
    s=snapshot();can,brush=graph(s);stored=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
    try:
     expected={name:raw_rows(stored,name) for name in s['hosts']}
     exclusions={}
     for name,rows in s['hosts'].items():
      selected,excluded=saved_projection(rows);exclusions[name]=excluded
      assert [decode(r) for r in expected[name]]==[{k:r[k] for k in FIELDS} for r in selected]
     colors={}
     for actor in [can,brush]:
      signed=actor['id'] if actor['id']<32768 else actor['id']-65536;key=f"{actor['name']} {signed}'s Paint Color";value=struct.unpack('<i',bytes(actor['color']))[0];colors[key]=list(paint_color(checkpoint_option,stored,key,value))
     assert not errors,errors
     (out/(label+'-checkpoint.json')).write_text(stored);save(label,state=s,colorRows=colors,excludedLiveRows=exclusions);return s,expected,colors
    except (AssertionError,TypeError):wait(2)
   raise AssertionError(('exact full durable graph not reached',s))
  go('Kitchen');initial=snapshot();save('initial',initial=initial);stock_graph(initial,False);[saved_projection(rows) for rows in initial['hosts'].values()]
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible');poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'");unlock_supported_toys(panel);poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'");assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  stack_can(page,wait,move,save);first,expected,colors=durable('stacked-durable');page.screenshot(path=str(out/'stacked.png'))
  def boundary(label,state,names,paintKeys):
   paintKeys=sorted(set(paintKeys)|{f"{a['name']} {a['id'] if a['id']<32768 else a['id']-65536}'s Paint Color" for a in state.get('paint',[])})
   stored=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
   options=native(page,"async(R,C,G,arg)=>{const{optionSnapshot}=await import('/tests/kitchen-paint-stack-observer.mjs');return optionSnapshot(R,arg.names,arg.paintKeys);}",{'names':names,'paintKeys':paintKeys})
   (out/(label+'-checkpoint.json')).write_text(stored)
   payload={'state':state,'nativeOptions':options};(out/(label+'-observation.json')).write_text(json.dumps(payload,indent=2));save(label,**{label:payload})
  boundary('before-exit',first,list(expected),list(colors))
  native(page,'(R,C,G)=>{G.__kitchenLoad={rows:[],overflow:0};return true;}');go('Family Room')
  boundary('after-exit',native(page,'(R,C,G)=>({tick:R.snapshot().tick,shellShutdown:R.owners.world.getShlGlobals().flag2d,trace:G.__kitchenLoad})'),list(expected),list(colors))
  go('Kitchen');returned=snapshot();boundary('after-entry',returned,list(set(expected)|set(returned['hosts'])),list(colors));records=verify_load(expected,returned['trace']);can,brush=graph(returned)
  # Added actor identity/color cannot silently turn into a freshly manufactured default child.
  original={r['root']:r for r in first['paint']}
  for row in [can,brush]:
   old=original[row['root']]
   for k in ['selector','properties','color']:assert row[k]==old[k],(k,old,row)
  save('reentered',reentered=returned,loadRows=records)
  before,expected,colors=durable('before-refresh');page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}");go('Kitchen');restored=snapshot();boundary('after-refresh',restored,list(set(expected)|set(restored['hosts'])),list(colors));records=verify_load(expected,restored['trace']);can,brush=graph(restored)
  original={r['root']:r for r in before['paint']}
  for row in [can,brush]:
   old=original[row['root']]
   for k in ['selector','properties','color']:assert row[k]==old[k],(k,old,row)
  assert ('worker' if application_worker(page) else 'main')==runtime
  save('restored',restored=restored,restoredLoadRows=records);durable('restored-durable');page.screenshot(path=str(out/'restored.png'));close();assert not errors,errors;assert served.get('/petz/native-host-saved-objects.js',{}).get('count',0)>=2,served;save('accepted',status='passed',served=served)
 except BaseException as error:
  save('failed',status='failed',error=repr(error))
  if page:
   try:page.screenshot(path=str(out/'failed.png'))
   except BaseException as shot:e['screenshotError']=repr(shot)
  raise
 finally:
  try:
   if page is not None and not closed:
    try:close()
    except BaseException as error:save('cleanup-failed',status='failed',cleanupError=repr(error));raise
  finally:save(e.get('stage','finished'),served=served);context.close()

if __name__=='__main__':
 overrides={
  '/petz/native-host-saved-objects.js':instrument((ROOT/'web/petz/native-host-saved-objects.js').read_text()).encode('utf-8'),
  '/petz/native-alpo-destruction.js':instrument_retirement((ROOT/'web/petz/native-alpo-destruction.js').read_text()).replace('\n','\r\n').encode('utf-8'),
  '/tests/kitchen-paint-stack-observer.mjs':(HERE/'native-kitchen-paint-stack-observer.mjs').read_bytes(),
 }
 original=base.handler_for
 def handler(*args,**kw):
  cls=original(*args,**kw)
  class Handler(cls):
   def do_GET(self):
    path=self.path.split('?',1)[0]
    if path in overrides:
     data=overrides[path];served[path]={'count':served.get(path,{}).get('count',0)+1,'sha256':hashlib.sha256(data).hexdigest()};self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
    return super().do_GET()
  return Handler
 base.handler_for=handler;base.run=run;base.__doc__=__doc__+' Always uses the Both installation; inherited --species does not change this scenario.';base.main()
