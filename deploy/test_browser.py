import ast,unittest,tempfile,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];HERE=Path(__file__).resolve().parent
SOURCE=(HERE/'check_browser.py').read_text();TREE=ast.parse(SOURCE)
class PortableContracts(unittest.TestCase):
    def test_no_native_fixture_imports(self):
        self.assertFalse(any(isinstance(n,ast.ImportFrom) and n.module and n.module.split('.')[0] in ['petz','tests'] for n in ast.walk(TREE)))
        self.assertNotIn("request.get(origin+'/tests/",SOURCE)
    def test_exact_public_close_helpers(self):
        for name,file in [('request_close','native_manual_close.py'),('strict_close','check_browser_native_pig_environment.py')]:
            find=lambda tree:next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name==name)
            self.assertEqual(ast.dump(find(TREE)),ast.dump(find(ast.parse((ROOT/'tests'/file).read_text()))))
    def test_final_traffic_after_close_cannot_pass(self):
        child=next(n for n in TREE.body if isinstance(n,ast.FunctionDef) and n.name=='child');final=next(n for n in child.body if isinstance(n,ast.Try)).finalbody
        code=compile(ast.fix_missing_locations(ast.Module(body=final,type_ignores=[])),'actual-finally','exec')
        for key,value in [('errors',['late error']),('bad',[{'url':'late.js','status':500}]),('requests',['https://site/tests/x.js']),('none',[])]:
            with self.subTest(key=key),tempfile.TemporaryDirectory() as temp:
                state={'context':None,'browser':None,'pw':None,'out':Path(temp),'pins':lambda:{'checker':'hash'},'before':{'checker':'hash'},'cleanup':[],'e':{'status':'passed'},'errors':[],'bad':[],'requests':[],'responses':[],'json':json,'sys':sys,'record':lambda *a,**k:None}
                if key!='none':state[key]=value
                if key=='none':exec(code,state);self.assertEqual(state['e']['status'],'passed')
                else:
                    with self.assertRaises(AssertionError):exec(code,state)
                    self.assertEqual(state['e']['status'],'failed')
if __name__=='__main__':unittest.main()
