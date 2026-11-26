"""Real page Mr Knight press and button play through the Fantasy Castle's rock-paper-scissors game.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_mr_knight --runtime worker [--require-win] [--reload-outcome]

Uses the isolated candidate from tests.petz.prepare_native_mr_knight_candidate;
original saves and published assets remain unchanged. The player starts the
game by pressing the knight, then, each time the knight's hand loops, presses
one of the Rock, Paper and Scissors buttons with the real mouse (the original
58c830/58cb80/58cef0 RunClicks). The player cannot see the knight's choice and
plays Rock, Paper, Scissors in turn; a lost game is followed by another press
on the knight, as a player would. Native RNG, the knight's choices, the round
marks, the outcome, prize selection and statistics are never assigned.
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
from tests.petz.native_case_admission_browser import admit_native_case_pet_out
from tests.petz.native_application_context import native,application_worker
from tests.petz.prepare_native_mr_knight_candidate import served
import struct
from tests.petz.check_browser_native_scarab_crunch import CASE_STATE,READ_GAME_SAVED,PRIZE_STATE,COMMITTED,overlaps
from tools.petz.assets.source import game_file

CAT_FILE=None  # the file of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out
KNIGHT=[0x2fd,0x32,0x339,0x12c]  # Fantasy Castle RunClicks 10002bf0: CheckForMiniGameStart rectangle
BUTTONS=[97,80,271,146]  # Rock, Paper and Scissor strip bounds (RockBtnstill, PaperBtnstill, ScissorBtnstill)
NAMES={1:'rock',2:'paper',3:'scissors'}
GAMES=8
INSTALL="""async(R,C,G)=>{
 const{world:w,heap:h,manager:m}=R.owners,area=w.global66a820,old=w.dispatchWorldSpriteUpdateTask,oldLoad=w.loadNativeHostToyDownload;
 const{createNativeDownloadLoading}=await import('/petz/native-download-loading.js');
 const o=G.knightObservation={history:[],owned:[],games:[],prizes:[],last:null};let loadDepth=0;
 const pets=()=>m.actors.slice(0,m.actorCount).filter(a=>a&&""" + IS_CAT + """(a));
 const rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const stats=s=>{const b=h.bytes(s.field4b64,0x5bc54,8),d=new DataView(b.buffer,b.byteOffset,8);return{wins:d.getInt32(0,true),played:d.getInt32(4,true)};};
 const field=(s,n)=>s['field'+n.toString(16)];
 // Delegate the identical native download boundary, recording only the game's prize: the first download
 // inside 58f7f0 (state already 9, +427c still clear) is the prize (a seed-pack prize later loads its own seeds).
 w.loadNativeHostToyDownload=function(...args){const game=area.field9d4?.field4,winning=loadDepth===0&&!o.prizes.length&&game&&game.execution.field3c6c===9&&!(game.execution.flag427c&255),request=winning?{path:String.fromCharCode(...args[1]).split('\\0')[0],selector:args[2]}:null;if(request)o.prizes.push(request);loadDepth++;try{const actor=oldLoad?oldLoad.apply(this,args):createNativeDownloadLoading(w,h).load(...args);if(request)request.token=actor?h.token(actor):0;return actor;}finally{loadDepth--;}};
 o.read=()=>{const controller=area.field9d4,game=controller?.field4,all=pets(),p=all[0],s=p?.execution;let active=null;
  for(const reward of o.prizes)if(reward.token&&!reward.admitted){const a=m.actors.slice(0,m.actorCount).find(a=>a&&h.token(a)===reward.token);if(a&&a.execution.field3c24&&h.token(a.execution.field3b64)===h.token(area))reward.admitted={module:a.execution.field0?.module?.container,rect:rect(a.execution),tick:R.snapshot().tick};}
  if(game){const g=game.execution,shown=a=>a?(a.execution.flag3c64&255):null;
   // What the player sees: the knight's parts, the buttons and the round marks; the knight's choice only once revealed (state 4 on).
   active={token:h.token(game),state:g.field3c6c,chosen:g.flag42b4&255,player:g.field42c4,rounds:g.field42c8,playerWins:g.field42b8,knightWins:g.field42bc,revealed:g.field3c6c>=4&&g.field3c6c<=7?g.field42c0:null,
    buttons:{1:g.field42a8?rect(g.field42a8.execution):null,2:g.field42ac?rect(g.field42ac.execution):null,3:g.field42a4?rect(g.field42a4.execution):null},
    blue:[0,1,2].map(i=>shown(field(g,0x428c+i*4))),red:[0,1,2].map(i=>shown(field(g,0x4298+i*4))),arm:shown(g.field4280),head:shown(g.field4284)};
   if(o.ownedToken!==h.token(game)){if(g.field4298&&g.field4278){o.ownedToken=h.token(game);o.owned=[game,g.field4280,g.field4284,g.field4288,g.field42a4,g.field42a8,g.field42ac,g.field42b0,...[0,1,2].map(i=>field(g,0x428c+i*4)),...[0,1,2].map(i=>field(g,0x4298+i*4)),g.field4278];o.games.push(o.owned);}}}
  const armor=area.field21c?.execution;
  const row={tick:R.snapshot().tick,controller:controller?{active:controller.flag14,type:controller.field8,child:game?h.token(game):0}:null,game:active,pets:all.length,sleeping:armor?armor.flag3c60:null,
   pet:s?{rect:rect(s),statistics:stats(s),inArea:h.token(s.field3b64)===h.token(area)}:null};
  const signature=JSON.stringify([row.controller,active?.state,active?.chosen,active?.rounds,active?.blue,active?.red]);if(signature!==o.last){o.history.push(row);o.last=signature;}return row;
 };
 w.dispatchWorldSpriteUpdateTask=function*(...args){const current=area.field9d4?.field4,relevant=current&&args[0]&&h.token(current)===h.token(args[0]);if(relevant)o.read();let result;try{result=yield*old.apply(this,args);}catch(error){const a=args[0],s=a?.execution,t=s?.field0;o.failure={root:t?.address??t?.rva,module:t?.module?.container,phase:args[2],stack:String(error.stack??error)};throw error;}if(relevant)o.read();return result;};
 o.restore=()=>{w.dispatchWorldSpriteUpdateTask=old;if(oldLoad===undefined)delete w.loadNativeHostToyDownload;else w.loadNativeHostToyDownload=oldLoad;};
 o.retired=()=>o.games.flat().map(a=>{try{h.bytes(a);return false;}catch(e){if(!/freed/.test(e.message))throw e;return true;}});
 return o.read();
}"""
READ='(R,C,G)=>G.knightObservation.read()'
SAVED=READ_GAME_SAVED.replace('0x5bc64','0x5bc54')
PRIZE=PRIZE_STATE.replace('0x5bc64','0x5bc54')
COMMITTED_CASTLE=COMMITTED.replace("Host Arabia's","Host Fantasy Castle's")
assert COMMITTED_CASTLE.count("Host Fantasy Castle's")==2
def reward_rows(page,path,selector):
 stored=page.evaluate(COMMITTED_CASTLE);count=struct.unpack('<i',bytes(stored['count'] or [0,0,0,0]))[0];raw=bytes(stored['rows'] or []);assert len(raw)==count*0x2b4,(count,len(raw))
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
    notice=page.get_by_role('alertdialog').filter(has_text='Click on the Knight to play the mini-game.')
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
  def click(point):
   p=native(page,POINT,point);page.mouse.move(p['x'],p['y']);page.mouse.down();ticks(2);page.mouse.up()
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
  _,admission,_=admit_native_case_pet_out(page,poll)
  travel(page,poll,tick,'global66ab54',0x3ca4,'Fantasy Castle')
  pets=native(page,PET);assert len(pets)==1 and pets[0]['inCurrentArea'],pets
  # Keep the Case off the knight and the buttons: drag it by its real handle to the bottom right when it covers them.
  case_after=native(page,CASE_STATE)
  for _ in range(3):
   if not (overlaps(case_after['rect'],KNIGHT) or overlaps(case_after['rect'],BUTTONS)):break
   handle=native(page,POINT,centre(case_after['handle']))
   page.mouse.move(handle['x'],handle['y']);page.mouse.down();ticks(3)
   assert native(page,CASE_STATE)['held'],native(page,CASE_STATE)
   w,hgt=case_after['rect'][2]-case_after['rect'][0],case_after['rect'][3]-case_after['rect'][1]
   target=native(page,POINT,[1024-12-w,768-12-hgt]);corner=native(page,POINT,case_after['rect'][:2])
   dx,dy=target['x']-corner['x'],target['y']-corner['y']
   for step in range(1,11):
    page.mouse.move(handle['x']+dx*step/10,handle['y']+dy*step/10);ticks(2)
   page.mouse.up();ticks(3);case_after=native(page,CASE_STATE);assert not case_after['holder'],case_after
  assert not overlaps(case_after['rect'],KNIGHT) and not overlaps(case_after['rect'],BUTTONS),case_after
  first=native(page,INSTALL);assert first['controller'] and not first['controller']['active'] and first['sleeping']==1,first
  print(json.dumps({'stage':'mr-knight-ready','runtime':args.runtime,'admission':admission,'case':case_after,'state':first}),flush=True)
  press=centre(KNIGHT);games=[];shot=False;rotation=0
  while len(games)<GAMES:
   # 4adb70 counts the pets in the Area: wait for exactly one, on screen, away from the press point.
   wait(lambda s:s['game'] is None and s['pets']==1 and s['pet']['inArea'] and s['pet']['rect'][0]>=0 and s['pet']['rect'][2]<=1024 and not (s['pet']['rect'][0]<=press[0]<s['pet']['rect'][2] and s['pet']['rect'][1]<=press[1]<s['pet']['rect'][3]),'one visible pet away from the knight')
   click(press)
   # RunClicks 10002bf0 hides the sleeping knight on the next update while the game runs.
   started=wait(lambda s:s['game'] is not None and s['sleeping']==0,'actual knight press starts the controller',max_ticks=60)
   assert started['controller']['type']==7 and started['controller']['active'] and started['sleeping']==0,started
   print(json.dumps({'stage':'mr-knight-started','game':len(games)+1,'state':started}),flush=True)
   presses=[]
   while True:
    if errors:raise RuntimeError(chr(10).join(errors))
    s=read()
    if s['game'] is None:break
    g=s['game']
    if g['state']!=3 or g['chosen']:page.wait_for_timeout(20);continue
    # The hand loops: press a button the pet does not cover, Rock, Paper, Scissors in turn.
    order=[1+(rotation+i)%3 for i in range(3)];pet=s['pet']['rect'] if s['pet'] else [0,0,0,0]
    choice=next((c for c in order if not overlaps(g['buttons'][str(c)],pet)),order[0]);rotation+=1
    click(centre(g['buttons'][str(choice)]))
    after=wait(lambda x:x['game'] is None or x['game']['state']!=3 or x['game']['chosen'],'native choice from the button press',max_ticks=200)
    taken=after['game']['player'] if after['game'] else None
    presses.append({'choice':NAMES[choice],'taken':taken,'tick':after['tick']})
    if after['game'] and after['game']['chosen']:assert taken==choice,(choice,after)
    if not shot:page.screenshot(path=f'local/mini-game-mrknight/mr-knight-{args.runtime}-play.png');shot=True
   wait(lambda x:x['game'] is None,'game complete',max_ticks=600)
   history=native(page,'(R,C,G)=>G.knightObservation.history')
   rows=[r for r in history if r['game'] and r['game']['token']==started['game']['token']];states=[];[states.append(r['game']['state']) for r in rows if not states or states[-1]!=r['game']['state']]
   final=rows[-1]['game'];won=7 in states;lost=6 in states;assert won!=lost,states
   games.append({'won':won,'states':states,'presses':presses,'final':{k:final[k] for k in('playerWins','knightWins','rounds','blue','red')}})
   print(json.dumps({'stage':'mr-knight-game-complete','game':len(games),**games[-1]}),flush=True)
   if won:break
  ticks(4);complete=read();retired=native(page,'(R,C,G)=>G.knightObservation.retired()');prizes=native(page,'(R,C,G)=>G.knightObservation.prizes')
  assert complete['controller']['child']==0 and not complete['controller']['active'],complete
  assert len(retired)==15*len(games) and all(retired),retired  # the game, its 14 children and the prize smoke
  assert complete['sleeping']==1,complete
  won=games[-1]['won'];wins=sum(g['won'] for g in games)
  prior=first['pet']['statistics'];after=complete['pet']['statistics']
  assert after['played']==prior['played']+len(games) and after['wins']==prior['wins']+wins,(prior,after,games)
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
  result={'won':won,'games':games,'prizeFileMissing':missing,'complete':complete,'retiredOwners':len(retired),'prizes':prizes,'prizeActor':prize}
  print(json.dumps({'stage':'mr-knight-round-complete',**result}),flush=True)
  native(page,'(R,C,G)=>G.knightObservation.restore()')
  page.screenshot(path=f'local/mini-game-mrknight/mr-knight-{args.runtime}-complete.png')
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
   print(json.dumps({'stage':'mr-knight-outcome-saved',**persistence}),flush=True)
  closed=close(page,poll);assert not errors,errors
  if args.reload_outcome:
   if won and not missing:
    rows=reward_rows(page,prizes[0]['path'],prizes[0]['selector']);assert len(rows)==1 and rows[0]['id']==persistence['before']['prizes'][0]['id'],(rows,persistence)
    persistence['committedRows']=rows
   page.close();page,errors,_,tick=start(context,origin,args.runtime)
   page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
   fresh_saved=native(page,SAVED);assert fresh_saved['statistics']==expected,(fresh_saved,expected)
   relaunched=native(page,AREA)
   if relaunched!='Fantasy Castle':
    if relaunched!='Family Room':travel(page,poll,tick,'global66aacc' if relaunched=='Adoption Center' else 'global66ab54',0x3c90 if relaunched=='Adoption Center' else 0x3ca4,'Family Room')
    travel(page,poll,tick,'global66ab54',0x3ca4,'Fantasy Castle')
   if won and not missing:
    fresh=native(page,PRIZE,module);assert len(fresh['prizes'])==1 and fresh['prizes'][0]['film'] and fresh['prizes'][0]['id']==persistence['before']['prizes'][0]['id'],(fresh,persistence)
    persistence['fresh']=fresh
   persistence.update(freshSaved=fresh_saved,relaunchedArea=relaunched)
   page.screenshot(path=f'local/mini-game-mrknight/mr-knight-{args.runtime}-outcome-reloaded.png')
   persistence['freshClosed']=close(page,poll)
   print(json.dumps({'stage':'mr-knight-outcome-reloaded',**persistence}),flush=True)
  assert not errors,errors;assert before==hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
  print(json.dumps({'stage':'mr-knight-accepted','runtime':args.runtime,'won':won,'games':len(games),'closed':closed,'persistence':persistence,'originalPetSha256':before}),flush=True)
 except Exception:
  if 'page' in locals():
   try:print(json.dumps({'stage':'mr-knight-failure','errors':errors,'snapshot':page.evaluate(SNAPSHOT)}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'mr-knight-failure-capture','error':str(capture)}),flush=True)
   try:print(json.dumps({'stage':'mr-knight-native-failure','observation':native(page,'(R,C,G)=>({history:G.knightObservation?.history??null,failure:G.knightObservation?.failure??null,prizes:G.knightObservation?.prizes??null})')}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'mr-knight-native-capture-error','error':str(capture)}),flush=True)
   try:page.screenshot(path=f'local/mini-game-mrknight/mr-knight-{args.runtime}-failure.png')
   except Exception:pass
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--bundle',type=Path,help='a prepared bundle folder; default: the shared bundle once it carries this packet')
 parser.add_argument('--require-win',action='store_true',help='Fail unless a game reaches the native win and prize');parser.add_argument('--reload-outcome',action='store_true',help='Save, close and relaunch; verify statistics and any prize')
 parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[2]/'local'/'mr-knight',help='folder for the cat built for the run')
 args=parser.parse_args();args.bundle=args.bundle or served()[0];global CAT_FILE;CAT_FILE=built_cat(args.out)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=args.bundle)
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  origin=f'http://127.0.0.1:{server.server_port}'
  with urlopen(origin+'/api/native-application/manifest.json') as r:manifest=json.load(r)
  assert manifest==json.loads((args.bundle/'manifest.json').read_text(encoding='utf8'))
  print(json.dumps({'stage':'mr-knight-candidate','bundle':str(args.bundle),'manifestSha256':hashlib.sha256((args.bundle/'manifest.json').read_bytes()).hexdigest()}),flush=True)
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
