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

from deploy.server import GameServer, allowed_get, production_handler, proxy_client, verify_bundle
from petz.crash_reports import CrashReportConfig
from petz.server import handler_for


class DeploymentTests(unittest.TestCase):
    def test_game_routes_and_research_routes_are_separate(self):
        for path in ('/', '/api/health', '/api/runtime-config', '/api/native-help',
                     '/browser-native-application-host.js', '/native-wasm-kernels.wasm',
                     '/browser-voice-recognizer-worker.js', '/content/help.md',
                     '/content/images/intro.png', '/voice/vosk/model.tar.gz',
                     '/api/native-application/manifest.json'):
            self.assertTrue(allowed_get(path), path)
        for path in ('/.env', '/LICENSE', '/api/pet-samples', '/api/catalog', '/api/frames/cat-test',
                     '/api/individual-preview/cat-test', '/api/scenes/test', '/tests/native-application-persistence-fixture.js',
                     '/api/native-application/../../.env', '/voice/../.env'):
            self.assertFalse(allowed_get(path), path)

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

    def test_http_headers_and_route_gates(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            store=SimpleNamespace(breeds={},scenes={},resource_root=root)
            base=handler_for(store,root/'audio',root/'textures',font_packet_path=root/'native-fonts.json',
                             runtime_config={'hidden':[],'disabled':[]},voice_root=root/'voice',
                             crash_report_config=CrashReportConfig(enabled=False,directory=root/'reports'))
            server=GameServer(('127.0.0.1',0),production_handler(base))
            thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
            url=f'http://127.0.0.1:{server.server_port}'
            try:
                for path in ('/api/health','/api/runtime-config','/','/browser-native-application-worker.js','/native-wasm-kernels.wasm'):
                    with urlopen(url+path,timeout=5) as answer:
                        self.assertEqual(answer.status,200)
                        self.assertEqual(answer.headers['Cross-Origin-Opener-Policy'],'same-origin')
                        self.assertEqual(answer.headers['Cross-Origin-Embedder-Policy'],'require-corp')
                        self.assertIn("'wasm-unsafe-eval'",answer.headers['Content-Security-Policy'])
                        self.assertNotIn("'unsafe-eval'",answer.headers['Content-Security-Policy'])
                        answer.read()
                for path in ('/.env','/api/catalog','/api/pet-samples','/tests/native-application-persistence-fixture.js'):
                    with self.assertRaises(HTTPError) as result:urlopen(url+path,timeout=5)
                    self.assertEqual(result.exception.code,404);result.exception.close()
                with self.assertRaises(HTTPError) as result:
                    urlopen(Request(url+'/api/frames/example',data=b'{}',headers={'Content-Type':'application/json'}),timeout=5)
                self.assertEqual(result.exception.code,404);result.exception.close()
            finally:
                server.shutdown();server.server_close();thread.join(timeout=5)
                self.assertFalse(thread.is_alive())


if __name__=='__main__':unittest.main()
