"""Prepare native application resources; no gameplay or per-frame server work."""
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_kitchen_resources import native_kitchen_resource_packet
from server.petz.native_arabia_resources import native_arabia_resource_packet
from server.petz.native_back_yard_resources import native_back_yard_resource_packet
from server.petz.native_asian_temple_resources import native_asian_temple_resource_packet
from server.petz.native_fantasy_castle_resources import native_fantasy_castle_resource_packet
from server.petz.native_beach_resources import native_beach_resource_packet
from server.petz.native_haunted_mansion_resources import native_haunted_mansion_resource_packet
from server.petz.native_south_seas_resources import native_south_seas_resource_packet
from server.petz.native_snow_scene_resources import native_snow_scene_resource_packet
from server.petz.native_circus_resources import native_circus_resource_packet
from server.petz.native_salon_resources import native_salon_resource_packet
from server.petz.native_garment_resources import native_garment_resource_packet
from server.petz.native_garment_inventory import INVENTORY as GARMENT_INVENTORY
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet, native_enchanted_box_file_sources
from server.petz.native_editor_sound_inventory import native_editor_sound_file_sources
from server.petz.native_goto_icon_resources import native_goto_icon_resource_packet
from dataclasses import asdict
from server.petz.scp import ScriptLibrary
from server.petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from server.petz.native_toy_resources import native_toy_resource_packet
from server.petz.cursor import CursorAssets, CURSOR_FRAME_IDS
from server.petz.native_editor_resources import native_editor_resource_packet
from server.petz.native_case_resources import native_case_resource_packet
from server.petz.native_mouse_resources import native_mouse_resource_packet
from server.petz.native_intro_resources import native_intro_resource_packet
from server.petz.native_application_icon_resources import native_application_icon_sources
from server.petz.native_application_ui_resources import native_application_ui_sources
from server.petz.native_application_splash_resources import native_application_splash_sources
from server.petz.native_palette_resources import native_palette_sources
from server.petz.assets import AssetError
from server.petz.native_wild_west_resources import native_wild_west_resource_packet
from server.petz.native_mini_game_resources import native_mini_game_resource_packet
from server.petz.native_scarab_crunch_resources import native_scarab_crunch_resource_packet
from server.petz.native_mr_bonez_resources import native_mr_bonez_resource_packet
from server.petz.native_mr_knight_resources import native_mr_knight_resource_packet
from server.petz.native_obstacle_course_resources import native_obstacle_course_resource_packet
import base64

from server.petz.native_texture_resources import native_bunny_look_resources, native_startup_resource_packet
from server.petz.native_case_toy_resources import native_case_toy_resource_packet
from server.petz.native_family_room_resources import native_family_room_resource_packet
from server.petz.native_adoption_resources import native_adoption_resource_packet
from server.petz.native_sound_resources import native_sound_resource_packet
from server.petz.native_state_name_resources import native_state_name_sources
from server.petz.native_shell_media_resources import native_shell_media_sources
from server.petz.native_clothing_resources import native_clothing_resource_packet
import re
from hashlib import sha256


def breed_flat_clothing_ids(s):
    """Clothing modules named by installed breeds' [Flat Clothing] rows.

    Adoption Center pets of these breeds can arrive wearing them, so their
    LnZ loading acquires the module during breed initialization."""
    names = set()
    for directory, suffix in (('Dogz', '*.dog'), ('Catz', '*.cat')):
        for path in sorted((s.resource_root / directory).glob(suffix)):
            names.update(m.decode('ascii').lower() for m in re.findall(rb'\\Resource\\Clothes\\([ -~]{1,123}?\.clo)', path.read_bytes(), re.IGNORECASE))
    return ['clothing-' + sha256(name.encode('ascii')).hexdigest()[:16] for name in sorted(names)]

# Bundled scene modules whose host LnZs (Area resources) name the hosts' clothes.
HOST_SCENES = ('Area/Arabia.env', 'Area/South Seas.env', 'Area/Snow Scene.env', 'Area/Circus.env', 'Area/Wild West.env')


