import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from tests.petz import check_browser_many_pets as room
from tests.petz.room_allocation_profile import INTERVAL, MAJOR, MINOR, allocation_totals, sample_room_allocations


def node(name, url, size, *children):
    return dict(callFrame=dict(functionName=name, url=url, lineNumber=2, columnNumber=1),
                selfSize=size, children=children)


PROFILE = dict(head=node('(root)', '', 0, node('paint', 'game.js', 60),
                         node('update', 'game.js', 50, node('paint', 'game.js', 40)),
                         node('poll', 'probe.js', 5)), samples=[dict(size=4000, nodeId=1, ordinal=1)])


class AllocationTests(unittest.TestCase):
    def test_observer_subtrees_include_nested_callbacks_once_and_preserve_siblings(self):
        fixture = 'http://127.0.0.1:8182/tests/petz/browser-application-startup-fixture.mjs'
        head = node('(root)', '', 0,
                    node('observe', fixture, 0, node('next', '', 19),
                         node('callback', 'game.js', 7, node('displaySnapshot', fixture, 3))),
                    node('displaySnapshot', fixture, 5, node('callback', 'game.js', 11)),
                    node('callback', 'game.js', 13), node('setup', fixture, 17),
                    node('observe', fixture.replace('/tests/', '/extra/tests/'), 23),
                    node('displaySnapshot', 'game.js', 29), node('observe', '', 31))
        totals = allocation_totals({'head': head, 'samples': []})
        self.assertEqual(totals['replayObserverBytes'], 45)
        self.assertEqual(totals['outsideReplayObserverBytes'], 113)
        self.assertEqual(totals['attributedBytes'], 158)
        self.assertEqual(sum(row['bytes'] for row in totals['sources']), 158)
        self.assertEqual(sum(row['bytes'] for row in totals['functions']), 158)

    def test_empty_allocation_profile(self):
        totals = allocation_totals({'head': node('(root)', '', 0), 'samples': []})
        self.assertEqual([totals[k] for k in ('attributedBytes', 'replayObserverBytes', 'outsideReplayObserverBytes')], [0, 0, 0])

    def test_optional_cdp_failure_preserves_completed_room_metrics(self):
        game = Mock(runtime='worker')
        row = {'pets': 12, 'presentationFps': 60, 'fps': 38.5, 'cpuProfile': 'worker-room.cpuprofile'}
        completed = dict(row)
        with patch.object(room, 'profile_room', side_effect=RuntimeError('CDP failed')):
            room.record_room_allocations(game, Path('room'), row, 'Back Yard', 'restored-yard', 200, 90, Mock())
        self.assertEqual(row, {**completed, 'allocationProfile': {'error': 'CDP failed'}})

    def test_worker_session_window_and_aggregated_self_bytes(self):
        worker = SimpleNamespace(url='application-worker.js')
        game = Mock(runtime='worker')
        game.tick.side_effect = [10, 73]
        session = Mock()
        session.send.side_effect = lambda command, *args: {'profile': PROFILE} if command.endswith('stopSampling') else {}
        lane = {'room': 'Back Yard', 'pets': 12, 'presentationFps': 60}
        with tempfile.TemporaryDirectory() as tmp, patch.object(room, 'application_worker', return_value=worker), \
                patch('tests.petz.worker_profile_session.WorkerProfileSession', return_value=session) as attach:
            path = Path(tmp) / 'worker-room-allocations.heapprofile'
            result = room.profile_room(game, path, 160, 90, allocation_lane=lane)
            attach.assert_called_once_with(game.browser.new_browser_cdp_session.return_value, worker.url, game.page.wait_for_timeout)
            summary = json.loads(path.with_suffix('.json').read_text())
            self.assertEqual(json.loads(path.read_text())['samples'], PROFILE['samples'])
        self.assertEqual(summary['lane'], lane)
        self.assertEqual(summary['attributedBytes'], 155)
        self.assertEqual((result['replayObserverBytes'], result['outsideReplayObserverBytes']), (0, 155))
        self.assertEqual((summary['replayObserverBytes'], summary['outsideReplayObserverBytes']), (0, 155))
        self.assertEqual(summary['sources'], [{'url': 'game.js', 'bytes': 150}, {'url': 'probe.js', 'bytes': 5}])
        self.assertEqual(summary['functions'][0]['name'], 'paint')
        self.assertEqual(summary['functions'][0]['bytes'], 100)
        self.assertEqual(result['samples'], 1)
        self.assertEqual(summary['samplingIntervalBytes'], INTERVAL)
        self.assertEqual(summary['acceptedCollectionFlags'], [MAJOR, MINOR])
        self.assertEqual((summary['firstTick'], summary['lastTick']), (10, 73))
        game.wait.assert_called_once_with(60, timeout=20)
        self.assertEqual([c.args[0] for c in session.send.call_args_list], ['HeapProfiler.enable', 'HeapProfiler.startSampling',
                         'HeapProfiler.stopSampling', 'HeapProfiler.disable'])
        session.detach.assert_called_once_with()

    def test_backend_without_collection_flags_reports_accepted_mode(self):
        game, session = Mock(runtime='main'), Mock()
        game.tick.side_effect = [1, 4]
        def send(command, params=None):
            if command.endswith('startSampling') and (MAJOR in params or MINOR in params):
                raise ValueError('Invalid parameters')
            return {'profile': PROFILE}
        session.send.side_effect = send
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'main.heapprofile'
            sample_room_allocations(session, game, path, 3, 2)
            self.assertEqual(json.loads(path.with_suffix('.json').read_text())['acceptedCollectionFlags'], [])
        self.assertEqual(session.send.call_args_list[-3].args[1], {'samplingInterval': INTERVAL})
        game.wait.assert_called_once_with(3, timeout=2)

    def test_acquisition_and_sampling_failures_release_owned_resources(self):
        for failure in ('HeapProfiler.enable', 'HeapProfiler.startSampling', 'wait', 'HeapProfiler.stopSampling'):
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as tmp:
                game, session = Mock(runtime='worker'), Mock()
                def send(command, *args):
                    if command == failure or (failure == 'wait' and command.endswith('stopSampling')):
                        raise RuntimeError(command)
                    return {'profile': PROFILE}
                session.send.side_effect = send
                if failure == 'wait':
                    game.wait.side_effect = RuntimeError('wait')
                path = Path(tmp) / 'never.heapprofile'
                with self.assertRaisesRegex(RuntimeError, failure):
                    sample_room_allocations(session, game, path, 4, 2)
                session.detach.assert_called_once_with()
                commands = [c.args[0] for c in session.send.call_args_list]
                self.assertEqual('HeapProfiler.stopSampling' in commands, failure in ('wait', 'HeapProfiler.stopSampling'))
                self.assertEqual('HeapProfiler.disable' in commands, failure != 'HeapProfiler.enable')
                self.assertFalse(path.exists())


if __name__ == '__main__':
    unittest.main()
