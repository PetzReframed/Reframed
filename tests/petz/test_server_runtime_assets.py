"""Prepared game routes require no imported installation or research services."""
from contextlib import ExitStack
import base64
import hashlib
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from server.shared.crash_reports import CrashReportConfig
from server.petz.runtime_assets import RuntimeAssets
from server.shared.server import PetzHTTPServer, handler_for


class PreparedRuntimeServerTests(unittest.TestCase):
    def test_gameplay_routes_and_voice_work_without_research_construction(self):
        with tempfile.TemporaryDirectory() as temp, ExitStack() as stack:
            root=Path(temp);(root/'native-application').mkdir();(root/'help').mkdir()
            packet=b'{"fixture":true}';name=hashlib.sha256(packet).hexdigest()+'.json'
            (root/'native-application'/name).write_bytes(packet)
            (root/'native-application/manifest.json').write_bytes(b'{"format":"fixture"}')
            (root/'help/petz5-help.json').write_bytes(b'{"help":"prepared"}')
            (root/'widescreen').mkdir()
            (root/'widescreen/wide-kitchenn.jxl').write_bytes(b'room backdrop')
            (root/'widescreen/wide-p4-kitchen.jxl').write_bytes(b'restored room backdrop')
            vocabulary=[{'module':'Petz 5 Rez.dll','resource':'VOICEREC_GLOBAL','bytes':base64.b64encode(b'voice').decode()}]
            assets=RuntimeAssets(root,{},vocabulary)
            for library in ['ScriptLibrary','SoundLibrary','TextureLibrary','ToolboxAssets','CursorAssets','native_voice_resources']:
                stack.enter_context(patch('server.shared.server.'+library,side_effect=AssertionError('Research code used: '+library)))
            base=handler_for(None,prepared_runtime=assets,runtime_config={'hidden':[],'disabled':[]},
                crash_report_config=CrashReportConfig(enabled=False,directory=root/'reports'))
            server=PetzHTTPServer(('127.0.0.1',0),base);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
            origin=f'http://127.0.0.1:{server.server_port}'
            try:
                for endpoint,expected in [('/api/native-application/'+name,packet),('/api/native-help',b'{"help":"prepared"}'),
                                          ('/content/images/wide-kitchenn.jxl',b'room backdrop'),
                                          ('/content/images/wide-p4-kitchen.jxl',b'restored room backdrop')]:
                    with urlopen(origin+endpoint,timeout=5) as response:
                        self.assertEqual(response.read(),expected)
                        self.assertEqual(response.headers['Cross-Origin-Embedder-Policy'],'require-corp')
                with urlopen(origin+'/api/voice-vocabulary',timeout=5) as response:self.assertEqual(json.load(response),{'resources':vocabulary})
                # A prepared runtime holds no voice files a browser keeps; without PETZ_VOICE_ENGINE_DIR there is no folder for them.
                with urlopen(origin+'/api/voice-engine',timeout=5) as response:
                    answer=json.load(response);self.assertFalse(answer['available']);self.assertEqual([(e['available'],e['store']) for e in answer['engines'].values()],[(False,[]),(False,[])])
                with self.assertRaises(HTTPError) as missing:urlopen(origin+'/voice/vosk/engine/vosk-engine.mjs',timeout=5)
                self.assertEqual(missing.exception.code,404)
                with urlopen(origin+'/api/runtime-config',timeout=5) as response:self.assertTrue(json.load(response)['buildId'])
                for endpoint in ['/api/catalog','/api/native-font-resources','/api/native-application-splash-fonts','/api/ui/cursor','/api/pet-samples','/tests/petz/native-application-persistence-fixture.js']:
                    with self.assertRaises(HTTPError) as error:urlopen(origin+endpoint,timeout=5)
                    self.assertEqual(error.exception.code,404)
                with self.assertRaises(HTTPError) as error:urlopen(Request(origin+'/api/frames/fixture',data=b'{}'),timeout=5)
                self.assertEqual(error.exception.code,404)
            finally:server.shutdown();server.server_close();thread.join(timeout=5)

    def test_modes_are_explicit_and_voice_csp_is_overridable(self):
        with self.assertRaises(ValueError):handler_for()
        with self.assertRaises(ValueError):handler_for(object(),prepared_runtime=object())
        with self.assertRaises(TypeError):handler_for(None,prepared_runtime=object())
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);runtime=RuntimeAssets(root,{},[])
            with self.assertRaises(ValueError):handler_for(None,prepared_runtime=runtime,application_bundle_root=root)
            base=handler_for(None,prepared_runtime=runtime,crash_report_config=CrashReportConfig(enabled=False,directory=root/'reports'))
            request=object.__new__(base);request.path='/shared/browser-voice-recognizer-worker.js'
            self.assertTrue(request.is_voice_worker_response());request.path='/petz/app.js';self.assertFalse(request.is_voice_worker_response())


if __name__=='__main__':unittest.main()
