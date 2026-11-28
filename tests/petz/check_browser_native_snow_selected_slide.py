"""Two original readiness samples, with one public call only if initially ineligible, then one explicitly selected Snow slide."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,base64,hashlib,json,subprocess,threading,time,traceback,copy
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start,finish_page,close_context
from tests.petz.native_application_context import native,application_worker,answer_certificates
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.check_browser_native_active_pet_autosave import HEADS
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.built_pets import names, pet_files
from tests.petz.native_snow_selected_slide_source import sources,source_path
from tests.petz.native_snow_selected_slide_setup import SetupBranch,SetupIncomplete
from types import SimpleNamespace
from tests.petz.check_browser_native_options import open_general,DIALOG
from tests.petz.check_browser_native_back_yard_selected_hole import close_case
from tests.petz.native_natural_dog_workflow import admit_pair_member,Incomplete as AdmissionIncomplete

HERE=Path(__file__).resolve().parent
# Sessions in all when the selected slide is replaced by the pet's own RunAndSlide goal (see the end of this file).
ATTEMPTS=3
REPLACED='Selected episode ended: duplicate replaced'
OWNED={'fixture.mjs': 'native-snow-selected-slide-fixture.mjs', 'observer.mjs': 'native-snow-selected-slide-observer.mjs', 'tracking.mjs': 'native-snow-selected-slide-tracking.mjs', 'residency.mjs': 'native-snow-selected-slide-residency.mjs', 'call-setup.mjs': 'native-snow-selected-slide-call-setup.mjs', 'call-oracle.mjs': 'native-snow-selected-slide-call-oracle.mjs', 'settled-admission.mjs': 'native-snow-selected-slide-settled-admission.mjs', 'observer.test.mjs': 'native-snow-selected-slide-observer.test.mjs', 'tracking.test.mjs': 'native-snow-selected-slide-tracking.test.mjs', 'script.test.mjs': 'native-snow-selected-slide-script.test.mjs', 'launch-cue.test.mjs': 'native-snow-selected-slide-launch-cue.test.mjs', 'snapshot.test.mjs': 'native-snow-selected-slide-snapshot.test.mjs', 'residency.test.mjs': 'native-snow-selected-slide-residency.test.mjs', 'selected.test.mjs': 'native-snow-selected-slide-selected.test.mjs', 'call-setup.test.mjs': 'native-snow-selected-slide-call-setup.test.mjs', 'call-oracle.test.mjs': 'native-snow-selected-slide-call-oracle.test.mjs', 'composed-extra.txt': 'native-snow-selected-slide-composed-extra.txt', 'exit-extra.txt': 'native-snow-selected-slide-exit-extra.txt', 'lifecycle-extra.txt': 'native-snow-selected-slide-lifecycle-extra.txt', 'check.py': 'check_browser_native_snow_selected_slide.py', 'source.py': 'native_snow_selected_slide_source.py', 'setup_branch.py': 'native_snow_selected_slide_setup.py', 'test_setup_branch.py': 'test_native_snow_selected_slide_setup.py', 'test_generated.py': 'test_native_snow_selected_slide_generated.py', 'test_script_generated.py': 'test_native_snow_selected_slide_script_generated.py'}
READ="async(R,C,G,id)=>(await import('/__snow-slide/fixture.mjs')).setup(R,id)"
TRACE="async()=> (await import('/__snow-slide/fixture.mjs')).read()"
class Incomplete(Exception):pass


def assess(trace,start):
    assert not trace['error'] and not trace['overflow'] and not trace['nativeFault'],trace
    if trace.get('membership',{}).get('valid') is False:raise Incomplete('Unsupported resident ownership: '+str(trace['membership']))
    current=trace.get('current')
    assert current is not None,'Missing current snapshot without classified ownership rejection'
    if not current['inArea'] or current['inactive']:raise Incomplete('Unsupported resident ownership or inactive pet; no readmission')
    if current['tick']-start>600 or trace['armElapsedMs']>60000:raise Incomplete('Fixed600update/60second selected window ended without complete same-generation slide')
    return trace['completed']


def retain_trace(result,trace):
    previous=result.get('trace',{})
    if previous.get('current') is not None and not previous.get('error') and not previous.get('nativeFault') and not previous.get('overflow') and previous.get('membership',{}).get('valid') is not False:
        result['lastGood']=copy.deepcopy(previous)
    result['trace']=trace


def child(args):
    out=args.out;petfile=pet_files('maleDog')['maleDog']
    paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('tests').glob('*.py'),*ROOT.joinpath('server').rglob('*.py'),*(HERE/n for n in OWNED.values()),petfile,*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('web/content').rglob('*.json')]
    pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths}
    proof={'before':pins()};result={'status':'running','scope':__doc__};served={n:v.encode('utf8')for n,v in sources().items()}
    def served_helper(n):
        value=(HERE/OWNED[n]).read_text(encoding='utf8').replace("from '../../web/","from '/")
        for original_name,durable_name in OWNED.items():value=value.replace("'./"+durable_name+"'","'./"+original_name+"'")
        return value.encode('utf8')
    helpers={n:served_helper(n)for n in ['observer.mjs','tracking.mjs','fixture.mjs','residency.mjs','call-setup.mjs','settled-admission.mjs','call-oracle.mjs']}
    proof['helperServedSha256']={n:hashlib.sha256(b).hexdigest()for n,b in helpers.items()}
    proof['servedSha256']={n:hashlib.sha256(b).hexdigest()for n,b in served.items()}
    (out/'pins.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    for original_name,durable_name in OWNED.items(): (out/original_name).write_bytes((HERE/durable_name).read_bytes())
    (out/'served').mkdir()
    for n,b in {**served,**helpers}.items():(out/'served'/n).write_bytes(b)
    def save(stage,**values):result.update(stage=stage,**values);(out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8');print(stage,flush=True)
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':20})
    class Handler(base):
        def do_GET(self):
            path=self.path.split('?')[0]
            if path.startswith('/__snow-slide/') and path.rsplit('/',1)[-1] in ('fixture.mjs','observer.mjs','tracking.mjs','residency.mjs','call-setup.mjs','settled-admission.mjs','call-oracle.mjs'):
                self.send_data(200,helpers[path.rsplit('/',1)[-1]],'text/javascript; charset=utf-8');return
            # A patched module (native_snow_selected_slide_source.sources(), keyed by file name), at the path the page
            # imports it from: its folder below web/ (/petz/ or /shared/, source_path). Matched by the bare name only,
            # the patched modules were never served once the modules had moved into web/petz and web/shared, so no
            # observer hook ran.
            name=path.rsplit('/',1)[-1]
            if name in served and path=='/'+source_path(name).relative_to(ROOT/'web').as_posix():self.send_data(200,served[name],'text/javascript; charset=utf-8');return
            super().do_GET()
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright()as pw:
            browser=pw.chromium.launch(channel='msedge',headless=True)
            context=browser.new_context(viewport={'width':1200,'height':900});page=None;poll=None
            try:
                origin=f'http://127.0.0.1:{server.server_port}'
                save('starting');page,errors,poll,tick=activated_start(context,origin,args.runtime)
                result['observedRuntime']='worker' if application_worker(page) else 'main';assert result['observedRuntime']==args.runtime
                page.locator('input[type=file][accept=".pet"]').set_input_files(str(petfile));page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
                deadline=time.monotonic()+15
                while time.monotonic()<deadline:
                    result['importedHeads']=page.evaluate(HEADS)
                    if any(f['name']==(names()['maleDog']+'.pet') for f in result['importedHeads']):break
                    page.wait_for_timeout(50)
                else:raise AssertionError(('Imported '+names()['maleDog']+' was not durably committed'))
                assert len(result['importedHeads'])==1,result['importedHeads']
                imported=result['importedHeads'][0];assert imported['name']==(names()['maleDog']+'.pet') and imported['id']==hashlib.sha256(petfile.read_bytes()).hexdigest()
                assert base64.b64decode(imported['encoded'])==petfile.read_bytes(),('Imported durable bytes differ from original '+names()['maleDog'])
                save('imported-original')
                result['emptyClose']=close_game(page,poll);strict_close(result['emptyClose']);page.close();page=None;poll=None;page,errors,poll,tick=activated_start(context,origin,args.runtime)
                result['gameplayRuntime']='worker' if application_worker(page) else 'main';assert result['gameplayRuntime']==args.runtime
                # The built male dog (51) brought out at start-up earns the Happy Pet Certificate at once: answered first.
                result['startCertificates']=answer_certificates(page,2000)
                current=native(page,AREA)
                if current!='Snow Scene':travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Snow Scene')
                open_general(page);door=page.locator(DIALOG+' [data-native-control-id="1028"]')
                if door.get_attribute('aria-checked')!='true':door.click()
                page.locator(DIALOG).get_by_label('Close window',exact=True).click();page.locator(DIALOG).wait_for(state='detached')
                petid=3000
                admit_pair_member(page,poll,tick,petid,lambda row:save('public-admission',admission=row))
                wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
                read=lambda:native(page,READ,petid)
                def move(x,y,steps=1,ticks=0):
                    t=read()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps)
                    if ticks:wait(ticks)
                adapter=SimpleNamespace(page=page,poll=poll,tick=tick,wait=wait,move=move)
                result['caseCollapse']=close_case(adapter);before=read();k=before['case'];r=before['petRect'];width=k['rect'][2]-k['rect'][0]
                clear=lambda x:x+width<=r[0]-20 or x>=r[2]+20
                candidates=[x for x in (k['rect'][0],20,before['transform']['width']-width-20)if 0<=x and x+width<=before['transform']['width'] and clear(x)]
                if not candidates:raise Incomplete('No public Case parking position clears resident pet')
                park=candidates[0]
                if park!=k['rect'][0]:
                    h=k['handle'];move((h[0]+h[2])/2,(h[1]+h[3])/2);page.mouse.down()
                    try:
                        wait(3)
                        if not read()['case']['held']:raise Incomplete('Single public Case handle grab did not acquire Case')
                        move((h[0]+h[2])/2+park-k['rect'][0],(h[1]+h[3])/2,steps=20,ticks=4)
                    finally:page.mouse.up()
                    wait(8)
                before=read();save('public-setup',before=before)
                cr=before['case']['rect'];pr=before['petRect']
                if before['case']['held']:raise Incomplete('Case still held after single public setup')
                call=lambda name,arg=None:native(page,"async(R,C,G,arg)=>(await import('/__snow-slide/call-setup.mjs'))."+name+"(R,arg)",arg)
                call('installCall',petid);call_start=tick();call_began=time.monotonic()
                branch=SetupBranch(call_start)
                c=call('readCall');result['call']=c;save('setup-initial',callInitial=c)
                branch.sample(c,time.monotonic()-call_began)
                save('setup-branch',callingExercised=False,callingRequired=branch.call_required)
                if branch.call_required:
                    spot=call('point');move(spot['x'],spot['y'],ticks=2);precall=call('readCall');result['call']=precall;save('before-single-call',callPoint=spot,precall=precall)
                    branch.sample(precall,time.monotonic()-call_began)
                def call_pet():
                    # The public call: a double click on the chosen floor point, which must still be the cursor's
                    # empty focus. Returns the start of the call's window.
                    pre=call('readCall')
                    if pre['current']['focus']!=0 or pre['current']['held']:raise Incomplete('Chosen floor point is not actual empty cursor focus')
                    t=read()['transform'];branch.issue_call();save('call-issued',callingExercised=True,calls=list(branch.calls))
                    page.mouse.dblclick(t['left']+spot['x']*t['sx'],t['top']+spot['y']*t['sy'],delay=100)
                    return time.monotonic()
                if branch.call_required:call_began=call_pet()
                while True:
                    c=call('readCall');result['call']=c;save('setup-observing')
                    # A pet that has not answered within the call's window is called again, as a player would
                    # (MAX_CALLS in native_snow_selected_slide_setup.py); after the last window the setup stops incomplete.
                    if branch.call_again_due(c,time.monotonic()-call_began):call_began=call_pet();continue
                    if branch.sample(c,time.monotonic()-call_began):break
                    page.wait_for_timeout(50)
                call('removeCall');save('called-and-settled' if branch.call_required else 'already-settled-calling-not-exercised',setupDone=True,calls=list(branch.calls),setupDistinctReadySamples=branch.stable,setupElapsedUpdates=c['current']['tick']-call_start)
                installed=native(page,"async(R,C,G,id)=>(await import('/__snow-slide/fixture.mjs')).install(R,id)",petid);save('installed',installation=installed)
                result['selected']=native(page,"async()=> (await import('/__snow-slide/fixture.mjs')).selectOnce()");save('single-controlled-selection');start=installed['before']['tick'];began=time.monotonic();last_report=began;last_move=start;moving_image=False
                while True:
                    assert not errors,errors
                    session=page.evaluate('entryModule.applicationSession.snapshot()');assert not session.get('error'),session
                    trace=native(page,TRACE);retain_trace(result,trace);result['elapsedUpdates']=tick()-start;result['elapsedSeconds']=time.monotonic()-began
                    accepted=assess(trace,start)
                    current=trace['current']
                    if accepted:
                        page.screenshot(path=str(out/'slide-complete.png'));save('full slide accepted',status='passed',diagnosticComplete=trace['diagnosticComplete'],fullSlideCompleted=trace['fullSlideCompleted']);break
                    if not moving_image and any(r['kind']=='state'and r['completed']and r.get('output',{}).get('sliding')for r in trace['rows']):
                        page.screenshot(path=str(out/'sliding.png'));moving_image=True
                    selected=next((e for e in trace['episodes'] if e.get('source')=='controlled-selected'),None)
                    if selected and selected.get('outcome') and selected['outcome']!='terminal':raise Incomplete('Selected episode ended: '+selected['outcome'])
                    if time.monotonic()-last_report>=5:save('observing');last_report=time.monotonic()
                    page.wait_for_timeout(100)
            except (Incomplete,AdmissionIncomplete,SetupIncomplete) as error:
                save('incomplete',status='incomplete',reason=str(error));print(json.dumps({'stage':'incomplete','reason':str(error)}),flush=True)
                if page and not page.is_closed():
                    try:page.screenshot(path=str(out/'incomplete.png'))
                    except Exception as secondary:result['incompleteScreenshotError']=repr(secondary)

            except BaseException as error:
                save('failed',status='failed',error=repr(error),traceback=traceback.format_exc());print(json.dumps({'stage':'failed','error':repr(error)}),flush=True)
                if page:
                    try:page.screenshot(path=str(out/'failure.png'))
                    except Exception as secondary:result['screenshotError']=repr(secondary)
            finally:
                if (page is None or page.is_closed()) and context.pages:page=context.pages[-1]
                if page and not page.is_closed():
                    try:result['finalSession']=page.evaluate('()=>{const s=entryModule.applicationSession.snapshot();return {...s,error:s.error?.stack??String(s.error??"")};}')
                    except Exception as secondary:result['captureError']=repr(secondary);result['status']='failed'
                    try:native(page,"async()=>{(await import('/__snow-slide/call-setup.mjs')).removeCall();(await import('/__snow-slide/fixture.mjs')).remove();}")
                    except Exception as secondary:result['observerCleanupError']=repr(secondary);result['status']='failed'
                    if poll:
                        try:finish_page(page,poll,result,out)
                        except Exception as secondary:result['nativeCleanupError']=repr(secondary);result['status']='failed'
                    else:result['startupCleanupScope']='No initialized poll/native Close proof';result['status']='failed'
                close_context(context,result,out)
                try:browser.close()
                except Exception as secondary:result['browserCloseError']=repr(secondary);result['status']='failed'
    finally:
        server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v];(out/'pins.json').write_text(json.dumps(proof,indent=2));save('terminal')
    return 1 if proof['changed'] else 0 if result['status']=='passed' else 2 if result['status']=='incomplete' else 1

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
    if a.child:raise SystemExit(child(a))
    a.out.mkdir(parents=True,exist_ok=False);attempts=[]
    for attempt in range(1,ATTEMPTS+1):
        # Each attempt is a fresh page and session with its own evidence: the first in --out, later ones in
        # attempt-<n> inside it.
        folder=a.out if attempt==1 else a.out/f'attempt-{attempt}'
        folder.mkdir(exist_ok=True);began=time.monotonic();timed=False
        with(folder/'run.log').open('wb')as log:
            proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(folder),'--runtime',a.runtime],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
            (folder/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':420}))
            try:code=proc.wait(timeout=420)
            except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
        (folder/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}))
        # Why the child stopped, from its evidence: on the console, not only in run.log.
        try:evidence=json.loads((folder/'evidence.json').read_text(encoding='utf-8'))
        except (OSError,ValueError):evidence={}
        attempts.append({'attempt':attempt,'status':evidence.get('status'),'reason':evidence.get('reason'),'error':evidence.get('error'),'exitCode':code,'timedOut':timed})
        print(json.dumps(attempts[-1]),flush=True)
        # The Snow Scene's update notifies RunAndSlide's event 13 at random, a 3 in 100 draw once every 20 updates
        # (native-snow-scene-lifecycle.js). A pet that takes it while the selected slide runs adds the same goal again,
        # and AddGoal first removes the queued goal with the same ID and target (insertTask, native-goal-insertion.js),
        # as the original does. That attempt cannot show the selected slide to its end; it is repeated in a fresh
        # session, ATTEMPTS in all. Anything else ends the run.
        if not(code==2 and evidence.get('reason')==REPLACED and attempt<ATTEMPTS):break
    (a.out/'attempts.json').write_text(json.dumps(attempts,indent=2))
    raise SystemExit(code)
