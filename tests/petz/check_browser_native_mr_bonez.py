"""Real page Mr Bonez press and pet placement through the Haunted Mansion's Simon game.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_mr_bonez --runtime worker [--require-win] [--reload-outcome]

Uses the isolated candidate from tests.petz.prepare_native_mr_bonez_candidate;
original saves and published assets remain unchanged. The player starts the
game by pressing Mr Bonez, watches the tiles light up, then picks the pet up
with the real mouse and carries it so its centre lies on each shown colour in
turn (the original 58e000 reads the one pet's +34 centre). Native RNG, the shown
sequence, entry, comparison, prize selection and statistics are never assigned.
"""
from tests.petz.native_manual_save import save_petz
import argparse,hashlib,json,threading,time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA,PET,built_cat, IS_CAT,SNAPSHOT,travel
from tests.petz.check_browser_native_wild_west_populated import close
from tests.petz.check_browser_native_kitchen_interaction import POINT,centre
from tests.petz.check_browser_native_prairie_dog import SCRUFF
from tests.petz.native_case_admission_browser import admit_native_case_pet_out
from tests.petz.native_application_context import native,application_worker
from tests.petz.prepare_native_mr_bonez_candidate import served
import struct
from tests.petz.check_browser_native_scarab_crunch import CASE_STATE,READ_GAME_SAVED,PRIZE_STATE,COMMITTED,overlaps
from tools.petz.assets.source import game_file

