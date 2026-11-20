import unittest,subprocess,tempfile
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from tests.petz.native_bird_feeder_departure_source import ROOT,HERE,transformed
class ExactServed(unittest.TestCase):
 def test_original_suites_and_active_actual_owner_paths(self):
  with tempfile.TemporaryDirectory()as directory:
   out=Path(directory);module=out/'generated.mjs'
   s=transformed().replace("from './","from '"+(ROOT/'web'/'petz').as_uri()+"/").replace("from '../shared/","from '"+(ROOT/'web'/'shared').as_uri()+"/").replace("'/__feeder/observer.mjs'",repr((HERE/'native-bird-feeder-departure-observer.mjs').as_uri()))
   module.write_text(s,encoding='utf8')
   loader=out/'loader.mjs'
   loader.write_text("import {readFile} from 'node:fs/promises'; export async function load(url,context,next){if(url==="+repr((ROOT/'web/petz/native-bird-feeder.js').as_uri())+"){return{format:'module',shortCircuit:true,source:await readFile("+repr(str(module).replace('\\','/'))+",'utf8')};}return next(url,context);}",encoding='utf8')
   for name in ['native-bird-feeder.test.mjs','native-bird-feeder-construction.test.mjs']:
    t=(ROOT/'tests'/'petz'/name).read_text(encoding='utf8').replace("'../../web/","'"+(ROOT/'web').as_uri()+"/")
    t=t.replace("'./fixtures/bird-feeder-candidate/loader.mjs'",repr((ROOT/'tests/petz/fixtures/bird-feeder-candidate/loader.mjs').as_uri()))
    if 'construction' in name:t+=(HERE/'native-bird-feeder-departure-active-fixture.txt').read_text(encoding='utf8')
    target=out/name;target.write_text(t,encoding='utf8')
    r=subprocess.run(['node','--experimental-loader',loader.as_uri(),'--test',str(target)],cwd=ROOT,capture_output=True,text=True,encoding='utf8',timeout=30)
    self.assertEqual(r.returncode,0,r.stdout+r.stderr)
 def test_transform_syntax_and_exact_replacement(self):
  with tempfile.TemporaryDirectory()as directory:
   target=Path(directory)/'served.mjs';target.write_text(transformed(),encoding='utf8')
   r=subprocess.run(['node','--check',str(target)],cwd=ROOT,capture_output=True,text=True)
   self.assertEqual(r.returncode,0,r.stderr)
if __name__=='__main__':unittest.main()
