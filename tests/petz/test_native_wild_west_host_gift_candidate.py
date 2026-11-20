import importlib.util,json,subprocess,sys,unittest,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from tests.petz.native_wild_west_host_gift_source import sources,ROOT,lifecycle
from tests.petz.native_wild_west_host_gift_oracle import selected

class CandidateTests(unittest.TestCase):
    def test_exact_source_anchors_and_served_syntax(self):
        result=sources()
        self.assertNotIn('native-arabia-lifecycle.js',result)
        self.assertIn('native-wild-west-host.js',result)
        with tempfile.TemporaryDirectory(prefix='petz-west-gift-syntax-') as directory:
            out=Path(directory)
            for index,(name,text) in enumerate(result.items()):
                target=out/f'{index}.mjs';target.write_text(text,encoding='utf8')
                proc=subprocess.run(['node','--check',str(target)],capture_output=True,text=True)
                self.assertEqual(proc.returncode,0,(name,proc.stderr))
        source=(ROOT/'web/petz/native-wild-west-host.js').read_text()
        with self.assertRaises(AssertionError):lifecycle(source.replace('function* makeHostTask(area)','function* changed(area)'))
        self.assertEqual(result['native-wild-west-host.js'].count('yield*giftObserve('),1)
        self.assertIn('if(area.flagc84&&(call(\'nextRandom\')>>2)%100<80)',result['native-wild-west-host.js'])
        self.assertEqual(source.count('\x00'),result['native-wild-west-host.js'].count('\x00'))

    def control(self,name='Arrowhead'):
        g=dict(module=f'Toyz/{name}.toy',ball=7,hostBall=7,giftBall=-1,flags=0)
        g.update({k:True for k in ['root','forward','reciprocal','ballReference','inHost','registered','saveable']})
        return dict(name=name,fault=None,removed=True,owned=False,attempt=dict(completed=True,hostCreated=True,
            rolls=[dict(name='goal',roll=80,natural=False,effective=True),dict(name='gift',roll=19,natural=True,effective=True)],
            choice=dict(draw=7,rolled=1,selected=int(name!='Arrowhead')),attachment=g,
            goalRequest=dict(id=42,priority=99,firstIsGift=True,secondIsCursor=True)))

    def test_both_exact_gifts_and_original_thresholds(self):
        for name in ['Arrowhead','Rattlesnake Tail']:selected(self.control(name))
        c=self.control();c['attempt']['rolls'][1]['natural']=False
        with self.assertRaises(AssertionError):selected(c)

    def test_incomplete_or_wrong_owner_path_not_accepted(self):
        for key,value in [('completed',False),('hostCreated',False)]:
            c=self.control();c['attempt'][key]=value
            with self.assertRaises(AssertionError):selected(c)
        c=self.control();c['attempt']['attachment']['module']='Toyz/ScarabA.toy'
        with self.assertRaises(AssertionError):selected(c)

if __name__=='__main__':unittest.main()
