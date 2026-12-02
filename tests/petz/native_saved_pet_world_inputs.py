from server.petz.native_shell_media_resources import native_shell_media_sources
import ctypes
from server.petz.import_assets import load_project_assets
from server.petz.native_family_room_resources import native_family_room_resource_packet
from server.petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from server.petz.native_case_resources import native_case_resource_packet
from server.petz.native_case_toy_resources import native_case_toy_resource_packet
from server.petz.native_palette_resources import native_palette_sources
from server.petz.native_font_transport import load_native_font_packet
from server.petz.native_sound_resources import native_sound_resource_packet
from server.petz.asset_root import ASSET_ROOT
from dataclasses import asdict
from server.petz.scp import ScriptLibrary
from server.petz.native_texture_resources import native_startup_resource_packet
from server.petz.native_state_name_resources import native_state_name_sources
from server.petz.native_adoption_resources import native_adoption_resource_packet
from server.petz.native_mouse_resources import native_mouse_resource_packet

def payload(companion=None, primary=None, mouse=False, display=None):
 a=load_project_assets()
 primary_id=next(k for k,(_,path) in a.breeds.items() if path.stem==primary) if primary else 'cat-808277b01299e279'
 result=dict(shellMedia=native_shell_media_sources(a),primary=native_startup_resource_packet(a,primary_id),sounds=[native_sound_resource_packet(a,k) for k in ["common","dog","cat"]],fonts=load_native_font_packet(ASSET_ROOT / "native-fonts.json"),startup=native_startup_resource_packet(a,'cat-767cdc04a0d124a6'),names=native_state_name_sources(a),commands=[asdict(v) for v in ScriptLibrary(a).specs()],adoption=native_adoption_resource_packet(a),family=native_family_room_resource_packet(a),toys=native_family_room_toy_resource_packet(a),case=native_case_resource_packet(a),caseToys=native_case_toy_resource_packet(a),palette=native_palette_sources(a))
 if display is None:
  display = dict(colors=[ctypes.windll.user32.GetSysColor(i) for i in range(20)],
                 metrics={i:ctypes.windll.user32.GetSystemMetrics(i) for i in range(100)})
 result.update(display)

 if mouse:
  result["mouse"]=native_mouse_resource_packet(a)
 if companion:
  breed=next(k for k,(_,path) in a.breeds.items() if path.stem==companion)
  result["companion"]=native_startup_resource_packet(a,breed)
 return result
