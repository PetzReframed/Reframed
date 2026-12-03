"""Small fingerprints for the deterministic release replay gate."""
import copy
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from tests.petz import check_browser_controlled_room_replay as replay
from tests.petz.check_browser_controlled_room_replay import FIRST_MEASURED, compare, identity


def observed():
    end = FIRST_MEASURED + 2
    trace = [dict(update=u, tick=u, actors=dict(bytes=32, hash=u, canonical=u+3), display=dict(width=2, height=1, colors=2, hash=u + 1),
                  random=dict(draws=u, hash=u + 2)) for u in range(FIRST_MEASURED, end + 1)]
    return dict(updates=end, functionalTrace=trace, initialTick=0, finalTick=end, random=trace[-1]['random'],
                initialDisplay=trace[0]['display'], finalDisplay=trace[-1]['display'], publications=end,
                closed=dict(state='closed'),
                replay=dict(effective=dict(petCount=2, room='Family Room', roomSet='classic'),
                            admissions=[dict(update=3, command=10, slot=0), dict(update=41, command=11, slot=1)],
                            saved=[dict(command=c, writes=1, sha256=f'{c:064x}') for c in (10, 11)]))


class ControlledRoomReplay(unittest.TestCase):
    def test_allocation_window_waits_for_sampler_and_stops_before_close(self):
        first = replay.first_measured(replay.LARGE_YARD)
        start = dict(phase='start', update=first, tick=4091)
        stop = dict(phase='stop', update=first+60, tick=4151)
        profile = {'head': {'selfSize': 128, 'callFrame': {'url': 'worker.js', 'functionName': 'paint',
                                                            'lineNumber': 0, 'columnNumber': 0}}, 'samples': [{}]}
        for observed_end in (stop, dict(stop, update=first+61)):
            with self.subTest(observed_end=observed_end), tempfile.TemporaryDirectory() as temp:
                browser, page, session = Mock(), Mock(), Mock()
                events = []
                observations = iter([None, observed_end])
                def evaluate(script, boundary=None):
                    if boundary:
                        events.append('ack-' + boundary['phase'])
                        return
                    return {'boundary': next(observations), 'terminal': None}
                page.evaluate.side_effect = evaluate
                def command(method, *args):
                    events.append(method)
                    return {'profile': profile}
                session.send.side_effect = command
                session.detach.side_effect = lambda: events.append('detach')
                raw = Path(temp) / 'worker.heapprofile'
                with patch('tests.petz.worker_profile_session.WorkerProfileSession', return_value=session) as attach:
                    if observed_end == stop:
                        replay.sample_replay_worker(browser, page, 'http://127.0.0.1:9', raw, start, first, first+60)
                        self.assertTrue(raw.exists())
                        data = json.loads(raw.with_suffix('.json').read_text())
                        self.assertEqual((data['firstTick'], data['lastTick']), (4091, 4151))
                        self.assertEqual(data['lane']['firstMeasuredUpdate'], first+1)
                    else:
                        with self.assertRaisesRegex(RuntimeError, 'end boundary'):
                            replay.sample_replay_worker(browser, page, 'http://127.0.0.1:9', raw, start, first, first+60)
                        self.assertFalse(raw.exists())
                self.assertEqual(attach.call_args.args[1], 'http://127.0.0.1:9/tests/petz/browser-application-startup-worker.js')
                expected = ['HeapProfiler.enable', 'HeapProfiler.startSampling', 'ack-start', 'HeapProfiler.stopSampling',
                            'HeapProfiler.disable', 'detach']
                self.assertEqual(events, expected + (['ack-stop'] if observed_end == stop else []))
                page.wait_for_timeout.assert_called_once()
                page.wait_for_function.assert_not_called()

    def test_allocation_poll_reports_timeout_and_terminal_worker_error(self):
        start = dict(phase='start', update=531, tick=4091)
        page = Mock()
        page.evaluate.return_value = dict(boundary=None, terminal=None)
        with patch.object(replay.time, 'monotonic', side_effect=[10, 31]):
            with self.assertRaisesRegex(TimeoutError, '20s.*591.*4091'):
                replay.wait_allocation_end(page, start, 591, 20)
        page.evaluate.return_value = dict(boundary=None, terminal='worker crashed during native update')
        with self.assertRaisesRegex(RuntimeError, '591.*worker crashed during native update'):
            replay.wait_allocation_end(page, start, 591, 20)
        page.wait_for_timeout.assert_not_called()
        page.wait_for_function.assert_not_called()

    def test_yard_requires_eight_distinct_case_slots_saves_and_restored_scene(self):
        first = replay.first_measured(replay.YARD)
        row = observed()
        row['updates'] = first + 2
        for i, sample in enumerate(row['functionalTrace']):
            sample['update'] = first + i
        row['replay'] = dict(effective=dict(petCount=8, room='Back Yard', roomSet='restored'),
                             admissions=[dict(update=3+38*i, command=100+i, slot=i) for i in range(8)],
                             saved=[dict(command=100+i, writes=1, sha256=f'{100+i:064x}') for i in range(8)])
        identity(row, first + 2, replay.YARD)
        row['replay']['effective']['roomSet'] = 'classic'
        with self.assertRaisesRegex(ValueError, 'effective'):
            identity(row, first + 2, replay.YARD)
        row['replay']['effective']['roomSet'] = 'restored'
        row['replay']['admissions'][-1]['slot'] = 1
        with self.assertRaisesRegex(ValueError, 'Case admissions'):
            identity(row, first + 2, replay.YARD)

    def test_durations_exclude_start_boundary_and_do_not_participate_in_identity(self):
        row = observed()
        row['updateDurationsMilliseconds'] = [1000] * FIRST_MEASURED + [17, 31]
        other = copy.deepcopy(row)
        other['updateDurationsMilliseconds'][-1] = 999
        compare(identity(row, row['updates']), identity(other, other['updates']), 'different clocks')
        self.assertEqual(replay.measured_durations(row, row['updates']), [17, 31])
        end = FIRST_MEASURED + 120
        row.update(updates=end, updateDurationsMilliseconds=list(range(end)))
        self.assertEqual(replay.measured_durations(row, end), list(range(FIRST_MEASURED, end)))

    def test_invalid_durations_fail_even_with_a_valid_fingerprint(self):
        row = observed()
        for tail in ([1], [2, -1], [2, float('nan')], [float('inf'), 2], [False, 2]):
            with self.subTest(tail=tail):
                row['updateDurationsMilliseconds'] = [0] * FIRST_MEASURED + tail
                with self.assertRaisesRegex(ValueError, 'completed native update'):
                    replay.measured_durations(row, row['updates'])

    def test_repeat_timings_pair_same_runtime_and_update(self):
        lanes = {}
        for suffix in ('main', 'worker'):
            extra = 0 if suffix == 'main' else 20
            for k, values in [('A1', [1, 10, 20]), ('B1', [12, 11, 19]), ('A2', [5, 6, 8]), ('B2', [6, 7, 9])]:
                lanes[k + '-' + suffix] = [v + extra for v in values]
        timing = replay.matched_timings(lanes, True)
        self.assertEqual(timing['firstUpdate'], FIRST_MEASURED + 1)
        self.assertEqual(timing['lastUpdate'], FIRST_MEASURED + 3)
        self.assertEqual(timing['summaries']['A1-worker'], dict(p50Ms=30, p95Ms=40, totalMs=91))
        first = timing['comparisons']['B1-main minus A1-main']
        self.assertEqual(first['summaryDelta'], dict(p50Ms=2, p95Ms=-1, totalMs=11))
        self.assertEqual(first['matchedUpdateDelta'], dict(p50Ms=1, p95Ms=11, totalMs=11))
        self.assertEqual(timing['comparisons']['B2-worker minus A2-worker']['matchedUpdateDelta']['p95Ms'], 1)

    def test_bounded_bundle_uses_preconverted_application_fonts(self):
        names = ['Alley Cat.cat', 'Dalmatian.dog', 'B+W Shorthair.cat', 'Siamese.cat']
        assets = SimpleNamespace(breeds={i: (None, Path(name)) for i, name in enumerate(names)})
        fonts = dict(format='petz-gdi-font-v1', fonts=[{'face': 'System'}],
                     coverageLevels=[0, 255], channelTransfer='')
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'native-application-fonts.json').write_text(json.dumps(fonts), encoding='utf-8')
            with (patch.object(replay, 'ASSET_ROOT', root), patch.object(replay, 'build_pets', return_value=[]),
                  patch.object(replay, 'load_project_assets', return_value=assets),
                  patch.object(replay, 'application_startup_payload') as payload,
                  patch.object(replay, 'export_application_bundle') as export):
                _, bundle = replay.prepare(root)
            payload.assert_called_once_with(assets, breed_ids=list(range(4)), fonts=fonts)
            export.assert_called_once_with(payload.return_value, bundle)

    def test_identical_observations(self):
        row = observed()
        compare(identity(row, row['updates']), identity(copy.deepcopy(row), row['updates']), 'worker')

    def test_shared_observer_must_emit_typed_hashes_and_saved_file_digest(self):
        for group, field, bad in [('actors', 'hash', None), ('actors', 'canonical', -1),
                                  ('display', 'hash', True), ('random', 'hash', 1.0), ('random', 'draws', False)]:
            with self.subTest(group=group, field=field):
                row = observed()
                obj = row['functionalTrace'][1][group]
                if bad is None:
                    del obj[field]
                else:
                    obj[field] = bad
                with self.assertRaisesRegex(ValueError, field):
                    identity(row, row['updates'])
        for group in ('initialDisplay', 'finalDisplay', 'random'):
            with self.subTest(group=group):
                row = observed()
                row[group] = dict(row[group], hash=2**32)
                with self.assertRaisesRegex(ValueError, 'fingerprint'):
                    identity(row, row['updates'])
        for digest in (None, 123, 'a'*63, 'g'*64):
            with self.subTest(digest=digest):
                row = observed()
                saved = row['replay']['saved'][0]
                if digest is None:
                    del saved['sha256']
                else:
                    saved['sha256'] = digest
                with self.assertRaisesRegex(ValueError, 'SHA-256'):
                    identity(row, row['updates'])

    def test_interior_divergence_even_if_endpoint_reconverges(self):
        row = observed()
        for field in ('actors', 'display', 'random'):
            with self.subTest(field=field):
                other = copy.deepcopy(row)
                other['functionalTrace'][1][field]['hash'] ^= 1
                with self.assertRaisesRegex(ValueError, f'worker: update {FIRST_MEASURED + 1} differs.*{field}'):
                    compare(identity(row, row['updates']), identity(other, row['updates']), 'worker')

    def test_missing_boundary_or_second_save(self):
        row = observed()
        row['functionalTrace'].pop(1)
        with self.assertRaisesRegex(ValueError, 'Missing measured update'):
            identity(row, row['updates'])
        row = observed()
        row['replay']['saved'][1]['writes'] = 0
        with self.assertRaisesRegex(ValueError, 'saved pets'):
            identity(row, row['updates'])
