import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen

from server.shared.browser_i18n import IMPORT, browser_i18n_module
from server.shared.server import WEB_ROOT, PetzHTTPServer, handler_for
from deploy.server import production_handler
from tests.petz.test_server import TestStore

NODE = shutil.which('node')


class BrowserI18nMaterializationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / 'content').mkdir(); (self.root / 'shared').mkdir()
        (self.root / 'shared' / 'browser-i18n.js').write_bytes((WEB_ROOT / 'shared' / 'browser-i18n.js').read_bytes())
        (self.root / 'content/ui-en.json').write_bytes((WEB_ROOT / 'content/ui-en.json').read_bytes())

    def test_exact_guard_and_invalid_catalog_fail_closed(self):
        source = (self.root / 'shared' / 'browser-i18n.js').read_text(encoding='utf-8')
        for changed in [source.replace(IMPORT, IMPORT.replace('english', 'other')), source + '\n' + IMPORT]:
            (self.root / 'shared' / 'browser-i18n.js').write_text(changed, encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'guard'):
                browser_i18n_module(self.root)
        (self.root / 'shared' / 'browser-i18n.js').write_text(source, encoding='utf-8')
        for raw in ['[]', '{', '{"x":NaN}']:
            (self.root / 'content/ui-en.json').write_text(raw, encoding='utf-8')
            with self.assertRaises(ValueError):
                browser_i18n_module(self.root)

    @unittest.skipUnless(NODE, 'Node is required for emitted JavaScript execution')
    def test_actual_node_execution_matches_json_semantics(self):
        catalog = json.loads((self.root / 'content/ui-en.json').read_text(encoding='utf-8'))
        catalog['__proto__'] = 'own JSON property'
        catalog['test.unicode'] = 'line\u2028paragraph\u2029surrogate\ud800quote"\\'
        (self.root / 'content/ui-en.json').write_text(json.dumps(catalog), encoding='utf-8')
        emitted = browser_i18n_module(self.root)
        self.assertNotIn(b"with {type:'json'}", emitted)
        path = self.root / 'materialized.mjs'
        path.write_bytes(emitted + b'\nexport {english};\n')
        script = "import {english,createBrowserI18n} from './materialized.mjs';import fs from 'node:fs';import assert from 'node:assert/strict';const expected=JSON.parse(fs.readFileSync('./content/ui-en.json','utf8'));assert.deepEqual(english,expected);assert.equal(Object.hasOwn(english,'__proto__'),true);for(const [k,v]of Object.entries(expected)){if(typeof v==='string'&&!v.includes('{'))assert.equal(createBrowserI18n().t(k),v);}"
        subprocess.run([NODE, '--input-type=module', '-e', script], cwd=self.root, check=True, timeout=30, capture_output=True)

    def test_live_http_source_and_release_root_edits_and_guard_error(self):
        # A release copies i18n unchanged; both modes pass their selected web_root.
        for name in ['source', 'release']:
            with self.subTest(mode=name), patch.dict(os.environ, {'PETZ_CRASH_REPORTS_ENABLED':'false'}):
                selected = self.root / name
                shutil.copytree(self.root / 'content', selected / 'content')
                (selected / 'shared').mkdir(); shutil.copyfile(self.root / 'shared' / 'browser-i18n.js', selected / 'shared' / 'browser-i18n.js')
                server = PetzHTTPServer(('127.0.0.1', 0), production_handler(handler_for(TestStore(), web_root=selected, runtime_config={})))
                thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
                try:
                    url = 'http://127.0.0.1:%s/shared/browser-i18n.js' % server.server_port
                    with urlopen(url, timeout=5) as response:
                        self.assertEqual(response.status, 200)
                        self.assertEqual(response.headers['Content-Type'], 'text/javascript; charset=utf-8')
                        self.assertEqual(response.headers['X-Content-Type-Options'], 'nosniff')
                        self.assertEqual(response.read(), browser_i18n_module(selected))
                    (selected / 'content/ui-en.json').write_text('{"edited":"next request"}', encoding='utf-8')
                    with urlopen(url, timeout=5) as response:
                        self.assertEqual(response.read(), browser_i18n_module(selected))
                    (selected / 'shared' / 'browser-i18n.js').write_text('unexpected', encoding='utf-8')
                    with self.assertLogs('petz', 'ERROR') as logged, self.assertRaises(HTTPError) as caught:
                        urlopen(url, timeout=5)
                    self.assertEqual(caught.exception.code, 500)
                    self.assertEqual([line.splitlines()[0] for line in logged.output], ['ERROR:petz:Could not materialize browser English catalog'])
                finally:
                    server.shutdown(); server.server_close(); thread.join(5)