CAT_FILE=None  # the file of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out
BONEZ=[0x1c6,0x5a,0x235,0xac]  # Haunted Mansion RunClicks 10003440: CheckForMiniGameStart rectangle
# Tile hit RECTs (5898f0) and, per colour, a column inside it that crosses no other tile from y 250.
TILES=[[356,400,454,442],[590,645,766,745],[275,645,424,745],[60,500,172,560],[563,400,680,442],[836,500,980,560]]
COLUMNS=[405,730,310,116,620,908]
CORRIDOR=250
INSTALL="""async(R,C,G)=>{
 const{world:w,heap:h,manager:m}=R.owners,area=w.global66a820,old=w.dispatchWorldSpriteUpdateTask,oldLoad=w.loadNativeHostToyDownload;
 const{createNativeDownloadLoading}=await import('/petz/native-download-loading.js');
 const o=G.bonezObservation={history:[],owned:[],prizes:[],shown:[],entered:[],last:null,lit:[]};let loadDepth=0;
 const pets=()=>m.actors.slice(0,m.actorCount).filter(a=>a&&""" + IS_CAT + """(a));
 const rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const stats=s=>{const b=h.bytes(s.field4b64,0x5bc4c,8),d=new DataView(b.buffer,b.byteOffset,8);return{wins:d.getInt32(0,true),played:d.getInt32(4,true)};};
 const field=(s,n)=>s['field'+n.toString(16)];
 // Delegate the identical native download boundary, recording only the game's prize: the first download
 // inside 58e4b0 (state 6, +427c still clear) is the prize (a seed-pack prize later loads its own seeds).
 w.loadNativeHostToyDownload=function(...args){const game=area.field9d4?.field4,winning=loadDepth===0&&!o.prizes.length&&game&&game.execution.field3c6c===6&&!(game.execution.flag427c&255),request=winning?{path:String.fromCharCode(...args[1]).split('\\0')[0],selector:args[2]}:null;if(request)o.prizes.push(request);loadDepth++;try{const actor=oldLoad?oldLoad.apply(this,args):createNativeDownloadLoading(w,h).load(...args);if(request)request.token=actor?h.token(actor):0;return actor;}finally{loadDepth--;}};
 o.read=()=>{const controller=area.field9d4,game=controller?.field4,all=pets(),p=all[0],s=p?.execution;let active=null;
  for(const reward of o.prizes)if(reward.token&&!reward.admitted){const a=m.actors.slice(0,m.actorCount).find(a=>a&&h.token(a)===reward.token);if(a&&a.execution.field3c24&&h.token(a.execution.field3b64)===h.token(area))reward.admitted={module:a.execution.field0?.module?.container,rect:rect(a.execution),tick:R.snapshot().tick};}
  if(game){const g=game.execution,tiles=[0,1,2,3,4,5].map(i=>field(g,0x42a4+i*4));
   // What the player sees: a tile lighting up is the next shown colour of this round.
   const lit=tiles.map(t=>t?(t.execution.flag3c64&255):0);lit.forEach((on,i)=>{if(on&&!o.lit[i])o.shown.push({round:g.field4288,colour:i,tick:R.snapshot().tick});});o.lit=lit;
   active={token:h.token(game),state:g.field3c6c,round:g.field4288,shownCount:g.field4290,entered:g.field429c,lit,note:g.field42c0?{visible:g.field42c0.execution.flag3c60,index:g.field42c0.execution.field3c64}:null};
   if(!o.owned.length&&g.field42bc&&g.field4278)o.owned=[game,...tiles,g.field42c0,g.field42bc,g.field4278];}
  const sleeping=area.field21c?.execution.flag3c68??null;
  const row={tick:R.snapshot().tick,controller:controller?{active:controller.flag14,type:controller.field8,child:game?h.token(game):0}:null,game:active,pets:all.length,sleeping,
   pet:s?{rect:rect(s),statistics:stats(s),inArea:h.token(s.field3b64)===h.token(area),held:s.field3c38===w.global66a338}:null};
  const signature=JSON.stringify([row.controller,active?.state,active?.round,active?.entered,active?.lit,row.pet?.held]);if(signature!==o.last){o.history.push(row);o.last=signature;}return row;
 };
 w.dispatchWorldSpriteUpdateTask=function*(...args){const current=area.field9d4?.field4,relevant=current&&args[0]&&h.token(current)===h.token(args[0]);if(relevant)o.read();let result;try{result=yield*old.apply(this,args);}catch(error){const a=args[0],s=a?.execution,t=s?.field0;o.failure={root:t?.address??t?.rva,module:t?.module?.container,phase:args[2],stack:String(error.stack??error)};throw error;}if(relevant)o.read();return result;};
 o.restore=()=>{w.dispatchWorldSpriteUpdateTask=old;if(oldLoad===undefined)delete w.loadNativeHostToyDownload;else w.loadNativeHostToyDownload=oldLoad;};
 o.retired=()=>o.owned.map(a=>{try{h.bytes(a);return false;}catch(e){if(!/freed/.test(e.message))throw e;return true;}});
 return o.read();
}"""
READ='(R,C,G)=>G.bonezObservation.read()'
SAVED=READ_GAME_SAVED.replace('0x5bc64','0x5bc4c')
PRIZE=PRIZE_STATE.replace('0x5bc64','0x5bc4c')
COMMITTED_HAUNTED=COMMITTED.replace("Host Arabia's","Host Haunted Mansion's")
assert COMMITTED_HAUNTED.count("Host Haunted Mansion's")==2
def reward_rows(page,path,selector):
 stored=page.evaluate(COMMITTED_HAUNTED);count=struct.unpack('<i',bytes(stored['count'] or [0,0,0,0]))[0];raw=bytes(stored['rows'] or []);assert len(raw)==count*0x2b4,(count,len(raw))
 result=[]
 for i in range(count):
  row=raw[i*0x2b4:(i+1)*0x2b4];name=row[:0x104].split(b'\0')[0].decode('latin1');selected=struct.unpack_from('<I',row,0x208)[0]
  if name.replace('\\','/').lower().endswith(path.replace('\\','/').lower()) and selected==selector:result.append({'path':name,'selector':selected,'id':struct.unpack_from('<H',row,0x20c)[0]})
 return result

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
    notice=page.get_by_role('alertdialog').filter(has_text='Click on Mr. Bonez to play the mini-game.')
    if notice.count() and notice.is_visible():notice.get_by_role('button',name='OK',exact=True).click()
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError('Timed out waiting for '+expression)
  def ticks(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  # The Yellow fix (58ddc0 draws %6): what the page shows inside the Yellow tile while it is lit and while it is out
  # (state 2, pet clear of the tile). A picture is kept only when the reads before and after it agree, so the frame on
  # screen has drawn that state. Every helper reads, so a picture is taken whatever the player is doing.
  yellow={'lit':None,'out':None,'clip':None,'last':None}
  def yellow_picture(s):
   g=s['game'];key=('lit' if g['lit'][5] else 'out') if g and g['state']==2 and s['pet'] and not overlaps(s['pet']['rect'],TILES[5]) else None
   if key and yellow[key] is None and yellow['last']==key:
    if yellow['clip'] is None:a=native(page,POINT,TILES[5][:2]);b=native(page,POINT,TILES[5][2:]);yellow['clip']={'x':a['x'],'y':a['y'],'width':b['x']-a['x'],'height':b['y']-a['y']}
    picture=page.screenshot(clip=yellow['clip']);after=native(page,READ)['game']
    if after and after['state']==2 and bool(after['lit'][5])==(key=='lit'):
     yellow[key]=picture
     if key=='lit':page.screenshot(path=f'local/mini-game-mrbonez/mr-bonez-{args.runtime}-yellow-lit.png')
   yellow['last']=key
  def read():
   poll('()=>true');s=native(page,READ)
   if s['game']:yellow_picture(s)
   return s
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
  travel(page,poll,tick,'global66ab54',0x3ca4,'Haunted Mansion')
  pets=native(page,PET);assert len(pets)==1 and pets[0]['inCurrentArea'],pets
  # Keep the Case off Mr Bonez: drag it by its real handle to the top right when it covers him.
  case_after=native(page,CASE_STATE)
  for _ in range(3):
   if not overlaps(case_after['rect'],BONEZ):break
   handle=native(page,POINT,centre(case_after['handle']))
   page.mouse.move(handle['x'],handle['y']);page.mouse.down();ticks(3)
   assert native(page,CASE_STATE)['held'],native(page,CASE_STATE)
   target=native(page,POINT,[1024-12-(case_after['rect'][2]-case_after['rect'][0]),12]);corner=native(page,POINT,case_after['rect'][:2])
   dx,dy=target['x']-corner['x'],target['y']-corner['y']
   for step in range(1,11):
    page.mouse.move(handle['x']+dx*step/10,handle['y']+dy*step/10);ticks(2)
   page.mouse.up();ticks(3);case_after=native(page,CASE_STATE);assert not case_after['holder'],case_after
  assert not overlaps(case_after['rect'],BONEZ),case_after
  first=native(page,INSTALL);assert first['controller'] and not first['controller']['active'] and first['sleeping']==1,first
  print(json.dumps({'stage':'mr-bonez-ready','runtime':args.runtime,'admission':admission,'case':case_after,'state':first}),flush=True)
  press=centre(BONEZ)
  # 4adb70 counts the pets in the Area: wait for exactly one (no visiting host), on screen, away from the press point.
  wait(lambda s:s['pets']==1 and s['pet']['inArea'] and s['pet']['rect'][0]>=0 and s['pet']['rect'][2]<=1024 and not (s['pet']['rect'][0]<=press[0]<s['pet']['rect'][2] and s['pet']['rect'][1]<=press[1]<s['pet']['rect'][3]),'one visible pet away from Mr Bonez')
  point=native(page,POINT,press);page.mouse.move(point['x'],point['y']);page.mouse.down();ticks(2);page.mouse.up()
  started=wait(lambda s:s['game'] is not None,'actual Mr Bonez press starts the controller',max_ticks=60)
  assert started['controller']['type']==3 and started['controller']['active'],started
  print(json.dumps({'stage':'mr-bonez-started','state':started}),flush=True)
  away=native(page,POINT,[1000,60]);page.mouse.move(away['x'],away['y'])
  grab={'pointer':None,'offset':None}
  def pick_up():
   for attempt in range(60):
    point=native(page,SCRUFF)
    if point and not point.get('missing'):
     page.mouse.move(point['x'],point['y']);page.mouse.down(button='right');ticks(2)
     current=read()
     if current['pet'] and current['pet']['held']:
      mid=centre(current['pet']['rect']);grab['pointer']=point;grab['game']=mid;return current
     page.mouse.up(button='right')
    ticks(2)
   raise AssertionError({'grab':read()})
  # Move the held pet so its centre goes to (x, y), in a few straight pointer steps.
  def carry(x,y):
   for _ in range(4):
    current=read();assert current['pet']['held'],current
    mid=centre(current['pet']['rect']);a=native(page,POINT,mid);b=native(page,POINT,[x,y])
    pointer={'x':grab['pointer']['x']+b['x']-a['x'],'y':grab['pointer']['y']+b['y']-a['y']}
    page.mouse.move(pointer['x'],pointer['y'],steps=6);grab['pointer']=pointer;ticks(2)
    mid=centre(read()['pet']['rect'])
    if abs(mid[0]-x)<=6 and abs(mid[1]-y)<=6:return mid
   return centre(read()['pet']['rect'])
  def to_corridor():
   mid=centre(read()['pet']['rect']);carry(mid[0],CORRIDOR)
  # A pet left to walk can step onto a tile itself while the colours are entered (58e000 reads
  # wherever it is), so, like a careful player, lift it off the floor while Mr Bonez shows the colours.
  pick_up();to_corridor()
  entries=[];shot=False;limit=time.monotonic()+900
  while time.monotonic()<limit:
   if errors:raise RuntimeError(chr(10).join(errors))
   s=read()
   if s['game'] is None:break
   if s['game']['state']!=3:page.wait_for_timeout(20);continue
   round_=s['game']['round'];shown=[r['colour'] for r in native(page,'(R,C,G)=>G.bonezObservation.shown') if r['round']==round_]
   k=s['game']['entered']
   if k>=len(shown):page.wait_for_timeout(20);continue
   if not (s['pet'] and s['pet']['held']):pick_up();to_corridor()
   colour=shown[k];target=[COLUMNS[colour],(TILES[colour][1]+TILES[colour][3])//2]
   to_corridor();carry(COLUMNS[colour],CORRIDOR);placed=carry(*target)
   after=wait(lambda x:x['game'] is None or x['game']['state']!=3 or x['game']['entered']>k,'native entry of the shown colour',max_ticks=200)
   entries.append({'round':round_,'index':k,'colour':colour,'centre':placed,'tick':after['tick'],'state':after['game']['state'] if after['game'] else None})
   print(json.dumps({'stage':'mr-bonez-entry',**entries[-1]}),flush=True)
   if not shot and round_==1:page.screenshot(path=f'local/mini-game-mrbonez/mr-bonez-{args.runtime}-play.png');shot=True
   to_corridor()
  current=read()
  if current['pet'] and current['pet']['held']:page.mouse.up(button='right')
  wait(lambda x:x['game'] is None,'game complete',max_ticks=600)
  ticks(4);complete=read();history=native(page,'(R,C,G)=>G.bonezObservation.history');retired=native(page,'(R,C,G)=>G.bonezObservation.retired()');prizes=native(page,'(R,C,G)=>G.bonezObservation.prizes');shown=native(page,'(R,C,G)=>G.bonezObservation.shown')
  states=[r['game']['state'] for r in history if r['game']]
  assert complete['controller']['child']==0 and not complete['controller']['active'],complete
  assert len(retired)==10 and all(retired),retired
  assert complete['sleeping']==1,complete
  won=6 in states;lost=7 in states;assert won!=lost,states
  assert all(0<=r['colour']<6 for r in shown),shown
  yellow_rounds=sorted({r['round'] for r in shown if r['colour']==5});yellow_entries=[e for e in entries if e['colour']==5]
  # A round holding Yellow passes 58e390 (state 5) only if the pet stepped on Yellow there: entry must equal the
  # shown sequence. (The pet can step on it while being lifted to the corridor, so not every step is in entries.)
  for r in yellow_rounds:assert any(h['game'] and h['game']['round']==r and h['game']['state']==5 for h in history),(r,states,entries)
  if yellow_rounds:assert yellow['lit'] is not None and yellow['out'] is not None and yellow['lit']!=yellow['out'],'the lit Yellow tile was not drawn'
  assert yellow_rounds or not args.require_yellow,{'noYellowShown':shown}
  prior=first['pet']['statistics'];after=complete['pet']['statistics']
  assert after['played']==prior['played']+1 and after['wins']==prior['wins']+int(won),(prior,after,states)
  prize=None
  # Missing means not among the toys this game is served: the imported set also holds twelve earlier-game toys
  # that the original installation lacks, and a prize list that names one of them delivers it.
  missing=won and len(prizes)==1 and not any(f.name.lower()==prizes[0]['path'].split(chr(92))[-1].lower() for f in game_file('Resource/Toyz').iterdir())
  if missing:assert prizes[0]['token']==0,prizes
  if won and not missing:
   assert len(prizes)==1 and prizes[0]['token'] and prizes[0].get('admitted'),prizes
   prize=native(page,"(R,C,G,t)=>{const{manager:m,heap:h,world:w}=R.owners,a=m.actors.slice(0,m.actorCount).find(a=>a&&h.token(a)===t);return a?{token:t,module:a.execution.field0?.module?.container,film:!!a.execution.field3c24,inArea:h.token(a.execution.field3b64)===h.token(w.global66a820)}:null;}",prizes[0]['token'])
   assert prize and prize['film'] and prize['module'].lower()==('Toyz/'+prizes[0]['path'].split('\\')[-1]).lower(),(prizes,prize)
  else:assert not prizes,prizes
  result={'won':won,'prizeFileMissing':missing,'yellowRounds':yellow_rounds,'yellowEntries':yellow_entries,'states':states,'shown':shown,'entries':entries,'history':history,'complete':complete,'retiredOwners':len(retired),'prizes':prizes,'prizeActor':prize}
  print(json.dumps({'stage':'mr-bonez-round-complete',**result}),flush=True)
  native(page,'(R,C,G)=>G.bonezObservation.restore()')
  page.screenshot(path=f'local/mini-game-mrbonez/mr-bonez-{args.runtime}-complete.png')
  assert won or not args.require_win,{'noNativeWin':result}
  persistence=None
  if args.reload_outcome:
   expected=complete['pet']['statistics']
   save_petz(page);poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 1 pet in this browser\\.$/.test(e.textContent))")
   saved=native(page,SAVED);assert saved['statistics']==expected,(saved,expected)
   persistence={'saved':saved}
   if won and not missing:
    module=prize['module'];before_outcome=native(page,PRIZE,module)
    assert len(before_outcome['prizes'])==1 and before_outcome['prizes'][0]['saveable'],before_outcome
    persistence['before']=before_outcome
   print(json.dumps({'stage':'mr-bonez-outcome-saved',**persistence}),flush=True)
  closed=close(page,poll);assert not errors,errors
  if args.reload_outcome:
   if won and not missing:
    rows=reward_rows(page,prizes[0]['path'],prizes[0]['selector']);assert len(rows)==1 and rows[0]['id']==persistence['before']['prizes'][0]['id'],(rows,persistence)
    persistence['committedRows']=rows
   page.close();page,errors,_,tick=start(context,origin,args.runtime)
   page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
   fresh_saved=native(page,SAVED);assert fresh_saved['statistics']==expected,(fresh_saved,expected)
   relaunched=native(page,AREA)
   if relaunched!='Haunted Mansion':
    if relaunched!='Family Room':travel(page,poll,tick,'global66aacc' if relaunched=='Adoption Center' else 'global66ab54',0x3c90 if relaunched=='Adoption Center' else 0x3ca4,'Family Room')
    travel(page,poll,tick,'global66ab54',0x3ca4,'Haunted Mansion')
   if won and not missing:
    fresh=native(page,PRIZE,module);assert len(fresh['prizes'])==1 and fresh['prizes'][0]['film'] and fresh['prizes'][0]['id']==persistence['before']['prizes'][0]['id'],(fresh,persistence)
    persistence['fresh']=fresh
   persistence.update(freshSaved=fresh_saved,relaunchedArea=relaunched)
   page.screenshot(path=f'local/mini-game-mrbonez/mr-bonez-{args.runtime}-outcome-reloaded.png')
   persistence['freshClosed']=close(page,poll)
   print(json.dumps({'stage':'mr-bonez-outcome-reloaded',**persistence}),flush=True)
  assert not errors,errors;assert before==hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
  print(json.dumps({'stage':'mr-bonez-accepted','runtime':args.runtime,'won':won,'closed':closed,'persistence':persistence,'originalPetSha256':before}),flush=True)
 except Exception:
  if 'page' in locals():
   try:print(json.dumps({'stage':'mr-bonez-failure','errors':errors,'snapshot':page.evaluate(SNAPSHOT)}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'mr-bonez-failure-capture','error':str(capture)}),flush=True)
   try:print(json.dumps({'stage':'mr-bonez-native-failure','observation':native(page,'(R,C,G)=>({history:G.bonezObservation?.history??null,failure:G.bonezObservation?.failure??null,prizes:G.bonezObservation?.prizes??null,shown:G.bonezObservation?.shown??null})')}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'mr-bonez-native-capture-error','error':str(capture)}),flush=True)
   try:page.screenshot(path=f'local/mini-game-mrbonez/mr-bonez-{args.runtime}-failure.png')
   except Exception:pass
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--bundle',type=Path,help='a prepared bundle folder; default: the shared bundle once it carries this packet')
 parser.add_argument('--require-win',action='store_true',help='Fail unless the placement play reaches the native win and prize');parser.add_argument('--reload-outcome',action='store_true',help='Save, close and relaunch; verify statistics and any prize')
 parser.add_argument('--require-yellow',action='store_true',help='Fail unless the (time-seeded) game shows the Yellow tile at least once')
 parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[2]/'local'/'mr-bonez',help='folder for the cat built for the run')
 args=parser.parse_args();args.bundle=args.bundle or served()[0];global CAT_FILE;CAT_FILE=built_cat(args.out)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=args.bundle)
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  origin=f'http://127.0.0.1:{server.server_port}'
  with urlopen(origin+'/api/native-application/manifest.json') as r:manifest=json.load(r)
  assert manifest==json.loads((args.bundle/'manifest.json').read_text(encoding='utf8'))
  print(json.dumps({'stage':'mr-bonez-candidate','bundle':str(args.bundle),'manifestSha256':hashlib.sha256((args.bundle/'manifest.json').read_bytes()).hexdigest()}),flush=True)
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
