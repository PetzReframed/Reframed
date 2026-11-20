"""Build an isolated Circus application bundle without publishing resources.

  .venv\Scripts\python.exe -m tests.petz.prepare_native_circus_candidate

Browser runners must also serve family_inventory_overlay() for the family toy
inventory module. Only test-process inventories and the requested output change.
"""
import argparse
import base64
from hashlib import sha256
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
ROWS=ROOT/'tests/petz/fixtures/circus-toy-candidates/inventory.json'
DEFAULT_DESTINATION=ROOT/'local/circus-scene-candidate'

def candidate_rows():
    return json.loads(ROWS.read_text())

def served():
    """(bundle, overlays) for the browser checks: the shared bundle once it carries this candidate (tests/petz/native_candidate_bundle.py)."""
    from tests.petz.native_candidate_bundle import served as decide
    return decide(DEFAULT_DESTINATION,lambda:{'/petz/native-family-room-toy-resource-inventory.js':family_inventory_overlay()},'python -m tests.petz.prepare_native_circus_candidate',[ROWS],('circus',))

def family_inventory_overlay():
    source=(ROOT/'web/petz/native-family-room-toy-resource-inventory.js').read_bytes().decode()
    prefix,encoded=source.split('export const NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY = ',1)
    inventory=json.loads(encoded.strip().removesuffix(';'))
    for row in candidate_rows():
        same=next((r for r in inventory if r['container']==row['container']),None)
        if same is not None:
            assert same==row,row['container']
        else:
            inventory.append(row)
    return (prefix+'export const NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY = '+
            json.dumps(inventory,separators=(',',':'))+';\n').encode()

def candidate_payload(assets, fonts):
    """Expose exact Circus module bytes and its host clothes only in this build."""
    import server.petz.native_application_resources as resources
    from server.petz.native_circus_resources import native_circus_resource_packet
    original_scenes=resources.HOST_SCENES
    try:
        resources.HOST_SCENES=tuple(dict.fromkeys((*original_scenes, 'Area/Circus.env')))
        payload=resources.application_startup_payload(assets, fonts=fonts)
    finally:
        resources.HOST_SCENES=original_scenes
    path='C:/Petz/Resource/Area/Circus.env'
    encoded=base64.b64encode((assets.resource_root/'Area/Circus.env').read_bytes()).decode()
    existing=next((row for row in payload['files'] if row['path']==path), None)
    if existing is None:
        payload['files'].append({'path':path, 'encoded':encoded})
    else:
        assert existing['encoded']==encoded, 'Candidate Circus file differs from original'
    payload['circus']=native_circus_resource_packet(assets)
    return payload

def prepare(destination=DEFAULT_DESTINATION):
    from server.petz.import_assets import load_project_assets
    import server.petz.native_application_bundle as bundle
    from tools.petz.bundle_jxl import tree_pictures
    from server.petz.native_family_room_toy_inventory import INVENTORY
    from server.petz.native_font_transport import load_native_font_packet
    destination=Path(destination).resolve()
    # Publishing is deliberately outside this test helper's contract.
    if destination==ROOT/'build/resources/petz/native-application' or ROOT/'resources/petz' in destination.parents or ROOT/'build/resources/petz' in destination.parents:
        raise ValueError('Circus candidate must be outside published assets')
    protected=[ROOT/'build/resources/petz/native-application/manifest.json',ROOT/'resources/petz/index.json',
               ROOT/'web/petz/native-family-room-toy-resource-inventory.js',ROOT/'server/petz/native_family_room_toy_inventory.py']
    before={p:sha256(p.read_bytes()).hexdigest() for p in protected}
    original=list(INVENTORY)
    original_byte_keys=bundle.BYTE_KEYS
    try:
        for row in candidate_rows():
            same=next((r for r in INVENTORY if r['container']==row['container']),None)
            if same is not None: assert same==row,row['container']
            else: INVENTORY.append(row)
        assets=load_project_assets()
        fonts=load_native_font_packet(ROOT/'build/resources/petz/native-application-fonts.json')
        payload=candidate_payload(assets,fonts)
        bundle.BYTE_KEYS=original_byte_keys|{'circus'}
        manifest=bundle.export_application_bundle(payload,destination,pictures=tree_pictures(ROOT/'resources/petz'))
        total=manifest['strings']['size']+manifest.get('bytes',{}).get('size',0)+sum(e['size'] for e in manifest['entries'])
        result={'bundle':str(destination),'breeds':len(payload['breeds']),'packets':len(manifest['entries']),
                'bytes':total,'candidateToys':[r['container'] for r in candidate_rows()],
                'circusResources':len(payload['circus']['modules'][0]['resources'])}
    finally:
        INVENTORY[:]=original
        bundle.BYTE_KEYS=original_byte_keys
        assert before=={p:sha256(p.read_bytes()).hexdigest() for p in protected},'Published files changed'
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destination',type=Path,default=DEFAULT_DESTINATION)
    args=parser.parse_args()
    print(json.dumps(prepare(args.destination)),flush=True)

if __name__=='__main__': main()
