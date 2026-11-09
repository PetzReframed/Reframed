import ast,unittest,tempfile,json,sys
from pathlib import Path
from unittest.mock import Mock
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError
from deploy.check_browser import request_start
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
class StartActionTests(unittest.TestCase):
    def test_success_uses_public_click_without_force_or_runtime_mutation(self):
        page=Mock()
        self.assertEqual(request_start(page), {'clicked':True})
        page.get_by_role.assert_called_once_with('button',name='Start game',exact=True)
        page.get_by_role.return_value.click.assert_called_once_with()
        page.evaluate.assert_not_called()

    def test_timeout_requires_observed_forward_phase(self):
        for phase in ('loading','initializing','playing'):
            with self.subTest(phase=phase):
                page=Mock();error=PlaywrightTimeoutError('Start disappeared during activation')
                page.get_by_role.return_value.click.side_effect=error
                state={'phase':phase,'error':None};page.evaluate.return_value=state
                observer=Mock();result=request_start(page,on_timeout=observer)
                self.assertFalse(result['clicked']);self.assertEqual(result['progressedSnapshot'],state)
                observer.assert_called_once_with(state,error)
                page.get_by_role.return_value.click.assert_called_once_with()
                page.evaluate.assert_called_once_with('entryModule.applicationSession.snapshot()')

    def test_timeout_with_stalled_failed_missing_or_error_state_remains_failure(self):
        for state in ({'phase':'awaiting-audio'},{'phase':'idle'},{'phase':'failed'}, {},
                      {'phase':'playing','error':'broken'}, {'phase':'closed'}):
            with self.subTest(state=state):
                page=Mock();error=PlaywrightTimeoutError('blocked')
                page.get_by_role.return_value.click.side_effect=error;page.evaluate.return_value=state
                observer=Mock()
                with self.assertRaises(PlaywrightTimeoutError) as raised:request_start(page,on_timeout=observer)
                self.assertIs(raised.exception,error);observer.assert_called_once_with(state,error)

    def test_other_click_errors_are_never_suppressed(self):
        page=Mock();page.get_by_role.return_value.click.side_effect=RuntimeError('browser gone')
        with self.assertRaisesRegex(RuntimeError,'browser gone'):request_start(page)
        page.evaluate.assert_not_called()

    def test_failed_state_probe_is_not_treated_as_start_success(self):
        page=Mock();page.get_by_role.return_value.click.side_effect=PlaywrightTimeoutError('timeout')
        page.evaluate.side_effect=RuntimeError('snapshot unavailable')
        with self.assertRaisesRegex(RuntimeError,'snapshot unavailable'):request_start(page)

if __name__=='__main__':unittest.main()
