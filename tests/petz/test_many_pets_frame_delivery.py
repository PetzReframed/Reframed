import unittest
from io import BytesIO
from unittest.mock import Mock, patch

from tests.petz.many_pets_frame_delivery import frame_delivery, paired_frame_delivery, visible_frame_pacing, update_budget
from tests.petz.room_performance_server import runtime_evidence


class ManyPetsFrameDeliveryTests(unittest.TestCase):
    def test_one_adoption_in_a_pair_leaves_one_preview_for_the_last_round(self):
        from tests.petz.check_browser_many_pets import Game, INSERT

        game = Mock()
        game.area.side_effect = ['Adoption Center', 'Adoption Center', 'Family Room'] * 2
        game.native.return_value = {'x': 20, 'y': 10}
        game.page.locator.return_value.last.get_attribute.return_value = '163'
        game.state.side_effect = [{'roster': [1]}, {'roster': [1, 2]}]
        self.assertEqual(len(Game.adopt(game, 2, [5, 6])), 2)
        previews = [args[1] for args, _ in game.native.call_args_list if args[0] == INSERT]
        self.assertEqual(previews, [[0, 5], [1, 6], [0, 6]])

    def test_pointer_moves_wait_for_the_worker_to_sample_the_previous_position(self):
        from tests.petz.check_browser_many_pets import measure_pointer_response

        game = Mock()
        starts, ends = [], []
        game.page.evaluate_handle.return_value.evaluate.return_value = starts
        game.native.side_effect = [None, ends]

        def move(x, y):
            if x != 180:  # exclude the initial position
                self.assertEqual(len(starts), len(ends))
                starts.append(len(starts) * 1000)

        def after_ticks(ticks):
            if starts and len(starts) != 10:
                ends.append(starts[-1] + 150)

        def sampled(page, source, count):
            self.assertEqual(count, len(starts))
            return len(ends) >= count

        game.page.mouse.move.side_effect = move
        game.wait.side_effect = after_ticks
        game.page.wait_for_timeout.side_effect = lambda ms: ends.append(starts[-1] + 900) if ms == 50 else None
        with patch('tests.petz.native_application_context.native', side_effect=sampled):
            result = measure_pointer_response(game, 800)
        self.assertEqual(result['samplesMs'], [150] * 9 + [900, 150, 150])

    def test_cpu_profile_stops_at_the_update_or_time_limit_and_rejects_stalls(self):
        from tests.petz.check_browser_many_pets import sample_cpu_ticks

        game = Mock()
        game.tick.return_value = 10
        with patch('tests.petz.check_browser_many_pets.time') as clock:
            clock.monotonic.side_effect = [0, 1, 4]
            game.check.side_effect = [{'tick': 11}, {'tick': 12}]
            self.assertEqual(sample_cpu_ticks(game, 180, 4), 2)
            clock.monotonic.side_effect = [0]
            game.check.side_effect = [{'tick': 191}]
            self.assertEqual(sample_cpu_ticks(game, 180, 4), 181)
            clock.monotonic.side_effect = [0, 4]
            game.check.side_effect = [{'tick': 10}]
            with self.assertRaisesRegex(AssertionError, 'no updates'):
                sample_cpu_ticks(game, 180, 4)
            clock.monotonic.side_effect = [0]
            game.check.side_effect = RuntimeError('worker closed')
            with self.assertRaisesRegex(RuntimeError, 'worker closed'):
                sample_cpu_ticks(game, 180, 4)

    def test_frame_cost_is_subtracted_from_its_own_tick(self):
        # The slowest frame and the slowest non-frame work are on different ticks.
        budget = update_budget([90, 70, 50], [60, 10, 0])
        self.assertEqual(budget['publication'], dict(medianMs=10, p95Ms=60, over50Ms=1))
        self.assertEqual(budget['slowest'], dict(index=0, totalMs=90, publicationMs=60, outsidePublicationMs=30))
        split = update_budget([48, 60, 50], [45, 21, 0])
        self.assertEqual(split['slowest'], dict(index=1, totalMs=60, publicationMs=21, outsidePublicationMs=39))
        self.assertEqual(budget['outsidePublication'], dict(medianMs=50, p95Ms=60, over50Ms=1))
        with self.assertRaises(ValueError):
            update_budget([90], [])
        with self.assertRaises(ValueError):
            update_budget([40], [41])

    def test_rain_observation_waits_for_busy_read_only(self):
        from tests.petz.check_browser_many_pets import yard_rain

        game = Mock()
        room = dict(name='Back Yard', weather=dict(mode='rain'), time=dict(mode='day'))
        state = dict(cheats=dict(room=room), rainMaker=dict(active=True, suppressed=False, count=320),
                     rain=1, snow=0, night=0)
        game.native.side_effect = [None, state, 21]
        self.assertEqual(yard_rain(game)['activeRainParticles'], 21)
        game.page.wait_for_timeout.assert_called_once_with(100)
        game.native.side_effect = [dict(state, rain=0)]
        self.assertIsNone(yard_rain(game))
        game.native.side_effect = RuntimeError('unavailable')
        with self.assertRaisesRegex(RuntimeError, 'unavailable'):
            yard_rain(game)
        game.native.side_effect = None
        game.native.return_value = None
        with self.assertRaisesRegex(AssertionError, 'busy'):
            yard_rain(game)

    def test_served_release_requires_both_transforms_and_a_browser_fixture(self):
        source = b'export function createNativeHeapRecordViews() {}'
        first = b'const RELEASE_FIELD_ACCESSORS = new Map('
        second = b'const RELEASE_FUDGER_ALIASES = ['
        fixture = b"import {createNativeApplicationUpdate} from '/petz/native-application-update.js'"
        for data, release, expected in [(source, False, []), (source + first + second, True, ['record-accessors', 'fudger-aliases'])]:
            with patch('tests.petz.room_performance_server.urlopen', side_effect=[BytesIO(data), BytesIO(fixture)]):
                self.assertEqual(runtime_evidence('http://127.0.0.1', release)['passes'], expected)
        for data, release, served_fixture in [(source, True, fixture), (source + first, True, fixture),
                                               (source + first + second, False, fixture), (source, False, b'not found')]:
            with patch('tests.petz.room_performance_server.urlopen', side_effect=[BytesIO(data), BytesIO(served_fixture)]):
                with self.assertRaises(ValueError):
                    runtime_evidence('http://127.0.0.1', release)

    def test_worker_comparison_restores_the_same_household_and_keeps_all_counts(self):
        for counts in ([2, 10], [2, 10, 20, 50]):
            with self.subTest(counts=counts):
                self.check_worker_comparison(counts)

    def check_worker_comparison(self, expected_counts):
        import json
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from tests.petz import check_browser_many_pets as runner

        baseline = 'http://127.0.0.1:8181'
        origins = []

        def measure(browser, origin, runtimes, counts, settle, updates, seconds, log, directory, *, shared, **options):
            self.assertFalse(options['profile_worker'] or options['profile_main'])
            if not origins:
                shared.update(household=[{'id': i} for i in range(max(counts))])
            origins.append(origin)
            ids = [p['id'] for p in shared.pop('household')] if len(origins) > 1 else list(range(max(counts)))
            self.assertEqual(ids, list(range(max(expected_counts))))
            return dict(status='passed', counts=counts, runtimes=runtimes, presentationFps=options['rates'],
                        settle=settle, updates=updates, seconds=seconds, householdIds=ids, petsByCount={str(n): ids[:n] for n in counts},
                        roomOptions={'room': options['workload']}, served={'modules': 'release', 'origin': origin},
                        rows=[dict(runtime='worker', presentationFps=20, pets=n, fps=19, tps=19, updateP95=52, intervalP95=54)
                              for n in counts])

        with TemporaryDirectory() as tmp:
            out = Path(tmp) / 'runs'
            args = ['check', '--measure', ','.join(map(str, expected_counts)), '--fps', '20', '--repeat-worker-20', '--release',
                    '--baseline-origin', baseline, '--out', str(out)]
            with (patch('sys.argv', args), patch.object(runner, 'room_server') as server,
                  patch.object(runner, 'sync_playwright'), patch.object(runner, 'runtime_config'),
                  patch.object(runner, 'measure', measure), patch('builtins.print')):
                server.return_value.server_port = 8182
                runner.main()
            report = json.loads((out / 'result.json').read_text())
        candidate = 'http://127.0.0.1:8182'
        self.assertEqual(origins, [baseline, candidate, candidate, baseline])
        self.assertEqual(list(report['workerRepeats']), ['A1', 'B1', 'B2', 'A2'])
        for rows in report['workerRepeats'].values():
            self.assertEqual([row['pets'] for row in rows], expected_counts)

    def test_linux_samples_exclude_guest_ticks_and_shared_browser_pages(self):
        from tests.petz import check_browser_many_pets as runner

        browser = Mock()
        cdp = browser.new_browser_cdp_session.return_value
        cdp.send.return_value = {'processInfo': [{'id': 1}, {'id': 2}, {'id': 1}]}
        samples = ['cpu  100 0 50 250 0 0 0 0 0 0', 'cpu  120 0 60 310 10 0 0 0 5 0',
                   'Private_Clean: 1024 kB\nShared_Clean: 4096 kB', 'Private_Dirty: 2048 kB']
        with (patch.object(runner.sys, 'platform', 'linux'), patch.object(runner.time, 'sleep'),
              patch.object(runner.Path, 'read_text', side_effect=samples)):
            self.assertEqual(runner.machine_load(), 30)
            self.assertEqual(runner.edge_private_mb(browser), 3)
        cdp.detach.assert_called_once()

    def test_paired_lanes_match_pet_bytes_and_settings_independently_of_output_order(self):
        run = dict(status='passed', counts=[2], runtimes=['main'], presentationFps=[20, 60],
                   settle=4, updates=10, seconds=3, householdIds=['hash1', 'hash2'], petsByCount={'2': [0, 1]},
                   roomOptions={'room': 'Back Yard', 'weather': 'rain', 'time': 'day'}, served={'modules': 'release', 'sha256': 'before'})
        first = dict(runtime='main', pets=2, presentationFps=20, fps=18.5, tps=20, updateP95=35, intervalP95=None)
        second = {**first, 'presentationFps': 60, 'fps': 46}
        before = {**run, 'rows': [first, second]}
        after = {**run, 'rows': [{**second, 'fps': 48, 'updateP95': 32}, first], 'served': {'modules': 'release', 'sha256': 'after'}}
        report = paired_frame_delivery(before, after)
        self.assertNotIn('overBudgetPct', report['rows'][0])
        timed = paired_frame_delivery(
            {**before, 'rows': [dict(first, updates=120, overBudgetUpdates=30), second]},
            {**after, 'rows': [dict(first, updates=125, overBudgetUpdates=10), second]})
        self.assertEqual(timed['rows'][0]['overBudgetPct'], {'before': 25, 'after': 8, 'delta': -17})
        empty = paired_frame_delivery(
            {**before, 'rows': [dict(first, updates=0, overBudgetUpdates=0), second]},
            {**after, 'rows': [dict(first, updates=125, overBudgetUpdates=10), second]})
        self.assertNotIn('overBudgetPct', empty['rows'][0])
        paired = {**first, 'visibleFramePacing': {'p95Ms': 45}}
        changed = {**first, 'visibleFramePacing': {'p95Ms': 33}}
        with self.assertRaisesRegex(ValueError, 'Only one'):
            paired_frame_delivery({**before, 'rows': [paired, second]}, after)
        sampled = paired_frame_delivery({**before, 'rows': [paired, second]}, {**after, 'rows': [changed, second]})
        self.assertEqual(sampled['rows'][0]['visibleFramePacing'], {'before': {'p95Ms': 45}, 'after': {'p95Ms': 33}})
        self.assertEqual(report['served'], {'before': before['served'], 'after': after['served']})
        rows = report['rows']
        self.assertEqual(rows[1]['fps'], {'before': 46, 'after': 48, 'delta': 2})
        self.assertEqual(rows[1]['updateP95']['delta'], -3)
        self.assertIsNone(rows[0]['intervalP95']['delta'])
        for invalid in ({'householdIds': ['other']}, {'rows': [first, first]}, {'rows': [first]},
                        {'roomOptions': {'room': 'Family Room'}}, {'served': {'modules': 'source'}}):
            with self.assertRaises(ValueError):
                paired_frame_delivery(before, {**after, **invalid})

    def test_window_uses_elapsed_page_time_and_separates_native_publications_from_in_between_frames(self):
        before = dict(ms=900, ticks=20, frames=25, published=15, presented=10, skipped=4)
        after = dict(ms=2400, ticks=50, frames=101, published=45, presented=37, skipped=8)
        self.assertEqual(frame_delivery(before, after), {
            'wall': 1.5, 'fps': 50.67, 'tps': 20, 'ticks': 30, 'frames': 76,
            'delivery': {'published': 30, 'presented': 27, 'skipped': 4},
        })

    def test_visible_frame_pacing_includes_stalls_and_reports_coalesced_frames(self):
        sample = dict(gaps=[16, 33, 51, 120], observations=5, coalesced=2,
                      hidden=False, restarted=False, first=90, last=310)
        self.assertEqual(visible_frame_pacing(sample), {
            'observations': 5, 'coalesced': 2, 'p50Ms': 33, 'p95Ms': 120,
            'p99Ms': 120, 'maxMs': 120, 'over50Ms': 2, 'over100Ms': 1})
        for invalid in ({'observations': 6}, {'last': 200}, {'hidden': True},
                        {'restarted': True}, {'gaps': [16, float('nan'), 51, 120]}):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                visible_frame_pacing({**sample, **invalid})
        empty = visible_frame_pacing({**sample, 'gaps': [], 'observations': 0, 'first': None, 'last': None})
        self.assertIsNone(empty['p95Ms'])

    def test_empty_delivery_is_visible_and_restarted_counters_are_rejected(self):
        before = dict(ms=100, ticks=5, frames=7, published=5, presented=3, skipped=1)
        self.assertEqual(frame_delivery(before, {**before, 'ms': 200})['fps'], 0)
        with self.assertRaisesRegex(ValueError, 'restarted'):
            frame_delivery(before, {**before, 'ms': 200, 'frames': 6})
        with self.assertRaisesRegex(ValueError, 'elapsed'):
            frame_delivery(before, before)

    def test_motion_phase_deltas_include_gpu_opportunities_and_older_builds(self):
        before = dict(ms=100, ticks=5, frames=7, published=5, presented=3, skipped=1)
        after = {**before, 'ms': 200}
        self.assertNotIn('phaseScratch', frame_delivery(before, after))
        before['phaseScratch'] = dict(intermediate=10, cpuIntermediate=8, pooled=5, allocations=1, allocatedBytes=131072)
        after['phaseScratch'] = dict(intermediate=16, cpuIntermediate=11, pooled=7, allocations=2, allocatedBytes=524288)
        self.assertEqual(frame_delivery(before, after)['phaseScratch'],
                         dict(intermediate=6, cpuIntermediate=3, pooled=2, allocations=1, allocatedBytes=393216))
        after['phaseScratch']['pooled'] = 9
        with self.assertRaisesRegex(ValueError, 'motion phase'):
            frame_delivery(before, after)
