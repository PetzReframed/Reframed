"""Small fingerprints for the deterministic release replay gate."""
import copy
import unittest

from tests.petz.check_browser_controlled_room_replay import FIRST_MEASURED, compare, identity


def observed():
    end = FIRST_MEASURED + 2
    trace = [dict(update=u, tick=u, actors=dict(bytes=32, hash=u), display=dict(colors=2, hash=u + 1),
                  random=dict(draws=u, hash=u + 2)) for u in range(FIRST_MEASURED, end + 1)]
    return dict(updates=end, functionalTrace=trace, initialTick=0, finalTick=end, random=trace[-1]['random'],
                initialDisplay=trace[0]['display'], finalDisplay=trace[-1]['display'], publications=end,
                closed=dict(state='closed'),
                replay=dict(admissions=[dict(update=3, command=10), dict(update=41, command=11)],
                            saved=[dict(command=10, writes=1), dict(command=11, writes=1)]))


class ControlledRoomReplay(unittest.TestCase):
    def test_identical_observations(self):
        row = observed()
        compare(identity(row, row['updates']), identity(copy.deepcopy(row), row['updates']), 'worker')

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
