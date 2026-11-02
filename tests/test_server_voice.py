"""Server support for the off-by-default voice commands: headers, the original
vocabulary endpoint, the pinned engine files and the fetch script's checks."""
import base64
import hashlib
import io
import json
import os
from pathlib import Path
import tarfile
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen

from petz import voice_engine
from petz.server import PetzHTTPServer, handler_for

PETZ5 = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))


class VoiceStore:
    breeds, scenes = {}, {}

    def __init__(self, root):
        self.resource_root = root


class VoiceServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory()
        cls.voice = Path(cls.directory.name) / 'voice'
        with (patch('petz.server.ScriptLibrary'), patch('petz.server.SoundLibrary'), patch('petz.server.TextureLibrary'),
              patch('petz.server.ToolboxAssets'), patch('petz.server.CursorAssets')):
            cls.server = PetzHTTPServer(('127.0.0.1', 0), handler_for(VoiceStore(PETZ5 / 'Resource'), voice_root=cls.voice))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f'http://127.0.0.1:{cls.server.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=5)
        cls.directory.cleanup()

    def fetch(self, path):
        try:
            return urlopen(self.url + path, timeout=10)
        except HTTPError as response:
            return response

    def test_page_compiles_only_webassembly_and_only_voice_workers_may_eval(self):
        with self.fetch('/api/health') as response:
            policy = response.headers['Content-Security-Policy']
            self.assertIn("script-src 'self' 'wasm-unsafe-eval';", policy)
            self.assertNotIn("'unsafe-eval'", policy)
            self.assertIn("default-src 'self'", policy)
            self.assertEqual(response.headers['Permissions-Policy'], 'microphone=(self)')
            self.assertEqual(response.headers['Cross-Origin-Embedder-Policy'], 'require-corp')
        with self.fetch('/browser-voice-recognizer-worker.js') as response:
            self.assertEqual(response.status, 200)
            policy = response.headers['Content-Security-Policy']
            self.assertIn("script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval';", policy)
            self.assertIn("default-src 'self'", policy)
        # The page, its modules and the game worker script: WebAssembly only.
        for path in ('/browser-voice-capture.js', '/browser-voice-matcher.js', '/', '/browser-native-application-worker.js', '/native-wasm-kernels.js'):
            with self.subTest(path=path), self.fetch(path) as response:
                policy = response.headers['Content-Security-Policy']
                self.assertIn("script-src 'self' 'wasm-unsafe-eval';", policy)
                self.assertNotIn("'unsafe-eval'", policy)

    def test_engine_files_are_served_only_when_installed_and_listed(self):
        with self.fetch('/api/voice-engine') as response:
            self.assertEqual(json.load(response)['available'], False)
        with self.fetch('/voice/engine/transcriber.js') as response:
            self.assertEqual(response.status, 404)
        engine, model = self.voice / 'engine', self.voice / 'model' / 'base-en'
        engine.mkdir(parents=True)
        model.mkdir(parents=True)
        for name in (*voice_engine.ENGINE_FILES, 'LICENSE'):
            (engine / name).write_bytes(b'// ' + name.encode())
        for name in voice_engine.MODEL_FILES:
            (model / name).write_bytes(b'model')
        try:
            with self.fetch('/api/voice-engine') as response:
                self.assertEqual(json.load(response), {'available': True, 'engine': '@moonshine-ai/moonshine-wasm 0.1.5', 'model': 'base-en'})
            for path, kind in [('/voice/engine/transcriber.js', 'text/javascript; charset=utf-8'),
                               ('/voice/engine/moonshine.mjs', 'text/javascript; charset=utf-8'),
                               ('/voice/engine/moonshine.wasm', 'application/wasm'),
                               ('/voice/model/base-en/encoder_model.ort', 'application/octet-stream')]:
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.headers['Content-Type'], kind)
            for path in ['/voice/engine/LICENSE', '/voice/engine/index.js.map', '/voice/engine/../model/base-en/tokenizer.bin', '/voice/model/tiny-en/tokenizer.bin',
                         '/voice/model/small-en/tokenizer.bin', '/voice/engine/transcriber.js?x=1', '/voice/']:
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, 404)
        finally:
            for path in sorted(self.voice.rglob('*'), reverse=True):
                path.unlink() if path.is_file() else path.rmdir()

    @unittest.skipUnless((PETZ5 / 'Resource' / 'Petz 5 Rez.dll').is_file(), 'Petz 5 installation required')
    def test_vocabulary_endpoint_returns_the_original_resources(self):
        with self.fetch('/api/voice-vocabulary') as response:
            rows = json.load(response)['resources']
        self.assertEqual([(r['module'], r['resource']) for r in rows],
                         [('Petz 5 Rez.dll', 'VOICEREC_GLOBAL'), ('Toyz/Milk Bottle.toy', 'VOICEREC_MILK_X1')])
        self.assertEqual(hashlib.sha256(base64.b64decode(rows[0]['bytes'])).hexdigest(),
                         '3fcf02ed135027ad1cd05e58857847bfd5e8e22e958390580244c8446bcd6b1e')
        with self.fetch('/api/voice-vocabulary?x=1') as response:
            self.assertEqual(response.status, 400)


class FetchScriptTests(unittest.TestCase):
    def package(self, extra=b''):
        data = io.BytesIO()
        with tarfile.open(fileobj=data, mode='w:gz') as archive:
            for name in voice_engine.ENGINE_FILES:
                body = b'// ' + name.encode() + extra
                info = tarfile.TarInfo(f'package/dist/{name}')
                info.size = len(body)
                archive.addfile(info, io.BytesIO(body))
        return data.getvalue()

    def test_downloads_are_verified_before_anything_is_kept(self):
        package, license_text, models = self.package(), b'MIT', {name: name.encode() for name in voice_engine.MODEL_FILES}
        files = {voice_engine.PACKAGE['url']: package, voice_engine.LICENSE['url']: license_text,
                 **{voice_engine.MODEL_BASE + name: body for name, body in models.items()}}
        pins = {'PACKAGE': {**voice_engine.PACKAGE, 'sha256': hashlib.sha256(package).hexdigest()},
                'LICENSE': {**voice_engine.LICENSE, 'sha256': hashlib.sha256(license_text).hexdigest()},
                'MODEL_FILES': {name: (hashlib.sha256(body).hexdigest(), len(body)) for name, body in models.items()}}
        with tempfile.TemporaryDirectory() as directory, patch.multiple(voice_engine, **pins):
            root = Path(directory)
            voice_engine.fetch_voice_engine(root, download=files.__getitem__, log=lambda *_: None)
            self.assertTrue(voice_engine.voice_engine_available(root))
            self.assertEqual((root / 'engine' / 'transcriber.js').read_bytes(), b'// transcriber.js')
            tampered = dict(files, **{voice_engine.PACKAGE['url']: self.package(b'!')})
            with self.assertRaisesRegex(ValueError, 'does not match the pinned'):
                voice_engine.fetch_voice_engine(Path(directory) / 'other', download=tampered.__getitem__, log=lambda *_: None)
            self.assertFalse((Path(directory) / 'other').exists())

    def test_pins_are_the_reviewed_release(self):
        self.assertEqual(voice_engine.PACKAGE['version'], '0.1.5')
        self.assertTrue(voice_engine.PACKAGE['url'].startswith('https://registry.npmjs.org/'))
        self.assertTrue(voice_engine.MODEL_BASE.startswith('https://download.moonshine.ai/model/base-en/'))
        self.assertEqual(sum(size for _, size in voice_engine.MODEL_FILES.values()), 141001190)


if __name__ == '__main__':
    unittest.main()
