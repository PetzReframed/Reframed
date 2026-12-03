import json
import unittest
from unittest.mock import Mock, patch

from tests.petz.worker_profile_session import WorkerProfileSession


class WorkerProfileSessionTests(unittest.TestCase):
    def test_profile_commands_reach_only_the_application_worker(self):
        url = 'http://127.0.0.1:8181/petz/browser-native-application-worker.js'
        cdp = Mock()
        events = []

        def send(method, params=None):
            if method == 'Target.getTargets':
                return {'targetInfos': [
                    {'type': 'worker', 'url': url + '?other', 'targetId': 'other'},
                    {'type': 'page', 'url': url, 'targetId': 'page'},
                    {'type': 'worker', 'url': url, 'targetId': 'application'},
                ]}
            if method == 'Target.attachToTarget':
                self.assertEqual(params, {'targetId': 'application', 'flatten': False})
                return {'sessionId': 'simulation'}
            if method == 'Target.sendMessageToTarget':
                self.assertEqual(params['sessionId'], 'simulation')
                command = json.loads(params['message'])
                self.assertEqual(command, {'id': 1, 'method': 'Profiler.stop', 'params': {}})
                events.extend([
                    ('other', {'id': 1, 'error': 'other target'}),
                    ('simulation', {'id': 2, 'error': 'other command'}),
                    ('simulation', {'id': 1, 'result': {'profile': {'samples': [7]}}}),
                ])

        def pump(_ms):
            session_id, message = events.pop(0)
            cdp.on.call_args.args[1]({'sessionId': session_id, 'message': json.dumps(message)})

        cdp.send.side_effect = send
        session = WorkerProfileSession(cdp, url, pump)
        self.assertEqual(session.send('Profiler.stop')['profile']['samples'], [7])
        session.detach()
        cdp.send.assert_called_with('Target.detachFromTarget', {'sessionId': 'simulation'})
        cdp.detach.assert_called_once()

    def test_missing_or_ambiguous_target_is_rejected_before_attachment(self):
        for targets in [[], [{'type': 'worker', 'url': 'script', 'targetId': str(i)} for i in range(2)]]:
            cdp = Mock()
            cdp.send.return_value = {'targetInfos': targets}
            with self.assertRaisesRegex(ValueError, 'one Application worker'):
                WorkerProfileSession(cdp, 'script', Mock())
            cdp.send.assert_called_once_with('Target.getTargets')

    def test_missing_response_obeys_the_worker_command_deadline(self):
        cdp = Mock()
        cdp.send.side_effect = [{'targetInfos': [{'type': 'worker', 'url': 'script', 'targetId': 'target'}]},
                                {'sessionId': 'simulation'}, {}]
        session = WorkerProfileSession(cdp, 'script', Mock())
        with patch('tests.petz.worker_profile_session.time.monotonic', side_effect=[0, 11]):
            with self.assertRaisesRegex(TimeoutError, 'Profiler.start'):
                session.send('Profiler.start')
        session.wait.assert_not_called()
