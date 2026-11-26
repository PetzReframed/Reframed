"""Hosted WebKit document continuity and cursor payload checks without a browser."""
import base64
import hashlib
import json
import unittest
from unittest.mock import Mock

from tests.petz.check_browser_mobile_webkit import observe_game_documents, phone_input_profile, served_cursor_packet
from tests.petz.browser_packet_cache_probe import scene_fixture


class PacketCacheFixtureTests(unittest.TestCase):
    def test_scene_routes_bind_exact_digests_and_reference_one_large_packet(self):
        scene, bodies = scene_fixture()
        self.assertEqual(len(bodies), 2)
        for key in ('packet', 'bytes'):
            entry = scene[key]
            body, _ = bodies[scene['base'] + entry['file']]
            self.assertEqual(hashlib.sha256(body).hexdigest(), entry['sha256'])
            self.assertEqual(len(body), entry['size'])
        self.assertEqual(scene['bytes']['size'], 256 * 1024 + 1)
        packet = json.loads(bodies[scene['base'] + scene['packet']['file']][0])
        self.assertEqual(packet['files'][0]['encoded'], {'$nativeBytes': [0, scene['bytes']['size']]})


class PhoneInputProfileTests(unittest.TestCase):
    def test_touch_only_webkit_may_report_zero_touch_points(self):
        page = Mock()
        profile = {'coarse': True, 'fine': False, 'touches': 0}
        page.evaluate.return_value = profile
        self.assertEqual(phone_input_profile(page), profile)
        for coarse, fine in ((False, False), (True, True), (False, True)):
            with self.subTest(coarse=coarse, fine=fine), self.assertRaises(AssertionError):
                page.evaluate.return_value = dict(profile, coarse=coarse, fine=fine)
                phone_input_profile(page)


class GameDocumentTests(unittest.TestCase):
    def test_same_url_reload_is_recorded_outside_the_document(self):
        page, evidence = Mock(), {}
        verify = observe_game_documents(page, evidence)
        name, opened = page.expose_binding.call_args.args
        self.assertEqual(name, 'recordPetzGameDocument')
        page.add_init_script.assert_called_once()
        # These calls represent new documents. A hash navigation can change
        # the frame URL but does not initialize a new document.
        main = {'frame': page.main_frame}
        url = 'https://game.test/petz/?runtime=main'
        opened(main, 'about:blank')
        opened(main, url)
        opened({'frame': object()}, url)
        page.main_frame.url = url + '#help'
        verify()
        self.assertEqual(evidence['gameDocuments'], [url])
        opened(main, url)
        with self.assertRaisesRegex(AssertionError, 'one uninterrupted game document'):
            verify()
        self.assertEqual(evidence['gameDocuments'], [url, url])


class ServedCursorTests(unittest.TestCase):
    def test_inline_and_packed_cursor_images_use_verified_deployed_content(self):
        for packed in (False, True):
            files = {}

            def publish(value):
                body = json.dumps(value).encode()
                digest = hashlib.sha256(body).hexdigest()
                name = digest + '.json'
                files[name] = body
                return dict(file=name, sha256=digest, size=len(body))

            png = b'cursor test bytes'
            encoded = base64.b64encode(png).decode()
            original = {'frames': [{'frame': 20, 'pngSha256': hashlib.sha256(png).hexdigest()}]}
            key = hashlib.sha256(encoded.encode()).hexdigest()
            strings = publish({key: encoded})
            cursor = publish({'manifest': original, 'images': {'20': {'$nativeString': key} if packed else encoded}})
            header = dict(format='petz-native-application-v2' if packed else 'petz-native-application-v1',
                          entries=[dict(key='cursor', **cursor)], strings=strings)
            request = Mock()
            def get(url):
                name = url.rsplit('/', 1)[-1]
                response = Mock(ok=True)
                if name == 'manifest.json':
                    response.json.return_value = header
                else:
                    response.body.return_value = files[name]
                return response
            request.get.side_effect = get
            self.assertEqual(served_cursor_packet(request, 'http://example.test', original)['images'], {'20': encoded})
            self.assertEqual(request.get.call_count, 3 if packed else 2)
            broken = strings if packed else cursor
            files[broken['file']] = b'x' * broken['size']
            with self.assertRaises(AssertionError):
                served_cursor_packet(request, 'http://example.test', original)
