"""Run existing component assertions against the exact locally served passive source."""
import re,subprocess,tempfile,unittest
from pathlib import Path
from tests.petz.native_nursery_window_source import ROOT,source
HERE=Path(__file__).resolve().parent
class SourceParity(unittest.TestCase):
 def test_original_nursery_component_suite_with_passive_wrappers(self):
  pattern=r"(from\s*['\"])([^'\"]+)(['\"])"
  with tempfile.TemporaryDirectory(prefix='nursery-window-') as tmp:
   folder=Path(tmp);target=folder/'phases.mjs'
   def rewrite(text,base,tests=False):
    def sub(m):
     name=m[2]
     if name.startswith('node:'):return m[0]
     path=HERE/'native-nursery-window-observer.mjs' if name=='/__nursery-window/observer.mjs' else (base/name).resolve()
     if tests and path==ROOT/'web/petz/native-nursery-prop-phases.js':path=target
     return m[1]+path.as_uri()+m[3]
    return re.sub(pattern,sub,text)
   target.write_text(rewrite(source(),ROOT/'web'),encoding='utf8')
   testfile=folder/'original.test.mjs';testfile.write_text(rewrite((ROOT/'tests/petz/native-nursery-props.test.mjs').read_text(encoding='utf8'),ROOT/'tests',True),encoding='utf8')
   r=subprocess.run(['node','--test',str(testfile)],capture_output=True,text=True,encoding='utf8',timeout=30)
   (folder/'source-parity-results.txt').write_text(r.stdout+r.stderr,encoding='utf8')
   self.assertEqual(r.returncode,0,r.stdout+r.stderr)
if __name__=='__main__':unittest.main()
