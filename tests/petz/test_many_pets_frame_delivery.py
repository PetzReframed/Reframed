import unittest

from tests.petz.many_pets_frame_delivery import frame_delivery, paired_frame_delivery


class ManyPetsFrameDeliveryTests(unittest.TestCase):
    def test_paired_lanes_match_pet_bytes_and_settings_independently_of_output_order(self):
        run = dict(status='passed', counts=[2], runtimes=['main'], presentationFps=[20, 60],
                   settle=4, updates=10, seconds=3, householdIds=['hash1', 'hash2'], petsByCount={'2': [0, 1]})
        first = dict(runtime='main', pets=2, presentationFps=20, fps=18.5, tps=20, updateP95=35, intervalP95=None)
        second = {**first, 'presentationFps': 60, 'fps': 46}
        before = {**run, 'rows': [first, second]}
        after = {**run, 'rows': [{**second, 'fps': 48, 'updateP95': 32}, first]}
        rows = paired_frame_delivery(before, after)['rows']
        self.assertEqual(rows[1]['fps'], {'before': 46, 'after': 48, 'delta': 2})
        self.assertEqual(rows[1]['updateP95']['delta'], -3)
        self.assertIsNone(rows[0]['intervalP95']['delta'])
        for invalid in ({'householdIds': ['other']}, {'rows': [first, first]}, {'rows': [first]}):
            with self.assertRaises(ValueError):
                paired_frame_delivery(before, {**after, **invalid})

    def test_window_uses_elapsed_page_time_and_separates_native_publications_from_in_between_frames(self):
        before = dict(ms=900, ticks=20, frames=25, published=15, presented=10, skipped=4)
        after = dict(ms=2400, ticks=50, frames=101, published=45, presented=37, skipped=8)
        self.assertEqual(frame_delivery(before, after), {
            'wall': 1.5, 'fps': 50.67, 'tps': 20, 'ticks': 30, 'frames': 76,
            'delivery': {'published': 30, 'presented': 27, 'skipped': 4},
        })

    def test_empty_delivery_is_visible_and_restarted_counters_are_rejected(self):
        before = dict(ms=100, ticks=5, frames=7, published=5, presented=3, skipped=1)
        self.assertEqual(frame_delivery(before, {**before, 'ms': 200})['fps'], 0)
        with self.assertRaisesRegex(ValueError, 'restarted'):
            frame_delivery(before, {**before, 'ms': 200, 'frames': 6})
        with self.assertRaisesRegex(ValueError, 'elapsed'):
            frame_delivery(before, before)
