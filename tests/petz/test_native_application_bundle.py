import base64
from hashlib import sha256
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen

from server.petz.native_application_bundle import export_application_bundle
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.test_server import TestStore


class NativeApplicationBundleTests(unittest.TestCase):
    def test_pack_room_lookup_index_uses_first_original_translation_key(self):
        kit = b'Coal\tCoal\r\nexact\texact\r\nWrong\texact\r\nDen\tplay-den\r\nBig Room\tBig Room\r\nEnd\tlast\xffSkip\tskip'
        row = {'path': 'C:/Petz/Resource/TranslationKit.txt', 'encoded': base64.b64encode(kit).decode()}
        with tempfile.TemporaryDirectory() as directory:
            manifest = export_application_bundle({'files': [row]}, directory)
            self.assertEqual(manifest['reservedRoomTranslations'], ['coal', 'last', 'play-den'])
            manifest = export_application_bundle({'files': []}, directory)
            self.assertNotIn('reservedRoomTranslations', manifest)

    def test_content_addressed_publication_repairs_damage_and_keeps_prior_packet(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            payload = {'breeds': [{'name': 'Café'}], 'commands': [1, 2, 3]}
            manifest = export_application_bundle(payload, root)
            self.assertEqual(json.loads((root / 'manifest.json').read_text()), manifest)
            for entry in manifest['entries']:
                raw = (root / entry['file']).read_bytes()
                self.assertEqual(len(raw), entry['size'])
                self.assertEqual(sha256(raw).hexdigest(), entry['sha256'])
                self.assertEqual(json.loads(raw), payload[entry['key']])
            first = root / manifest['entries'][0]['file']
            first.write_bytes(b'damaged')
            self.assertEqual(export_application_bundle(payload, root), manifest)
            self.assertEqual(json.loads(first.read_bytes()), payload['breeds'])
            export_application_bundle({'breeds': []}, root)
            self.assertTrue(first.is_file())  # A client holding the old manifest can finish.

    def test_routes_serve_only_prepared_packets_and_never_invoke_conversion(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            manifest = export_application_bundle({'breeds': [{'encoded': base64.b64encode(bytes(300)).decode()}]}, root)
            with patch('server.shared.server.ScriptLibrary'), patch('server.shared.server.SoundLibrary'), \
                    patch('server.shared.server.TextureLibrary'), patch('server.shared.server.ToolboxAssets'), \
                    patch('server.shared.server.CursorAssets'):
                server = PetzHTTPServer(('127.0.0.1', 0), handler_for(TestStore(), application_bundle_root=root))
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            origin = f'http://127.0.0.1:{server.server_port}/api/native-application/'
            try:
                for name, kind in [('manifest.json', 'application/json'), (manifest['entries'][0]['file'], 'application/json'),
                                   (manifest['bytes']['files'][0]['file'], 'application/octet-stream'),
                                   (manifest['bytes']['files'][0]['file'] + '?nostore', 'application/octet-stream')]:
                    with urlopen(origin + name) as response:
                        self.assertEqual(response.read(), (root / name.removesuffix('?nostore')).read_bytes())
                        self.assertEqual(response.headers['Content-Type'], kind)
                for name, status in [('manifest.json?x=1', 400), ('manifest.json?nostore', 400), (manifest['entries'][0]['file'] + '?x=1', 400),
                                     ('../secret.json', 400), ('%2e%2e/secret.json', 400),
                                     ('a' * 64 + '.json', 422), ('a' * 64 + '.bin', 422), ('manifest.bin', 400)]:
                    with self.subTest(name=name), self.assertRaises(HTTPError) as caught:
                        urlopen(origin + name)
                    self.assertEqual(caught.exception.code, status)
            finally:
                server.shutdown()
                server.server_close()
                thread.join(5)

    def test_repeated_resource_strings_have_one_transport_owner(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            value = 'original resource' * 100
            manifest = export_application_bundle({'breeds': [{'encoded': value}] * 32,
                                                  'family': {'encoded': value}}, root)
            strings = json.loads((root / manifest['strings']['file']).read_bytes())
            identity = sha256(value.encode()).hexdigest()
            self.assertEqual(strings, {identity: value})
            breeds = json.loads((root / manifest['entries'][0]['file']).read_bytes())
            self.assertEqual(breeds, [{'encoded': {'$nativeString': identity}}] * 32)
            with self.assertRaisesRegex(ValueError, 'Reserved'):
                export_application_bundle({'bad': {'$nativeString': 'untrusted'}}, root)

    def test_canonical_resource_text_travels_once_as_bytes(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            first, second = bytes(range(256)) * 2 + bytes(2), b'' * 400
            text = base64.b64encode(first).decode()
            noncanonical = text[:-3] + 'B=='  # nonzero unused bits stay text for the loaders to reject
            self.assertEqual(base64.b64decode(noncanonical), first)
            manifest = export_application_bundle({
                'breeds': [{'encoded': text, 'note': text}, {'encoded': text}],
                'files': [{'encoded': base64.b64encode(second).decode()}, {'encoded': noncanonical}],
                'ui': {'encoded': text}, 'icon': {'encoded': text}}, root)
            files = {row['name']: (root / row['file']).read_bytes() for row in manifest['bytes']['files']}
            self.assertEqual(files, {'@breeds': first, '@files': second, '@ui': first})  # no module names them: one file per packet
            self.assertEqual(manifest['bytes'], {'size': 2 * len(first) + len(second), 'files': [
                {'name': name, 'file': sha256(data).hexdigest() + '.bin', 'size': len(data), 'sha256': sha256(data).hexdigest()}
                for name, data in files.items()]})
            packets = {entry['key']: json.loads((root / entry['file']).read_bytes()) for entry in manifest['entries']}
            identity = sha256(text.encode()).hexdigest()
            self.assertEqual(packets['breeds'], [{'encoded': {'$nativeBytes': ['@breeds', 0, 514]}, 'note': {'$nativeString': identity}},
                                                 {'encoded': {'$nativeBytes': ['@breeds', 0, 514]}}])
            self.assertEqual(packets['files'], [{'encoded': {'$nativeBytes': ['@files', 0, 400]}},
                                                {'encoded': {'$nativeString': sha256(noncanonical.encode()).hexdigest()}}])
            self.assertEqual(packets['ui'], {'encoded': {'$nativeBytes': ['@ui', 0, 514]}})  # the shell's pictures are bytes too (BYTE_KEYS)
            # A packet outside BYTE_KEYS (the program's icon) keeps its resource text in the strings.
            self.assertEqual(packets['icon'], {'encoded': {'$nativeString': identity}})
            self.assertNotIn('bytes', export_application_bundle({'icon': {'encoded': text}}, root))
            with self.assertRaisesRegex(ValueError, 'Reserved'):
                export_application_bundle({'bad': {'$nativeBytes': [0, 1]}}, root)

    def test_each_module_has_its_own_byte_file_and_a_change_stays_in_it(self):
        b64 = lambda data: base64.b64encode(data).decode()

        def module(container, data, at, size):
            piece = data[at:at + size]
            return {'container': container, 'size': len(data), 'sha256': sha256(data).hexdigest(), 'resources': [
                {'offset': at, 'size': size, 'sha256': sha256(piece).hexdigest(), 'encoded': b64(piece)}]}

        def payload(room, toy, shared, songs):
            return {'family': {'modules': [module('Area/Room.env', room, 100, 300), module('Petz 5 Rez.dll', shared, 0, len(shared))]},
                    'familyToys': {'modules': [module('Toyz/Ball.toy', toy, len(toy) - 400, 400), module('Petz 5 Rez.dll', shared, 0, len(shared))]},
                    'files': [{'path': 'C:/Petz/Resource/Area/Room.env', 'encoded': b64(room)},
                              {'path': 'C:/Petz/Resource/Toyz/Ball.toy', 'encoded': b64(toy)},
                              *({'path': f'C:/Petz/Resource/Songz/{i}.wav', 'encoded': b64(song)} for i, song in enumerate(songs))]}

        # The toy is large enough for a byte file of its own (smaller toys and garments share their folder's).
        room, toy, shared = bytes(range(256)) * 3, bytes(reversed(range(256))) * 1100, b'shared sprite ' * 40
        songs = [b'first song ' * 30, b'second song ' * 30]
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            manifest = export_application_bundle(payload(room, toy, shared, songs), root)
            files = {row['name']: row for row in manifest['bytes']['files']}
            self.assertEqual({name: (root / row['file']).read_bytes() for name, row in files.items()},
                             {'Area/Room.env': room, 'Toyz/Ball.toy': toy, 'Petz 5 Rez.dll#core': shared, 'Songz': songs[0] + songs[1]})
            # For load on demand: where each shipped module is, and which byte files each packet refers into.
            self.assertEqual(manifest['modules'], {'Area/Room.env': ['Area/Room.env', 0, len(room), sha256(room).hexdigest()],
                                                   'Toyz/Ball.toy': ['Toyz/Ball.toy', 0, len(toy), sha256(toy).hexdigest()]})
            self.assertEqual({entry['key']: entry.get('refers') for entry in manifest['entries']},
                             {'family': ['Area/Room.env', 'Petz 5 Rez.dll#core'], 'familyToys': ['Petz 5 Rez.dll#core', 'Toyz/Ball.toy'],
                              'files': ['Area/Room.env', 'Songz', 'Toyz/Ball.toy']})
            self.assertEqual(manifest['bytes']['size'], len(room) + len(toy) + len(shared) + len(songs[0]) + len(songs[1]))
            packets = {entry['key']: json.loads((root / entry['file']).read_bytes()) for entry in manifest['entries']}
            # A resource is a range of its own module's file; the fourth element says its 'sha256' was checked.
            self.assertEqual([row['resources'][0]['encoded'] for row in packets['family']['modules']],
                             [{'$nativeBytes': ['Area/Room.env', 100, 300, 1]}, {'$nativeBytes': ['Petz 5 Rez.dll#core', 0, len(shared), 1]}])
            self.assertEqual([row['resources'][0]['encoded'] for row in packets['familyToys']['modules']],
                             [{'$nativeBytes': ['Toyz/Ball.toy', len(toy) - 400, 400, 1]}, {'$nativeBytes': ['Petz 5 Rez.dll#core', 0, len(shared), 1]}])
            self.assertEqual([row['encoded'] for row in packets['files'] if '@heads/' not in row['path']],  # a room file also gets a head-copy row

                             [{'$nativeBytes': ['Area/Room.env', 0, len(room)]}, {'$nativeBytes': ['Toyz/Ball.toy', 0, len(toy)]},
                              {'$nativeBytes': ['Songz', 0, len(songs[0])]}, {'$nativeBytes': ['Songz', len(songs[0]), len(songs[1])]}])
            for packet in packets.values():
                self.assertEqual(restore(root, manifest, packet), restore(root, manifest, packet))
            # A resource added to the toy (its size and every later offset change) changes the toy's file and
            # the packets that describe the toy; the room, the DLL and the songs are the files they were.
            grown = export_application_bundle(payload(room, b'new picture' + toy, shared, songs), root)
            after = {row['name']: row for row in grown['bytes']['files']}
            self.assertEqual({name for name in files if files[name] != after[name]}, {'Toyz/Ball.toy'})
            changed = {a['key'] for a, b in zip(manifest['entries'], grown['entries']) if a != b}
            self.assertEqual(changed, {'familyToys', 'files'})
            self.assertEqual(manifest['strings'], grown['strings'])

    def test_small_toys_and_garments_share_one_byte_file_per_folder(self):
        b64 = lambda data: base64.b64encode(data).decode()
        ball, bone, hat, room = b'ball ' * 200, b'bone ' * 300, b'hat ' * 400, b'room ' * 500

        def module(container, data, at, size):
            piece = data[at:at + size]
            return {'container': container, 'size': len(data), 'sha256': sha256(data).hexdigest(), 'resources': [
                {'offset': at, 'size': size, 'sha256': sha256(piece).hexdigest(), 'encoded': b64(piece)}]}

        payload = {'familyToys': {'modules': [module('Toyz/Ball.toy', ball, 100, 300), module('Toyz/Bone.toy', bone, 7, 500)]},
                   'garments': {'modules': [module('Clothes/Hat.clo', hat, 0, 400)]},
                   'family': {'modules': [module('Area/Room.env', room, 50, 600)]},
                   'files': [{'path': 'C:/Petz/Resource/' + name, 'encoded': b64(data)} for name, data in
                             (('Toyz/Ball.toy', ball), ('Toyz/Bone.toy', bone), ('Clothes/Hat.clo', hat), ('Area/Room.env', room))]}
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            manifest = export_application_bundle(payload, root)
            self.assertEqual({row['name']: (root / row['file']).read_bytes() for row in manifest['bytes']['files']},
                             {'Toyz': ball + bone, 'Clothes': hat, 'Area/Room.env': room})  # a room is never grouped
            packets = {entry['key']: json.loads((root / entry['file']).read_bytes()) for entry in manifest['entries']}
            self.assertEqual([row['resources'][0]['encoded']['$nativeBytes'] for row in packets['familyToys']['modules']],
                             [['Toyz', 100, 300, 1], ['Toyz', len(ball) + 7, 500, 1]])
            self.assertEqual([row['encoded']['$nativeBytes'] for row in packets['files'] if '@heads/' not in row['path']],
                             [['Toyz', 0, len(ball)], ['Toyz', len(ball), len(bone)], ['Clothes', 0, len(hat)], ['Area/Room.env', 0, len(room)]])
            with patch('server.petz.native_application_bundle.GROUP_BELOW', 1200):  # the bone is now large enough for its own file
                own = export_application_bundle(payload, root)
            self.assertEqual([row['name'] for row in own['bytes']['files']], ['Toyz', 'Toyz/Bone.toy', 'Clothes/Hat.clo', 'Area/Room.env'])
            self.assertEqual(manifest['modules']['Toyz/Bone.toy'], ['Toyz', len(ball), len(bone), sha256(bone).hexdigest()])
            self.assertEqual(own['modules']['Toyz/Bone.toy'], ['Toyz/Bone.toy', 0, len(bone), sha256(bone).hexdigest()])

    def test_a_planned_module_is_published_in_segments_one_place_per_row(self):
        b64 = lambda data: base64.b64encode(data).decode()
        core, game, smoke, host = b'core art ' * 60, b'game art ' * 70, b'smoke ' * 90, b'host art ' * 50

        def rows(*resources):
            return {'container': 'Petz 5 Rez.dll', 'size': 1, 'sha256': '0' * 64, 'resources': [
                {'type': 'SPR', 'name': name, 'offset': 0, 'size': len(data), 'sha256': sha256(data).hexdigest(), 'encoded': b64(data)}
                for name, data in resources]}

        payload = {'adoption': {'modules': [rows(('CORE', core), ('SMOKE', smoke))]},
                   'miniGames': {'modules': [rows(('GAME', game), ('SMOKE', smoke))]},
                   'wildWest': {'modules': [rows(('HOST', host), ('CORE', core))]},
                   'sounds': {'modules': [{**rows(('CORE', core)), 'container': 'Petz 5 Snd.dll'}]}}
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            manifest = export_application_bundle(payload, root)
            files = {row['name']: (root / row['file']).read_bytes() for row in manifest['bytes']['files']}
            # A row is stored once, in the segment of the first packet that refers to it; a module without a plan is one file.
            self.assertEqual(files, {'Petz 5 Rez.dll#core': core + smoke, 'Petz 5 Rez.dll#miniGames': game,
                                     'Petz 5 Rez.dll#wildWest': host, 'Petz 5 Snd.dll': core})
            self.assertEqual({entry['key']: entry['refers'] for entry in manifest['entries']},
                             {'adoption': ['Petz 5 Rez.dll#core'], 'miniGames': ['Petz 5 Rez.dll#core', 'Petz 5 Rez.dll#miniGames'],
                              'wildWest': ['Petz 5 Rez.dll#core', 'Petz 5 Rez.dll#wildWest'], 'sounds': ['Petz 5 Snd.dll']})
            self.assertNotIn('modules', manifest)
            # The plan can name a row's segment; only the two segments it leaves and enters change.
            plan = {'segments': {'Petz 5 Rez.dll': {'default': 'core', 'packets': {'miniGames': 'miniGames', 'wildWest': 'wildWest'},
                                                    'rows': {'SPR:SMOKE': 'miniGameCommon'}}}}
            moved = export_application_bundle(payload, root, plan)
            after = {row['name']: (root / row['file']).read_bytes() for row in moved['bytes']['files']}
            self.assertEqual(after, {'Petz 5 Rez.dll#core': core, 'Petz 5 Rez.dll#miniGameCommon': smoke, 'Petz 5 Rez.dll#miniGames': game,
                                     'Petz 5 Rez.dll#wildWest': host, 'Petz 5 Snd.dll': core})


    def test_head_rows_are_published_again_as_files_of_one_small_start_file(self):
        from server.petz.native_application_bundle import HEADS_ROOT, head_row
        b64 = lambda data: base64.b64encode(data).decode()
        art, surface, sounds, icon, smoke, tiny = b'room art ' * 90, b'surface ' * 40, b'Sounds root path=x\r\n' * 20, b'icon ' * 60, b'smoke ' * 90, b'x' * 12

        def row(kind, name, data):
            return {'type': kind, 'name': name, 'offset': 0, 'size': len(data), 'sha256': sha256(data).hexdigest(), 'encoded': b64(data)}

        den = {'container': 'Area/Den.env', 'size': 1, 'sha256': '0' * 64, 'resources': [
            row('BMP', 'DEN', art), row('SRF', 'DEN', surface), row('TXT', 'SOUNDS_AREA_DEN', sounds), row('BMP', 'ICON_DEN', icon), row('6', '63', tiny)]}
        rez = lambda *rows: {'container': 'Petz 5 Rez.dll', 'size': 1, 'sha256': '0' * 64, 'resources': list(rows)}
        whole = b'MZ' + bytes(range(200)) * 3
        payload = {'kitchen': {'modules': [den]}, 'miniGames': {'modules': [rez(row('SPR', 'SMOKE', smoke), row('TXT', 'SOUNDS_MINIGAME', sounds + b'!'))]},
                   'adoption': {'modules': [rez(row('TXT', 'SOUNDS_DOOR', sounds + b'?'))]},
                   'files': [{'path': 'C:/Petz/Resource/Songz/a.wav', 'encoded': b64(b'song ' * 80)}, {'path': 'C:/Petz/Resource/Area/Den.env', 'encoded': b64(whole)}]}
        self.assertTrue(all(head_row(kind, name) for kind, name in (('SRF', 'DEN'), ('TXT', 'X'), ('6', '63'), ('10', '1003'), ('BMP', 'ICON_DEN'), ('SPR', 'CLOSETBUTTONS'), ('SPR', 'ICONS'))))
        self.assertFalse(any(head_row(kind, name) for kind, name in (('BMP', 'DEN'), ('SPR', 'SMOKE'), ('WAV', 'X'), ('BMP', 'ICONS'))))
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            manifest = export_application_bundle(payload, root)
            files = {row['name']: (root / row['file']).read_bytes() for row in manifest['bytes']['files']}
            # The room's rows and the planned segment are where they would be without the copies.
            without = export_application_bundle({key: value for key, value in payload.items() if key != 'files'}, root / 'plain')
            plain = {row['name']: row['sha256'] for row in without['bytes']['files']}
            self.assertEqual({name: sha256(data).hexdigest() for name, data in files.items() if name not in ('@heads', 'Songz', 'Area/Den.env')}, plain)
            # Head rows of the room and of the planned segment (not of the core segment, not rows carried inline).
            self.assertEqual(files['@heads'], surface + sounds + icon + sounds + b'!')
            packet = json.loads((root / next(entry['file'] for entry in manifest['entries'] if entry['key'] == 'files')).read_text())
            self.assertEqual([item['path'] for item in packet], ['C:/Petz/Resource/Songz/a.wav', 'C:/Petz/Resource/Area/Den.env', HEADS_ROOT + 'Area>Den.env|SRF|DEN',
                                                                HEADS_ROOT + 'Area>Den.env|TXT|SOUNDS_AREA_DEN', HEADS_ROOT + 'Area>Den.env|BMP|ICON_DEN',
                                                                HEADS_ROOT + 'Petz 5 Rez.dll|TXT|SOUNDS_MINIGAME', HEADS_ROOT + 'Area>Den.env|FILE|HEAD'])
            self.assertEqual([restore(root, manifest, item['encoded']) for item in packet[2:6]], [surface, sounds, icon, sounds + b'!'])
            # The first 64 bytes of the room file travel as text in the packet (what UserAreaFindFiles::Accept reads).
            self.assertEqual(base64.b64decode(packet[6]['encoded']), whole[:64])
            self.assertEqual(next(entry['refers'] for entry in manifest['entries'] if entry['key'] == 'files'), ['@heads', 'Area/Den.env', 'Songz'])
            # A payload without mounted files (a partial preparation) gets no copies.
            self.assertNotIn('@heads', [row['name'] for row in without['bytes']['files']])

def restore(root, manifest, value):
    from server.petz.native_application_bundle import read_reference
    if isinstance(value, dict):
        if '$nativeBytes' in value:
            return read_reference(root, manifest, value['$nativeBytes'])
        return {key: restore(root, manifest, item) for key, item in value.items()}
    return [restore(root, manifest, item) for item in value] if isinstance(value, list) else value
