"""Declared controlled Wild West host gift, public exit and native refresh."""
import argparse,hashlib,json,subprocess,sys,threading,time,traceback
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent;sys.path.insert(0,str(ROOT))
from tests.petz.native_wild_west_host_gift_source import sources
from tests.petz.native_wild_west_host_gift_oracle import GIFTS
from tests.petz.native_arabia_host_gift_diagnostics import dumps
from tests.petz.native_wild_west_host_gift_gameplay import run
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_salon_towel import activated_start
from tests.petz.check_browser_native_goto import AREA
from tests.petz.native_back_yard_blinds_travel import travel_room
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.native_application_context import native,application_worker
INPUTS=sorted(HERE/name for name in ['check_browser_native_wild_west_host_gift.py', 'native_wild_west_host_gift_source.py', 'native_wild_west_host_gift_gameplay.py', 'native_wild_west_host_gift_oracle.py', 'native_wild_west_host_gift_public_setup.py', 'native-wild-west-host-gift-control.mjs', 'native-wild-west-host-gift-persistence.mjs', 'native-wild-west-host-gift-control.test.mjs', 'native-wild-west-host-goal-ownership.test.mjs', 'test_native_wild_west_host_gift_candidate.py', 'test_native_wild_west_host_gift_status.py', 'native_arabia_host_gift_source.py', 'native_arabia_host_gift_diagnostics.py', 'native-arabia-host-gift-control.mjs', 'native-arabia-host-gift-persistence.mjs'])

def cleanup_status(before,after,errors):
    result={'cleanupErrors':errors}
    if before!=after or errors:result['status']='failed'
    return result

def pins():
    paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('web/content').rglob('*.*'),*ROOT.joinpath('server').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),*INPUTS]
    return{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(set(paths))}
def child(a):
    out=a.out;before=pins();(out/'pins-before.json').write_text(json.dumps(before,indent=2));body=sources()
    archive=out/'inputs';archive.mkdir()
    for source in [*INPUTS]:
        (archive/source.name).write_bytes(source.read_bytes())
    for name,value in body.items():
        target=out/name;target.parent.mkdir(parents=True,exist_ok=True);target.write_text(value,encoding='utf8')
    e={'status':'running','runtime':a.runtime};cleanup=[];server=None;page=poll=context=browser=None
    def record(stage,**values):
        target=out/'evidence.json'
        if target.exists():e.update(json.loads(target.read_text()))
        e.update(values);e['runnerStage']=stage;target.write_text(dumps(e));print(stage,flush=True)
    def close(c):e['close']=c;strict_close(c)
    try:
        base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
        class Handler(base):
            def log_message(self,*args):pass
            def do_GET(self):
                path=urlsplit(self.path).path;value=body.get(path.lstrip('/'))
                if value is None:return super().do_GET()
                data=value.encode();self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
        server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='msedge',headless=True)
            try:run(browser,origin,a.runtime,out,a.gift)
            finally:
                try:browser.close()
                except BaseException as exc:cleanup.append(str(exc))

    finally:
        if server:
            for fn in [server.shutdown,server.server_close]:
                try:fn()
                except BaseException as exc:cleanup.append(str(exc))
        after=pins();(out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));record('cleanup',**cleanup_status(before,after,cleanup))
    assert before==after and not cleanup
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['worker','main'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--gift',choices=GIFTS,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
    if a.child:return child(a)
    assert not a.out.exists(),'Fresh output required';a.out.mkdir(parents=True);start=time.monotonic();timed=False
    with(a.out/'run.log').open('w',encoding='utf8')as log:
        proc=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--gift',a.gift,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':proc.pid}),flush=True)
        try:code=proc.wait(timeout=300)
        except subprocess.TimeoutExpired:
            timed=True
            try:subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True,timeout=15)
            except subprocess.TimeoutExpired:pass
            try:code=proc.wait(timeout=20)
            except subprocess.TimeoutExpired:code=124
    terminal={'childStillLive':proc.poll() is None,'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-start};(a.out/'terminal.json').write_text(json.dumps(terminal));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
