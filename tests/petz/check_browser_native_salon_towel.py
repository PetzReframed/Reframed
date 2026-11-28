"""Production-page Salon Towel contact after real painting of the test male cat or the test male dog.

Public unlock enables Paint Can acquisition; no native actor, trait, position,
RNG, timer or color writes. Test-only source instrumentation records the reached
original Towel restore call without replacing it. Fixed input bounds, no rerolls.
"""
from tests.petz.native_manual_save import save_petz
from tests.petz.built_pets import names, pet_files
import argparse, hashlib, json, threading, time, subprocess, sys, traceback
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_paint import STATE as PAINT_STATE
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.built_pets import names, pet_files
from tests.petz.native_salon_pet_selection import ROSTER, observer_for_pet, verify_identity, selected_pet
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_family_mode_upgrade import close_game
STATE="async R=>{const base=await ("+PAINT_STATE+")(R);"+r"""
 const {world:w,heap:h,manager:m}=R.owners,actors=m.actors.slice(0,m.actorCount),pet=actors.find(a=>a&&(a.execution.field3694&65535)===PET_ID&&!(a.execution.field39a8&0x200));
 const towels=actors.filter(a=>a?.execution.field0?.module?.container==='Toyz/Towel.toy').map(a=>{const s=a.execution;return{id:s.field3694&65535,token:h.token(a),rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,inArea:s.field3b64===w.global66a820,group:s.field3c24?.field10?String.fromCharCode(...s.field3c24.field10).split('\0')[0]:null};});
 const n=pet?.execution.field3080,x=n?.field184;
 return{...base,towels,restore:n?{colors:Array.from(x.fieldd7d4).slice(0,512),baseline:Array.from(x.fielddfd4).slice(0,512),painted:Array.from(n.field78e9).slice(0,512),indices:Array.from(n.field7aec).slice(0,15),coat:x.field35c0,baselineCoat:x.field35c4}:null,trace:globalThis.__towelTrace??[]};}"""


CONTACT_STATE=STATE.replace('return{...base,towels,','return{...base,towels,identity:pet?{id:pet.execution.field3694&65535,token:h.token(pet),module:pet.execution.field0.module.container}:null,')

def observer_source():
 source=(ROOT/'web/petz/native-salon-toys.js').read_text(encoding='utf-8')
 needle="if(index!==count){if(world.restoreNativeTowelPetColor===undefined)createNativePetColorRestore(world).restore(index);else call('restoreNativeTowelPetColor',index);}"
 assert source.count(needle)==1
 # Logs existing branches and candidate storage, plus a read-only Shell tick;
 # adds no scene query and forwards the original restore body unchanged.
 before="globalThis.__towelTrace??=[];globalThis.__towelTrace.push({stage:'before',tick:world.getShlGlobals().field368,index,targetId:target.execution.field3694&65535,towelId:s.field3694&65535});"
 after="globalThis.__towelTrace.push({stage:'after',tick:world.getShlGlobals().field368,index,targetId:target.execution.field3694&65535,towelId:s.field3694&65535});"
 return source.replace(needle,needle.replace('{if(world.', '{'+before+'if(world.').replace("',index);}","',index);"+after+"}")).encode('utf-8')


def restored(row):
 assert len(row['colors'])==len(row['baseline'])==len(row['painted'])==512,row
 assert row['colors']==row['baseline'] and row['painted']==[0]*512 and row['indices']==[-1]*15 and row['coat']==row['baselineCoat'],row


