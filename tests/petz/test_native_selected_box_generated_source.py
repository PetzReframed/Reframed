"""Execute native State18/24 regressions against the exact browser source transform."""
import re,subprocess,tempfile,unittest
from pathlib import Path
from tests.petz.check_browser_native_selected_box_pickup import ROOT,observed_source

class GeneratedPickupTests(unittest.TestCase):
 def test_served_modules_preserve_factory_world_and_real_dispatch(self):
  with tempfile.TemporaryDirectory(prefix='petz-selected-box-source-')as directory:
   temporary=Path(directory)
   for state,suffix in [(18,''),(24,'-sprite')]:
    with self.subTest(state=state):
     name=f'native-pet-state-pickup{suffix}'
     # The served module's own imports are relative to web/petz, where its source lives; the fixture's is page-absolute.
     def resolve_source(match):
      path=match.group(2)
      target=ROOT/path.lstrip('/') if path.startswith('/tests/') else ROOT/'web'/'petz'/path
      return match.group(1)+target.resolve().as_uri()+match.group(3)
     generated=temporary/(name+'.mjs')
     source=observed_source(state).decode()
     source=re.sub(r"(from\s+['\"])([^'\"]+)(['\"])",resolve_source,source)
     generated.write_text(source,encoding='utf-8')
     original=ROOT/'tests'/'petz'/(name+'.test.mjs')
     def resolve_test(match):
      if match.group(2).startswith("node:"):return match.group(0)
      target=(original.parent/match.group(2)).resolve()
      if target==ROOT/'web'/'petz'/(name+'.js'):target=generated
      return match.group(1)+target.as_uri()+match.group(3)
     test_source=re.sub(r"(from\s+['\"])([^'\"]+)(['\"])",resolve_test,original.read_text())
     test_file=temporary/(name+'.test.mjs');test_file.write_text(test_source,encoding='utf-8')
     result=subprocess.run(['node','--test',str(test_file)],cwd=ROOT,capture_output=True,text=True,encoding='utf-8',timeout=40)
     self.assertEqual(result.returncode,0,result.stdout+'\n'+result.stderr)

if __name__=='__main__':unittest.main()
