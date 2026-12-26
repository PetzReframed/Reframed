from pathlib import Path
import shlex
from subprocess import CompletedProcess, TimeoutExpired
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from tools.shared.retry_hdiutil import TIMEOUT_SECONDS, install, run


class HdiutilRetryTests(TestCase):
    def test_busy_create_retries_only_image_creation(self):
        failed = CompletedProcess([], 1, b'', b'hdiutil: create failed - Resource busy\n')
        success = CompletedProcess([], 0, b'created\n', b'')
        with patch('tools.shared.retry_hdiutil.subprocess.run', side_effect=[failed, success]) as launch, patch(
            'tools.shared.retry_hdiutil.time.sleep'
        ) as sleep:
            self.assertEqual(run('hdiutil', ['create', '-srcfolder', 'bundle', 'image.dmg']), 0)
        self.assertEqual(launch.call_args_list[0].args[0], ['hdiutil', 'create', '-srcfolder', 'bundle', 'image.dmg'])
        self.assertEqual(launch.call_args_list[1].args[0], ['hdiutil', 'create', '-ov', '-srcfolder', 'bundle', 'image.dmg'])
        sleep.assert_called_once_with(2)

    def test_busy_create_is_bounded_and_keeps_original_target(self):
        failure = CompletedProcess([], 16, b'', b'Resource busy\n')
        with patch('tools.shared.retry_hdiutil.subprocess.run', return_value=failure) as launch, patch(
            'tools.shared.retry_hdiutil.time.sleep'
        ) as sleep:
            self.assertEqual(run('hdiutil', ['create', '-ov', 'image.dmg']), 16)
        self.assertEqual(launch.call_count, 4)
        self.assertTrue(all(call.args[0] == ['hdiutil', 'create', '-ov', 'image.dmg'] for call in launch.call_args_list))
        self.assertEqual([call.args[0] for call in sleep.call_args_list], [2, 4, 8])

    def test_other_failures_and_other_operations_are_not_retried(self):
        for command, message in [('create', b'Permission denied'), ('detach', b'Resource busy'), ('attach', b'Resource busy'), ('convert', b'Resource busy')]:
            with self.subTest(command=command), patch('tools.shared.retry_hdiutil.subprocess.run',
                    return_value=CompletedProcess([], 1, b'', message)) as launch, patch('tools.shared.retry_hdiutil.time.sleep') as sleep:
                self.assertEqual(run('hdiutil', [command, 'image.dmg']), 1)
                launch.assert_called_once()
                sleep.assert_not_called()

    def test_timeout_is_not_retried(self):
        with patch('tools.shared.retry_hdiutil.subprocess.run', side_effect=TimeoutExpired('hdiutil', TIMEOUT_SECONDS)) as launch:
            with self.assertRaises(TimeoutExpired):
                run('hdiutil', ['create', 'image.dmg'])
        launch.assert_called_once()
        self.assertEqual(launch.call_args.kwargs['timeout'], TIMEOUT_SECONDS)

    def test_wrapper_quotes_paths_and_cannot_wrap_itself(self):
        with TemporaryDirectory() as temp:
            folder = Path(temp) / 'dmg tools'
            command = str(Path(temp) / 'system tools' / 'hdiutil')
            with patch('tools.shared.retry_hdiutil.shutil.which', return_value=command):
                install(folder)
            script = (folder / 'hdiutil').read_text()
            self.assertEqual(shlex.split(script.splitlines()[1])[-2], command)
            self.assertTrue(script.endswith(' "$@"\n'))
            with patch('tools.shared.retry_hdiutil.shutil.which', return_value=str(folder / 'hdiutil')):
                with self.assertRaisesRegex(RuntimeError, 'before changing PATH'):
                    install(folder)
