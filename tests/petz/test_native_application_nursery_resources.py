"""Application resource closure includes the actual Nursery dependency packet keys."""
import base64
from contextlib import ExitStack
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch
from server.petz.assets import AssetError
from server.petz import native_application_resources as resources

class ApplicationNurseryClosureTests(unittest.TestCase):
 def fixture(self, directory, stack):
  root=Path(directory)
  names=['Area/Family Room.env','Area/Adoption Center.env','Area/Editor.env','Area/Nursery.env','Area/Kitchen.env','Area/Arabia.env','Area/Back Yard.env','Area/South Seas.env','Area/Snow Scene.env','Area/Circus.env','Area/Wild West.env','Toyz/Enchanted Box.toy','Toyz/Other.toy','Catz/Test.cat','TranslationKit.txt','TranslationKitUnicode.txt','Wallpaper/Logo.bmp','Downloaded_Textures/Cotton.bmp','Downloaded_Textures/Notes.txt']
  names.extend(['Skinz/Travel.bmp','Skinz/Mythos Case.bmp'])
  for name in names:
   path=root/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(name.encode('ascii'))
  (root/'Dogz').mkdir();(root/'Clothes').mkdir()
  store=SimpleNamespace(root=root,resource_root=root,breeds={'test':('cat',root/'Catz/Test.cat')})
  for name in vars(resources):
   if name.startswith('native_') and callable(getattr(resources,name)):
    stack.enter_context(patch.object(resources,name,return_value={}))
  for name,modules in [('native_case_toy_resource_packet',[]),('native_family_room_toy_resource_packet',[]),('native_toy_resource_packet',[]),('native_nursery_resource_packet',['Area/Nursery.env']),('native_enchanted_box_resource_packet',['Toyz/Enchanted Box.toy'])]:
   getattr(resources,name).return_value={'modules':[{'container':x} for x in modules]}
  resources.native_enchanted_box_file_sources.return_value=[{'relativePath':'Songz/TYenchbx_jingle.wav','encoded':base64.b64encode(b'verified song fixture').decode('ascii')}]
  stack.enter_context(patch.object(resources,'ScriptLibrary')).return_value.specs.return_value=[]
  cursor=stack.enter_context(patch.object(resources,'CursorAssets')).return_value;cursor.manifest.return_value={};cursor.image.return_value=b'cursor'
  return store
 def test_both_verified_packets_modules_and_song_join_portable_files(self):
  with TemporaryDirectory() as directory,ExitStack() as stack:
   store=self.fixture(directory,stack);payload=resources.application_startup_payload(store,fonts={'font':'existing'})
   self.assertEqual(len(payload),44)  # every packet of the bundle: the rooms, the mini-games, the shell's (icon, ui, splash, palette, media, fonts, cursor) and files
   self.assertIn('snowScene',payload)
   resources.native_snow_scene_resource_packet.assert_called_once_with(store)
   self.assertIn('circus',payload)
   resources.native_circus_resource_packet.assert_called_once_with(store)
   self.assertIn('kitchen',payload)  # Kitchen.env's data packet (native_kitchen_resource_packet)
   self.assertEqual(payload['nursery']['modules'][0]['container'],'Area/Nursery.env')
   self.assertEqual(payload['enchantedBox']['modules'][0]['container'],'Toyz/Enchanted Box.toy')
   files={row['path']:base64.b64decode(row['encoded']) for row in payload['files']}
   for skin in ['Skinz/Travel.bmp','Skinz/Mythos Case.bmp']:
    self.assertEqual(files['C:/Petz/'+skin],skin.encode('ascii'))
   for relative in ['Area/Nursery.env','Area/Kitchen.env','Area/Snow Scene.env','Area/Circus.env','Toyz/Enchanted Box.toy']:
    self.assertEqual(files['C:/Petz/Resource/'+relative],relative.encode('ascii'))
   self.assertEqual(files['C:/Petz/Resource/Songz/TYenchbx_jingle.wav'],b'verified song fixture')
   self.assertNotIn('C:/Petz/Resource/Toyz/Other.toy',files)
   # The loose garment textures: every .bmp of Downloaded_Textures, nothing else of that folder.
   self.assertEqual(files['C:/Petz/Resource/Downloaded_Textures/Cotton.bmp'],b'Downloaded_Textures/Cotton.bmp')
   self.assertNotIn('C:/Petz/Resource/Downloaded_Textures/Notes.txt',files)
   resources.native_enchanted_box_file_sources.assert_called_once_with(store)
 def test_translation_kit_shows_the_asian_temple_with_a_space(self):
  with TemporaryDirectory() as directory,ExitStack() as stack:
   store=self.fixture(directory,stack);kit=Path(directory)/'TranslationKit.txt'
   for first in [b'',b'Crib\tCrib\r\n']:
    kit.write_bytes(first+b'AsianTemple\tAsianTemple\r\nPersian\tPersian\r\n')
    files={row['path']:base64.b64decode(row['encoded']) for row in resources.application_startup_payload(store,fonts={})['files']}
    self.assertEqual(files['C:/Petz/Resource/TranslationKit.txt'],first+b'AsianTemple\tAsian Temple\r\nPersian\tPersian\r\n')
   # A kit that already names the room otherwise (another language) keeps its own row.
   kit.write_bytes(b'AsianTemple\tAsiatischer Tempel\r\n')
   files={row['path']:base64.b64decode(row['encoded']) for row in resources.application_startup_payload(store,fonts={})['files']}
   self.assertEqual(files['C:/Petz/Resource/TranslationKit.txt'],b'AsianTemple\tAsiatischer Tempel\r\n')
 def test_translation_kit_shows_the_snow_scene_as_snow(self):
  with TemporaryDirectory() as directory,ExitStack() as stack:
   store=self.fixture(directory,stack);kit=Path(directory)/'TranslationKit.txt'
   shown=lambda:{row['path']:base64.b64decode(row['encoded']) for row in resources.application_startup_payload(store,fonts={})['files']}['C:/Petz/Resource/TranslationKit.txt']
   kit.write_bytes(b'Salon\tSalon\r\nSnow Scene\tSnow Scene\r\nAsianTemple\tAsianTemple\r\n')
   self.assertEqual(shown(),b'Salon\tSalon\r\nSnow Scene\tSnow\r\nAsianTemple\tAsian Temple\r\n')
   # A kit that already names the room otherwise (another language) keeps its own row.
   kit.write_bytes(b'Snow Scene\tSchneelandschaft\r\n')
   self.assertEqual(shown(),b'Snow Scene\tSchneelandschaft\r\n')
 def test_every_wallpaper_bitmap_joins_the_files_for_the_playpen(self):
  # General Options lists every \Resource\Wallpaper\*.bmp for the Playpen (docs petz/world/playpen.md); Logo.bmp is there once.
  with TemporaryDirectory() as directory,ExitStack() as stack:
   store=self.fixture(directory,stack);root=Path(directory)
   (root/'Wallpaper/Bricks.bmp').write_bytes(b'bricks');(root/'Wallpaper/Notes.txt').write_bytes(b'notes')
   files={row['path']:base64.b64decode(row['encoded']) for row in resources.application_startup_payload(store,fonts={})['files'] if '/Wallpaper/' in row['path']}
   self.assertEqual(files,{'C:/Petz/Resource/Wallpaper/Logo.bmp':b'Wallpaper/Logo.bmp','C:/Petz/Resource/Wallpaper/Bricks.bmp':b'bricks'})
 def test_verified_song_failure_is_not_replaced_by_empty_or_synthetic_bytes(self):
  with TemporaryDirectory() as directory,ExitStack() as stack:
   store=self.fixture(directory,stack);resources.native_enchanted_box_file_sources.side_effect=AssetError('Enchanted Box music file identity mismatch')
   with self.assertRaisesRegex(AssetError,'identity mismatch'):resources.application_startup_payload(store,fonts={})
