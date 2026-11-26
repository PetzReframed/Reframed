"""Real page vase click and cursor play through Arabia's Scarab Crunch.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_scarab_crunch --runtime worker [--reload-outcome]

Uses the isolated candidate from tests.petz.prepare_native_scarab_crunch_candidate;
original saves and published assets remain unchanged. The player starts the
game by pressing the vase and catches each scarab only by moving the real
mouse over it (the original 587940 cursor overlap). Native RNG, scarab motion,
catch/miss decisions, prize selection and statistics are never assigned.
"""
from tests.petz.native_manual_save import save_petz
import argparse,hashlib,json,threading,time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA,PET,built_cat, CAT_NAME, IS_CAT,SNAPSHOT,travel
from tests.petz.check_browser_native_wild_west_populated import close
from tests.petz.check_browser_native_kitchen_interaction import POINT,centre
from tests.petz.native_case_admission_browser import admit_native_case_pet_out
from tests.petz.check_browser_native_wild_west_optional import EFFECTIVE_STORAGE
from tests.petz.native_application_context import native,application_worker
from tests.petz.prepare_native_scarab_crunch_candidate import served
from tools.petz.assets.source import game_file

CAT_FILE=None  # the file of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out
VASES=[60,300,160,460]  # Arabia RunClicks 100016f0: CheckForMiniGameStart rectangle
INSTALL="""async(R,C,G)=>{
 const{world:w,heap:h,manager:m}=R.owners,area=w.global66a820,old=w.dispatchWorldSpriteUpdateTask,oldLoad=w.loadNativeHostToyDownload;
 const{createNativeDownloadLoading}=await import('/petz/native-download-loading.js');
 const o=G.scarabObservation={history:[],owned:[],prizes:[],last:null};let loadDepth=0;
 const pets=()=>m.actors.slice(0,m.actorCount).filter(a=>a&&""" + IS_CAT + """(a));
 const rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const stats=s=>{const b=h.bytes(s.field4b64,0x5bc64,8),d=new DataView(b.buffer,b.byteOffset,8);return{wins:d.getInt32(0,true),played:d.getInt32(4,true)};};
 const field=(s,n)=>s['field'+n.toString(16)];
 // Delegate the identical native download boundary, recording only the game's prize: the first download
 // after 592f70 sets state 9 (a seed-pack prize later loads its own seeds, which are not the prize).
 w.loadNativeHostToyDownload=function(...args){const game=area.field9d4?.field4,winning=loadDepth===0&&!o.prizes.length&&game&&game.execution.field3c6c===9&&!(game.execution.flag427c&255),request=winning?{path:String.fromCharCode(...args[1]).split('\\0')[0],selector:args[2]}:null;if(request)o.prizes.push(request);loadDepth++;try{const actor=oldLoad?oldLoad.apply(this,args):createNativeDownloadLoading(w,h).load(...args);if(request)request.token=actor?h.token(actor):0;return actor;}finally{loadDepth--;}};
 o.read=()=>{const controller=area.field9d4,game=controller?.field4,all=pets(),p=all[0],s=p?.execution;let active=null;
  for(const reward of o.prizes)if(reward.token&&!reward.admitted){const a=m.actors.slice(0,m.actorCount).find(a=>a&&h.token(a)===reward.token);if(a&&a.execution.field3c24&&h.token(a.execution.field3b64)===h.token(area))reward.admitted={module:a.execution.field0?.module?.container,rect:rect(a.execution),tick:R.snapshot().tick};}
  if(game){const g=game.execution,display=g.field4280?.execution;active={token:h.token(game),state:g.field3c6c,caught:display?display.field3c7c:null,misses:g.field42bc,vase:g.field42c0,pending:g.flag42b8,
    scarabs:[0,1,2,3].map(i=>{const a=field(g,0x42a4+i*4);return a?{active:a.execution.flag3c64,rect:rect(a.execution)}:null;}),lids:[0,1,2,3].map(i=>field(g,0x4284+i*4)?.execution.flag3c60??null)};
   if(!o.owned.length&&g.field42b4&&g.field4278){const d=g.field4280.execution;o.owned=[game,g.field4280,d.field3c78,...[0,1,2,3,4,5].map(i=>field(d,0x3c60+i*4)),...Array.from({length:12},(_,i)=>field(g,0x4284+i*4)),g.field42b4,g.field4278];}}
  const lids=[0xc88,0xc8c,0xc90,0xc94].map(n=>field(area,n)?.execution.flag3c60??null);
  const row={tick:R.snapshot().tick,controller:controller?{active:controller.flag14,type:controller.field8,child:game?h.token(game):0}:null,game:active,pets:all.length,areaLids:lids,
   pet:s?{rect:rect(s),statistics:stats(s),inArea:h.token(s.field3b64)===h.token(area)}:null,cursor:rect(w.global66a338.execution)};
  const signature=JSON.stringify([row.controller,row.game?.state,row.game?.caught,row.game?.misses,row.game?.scarabs?.map(x=>x?.active)]);if(signature!==o.last){o.history.push(row);o.last=signature;}return row;
 };
 w.dispatchWorldSpriteUpdateTask=function*(...args){const current=area.field9d4?.field4,relevant=current&&args[0]&&h.token(current)===h.token(args[0]);if(relevant)o.read();let result;try{result=yield*old.apply(this,args);}catch(error){const a=args[0],s=a?.execution,t=s?.field0;o.failure={root:t?.address??t?.rva,module:t?.module?.container,phase:args[2],stack:String(error.stack??error)};throw error;}if(relevant)o.read();return result;};
 o.restore=()=>{w.dispatchWorldSpriteUpdateTask=old;if(oldLoad===undefined)delete w.loadNativeHostToyDownload;else w.loadNativeHostToyDownload=oldLoad;};
 o.retired=()=>o.owned.map(a=>{try{h.bytes(a);return false;}catch(e){if(!/freed/.test(e.message))throw e;return true;}});
 return o.read();
}"""
READ='(R,C,G)=>G.scarabObservation.read()'
CASE_STATE="""R=>{const{world:w,heap:h}=R.owners,a=w.global66ab54,s=a.execution,b=h.bytes(a,0x3bb0,16),d=new DataView(b.buffer,b.byteOffset,16);return{handle:[0,4,8,12].map(i=>d.getInt32(i,true)),rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,holder:!!s.field3c38};}"""
READ_GAME_SAVED=r"""async R=>{
 const [{openBrowserNativePetStorage},{createNativePetSaveDeserialization},{createNativePetSaveInput,nativePetSaveInputHostServices},{constructNativePetzInfo},{createNativePetzInfoDestruction}]=await Promise.all([import('/petz/browser-native-pet-storage.js'),import('/petz/native-pet-save-deserialization.js'),import('/petz/native-pet-save-input.js'),import('/petz/native-petz-info-construction.js'),import('/petz/native-petz-info-destruction.js')]);
 const{world,heap}=R.owners,store=await openBrowserNativePetStorage();let file;try{file=(await store.loadFiles()).find(f=>f.name===(""" + CAT_NAME + r"""+'.pet'));}finally{store.close();}if(!file)throw Error('No durable saved pet head');
 const before=JSON.stringify(heap.diagnostics()),stack=JSON.stringify(heap.stackDiagnostics()),info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);let result;
 try{if(!createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1)))throw Error('Native saved read failed');if(input.position!==file.bytes.length)throw Error('Native saved bytes not consumed');const b=heap.bytes(info,0x5bc64,8),d=new DataView(b.buffer,b.byteOffset,8);result={bytes:file.bytes.length,statistics:{wins:d.getInt32(0,true),played:d.getInt32(4,true)}};}finally{createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);}
 if(JSON.stringify(heap.diagnostics())!==before||JSON.stringify(heap.stackDiagnostics())!==stack)throw Error('Fresh native reader retained owners');return result;
}"""
COMMITTED="""()=>{"""+EFFECTIVE_STORAGE+r"""
 const registry=[...values].find(([k])=>/:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4\.00\.00$/i.test(k));
 if(!registry)throw Error('Missing native registry');const rows=JSON.parse(registry[1]).values;
 const read=name=>{const row=rows.find(r=>r.name===name.toUpperCase());if(!row)return null;
 if(row.type!==1)return row.bytes;const path=String.fromCharCode(...row.bytes).split('\0')[0].toLowerCase(),key='petz-native.application.v1-files:lkv:'+path;
 if(!values.has(key))throw Error('Missing committed LKV '+key);return JSON.parse(values.get(key));};
 return{count:read("Host Arabia's ListSize"),rows:read("Host Arabia's AlpoInfo")};
}"""
PRIZE_STATE=r"""(R,C,G,module)=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),pet=all.find(x=>""" + IS_CAT + r"""(x)),stats=p=>{const b=h.bytes(p.execution.field4b64,0x5bc64,8),d=new DataView(b.buffer,b.byteOffset,8);return{wins:d.getInt32(0,true),played:d.getInt32(4,true)};};return{statistics:pet?stats(pet):null,prizes:all.filter(x=>x.execution.field0?.module?.container===module&&h.token(x.execution.field3b64)===h.token(a)).map(x=>{const s=x.execution;return{id:s.field3694&65535,film:!!s.field3c24,rect:[s.field140,s.field144,s.field148,s.field14c],saveable:!!s.flag366a};}),tick:R.snapshot().tick};}"""
import struct
def reward_rows(page,path,selector):
 stored=page.evaluate(COMMITTED);count=struct.unpack('<i',bytes(stored['count'] or [0,0,0,0]))[0];raw=bytes(stored['rows'] or []);assert len(raw)==count*0x2b4,(count,len(raw))
 result=[]
 for i in range(count):
  row=raw[i*0x2b4:(i+1)*0x2b4];name=row[:0x104].split(b'\0')[0].decode('latin1');selected=struct.unpack_from('<I',row,0x208)[0]
  if name.replace('\\','/').lower().endswith(path.replace('\\','/').lower()) and selected==selector:result.append({'path':name,'selector':selected,'id':struct.unpack_from('<H',row,0x20c)[0]})
 return result