def scene_host_clothing_ids(s):
    """Clothing modules named by the bundled scenes' host LnZs.

    CreateHostCharacter (4b0e20) loads the host with its scene LnZ, whose
    [Flat Clothing] and [Add Clothing] rows dress it."""
    names = set()
    for relative in HOST_SCENES:
        names.update(m.decode('ascii').lower() for m in re.findall(rb'\\Resource\\Clothes\\([ -~]{1,123}?\.clo)', (s.resource_root / relative).read_bytes(), re.IGNORECASE))
    return ['clothing-' + sha256(name.encode('ascii')).hexdigest()[:16] for name in sorted(names)]


# Port presentation change: the original TranslationKit shows the AsianTemple room under its
# file name and the Snow Scene as "Snow Scene". The port shows them as "Asian Temple" and
# "Snow". The game shows a room by the kit's second column (Shell 47b0a0) and finds it again
# by that column (47b130), so only the shown name changes; the room keeps its own name.
PORT_ROOM_NAMES = ((b'AsianTemple', b'Asian Temple'), (b'Snow Scene', b'Snow'))


def port_translation_kit(data):
    """The kit with the port's shown room names, for an installation whose kit lists the rows."""
    data = b'\n' + data
    for name, shown in PORT_ROOM_NAMES:
        data = data.replace(b'\n' + name + b'\t' + name + b'\r\n', b'\n' + name + b'\t' + shown + b'\r\n')
    return data[1:]


