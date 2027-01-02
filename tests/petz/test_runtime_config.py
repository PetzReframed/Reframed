import json
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.request import urlopen
from urllib.error import HTTPError
from server.shared.runtime_config import load_runtime_config
from server.shared.server import WEB_ROOT, handler_for, PetzHTTPServer
from tests.petz.test_server import TestStore

class RuntimeConfigTests(unittest.TestCase):
 def test_env_file_setting_names_the_settings_file_and_empty_reads_none(self):
  import os, subprocess, sys
  root=Path(__file__).resolve().parents[2];probe="import json;from server.shared.runtime_config import ENV_PATH,load_runtime_config;print(json.dumps([str(ENV_PATH),load_runtime_config()['fps']]))"
  def run(value):
   env={k:v for k,v in os.environ.items() if k!='PETZ_ENV_FILE' and k!='PETZ_FPS'}
   if value is not None:env['PETZ_ENV_FILE']=value
   return json.loads(subprocess.run([sys.executable,'-c',probe],cwd=root,env=env,capture_output=True,text=True,check=True).stdout)
  with tempfile.TemporaryDirectory() as directory:
   named=Path(directory)/'settings.env';named.write_text('PETZ_FPS=60\n',encoding='utf-8')
   self.assertEqual(run(str(named)),[str(named),60])
   self.assertEqual(run('')[1],20,'empty: no file is read, whatever .env lies beside the code')
  self.assertEqual(run(None)[0],str(root/'.env'),'unset: the .env beside the code, as before')
  self.assertEqual(os.environ.get('PETZ_ENV_FILE'),'','the tests package set it for this process')
 def load(self, text='', env=None):
  with tempfile.TemporaryDirectory() as directory:
   path=Path(directory)/'.env';path.write_text(text,encoding='utf-8')
   return load_runtime_config(path,{} if env is None else env)
 def test_defaults_and_missing_file(self):
  with tempfile.TemporaryDirectory() as directory:
   self.assertEqual(load_runtime_config(Path(directory)/'missing',{}),{'hidden':['menu.help.how_to_order','intro.how_to_order'],'disabled':[],'skipPregame':False,'introAlways':False,'frameInterpolation':'pose','fps':20,'pigsBunnies':True,'horses':True,'preventOfflineNeglect':True,'preventPutAwayNeglect':True,'catsEatFish':False,'growWhileAway':False,'nameTags':False,'hideHappyPetCertificate':True,'testCrash':False,'maxPets':50,'maxPetsCap':100,'localFilesMaxMb':1024,'localFilesMaxFiles':1000,'maxHosts':1,'hostsWithManyPets':False,'assetDelivery':'all','assetBackground':True})
 def test_quotes_comments_containers_and_command_ids(self):
  config=self.load('# note\nPETZ_UI_HIDDEN="menu.web, toolbar.import_pet,menu.web" # comment\nexport PETZ_UI_DISABLED=menu.file.import_from,command.20003 # exit\nPETZ_ALLOW_PROTOTYPE=false')
  self.assertEqual(config,{'hidden':['menu.web','toolbar.import_pet'],'disabled':['menu.file.import_from','command.20003'],'skipPregame':False,'introAlways':False,'frameInterpolation':'pose','fps':20,'pigsBunnies':True,'horses':True,'preventOfflineNeglect':True,'preventPutAwayNeglect':True,'catsEatFish':False,'growWhileAway':False,'nameTags':False,'hideHappyPetCertificate':True,'testCrash':False,'maxPets':50,'maxPetsCap':100,'localFilesMaxMb':1024,'localFilesMaxFiles':1000,'maxHosts':1,'hostsWithManyPets':False,'assetDelivery':'all','assetBackground':True})
 def test_player_backup_toolbar_controls(self):
  self.assertEqual(self.load('PETZ_UI_HIDDEN=toolbar.back_up\nPETZ_UI_DISABLED=toolbar.restore')['hidden'],['toolbar.back_up'])
  self.assertEqual(self.load('PETZ_UI_DISABLED=toolbar.restore')['disabled'],['toolbar.restore'])
 def test_room_download_controls_in_deployment_settings(self):
  background='menu.options.general_options.room_background_downloads'
  remaining='menu.options.general_options.download_remaining_rooms'
  config=self.load(f'PETZ_UI_HIDDEN={background}\nPETZ_UI_DISABLED={remaining}\nPETZ_ASSET_DELIVERY=rooms')
  self.assertEqual((config['hidden'],config['disabled'],config['assetDelivery']),([background],[remaining],'rooms'))
 def test_photo_format_control_and_its_earlier_general_options_name(self):
  self.assertEqual(self.load('PETZ_UI_HIDDEN=photo.format\nPETZ_UI_DISABLED=photo')['hidden'],['photo.format'])
  self.assertEqual(self.load('PETZ_UI_DISABLED=photo')['disabled'],['photo'])
  self.assertEqual(self.load('PETZ_UI_DISABLED=menu.options.general_options.photo_format,photo.format')['disabled'],['photo.format'])
  self.assertEqual(self.load('PETZ_UI_HIDDEN=photo.options')['hidden'],['photo.options'])
  with self.assertRaises(ValueError):self.load('PETZ_UI_HIDDEN=photo.size')
 def test_cheat_restore_control_and_its_earlier_name(self):
  self.assertEqual(self.load('PETZ_UI_HIDDEN=menu.options.cheat_options.restore_runaway')['hidden'],['menu.options.cheat_options.restore_pet'])
  self.assertEqual(self.load('PETZ_UI_DISABLED=menu.options.cheat_options.restore_runaway,menu.options.cheat_options.restore_pet')['disabled'],['menu.options.cheat_options.restore_pet'])
 def test_general_pet_limit_accepts_its_earlier_cheat_key(self):
  config=self.load('PETZ_UI_HIDDEN=menu.options.cheat_options.max_pets\nPETZ_UI_DISABLED=menu.options.cheat_options.max_pets,menu.options.general_options.max_pets')
  self.assertEqual(config['hidden'],['menu.options.general_options.max_pets'])
  self.assertEqual(config['disabled'],['menu.options.general_options.max_pets'])
 def test_host_visit_controls_and_their_earlier_cheat_names(self):
  # Most hosts at once and Hosts visit even with many pets out moved from Cheat Options to Hosts Options.
  config=self.load('PETZ_UI_HIDDEN=menu.options.cheat_options.max_hosts,menu.options.hosts_options.many_pets\nPETZ_UI_DISABLED=menu.options.cheat_options.hosts_many_pets,menu.options.hosts_options.many_pets')
  self.assertEqual(config['hidden'],['menu.options.hosts_options.most_hosts','menu.options.hosts_options.many_pets'])
  self.assertEqual(config['disabled'],['menu.options.hosts_options.many_pets'])
  self.assertEqual(self.load('PETZ_UI_DISABLED=menu.options.hosts_options.most_hosts')['disabled'],['menu.options.hosts_options.most_hosts'])
 def test_behavior_options_switches_and_their_earlier_general_options_names(self):
  # The port's pet rules moved from General Options to Behavior Options (the Catz Goals list and Extra Options).
  moved=['cats_eat_mice','neglect_put_away','neglect_offline','grow_while_away']
  config=self.load('PETZ_UI_HIDDEN='+','.join('menu.options.general_options.'+name for name in moved)+'\nPETZ_UI_DISABLED=menu.options.general_options.cats_eat_mice,menu.options.behavior_options.cats_eat_mice,menu.options.behavior_options,command.61207')
  self.assertEqual(config['hidden'],['menu.options.behavior_options.'+name for name in moved])
  self.assertEqual(config['disabled'],['menu.options.behavior_options.cats_eat_mice','menu.options.behavior_options','command.61207'])
  # A General Options control that did not move keeps its name.
  self.assertEqual(self.load('PETZ_UI_HIDDEN=menu.options.general_options.weather_fast')['hidden'],['menu.options.general_options.weather_fast'])
 def test_tools_breed_keys_and_the_pair_cheat_keys_are_kept_as_written(self):
  # Tools > Breed took the place of Cheat Options' Love and Make pregnant. Their keys are not renamed: the menu reads
  # the two exact keys beside its own (browserBreedState, web/shared/browser-application-menu-platform.js).
  keys=['menu.tools','menu.tools.breed','command.61208','menu.options.cheat_options.love','menu.options.cheat_options.make_pregnant']
  config=self.load('PETZ_UI_HIDDEN='+','.join(keys[:3])+'\nPETZ_UI_DISABLED='+','.join(keys[3:]))
  self.assertEqual((config['hidden'],config['disabled']),(keys[:3],keys[3:]))
 def test_online_options_menu_and_command_can_be_restricted(self):
  config=self.load('PETZ_UI_HIDDEN=menu.online\nPETZ_UI_DISABLED=menu.online.online_options,command.61210')
  self.assertEqual(config['hidden'],['menu.online'])
  self.assertEqual(config['disabled'],['menu.online.online_options','command.61210'])
 def test_loading_indicator_control(self):
  self.assertEqual(self.load('PETZ_UI_HIDDEN=toolbar.loading_indicator')['hidden'],['toolbar.loading_indicator'])
  with self.assertRaises(ValueError):self.load('PETZ_UI_HIDDEN=toolbar.loading_spinner')
 def test_saved_data_note_control(self):
  self.assertEqual(self.load('PETZ_UI_HIDDEN=notice.saved_data')['hidden'],['notice.saved_data'])
  self.assertEqual(self.load('PETZ_UI_HIDDEN=notice')['hidden'],['notice'])
  with self.assertRaises(ValueError):self.load('PETZ_UI_HIDDEN=notice.other')
 def test_go_to_website_rows_and_general_options_overlay_control(self):
  # Port keys: Go To rows by label (goto.<label>) or command, and the FPS / TPS overlay switch in General Options.
  config=self.load('PETZ_UI_HIDDEN=goto.www_petz_com,goto.petz_publisher\nPETZ_UI_DISABLED=menu.options.general_options.fps_overlay,goto')
  self.assertEqual(config['hidden'],['goto.www_petz_com','goto.petz_publisher'])
  self.assertEqual(config['disabled'],['menu.options.general_options.fps_overlay','goto'])
  self.assertEqual(self.load('PETZ_UI_HIDDEN=command.11020,command.11022')['hidden'],['command.11020','command.11022'])
  for text in ['PETZ_UI_HIDDEN=goto.','PETZ_UI_HIDDEN=goto.WWW','PETZ_UI_HIDDEN=gotox']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
 def test_pigs_and_bunnies_switch_and_its_environment_override(self):
  # Gate runs set PETZ_PIGS_BUNNIES=false in the environment to force the exact original.
  self.assertTrue(self.load('PETZ_PIGS_BUNNIES=true')['pigsBunnies'])
  self.assertFalse(self.load('PETZ_PIGS_BUNNIES=true',{'PETZ_PIGS_BUNNIES':'false'})['pigsBunnies'])
  with self.assertRaises(ValueError):self.load('PETZ_PIGS_BUNNIES=on')
 def test_horses_switch_and_its_environment_override(self):
  self.assertTrue(self.load('PETZ_HORSES=true')['horses'])
  self.assertFalse(self.load('PETZ_HORSES=true',{'PETZ_HORSES':'false'})['horses'])
  with self.assertRaises(ValueError):self.load('PETZ_HORSES=on')
  self.assertIn('PETZ_HORSES=true',(Path(__file__).resolve().parents[2]/'.env.example').read_text(encoding='utf-8').splitlines())
 def test_process_environment_overrides_file_including_empty_value(self):
  self.assertEqual(self.load('PETZ_UI_HIDDEN=menu.web',{'PETZ_UI_HIDDEN':'','PETZ_UI_DISABLED':'window.close'})['hidden'],[])
  # Every documented window key loads, including the minimized window's Restore button.
  self.assertEqual(sorted(self.load('PETZ_UI_HIDDEN=window.restore_minimized,window.minimize\nPETZ_UI_DISABLED=window.maximize,window')['hidden']),['window.minimize','window.restore_minimized'])
 def test_only_public_allowlisted_settings_are_exported(self):
  config=self.load('PASSWORD=secret\nAPI_TOKEN=private',{'PASSWORD':'secret','API_TOKEN':'private'})
  self.assertEqual(set(config),{'hidden','disabled','skipPregame','introAlways','frameInterpolation','fps','pigsBunnies','horses','preventOfflineNeglect','preventPutAwayNeglect','catsEatFish','growWhileAway','hideHappyPetCertificate','nameTags','testCrash','maxPets','maxPetsCap','localFilesMaxMb','localFilesMaxFiles','maxHosts','hostsWithManyPets','assetDelivery','assetBackground'})
  self.assertNotIn('secret',json.dumps(config))
 def test_invalid_controls_and_booleans_fail_startup(self):
  for text in ['PETZ_FPS=30','PETZ_FPS=sixty','PETZ_FRAME_INTERPOLATION=smooth','PETZ_UI_HIDDEN=toolbar.typo','PETZ_UI_DISABLED=command.NaN','PETZ_SKIP_PREGAME=yes','PETZ_SKIP_PREGAME=','PETZ_UI_HIDDEN="menu.web']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
 def test_local_files_total_is_16_to_4096_megabytes_and_their_number_16_to_10000_defaulting_to_1024_and_1000(self):
  # File > Local Files...: the most a player's own files may take together, in MiB, and the most files.
  self.assertEqual({k:v for k,v in self.load('').items() if k.startswith('localFiles')},{'localFilesMaxMb':1024,'localFilesMaxFiles':1000})
  for value in ('16','128','4096'):self.assertEqual(self.load('PETZ_LOCAL_FILES_MAX_MB='+value)['localFilesMaxMb'],int(value))
  for value in ('16','256','10000'):self.assertEqual(self.load('PETZ_LOCAL_FILES_MAX_FILES='+value)['localFilesMaxFiles'],int(value))
  config=self.load('PETZ_LOCAL_FILES_MAX_MB=512\nPETZ_LOCAL_FILES_MAX_FILES=64',{'PETZ_LOCAL_FILES_MAX_MB':'32','PETZ_LOCAL_FILES_MAX_FILES':'20'})
  self.assertEqual((config['localFilesMaxMb'],config['localFilesMaxFiles']),(32,20))
  for key,bounds,values in [('PETZ_LOCAL_FILES_MAX_MB','16 to 4096 (megabytes)',['15','4097','0','016','01024','1024.0','1e3','ten','','-16',' ','1024MB','10000']),
                            ('PETZ_LOCAL_FILES_MAX_FILES','16 to 10000',['15','10001','0','016','01000','1000.0','1e3','ten','','-16',' ','100000'])]:
   for value in values:
    with self.subTest(key=key,value=value),self.assertRaises(ValueError) as error:self.load(key+'='+value)
    self.assertIn(key+' must be an integer from '+bounds,str(error.exception))
   with self.assertRaises(ValueError):self.load('',{key:'99999'})
  # The example file's lines load as they are, at the defaults.
  example=(Path(__file__).resolve().parents[2]/'.env.example').read_text(encoding='utf-8')
  lines='\n'.join(line for line in example.splitlines() if line.startswith(('PETZ_LOCAL_FILES_MAX_MB=','PETZ_LOCAL_FILES_MAX_FILES=')))
  self.assertEqual(lines,'PETZ_LOCAL_FILES_MAX_MB=1024\nPETZ_LOCAL_FILES_MAX_FILES=1000')
  self.assertEqual({k:v for k,v in self.load(lines).items() if k.startswith('localFiles')},{'localFilesMaxMb':1024,'localFilesMaxFiles':1000})
 def test_fps_default_is_20_and_accepts_20_40_60(self):
  self.assertEqual(self.load('')['fps'],20)
  self.assertEqual(self.load('PETZ_FPS=20')['fps'],20)
  self.assertEqual(self.load('PETZ_FPS=60',{'PETZ_FPS':'40'})['fps'],40)
 def test_frame_interpolation_selects_pose_translation_or_off(self):
  self.assertEqual(self.load('')['frameInterpolation'],'pose')
  self.assertEqual(self.load('PETZ_FRAME_INTERPOLATION=Translation')['frameInterpolation'],'translation')
  self.assertEqual(self.load('PETZ_FRAME_INTERPOLATION=pose',{'PETZ_FRAME_INTERPOLATION':'off'})['frameInterpolation'],'off')
 def test_max_pets_is_an_integer_from_2_to_the_cap_defaulting_to_50(self):
  self.assertEqual(self.load('')['maxPets'],50)
  self.assertEqual(self.load('PETZ_MAX_PETS=10')['maxPets'],10)
  self.assertEqual(self.load('PETZ_MAX_PETS=4',{'PETZ_MAX_PETS':'3'})['maxPets'],3)
  for value in ['1','101','0','02','3.5','ten','','-2']:
   with self.subTest(value=value),self.assertRaises(ValueError):self.load('PETZ_MAX_PETS='+value)
 def test_max_pets_cap_is_an_integer_from_2_to_100_defaulting_to_100(self):
  self.assertEqual(self.load('PETZ_MAX_PETS_CAP=20')['maxPets'],20)
  self.assertEqual(self.load('')['maxPetsCap'],100)
  for value in ('2','50','80','100'):self.assertEqual(self.load('PETZ_MAX_PETS_CAP='+value)['maxPetsCap'],int(value))
  self.assertEqual(self.load('PETZ_MAX_PETS_CAP=50',{'PETZ_MAX_PETS_CAP':'20'})['maxPetsCap'],20)
  for value in ['1','0','101','1000','10000','0100','3.5','ten','','-2',' ']:
   with self.subTest(value=value),self.assertRaises(ValueError) as error:self.load('PETZ_MAX_PETS_CAP='+value)
   self.assertIn('PETZ_MAX_PETS_CAP must be an integer from 2 to 100',str(error.exception))
 def test_a_default_above_the_cap_is_refused(self):
  config=self.load('PETZ_MAX_PETS=100\nPETZ_MAX_PETS_CAP=100')
  self.assertEqual((config['maxPets'],config['maxPetsCap']),(100,100))
  self.assertEqual(self.load('PETZ_MAX_PETS=4\nPETZ_MAX_PETS_CAP=80')['maxPets'],4)
  for text,env in [('PETZ_MAX_PETS=101',None),('PETZ_MAX_PETS=51\nPETZ_MAX_PETS_CAP=50',None),('PETZ_MAX_PETS=20',{'PETZ_MAX_PETS_CAP':'19'}),('PETZ_MAX_PETS_CAP=3',{'PETZ_MAX_PETS':'4'})]:
   with self.subTest(text=text,env=env),self.assertRaises(ValueError) as error:self.load(text,env)
   self.assertIn('(PETZ_MAX_PETS_CAP)',str(error.exception))
  # The example file's lines load as they are.
  example=(Path(__file__).resolve().parents[2]/'.env.example').read_text(encoding='utf-8')
  lines='\n'.join(line for line in example.splitlines() if line.startswith(('PETZ_MAX_PETS=','PETZ_MAX_PETS_CAP=')))
  self.assertEqual({k:v for k,v in self.load(lines).items() if k in ('maxPets','maxPetsCap')},{'maxPets':50,'maxPetsCap':100})
 def test_most_hosts_at_once_is_1_or_2_defaulting_to_the_original_1_and_many_pets_is_off(self):
  self.assertEqual({k:v for k,v in self.load('').items() if k in ('maxHosts','hostsWithManyPets')},{'maxHosts':1,'hostsWithManyPets':False})
  self.assertEqual(self.load('PETZ_MAX_HOSTS=2')['maxHosts'],2)
  self.assertEqual(self.load('PETZ_MAX_HOSTS=2',{'PETZ_MAX_HOSTS':'1'})['maxHosts'],1)
  self.assertTrue(self.load('PETZ_HOSTS_WITH_MANY_PETS=true')['hostsWithManyPets'])
  for text in ['PETZ_MAX_HOSTS=0','PETZ_MAX_HOSTS=3','PETZ_MAX_HOSTS=01','PETZ_MAX_HOSTS=two','PETZ_MAX_HOSTS=','PETZ_HOSTS_WITH_MANY_PETS=yes']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
  # The example file's lines load as they are, at the original values.
  example=(Path(__file__).resolve().parents[2]/'.env.example').read_text(encoding='utf-8')
  lines='\n'.join(line for line in example.splitlines() if line.startswith(('PETZ_MAX_HOSTS=','PETZ_HOSTS_WITH_MANY_PETS=')))
  self.assertEqual({k:v for k,v in self.load(lines).items() if k in ('maxHosts','hostsWithManyPets')},{'maxHosts':1,'hostsWithManyPets':False})
 def test_asset_delivery_is_all_unless_set(self):
  self.assertEqual(self.load('')['assetDelivery'],'all');self.assertEqual(self.load('PETZ_ASSET_DELIVERY=Shadow')['assetDelivery'],'shadow');self.assertEqual(self.load('PETZ_ASSET_DELIVERY=rooms')['assetDelivery'],'rooms')
  self.assertTrue(self.load('')['assetBackground']);self.assertFalse(self.load('PETZ_ASSET_BACKGROUND=false')['assetBackground'])
  for text in ['PETZ_ASSET_DELIVERY=','PETZ_ASSET_DELIVERY=none','PETZ_ASSET_DELIVERY=true','PETZ_ASSET_BACKGROUND=yes']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
  example=(Path(__file__).resolve().parents[2]/'.env.example').read_text(encoding='utf-8')
  self.assertEqual(self.load(chr(10).join(line for line in example.splitlines() if line.startswith('PETZ_ASSET_DELIVERY=')))['assetDelivery'],'all')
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
     public=json.load(response)
     self.assertRegex(public.pop('buildId'),r'^[0-9a-f]{20}$')
     self.assertIs(public.pop('gameChooser'),True)  # the game chooser is on by default since 2026-11-21 (server/shared/game_chooser.py)
     self.assertEqual(public.pop('oddballzMaxCreatures'),10)  # told with the chooser on: the most Oddballz creatures out (ODDBALLZ_MAX_CREATURES)
     self.assertEqual(public.pop('roomSet'), 'restored' if (WEB_ROOT.parent/'resources/restored-rooms/rooms.json').is_file() else 'classic')
     self.assertEqual(public,config);self.assertEqual(response.headers['Cache-Control'],'no-store')
    with self.assertRaises(HTTPError) as error:urlopen(base+'/.env')
    self.assertEqual(error.exception.code,404)
   finally:server.shutdown();thread.join()
 def test_intro_how_to_order_button_control(self):
  # Port key: the Intro pages' How to Order button (control and command 2000); intro is its container.
  config=self.load('PETZ_UI_HIDDEN=intro.how_to_order,menu.help.how_to_order\nPETZ_UI_DISABLED=intro,command.2000')
  self.assertEqual(config['hidden'],['intro.how_to_order','menu.help.how_to_order'])
  self.assertEqual(config['disabled'],['intro','command.2000'])
  for text in ['PETZ_UI_HIDDEN=intro.','PETZ_UI_HIDDEN=intro.order','PETZ_UI_DISABLED=intro.how_to_order.x','PETZ_UI_HIDDEN=introx']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
 def test_intro_next_button_control(self):
  # Port key: the Intro pages' Next button (control 10001).
  config=self.load('PETZ_UI_HIDDEN=intro.next\nPETZ_UI_DISABLED=intro.next,intro.how_to_order')
  self.assertEqual(config['hidden'],['intro.next']);self.assertEqual(config['disabled'],['intro.next','intro.how_to_order'])
  for text in ['PETZ_UI_DISABLED=intro.next.x','PETZ_UI_DISABLED=intro.nextpage']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
 def test_intro_previous_button_control(self):
  config=self.load('PETZ_UI_HIDDEN=intro.next,intro.previous\nPETZ_UI_DISABLED=intro.previous')
  self.assertEqual(config['hidden'],['intro.next','intro.previous']);self.assertEqual(config['disabled'],['intro.previous'])
  for text in ['PETZ_UI_HIDDEN=intro.previous.x','PETZ_UI_DISABLED=intro.previouspage']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
 def test_case_search_control(self):
  # Port key: the name search box above the open Case inventory (browser-case-search.js); case is its container.
  config=self.load('PETZ_UI_HIDDEN=case.search\nPETZ_UI_DISABLED=case')
  self.assertEqual(config['hidden'],['case.search']);self.assertEqual(config['disabled'],['case'])
  for text in ['PETZ_UI_HIDDEN=case.','PETZ_UI_HIDDEN=case.find','PETZ_UI_DISABLED=case.search.x','PETZ_UI_HIDDEN=cases']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
 def test_clothes_closet_filter_controls(self):
  # Port keys: the Salon clothes closet's search field and kind list (browser-clothes-closet-filter.js); closet is their container.
  config=self.load('PETZ_UI_HIDDEN=closet.search\nPETZ_UI_DISABLED=closet.category,closet')
  self.assertEqual(config['hidden'],['closet.search']);self.assertEqual(config['disabled'],['closet.category','closet'])
  for text in ['PETZ_UI_HIDDEN=closet.','PETZ_UI_HIDDEN=closet.wheel','PETZ_UI_DISABLED=closet.search.x','PETZ_UI_HIDDEN=closets']:
   with self.subTest(text=text),self.assertRaises(ValueError):self.load(text)
 def test_intro_page_files_are_served_uncached_from_web_content(self):
  # Port addition: the Intro pages' Markdown (web/content/intro-page-<n>.md) and their
  # images (web/content/images) are read at every request.
  with tempfile.TemporaryDirectory() as directory,PetzHTTPServer(('127.0.0.1',0),handler_for(TestStore(),runtime_config=self.load(''),content_images=Path(directory))) as server:
   thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
   try:
    base=f'http://127.0.0.1:{server.server_port}/content/'
    for name in ('intro-page-1.md','intro-page-2.md','intro-page-3.md'):
     with urlopen(base+name) as response:
      self.assertEqual(response.read(),(WEB_ROOT/'content'/name).read_bytes());self.assertEqual(response.headers['Cache-Control'],'no-store')
    for name,kind in (('box.png','image/png'),('My_Box.2.JPG','image/jpeg'),('logo.jpeg','image/jpeg'),('a.gif','image/gif'),('logo.jxl','image/jxl'),('Logo.2.JXL','image/jxl')):
     (Path(directory)/name).write_bytes(b'first')
     with urlopen(base+'images/'+name) as response:self.assertEqual((response.read(),response.headers['Content-Type'],response.headers['Cache-Control']),(b'first',kind,'no-store'))
     (Path(directory)/name).write_bytes(b'edited')
     with urlopen(base+'images/'+name) as response:self.assertEqual(response.read(),b'edited')
    (Path(directory)/'note.txt').write_bytes(b'x')
    for path in ('images/missing.png','images/missing.jxl','images/note.txt','images/../intro-page-1.md','images/%2e%2e/x.png','images/sub/x.png','images/sub/x.jxl','images/.png','images/.jxl'):
     with self.subTest(path=path),self.assertRaises(HTTPError) as error:urlopen(base+path)
     self.assertEqual(error.exception.code,404)
   finally:server.shutdown();thread.join()

 def test_independent_neglect_defaults_overrides_and_controls(self):
  for env,field,control in [('PETZ_PREVENT_OFFLINE_NEGLECT','preventOfflineNeglect','neglect_offline'),('PETZ_PREVENT_PUT_AWAY_NEGLECT','preventPutAwayNeglect','neglect_put_away')]:
   self.assertTrue(self.load()[field])
   self.assertFalse(self.load(env+'=false')[field])
   self.assertTrue(self.load(env+'=true')[field])
   self.assertFalse(self.load(env+'=true',{env:'false'})[field])
   key='menu.options.behavior_options.'+control;old='menu.options.general_options.'+control  # the old name still works
   for name in (key,old):
    self.assertEqual(self.load('PETZ_UI_DISABLED='+name)['disabled'],[key])
    self.assertEqual(self.load('PETZ_UI_HIDDEN='+name)['hidden'],[key])
   for value in ['on','1','']:
    with self.subTest(value=value),self.assertRaises(ValueError):self.load(env+'='+value)
  split=self.load('PETZ_PREVENT_OFFLINE_NEGLECT=true\nPETZ_PREVENT_PUT_AWAY_NEGLECT=false')
  self.assertTrue(split['preventOfflineNeglect']);self.assertFalse(split['preventPutAwayNeglect'])

 def test_retired_cats_eat_mice_environment_setting_is_ignored(self):
  expected=self.load()
  self.assertNotIn('catsEatMice',expected)
  for value in ('true','false','on','1','','"unterminated'):
   with self.subTest(source='file',value=value):self.assertEqual(self.load('PETZ_CATS_EAT_MICE='+value),expected)
   with self.subTest(source='environment',value=value):self.assertEqual(self.load(env={'PETZ_CATS_EAT_MICE':value}),expected)
  self.assertNotIn('PETZ_CATS_EAT_MICE',(Path(__file__).resolve().parents[2]/'.env.example').read_text(encoding='utf-8'))

 def test_cats_eat_mice_behavior_control_and_its_earlier_name(self):
  key='menu.options.behavior_options.cats_eat_mice'
  for name in (key,'menu.options.general_options.cats_eat_mice'):self.assertEqual(self.load('PETZ_UI_DISABLED='+name)['disabled'],[key]);self.assertEqual(self.load('PETZ_UI_HIDDEN='+name)['hidden'],[key])

 def test_cats_eat_fish_is_off_by_default_and_has_a_behavior_control(self):
  self.assertFalse(self.load()['catsEatFish']);self.assertTrue(self.load('PETZ_CATS_EAT_FISH=true')['catsEatFish'])
  self.assertFalse(self.load('PETZ_CATS_EAT_FISH=true',{'PETZ_CATS_EAT_FISH':'false'})['catsEatFish'])
  key='menu.options.behavior_options.cats_eat_fish'
  self.assertEqual(self.load('PETZ_UI_DISABLED='+key)['disabled'],[key]);self.assertEqual(self.load('PETZ_UI_HIDDEN='+key)['hidden'],[key])
  for value in ['on','1','']:
   with self.subTest(value=value),self.assertRaises(ValueError):self.load('PETZ_CATS_EAT_FISH='+value)
  self.assertIn('PETZ_CATS_EAT_FISH=false',(Path(__file__).resolve().parents[2]/'.env.example').read_text(encoding='utf-8').splitlines())

 # Petz grow up while game is closed (port addition): off unless PETZ_GROW_WHILE_AWAY=true; General Options' box has its own control key.
 def test_grow_while_away_is_off_by_default_and_has_a_general_options_control(self):
  self.assertFalse(self.load()['growWhileAway']);self.assertTrue(self.load('PETZ_GROW_WHILE_AWAY=true')['growWhileAway'])
  self.assertFalse(self.load('PETZ_GROW_WHILE_AWAY=true',{'PETZ_GROW_WHILE_AWAY':'false'})['growWhileAway'])
  key='menu.options.behavior_options.grow_while_away'
  for name in (key,'menu.options.general_options.grow_while_away'):self.assertEqual(self.load('PETZ_UI_DISABLED='+name)['disabled'],[key]);self.assertEqual(self.load('PETZ_UI_HIDDEN='+name)['hidden'],[key])
  for value in ['on','1','']:
   with self.subTest(value=value),self.assertRaises(ValueError):self.load('PETZ_GROW_WHILE_AWAY='+value)
  self.assertIn('PETZ_GROW_WHILE_AWAY=false',(Path(__file__).resolve().parents[2]/'.env.example').read_text(encoding='utf-8').splitlines())

 # Draw name tags on petz (port addition, presentation only): off unless PETZ_NAME_TAGS=true; General Options' box has its own control key.
 def test_name_tags_are_off_by_default_and_have_a_general_options_control(self):
  self.assertFalse(self.load()['nameTags']);self.assertTrue(self.load('PETZ_NAME_TAGS=true')['nameTags'])
  self.assertFalse(self.load('PETZ_NAME_TAGS=true',{'PETZ_NAME_TAGS':'false'})['nameTags'])
  key='menu.options.general_options.name_tags'
  self.assertEqual(self.load('PETZ_UI_DISABLED='+key)['disabled'],[key]);self.assertEqual(self.load('PETZ_UI_HIDDEN='+key)['hidden'],[key])
  for value in ['on','1','']:
   with self.subTest(value=value),self.assertRaises(ValueError):self.load('PETZ_NAME_TAGS='+value)
  self.assertIn('PETZ_NAME_TAGS=false',(Path(__file__).resolve().parents[2]/'.env.example').read_text(encoding='utf-8').splitlines())

 # General Options > Gameplay, Don't show the Happy Pet Certificate (port addition): on unless
 # PETZ_HIDE_HAPPY_PET_CERTIFICATE=false; its box has its own control key.
 def test_hiding_the_happy_pet_certificate_is_on_by_default_and_has_a_general_options_control(self):
  self.assertTrue(self.load()['hideHappyPetCertificate']);self.assertFalse(self.load('PETZ_HIDE_HAPPY_PET_CERTIFICATE=false')['hideHappyPetCertificate'])
  self.assertTrue(self.load('PETZ_HIDE_HAPPY_PET_CERTIFICATE=false',{'PETZ_HIDE_HAPPY_PET_CERTIFICATE':'true'})['hideHappyPetCertificate'])
  self.assertFalse(self.load('PETZ_HIDE_HAPPY_PET_CERTIFICATE=true',{'PETZ_HIDE_HAPPY_PET_CERTIFICATE':'false'})['hideHappyPetCertificate'])
  key='menu.options.general_options.hide_happy_pet_certificate'
  self.assertEqual(self.load('PETZ_UI_DISABLED='+key)['disabled'],[key]);self.assertEqual(self.load('PETZ_UI_HIDDEN='+key)['hidden'],[key])
  for value in ['on','1','']:
   with self.subTest(value=value),self.assertRaises(ValueError):self.load('PETZ_HIDE_HAPPY_PET_CERTIFICATE='+value)
  self.assertIn('PETZ_HIDE_HAPPY_PET_CERTIFICATE=true',(Path(__file__).resolve().parents[2]/'.env.example').read_text(encoding='utf-8').splitlines())
