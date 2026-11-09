"""Server support for the off-by-default voice commands: headers, the original
vocabulary endpoint, the pinned engine files and the fetch script's checks."""
import base64
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import tarfile
import tempfile
import zipfile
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
            answer = json.load(response)
            self.assertEqual(answer['available'], False)
            self.assertEqual({name: engine['available'] for name, engine in answer['engines'].items()}, {'vosk': False, 'moonshine': False})
        with self.fetch('/voice/engine/transcriber.js') as response:
            self.assertEqual(response.status, 404)
        engine, model = self.voice / 'engine', self.voice / 'model' / 'base-en'
        engine.mkdir(parents=True)
        model.mkdir(parents=True)
        for name in (*voice_engine.ENGINE_FILES, *voice_engine.MOONSHINE_LICENSE_FILES):
            (engine / name).write_bytes(b'// ' + name.encode())
        for name in voice_engine.MODEL_FILES:
            (model / name).write_bytes(b'model')
        try:
            with self.fetch('/api/voice-engine') as response:
                answer = json.load(response)
                moonshine = {'available': True, 'engine': '@moonshine-ai/moonshine-wasm 0.1.5', 'model': 'base-en'}
                self.assertEqual({k: answer[k] for k in moonshine}, moonshine)
                self.assertEqual(answer['engines']['moonshine'], moonshine)
                self.assertFalse(answer['engines']['vosk']['available'])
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

    def test_vosk_files_are_served_only_when_installed_and_listed(self):
        vosk = self.voice / 'vosk'
        model = vosk / 'model' / voice_engine.VOSK_MODEL_NAME
        for name in voice_engine.VOSK_MODEL_FILES:
            (model / name).parent.mkdir(parents=True, exist_ok=True)
            (model / name).write_bytes(b'model')
        (vosk / 'engine').mkdir(parents=True)
        (vosk / 'engine' / 'vosk-engine.mjs').write_bytes(b'export default 1;')
        try:
            with self.fetch('/voice/vosk/engine/vosk-engine.mjs') as response:
                self.assertEqual(response.status, 404, 'not served without the licence files')
            for name in voice_engine.VOSK_LICENSE_FILES:
                (vosk / 'engine' / name).write_bytes(b'Apache')
            with self.fetch('/api/voice-engine') as response:
                engine = json.load(response)['engines']['vosk']
                self.assertEqual(engine, {'available': True, 'engine': 'vosk-browser 0.0.8', 'model': 'vosk-model-small-en-us-0.15',
                                          'files': list(voice_engine.VOSK_MODEL_FILES)})
            for path, kind in [('/voice/vosk/engine/vosk-engine.mjs', 'text/javascript; charset=utf-8'),
                               ('/voice/vosk/model/vosk-model-small-en-us-0.15/graph/Gr.fst', 'application/octet-stream'),
                               ('/voice/vosk/model/vosk-model-small-en-us-0.15/README', 'application/octet-stream')]:
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.headers['Content-Type'], kind)
            for path in ['/voice/vosk/engine/COPYING', '/voice/vosk/engine/NOTICE', '/voice/vosk/model/vosk-model-small-en-us-0.15/graph/../am/final.mdl',
                         '/voice/vosk/model/other/README', '/voice/vosk/model/vosk-model-small-en-us-0.15/graph/words.txt', '/voice/vosk/engine/vosk-engine.mjs?x=1']:
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, 404)
        finally:
            for path in sorted(self.voice.rglob('*'), reverse=True):
                path.unlink() if path.is_file() else path.rmdir()

    def test_dictionary_table_is_served_only_with_its_licence(self):
        dictionary = self.voice / 'dictionary'
        dictionary.mkdir(parents=True)
        (dictionary / voice_engine.DICTIONARY_TABLE).write_bytes(b'table')
        try:
            path = '/voice/dictionary/' + voice_engine.DICTIONARY_TABLE
            with self.fetch(path) as response:
                self.assertEqual(response.status, 404, 'not served without the licence')
            (dictionary / 'LICENSE').write_bytes(b'BSD')
            with self.fetch(path) as response:
                self.assertEqual((response.status, response.headers['Content-Type'], response.read()), (200, 'application/gzip', b'table'))
            for other in ['/voice/dictionary/LICENSE', '/voice/dictionary/cmudict.dict', path + '?x=1', '/voice/dictionary/../dictionary/' + voice_engine.DICTIONARY_TABLE]:
                with self.subTest(path=other), self.fetch(other) as response:
                    self.assertEqual(response.status, 404)
        finally:
            for item in sorted(self.voice.rglob('*'), reverse=True):
                item.unlink() if item.is_file() else item.rmdir()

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
            self.assertEqual((root / 'engine' / 'THIRD_PARTY_NOTICES.txt').read_bytes(), voice_engine.MOONSHINE_NOTICES.read_bytes())
            (root / 'engine' / 'THIRD_PARTY_NOTICES.txt').unlink()
            self.assertFalse(voice_engine.voice_engine_available(root))
            self.assertIsNone(voice_engine.voice_engine_file(root, '/voice/engine/transcriber.js'))
            tampered = dict(files, **{voice_engine.PACKAGE['url']: self.package(b'!')})
            with self.assertRaisesRegex(ValueError, 'does not match the pinned'):
                voice_engine.fetch_voice_engine(Path(directory) / 'other', download=tampered.__getitem__, log=lambda *_: None)
            self.assertFalse((Path(directory) / 'other').exists())

    def test_tracked_notices_hash_and_tampering_fail_before_fetch_or_output(self):
        self.assertEqual(hashlib.sha256(voice_engine.MOONSHINE_NOTICES.read_bytes()).hexdigest(), voice_engine.MOONSHINE_NOTICES_SHA256)
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / 'tampered.txt'
            source.write_bytes(b'not the retained notices')
            target = Path(directory) / 'output'
            with patch.object(voice_engine, 'MOONSHINE_NOTICES', source):
                with self.assertRaisesRegex(ValueError, 'Moonshine third-party notices.*does not match the pinned'):
                    voice_engine.fetch_voice_engine(target, download=lambda _: self.fail('No network before notice validation'))
            self.assertFalse(target.exists())

    def test_vosk_downloads_are_verified_and_only_the_engine_module_is_kept(self):
        worker = ('/* rollup-plugin-web-worker-loader */\nvar worker_code = (function (exports) {\n    var voskWasm = {exports: {}};\n'
                  '    (function (module, exports) {\n    \tvar LoadVosk = (function() {\n    \t  return 1;\n    \t})();\n'
                  '    \tmodule.exports = LoadVosk;\n    } (voskWasm));\n})({});\n')
        dist = ("var WorkerFactory = createBase64WorkerFactory('" + base64.b64encode(worker.encode()).decode() + "', null, false);").encode()
        data = io.BytesIO()
        with tarfile.open(fileobj=data, mode='w:gz') as archive:
            info = tarfile.TarInfo('package/dist/vosk.js')
            info.size = len(dist)
            archive.addfile(info, io.BytesIO(dist))
        package = data.getvalue()
        engine = voice_engine.vosk_engine_module(package)
        self.assertTrue(engine.decode().endswith('var LoadVosk = (function() {\n    \t  return 1;\n    \t})();\nexport default LoadVosk;\n'))
        sizes = {name: min(size, 10) for name, size in voice_engine.VOSK_MODEL_FILES.items()}
        zipped = io.BytesIO()
        with zipfile.ZipFile(zipped, 'w') as archive:
            for name, size in sizes.items():
                archive.writestr(f'{voice_engine.VOSK_MODEL_NAME}/{name}', b'x' * size)
        zipped = zipped.getvalue()
        files = {voice_engine.VOSK_PACKAGE['url']: package, voice_engine.VOSK_MODEL['url']: zipped,
                 **{url: b'Apache ' + name.encode() for name, (url, _) in voice_engine.VOSK_LICENSE_FILES.items()}}
        pins = {'VOSK_PACKAGE': {**voice_engine.VOSK_PACKAGE, 'sha256': hashlib.sha256(package).hexdigest()},
                'VOSK_ENGINE': ('vosk-engine.mjs', hashlib.sha256(engine).hexdigest()),
                'VOSK_MODEL': {**voice_engine.VOSK_MODEL, 'sha256': hashlib.sha256(zipped).hexdigest()},
                'VOSK_LICENSE_FILES': {name: (url, hashlib.sha256(files[url]).hexdigest()) for name, (url, _) in voice_engine.VOSK_LICENSE_FILES.items()},
                'VOSK_MODEL_FILES': sizes}
        with tempfile.TemporaryDirectory() as directory, patch.multiple(voice_engine, **pins):
            root = Path(directory)
            voice_engine.fetch_vosk_engine(root, download=files.__getitem__, log=lambda *_: None)
            self.assertTrue(voice_engine.vosk_engine_available(root))
            self.assertEqual((root / 'vosk' / 'engine' / 'vosk-engine.mjs').read_bytes(), engine)
            self.assertEqual(sorted(p.name for p in (root / 'vosk' / 'engine').iterdir()), ['COPYING', 'NOTICE', 'vosk-engine.mjs'])
            tampered = dict(files, **{voice_engine.VOSK_MODEL['url']: zipped + b'!'})
            with self.assertRaisesRegex(ValueError, 'does not match the pinned'):
                voice_engine.fetch_vosk_engine(root / 'other', download=tampered.__getitem__, log=lambda *_: None)
            self.assertFalse((root / 'other').exists())

    def test_dictionary_is_verified_and_turned_into_the_compact_table(self):
        source = (b";;; comment\nis IH1 Z\ni's AY1 Z\nsit S IH1 T\nsit(2) S IH0 T\nsitter S IH1 T ER0\nthe DH AH0\n"
                  b"where's W EH1 R Z\nzhivago ZH IH0 V AA1 G OW0 # foreign\nad-hoc AE1 D HH AA1 K\n")
        table = voice_engine.voice_dictionary_table(source)
        self.assertEqual(gzip.decompress(table).decode(), '0is IZ\n0sit SIT\n3ter SIT3\n0the 8@\n0wheres WERZ\n0zhivago 7IVAGo\n')
        self.assertEqual(table, voice_engine.voice_dictionary_table(source), 'the table is reproducible')
        base = f'https://raw.githubusercontent.com/cmusphinx/cmudict/{voice_engine.DICTIONARY_COMMIT}/'
        files = {base + 'cmudict.dict': source, base + 'LICENSE': b'BSD'}
        pins = {'DICTIONARY_FILES': {name: hashlib.sha256(files[base + name]).hexdigest() for name in ('cmudict.dict', 'LICENSE')}}
        with tempfile.TemporaryDirectory() as directory, patch.multiple(voice_engine, **pins):
            root = Path(directory)
            voice_engine.fetch_voice_dictionary(root, download=files.__getitem__, log=lambda *_: None)
            self.assertEqual(sorted(p.name for p in (root / 'dictionary').iterdir()), ['LICENSE', voice_engine.DICTIONARY_TABLE])
            self.assertEqual((root / 'dictionary' / voice_engine.DICTIONARY_TABLE).read_bytes(), table)
            tampered = dict(files, **{base + 'cmudict.dict': source + b'x X\n'})
            with self.assertRaisesRegex(ValueError, 'does not match the pinned'):
                voice_engine.fetch_voice_dictionary(root / 'other', download=tampered.__getitem__, log=lambda *_: None)
            self.assertFalse((root / 'other').exists())

    def test_pins_are_the_reviewed_release(self):
        self.assertEqual(voice_engine.PACKAGE['version'], '0.1.5')
        self.assertTrue(voice_engine.PACKAGE['url'].startswith('https://registry.npmjs.org/'))
        self.assertTrue(voice_engine.MODEL_BASE.startswith('https://download.moonshine.ai/model/base-en/'))
        self.assertEqual(sum(size for _, size in voice_engine.MODEL_FILES.values()), 141001190)
        self.assertEqual(voice_engine.VOSK_PACKAGE['version'], '0.0.8')
        self.assertTrue(voice_engine.VOSK_PACKAGE['url'].startswith('https://registry.npmjs.org/'))
        self.assertTrue(voice_engine.VOSK_MODEL['url'].startswith('https://alphacephei.com/vosk/models/'))
        self.assertEqual(sum(voice_engine.VOSK_MODEL_FILES.values()), 70898967)
        self.assertEqual(voice_engine.DICTIONARY_COMMIT, '74790861f652b15e4ac49015a90074ad62a27690')


if __name__ == '__main__':
    unittest.main()
