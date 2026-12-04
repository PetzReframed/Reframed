"""The low-observation worker pair must match the prior full replay."""
import copy
import unittest

from tests.petz.check_browser_controlled_room_replay import endpoint_identity


class EndpointTiming(unittest.TestCase):
    def setUp(self):
        self.trace = [dict(update=u, tick=u+40, random={'hash': u, 'draws': 2*u}, actors={'hash': u, 'canonical': u+3, 'bytes': 32},
                           display={'hash': u, 'width': 2, 'height': 1, 'colors': 2})
                      for u in range(531, 592)]
        self.reference = dict(functionalTrace=self.trace, initialTick=40, finalTick=631, random=self.trace[-1]['random'],
                              initialDisplay={'hash': 0}, finalDisplay={'hash': 1}, publications=591,
                              replay={'effective': {'petCount': 12}, 'saved': [{'command': 3000, 'writes': 1, 'sha256': 'ab'*32}]})
        self.row = copy.deepcopy(dict(self.reference, functionalTrace=[self.trace[0], self.trace[-1]],
                                      replayTicks=[{k: s[k] for k in ('update', 'tick', 'random')} for s in self.trace],
                                      updates=591, closed={'state': 'closed'}))

    def test_same_endpoints_and_all_tick_rng_rows(self):
        identity = endpoint_identity(self.row, self.reference, 531, 591)
        self.assertEqual(len(identity['functionalTrace']), 2)
        self.assertEqual(identity['replay'], self.reference['replay'])
        self.assertEqual(len(self.reference['functionalTrace']), 61)

    def test_rejects_interior_rng_drift_even_with_matching_endpoints(self):
        self.row['replayTicks'][30]['random']['hash'] += 1
        with self.assertRaisesRegex(ValueError, 'RNG'):
            endpoint_identity(self.row, self.reference, 531, 591)

    def test_rejects_float_rng_digest_equal_to_integer_oracle(self):
        rng = self.row['replayTicks'][30]['random']
        rng['hash'] = float(rng['hash'])
        with self.assertRaisesRegex(ValueError, 'unsigned 32-bit'):
            endpoint_identity(self.row, self.reference, 531, 591)

    def test_rejects_final_save_change_and_missing_close(self):
        self.row['replay']['saved'][0]['sha256'] = 'cd'*32
        with self.assertRaisesRegex(ValueError, 'replay differs'):
            endpoint_identity(self.row, self.reference, 531, 591)
        self.row['closed']['state'] = 'closing'
        with self.assertRaisesRegex(ValueError, 'Close'):
            endpoint_identity(self.row, self.reference, 531, 591)

    def test_rejects_pixel_change_or_extra_observation(self):
        self.row['functionalTrace'][-1]['display']['hash'] += 1
        with self.assertRaisesRegex(ValueError, 'display'):
            endpoint_identity(self.row, self.reference, 531, 591)
        self.row['functionalTrace'].insert(1, self.trace[30])
        with self.assertRaisesRegex(ValueError, 'two boundary'):
            endpoint_identity(self.row, self.reference, 531, 591)
