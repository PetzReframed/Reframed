"""Observer coverage for native inline and indirect option representations."""
import json
import unittest

from tests.petz.native_checkpoint_options import checkpoint_option


class CheckpointOptions(unittest.TestCase):
    def test_inline_indirect_and_removed_host_rows(self):
        registry = 'profile:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00'
        path = "C:\\Petz\\Resource\\Keys\\Host Arabia's AlpoInfo.lkv"
        name = "Host Arabia's AlpoInfo"
        for indirect in [False, True]:
            payload = list(b'\x00\xff\x01')
            row = {'name': name.upper(), 'type': 1 if indirect else 3,
                   'bytes': list((path+'\0').encode()) if indirect else payload}
            entries = [[registry, json.dumps({'values': [row]})]]
            if indirect:
                entries.append(['profile-files:lkv:'+path.lower(), json.dumps(payload)])
            self.assertEqual(checkpoint_option(json.dumps({'entries': entries}), name), bytes(payload))
            # A leftover LKV file cannot imply eligibility after its registry
            # value is removed by the native zero-row Host save.
            entries[0][1] = json.dumps({'values': []})
            self.assertIsNone(checkpoint_option(json.dumps({'entries': entries}), name))


if __name__ == '__main__':
    unittest.main()