def run(browser,origin,runtime,out,role='maleCat'):
 pet_name=names()[role]
 context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block');result={'runtime':runtime,'status':'running','scope':__doc__}
 def save(stage,**values):
  result.update(stage=stage,**values);(out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8');print(json.dumps({'stage':stage,**values},default=str),flush=True)
 try:
  save('starting-page')
  page,errors,poll,tick=start(context,origin,runtime)
  save('page-playing')
  assert ('worker' if application_worker(page) else 'main')==runtime
  pet_id=None  # the pet's ID, read from the roster before any pet workflow
  state=lambda:native(page,observer_for_pet(CONTACT_STATE,pet_id))
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=120)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def toy(kind='paintcan',ident=None):
   rows=[r for r in state()['toys']if r['kind']==kind and(ident is None or r['id']==ident)];assert len(rows)==1,{'kind':kind,'id':ident,'state':state()};return rows[0]
  def pickup(kind='paintcan',ident=None):
   l,t,r,b=toy(kind,ident)['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy(kind,ident)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy(kind,ident)})
  def acquire(filename,x,y):
   row=native(page,CASE_ROW,filename)
   for _ in range(4):
    if row:break
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5);desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   assert row,{'case':native(page,NAV,filename)}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert toy()['held'];drop(x,y);wait(25)
  def swatch(color=None):
   l,t,r,b=toy()['rect'];move((l+r)/2,(t+b)/2);page.mouse.down(button='right')
   popup=page.locator('[data-native-track-popup]')
   try:popup.wait_for(state='visible',timeout=30000)
   finally:page.mouse.up(button='right')
   assert popup.locator('[data-paint-color]').count()==14
   if color is None:page.mouse.click(15,15)
   else:popup.locator('[data-command-id="'+str(100+color)+'"]').click()
   popup.wait_for(state='detached');wait(5)
   if color is not None:assert toy()['color']==color,state()
  # Original imported pet bytes enter only through the ordinary page import.
  source=pet_files(role)[role];before_source=hashlib.sha256(source.read_bytes()).hexdigest()
  page.locator('input[type=file]').set_input_files({'name':pet_name+'.pet','mimeType':'application/octet-stream','buffer':source.read_bytes()})
  page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000);save('import-complete')
  result['emptyClosed']=close_game(page,poll);save('empty-runtime-closed');page.close()
  save('starting-page')
  page,errors,poll,tick=start(context,origin,runtime)
  save('page-playing')
  current=native(page,AREA)
  if current!='Family Room':travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  select_toys_tab(panel)
  save('toys-tab-selected')
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  save('acquiring-paint-can')
  acquire('Paint Can.toy',650,440)
  save('paint-can-acquired')
  assert toy('paintbrush')['parent']==toy()['host'],state()
  swatch(5)
  pet_id=native(page,ROSTER,pet_name)['id']
  admit_native_case_pet(page,poll,pet_id);wait(20)
  verify_identity(state()['identity'],selected_pet(role),pet_id)
  save('pet-admitted',identity=state()['identity'])
  baseline=state()['restore'];assert baseline is not None
  brush=toy('paintbrush');pickup('paintbrush',brush['id']);move(400,400);wait(8)
  began=tick();painted=False
  for i in range(40):
   pet=state()['pet'];l,t,r,b=pet['rect'];fx,fy=[(.5,.5),(.35,.45),(.65,.45),(.5,.3),(.4,.65)][i%5]
   move(l+(r-l)*fx+18,t+(b-t)*fy+10);wait(5)
   now=state()
   if now['restore']['colors']!=baseline['colors'] and any(now['restore']['painted']):painted=True;break
  save('paint-contact',baseline=baseline,painted=now,startTick=began,endTick=tick())
  assert painted,'Fixed40-contact painting budget incomplete'
  drop(520,440);wait(10)
  travel(page,poll,tick,'global66ab54',0x3ca4,'Salon');wait(25)
  def towel():
   rows=state()['towels'];assert len(rows)==1,rows;return rows[0]
  original=towel();assert original['inArea']
  save('salon-towel-ready',originalTowel=original)
  park_case(page,move,wait,towel,save)
  for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
   l,t,r,b=towel()['rect'];point=[l+(r-l)*fx,t+(b-t)*fy];move(*point);page.mouse.down();wait(3)
   result.setdefault('towelPickupAttempts',[]).append({'point':point,'after':towel()});save('towel-pickup-attempt')
   if towel()['held']:break
   page.mouse.up();wait(3)
  assert towel()['held'],'Bounded actual Towel pickup incomplete'
  contact_start=tick();deadline=time.monotonic()+90;contact=False
  for attempt in range(40):
   if time.monotonic()>deadline or tick()-contact_start>600:break
   current=state();pet=current['pet'];l,t,r,b=pet['rect'];move((l+r)/2,(t+b)/2);wait(5)
   current=state()
   if any(r['stage']=='after' and r['targetId']==pet_id and r['towelId']==original['id'] for r in current['trace']):contact=True;break
  save('towel-contact',originalTowel=original,startTick=contact_start,endTick=tick(),state=current)
  assert contact,'Fixed Towel contact budget incomplete'
  restored(current['restore']);assert current['restore']['baseline']==baseline['baseline']
  drop(700,500);wait(5);page.screenshot(path=str(out/'restored-color.png'))
  save_petz(page)
  poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>e.textContent==='Saved 1 pet in this browser.')",timeout=120)
  saved=state();restored(saved['restore']);save('saved',state=saved)
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  poll("()=>entryModule.applicationSession.snapshot().phase==='playing'",timeout=180);wait(20)
  current=native(page,AREA)
  if current!='Family Room':travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Family Room')
  pet_id=native(page,ROSTER,pet_name)['id']
  admit_native_case_pet(page,poll,pet_id);wait(10)
  verify_identity(state()['identity'],selected_pet(role),pet_id)
  reloaded=state();save('reloaded',state=reloaded)
  restored(reloaded['restore']);assert reloaded['restore']==saved['restore'],(saved['restore'],reloaded['restore'])
  assert not reloaded['trace'],'New runtime must not retain Towel observer history'
  closed=close_game(page,poll);assert not errors,errors
  assert hashlib.sha256(source.read_bytes()).hexdigest()==before_source
  save('accepted',status='passed',closed=closed)
 except Exception as error:
  diagnostics={}
  if 'page' in locals():
   try:
    diagnostics['snapshot']=page.evaluate(SNAPSHOT);diagnostics['state']=state();page.screenshot(path=str(out/'failure.png'))
   except Exception as observation_error:diagnostics['observationError']=str(observation_error)
  save('failed',status='failed',error=str(error),diagnostics=diagnostics);raise
 finally:
  try:
   if 'page' in locals() and not page.is_closed():
    finish_page(page,poll,result,out)
  finally:close_context(context,result,out)


