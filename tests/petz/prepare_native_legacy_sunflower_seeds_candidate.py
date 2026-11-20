"""Build the reviewed legacy Sunflower Seeds over the published application inventory."""
import json
from contextlib import contextmanager
from hashlib import sha256
from pathlib import Path
from tests.petz import prepare_native_wild_west_candidate as shared
ROOT=Path(__file__).resolve().parents[2]
DEFAULT_DESTINATION=ROOT/'local/legacy-sunflower-seeds-candidate'
@contextmanager
def rows():
 old=shared.ROW_FILES
 try:
  shared.ROW_FILES=[ROOT/'tests/petz/fixtures/legacy-sunflower-seeds-candidate/inventory.json']
  yield
 finally:shared.ROW_FILES=old
def module_overlays():
 saved=DEFAULT_DESTINATION/'test-module-overlays.json'
 if not saved.exists():raise RuntimeError('Build the Sunflower Seeds candidate before running browser acceptance')
 return {p:b.encode('utf8')for p,b in json.loads(saved.read_text()).items()}
def served():
 """(bundle, overlays) for the browser check: the shared bundle once these rows are published (tests/petz/native_candidate_bundle.py)."""
 from tests.petz.native_candidate_bundle import served as decide
 return decide(DEFAULT_DESTINATION,module_overlays,'python -m tests.petz.prepare_native_legacy_sunflower_seeds_candidate',[ROOT/'tests/petz/fixtures/legacy-sunflower-seeds-candidate/inventory.json'])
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
 if destination!=DEFAULT_DESTINATION.resolve():raise ValueError('Use the isolated legacy-sunflower-seeds-candidate destination')
 protected=[ROOT/p for p in ['build/resources/petz/native-application/manifest.json','resources/petz/index.json','web/petz/native-family-room-toy-resource-inventory.js','server/petz/native_family_room_toy_inventory.py']]
 before={p:sha256(p.read_bytes()).hexdigest()for p in protected}
 old=list(INVENTORY);packet=family.native_fixed_resource_packet;maximum=fixed.MAX_RESOURCES
 try:
  with rows():
   total,count=shared.family_limits();INVENTORY[:]=shared.all_family_rows()
  def candidate_packet(*args,**kwargs):
   kwargs['max_total_bytes']=total
   return packet(*args,**kwargs)
  family.native_fixed_resource_packet=candidate_packet;fixed.MAX_RESOURCES=max(maximum,count)
  payload=application_startup_payload(load_project_assets(),fonts=load_native_font_packet(ROOT/'build/resources/petz/native-application-fonts.json'))
  manifest=export_application_bundle(payload,destination,pictures=tree_pictures(ROOT/'resources/petz'))
  with rows():overlays=shared.module_overlays()
  (destination/'test-module-overlays.json').write_text(json.dumps({p:b.decode('utf8')for p,b in overlays.items()}))
  return {'bundle':str(destination),'breeds':len(payload['breeds']),'packets':len(manifest['entries']),'familyModules':len(INVENTORY),'familyResources':count,'familyBytes':total,'manifestSha256':sha256((destination/'manifest.json').read_bytes()).hexdigest()}
 finally:
  INVENTORY[:]=old;family.native_fixed_resource_packet=packet;fixed.MAX_RESOURCES=maximum
  assert before=={p:sha256(p.read_bytes()).hexdigest()for p in protected},'Published files changed'
if __name__=='__main__':print(json.dumps(prepare()),flush=True)
