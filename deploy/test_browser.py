import ast,unittest,tempfile,json,sys
from contextlib import redirect_stdout
import io
import re
import subprocess
from pathlib import Path
from unittest.mock import Mock, patch
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError
from deploy import check_browser
from deploy.check_browser import request_start
ROOT=Path(__file__).resolve().parents[1];HERE=Path(__file__).resolve().parent
SOURCE=(HERE/'check_browser.py').read_text();TREE=ast.parse(SOURCE)
class BrowserSelectionTests(unittest.TestCase):
    def test_launch_defaults_and_existing_chromium_channel(self):
        pw=Mock()
        self.assertIs(check_browser.launch_browser(pw),pw.chromium.launch.return_value)
        pw.chromium.launch.assert_called_once_with(headless=True)
        pw.chromium.launch.reset_mock()
        check_browser.launch_browser(pw,'chromium','msedge')
        pw.chromium.launch.assert_called_once_with(headless=True,channel='msedge')
        pw.firefox.launch.assert_not_called()

    def test_firefox_launch_and_channel_rejection(self):
        pw=Mock()
        self.assertIs(check_browser.launch_browser(pw,'firefox'),pw.firefox.launch.return_value)
        pw.firefox.launch.assert_called_once_with(headless=True)
        pw.chromium.launch.assert_not_called()
        with self.assertRaisesRegex(ValueError,'Chromium'):
            check_browser.launch_browser(pw,'firefox','msedge')
        self.assertEqual(pw.firefox.launch.call_count,1)

    def test_cli_default_and_firefox_child_selection(self):
        for args,expected in [([], 'chromium'),(['--browser','firefox'],'firefox')]:
            with self.subTest(browser=expected), patch.object(sys,'argv',['check_browser.py','--runtime','worker','--out','unused','--url','http://localhost','--child',*args]), patch.object(check_browser,'child') as child:
                check_browser.main()
                self.assertEqual(child.call_args.args[0].browser,expected)

    def test_parent_passes_browser_and_channel_to_child(self):
        for browser,channel in [('chromium','msedge'),('firefox',None)]:
            with self.subTest(browser=browser), tempfile.TemporaryDirectory() as temp:
                proc=Mock(pid=12345);proc.wait.return_value=0
                argv=['check_browser.py','--runtime','worker','--out',str(Path(temp)/'out'),'--url','http://localhost','--browser',browser]
                if channel:argv+=['--browser-channel',channel]
                with patch.object(sys,'argv',argv),patch.object(check_browser.subprocess,'Popen',return_value=proc) as launch,redirect_stdout(io.StringIO()),self.assertRaises(SystemExit) as stopped:
                    check_browser.main()
                self.assertEqual(stopped.exception.code,0)
                command=launch.call_args.args[0]
                self.assertEqual(command[command.index('--browser')+1],browser)
                if channel:self.assertEqual(command[command.index('--browser-channel')+1],channel)
                else:self.assertNotIn('--browser-channel',command)

    def test_publisher_checks_firefox_worker_before_registry_write(self):
        workflow=(ROOT/'.github/workflows/game-container.yml').read_text()
        firefox=next(line for line in workflow.splitlines() if 'deploy/check_browser.py' in line and '--browser firefox' in line)
        self.assertIn('--runtime worker',firefox)
        self.assertLess(workflow.index(firefox),workflow.index('docker push'))
        self.assertIn('docker exec "$READY_CONTAINER-browsers"',firefox)

    def test_publisher_uses_matching_preinstalled_browsers_for_every_browser_probe(self):
        workflow=(ROOT/'.github/workflows/game-container.yml').read_text()
        version=re.search(r"'playwright==([\d.]+)'",workflow)[1]
        self.assertRegex(workflow,rf'BROWSER_IMAGE: mcr\.microsoft\.com/playwright/python:v{re.escape(version)}-noble@sha256:[0-9a-f]{{64}}\b')
        self.assertNotIn('playwright install',workflow)
        for line in workflow.splitlines():
            if ('-m tests.check_' in line or 'deploy/check_browser.py' in line
                    or ('-m deploy.check_oddballz_image' in line and '--browser' in line)):
                self.assertIn('docker exec',line)
                self.assertIn('"$READY_CONTAINER-browsers"',line)
        self.assertIn('docker rm -f "$READY_CONTAINER-browsers"',workflow)

    def test_publisher_provides_runner_audio_before_browser_acceptance(self):
        workflow=(ROOT/'.github/workflows/game-container.yml').read_text()
        validation=workflow[workflow.index('docker pull "$BROWSER_IMAGE"'):workflow.index('docker push')]
        commands=['sudo apt-get install -y --no-install-recommends pulseaudio pulseaudio-utils',
                  'pulseaudio --start --exit-idle-time=-1',
                  'pactl load-module module-null-sink sink_name=petz_ci_output rate=48000 channels=2',
                  'pactl set-default-sink petz_ci_output','pactl info',
                  'deploy/check_browser.py']
        positions=[validation.index(command) for command in commands]
        self.assertEqual(positions,sorted(positions))
        for command in commands[:-1]:
            line=next(line for line in validation.splitlines() if command in line)
            self.assertNotIn('|| true',line,'audio setup failures must fail the job')
        self.assertNotIn('pulseaudio',(ROOT/'Dockerfile').read_text())

    def test_all_four_browser_checks_run_after_readiness_and_gate_publication(self):
        workflow=(ROOT/'.github/workflows/game-container.yml').read_text()
        publish_expr="inputs.publish && github.event_name != 'pull_request' && (github.event_name == 'schedule' || github.ref == format('refs/heads/{0}', github.event.repository.default_branch) || startsWith(github.ref, 'refs/tags/v'))"
        self.assertIn(f"CHECK_PETZ: ${{{{ inputs.check_petz || ({publish_expr}) }}}}",workflow)
        steps=workflow.split('\n      - name: ')
        browsers=[s for s in steps if s.startswith('Verify the production game in ')]
        self.assertEqual(len(browsers),4)
        for step in browsers:
            self.assertIn("if: ${{ !cancelled() && steps.ready.outcome == 'success' && env.CHECK_PETZ == 'true' }}",step)
            self.assertNotIn('continue-on-error',step)
        publish=next(s for s in steps if 'docker push' in s)
        # Only a publishing run pushes, and with no status function the implied success() requires every check to pass.
        self.assertEqual(re.findall(r'^\s*if:\s*(.*)$',publish,re.M),["env.PUBLISH == 'true'"])
        for word in ('always()','failure()','cancelled()','continue-on-error'):self.assertNotIn(word,publish)
        production=next(s for s in steps if s.startswith('Build the production image\n'))
        self.assertIn('docker buildx build',production)
        self.assertLess(workflow.index('--iphone webkit --packet-cache'),workflow.index(production))
        for browser in browsers:
            self.assertLess(steps.index(browser),steps.index(publish))

