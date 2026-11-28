"""Public Family Room outlet placement for both Night Lights, including mounted/off refresh.
Mounting may occur in normal Update or Drop; this is not a Drop-branch trace.
Public Case unlock/search and General Options only; no native/clock/RNG writes.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,open_general,close_general,control,DIALOG,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,BUTTON,travel,SNAPSHOT
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_case_search import STATE as CASE_SEARCH
from tests.petz.native_case_clear_subject import clear_case_subject
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.check_browser_native_castle_paw_basket import saved_rows,positive_rect
from tests.petz.check_browser_native_family_mode_upgrade import FIELDS
from tests.petz.check_browser_native_snow_decoration import close_observed
STATE=r"""R=>{const{world:w,heap:h}=R.owners,a=w.global66a820,sh=w.getShlGlobals(),text=p=>String.fromCharCode(...p).split('\0')[0];
 const row=p=>{const s=p.execution,rect=[s.field140,s.field144,s.field148,s.field14c],override=[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],module=s.field0?.module?.container,light=module==='Toyz/Cat Night Light.toy'||module==='Toyz/Paw Night Light.toy';let groups=[];
 if(light){const f=s.field3c24,shared=h.readPointer(f,0x148),b=h.bytes(shared,0,0x8c),d=new DataView(b.buffer,b.byteOffset,b.length),v=h.readPointer(shared,0x84);for(let i=0;i<d.getUint32(0x88,true);i++){const e=h.readPointer(v,i*4),eb=h.bytes(e,0,32),ed=new DataView(eb.buffer,eb.byteOffset,eb.length),first=ed.getInt32(20,true),count=ed.getInt32(28,true);if((f.field112&65535)>=first&&(f.field112&65535)<first+count)groups.push(text(h.bytes(h.readPointer(e,16))));}}
 const b=h.bytes(p),d=new DataView(b.buffer,b.byteOffset,b.length);
 return{token:h.token(p),id:s.field3694&65535,module,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),rect,grab:override.some(Boolean)?override:rect,held:s.field3c38===w.global66a338,host:h.token(s.field3b64),physical:s.flag3669,layer:s.field3b6c,groups,speed:d.getFloat64(0x3bd0,true),physicalKey:text(h.bytes(p,0x3696,256))+' '+((s.field3694<<16)>>16)+"'s Physical",saveable:!!s.flag366a,saveExcluded:!!(s.field39a8&0x200),retiring:!!s.flag1c8,grabbable:!!s.flag3667};};
 const all=Array.from({length:a.field114},(_,i)=>h.readPointer(a.field110,i*4)).filter(Boolean).map(row),toys=all.filter(p=>p.module?.startsWith('Toyz/')&&p.saveable&&!p.retiring&&!p.saveExcluded);
 const region=h.bytes(a.field668,13*52,52),d=new DataView(region.buffer,region.byteOffset,52),rects=h.readPointer(region,0),delegate=h.readPointer(region,44),outlet=[];for(let i=0;i<d.getInt32(4,true);i++){const b=h.bytes(rects,i*16,16),v=new DataView(b.buffer,b.byteOffset,16);outlet.push([0,4,8,12].map(o=>v.getInt32(o,true)));}
 return{tick:R.snapshot().tick,area:text(a.field32a),areaToken:h.token(a),mode:sh.field4fc,night:!!a.flag220,pending:a.field9c4,fadeOut:!!a.flag9c8,fadeIn:!!a.flag9c9,modal:sh.field550,roster:w.global66aa04,toys,outlet,regionDelegate:!!delegate,obstacles:all.filter(p=>p.grabbable&&!p.held).map(p=>({token:p.token,rect:p.rect,module:p.module}))};}"""

def canonical_rows(rows):
 return sorted(rows,key=lambda r:(r['module'],r['id'],r['selector']))

def run(browser,origin,runtime,out):
 context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block');page=None;closed=False;errors=[]
 result={'status':'running','runtime':runtime,'scope':__doc__,'stages':[]}
 def save(stage,**data):
  result['stage']=stage;result['stages'].append({'stage':stage,**data});(out/'evidence.json').write_text(json.dumps(result,indent=2));print(stage,flush=True)
 def close():
  def record(value):
   nonlocal closed
   closed=True;result['closed']=value;save('native-close')
  return close_observed(page,poll,record)
 try:
  page,errors,basepoll,tick=start(context,origin,runtime)
  def poll(expression,arg=None,timeout=60):
   deadline=time.monotonic()+timeout
   while time.monotonic()<deadline:
    s=page.evaluate(SNAPSHOT)
    if s['error'] or errors:raise AssertionError((s['error'],errors))
    if page.locator('dialog[role=alertdialog][open]').count():raise AssertionError(('unexpected native alert',page.locator('dialog[role=alertdialog][open]').inner_text()))
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError(('bounded poll expired',expression))
  bind=lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
  page.on('worker',bind)
  for worker in page.workers:bind(worker)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  state=lambda:native(page,STATE)
  def move(x,y):
   t=native(page,VIEW)['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=8);wait(2)
  def family():
   current=native(page,AREA)
   if current!='Family Room':travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Family Room')
   wait(25);assert state()['area']=='Family Room' and state()['roster']==0
   assert ('worker' if application_worker(page) else 'main')==runtime
  def light(name,s=None):
   rows=[r for r in (s or state())['toys'] if r['module']=='Toyz/'+name+'.toy'];assert len(rows)==1,rows;return rows[0]
  def settle(predicate,label,updates=240,seconds=30):
   begin=tick();deadline=time.monotonic()+seconds
   while True:
    s=state();now=time.monotonic()
    if s['tick']-begin>updates or now>deadline:raise AssertionError((label,'budget',s))
    if predicate(s):return s
    wait(2)
  def day(night):
   open_general(page);button=control(page,0x4fa if night else 0x4fb);save('options-label',night=night,text=button.inner_text());button.click();close_general(page);page.locator(DIALOG).wait_for(state='detached')
   return settle(lambda s:s['mode']==(3 if night else 0) and s['night']==night and not s['pending'] and not s['fadeIn'] and not s['fadeOut'],'day/night',600,60)
  def acquire(name):
   if native(page,CASE)['size']!=1:
    p=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(p['x'],p['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
   if not page.locator('[data-case-search-field=true] input').is_visible():page.locator('[data-case-search-button=true]').click()
   page.locator('[data-case-search-field=true] input').fill(name);wait(5);c=native(page,CASE_SEARCH)
   cells=[i for i,j in enumerate(c['shown']) if j>=0 and c['paths'][j].replace('\\','/').lower().endswith('/'+name.lower()+'.toy')];assert len(cells)==1,c
   save('public-case-search',name=name,case=c,cell=cells[0]);move(*c['cells'][cells[0]]);page.mouse.down();wait(3);assert light(name)['held']
  def pickup(name):
   for fx,fy in [(0.5,0.5),(0.25,0.5),(0.75,0.5),(0.5,0.25),(0.5,0.75)]:
    r=positive_rect(light(name)['grab'],name+' grab');move(r[0]+fx*(r[2]-r[0]),r[1]+fy*(r[3]-r[1]));page.mouse.down();wait(3)
    if light(name)['held']:return
    page.mouse.up();wait(2)
   raise AssertionError(('public pickup blocked',name,state()))
  def off(name,point):
   move(*point);wait(12);page.mouse.up();prefix='cat' if name.startswith('Cat') else 'paw'
   s=settle(lambda s:(lambda p:not p['held'] and p['physical']==1 and p['layer']==0 and p['groups']==[prefix+'lightoff'])(light(name,s)),'off');save('off',name=name,state=s)
  def checkpoint(label):
   begin=tick();deadline=time.monotonic()+30
   while True:
    s=state();stored=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')");rows=saved_rows(stored,'Family Room') if stored else []
    expected=[{k:r[k] for k in FIELDS} for r in s['toys']];lights=[r for r in s['toys'] if r['module'] in ['Toyz/Cat Night Light.toy','Toyz/Paw Night Light.toy']]
    sidecars={r['physicalKey']:checkpoint_option(stored,r['physicalKey']) if stored else None for r in lights}
    if time.monotonic()>deadline or s['tick']-begin>240:raise AssertionError(('checkpoint budget',label,s,rows,sidecars))
    if canonical_rows(rows)==canonical_rows(expected) and all(sidecars[r['physicalKey']]==bytes([r['physical']]) for r in lights):break
    wait(2)
   (out/(label+'-checkpoint.json')).write_text(stored);save('checkpoint',label=label,state=s,rows=rows,sidecars={k:list(v) for k,v in sidecars.items()});return s,rows
  def reload(label,expected):
   page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}");family()
   s=state();assert canonical_rows([{k:r[k] for k in FIELDS} for r in s['toys']])==canonical_rows(expected),(label,s,expected);save('reloaded',label=label,state=s);return s
  family();day(False)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options=cheat]');panel.wait_for(state='visible');poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'");unlock_supported_toys(panel);poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'");assert not panel.locator('[role=alert]').inner_text();panel.get_by_role('button',name='Close window',exact=True).click()
  for name,point in [('Cat Night Light',(450,500)),('Paw Night Light',(650,500))]:
   prefix='cat' if name.startswith('Cat') else 'paw';acquire(name);off(name,point);checkpoint(prefix+'-initial-off')
   def protected():
    s=state();return s['outlet']+[r['grab'] for r in s['toys'] if 'Night Light' in r['module']]
   clear_case_subject(page,move,wait,protected,lambda stage,**data:save(stage,**data))
   pickup(name);s=state();assert not s['regionDelegate'] and len(s['outlet'])==1,s;r=positive_rect(s['outlet'][0],'outlet');move((r[0]+r[2])/2,(r[1]+r[3])/2);wait(12)
   s=state();p=light(name,s);b=p['rect'];assert p['held'] and p['speed']<=1 and r[0]<=b[0]<b[2]<=r[2] and r[1]<=b[1]<b[3]<=r[3],s
   overlaps=[o for o in s['obstacles'] if o['token']!=p['token'] and o['rect'][0]<b[2] and o['rect'][2]>b[0] and o['rect'][1]<b[3] and o['rect'][3]>b[1]]
   assert not overlaps,('outlet overlaps grabbable actor',overlaps,s)
   save('outlet-before-release',name=name,state=s);page.mouse.up()
   mounted=lambda s:(lambda p:not p['held'] and p['physical']==0 and p['layer']==-50000 and p['groups']==[prefix+'lighton'])(light(name,s))
   save('mounted-day',name=name,state=settle(mounted,'mounted'));page.screenshot(path=str(out/(prefix+'-mounted-day.png')))
   day(True);save('mounted-night',name=name,state=settle(lambda s:light(name,s)['groups']==[prefix+'lightonBright'],'bright'));page.screenshot(path=str(out/(prefix+'-mounted-night.png')))
   day(False);settle(mounted,'day again');_,rows=checkpoint(prefix+'-mounted');reload(prefix+'-mounted',rows);settle(mounted,'restored mounted');page.screenshot(path=str(out/(prefix+'-mounted-reloaded.png')))
   # Cat remains off during the Paw mounted reload.
   if prefix=='paw':assert light('Cat Night Light')['physical']==1 and light('Cat Night Light')['groups']==['catlightoff'],state()
   clear_case_subject(page,move,wait,protected,lambda stage,**data:save(stage,**data));pickup(name);off(name,point)
  _,rows=checkpoint('both-off');reload('both-off',rows)
  for name,prefix in [('Cat Night Light','cat'),('Paw Night Light','paw')]:
   p=light(name);assert p['physical']==1 and p['layer']==0 and p['groups']==[prefix+'lightoff'];positive_rect(p['rect'],'restored light');positive_rect(p['grab'],'restored grab')
  checkpoint('both-off-restored');page.screenshot(path=str(out/'accepted.png'));close();assert not errors,errors;result['status']='passed';save('accepted')
 except BaseException as error:
  result.update(status='failed',error=str(error),traceback=traceback.format_exc());save('failed');raise
 finally:
  try:
   if page is not None and not closed:
    page.mouse.up();close()
  except BaseException as error:
   result.update(status='failed',cleanupError=str(error));save('cleanup-failed');raise
  finally:context.close()

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--runtime',choices=['main','worker'],required=True);parser.add_argument('--evidence-prefix',required=True);args=parser.parse_args();out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
 def hashes():
  paths=[p for directory in ['web','build/resources/petz/native-application','tests','petz'] for p in (ROOT/directory).rglob('*') if p.is_file() and (directory in ['web','build/resources/petz/native-application'] or p.suffix in ['.py','.js','.mjs'])]+[Path(__file__),ROOT/'build/resources/petz/native-application-fonts.json']
  return{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(set(paths))}
 proof={'before':hashes()};base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k in set(proof['before'])|set(proof['after']) if proof['before'].get(k)!=proof['after'].get(k)];(out/'provenance.json').write_text(json.dumps(proof,indent=2))
  if proof['changedSource']:
   path=out/'evidence.json';e=json.loads(path.read_text());e.update(status='failed',sourceError=proof['changedSource']);path.write_text(json.dumps(e,indent=2))
  assert not proof['changedSource'],proof['changedSource']
if __name__=='__main__':main()
