import ast,unittest,tempfile,json,sys
from contextlib import redirect_stdout
import io
import subprocess
from pathlib import Path
from unittest.mock import Mock, patch
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError
from deploy import check_browser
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

class ParentDiagnosticsTests(unittest.TestCase):
    def run_parent(self, out, evidence, log, exit_code, watchdog=False):
        proc=Mock(pid=12345)
        proc.wait.side_effect=[subprocess.TimeoutExpired('synthetic browser',240),exit_code] if watchdog else [exit_code]
        def launch(*args,**kwargs):
            kwargs['stdout'].write(log)
            if evidence is not None:
                (out/'evidence.json').write_text(json.dumps(evidence))
            return proc
        output=io.StringIO()
        arguments=['check_browser.py','--runtime','main','--out',str(out),'--url','http://127.0.0.1:18080']
        with patch.object(sys,'argv',arguments), patch.object(check_browser.subprocess,'Popen',side_effect=launch), \
                patch.object(check_browser.subprocess,'run'), patch.object(check_browser.os,'killpg',create=True), \
                redirect_stdout(output), self.assertRaises(SystemExit) as stopped:
            check_browser.main()
        return stopped.exception.code,output.getvalue(),json.loads((out/'terminal.json').read_text())

    def test_nonzero_child_prints_original_failure_without_full_resource_evidence(self):
        evidence={'runtime':'main','status':'failed','stage':'cleanup','failureStage':'playing',
                  'error':'AssertionError("synthetic browser failure")',
                  'traceback':'Traceback (most recent call last):\n  synthetic.py, line 7\nAssertionError: synthetic browser failure',
                  'requests':['DO_NOT_DUMP_REQUESTS']*1000,'responses':[{'url':'DO_NOT_DUMP_RESPONSES'}]*1000,
                  'runtimeConfig':{'resources':'DO_NOT_DUMP_RESOURCE_MANIFEST'},'initial':{'state':'DO_NOT_DUMP_INITIAL'}}
        with tempfile.TemporaryDirectory() as temp:
            code,output,result=self.run_parent(Path(temp)/'browser',evidence,'child failed\n',1)
        self.assertEqual(code,1);self.assertEqual(result['exitCode'],1)
        self.assertIn('synthetic browser failure',output)
        self.assertIn('Traceback (most recent call last)',output)
        self.assertIn('playing',output)
        self.assertNotIn('DO_NOT_DUMP',output)

    def test_large_failure_diagnostics_are_bounded(self):
        evidence={'runtime':'main','error':'large diagnostic '*10000,'traceback':'trace line\n'*20000,
                  'cleanupErrors':['cleanup '*10000]*20,'errors':['page error '*10000]*20}
        with tempfile.TemporaryDirectory() as temp:
            code,output,_=self.run_parent(Path(temp)/'browser',evidence,'log '*100000,1)
        self.assertEqual(code,1)
        self.assertLess(len(output),22000)
        self.assertIn('large diagnostic',output)

    def test_watchdog_prints_bounded_log_tail_and_stays_failed(self):
        with tempfile.TemporaryDirectory() as temp:
            code,output,result=self.run_parent(Path(temp)/'browser',None,
                'DISCARDED_LOG_HEAD\n'+'old progress\n'*10000+'LAST_CHILD_PROGRESS\n',-9,watchdog=True)
        self.assertNotEqual(code,0);self.assertTrue(result['watchdog'])
        self.assertIn('LAST_CHILD_PROGRESS',output)
        self.assertNotIn('DISCARDED_LOG_HEAD',output)
        self.assertLess(len(output),22000)

    def test_success_keeps_only_concise_terminal_output(self):
        with tempfile.TemporaryDirectory() as temp:
            code,output,result=self.run_parent(Path(temp)/'browser',{'status':'passed','errors':[]},
                'DO_NOT_PRINT_SUCCESS_CHILD_LOG\n'*1000,0)
        self.assertEqual(code,0);self.assertFalse(result['watchdog'])
        records=[json.loads(line) for line in output.splitlines()]
        self.assertEqual(records,[{'pid':12345},result])

if __name__=='__main__':unittest.main()
