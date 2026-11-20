"""Server support for the off-by-default voice commands: headers, the original
vocabulary endpoint, the pinned engine files and the fetch script's checks."""
import base64
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import re
import tarfile
import tempfile
import zipfile
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen

from server.petz import voice_engine
from server.shared.server import PetzHTTPServer, handler_for

PETZ5 = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
MODEL = f'vosk/model/{voice_engine.VOSK_MODEL_NAME}/'
# Stand-ins for the kept files (the real ones are 75 MB): every listed path, with its own small bytes.
FIXTURE = {name: (b'export default 1;' if name.endswith('.mjs') else b'kept ' + name.encode()) for name in voice_engine.kept_file_names()}
LISTED = {name: (len(body), hashlib.sha256(body).hexdigest()) for name, body in FIXTURE.items()}


def write_kept(root, licences=True, only=None):
    for name, body in FIXTURE.items():
        if only is None or name.startswith(only):
            (root / name).parent.mkdir(parents=True, exist_ok=True)
            (root / name).write_bytes(body)
    for name in voice_engine.kept_licence_files() if licences else ():
        if only is None or name.startswith(only):
            (root / name).parent.mkdir(parents=True, exist_ok=True)
            (root / name).write_bytes(b'licence')


class VoiceStore:
    breeds, scenes = {}, {}

    def __init__(self, root):
        self.resource_root = root


class VoiceServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory()
        cls.voice = Path(cls.directory.name) / 'voice'
        with (patch('server.shared.server.ScriptLibrary'), patch('server.shared.server.SoundLibrary'), patch('server.shared.server.TextureLibrary'),
              patch('server.shared.server.ToolboxAssets'), patch('server.shared.server.CursorAssets')):
            cls.server = PetzHTTPServer(('127.0.0.1', 0), handler_for(VoiceStore(PETZ5 / 'Resource'), voice_root=cls.voice))
        cls.listed = patch.object(voice_engine, 'kept_files', lambda: LISTED)
        cls.listed.start()
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f'http://127.0.0.1:{cls.server.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=5)
        cls.listed.stop()
        cls.directory.cleanup()

    def clear(self):
        for path in sorted(self.voice.rglob('*'), reverse=True):
            path.unlink() if path.is_file() or path.is_symlink() else path.rmdir()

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
        with self.fetch('/petz/browser-voice-recognizer-worker.js') as response:
            self.assertEqual(response.status, 200)
            policy = response.headers['Content-Security-Policy']
            self.assertIn("script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval';", policy)
            self.assertIn("default-src 'self'", policy)
        # The page, its modules and the game worker script: WebAssembly only.
        for path in ('/petz/browser-voice-capture.js', '/petz/browser-voice-matcher.js', '/', '/petz/browser-native-application-worker.js', '/petz/native-wasm-kernels.js'):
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
                moonshine = {'available': True, 'engine': '@moonshine-ai/moonshine-wasm 0.1.5', 'model': 'base-en', 'store': []}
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
        rows = [{'path': name, 'size': size, 'sha256': digest} for name, (size, digest) in LISTED.items()]
        write_kept(self.voice, licences=False, only='vosk/')
        try:
            with self.fetch('/voice/vosk/engine/vosk-engine.mjs') as response:
                self.assertEqual(response.status, 404, 'not served without the licence files')
            with self.fetch('/api/voice-engine') as response:
                self.assertEqual(json.load(response)['engines']['vosk']['store'], [], 'nothing to keep while it is not installed')
            write_kept(self.voice, only='vosk/')
            with self.fetch('/api/voice-engine') as response:
                engine = json.load(response)['engines']['vosk']
                self.assertEqual(engine, {'available': True, 'engine': 'vosk-browser 0.0.8', 'model': 'vosk-model-small-en-us-0.15',
                                          'files': list(voice_engine.VOSK_MODEL_FILES), 'store': rows[:-1]})
            for path, kind in [('/voice/vosk/engine/vosk-engine.mjs', 'text/javascript; charset=utf-8'),
                               ('/voice/vosk/model/vosk-model-small-en-us-0.15/graph/Gr.fst', 'application/octet-stream'),
                               ('/voice/vosk/model/vosk-model-small-en-us-0.15/README', 'application/octet-stream')]:
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual((response.status, response.headers['Content-Type'], response.headers['Cache-Control']), (200, kind, 'no-store'))
                    self.assertEqual(response.read(), FIXTURE[path.removeprefix('/voice/')])
            for path in ['/voice/vosk/engine/COPYING', '/voice/vosk/engine/NOTICE', '/voice/vosk/model/LICENSE.txt',
                         '/voice/vosk/model/vosk-model-small-en-us-0.15/graph/../am/final.mdl', '/voice/vosk/http-compression/http-compression.json',
                         '/voice/vosk/model/other/README', '/voice/vosk/model/vosk-model-small-en-us-0.15/graph/words.txt', '/voice/vosk/engine/vosk-engine.mjs?x=1']:
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, 404)
            # The dictionary joins what the browser keeps for either engine once the folder has it.
            write_kept(self.voice, only='dictionary/')
            with self.fetch('/api/voice-engine') as response:
                answer = json.load(response)
                self.assertEqual(answer['engines']['vosk']['store'], rows)
                self.assertEqual(answer['engines']['moonshine']['store'], rows[-1:])
        finally:
            self.clear()

    def test_an_incomplete_or_unlisted_folder_is_not_installed_and_never_an_error(self):
        mdl = MODEL + 'am/final.mdl'
        write_kept(self.voice)
        try:
            # One file of another size (a copy that has not finished, or another file under the name).
            (self.voice / mdl).write_bytes(FIXTURE[mdl] + b'!')
            with self.fetch('/api/voice-engine') as response:
                vosk = json.load(response)['engines']['vosk']
                self.assertEqual((response.status, vosk['available'], vosk['store']), (200, False, []))
            with self.fetch('/voice/' + mdl) as response:
                self.assertEqual((response.status, json.load(response)), (404, {'error': 'Voice engine file not found'}))
            with self.fetch('/voice/' + MODEL + 'README') as response:
                self.assertEqual(response.status, 200, 'the other listed files are still the listed ones')
            # One file missing.
            (self.voice / mdl).unlink()
            with self.fetch('/api/voice-engine') as response:
                self.assertFalse(json.load(response)['engines']['vosk']['available'])
            with self.fetch('/voice/' + mdl) as response:
                self.assertEqual(response.status, 404)
            # A file that is in the folder but not in the list is never served.
            (self.voice / MODEL / 'extra.bin').write_bytes(b'extra')
            with self.fetch('/voice/' + MODEL + 'extra.bin') as response:
                self.assertEqual(response.status, 404)
        finally:
            self.clear()

    def test_a_link_in_the_folder_is_not_followed(self):
        mdl, outside = MODEL + 'am/final.mdl', Path(self.directory.name) / 'outside.bin'
        write_kept(self.voice)
        outside.write_bytes(FIXTURE[mdl])
        (self.voice / mdl).unlink()
        try:
            try:
                (self.voice / mdl).symlink_to(outside)
            except OSError:
                self.skipTest('symbolic links are not available here')
            with self.fetch('/voice/' + mdl) as response:
                self.assertEqual(response.status, 404)
        finally:
            self.clear()
            outside.unlink()

    def test_the_folder_setting_names_where_the_kept_files_are(self):
        self.assertIsNone(voice_engine.load_voice_engine_dir(Path('missing.env'), {}))
        self.assertIsNone(voice_engine.load_voice_engine_dir(Path('missing.env'), {'PETZ_VOICE_ENGINE_DIR': '  '}))
        self.assertEqual(voice_engine.load_voice_engine_dir(Path('missing.env'), {'PETZ_VOICE_ENGINE_DIR': '/data/voice'}), Path('/data/voice'))
        with tempfile.TemporaryDirectory() as directory:
            kept, other = Path(directory) / 'kept', Path(directory) / 'other'
            write_kept(kept)
            store = VoiceStore(PETZ5 / 'Resource')
            with (patch('server.shared.server.ScriptLibrary'), patch('server.shared.server.SoundLibrary'), patch('server.shared.server.TextureLibrary'),
                  patch('server.shared.server.ToolboxAssets'), patch('server.shared.server.CursorAssets')):
                # The setting wins over the voice root; an argument wins over the setting.
                with patch.dict(os.environ, {'PETZ_VOICE_ENGINE_DIR': str(kept)}):
                    by_setting = handler_for(store, voice_root=other)
                    by_argument = handler_for(store, voice_root=other, kept_voice_root=other)
                by_default = handler_for(store, voice_root=other)
            for handler, available in [(by_setting, True), (by_argument, False), (by_default, False)]:
                server = PetzHTTPServer(('127.0.0.1', 0), handler)
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    with urlopen(f'http://127.0.0.1:{server.server_port}/api/voice-engine', timeout=10) as response:
                        self.assertEqual(json.load(response)['engines']['vosk']['available'], available)
                finally:
                    server.shutdown()
                    server.server_close()
                    thread.join(timeout=5)

    def test_dictionary_table_is_served_only_with_its_licence(self):
        write_kept(self.voice, licences=False, only='dictionary/')
        try:
            path = '/voice/dictionary/' + voice_engine.DICTIONARY_TABLE
            with self.fetch(path) as response:
                self.assertEqual(response.status, 404, 'not served without the licence')
            (self.voice / 'dictionary' / 'LICENSE').write_bytes(b'BSD')
            with self.fetch(path) as response:
                self.assertEqual((response.status, response.headers['Content-Type'], response.read()), (200, 'application/gzip', FIXTURE[path.removeprefix('/voice/')]))
            for other in ['/voice/dictionary/LICENSE', '/voice/dictionary/cmudict.dict', path + '?x=1', '/voice/dictionary/../dictionary/' + voice_engine.DICTIONARY_TABLE]:
                with self.subTest(path=other), self.fetch(other) as response:
                    self.assertEqual(response.status, 404)
        finally:
            self.clear()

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
            fetched = {name: ((file := root / name).stat().st_size, hashlib.sha256(file.read_bytes()).hexdigest()) for name in voice_engine.kept_file_names() if name.startswith('vosk/')}
            with patch.object(voice_engine, 'kept_files', lambda: fetched):
                self.assertTrue(voice_engine.vosk_engine_available(root))
            self.assertFalse(voice_engine.vosk_engine_available(root), 'stand-in files are not the listed ones')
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

    def test_the_kept_file_list_names_the_pinned_files(self):
        # server/petz/voice_engine_files.py (tools/petz/voice_engine_manifest.py): what the server offers and a browser keeps.
        listed = voice_engine.kept_files()
        self.assertEqual(list(listed), voice_engine.kept_file_names())
        self.assertEqual(listed['vosk/engine/vosk-engine.mjs'][1], voice_engine.VOSK_ENGINE[1])
        self.assertEqual({name.removeprefix(MODEL): size for name, (size, _) in listed.items() if name.startswith(MODEL)}, voice_engine.VOSK_MODEL_FILES)
        self.assertEqual(sum(size for size, _ in listed.values()), 75837030)
        self.assertTrue(all(re.fullmatch('[a-f0-9]{64}', digest) for _, digest in listed.values()))

    @unittest.skipUnless(voice_engine.vosk_engine_available(), 'the tracked resources/petz/voice files are required')
    def test_the_kept_file_list_is_the_tracked_files(self):
        from tools.petz import voice_engine_manifest
        self.assertEqual(voice_engine_manifest.problems(voice_engine.VOICE_ROOT), [])
        self.assertEqual(voice_engine_manifest.LIST_PATH.read_text(encoding='utf-8'), voice_engine_manifest.source(voice_engine_manifest.build(voice_engine.VOICE_ROOT)))
        with tempfile.TemporaryDirectory() as directory:
            self.assertEqual(len(voice_engine_manifest.problems(Path(directory))), 16 + 4, 'an empty folder lacks every file and licence')

if __name__ == '__main__':
    unittest.main()
