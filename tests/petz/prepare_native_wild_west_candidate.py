"""Build isolated Wild West resources; never publish assets or source catalogs."""
import argparse
import base64
from hashlib import sha256
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
DEFAULT_DESTINATION=ROOT/'local/wild-west-scene-candidate'
ROW_FILES=[ROOT/'tests/petz/fixtures/wild-west-toy-candidates/inventory.json',ROOT/'tests/petz/fixtures/bird-feeder-candidate/inventory.json']

def candidate_rows():
    return [row for path in ROW_FILES for row in json.loads(path.read_text(encoding='utf8'))]

def all_family_rows():
    from server.petz.native_family_room_toy_inventory import INVENTORY
    rows=list(INVENTORY)
    for row in candidate_rows():
        same=next((r for r in rows if r['container']==row['container']),None)
        if same is not None: assert same==row,row['container']
        else: rows.append(row)
    return rows

def family_limits():
    from server.petz.native_family_room_toy_resources import COMMON_PICTURE_INVENTORY
    rows=all_family_rows()+[COMMON_PICTURE_INVENTORY]
    return sum(r['size'] for m in rows for r in m['resources']),sum(len(m['resources']) for m in rows)

def module_overlays():
    path=ROOT/'web/petz/native-family-room-toy-resource-inventory.js'
    prefix,_=path.read_text(encoding='utf8').split('export const NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY = ',1)
    total,count=family_limits()
    return {
      '/petz/native-family-room-toy-resource-inventory.js':(prefix+'export const NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY = '+json.dumps(all_family_rows(),separators=(',',':'))+';\n').encode(),
      '/petz/native-family-room-toy-resources.js':(ROOT/'web/petz/native-family-room-toy-resources.js').read_bytes().replace(b"scope:'family-room-toy-resources'",f"maxTotalBytes:{total},scope:'family-room-toy-resources'".encode()),
      '/petz/native-fixed-resources.js':(ROOT/'web/petz/native-fixed-resources.js').read_bytes().replace(b'count>768',f'count>{count}'.encode()),
    }

def served():
    """(bundle, overlays) for the browser checks: the shared bundle once it carries this candidate (tests/petz/native_candidate_bundle.py)."""
    from tests.petz.native_candidate_bundle import served as decide
    return decide(DEFAULT_DESTINATION,module_overlays,'python -m tests.petz.prepare_native_wild_west_candidate',ROW_FILES,('wildWest',))

def candidate_payload(assets,fonts):
    import server.petz.native_application_resources as resources
    from server.petz.native_wild_west_resources import native_wild_west_resource_packet
    original=resources.HOST_SCENES
    try:
        resources.HOST_SCENES=tuple(dict.fromkeys((*original,'Area/Wild West.env')))
        payload=resources.application_startup_payload(assets,fonts=fonts)
    finally: resources.HOST_SCENES=original
    payload['files'].append({'path':'C:/Petz/Resource/Area/Wild West.env','encoded':base64.b64encode((assets.resource_root/'Area/Wild West.env').read_bytes()).decode()})
    payload['wildWest']=native_wild_west_resource_packet(assets)
    return payload

def prepare(destination=DEFAULT_DESTINATION):
    from server.petz.import_assets import load_project_assets
    from server.petz.native_font_transport import load_native_font_packet
    from server.petz.native_family_room_toy_inventory import INVENTORY
    import server.petz.native_family_room_toy_resources as family
    import server.petz.native_fixed_resources as fixed
    import server.petz.native_application_bundle as bundle
    from tools.petz.bundle_jxl import tree_pictures
    destination=Path(destination).resolve()
    if destination==ROOT/'build/resources/petz/native-application' or ROOT/'resources/petz' in destination.parents or ROOT/'build/resources/petz' in destination.parents: raise ValueError('Candidate output must be outside published assets')
    protected=[ROOT/p for p in ['build/resources/petz/native-application/manifest.json','resources/petz/index.json','web/petz/native-family-room-toy-resource-inventory.js','server/petz/native_family_room_toy_inventory.py']]
    before={p:sha256(p.read_bytes()).hexdigest() for p in protected}
    original=list(INVENTORY);keys=bundle.BYTE_KEYS;packet=family.native_fixed_resource_packet;max_count=fixed.MAX_RESOURCES
    total,count=family_limits()
    try:
        INVENTORY[:]=all_family_rows()
        def candidate_packet(*args,**kwargs):
            kwargs['max_total_bytes']=total
            return packet(*args,**kwargs)
        family.native_fixed_resource_packet=candidate_packet
        fixed.MAX_RESOURCES=max(max_count,count)
        bundle.BYTE_KEYS=keys|{'wildWest'}
        payload=candidate_payload(load_project_assets(),load_native_font_packet(ROOT/'build/resources/petz/native-application-fonts.json'))
        manifest=bundle.export_application_bundle(payload,destination,pictures=tree_pictures(ROOT/'resources/petz'))
        return {'bundle':str(destination),'breeds':len(payload['breeds']),'packets':len(manifest['entries']),'bytes':manifest['strings']['size']+manifest.get('bytes',{}).get('size',0)+sum(e['size'] for e in manifest['entries']),'familyModules':len(INVENTORY),'familyResources':count,'familyBytes':total,'wildWestResources':sum(len(m['resources']) for m in payload['wildWest']['modules'])}
    finally:
        INVENTORY[:]=original;bundle.BYTE_KEYS=keys;family.native_fixed_resource_packet=packet;fixed.MAX_RESOURCES=max_count
        assert before=={p:sha256(p.read_bytes()).hexdigest() for p in protected},'Published files changed'

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--destination',type=Path,default=DEFAULT_DESTINATION)
    print(json.dumps(prepare(parser.parse_args().destination)),flush=True)

if __name__=='__main__':main()
