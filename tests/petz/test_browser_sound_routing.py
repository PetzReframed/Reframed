"""Original resource evidence for browser audio presentation categories."""
from hashlib import sha256
import os
from pathlib import Path
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class BrowserSoundRoutingTests(unittest.TestCase):
    def resource(self, file, name, digest):
        data = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Resource' / file).get('TXT', name)
        self.assertEqual(sha256(data).hexdigest(), digest)
        return [line for line in data.decode('latin1').splitlines() if line]

    def test_global_music_events_and_camera_share_effects_list(self):
        lines = self.resource('Petz 5 Rez.dll', 'SOUNDS_GLOBAL',
                              '23f7623f005f1f1b81400e7ef5885d298ec8e5de9c9b6421815931b91774788b')
        self.assertEqual(lines[0], 'Sounds root path=Art\\Sprites\\Sounds')
        self.assertEqual(lines[63:70], ['camera.wav', 'adoptmusic.wav', 'birthmusic.wav',
                                      'conception1.wav', 'conception2.wav',
                                      'lovepiano1_16.wav', 'newluv04b.wav'])

    def test_interface_and_music_box_paths_keep_mechanical_lid_effects_separate(self):
        for name, digest, prefix in [
            ('SOUNDS_CASE', 'ef502e70e17ddc06cf1a7864e5ec6ab5019999f05b4263ede6ef25370e15b1f6',
             'Art\\Sprites\\Case\\Sounds'),
            ('SOUNDS_ADPT', 'af145190003b8ea2bec7ff794d8cb0f9c05f256783c192a37c746d21d5edb8e6',
             'Art\\Sprites\\Adpt\\Sounds'),
        ]:
            lines = self.resource('Petz 5 Rez.dll', name, digest)
            self.assertEqual(lines[0], 'Sounds root path=' + prefix)
        lines = self.resource('Toyz/Music Box.toy', 'SOUNDS_MBOX_H1',
                              '038d2a676eb8b16c2cf49aec728048bc1afb699b90d24a7634c421810f91e0ff')
        self.assertEqual(lines, ['Sounds root path=Art\\Sprites\\Toyz\\MBox_H1\\Sounds',
                                'lid1.wav', 'lid2.wav'])

    def test_room_sound_list_can_contain_pet_footsteps_while_prop_list_contains_environment(self):
        lines = self.resource('Area/Family Room.env', 'SOUNDS_AREA_FAMILYROOM',
                              '1be43577f7f7222a38b7ed9f97b1ba14b78d570bee8a8d6c08452fb0767b6067')
        self.assertEqual(lines[0], 'Sounds root path=.')
        self.assertTrue(all(line.lower().startswith(('ptzfiles\\cat\\', 'ptzfiles\\dog\\'))
                            for line in lines[1:]))
        lines = self.resource('Area/Kitchen.env', 'SOUNDS_AREA_KITCHEN_SINK',
                              '706b6c4eb3e103213b95331bbf757c9d680291f0c0a69f8868f1692e6bc5fdaa')
        self.assertEqual(lines[0], 'Sounds root path=.')
        self.assertTrue(all(line.startswith('Art\\Sprites\\Area\\Kitchen\\Sounds\\')
                            for line in lines[1:]))