class PortableContracts(unittest.TestCase):
    def test_no_native_fixture_imports(self):
        self.assertFalse(any(isinstance(n,ast.ImportFrom) and n.module and n.module.split('.')[0] in ['petz','tests'] for n in ast.walk(TREE)))
        self.assertNotIn("request.get(origin+'/tests/",SOURCE)
    def test_exact_public_close_helpers(self):
        for name,file in [('request_close','native_manual_close.py'),('strict_close','check_browser_native_pig_environment.py')]:
            find=lambda tree:next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name==name)
            self.assertEqual(ast.dump(find(TREE)),ast.dump(find(ast.parse((ROOT/'tests'/'petz'/file).read_text()))))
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
        page.locator.assert_called_once_with('button[data-ui-control="toolbar.start"]')
        page.locator.return_value.click.assert_called_once_with(timeout=5000)
        page.evaluate.assert_not_called()

    def test_timeout_requires_observed_forward_phase(self):
        for phase in ('loading','initializing','playing'):
            with self.subTest(phase=phase):
                page=Mock();error=PlaywrightTimeoutError('Start disappeared during activation')
                page.locator.return_value.click.side_effect=error
                state={'phase':phase,'error':None};page.evaluate.return_value=state
                observer=Mock();result=request_start(page,on_timeout=observer)
                self.assertFalse(result['clicked']);self.assertEqual(result['progressedSnapshot'],state)
                observer.assert_called_once_with(state,error)
                page.locator.return_value.click.assert_called_once_with(timeout=5000)
                page.evaluate.assert_called_once_with('entryModule.applicationSession.snapshot()')

    def test_timeout_with_stalled_failed_missing_or_error_state_remains_failure(self):
        for state in ({'phase':'awaiting-audio'},{'phase':'idle'},{'phase':'failed'}, {},
                      {'phase':'playing','error':'broken'}, {'phase':'closed'}):
            with self.subTest(state=state):
                page=Mock();error=PlaywrightTimeoutError('blocked')
                page.locator.return_value.click.side_effect=error;page.evaluate.return_value=state
                observer=Mock()
                with self.assertRaises(PlaywrightTimeoutError) as raised:request_start(page,on_timeout=observer)
                self.assertIs(raised.exception,error);observer.assert_called_once_with(state,error)

    def test_other_click_errors_are_never_suppressed(self):
        page=Mock();page.locator.return_value.click.side_effect=RuntimeError('browser gone')
        with self.assertRaisesRegex(RuntimeError,'browser gone'):request_start(page)
        page.evaluate.assert_not_called()

    def test_failed_state_probe_is_not_treated_as_start_success(self):
        page=Mock();page.locator.return_value.click.side_effect=PlaywrightTimeoutError('timeout')
        page.evaluate.side_effect=RuntimeError('snapshot unavailable')
        with self.assertRaisesRegex(RuntimeError,'snapshot unavailable'):request_start(page)

    def test_mobile_start_uses_touch_and_requires_progress_if_control_disappears(self):
        page=Mock()
        self.assertEqual(request_start(page,touch=True),{'clicked':True})
        button=page.locator.return_value
        button.tap.assert_called_once_with(timeout=5000)
        button.click.assert_not_called()
        button.tap.side_effect=PlaywrightTimeoutError('Start disappeared before tap')
        page.evaluate.return_value={'phase':'initializing','error':None}
        self.assertEqual(request_start(page,touch=True)['progressedSnapshot'],page.evaluate.return_value)
        page.evaluate.return_value={'phase':'awaiting-audio'}
        with self.assertRaises(PlaywrightTimeoutError):
            request_start(page,touch=True)

