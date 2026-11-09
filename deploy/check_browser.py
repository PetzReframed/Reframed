"""Public production URL browser check; no server ownership, test routes, or source injection."""
import argparse,hashlib,json,os,re,signal,subprocess,sys,time,traceback
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeoutError

def request_start(page, on_timeout=None):
    """Use public Start once; accept a click timeout only after proven startup progress."""
    try:
        page.get_by_role('button', name='Start game', exact=True).click()
    except PlaywrightTimeoutError as error:
        state = page.evaluate('entryModule.applicationSession.snapshot()')
        if on_timeout is not None:
            on_timeout(state, error)
        if state.get('error') or state.get('phase') not in ('loading', 'initializing', 'playing'):
            raise
        return {'clicked': False, 'clickTimeout': str(error), 'progressedSnapshot': state}
    return {'clicked': True}
def request_close(page, activate=None):
    """Click (or caller-provided touch) File and Exit; never confirm or call runtime APIs."""
    action = activate if activate is not None else lambda control: control.click()
    action(page.locator('[role=menubar] [data-ui-control="menu.file"]:visible'))
    action(page.get_by_role('menuitem', name=re.compile(r'^Exit(?:\s|$)', re.I)))

def strict_close(c):
    assert c['state']=='closed',c
    for key in ['heap','stack','audio','watchers','windows','display','graphics','messages']:assert all(v==0 or v is False for v in c[key].values()),(key,c[key])
    assert c['mixers']==0 and c['input']['windows']==0 and not c['input']['captured'] and c['input']['disposed'],c


def pins():
    files=[Path(__file__)]
    return{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest()for p in files if p.is_file() and '__pycache__' not in p.parts}

def child(a):
    out=a.out;browser=context=page=pw=None;before=pins();(out/'pins-before.json').write_text(json.dumps(before,indent=2));e={'status':'running','runtime':a.runtime,'url':a.url,'browserChannel':a.browser_channel or 'chromium'};cleanup=[];errors=[];bad=[];requests=[];responses=[]
    def record(stage,**values):e.update(values);e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2));print(stage,flush=True)
    def closed():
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
        browser=pw.chromium.launch(headless=True,**({'channel':a.browser_channel} if a.browser_channel else {}));context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block');page=context.new_page();page.set_default_timeout(10000)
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
        page.goto(origin+('/?runtime=main'if a.runtime=='main'else'/'),wait_until='domcontentloaded')
        page.evaluate("async()=>{const entry=document.querySelector('script[type=module][src]');if(!entry)throw Error('Missing application entry');window.entryModule=await import(entry.src);}")
        until=time.monotonic()+120
        start_handled=False
        while True:
            state=page.evaluate('entryModule.applicationSession.snapshot()')
            assert not errors and not bad and not state.get('error') and state['phase']!='failed',(errors,bad,state)
            assert time.monotonic()<until,'Game startup timed out'
            if state['phase']=='awaiting-audio' and not start_handled:
                e['startAction']=request_start(page)
                start_handled=True
            if state['phase']=='playing' and state['application']['tick']>=20:break
            page.wait_for_timeout(100)
        worker=any(w.url.split('?',1)[0].endswith('/browser-native-application-worker.js')for w in page.workers)
        assert worker==(a.runtime=='worker') and page.evaluate('crossOriginIsolated')
        record('playing',initial=state,isolated=True,actualRuntime='worker'if worker else'main')
        start=state['application']['tick'];until=time.monotonic()+20
        while page.evaluate('entryModule.applicationSession.snapshot().application.tick')<start+60:
            assert time.monotonic()<until and not errors and not bad
            page.wait_for_timeout(100)
        page.screenshot(path=str(out/'playing.png'))
        page.locator('[role=menubar] [data-ui-control="menu.help"]:visible').click()
        page.locator('[role=menubar] [data-ui-command="61311"]:visible').click()
        panel=page.locator('[data-licence=true]');panel.wait_for(state='visible')
        assert 'Python 3.12' in panel.inner_text()
        page.screenshot(path=str(out/'licence.png'));panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached')
        record('before-close',errors=errors,badResponses=bad,testEndpointRequests=[u for u in requests if '/tests/'in u],requestCount=len(requests))
        record('closed',close=closed())
        assert not errors and not bad and not e['testEndpointRequests']
        e['status']='passed'
    except BaseException as exc:
        record('failed',status='failed',error=repr(exc),traceback=traceback.format_exc())
        if page and not page.is_closed():
            try:page.screenshot(path=str(out/'failure.png'))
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
        if before!=after or cleanup or final_bad:e['status']='failed'
        record('cleanup',cleanupErrors=cleanup,errors=errors,badResponses=bad,requests=requests,responses=responses,testEndpointRequests=[u for u in requests if '/tests/'in u])
        if sys.exc_info()[0] is None:assert before==after and not cleanup and not final_bad


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['worker','main'],required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--url',required=True);p.add_argument('--expected-build-id');p.add_argument('--browser-channel');p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
    parsed=urlsplit(a.url)
    assert parsed.scheme in ['http','https'] and parsed.netloc and not parsed.username and not parsed.password and parsed.path in ['', '/'] and not parsed.query and not parsed.fragment,'URL must be an HTTP(S) origin without credentials/query' 
    if a.child:return child(a)
    a.out.mkdir(parents=True,exist_ok=False);started=time.monotonic();timed=False
    with(a.out/'run.log').open('w')as log:
        proc=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),'--runtime',a.runtime,'--out',str(a.out),'--url',a.url,*(['--expected-build-id',a.expected_build_id] if a.expected_build_id else []),*(['--browser-channel',a.browser_channel] if a.browser_channel else []),'--child'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),start_new_session=os.name!='nt');print(json.dumps({'pid':proc.pid}),flush=True)
        try:code=proc.wait(timeout=240)
        except subprocess.TimeoutExpired:
            timed=True
            if os.name=='nt':subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True)
            else:os.killpg(proc.pid,signal.SIGKILL)
            code=proc.wait(timeout=20)
    result={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-started};(a.out/'terminal.json').write_text(json.dumps(result,indent=2));print(json.dumps(result));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
