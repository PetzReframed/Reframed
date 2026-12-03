"""Public production URL browser check; no server ownership, test routes, or source injection."""
import argparse,hashlib,json,os,re,signal,subprocess,sys,time,traceback
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
from playwright.sync_api import sync_playwright, expect, TimeoutError as PlaywrightTimeoutError

def request_start(page, on_timeout=None, *, touch=False):
    """Activate the public Start control once; audio may unlock between observation and input."""
    button = page.locator('button[data-ui-control="toolbar.start"]')
    try:
        if touch:
            button.tap(timeout=5000)
        else:
            button.click(timeout=5000)
    except PlaywrightTimeoutError as error:
        state = page.evaluate('entryModule.applicationSession.snapshot()')
        if on_timeout is not None:
            on_timeout(state, error)
        if state.get('error') or state.get('phase') not in ('loading', 'initializing', 'playing'):
            raise
        return {'clicked': False, 'clickTimeout': str(error), 'progressedSnapshot': state}
    return {'clicked': True}
def wait_for_licence(panel):
    """The modal opens before its Markdown fetch completes; wait for rendered content."""
    panel.wait_for(state='visible')
    expect(panel).to_contain_text('Python 3.15', timeout=10000)


def close_licence(page):
    """Dismiss the public Licence modal before interacting with the game menu."""
    panel = page.locator('[data-licence=true]')
    if panel.count() and panel.is_visible():
        panel.get_by_role('button', name='OK', exact=True).click()
        panel.wait_for(state='detached')


# The game window's own File menu. A native dialog with a menu of its own (the Playscene Editor: Goto, Advanced, File)
# shows a second File beside it, as in the original, so menu bars inside a dialog are left out.
GAME_FILE_MENU = '[role=menubar]:not([role=dialog] *) [data-ui-control="menu.file"]:visible'


def request_close(page, activate=None):
    """Click (or caller-provided touch) File and Exit; never confirm or call runtime APIs."""
    action = activate if activate is not None else lambda control: control.click()
    action(page.locator(GAME_FILE_MENU))
    action(page.get_by_role('menuitem', name=re.compile(r'^Exit(?:\s|$)', re.I)))

def strict_close(c):
    assert c['state']=='closed',c
    for key in ['heap','stack','audio','watchers','windows','display','graphics','messages']:assert all(v==0 or v is False for v in c[key].values()),(key,c[key])
    assert c['mixers']==0 and c['input']['windows']==0 and not c['input']['captured'] and c['input']['disposed'],c


def pins():
    files=[Path(__file__)]
    return{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest()for p in files if p.is_file() and '__pycache__' not in p.parts}

def print_failure_diagnostics(out, result):
    """Print bounded failure evidence before the workflow deletes its local output."""
    print('Browser acceptance failed: '+json.dumps(result),flush=True)
    evidence={}
    try:
        path=out/'evidence.json'
        if path.stat().st_size>8*1024*1024:
            raise ValueError('evidence exceeds diagnostic read limit')
        evidence=json.loads(path.read_text(encoding='utf-8'))
        if not isinstance(evidence,dict):raise ValueError('evidence is not an object')
    except (OSError,ValueError) as exc:
        print('Cannot read browser evidence: '+str(exc)[:500],flush=True)
        evidence={}
    summary={key:evidence[key] for key in
             ('browser','browserChannel','runtime','failureStage','stage','error','startAction','failureSnapshot','failureSnapshotError')
             if key in evidence}
    for key in ('cleanupErrors','errors','badResponses'):
        if evidence.get(key):summary[key]=evidence[key][:5]
    print('Failure evidence: '+json.dumps(summary,ensure_ascii=True)[:6000],flush=True)
    trace=evidence.get('traceback')
    if trace:
        print('Original traceback (bounded):\n'+str(trace)[-6000:],flush=True)
    else:
        try:
            with (out/'run.log').open('rb') as log:
                log.seek(0,2);size=log.tell();log.seek(max(0,size-6000))
                tail=log.read(6000).decode('utf-8',errors='replace')
            print('Browser child log tail (bounded):\n'+tail,flush=True)
        except OSError as exc:
            print('Cannot read browser child log: '+str(exc)[:500],flush=True)


