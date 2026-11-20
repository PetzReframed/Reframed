import argparse,json,subprocess,sys,time
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--runtime',choices=['worker','main'],default='worker');p.add_argument('--out',type=Path,required=True);a=p.parse_args();out=a.out.resolve();assert not out.exists(),'Fresh output required';out.mkdir(parents=True)
root=Path(__file__).resolve().parents[2];begun=time.monotonic();timed=False
with (out/'run.log').open('w',encoding='utf8') as log:
 child=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).with_name('native_tortoise_facing_runner.py')),'--child','--runtime',a.runtime,'--out',str(out)],cwd=root,stdout=log,stderr=subprocess.STDOUT)
 print(json.dumps({'pid':child.pid,'out':str(out)}),flush=True)
 try:code=child.wait(timeout=300)
 except subprocess.TimeoutExpired:
  timed=True;subprocess.run(['taskkill','/PID',str(child.pid),'/T','/F'],capture_output=True);code=child.wait(timeout=30)
terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-begun};(out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
