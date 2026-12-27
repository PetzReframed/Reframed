"""Synthetic deployment boundary tests; no original assets or Docker required."""
from email.message import Message
from hashlib import sha256
from http.server import BaseHTTPRequestHandler
import json
from pathlib import Path
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import os
os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the tests (server/shared/runtime_config.py)
from deploy.server import (GameServer, allowed_get, load_babyz_nursery, production_handler, proxy_client,
                           requested_part, verify_bundle)
from server.shared.crash_reports import CrashReportConfig
from server.shared.game_versions import compute_game_versions
from server.petz.rehoming import RehomingConfig
from server.shared.server import handler_for


class DeploymentTests(unittest.TestCase):
    def test_babyz_opt_in_serves_verified_page_and_referenced_assets(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            assets = root / 'assets'
            assets.mkdir()
            body = b'export const nursery = true;'
            name = sha256(body).hexdigest() + '.mjs'
            (assets / name).write_bytes(body)
            extra = sha256(b'private').hexdigest() + '.png'
            (assets / extra).write_bytes(b'private')
            html = f'<script type="module" src="./assets/{name}"></script>'.encode()
            (root / 'index.html').write_bytes(html)
            base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root/'audio', root/'textures',
                               font_packet_path=root/'fonts.json', runtime_config={},
                               crash_report_config=CrashReportConfig(enabled=False, directory=root/'reports'))
            nursery = load_babyz_nursery(root)
            with GameServer(('127.0.0.1', 0), production_handler(base)) as server:
                thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .01}, daemon=True)
                thread.start()
                origin = f'http://127.0.0.1:{server.server_port}'
                def unavailable(path):
                    with self.assertRaises(HTTPError) as error:
                        urlopen(origin + path, timeout=5)
                    with error.exception as response:
                        self.assertEqual(response.status, 404)
                try:
                    route = '/babyz/assets/' + name
                    for path in ('/babyz', '/babyz/', route):
                        unavailable(path)
                    server.RequestHandlerClass = production_handler(base, babyz_nursery=nursery)
                    with urlopen(origin + '/babyz?visit=1', timeout=5) as response:
                        self.assertEqual(response.url, origin + '/babyz/?visit=1')
                        self.assertEqual(response.read(), html)
                        self.assertEqual(response.headers['Cache-Control'], 'no-cache')
                    with urlopen(origin + route, timeout=5) as response:
                        self.assertEqual(response.read(), body)
                        self.assertEqual(response.headers.get_content_type(), 'text/javascript')
                        self.assertIn('immutable', response.headers['Cache-Control'])
                        tag = response.headers['ETag']
                    with self.assertRaises(HTTPError) as cached:
                        urlopen(Request(origin + route, headers={'If-None-Match': tag}), timeout=5)
                    with cached.exception as response:
                        self.assertEqual(response.status, 304)
                    unavailable('/babyz/assets/' + extra)
                    unavailable('/babyz/index.html')
                finally:
                    server.shutdown()
                    thread.join()
            (assets / name).write_bytes(b'different content')
            with self.assertRaisesRegex(ValueError, 'hash mismatch'):
                load_babyz_nursery(root)

    def test_babyz_page_serves_the_rendered_songs_its_records_name(self):
        # The Family Room's records name their songs, FLAC files (babyz/songs.md#the-prepared-family-room).
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / 'assets').mkdir()
            song = b'fLaC\0\0\0\x22'
            digest = sha256(song).hexdigest()
            (root / 'assets' / f'{digest}.flac').write_bytes(song)
            (root / 'index.html').write_bytes(f'<g data-record="0" data-audio="./assets/{digest}.flac"></g>'.encode())
            routes = load_babyz_nursery(root)
            self.assertEqual(routes[f'/babyz/assets/{digest}.flac'],
                             (song, 'audio/flac', f'"{digest}"', root.resolve() / 'assets' / f'{digest}.flac'))
            # An audio element may ask for a part of the song, which Safari requires the server to answer.
            base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root/'audio', root/'textures',
                               font_packet_path=root/'fonts.json', runtime_config={},
                               crash_report_config=CrashReportConfig(enabled=False, directory=root/'reports'))
            with GameServer(('127.0.0.1', 0), production_handler(base, babyz_nursery=routes)) as server:
                thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .01}, daemon=True)
                thread.start()
                try:
                    address = f'http://127.0.0.1:{server.server_port}/babyz/assets/{digest}.flac'

                    def answer(value):
                        with urlopen(Request(address, headers={'Range': value} if value else {}), timeout=5) as response:
                            return response.status, response.headers.get('Content-Range'), response.read()
                    self.assertEqual(answer(None), (200, None, song))
                    self.assertEqual(answer('bytes=0-1'), (206, 'bytes 0-1/8', song[:2]))
                    self.assertEqual(answer('bytes=4-'), (206, 'bytes 4-7/8', song[4:]))
                    self.assertEqual(answer('bytes=-3'), (206, 'bytes 5-7/8', song[5:]))
                    self.assertEqual(answer('bytes=6-99'), (206, 'bytes 6-7/8', song[6:]))
                    for whole in ('bytes=9-', 'bytes=0-1,4-5', 'lines=0-1', 'bytes=-'):
                        self.assertEqual(answer(whole), (200, None, song), whole)
                finally:
                    server.shutdown()
                    thread.join()
            self.assertEqual([requested_part(value, 8) for value in ('bytes=0-0', 'bytes=7-', 'bytes=-0', 'bytes=3-2', None)],
                             [(0, 0), (7, 7), None, None, None])

    def test_game_routes_and_research_routes_are_separate(self):
        for path in ('/', '/index.html', '/petz', '/petz/', '/api/health', '/api/version', '/api/runtime-config', '/api/native-help',
                     '/petz/browser-native-application-host.js', '/petz/native-wasm-kernels.wasm',
                     '/shared/browser-voice-recognizer-worker.js', '/content/about.md', '/content/help/welcome.md', '/content/help/contents.json',
                     '/content/images/intro.png', '/content/images/petz5-reframed-logo.jxl', '/content/images/Logo.2.JXL', '/voice/vosk/model.tar.gz',
                     '/api/native-application/manifest.json', '/api/rehoming/pets', '/api/rehoming/pets/' + 'a1' * 12 + '/preview',
                     '/api/rehoming/name-rules', '/api/crash-reports'):
            self.assertTrue(allowed_get(path), path)
        for path in ('/.env', '/LICENSE', '/petz/index.html', '/api/pet-samples', '/api/catalog', '/api/frames/cat-test',
                     '/api/individual-preview/cat-test', '/api/scenes/test', '/tests/petz/native-application-persistence-fixture.js',
                     '/api/native-application/../../.env', '/voice/../.env', '/content/images/../x.jxl', '/content/images/sub/x.jxl', '/content/images/.jxl', '/content/x.jxl',
                     '/content/help/../x.md', '/content/help/sub/x.md', '/content/other/x.md', '/content/help/x.json', '/api/rehoming/pets/' + 'a1' * 12, '/api/rehoming/pets/' + 'a1' * 12 + '/claim',
                     '/api/rehoming/pets/x/preview', '/api/rehoming/pets/' + 'a1' * 12 + '/preview/..'):
            self.assertFalse(allowed_get(path), path)

    def test_restored_room_routes_accept_art_and_sound_names(self):
        prefix = '/petz/restored-rooms/'
        for path in ('Family%20Room/FAMROOM.jxl', 'Gypsy%20CircusTrn/BACKDROP.json',
                     'Kitchen/SINK.flh', 'South%20Seas%20IslandTrn/sound-1.pzsf'):
            self.assertTrue(allowed_get(prefix + path), path)
        for path in ('rooms.json', 'Arabia/extra/image.jxl', 'Arabia/image.exe',
                     'Room%2FName/image.jxl', 'A' * 65 + '/image.jxl', 'Arabia/' + 'A' * 101 + '.spr'):
            self.assertFalse(allowed_get(prefix + path), path)

    def test_proxy_identity_only_trusted_peer(self):
        headers = Message(); headers['X-Petz-Client-IP'] = '203.0.113.4'
        resolver = lambda *args, **kwargs: [(2, 1, 6, '', ('172.19.0.2', 0))]
        self.assertEqual(proxy_client('172.19.0.2', headers, 'gateway', resolver), '203.0.113.4')
        self.assertEqual(proxy_client('203.0.113.8', headers, 'gateway', resolver), '203.0.113.8')
        self.assertEqual(proxy_client('172.19.0.2', headers, '', resolver), '172.19.0.2')
        headers['X-Petz-Client-IP'] = '198.51.100.2'
        with self.assertRaises(ValueError): proxy_client('172.19.0.2', headers, 'gateway', resolver)
        del headers['X-Petz-Client-IP']; headers['X-Petz-Client-IP'] = 'not-an-ip'
        with self.assertRaises(ValueError): proxy_client('172.19.0.2', headers, 'gateway', resolver)
        with patch('deploy.server.socket.getaddrinfo', side_effect=OSError):
            self.assertEqual(proxy_client('172.19.0.2', headers, 'gateway', lambda *a, **k: (_ for _ in ()).throw(OSError())), '172.19.0.2')

    def test_forwarded_peer_is_restored_after_failed_request(self):
        class Base:
            def do_POST(self):
                self.observed = self.client_address
                raise RuntimeError('request failed')
        handler = production_handler(Base, 'gateway')()
        handler.path='/api/crash-reports'; handler.client_address=('172.19.0.2', 10); handler.headers=Message()
        with patch('deploy.server.proxy_client', return_value='203.0.113.4'):
            with self.assertRaises(RuntimeError): handler.do_POST()
        self.assertEqual(handler.observed, ('203.0.113.4', 10))
        self.assertEqual(handler.client_address, ('172.19.0.2', 10))

    def test_bug_reports_pass_the_production_gate_on_the_crash_report_route(self):
        # Help > Report a Bug... sends to /api/crash-reports, the route the gate already lets through; it has no route of its own.
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            base=handler_for(SimpleNamespace(breeds={},scenes={},resource_root=root),root/'audio',root/'textures',font_packet_path=root/'native-fonts.json',
                             runtime_config={'hidden':[],'disabled':[]},voice_root=root/'voice',
                             crash_report_config=CrashReportConfig(enabled=True,directory=root/'reports',screenshot_enabled=False,saved_data_enabled=False))
            server=GameServer(('127.0.0.1',0),production_handler(base))
            thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
            url=f'http://127.0.0.1:{server.server_port}'
            def post(path,payload):
                request=Request(url+path,data=json.dumps(payload).encode(),headers={'Content-Type':'application/json','Origin':url})
                try:
                    with urlopen(request,timeout=5) as answer:return answer.status,json.load(answer)
                except HTTPError as error:
                    with error:return error.code,json.load(error)
            try:
                code='BUG-1A2B3C4D';report=f'Petz Reframed bug report\nCode: {code}\nKind: bug report written by the player; the game did not stop\n'
                status,answer=post('/api/crash-reports',{'code':code,'report':report})
                self.assertEqual(status,201,answer);self.assertRegex(answer['id'],r'^\d{8}T\d{6}\.\d{6}Z-BUG-1A2B3C4D-[0-9a-f]{24}$')
                self.assertTrue((root/'reports'/(answer['id']+'.log')).read_text(encoding='utf-8').startswith(report))
                status,answer=post('/api/crash-reports',{'code':'RF-1234ABCD','report':'Petz5Reframed error report\nCode: RF-1234ABCD\nError: old page\n'})
                self.assertEqual(status,201,answer);self.assertIn('-RF-1234ABCD-',answer['id'])
                for path in ('/api/bug-reports','/api/crash-reports/bug'):
                    self.assertEqual(post(path,{'code':code,'report':report}),(404,{'error':'Not found'}),path)
                # A game that sends its reports here from elsewhere (the desktop game, a page of another origin) reads the settings first.
                with urlopen(url+'/api/crash-reports',timeout=5) as answer:
                    settings=json.load(answer);self.assertEqual((answer.status,answer.headers['Cache-Control']),(200,'no-store'))
                self.assertEqual((settings['enabled'],settings['screenshotEnabled'],settings['savedDataEnabled']),(True,False,False))
                self.assertEqual(len(list((root/'reports').glob('*.log'))),2)
            finally:
                server.shutdown();server.server_close();thread.join(timeout=5)

    def test_bundle_readiness_hashes_every_payload(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp); bundle=root/'native-application';bundle.mkdir()
            (root/'help').mkdir();(root/'help/petz5-help.json').write_text('{}')
            def entry(data):
                digest=sha256(data).hexdigest();name=digest+'.json';(bundle/name).write_bytes(data)
                return {'file':name,'sha256':digest,'size':len(data)}
            strings=entry(b'["test"]'); resource=entry(b'{"test":true}')
            manifest={'format':'petz-native-application-v1','strings':strings,'entries':[resource]}
            target=bundle/'manifest.json'
            target.write_text(json.dumps(manifest));verify_bundle(root)
            (bundle/resource['file']).write_bytes(b'{"test":fals}')
            with self.assertRaisesRegex(ValueError,'checksum'):verify_bundle(root)
            (bundle/resource['file']).write_bytes(b'bad')
            with self.assertRaisesRegex(ValueError,'size'):verify_bundle(root)
            resource['file']='../secret.json';target.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError,'descriptor'):verify_bundle(root)
            target.write_text('[]')
            with self.assertRaisesRegex(ValueError,'format'):verify_bundle(root)

    def test_small_responses_are_not_delayed_by_nagle(self):
        from server.shared.server import handler_for
        from server.shared.crash_reports import CrashReportConfig
        from types import SimpleNamespace
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            base=handler_for(SimpleNamespace(breeds={},scenes={},resource_root=root),root/'audio',root/'textures',font_packet_path=root/'native-fonts.json',
                             runtime_config={},crash_report_config=CrashReportConfig(enabled=False,directory=root/'reports'))
            self.assertTrue(base.disable_nagle_algorithm);self.assertTrue(production_handler(base).disable_nagle_algorithm)

    def test_bundle_readiness_hashes_every_byte_file_of_a_v2_bundle(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp); bundle=root/'native-application';bundle.mkdir()
            (root/'help').mkdir();(root/'help/petz5-help.json').write_text('{}')
            def entry(data,extension='.json'):
                digest=sha256(data).hexdigest();name=digest+extension;(bundle/name).write_bytes(data)
                return {'file':name,'sha256':digest,'size':len(data)}
            room,toy=entry(b'room bytes','.bin'),entry(b'toy bytes!','.bin')
            manifest={'format':'petz-native-application-v2','strings':entry(b'["test"]'),'entries':[entry(b'{"test":true}')],
                      'bytes':{'size':20,'files':[{'name':'Area/Room.env',**room},{'name':'Toyz/Ball.toy',**toy}]}}
            target=bundle/'manifest.json';target.write_text(json.dumps(manifest));verify_bundle(root)
            (bundle/toy['file']).write_bytes(b'toy bytes?')
            with self.assertRaisesRegex(ValueError,'checksum'):verify_bundle(root)
            (bundle/toy['file']).write_bytes(b'toy bytes!');manifest['bytes']['size']=21;target.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError,'size mismatch'):verify_bundle(root)
            manifest['bytes']={'size':20,'parts':[room,toy]};target.write_text(json.dumps(manifest))  # a v2 table lists `files`
            with self.assertRaisesRegex(ValueError,'byte table'):verify_bundle(root)

    def test_http_headers_and_route_gates(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            store=SimpleNamespace(breeds={},scenes={},resource_root=root)
            base=handler_for(store,root/'audio',root/'textures',font_packet_path=root/'native-fonts.json',
                             runtime_config={'hidden':[],'disabled':[]},voice_root=root/'voice',
                             crash_report_config=CrashReportConfig(enabled=False,directory=root/'reports'),
                             rehoming_config=RehomingConfig(enabled=True,directory=root/'rehoming'))
            server=GameServer(('127.0.0.1',0),production_handler(base))
            thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
            url=f'http://127.0.0.1:{server.server_port}'
            try:
                for path in ('/api/health','/api/runtime-config','/petz/','/petz/browser-native-application-worker.js','/petz/native-wasm-kernels.wasm'):
                    with urlopen(url+path,timeout=5) as answer:
                        self.assertEqual(answer.status,200)
                        self.assertEqual(answer.headers['Cross-Origin-Opener-Policy'],'same-origin')
                        self.assertEqual(answer.headers['Cross-Origin-Embedder-Policy'],'require-corp')
                        self.assertIn("'wasm-unsafe-eval'",answer.headers['Content-Security-Policy'])
                        self.assertNotIn("'unsafe-eval'",answer.headers['Content-Security-Policy'])
                        answer.read()
                for path in ('/.env','/api/catalog','/api/pet-samples','/tests/petz/native-application-persistence-fixture.js'):
                    with self.assertRaises(HTTPError) as result:urlopen(url+path,timeout=5)
                    self.assertEqual(result.exception.code,404);result.exception.close()
                with self.assertRaises(HTTPError) as result:
                    urlopen(Request(url+'/api/frames/example',data=b'{}',headers={'Content-Type':'application/json'}),timeout=5)
                self.assertEqual(result.exception.code,404);result.exception.close()
                # Rehoming: the listing and a listed pet's preview pass the gate and are answered by the store (no such pet here);
                # no other GET under the listing does.
                with urlopen(url+'/api/rehoming/pets',timeout=5) as answer:self.assertEqual(json.load(answer),{'pets':[]})
                # The rules of the name check of shared pets, for the page's own check (server/petz/name_filter.py).
                with urlopen(url+'/api/rehoming/name-rules',timeout=5) as answer:self.assertEqual(set(json.load(answer)),{'maxLength','cp1252','letters','symbols','anywhere','word','allowed'})
                for path,error in (('/api/rehoming/pets/'+'a1'*12+'/preview','adopted'),('/api/rehoming/pets/'+'a1'*12+'/claim','Not found'),('/api/rehoming/pets/'+'a1'*12,'Not found')):
                    with self.assertRaises(HTTPError) as result:urlopen(url+path,timeout=5)
                    self.assertEqual((result.exception.code,json.load(result.exception)),(404,{'error':error}),path);result.exception.close()
            finally:
                server.shutdown();server.server_close();thread.join(timeout=5)
                self.assertFalse(thread.is_alive())

    def test_version_endpoint_and_per_game_isolation(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            web = root / 'web'
            for rel, content in (
                ('petz/browser-capabilities.js', b'window.ok=1;'),
                ('shared/xp-window.css', b'.win{}'),
                ('shared/browser-picture-keep-worker.js', b'self.onmessage=()=>{};'),
                ('shared/browser-file-archive-worker.js', b'self.onmessage=()=>{};'),
                ('content/about.md', b'About Petz'),
                ('icons/icon-192.png', b'PNG'),
                ('oddballz/content/status.json', b'{"milestone":1}'),
                ('oddballz/icons/icon-192.png', b'OPNG'),
            ):
                target = web / rel
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(content)

            def make_release(petz_js, odd_js, shared_wasm=b'WASM'):
                entries = {
                    'app.js': petz_js,
                    'oddballz-app.js': odd_js,
                    'jxl_dec.wasm': shared_wasm,
                }
                files = {name: {'path': name, 'size': len(data), 'sha256': sha256(data).hexdigest()}
                         for name, data in entries.items()}
                release_id = sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()
                return SimpleNamespace(
                    current=SimpleNamespace(identifier=release_id, files=files),
                    index=f'<script src="/releases/{release_id}/app.js"></script>'.encode(),
                    oddballz_index=f'<script src="/releases/{release_id}/oddballz-app.js"></script>'.encode(),
                )

            def make_runtime(petz_hash, odd_hash, babyz_hash):
                return SimpleNamespace(manifest={'files': [
                    {'path': 'native-application/manifest.json', 'size': 10, 'sha256': petz_hash},
                    {'path': 'oddballz/bundle/manifest.json', 'size': 10, 'sha256': odd_hash},
                    {'path': 'babyz/index.html', 'size': 10, 'sha256': babyz_hash},
                ]})

            def make_babyz(html):
                return {'/babyz/': (html, 'text/html; charset=utf-8', f'"{sha256(html).hexdigest()}"', root / 'index.html')}

            rel_a = make_release(b'petz-v1', b'odd-v1')
            rt_a = make_runtime('1' * 64, '2' * 64, '3' * 64)
            bz_a = make_babyz(b'<html>babyz-v1</html>')
            v0 = compute_game_versions(web, releases=rel_a, prepared_runtime=rt_a, chooser=True, babyz_routes=bz_a)
            self.assertEqual(set(v0), {'petz', 'oddballz', 'babyz'})
            for token in v0.values():
                self.assertRegex(token, r'^[0-9a-f]{20}$')

            # Changing only Petz release code or assets updates only Petz.
            v_petz_code = compute_game_versions(web, releases=make_release(b'petz-v2', b'odd-v1'), prepared_runtime=rt_a, chooser=True, babyz_routes=bz_a)
            self.assertNotEqual(v_petz_code['petz'], v0['petz'])
            self.assertEqual(v_petz_code['oddballz'], v0['oddballz'])
            self.assertEqual(v_petz_code['babyz'], v0['babyz'])

            v_petz_asset = compute_game_versions(web, releases=rel_a, prepared_runtime=make_runtime('4' * 64, '2' * 64, '3' * 64), chooser=True, babyz_routes=bz_a)
            self.assertNotEqual(v_petz_asset['petz'], v0['petz'])
            self.assertEqual(v_petz_asset['oddballz'], v0['oddballz'])
            self.assertEqual(v_petz_asset['babyz'], v0['babyz'])

            # Changing only Oddballz release code or assets updates only Oddballz.
            v_odd_code = compute_game_versions(web, releases=make_release(b'petz-v1', b'odd-v2'), prepared_runtime=rt_a, chooser=True, babyz_routes=bz_a)
            self.assertEqual(v_odd_code['petz'], v0['petz'])
            self.assertNotEqual(v_odd_code['oddballz'], v0['oddballz'])
            self.assertEqual(v_odd_code['babyz'], v0['babyz'])

            v_odd_asset = compute_game_versions(web, releases=rel_a, prepared_runtime=make_runtime('1' * 64, '5' * 64, '3' * 64), chooser=True, babyz_routes=bz_a)
            self.assertEqual(v_odd_asset['petz'], v0['petz'])
            self.assertNotEqual(v_odd_asset['oddballz'], v0['oddballz'])
            self.assertEqual(v_odd_asset['babyz'], v0['babyz'])

            # Changing only Babyz updates only Babyz.
            v_babyz = compute_game_versions(web, releases=rel_a, prepared_runtime=make_runtime('1' * 64, '2' * 64, '6' * 64), chooser=True, babyz_routes=make_babyz(b'<html>babyz-v2</html>'))
            self.assertEqual(v_babyz['petz'], v0['petz'])
            self.assertEqual(v_babyz['oddballz'], v0['oddballz'])
            self.assertNotEqual(v_babyz['babyz'], v0['babyz'])

            # Disabled games are omitted.
            v_petz_only = compute_game_versions(web, releases=rel_a, prepared_runtime=rt_a, chooser=False, babyz_routes=None)
            self.assertEqual(set(v_petz_only), {'petz'})

            # HTTP contract: 200 JSON with Cache-Control: no-store, 400 on query parameters.
            base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root / 'audio', root / 'textures',
                               font_packet_path=root / 'native-fonts.json', runtime_config={}, game_chooser=True,
                               crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'))
            with GameServer(('127.0.0.1', 0), production_handler(base, babyz_nursery=bz_a)) as server:
                thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .01}, daemon=True)
                thread.start()
                origin = f'http://127.0.0.1:{server.server_port}'
                try:
                    with urlopen(origin + '/api/version', timeout=5) as response:
                        self.assertEqual(response.status, 200)
                        self.assertEqual(response.headers['Cache-Control'], 'no-store')
                        payload = json.load(response)
                        self.assertEqual(set(payload), {'petz', 'oddballz', 'babyz'})
                        self.assertEqual(payload['babyz'], v0['babyz'])
                    with self.assertRaises(HTTPError) as rejected:
                        urlopen(origin + '/api/version?game=petz', timeout=5)
                    with rejected.exception as response:
                        self.assertEqual(response.status, 400)
                finally:
                    server.shutdown()
                    thread.join()


if __name__=='__main__':unittest.main()