def failure_snapshot(page):
    """Read a small public-session snapshot with a short diagnostic deadline."""
    handle=page.wait_for_function("""() => {
        const session=globalThis.entryModule?.applicationSession;
        if (!session) return {unavailable: 'Application session is not loaded'};
        const state=session.snapshot(), app=state.application;
        return {phase:state.phase, error:state.error,
                application:app ? {state:app.state, tick:app.tick, error:app.error} : null};
    }""",timeout=2000)
    try:return handle.json_value()
    finally:handle.dispose()


def launch_browser(pw, browser='chromium', channel=None):
    """Keep Chromium channels available; Firefox uses Playwright's pinned browser."""
    if browser not in ('chromium','firefox'):
        raise ValueError('Unsupported browser: '+browser)
    if channel and browser!='chromium':
        raise ValueError('--browser-channel is available only for Chromium')
    return getattr(pw,browser).launch(headless=True,**({'channel':channel} if channel else {}))


def child(a):
    out=a.out;browser=context=page=pw=None;before=pins();(out/'pins-before.json').write_text(json.dumps(before,indent=2));e={'status':'running','runtime':a.runtime,'url':a.url,'browser':a.browser,'browserChannel':a.browser_channel or a.browser};cleanup=[];errors=[];bad=[];requests=[];responses=[]
    def record(stage,**values):e.update(values);e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2));print(stage,flush=True)
    def closed():
        close_licence(page)
        state=page.evaluate('entryModule.applicationSession.snapshot()')
        if state['phase']=='closed':strict_close(state['application']);return state['application']
        request_close(page);until=time.monotonic()+45
        while True:
            state=page.evaluate('entryModule.applicationSession.snapshot()')
            assert not state.get('error') and state['phase']!='failed',state
            if state['phase']=='closed':strict_close(state['application']);return state['application']
            assert time.monotonic()<until,'Public Close timed out'
            yes=page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True)
            if yes.count() and yes.is_visible():yes.click(timeout=5000)
            page.wait_for_timeout(100)
    try:
        pw=sync_playwright().start()
        browser=launch_browser(pw,a.browser,a.browser_channel);context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block');page=context.new_page();page.set_default_timeout(10000)
        page.on('pageerror',lambda error:errors.append(str(error)))
        def response(r):
            responses.append({'url':r.url,'status':r.status})
            path=r.url.split('?',1)[0]
            if r.status>=400 and ('/api/'in path or path.endswith(('.js','.wasm','.css','.json'))):bad.append({'url':r.url,'status':r.status})
        page.on('response',response);page.on('request',lambda r:requests.append(r.url))
        origin=a.url.rstrip('/')
        config=context.request.get(origin+'/api/runtime-config');e['configResponse']={'url':config.url,'status':config.status};assert config.status==200
        e['runtimeConfig']=config.json();build=e['runtimeConfig'].get('buildId');assert build and (not a.expected_build_id or build==a.expected_build_id)
        record('production-config-read',url=origin,buildId=build)
        record('page-startup')
        game_url=origin+'/petz/'+('?runtime=main' if a.runtime=='main' else '')
        page.goto(game_url,wait_until='domcontentloaded')
        assert page.url==game_url, page.url
        page.evaluate("async()=>{const entry=document.querySelector('script[type=module][src]');if(!entry)throw Error('Missing application entry');window.entryModule=await import(entry.src);}")
        until=time.monotonic()+120
        start_handled=False
        while True:
            state=page.evaluate('entryModule.applicationSession.snapshot()')
            assert not errors and not bad and not state.get('error') and state['phase']!='failed',(errors,bad,state)
            assert time.monotonic()<until,f"Game startup timed out (phase={state.get('phase')}, startAction={e.get('startAction')})"
            if state['phase']=='awaiting-audio' and not start_handled:
                e['startAction']=request_start(page)
                start_handled=True
            if state['phase']=='playing' and state['application']['tick']>=20:break
            page.wait_for_timeout(100)
        assert state['roomSet'] == e['runtimeConfig']['roomSet'], state
        worker=any(w.url.split('?',1)[0].endswith('/browser-native-application-worker.js')for w in page.workers)
        assert worker==(a.runtime=='worker') and page.evaluate('crossOriginIsolated')
        record('playing',initial=state,isolated=True,actualRuntime='worker'if worker else'main')
        record('ordinary-updates')
        start=state['application']['tick'];until=time.monotonic()+20
        while page.evaluate('entryModule.applicationSession.snapshot().application.tick')<start+60:
            assert time.monotonic()<until and not errors and not bad
            page.wait_for_timeout(100)
        record('licence-check')
        page.screenshot(path=str(out/'playing.png'))
        page.locator('[role=menubar] [data-ui-control="menu.help"]:visible').click()
        page.locator('[role=menubar] [data-ui-command="61311"]:visible').click()
        panel=page.locator('[data-licence=true]');wait_for_licence(panel)
        page.screenshot(path=str(out/'licence.png'));close_licence(page)
        record('before-close',errors=errors,badResponses=bad,testEndpointRequests=[u for u in requests if '/tests/'in u],requestCount=len(requests))
        record('closed',close=closed())
        assert not errors and not bad and not e['testEndpointRequests']
        e['status']='passed'
    except BaseException as exc:
        failure_stage=e.get('stage','browser-setup')
        record('failed',status='failed',failureStage=failure_stage,error=repr(exc),traceback=traceback.format_exc())
        if page and not page.is_closed():
            try:e['failureSnapshot']=failure_snapshot(page)
            except BaseException as other:e['failureSnapshotError']=str(other)[:2000]
            record('failed')
            try:page.screenshot(path=str(out/'failure.png'),timeout=2000)
            except BaseException as other:cleanup.append(str(other))
            try:e['failureClose']=closed()
            except BaseException as other:cleanup.append(str(other))
        raise
    finally:
        for obj in [context,browser]:
            if obj:
                try:obj.close()
                except BaseException as other:cleanup.append(str(other))
        if pw:
            try:pw.stop()
            except BaseException as other:cleanup.append(str(other))
        after=pins();(out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2))
        final_bad=bool(errors or bad or any('/tests/'in u for u in requests))
        if before!=after or cleanup or final_bad:
            e['status']='failed'
            e.setdefault('failureStage','cleanup')
            e.setdefault('error','Source pins changed, browser errors, failed requests or cleanup errors')
        record('cleanup',cleanupErrors=cleanup,errors=errors,badResponses=bad,requests=requests,responses=responses,testEndpointRequests=[u for u in requests if '/tests/'in u])
        if sys.exc_info()[0] is None:assert before==after and not cleanup and not final_bad


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['worker','main'],required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--url',required=True);p.add_argument('--expected-build-id');p.add_argument('--browser',choices=['chromium','firefox'],default='chromium');p.add_argument('--browser-channel');p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
    if a.browser_channel and a.browser!='chromium':p.error('--browser-channel is available only for Chromium')
    parsed=urlsplit(a.url)
    assert parsed.scheme in ['http','https'] and parsed.netloc and not parsed.username and not parsed.password and parsed.path in ['', '/'] and not parsed.query and not parsed.fragment,'URL must be an HTTP(S) origin without credentials/query' 
    if a.child:return child(a)
    a.out.mkdir(parents=True,exist_ok=False);started=time.monotonic();timed=False
    with(a.out/'run.log').open('w')as log:
        proc=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),'--runtime',a.runtime,'--out',str(a.out),'--url',a.url,'--browser',a.browser,*(['--expected-build-id',a.expected_build_id] if a.expected_build_id else []),*(['--browser-channel',a.browser_channel] if a.browser_channel else []),'--child'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),start_new_session=os.name!='nt');print(json.dumps({'pid':proc.pid}),flush=True)
        try:code=proc.wait(timeout=240)
        except subprocess.TimeoutExpired:
            timed=True
            if os.name=='nt':subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True)
            else:os.killpg(proc.pid,signal.SIGKILL)
            code=proc.wait(timeout=20)
    result={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-started};(a.out/'terminal.json').write_text(json.dumps(result,indent=2));print(json.dumps(result))
    if code or timed:print_failure_diagnostics(a.out,result)
    raise SystemExit(code or int(timed))
if __name__=='__main__':main()