CASE='R=>{const{world:w,heap:h}=R.owners,a=w.global66ab54,s=a.execution;return{rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,handle:Array.from(new Int32Array(h.bytes(a,0x3bb0,16).slice().buffer))};}'

def select_toys_tab(panel):
    tab = panel.get_by_role('tab', name='Toys', exact=True)
    tab.click()
    assert tab.get_attribute('aria-selected') == 'true'
    assert panel.get_by_role('button', name='Unlock supported toys', exact=True).is_visible()

def parking_x(case, towel, width=1024):
    size = case[2]-case[0]
    assert size>0 and towel[2]>towel[0], (case,towel)
    def clear(x): return 0<=x and x+size<=width and (x+size<=towel[0]-20 or x>=towel[2]+20)
    for x in (case[0],20,width-size-20):
        if clear(x): return x
    raise AssertionError('No single on-screen Case park clears full Towel width')

def park_case(page, move, wait, towel, save):
    from tests.petz.native_application_context import native
    before = native(page,CASE)
    original = towel()
    target = parking_x(before['rect'],original['rect'])
    save('case-parking-planned',caseParking={'before':before,'towel':original,'targetX':target})
    if target != before['rect'][0]:
        h=before['handle']; x=(h[0]+h[2])/2; y=(h[1]+h[3])/2
        move(x,y); page.mouse.down()
        try:
            wait(3)
            assert native(page,CASE)['held'], 'Single public Case handle pickup failed'
            move(x+target-before['rect'][0],y,20)
        finally: page.mouse.up()
        wait(4)
    after = native(page,CASE); current=towel()
    save('case-parking-complete',caseParking={'before':before,'after':after,'towelBefore':original,'towelAfter':current,'targetX':target})
    assert not after['held']
    assert parking_x(after['rect'],current['rect'])==after['rect'][0], 'Actual Case still overlaps Towel pickup region'

def activate_if_waiting(page, state):
    if state.get('phase') == 'awaiting-audio':
        page.get_by_role('button', name='Start game', exact=True).click()
        return True
    return False

def activated_start(context, origin, runtime):
    from tests.petz.check_browser_native_options import SNAPSHOT
    page = context.new_page()
    errors = []
    console = []
    page.on('pageerror', lambda error: errors.append(getattr(error, 'stack', None) or str(error)))
    page.on('console', lambda message: console.append(message.text) if message.type == 'error' else None)
    page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    # app.js publishes its session only after its own awaited loads: until then it is null, and it stays null when
    # the bootstrap failed (app.js then leaves its status line as an alert and logs the error).
    session_or_failure = "()=>entryModule.applicationSession?.snapshot()??(document.getElementById('bootstrap-status')?.getAttribute('role')==='alert'?{bootstrap:document.getElementById('bootstrap-status').textContent}:null)"
    def poll(expression, arg=None, timeout=240):
        deadline = time.monotonic() + timeout
        attempted = False
        while time.monotonic() < deadline:
            session = page.evaluate(session_or_failure)
            if session is None: page.wait_for_timeout(50); continue
            if 'bootstrap' in session: raise RuntimeError('The page did not start: ' + session['bootstrap'] + '\n' + '\n'.join(console))
            if session.get('error') or errors: raise RuntimeError(session.get('error') or '\n'.join(errors))
            if session.get('phase') == 'awaiting-audio':
                if not attempted: activate_if_waiting(page, session); attempted = True
            else:
                attempted = False
                if page.evaluate(expression, arg): return
            page.wait_for_timeout(50)
        raise AssertionError('Timed out waiting for ' + expression)
    tick = lambda: page.evaluate(SNAPSHOT)['tick']
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    return page, errors, poll, tick

