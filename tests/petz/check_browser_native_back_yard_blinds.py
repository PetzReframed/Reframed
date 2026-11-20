"""Natural Back Yard blinds excursion; passive callbacks, no selected RNG or flags."""
import argparse,hashlib,json,subprocess,sys,threading,time,traceback
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent;sys.path.insert(0,str(ROOT))
from tests.petz.native_back_yard_blinds_source import sources
from tests.petz.native_back_yard_blinds_oracle import episode
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_salon_towel import activated_start
from tests.petz.check_browser_native_goto import AREA
from tests.petz.native_back_yard_blinds_travel import travel_room
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_photo import wait_ticks
CALL="async(R,C,G,method)=>{const p=await import('/__blinds/observer.mjs');return p[method](R);}"
INPUTS=[HERE/name for name in ['check_browser_native_back_yard_blinds.py', 'native_back_yard_blinds_source.py', 'native_back_yard_blinds_oracle.py', 'native_back_yard_blinds_travel.py', 'native-back-yard-blinds-observer.mjs', 'native-back-yard-blinds-observer.test.mjs', 'test_native_back_yard_blinds_source.py', 'test_native_back_yard_blinds_oracle.py', 'test_native_back_yard_blinds_travel.py']]

def pins():
    paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('web/content').rglob('*.*'),*ROOT.joinpath('server').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),*INPUTS]
    return{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(set(paths))}
def child(a):
    out=a.out;before=pins();(out/'pins-before.json').write_text(json.dumps(before,indent=2));body=sources();observer=(HERE/'native-back-yard-blinds-observer.mjs').read_text().replace("'../../web/","'/")
    archive=out/'inputs';archive.mkdir()
    for source in [*INPUTS]:
        (archive/source.name).write_bytes(source.read_bytes())
    for name,value in {**body,'observer.mjs':observer}.items():(out/name).write_text(value,encoding='utf8')
    e={'status':'running','runtime':a.runtime};cleanup=[];server=None;page=poll=context=browser=None
    def record(stage,**values):e.update(values);e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2));print(stage,flush=True)
    def close(c):e['close']=c;strict_close(c)
    try:
        base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
        class Handler(base):
            def log_message(self,*args):pass
            def do_GET(self):
                path=urlsplit(self.path).path;value=observer if path=='/__blinds/observer.mjs' else body.get(path.lstrip('/'))
                if value is None:return super().do_GET()
                data=value.encode();self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
        server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900})
            try:
                page,errors,poll,tick=activated_start(context,origin,a.runtime)
                assert('worker' if application_worker(page) else 'main')==a.runtime
                if native(page,AREA)!='Back Yard':travel_room(page,poll,tick,'Back Yard')
                assert native(page,'R=>R.owners.world.global66aa04')==0
                first=native(page,CALL,'install');record('armed',initial=first)
                startTick=first['tick'];screens=set()
                while True:
                    trace=native(page,CALL,'read');e['trace']=trace
                    assert not errors and not trace['error'] and not trace['nativeFault'] and not trace['overflow'],(errors,trace)
                    starts=[r for r in trace['rows'] if r['kind']=='start' and r['completed'] and r['before']['host']=='Crib' and r['after']['host']=='Back Yard']
                    elapsed=(trace['now']-first['now'])/1000;delta=trace['tick']-startTick
                    assert elapsed<=210 and delta<=4200,'Global observation bound exceeded'
                    if not starts:assert elapsed<=120 and delta<=2400,'No natural Start within bound'
                    else:
                        assert (trace['now']-starts[0]['after']['now'])/1000<=90 and trace['tick']-starts[0]['after']['tick']<=1800,'First episode exceeded bound'
                        phase='closing' if trace['current']['finishing'] else 'opening'
                        if phase not in screens:
                            page.screenshot(path=str(out/(phase+'.png')));screens.add(phase)
                    result=episode(trace)
                    if result:break
                    page.wait_for_timeout(100)
                page.screenshot(path=str(out/'returned.png'));record('returned',episode=result)
                travel_room(page,poll,tick,'Family Room')
                retired=native(page,CALL,'read');assert retired['retired'] and not retired['error'] and not retired['nativeFault']
                deletes=[r for r in retired['rows'] if r['kind']=='delete'];assert len(deletes)==1 and deletes[0]['completed'] and all(deletes[0]['freed'])
                record('retired',trace=retired)
                travel_room(page,poll,tick,'Back Yard');fresh=native(page,CALL,'fresh');assert fresh['fresh'] and fresh['canonical'] and fresh['host'] in ['Crib','Back Yard'],fresh
                wait_ticks(page,poll,40)
                assert not errors,errors;record('healthy',fresh=fresh,errors=errors)
                native(page,CALL,'remove');close_observed(page,poll,close);record('passed',status='passed')
            except BaseException as exc:
                record('failed',status='failed',error=repr(exc),traceback=traceback.format_exc())
                if page and not page.is_closed():
                    try:page.screenshot(path=str(out/'failure.png'))
                    except BaseException as other:cleanup.append(str(other))
                    try:native(page,CALL,'remove')
                    except BaseException:pass
                    if poll:
                        try:close_observed(page,poll,close)
                        except BaseException as other:cleanup.append(str(other))
                raise
            finally:
                for obj in [context,browser]:
                    if obj:
                        try:obj.close()
                        except BaseException as exc:cleanup.append(str(exc))
    finally:
        if server:
            for fn in [server.shutdown,server.server_close]:
                try:fn()
                except BaseException as exc:cleanup.append(str(exc))
        after=pins();(out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));record('cleanup',cleanupErrors=cleanup)
    assert before==after and not cleanup
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['worker','main'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
    if a.child:return child(a)
    assert not a.out.exists(),'Fresh output required';a.out.mkdir(parents=True);start=time.monotonic();timed=False
    with(a.out/'run.log').open('w',encoding='utf8')as log:
        proc=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':proc.pid}),flush=True)
        try:code=proc.wait(timeout=300)
        except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
    terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-start};(a.out/'terminal.json').write_text(json.dumps(terminal));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
