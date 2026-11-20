import re,subprocess,tempfile,unittest
from pathlib import Path
from tests.petz.check_browser_native_circus_pet_stool import ROOT,served_fixture
class ServedObserverTests(unittest.TestCase):
 def test_exact_served_fixture_delegates_real_native_dispatch(self):
  with tempfile.TemporaryDirectory(prefix='petz-stool-observer-')as folder:
   folder=Path(folder);module=folder/'fixture.mjs'
   def resolve(m):
    value=m[2];p=ROOT/value.lstrip('/')if value.startswith('/tests/')else ROOT/'web'/value.lstrip('/')
    return m[1]+p.as_uri()+m[3]
   module.write_text(re.sub(r"(from\s*['\"])([^'\"]+)(['\"])",resolve,served_fixture().decode()),encoding='utf-8')
   source=Path(__file__).with_name('native-circus-pet-stool-observer.test.mjs')
   def imports(m):
    if m[2].startswith('node:'):return m[0]
    p=module if m[2]=='./native-circus-pet-stool-fixture.mjs'else(source.parent/m[2]).resolve()
    return m[1]+p.as_uri()+m[3]
   test=folder/'observer.test.mjs';test.write_text(re.sub(r"(from\s*['\"])([^'\"]+)(['\"])",imports,source.read_text()),encoding='utf-8')
   result=subprocess.run(['node','--test',str(test)],cwd=ROOT,capture_output=True,text=True,encoding='utf-8',timeout=20)
   self.assertEqual(result.returncode,0,result.stdout+'\n'+result.stderr)
if __name__=='__main__':unittest.main()
