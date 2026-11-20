"""Execute South Seas cleanup and attachment regressions against the browser source transform."""
import re,subprocess,tempfile,unittest
from pathlib import Path
from tests.petz.check_browser_native_south_seas_held_exit import ROOT,observed_source

class GeneratedExitTests(unittest.TestCase):
 def test_original_draw_precedes_override_and_is_unchanged_in_served_source(self):
  original=(ROOT/'web/petz/native-south-seas-lifecycle.js').read_text()
  start=original.index('const box=fillBox(area,v),drawn=TOYS[')
  end=original.index('const toy=area.fieldc90.fieldc;',start)
  sequence=original[start:end]
  self.assertIn('drawn=TOYS[(rand()>>>0)%18],forced=world.forceNativeSouthSeasThemedToy;',sequence)
  self.assertIn("forced===undefined?drawn:TOYZ+forced+'.toy'",sequence)
  self.assertEqual(observed_source('kill').decode().count(sequence),1)

 def test_served_modules_preserve_factory_world_and_real_dispatch(self):
  with tempfile.TemporaryDirectory(prefix='petz-beach-held-source-')as directory:
   temporary=Path(directory)
   for state,name in [('kill','native-south-seas-lifecycle'),('drop','native-script-sprite-attachment')]:
    with self.subTest(state=state):
     def resolve_source(match):
      path=match.group(2)
      target=Path(__file__).with_name('native-south-seas-held-exit-fixture.mjs') if path=='/__south-seas-held-fixture.mjs' else ROOT/'web'/path.lstrip('./')
      return match.group(1)+target.resolve().as_uri()+match.group(3)
     generated=temporary/(name+'.mjs')
     source=observed_source(state).decode()
     source=re.sub(r"(from\s*['\"])((?:\.|/|node:)[^'\"]*)(['\"])",resolve_source,source)
     generated.write_text(source,encoding='utf-8')
     original=ROOT/'tests'/('native-south-seas-area.test.mjs' if state=='kill' else name+'.test.mjs')
     def resolve_test(match):
      if match.group(2).startswith("node:"):return match.group(0)
      target=(original.parent/match.group(2)).resolve()
      if target==ROOT/'web'/'petz'/(name+'.js'):target=generated
      return match.group(1)+target.as_uri()+match.group(3)
     test_source=re.sub(r"(from\s*['\"])((?:\.|/|node:)[^'\"]*)(['\"])",resolve_test,original.read_text())
     test_file=temporary/(name+'.test.mjs');test_file.write_text(test_source,encoding='utf-8')
     result=subprocess.run(['node','--test',str(test_file)],cwd=ROOT,capture_output=True,text=True,encoding='utf-8',timeout=40)
     self.assertEqual(result.returncode,0,result.stdout+'\n'+result.stderr)

if __name__=='__main__':unittest.main()