def application_startup_payload(s, *, fonts, breed_ids=None):
 ids=list(s.breeds) if breed_ids is None else list(breed_ids)
 if not ids or len(set(ids))!=len(ids) or any(k not in s.breeds for k in ids):
  raise AssetError('Application bootstrap requires distinct installed breed IDs')
 p={'breeds':[native_startup_resource_packet(s,k) for k in ids],'case':native_case_toy_resource_packet(s),'family':native_family_room_resource_packet(s),'adoption':native_adoption_resource_packet(s)}
 p['nursery']=native_nursery_resource_packet(s);p['kitchen']=native_kitchen_resource_packet(s);p['arabia']=native_arabia_resource_packet(s);p['backYard']=native_back_yard_resource_packet(s);p['asianTemple']=native_asian_temple_resource_packet(s);p['fantasyCastle']=native_fantasy_castle_resource_packet(s);p['beach']=native_beach_resource_packet(s);p['hauntedMansion']=native_haunted_mansion_resource_packet(s);p['southSeas']=native_south_seas_resource_packet(s);p['snowScene']=native_snow_scene_resource_packet(s);p['circus']=native_circus_resource_packet(s);p['salon']=native_salon_resource_packet(s);p['garments']=native_garment_resource_packet(s);p['enchantedBox']=native_enchanted_box_resource_packet(s);p['wildWest']=native_wild_west_resource_packet(s);p['miniGames']=native_mini_game_resource_packet(s);p['scarabCrunch']=native_scarab_crunch_resource_packet(s);p['mrBonez']=native_mr_bonez_resource_packet(s);p['mrKnight']=native_mr_knight_resource_packet(s);p['obstacleCourse']=native_obstacle_course_resource_packet(s)
 p['bunnyLooks']=native_bunny_look_resources(s)
 p['commands']=[asdict(value) for value in ScriptLibrary(s).specs()]
 p['familyToys']=native_family_room_toy_resource_packet(s);p['adoptionToys']=native_toy_resource_packet(s)
 paths={m['container'] for m in p['case']['modules']};paths.update(['Area/Family Room.env','Area/Adoption Center.env','Area/Editor.env','Area/Kitchen.env','Area/Arabia.env','Area/Back Yard.env','Area/AsianTemple.env','Area/Fantasy Castle.env','Area/Beach.env','Area/Salon.env','Area/Haunted Mansion.env','Area/South Seas.env','Area/Snow Scene.env','Area/Circus.env','Area/Wild West.env']);paths.update(m['container'] for key in ['nursery','enchantedBox'] for m in p[key]['modules']);paths.update(s.breeds[k][1].relative_to(s.resource_root).as_posix() for k in ids)
 paths.update(m['container'] for key in ['familyToys','adoptionToys'] for m in p[key]['modules'] if m['container'].endswith('.toy'))
 p['sounds']={k:native_sound_resource_packet(s,k) for k in ['common','dog','cat']}
 p['application']=native_state_name_sources(s);p['media']=native_shell_media_sources(s)
 # Default.bmp travels in the Case startup packet. The other original skins mount as selectable files.
 p['files']=[{'path':'C:/Petz/'+path,'encoded':base64.b64encode((s.root/path).read_bytes()).decode()}
             for path in ('Skinz/Travel.bmp','Skinz/Mythos Case.bmp')]
 # The bundled clothing modules are files too, so the catalog scan (\Resource\Clothes, *.clo) lists them for the Salon's closet.
 paths.update(m['container'] for m in GARMENT_INVENTORY)
 for directory in ['Toyz','Area','Catz','Dogz','Clothes']:
  for entry in (s.resource_root/directory).iterdir():
   relative=directory+'/'+entry.name
   if relative in paths:p['files'].append({'path':'C:/Petz/Resource/'+relative,'encoded':base64.b64encode((s.resource_root/relative).read_bytes()).decode()})
 p['files'].extend({'path':'C:/Petz/Resource/'+row['relativePath'],'encoded':row['encoded']} for row in native_enchanted_box_file_sources(s))
 # The Editor's sound list (100112f0) and XSoundPlay (1000ec30) read the loose \Resource\Playscene Editor sounds.
 p['files'].extend({'path':'C:/Petz/Resource/'+row['relativePath'],'encoded':row['encoded']} for row in native_editor_sound_file_sources(s))
 # The Elf and Winter garments name loose \Resource\Downloaded_Textures bitmaps.
 p['files'].extend({'path':'C:/Petz/Resource/Downloaded_Textures/'+e.name,'encoded':base64.b64encode(e.read_bytes()).decode()} for e in sorted((s.resource_root/'Downloaded_Textures').iterdir(),key=lambda e:e.name) if e.name.lower().endswith('.bmp'))
 # General Options (40b0b0) lists the wallpapers matching \Resource\Wallpaper\logo.bmp.
 for name in ['TranslationKit.txt','TranslationKitUnicode.txt','Wallpaper/Logo.bmp']:
  data=(s.resource_root/name).read_bytes()
  if name=='TranslationKit.txt':data=port_translation_kit(data)
  p['files'].append({'path':'C:/Petz/Resource/'+name,'encoded':base64.b64encode(data).decode()})
 # Port addition (the Playpen, docs petz/world/playpen.md): General Options lists every \Resource\Wallpaper\*.bmp, as
 # Petz 4's does, and the Playpen tiles the one chosen. Logo.bmp is in the files above.
 p['files'].extend({'path':'C:/Petz/Resource/Wallpaper/'+e.name,'encoded':base64.b64encode(e.read_bytes()).decode()} for e in sorted((s.resource_root/'Wallpaper').iterdir(),key=lambda e:e.name) if e.name.lower().endswith('.bmp') and e.name.lower()!='logo.bmp')
 p["gotoIcons"]=native_goto_icon_resource_packet(s)
 p['clothes']=[native_clothing_resource_packet(s,identity) for identity in sorted(set(breed_flat_clothing_ids(s))|set(scene_host_clothing_ids(s)))]
 p["intro"]=native_intro_resource_packet(s)
 p["editor"]=native_editor_resource_packet(s)
 p["suitcase"]=native_case_resource_packet(s);p["mouse"]=native_mouse_resource_packet(s)
 # Adoption labels use size1/style1; Banner fits style0 heights24..12.
 p.update(icon=native_application_icon_sources(s),ui=native_application_ui_sources(s),splash=native_application_splash_sources(s),palette=native_palette_sources(s),fonts=fonts)
 cursors=CursorAssets(s);p['cursor']={'manifest':cursors.manifest(),'images':{str(frame):base64.b64encode(cursors.image(frame)).decode() for frame in CURSOR_FRAME_IDS}}
 return p
