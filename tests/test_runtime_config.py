import json
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.request import urlopen
from urllib.error import HTTPError
from petz.runtime_config import load_runtime_config
from petz.server import handler_for, PetzHTTPServer
from tests.test_server import TestStore

class RuntimeConfigTests(unittest.TestCase):
 def load(self, text='', env=None):
  with tempfile.TemporaryDirectory() as directory:
   path=Path(directory)/'.env';path.write_text(text,encoding='utf-8')
   return load_runtime_config(path,{} if env is None else env)
 def test_defaults_and_missing_file(self):
  with tempfile.TemporaryDirectory() as directory:
   self.assertEqual(load_runtime_config(Path(directory)/'missing',{}),{'hidden':[],'disabled':[],'allowPrototype':True,'skipPregame':False,'frameInterpolation':'pose','fps':60})
 def test_quotes_comments_containers_and_command_ids(self):
  config=self.load('# note\nPETZ_UI_HIDDEN="menu.web, toolbar.import_pet,menu.web" # comment\nexport PETZ_UI_DISABLED=menu.file.import_from,command.20003 # exit\nPETZ_ALLOW_PROTOTYPE=false')
  self.assertEqual(config,{'hidden':['menu.web','toolbar.import_pet'],'disabled':['menu.file.import_from','command.20003'],'allowPrototype':False,'skipPregame':False,'frameInterpolation':'pose','fps':60})
 def test_process_environment_overrides_file_including_empty_value(self):
  self.assertEqual(self.load('PETZ_UI_HIDDEN=menu.web',{'PETZ_UI_HIDDEN':'','PETZ_UI_DISABLED':'window.close'})['hidden'],[])
 def test_only_public_allowlisted_settings_are_exported(self):
  config=self.load('PASSWORD=secret\nAPI_TOKEN=private',{'PASSWORD':'secret','API_TOKEN':'private'})
  self.assertEqual(set(config),{'hidden','disabled','allowPrototype','skipPregame','frameInterpolation','fps'})
  self.assertNotIn('secret',json.dumps(config))
 def test_invalid_controls_and_booleans_fail_startup(self):
  for text in ['PETZ_FPS=30','PETZ_FPS=sixty','PETZ_FRAME_INTERPOLATION=smooth','PETZ_UI_HIDDEN=toolbar.typo','PETZ_UI_DISABLED=command.NaN','PETZ_ALLOW_PROTOTYPE=perhaps','PETZ_SKIP_PREGAME=yes','PETZ_SKIP_PREGAME=','PETZ_UI_HIDDEN="menu.web']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
 def test_fps_default_is_60_and_accepts_20_40_60(self):
  self.assertEqual(self.load('')['fps'],60)
  self.assertEqual(self.load('PETZ_FPS=20')['fps'],20)
  self.assertEqual(self.load('PETZ_FPS=60',{'PETZ_FPS':'40'})['fps'],40)
 def test_frame_interpolation_selects_pose_translation_or_off(self):
  self.assertEqual(self.load('')['frameInterpolation'],'pose')
  self.assertEqual(self.load('PETZ_FRAME_INTERPOLATION=Translation')['frameInterpolation'],'translation')
  self.assertEqual(self.load('PETZ_FRAME_INTERPOLATION=pose',{'PETZ_FRAME_INTERPOLATION':'off'})['frameInterpolation'],'off')
 def test_skip_pregame_is_an_opt_in_boolean_overridable_by_process_env(self):
  self.assertTrue(self.load('PETZ_SKIP_PREGAME=TRUE')['skipPregame'])
  self.assertFalse(self.load('PETZ_SKIP_PREGAME=false')['skipPregame'])
  self.assertFalse(self.load('PETZ_SKIP_PREGAME=true',{'PETZ_SKIP_PREGAME':'false'})['skipPregame'])
  self.assertTrue(self.load('',{'PETZ_SKIP_PREGAME':'true'})['skipPregame'])
 def test_public_endpoint_and_private_env_file(self):
  config=self.load('PETZ_UI_DISABLED=menu.help\nPETZ_SKIP_PREGAME=true')
  with PetzHTTPServer(('127.0.0.1',0),handler_for(TestStore(),runtime_config=config)) as server:
   thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
   try:
    base=f'http://127.0.0.1:{server.server_port}'
    with urlopen(base+'/api/runtime-config') as response:
     self.assertEqual(json.load(response),config);self.assertEqual(response.headers['Cache-Control'],'no-store')
    with self.assertRaises(HTTPError) as error:urlopen(base+'/.env')
    self.assertEqual(error.exception.code,404)
   finally:server.shutdown();thread.join()
