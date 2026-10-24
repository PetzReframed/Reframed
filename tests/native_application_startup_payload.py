from dataclasses import asdict
from petz.scp import ScriptLibrary
from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from petz.native_toy_resources import native_toy_resource_packet
from petz.cursor import CursorAssets, CURSOR_FRAME_IDS
from petz.native_editor_resources import native_editor_resource_packet
from petz.native_case_resources import native_case_resource_packet
from petz.native_mouse_resources import native_mouse_resource_packet
from petz.native_intro_resources import native_intro_resource_packet
from petz.native_application_icon_resources import native_application_icon_sources
from petz.native_application_ui_resources import native_application_ui_sources
from petz.native_application_splash_resources import native_application_splash_sources
from petz.native_palette_resources import native_palette_sources
from petz.native_font_resources import native_font_resource_packet
import json,base64,os
from petz.import_assets import load_project_assets
from petz.native_texture_resources import native_startup_resource_packet
from petz.native_case_toy_resources import native_case_toy_resource_packet
from petz.native_family_room_resources import native_family_room_resource_packet
from petz.native_adoption_resources import native_adoption_resource_packet
from petz.native_sound_resources import native_sound_resource_packet
from petz.native_state_name_resources import native_state_name_sources
from petz.native_shell_media_resources import native_shell_media_sources

def application_startup_payload():
 s=load_project_assets();names=['Alley Cat.cat','Dalmatian.dog'];ids=[next(k for k,v in s.breeds.items() if v[1].name==n) for n in names]
 p={'breeds':[native_startup_resource_packet(s,k) for k in ids],'case':native_case_toy_resource_packet(s),'family':native_family_room_resource_packet(s),'adoption':native_adoption_resource_packet(s)}
 p['commands']=[asdict(value) for value in ScriptLibrary(s).specs()]
 p['familyToys']=native_family_room_toy_resource_packet(s);p['adoptionToys']=native_toy_resource_packet(s)
 paths={m['container'] for m in p['case']['modules']};paths.update(['Area/Family Room.env','Area/Adoption Center.env','Area/Editor.env','Catz/Alley Cat.cat','Dogz/Dalmatian.dog'])
 paths.update(m['container'] for key in ['familyToys','adoptionToys'] for m in p[key]['modules'] if m['container'].endswith('.toy'))
 p['sounds']={k:native_sound_resource_packet(s,k) for k in ['common','dog','cat']}
 p['application']=native_state_name_sources(s);p['media']=native_shell_media_sources(s)
 p['files']=[]
 for directory in ['Toyz','Area','Catz','Dogz']:
  for entry in os.scandir(s.resource_root/directory):
   relative=directory+'/'+entry.name
   if relative in paths:p['files'].append({'path':'C:/Petz/Resource/'+relative,'encoded':base64.b64encode((s.resource_root/relative).read_bytes()).decode()})
 for name in ['TranslationKit.txt','TranslationKitUnicode.txt']:
  p['files'].append({'path':'C:/Petz/Resource/'+name,'encoded':base64.b64encode((s.resource_root/name).read_bytes()).decode()})
 p["intro"]=native_intro_resource_packet(s)
 p["editor"]=native_editor_resource_packet(s)
 p["suitcase"]=native_case_resource_packet(s);p["mouse"]=native_mouse_resource_packet(s)
 p.update(icon=native_application_icon_sources(s),ui=native_application_ui_sources(s),splash=native_application_splash_sources(s),palette=native_palette_sources(s),fonts=native_font_resource_packet(sizes=(),styles=(),splash=True))
 cursors=CursorAssets(s);p['cursor']={'manifest':cursors.manifest(),'images':{str(frame):base64.b64encode(cursors.image(frame)).decode() for frame in CURSOR_FRAME_IDS}}
 return p
