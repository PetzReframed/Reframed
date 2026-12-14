import unittest
from io import BytesIO
from unittest.mock import Mock, patch

from tests.petz.many_pets_frame_delivery import frame_delivery, paired_frame_delivery, visible_frame_pacing, update_budget
from tests.petz.room_performance_server import runtime_evidence


class ManyPetsFrameDeliveryTests(unittest.TestCase):
    def test_frame_cost_is_subtracted_from_its_own_tick(self):
        # The slowest frame and the slowest non-frame work are on different ticks.
        budget = update_budget([90, 70, 50], [60, 10, 0])
        self.assertEqual(budget['publication'], dict(medianMs=10, p95Ms=60, over50Ms=1))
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
