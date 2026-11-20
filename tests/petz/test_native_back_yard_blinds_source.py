import subprocess,tempfile,unittest
from pathlib import Path
from tests.petz.native_back_yard_blinds_source import sources,ROOT
HERE=Path(__file__).resolve().parent
class Source(unittest.TestCase):
    def test_exact_anchors_and_syntax(self):
        with tempfile.TemporaryDirectory(dir=HERE) as temporary:
            for name,body in sources().items():
                path=Path(temporary)/(name+'.mjs');path.write_text(body,encoding='utf8')
                result=subprocess.run(['node','--check',str(path)],capture_output=True,text=True)
                self.assertEqual(result.returncode,0,result.stderr)
    def test_original_area_component(self):
        # Retain the original Area assertions. This is a related source
        # regression, not proof that selected prop wrappers were exercised.
        with tempfile.TemporaryDirectory(dir=HERE) as temporary:
            folder=Path(temporary);modified=sources()
            for name,body in modified.items():
                body=body.replace("'/__blinds/observer.mjs'",repr((HERE/'native-back-yard-blinds-observer.mjs').as_uri()))
                import re
                body=re.sub(r"(['\"])\./([^'\"]+)\1",lambda m:repr((ROOT/'web'/m[2]).as_uri()),body)
                (folder/(name+'.mjs')).write_text(body,encoding='utf8')
            body=(ROOT/'tests/petz/native-back-yard-area.test.mjs').read_text(encoding='utf8')
            import re
            body=re.sub(r"(['\"])\.\./web/([^'\"]+)\1",lambda m:repr((folder/(m[2]+'.mjs')).as_uri() if m[2] in modified else (ROOT/'web'/m[2]).as_uri()),body)
            target=folder/'original.test.mjs';target.write_text(body,encoding='utf8')
            result=subprocess.run(['node','--test',str(target)],capture_output=True,text=True,timeout=40)
            self.assertEqual(result.returncode,0,result.stdout+result.stderr)
if __name__=='__main__':unittest.main()