def overlaps(a,b):return a[0]<b[2] and a[1]<b[3] and a[2]>b[0] and a[3]>b[1]

def run(browser,origin,args):
 original=Path(CAT_FILE).read_bytes();before=hashlib.sha256(original).hexdigest();context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  page,errors,poll,tick=start(context,origin,args.runtime)
  page.locator('input[type=file]').set_input_files({'name':Path(CAT_FILE).name,'mimeType':'application/octet-stream','buffer':original})
  page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
  close(page,poll);assert not errors,errors;page.close()
  page,errors,_,tick=start(context,origin,args.runtime)
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
  assert ('worker' if application_worker(page) else 'main')==args.runtime
  def poll(expression,arg=None,timeout=240):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    snapshot=page.evaluate(SNAPSHOT)
    if snapshot['error'] or errors:raise RuntimeError(snapshot['error'] or '\n'.join(errors))
    notice=page.get_by_role('alertdialog').filter(has_text='Click on the vase to play the mini-game.')
    if notice.count() and notice.is_visible():notice.get_by_role('button',name='OK',exact=True).click()
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError('Timed out waiting for '+expression)
  def ticks(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  def read():poll('()=>true');return native(page,READ)
  def wait(predicate,label,max_ticks=1500):
   begin=tick();until=time.monotonic()+300;state=None
   while time.monotonic()<until:
    state=read()
    if predicate(state):return state
    if tick()-begin>max_ticks:break
    page.wait_for_timeout(50)
   raise AssertionError({'waiting':label,'last':state})
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
  _,admission,_=admit_native_case_pet_out(page,poll)
  travel(page,poll,tick,'global66ab54',0x3ca4,'Arabia')
  pets=native(page,PET);assert len(pets)==1 and pets[0]['inCurrentArea'],pets
  # The Case's default place covers the vases (quirk): drag it by its real handle to the top right.
  case_before=native(page,CASE_STATE);case_after=case_before
  for _ in range(3):
   current=native(page,CASE_STATE);handle=native(page,POINT,centre(current['handle']))
   page.mouse.move(handle['x'],handle['y']);page.mouse.down();ticks(3)
   assert native(page,CASE_STATE)['held'],native(page,CASE_STATE)
   target=native(page,POINT,[1024-12-(current['rect'][2]-current['rect'][0]),12]);corner=native(page,POINT,current['rect'][:2])
   dx,dy=target['x']-corner['x'],target['y']-corner['y']
   for step in range(1,11):
    page.mouse.move(handle['x']+dx*step/10,handle['y']+dy*step/10);ticks(2)
   page.mouse.up();ticks(3);case_after=native(page,CASE_STATE);assert not case_after['holder'],case_after
   if not overlaps(case_after['rect'],VASES):break
  assert not overlaps(case_after['rect'],VASES),(case_before,case_after)
  first=native(page,INSTALL);assert first['controller'] and not first['controller']['active'],first
  print(json.dumps({'stage':'scarab-crunch-ready','runtime':args.runtime,'admission':admission,'case':case_after,'state':first}),flush=True)
  press=[110,440]
  # 4adb70 counts the pets in the Area: wait for exactly one (no visiting host) away from the press point.
  wait(lambda s:s['pets']==1 and s['pet']['inArea'] and not (s['pet']['rect'][0]<=press[0]<s['pet']['rect'][2] and s['pet']['rect'][1]<=press[1]<s['pet']['rect'][3]),'one pet away from the vase press')
  point=native(page,POINT,press);page.mouse.move(point['x'],point['y']);page.mouse.down();ticks(2);page.mouse.up()
  started=wait(lambda s:s['game'] is not None,'actual vase press starts the controller',max_ticks=60)
  assert started['controller']['type']==4 and started['controller']['active'],started
  assert started['areaLids']==[0,0,0,0],started
  print(json.dumps({'stage':'scarab-crunch-started','state':started}),flush=True)
  away=native(page,POINT,[1000,740]);page.mouse.move(away['x'],away['y'])
  # Like a player, aim the pointer just below a running scarab: it runs down into the pointer.
  # The page mapping is fixed, so it is read once; each pass reads only the live game state.
  m0=native(page,POINT,[0,0]);m1=native(page,POINT,[1000,700]);to_page=lambda x,y:(m0['x']+x*(m1['x']-m0['x'])/1000,m0['y']+y*(m1['y']-m0['y'])/700)
  chases=[];shot=False;aim=None;limit=time.monotonic()+600
  while time.monotonic()<limit:
   if errors:raise RuntimeError(chr(10).join(errors))
   s=native(page,READ)
   if s['game'] is None:break
   live=[x for x in s['game']['scarabs'] if x and x['active']]
   if live:
    r=live[0]['rect'];cx=(r[0]+r[2])//2
    if aim is None or r[1]>=aim[1] or abs(aim[0]-cx)>12:aim=(cx,r[3]+18);page.mouse.move(*to_page(*aim))
    if not chases or chases[-1]['caught']!=s['game']['caught']:chases.append({'tick':s['tick'],'rect':r,'aim':aim,'caught':s['game']['caught'],'misses':s['game']['misses']})
    if not shot and s['game']['caught']>=2:page.screenshot(path=f'local/mini-games/scarab-crunch-{args.runtime}-play.png');shot=True
   else:aim=None
   page.wait_for_timeout(10)
  complete=read();history=native(page,'(R,C,G)=>G.scarabObservation.history');retired=native(page,'(R,C,G)=>G.scarabObservation.retired()');prizes=native(page,'(R,C,G)=>G.scarabObservation.prizes')
  states=[r['game']['state'] for r in history if r['game']]
  assert complete['controller']['child']==0 and not complete['controller']['active'],complete
  assert len(retired)==23 and all(retired),retired
  won=6 in states;lost=7 in states;assert won!=lost,states
  prior=first['pet']['statistics'];after=complete['pet']['statistics']
  assert after['played']==prior['played']+1 and after['wins']==prior['wins']+int(won),(prior,after,states)
  ticks(4);assert read()['areaLids']==[1,1,1,1],read()
  prize=None
  # Two original prize lists spell "Yellow Flying Disc"; delivery now corrects that name
  # to the installed Yellow Flying Disk.toy. Check any other missing download separately.
  # Missing means not among the toys this game is served: the imported set also holds twelve earlier-game toys
  # that the original installation lacks, and a prize list that names one of them delivers it.
  missing=won and len(prizes)==1 and not any(f.name.lower()==prizes[0]['path'].split(chr(92))[-1].lower() for f in game_file('Resource/Toyz').iterdir())
  if missing:assert prizes[0]['token']==0,prizes
  if won and not missing:
   assert len(prizes)==1 and prizes[0]['token'] and prizes[0].get('admitted'),prizes
   prize=native(page,"(R,C,G,t)=>{const{manager:m,heap:h,world:w}=R.owners,a=m.actors.slice(0,m.actorCount).find(a=>a&&h.token(a)===t);return a?{token:t,module:a.execution.field0?.module?.container,film:!!a.execution.field3c24,inArea:h.token(a.execution.field3b64)===h.token(w.global66a820)}:null;}",prizes[0]['token'])
   assert prize and prize['film'] and prize['module'].lower()==('Toyz/'+prizes[0]['path'].split('\\')[-1]).lower(),(prizes,prize)
  else:assert not prizes,prizes
  result={'won':won,'prizeFileMissing':missing,'states':states,'chases':chases,'history':history,'complete':complete,'retiredOwners':len(retired),'prizes':prizes,'prizeActor':prize}
  print(json.dumps({'stage':'scarab-crunch-round-complete',**result}),flush=True)
  native(page,'(R,C,G)=>G.scarabObservation.restore()')
  page.screenshot(path=f'local/mini-games/scarab-crunch-{args.runtime}-complete.png')
  assert won or not args.require_win,{'noNativeWin':result}
  persistence=None
  if args.reload_outcome:
   expected=complete['pet']['statistics']
   save_petz(page);poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 1 pet in this browser\\.$/.test(e.textContent))")
   saved=native(page,READ_GAME_SAVED);assert saved['statistics']==expected,(saved,expected)
   persistence={'saved':saved}
   if won and not missing:
    module=prize['module'];before_outcome=native(page,PRIZE_STATE,module)
    assert len(before_outcome['prizes'])==1 and before_outcome['prizes'][0]['saveable'],before_outcome
    persistence['before']=before_outcome
   print(json.dumps({'stage':'scarab-crunch-outcome-saved',**persistence}),flush=True)
  closed=close(page,poll);assert not errors,errors
  if args.reload_outcome:
   if won and not missing:
    rows=reward_rows(page,prizes[0]['path'],prizes[0]['selector']);assert len(rows)==1 and rows[0]['id']==persistence['before']['prizes'][0]['id'],(rows,persistence)
    persistence['committedRows']=rows
   page.close();page,errors,_,tick=start(context,origin,args.runtime)
   page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
   fresh_saved=native(page,READ_GAME_SAVED);assert fresh_saved['statistics']==expected,(fresh_saved,expected)
   relaunched=native(page,AREA)
   if relaunched!='Arabia':
    if relaunched!='Family Room':travel(page,poll,tick,'global66aacc' if relaunched=='Adoption Center' else 'global66ab54',0x3c90 if relaunched=='Adoption Center' else 0x3ca4,'Family Room')
    travel(page,poll,tick,'global66ab54',0x3ca4,'Arabia')
   if won and not missing:
    fresh=native(page,PRIZE_STATE,module);assert len(fresh['prizes'])==1 and fresh['prizes'][0]['film'] and fresh['prizes'][0]['id']==persistence['before']['prizes'][0]['id'],(fresh,persistence)
    persistence['fresh']=fresh
   persistence.update(freshSaved=fresh_saved,relaunchedArea=relaunched)
   page.screenshot(path=f'local/mini-games/scarab-crunch-{args.runtime}-outcome-reloaded.png')
   persistence['freshClosed']=close(page,poll)
   print(json.dumps({'stage':'scarab-crunch-outcome-reloaded',**persistence}),flush=True)
  assert not errors,errors;assert before==hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
  print(json.dumps({'stage':'scarab-crunch-accepted','runtime':args.runtime,'won':won,'closed':closed,'persistence':persistence,'originalPetSha256':before}),flush=True)
 except Exception:
  if 'page' in locals():
   try:print(json.dumps({'stage':'scarab-crunch-failure','errors':errors,'snapshot':page.evaluate(SNAPSHOT)}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'scarab-crunch-failure-capture','error':str(capture)}),flush=True)
   try:print(json.dumps({'stage':'scarab-crunch-native-failure','observation':native(page,'(R,C,G)=>({history:G.scarabObservation?.history??null,failure:G.scarabObservation?.failure??null,prizes:G.scarabObservation?.prizes??null})')}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'scarab-crunch-native-capture-error','error':str(capture)}),flush=True)
   try:page.screenshot(path=f'local/mini-games/scarab-crunch-{args.runtime}-failure.png')
   except Exception:pass
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--bundle',type=Path,help='a prepared bundle folder; default: the shared bundle once it carries this packet')
 parser.add_argument('--require-win',action='store_true',help='Fail unless the cursor play reaches the native win and prize');parser.add_argument('--reload-outcome',action='store_true',help='Save, close and relaunch; verify statistics and any prize')
 parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[2]/'local'/'scarab-crunch',help='folder for the cat built for the run')
 args=parser.parse_args();args.bundle=args.bundle or served()[0];global CAT_FILE;CAT_FILE=built_cat(args.out)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=args.bundle)
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  origin=f'http://127.0.0.1:{server.server_port}'
  with urlopen(origin+'/api/native-application/manifest.json') as r:manifest=json.load(r)
  assert manifest==json.loads((args.bundle/'manifest.json').read_text(encoding='utf8'))
  print(json.dumps({'stage':'scarab-crunch-candidate','bundle':str(args.bundle),'manifestSha256':hashlib.sha256((args.bundle/'manifest.json').read_bytes()).hexdigest()}),flush=True)
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
