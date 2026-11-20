"""Bounded checker process evidence; no browser, assets, or subprocess launches."""
import contextlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
from tests.petz import check_browser_native_editor_invalid_media as checker


class EditorInvalidMediaWatchdogTests(unittest.TestCase):
    def run_case(self, waits, poll, cleanup_error=None, platform='win32', metadata_error=False):
        process = Mock(pid=12345)
        process.wait.side_effect = waits
        if isinstance(poll,list):process.poll.side_effect=poll
        else:process.poll.return_value = poll
        with tempfile.TemporaryDirectory() as root:
            args = SimpleNamespace(out=Path(root)/'result', runtime='worker')
            write_text = Path.write_text
            def write(path, *args, **kwargs):
                if metadata_error and path.name == 'process.json':raise OSError('metadata disk failure')
                return write_text(path, *args, **kwargs)
            with patch.object(Path, 'write_text', write), \
                 patch.object(checker.subprocess, 'Popen', return_value=process) as launch, \
                 patch.object(checker.subprocess, 'run', side_effect=cleanup_error) as kill, \
                 patch.object(checker.os, 'killpg', side_effect=cleanup_error, create=True) as killpg, \
                 patch.object(checker.signal, 'SIGKILL', 9, create=True), \
                 patch.object(checker.sys, 'platform', platform), contextlib.redirect_stdout(io.StringIO()):
                result = checker.run_bounded(args)
            terminal = json.loads((args.out/'terminal.json').read_text())
        return result, terminal, launch, kill, killpg, process

    def test_success_keeps_terminal_without_cleanup(self):
        result, terminal, launch, kill, killpg, process = self.run_case([0], 0)
        self.assertEqual(result, 0)
        self.assertEqual(terminal['exitCode'], 0)
        self.assertFalse(terminal['childStillLive'])
        self.assertFalse(terminal['watchdog'])
        self.assertEqual(terminal['cleanupErrors'], [])
        kill.assert_not_called()
        killpg.assert_not_called()
        process.wait.assert_called_once_with(timeout=180)

    def test_windows_cleanup_and_final_wait_timeouts_still_record_live_child(self):
        timeout = subprocess.TimeoutExpired('owned child', 180)
        result, terminal, launch, kill, killpg, process = self.run_case([timeout, timeout], None, timeout)
        self.assertNotEqual(result, 0)
        self.assertIsNone(terminal['exitCode'])
        self.assertTrue(terminal['childStillLive'])
        self.assertTrue(terminal['watchdog'])
        self.assertEqual(len(terminal['cleanupErrors']), 2)
        kill.assert_called_once_with(['taskkill', '/PID', '12345', '/T', '/F'], capture_output=True, timeout=15, check=True)
        self.assertEqual(process.wait.call_args_list[-1].kwargs, {'timeout': 20})
        killpg.assert_not_called()

    def test_posix_cleanup_failure_records_reaped_child(self):
        timeout = subprocess.TimeoutExpired('owned child', 180)
        result, terminal, launch, kill, killpg, process = self.run_case([timeout, -9], [None,-9], PermissionError('denied'), 'linux')
        self.assertNotEqual(result, 0)
        self.assertFalse(terminal['childStillLive'])
        self.assertEqual(terminal['exitCode'], -9)
        self.assertEqual(len(terminal['cleanupErrors']), 1)
        self.assertTrue(launch.call_args.kwargs['start_new_session'])
        killpg.assert_called_once_with(12345, 9)
        kill.assert_not_called()

    def test_metadata_failure_still_terminates_owned_child_and_records_result(self):
        result, terminal, launch, kill, killpg, process = self.run_case([-9], [None,-9], metadata_error=True)
        self.assertNotEqual(result, 0)
        self.assertFalse(terminal['childStillLive'])
        self.assertIn('metadata disk failure', terminal['cleanupErrors'][0])
        kill.assert_called_once()
        process.wait.assert_called_once_with(timeout=20)

    def test_taskkill_nonzero_is_recorded(self):
        timeout = subprocess.TimeoutExpired('owned child', 180)
        result, terminal, launch, kill, killpg, process = self.run_case([timeout, -9], [None,-9], subprocess.CalledProcessError(1,'taskkill'))
        self.assertNotEqual(result, 0)
        self.assertIn('CalledProcessError', terminal['cleanupErrors'][0])

    def test_missing_posix_group_is_benign_only_after_child_exit(self):
        timeout = subprocess.TimeoutExpired('owned child', 180)
        for exited in (False, True):
            with self.subTest(exited=exited):
                polls = [None, -9, -9] if exited else None
                waits = [timeout, -9] if exited else [timeout, timeout]
                result, terminal, launch, kill, killpg, process = self.run_case(waits, polls, ProcessLookupError('gone'), 'linux')
                self.assertNotEqual(result, 0)
                self.assertEqual(terminal['childStillLive'], not exited)
                self.assertEqual(len(terminal['cleanupErrors']), 0 if exited else 2)


if __name__ == '__main__':
    unittest.main()
