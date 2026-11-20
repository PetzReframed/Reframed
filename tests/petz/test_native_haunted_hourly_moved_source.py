import sys,unittest,subprocess,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from tests.petz.native_haunted_hourly_moved_source import sources
class Source(unittest.TestCase):
    def test_exact_original_calls_and_reversal(self):
        transformed=sources();body=transformed['native-haunted-mansion-lifecycle.js']
        self.assertEqual(body.count('observeHourly(world,area,()=>originalHourly(area))'),1)
        self.assertEqual(body.count('observePoint(world,area,toy,q)'),1)
        body=body.removeprefix("import {observeHourly,observePoint} from '/__gift/fixture.mjs';\n")
        body=body.replace(' function hourly(area){return observeHourly(world,area,()=>originalHourly(area));}\n function originalHourly(area){',' function hourly(area){').replace('observePoint(world,area,toy,q);','')
        self.assertEqual(body,(ROOT/'web/petz/native-haunted-mansion-lifecycle.js').read_text())
        clock=transformed['browser-system-time.js'].removeprefix("import {localTime} from '/__gift/calendar.mjs';\n").replace('localTime(bytes,()=>writeTime(bytes,false))','writeTime(bytes,false)')
        self.assertEqual(clock,(ROOT/'web/shared/browser-system-time.js').read_text())
    def test_generated_sources_parse(self):
        with tempfile.TemporaryDirectory() as folder:
            for name,body in sources().items():
                p=Path(folder)/(name+'.mjs');p.write_text(body,encoding='utf8');result=subprocess.run(['node','--check',str(p)],capture_output=True,encoding='utf8');self.assertEqual(result.returncode,0,result.stderr)
if __name__=='__main__':unittest.main()
