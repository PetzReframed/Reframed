import unittest,subprocess,tempfile
from pathlib import Path
from tests.petz.native_back_yard_leaf_source import sources,ROOT
class Source(unittest.TestCase):
 def test_exact_original_source_reversal_and_parse(self):
  for name,body in sources().items():
   with tempfile.TemporaryDirectory() as folder:
    p=Path(folder)/'source.mjs';p.write_text(body);r=subprocess.run(['node','--check',str(p)],capture_output=True,text=True);self.assertEqual(r.returncode,0,r.stderr)
   original=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text()
   if name=='native-back-yard-props.js':
    restored=body.removeprefix("import {leafCall} from '/__leaf/observer.mjs';\n")
    for old,new in [(' function playGroup(actor,count){return leafCall(world,actor,"play",()=>originalPlayGroup(actor,count),count);}\n function originalPlayGroup(actor,count){',' function playGroup(actor,count){'),(' function deleteActor(actor,flags=1){return leafCall(world,actor,"delete",()=>originalDeleteActor(actor,flags));}\n function originalDeleteActor(actor,flags){',' function deleteActor(actor,flags=1){')]:restored=restored.replace(old,new)
    self.assertEqual(restored,original)

 def test_drawing_wrapper_exact_reverse(self):
  body=sources()['native-toy-drawing.js'].removeprefix("import {leafCall} from '/__leaf/observer.mjs';\n")
  body=body.replace(' function drawAlpo(value,clip,bounds,destination,_flags){return leafCall(world,value,"draw",()=>originalDrawAlpo(value,clip,bounds,destination,_flags),{clip,bounds});}\n function originalDrawAlpo(value,clip,bounds,destination,_flags){',' function drawAlpo(value,clip,bounds,destination,_flags){')
  self.assertEqual(body,(ROOT/'web/petz/native-toy-drawing.js').read_text())