class LicenceActionTests(unittest.TestCase):
    def test_child_uses_licence_readiness_gate(self):
        child=next(n for n in TREE.body if isinstance(n,ast.FunctionDef) and n.name=='child')
        calls=[n for n in ast.walk(child) if isinstance(n,ast.Call)]
        self.assertTrue(any(isinstance(n.func,ast.Name) and n.func.id=='wait_for_licence' for n in calls))
        self.assertFalse(any(isinstance(n.func,ast.Attribute) and n.func.attr=='inner_text' for n in calls))

    def test_licence_content_uses_retrying_assertion(self):
        panel=Mock()
        with patch.object(check_browser,'expect') as expect:
            check_browser.wait_for_licence(panel)
        expect.assert_called_once_with(panel)
        expect.return_value.to_contain_text.assert_called_once_with('Python 3.15',timeout=10000)
        panel.inner_text.assert_not_called()

    def test_missing_licence_content_remains_a_failure(self):
        panel=Mock()
        with patch.object(check_browser,'expect') as expect:
            expect.return_value.to_contain_text.side_effect=AssertionError('licence content missing')
            with self.assertRaisesRegex(AssertionError,'licence content missing'):
                check_browser.wait_for_licence(panel)

    def test_visible_licence_closes_through_public_button_before_detachment(self):
        page=Mock();panel=page.locator.return_value;panel.is_visible.return_value=True
        events=[]
        panel.get_by_role.return_value.click.side_effect=lambda:events.append('click')
        panel.wait_for.side_effect=lambda **kwargs:events.append(kwargs['state'])
        check_browser.close_licence(page)
        page.locator.assert_called_once_with('[data-licence=true]')
        panel.get_by_role.assert_called_once_with('button',name='OK',exact=True)
        panel.get_by_role.return_value.click.assert_called_once_with()
        self.assertEqual(events,['click','detached'])
        page.evaluate.assert_not_called()

    def test_absent_licence_does_not_click_or_wait(self):
        page=Mock();panel=page.locator.return_value;panel.is_visible.return_value=False
        panel.count.return_value=0
        check_browser.close_licence(page)
        panel.get_by_role.assert_not_called();panel.wait_for.assert_not_called()

    def test_licence_close_error_is_not_suppressed(self):
        page=Mock();panel=page.locator.return_value;panel.is_visible.return_value=True
        panel.get_by_role.return_value.click.side_effect=PlaywrightTimeoutError('Close blocked')
        with self.assertRaisesRegex(PlaywrightTimeoutError,'Close blocked'):
            check_browser.close_licence(page)

    def test_cleanup_dismisses_licence_before_file_exit_and_keeps_strict_gate(self):
        child=next(n for n in TREE.body if isinstance(n,ast.FunctionDef) and n.name=='child')
        closed=next(n for n in child.body if isinstance(n,ast.FunctionDef) and n.name=='closed')
        code=compile(ast.fix_missing_locations(ast.Module(body=[closed],type_ignores=[])),'actual-closed','exec')
        page=Mock();page.evaluate.side_effect=[{'phase':'playing'},{'phase':'closed','application':{'state':'invalid'}}]
        events=[]
        def strict(state):
            events.append('strict')
            check_browser.strict_close(state)
        state={'page':page,'close_licence':lambda page:events.append('licence'),
               'request_close':lambda page:events.append('exit'),'strict_close':strict,'time':Mock()}
        state['time'].monotonic.return_value=1
        exec(code,state)
        with self.assertRaises(AssertionError):state['closed']()
        self.assertEqual(events,['licence','exit','strict'])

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

    def test_audio_startup_failure_preserves_public_start_result(self):
        evidence={'browser':'firefox','runtime':'worker','failureStage':'page-startup',
                  'error':'Game startup timed out (phase=awaiting-audio)',
                  'startAction':{'clicked':True},
                  'failureSnapshot':{'phase':'awaiting-audio','error':None,'application':None}}
        with tempfile.TemporaryDirectory() as temp:
            code,output,_=self.run_parent(Path(temp)/'browser',evidence,'page-startup\n',1)
        self.assertEqual(code,1)
        self.assertIn('"startAction": {"clicked": true}',output)
        self.assertIn('awaiting-audio',output)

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
