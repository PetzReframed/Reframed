import importlib.util,json,subprocess,sys,unittest,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from tests.petz.native_circus_host_gift_source import sources,ROOT,lifecycle
from tests.petz.native_circus_host_gift_oracle import selected,MODULES

class CandidateTests(unittest.TestCase):
    def test_exact_source_anchors_and_served_syntax(self):
        result=sources()
        self.assertNotIn('native-arabia-lifecycle.js',result)
        self.assertIn('native-circus-host.js',result)
        with tempfile.TemporaryDirectory(prefix='petz-circus-gift-syntax-') as directory:
            out=Path(directory)
            for index,(name,text) in enumerate(result.items()):
                target=out/f'{index}.mjs';target.write_text(text,encoding='utf8')
                proc=subprocess.run(['node','--check',str(target)],capture_output=True,text=True)
                self.assertEqual(proc.returncode,0,(name,proc.stderr))
        source=(ROOT/'web/petz/native-circus-host.js').read_text()
        with self.assertRaises(AssertionError):lifecycle(source.replace('function* makeHostTask(area)','function* changed(area)'))
        self.assertEqual(result['native-circus-host.js'].count('yield*giftObserve('),1)
        self.assertIn('if(area.flagc84&&(call(\'nextRandom\')>>2)%100<80)',result['native-circus-host.js'])
        self.assertEqual(source.count('\x00'),result['native-circus-host.js'].count('\x00'))

    def control(self,name='Striped Circus Ball'):
        g=dict(module=MODULES[name],ball=7,hostBall=7,giftBall=-1,flags=0)
        g.update({k:True for k in ['root','forward','reciprocal','ballReference','inHost','registered','saveable']})
        return dict(name=name,fault=None,removed=True,owned=False,attempt=dict(completed=True,hostCreated=True,
            rolls=[dict(name='goal',roll=80,natural=False,effective=True),dict(name='gift',roll=19,natural=True,effective=True)],
            choice=dict(draw=7,rolled=1,selected=int(name!='Striped Circus Ball')),attachment=g,
            goalRequest=dict(id=42,priority=99,firstIsGift=True,secondIsCursor=True)))

    def test_both_exact_gifts_and_original_thresholds(self):
        for name in ['Striped Circus Ball','Red and Yellow Circus Ball']:selected(self.control(name))
        for roll,natural in [(29,True),(30,False),(49,False)]:
            c=self.control();c['attempt']['rolls'][0].update(roll=roll,natural=natural);selected(c)
            c['attempt']['rolls'][0]['natural']=not natural
            with self.assertRaises(AssertionError):selected(c)
        c=self.control();c['attempt']['rolls'][1]['natural']=False
        with self.assertRaises(AssertionError):selected(c)

    def test_source_captured_callbacks_and_registry_casing(self):
        source=(ROOT/'web/petz/native-circus-host.js').read_text();transformed=lifecycle(source)
        for unchanged in ["const random=world.nextRandom;", "host,captured,toy,ball);", "notifications.destroyGoal(completed);retire(temporary,false);"]:
            self.assertEqual(source.count(unchanged),1);self.assertEqual(transformed.count(unchanged),1)
        registry=(ROOT/'web/petz/native-toy-resource-inventory.js').read_text()
        for name in MODULES.values():self.assertIn('"container": "'+name+'"',registry)
        c=self.control('Red and Yellow Circus Ball');c['attempt']['attachment']['module']='Toyz/Red and Yellow Circus Ball.toy'
        with self.assertRaises(AssertionError):selected(c)

    def test_incomplete_or_wrong_owner_path_not_accepted(self):
        for key,value in [('completed',False),('hostCreated',False)]:
            c=self.control();c['attempt'][key]=value
            with self.assertRaises(AssertionError):selected(c)
        c=self.control();c['attempt']['attachment']['module']='Toyz/ScarabA.toy'
        with self.assertRaises(AssertionError):selected(c)

if __name__=='__main__':unittest.main()