def finish_page(page, poll, result, out):
    from tests.petz.check_browser_native_family_mode_upgrade import close_game
    from tests.petz.check_browser_native_pig_environment import strict_close
    errors = []
    for button in ('left', 'right'):
        try: page.mouse.up(button=button)
        except Exception as error: errors.append({'mouse': button, 'error': repr(error)})
    try:
        closed = close_game(page, poll)
        strict_close(closed)
        result['finalClosed'] = closed
    except Exception as error:
        errors.append({'close': repr(error)})
    if errors:
        result['cleanupErrors'] = errors
        result['status'] = 'failed'
    (out / 'evidence.json').write_text(json.dumps(result, indent=2, default=str), encoding='utf-8')

def close_context(context, result, out):
    try: context.close()
    except Exception as error:
        result['contextCloseError'] = repr(error)
        result['status'] = 'failed'
        (out / 'evidence.json').write_text(json.dumps(result, indent=2, default=str), encoding='utf-8')

start=activated_start

def pins(pet_file):
    """Hashes of the sources and of the pet file (the built pet's), which a run must leave unchanged."""
    paths = [*ROOT.joinpath('web').rglob('*.js'), *ROOT.joinpath('server').rglob('*.py'),
             *ROOT.joinpath('tests').glob('*.py'), Path(__file__),
             ROOT / 'web/content/ui-en.json']
    paths.append(Path(pet_file))
    return {str(p.resolve()): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(set(paths))}

def child(args):
    source = Path(__file__).read_bytes()
    out = args.out
    proof = {'before': pins(pet_files(args.pet)[args.pet]), 'checkerSha256': hashlib.sha256(source).hexdigest()}
    (out / 'checker.py').write_bytes(source)
    observed = observer_source()
    proof['servedObserverSha256'] = hashlib.sha256(observed).hexdigest()
    (out / 'provenance.json').write_text(json.dumps(proof, indent=2), encoding='utf-8')
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def do_GET(self):
            if self.path.split('?')[0] == '/petz/native-salon-toys.js':
                self.send_response(200)
                self.send_header('Content-Type', 'text/javascript; charset=utf-8')
                self.send_header('Cache-Control', 'no-store')
                self.send_header('Content-Length', str(len(observed)))
                self.end_headers(); self.wfile.write(observed); return
            super().do_GET()
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    failed = False
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, args.pet)
            finally:
                primary = sys.exc_info()[0] is not None
                try: browser.close()
                except Exception as error:
                    (out / 'browser-close-error.txt').write_text(repr(error), encoding='utf-8')
                    if not primary: raise
    except BaseException:
        failed = True
        (out / 'primary-error.txt').write_text(traceback.format_exc(), encoding='utf-8')
    finally:
        server.shutdown(); server.server_close()
        proof['after'] = pins(pet_files(args.pet)[args.pet])
        proof['changedSource'] = [k for k,v in proof['before'].items() if proof['after'].get(k) != v]
        (out / 'provenance.json').write_text(json.dumps(proof, indent=2), encoding='utf-8')
    evidence = json.loads((out / 'evidence.json').read_text(encoding='utf-8')) if (out / 'evidence.json').exists() else {}
    return 0 if not failed and not proof['changedSource'] and evidence.get('status') == 'passed' and evidence.get('finalClosed') else 1

def parser():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--runtime',choices=['main','worker'],default='worker')
    p.add_argument('--pet',choices=['maleCat','maleDog'],default='maleCat',help='the role of the pet built for the run')
    p.add_argument('--evidence-prefix','--out',dest='out',type=Path,required=True)
    p.add_argument('--child',action='store_true')
    return p

def main():
    args=parser().parse_args();args.out=args.out.resolve()
    if args.child:return child(args)
    args.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
    with(args.out/'run.log').open('wb')as log:
        process=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(args.out),'--runtime',args.runtime,'--pet',args.pet],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
        (args.out/'process.json').write_text(json.dumps({'pid':process.pid,'watchdogSeconds':600}))
        try:code=process.wait(timeout=600)
        except subprocess.TimeoutExpired:
            timed=True;subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],capture_output=True);code=process.wait(timeout=30)
    (args.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}))
    return code

if __name__=='__main__':raise SystemExit(main())
