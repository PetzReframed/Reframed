"""Build only the original pillow and scratching-post candidates over the published application inventory."""
import base64,json
from contextlib import contextmanager
from hashlib import sha256
from pathlib import Path
from tests.petz import prepare_native_wild_west_candidate as shared
ROOT=Path(__file__).resolve().parents[2]
DEFAULT_DESTINATION=ROOT/'local/pillow-post-candidates'
@contextmanager
def rows():
 old=shared.ROW_FILES
 try:
  shared.ROW_FILES=[ROOT/'tests/petz/fixtures/pillow-post-candidates/inventory.json']
  yield
 finally:shared.ROW_FILES=old
def module_overlays():
 saved=DEFAULT_DESTINATION/'candidate-overlays.json'
 if not saved.exists():raise RuntimeError('Rebuild the pillow/post candidate with immutable overlays first')
 return {path:base64.b64decode(value,validate=True)for path,value in json.loads(saved.read_text()).items()}
def served():
 """(bundle, overlays) for the browser check: the shared bundle once these rows are published (tests/petz/native_candidate_bundle.py)."""
 from tests.petz.native_candidate_bundle import served as decide
 return decide(DEFAULT_DESTINATION,module_overlays,'python -m tests.petz.prepare_native_pillow_post_candidate',[ROOT/'tests/petz/fixtures/pillow-post-candidates/inventory.json'])
def prepare(destination=DEFAULT_DESTINATION):
 from server.petz.import_assets import load_project_assets
 from server.petz.native_font_transport import load_native_font_packet
 from server.petz.native_family_room_toy_inventory import INVENTORY
 from server.petz.native_application_resources import application_startup_payload
 import server.petz.native_family_room_toy_resources as family
 import server.petz.native_fixed_resources as fixed
 from server.petz.native_application_bundle import export_application_bundle
 from tools.petz.bundle_jxl import tree_pictures
 destination=Path(destination).resolve()
 if destination!=DEFAULT_DESTINATION.resolve():raise ValueError('Use the isolated pillow-post-candidates destination')
 protected=[ROOT/p for p in ['build/resources/petz/native-application/manifest.json','resources/petz/index.json','web/petz/native-family-room-toy-resource-inventory.js','server/petz/native_family_room_toy_inventory.py']]
 before={p:sha256(p.read_bytes()).hexdigest()for p in protected}
 old=list(INVENTORY);packet=family.native_fixed_resource_packet;maximum=fixed.MAX_RESOURCES
 try:
  with rows():
   total,count=shared.family_limits();overlays=shared.module_overlays();INVENTORY[:]=shared.all_family_rows()
  def candidate_packet(*args,**kwargs):
   kwargs['max_total_bytes']=total
   return packet(*args,**kwargs)
  family.native_fixed_resource_packet=candidate_packet;fixed.MAX_RESOURCES=max(maximum,count)
  payload=application_startup_payload(load_project_assets(),fonts=load_native_font_packet(ROOT/'build/resources/petz/native-application-fonts.json'))
  manifest=export_application_bundle(payload,destination,pictures=tree_pictures(ROOT/'resources/petz'))
  (destination/'candidate-overlays.json').write_text(json.dumps({path:base64.b64encode(value).decode('ascii')for path,value in overlays.items()},sort_keys=True))
  return {'bundle':str(destination),'breeds':len(payload['breeds']),'packets':len(manifest['entries']),'familyModules':len(INVENTORY),'familyResources':count,'familyBytes':total,'manifestSha256':sha256((destination/'manifest.json').read_bytes()).hexdigest()}
 finally:
  INVENTORY[:]=old;family.native_fixed_resource_packet=packet;fixed.MAX_RESOURCES=maximum
  assert before=={p:sha256(p.read_bytes()).hexdigest()for p in protected},'Published files changed'
if __name__=='__main__':print(json.dumps(prepare()),flush=True)
