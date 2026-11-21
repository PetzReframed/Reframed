from server.shared.browser_i18n import browser_i18n_module
import json
import threading
import unittest
from urllib.request import urlopen
from urllib.error import HTTPError
from server.shared.server import PetzHTTPServer, handler_for, WEB_ROOT
from tests.petz.test_server import TestStore

class BrowserI18nRoutesTests(unittest.TestCase):
    def test_catalog_and_module_are_exact_explicit_routes(self):
        server=PetzHTTPServer(('127.0.0.1',0),handler_for(TestStore()))
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            base='http://127.0.0.1:'+str(server.server_port)
            for path,mime in [('/shared/browser-i18n.js','text/javascript'),('/shared/browser-mobile-layout.js','text/javascript'),('/content/ui-en.json','application/json'),
                              *[('/petz/'+name,'text/javascript') for name in ('browser-native-resource-labels.js','browser-language-settings.js','browser-mobile-controls.js','browser-audio-unlock.js','browser-player-transfer-panel.js')]]:
                with urlopen(base+path) as response:
                    self.assertEqual(response.headers.get_content_type(),mime)
                    self.assertEqual(response.read(), browser_i18n_module(WEB_ROOT) if path == '/shared/browser-i18n.js' else (WEB_ROOT/path.lstrip('/')).read_bytes())
            with urlopen(base+'/content/ui-en.json') as response:
                self.assertEqual(json.load(response)['action.run'],'Run')
            for path in ('/content/ui-fr.json','/content/not-a-catalog.json','/content/../server.py'):
                with self.assertRaises(HTTPError) as error:urlopen(base+path)
                self.assertEqual(error.exception.code,404)
        finally:
            server.shutdown();server.server_close();thread.join()
