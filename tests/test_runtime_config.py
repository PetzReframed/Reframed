import json
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.request import urlopen
from urllib.error import HTTPError
from petz.runtime_config import load_intro_welcome, load_runtime_config
from petz.server import handler_for, PetzHTTPServer
from tests.test_server import TestStore

class RuntimeConfigTests(unittest.TestCase):
 def load(self, text='', env=None):
  with tempfile.TemporaryDirectory() as directory:
   path=Path(directory)/'.env';path.write_text(text,encoding='utf-8')
   return load_runtime_config(path,{} if env is None else env)
 def test_defaults_and_missing_file(self):
  with tempfile.TemporaryDirectory() as directory:
   self.assertEqual(load_runtime_config(Path(directory)/'missing',{}),{'hidden':[],'disabled':[],'skipPregame':False,'frameInterpolation':'pose','fps':20})
 def test_quotes_comments_containers_and_command_ids(self):
  config=self.load('# note\nPETZ_UI_HIDDEN="menu.web, toolbar.import_pet,menu.web" # comment\nexport PETZ_UI_DISABLED=menu.file.import_from,command.20003 # exit\nPETZ_ALLOW_PROTOTYPE=false')
  self.assertEqual(config,{'hidden':['menu.web','toolbar.import_pet'],'disabled':['menu.file.import_from','command.20003'],'skipPregame':False,'frameInterpolation':'pose','fps':20})
 def test_player_backup_toolbar_controls(self):
  self.assertEqual(self.load('PETZ_UI_HIDDEN=toolbar.back_up\nPETZ_UI_DISABLED=toolbar.restore')['hidden'],['toolbar.back_up'])
  self.assertEqual(self.load('PETZ_UI_DISABLED=toolbar.restore')['disabled'],['toolbar.restore'])
 def test_go_to_website_rows_and_general_options_overlay_control(self):
  # Port keys: Go To rows by label (goto.<label>) or command, and the FPS / TPS overlay switch in General Options.
  config=self.load('PETZ_UI_HIDDEN=goto.www_petz_com,goto.petz_publisher\nPETZ_UI_DISABLED=menu.options.general_options.fps_overlay,goto')
  self.assertEqual(config['hidden'],['goto.www_petz_com','goto.petz_publisher'])
  self.assertEqual(config['disabled'],['menu.options.general_options.fps_overlay','goto'])
  self.assertEqual(self.load('PETZ_UI_HIDDEN=command.11020,command.11022')['hidden'],['command.11020','command.11022'])
  for text in ['PETZ_UI_HIDDEN=goto.','PETZ_UI_HIDDEN=goto.WWW','PETZ_UI_HIDDEN=gotox']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
 def test_process_environment_overrides_file_including_empty_value(self):
  self.assertEqual(self.load('PETZ_UI_HIDDEN=menu.web',{'PETZ_UI_HIDDEN':'','PETZ_UI_DISABLED':'window.close'})['hidden'],[])
 def test_only_public_allowlisted_settings_are_exported(self):
  config=self.load('PASSWORD=secret\nAPI_TOKEN=private',{'PASSWORD':'secret','API_TOKEN':'private'})
  self.assertEqual(set(config),{'hidden','disabled','skipPregame','frameInterpolation','fps'})
  self.assertNotIn('secret',json.dumps(config))
 def test_invalid_controls_and_booleans_fail_startup(self):
  for text in ['PETZ_FPS=30','PETZ_FPS=sixty','PETZ_FRAME_INTERPOLATION=smooth','PETZ_UI_HIDDEN=toolbar.typo','PETZ_UI_DISABLED=command.NaN','PETZ_SKIP_PREGAME=yes','PETZ_SKIP_PREGAME=','PETZ_UI_HIDDEN="menu.web']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
 def test_fps_default_is_20_and_accepts_20_40_60(self):
  self.assertEqual(self.load('')['fps'],20)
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
  with tempfile.TemporaryDirectory() as directory,PetzHTTPServer(('127.0.0.1',0),handler_for(TestStore(),runtime_config=config,intro_welcome_path=Path(directory)/'missing.txt')) as server:
   thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
   try:
    base=f'http://127.0.0.1:{server.server_port}'
    with urlopen(base+'/api/runtime-config') as response:
     self.assertEqual(json.load(response),{**config,'introWelcome':None});self.assertEqual(response.headers['Cache-Control'],'no-store')
    with self.assertRaises(HTTPError) as error:urlopen(base+'/.env')
    self.assertEqual(error.exception.code,404)
   finally:server.shutdown();thread.join()
 def test_intro_welcome_text_is_read_at_every_request(self):
  # Port addition: intro-welcome.txt replaces the Welcome page's feature text;
  # a missing or blank file sends null (the original text stays).
  with tempfile.TemporaryDirectory() as directory:
   path=Path(directory)/'intro-welcome.txt'
   with PetzHTTPServer(('127.0.0.1',0),handler_for(TestStore(),runtime_config=self.load(''),intro_welcome_path=path)) as server:
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    try:
     read=lambda:json.load(urlopen(f'http://127.0.0.1:{server.server_port}/api/runtime-config'))['introWelcome']
     self.assertIsNone(read())
     path.write_bytes(b'\xef\xbb\xbfFirst \xc3\xa9\r\n\r\nSecond\n');self.assertEqual(read(),'First é\r\n\r\nSecond\n')
     path.write_text('Changed',encoding='utf-8');self.assertEqual(read(),'Changed')
     path.write_text(' \n\n ',encoding='utf-8');self.assertIsNone(read())
    finally:server.shutdown();thread.join()
 def test_shipped_intro_welcome_holds_the_original_page_text(self):
  # The tracked file starts as the text dialog 2006 shows: its three Statics
  # top to bottom ("DAY & NIGHT" draws "&" as a hidden mnemonic prefix).
  self.assertEqual(load_intro_welcome().replace('\r\n','\n'),'DAY  NIGHT CYCLES - Spend Day and Night playing with your petz in all the scenes.\n\nNEW LITTERZ - Dogz and Catz can now have 1-4 unique Puppyz and Kittenz.\n\nMINI GAMES - Now you can play 5 different mini games with your Petz!\n')
