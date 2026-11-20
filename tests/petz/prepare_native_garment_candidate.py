"""Build a private application bundle carrying every original garment; never publish assets.

The published garment packet carries 14 of the 187 \\Resource\\Clothes modules. This candidate
carries all of them and the nine imported earlier-game garments (tests/petz/fixtures/garment-candidate/
inventory.json, every data resource of each module, generated from the files by
``--write-fixture``; a legacy module's FLH/FLM strips also as derived SPR), with the five loose
Downloaded_Textures bitmaps the Elf and Winter garments name, so the Salon's closet lists the 189
modules whose catalog row has bit 2 of +314. The browser checks serve it with
``module_overlays()`` in place of the published garment inventory and packet budgets.

    python -m tests.petz.prepare_native_garment_candidate [--write-fixture]
"""
import argparse
import json
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DESTINATION = ROOT / 'local/garment-candidate'
FIXTURE = ROOT / 'tests/petz/fixtures/garment-candidate/inventory.json'
PROTECTED = ['build/resources/petz/native-application/manifest.json', 'resources/petz/index.json', 'web/petz/native-garment-resource-inventory.js',
             'web/petz/native-garment-resources.js', 'server/petz/native_garment_inventory.py', 'server/petz/native_garment_resources.py']


def descriptors(name):
    """A JSON row list of web/petz/native-garment-factory.js (NATIVE_GARMENT_MODULES or NATIVE_LEGACY_GARMENT_MODULES)."""
    text = (ROOT / 'web/petz/native-garment-factory.js').read_text(encoding='utf8')
    start = text.index(f'export const {name}=Object.freeze(') + len(f'export const {name}=Object.freeze(')
    return json.loads(text[start:text.index('.map(r=>Object.freeze(', start)])


def stock_modules():
    """The original and the imported earlier-game modules the factory describes (container, sha256)."""
    return [(r['container'], r['sha256']) for r in descriptors('NATIVE_GARMENT_MODULES') + descriptors('NATIVE_LEGACY_GARMENT_MODULES')]


def loose_textures(assets):
    """The Downloaded_Textures bitmaps beside \Resource\Clothes (the Elf and Winter garments name them)."""
    return sorted((assets.resource_root / 'Downloaded_Textures').glob('*.bmp'), key=lambda p: p.name)


def generated_rows(assets):
    """Every data resource of every module, in the PE's order; a legacy FLH/FLM pair also as SPR."""
    from server.petz.native_texture_resources import _encoded_resource
    from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
    rows = []
    for container, digest in stock_modules():
        pe = assets.pe(assets.resource_root / container)
        if sha256(pe.data).hexdigest() != digest: raise RuntimeError(f'{container} is not the original module')
        resources = []
        for r in pe.resources:
            e = _encoded_resource(pe, r, max_resource_bytes=1 << 22)
            e.pop('encoded')
            resources.append(e)
        for r in pe.resources:
            if r.kind != 'FLH': continue
            flm = next(m for m in pe.resources if (m.kind, m.name, m.language) == ('FLM', r.name, r.language))
            data = legacy_filmstrip_sprite(pe.data[r.offset:r.offset + r.size], pe.data[flm.offset:flm.offset + flm.size])
            resources.append({'type': 'SPR', 'name': r.name, 'language': r.language, 'offset': r.offset, 'size': len(data), 'sha256': sha256(data).hexdigest(), 'conversion': 'flh101-flm-to-spr-v1'})
        rows.append({'container': container, 'size': len(pe.data), 'sha256': sha256(pe.data).hexdigest(), 'resources': resources})
    return rows


def candidate_rows():
    return json.loads(FIXTURE.read_text(encoding='utf8'))


def limits(rows):
    from server.petz.native_garment_inventory import REZ_INVENTORY
    every = [r for m in rows + REZ_INVENTORY for r in m['resources']]
    return max(r['size'] for r in every), sum(r['size'] for r in every), len(every)


def module_overlays():
    rows = candidate_rows()
    largest, total, count = limits(rows)
    path = ROOT / 'web/petz/native-garment-resource-inventory.js'
    text = path.read_text(encoding='utf8')
    head, rest = text.split('export const NATIVE_GARMENT_RESOURCE_INVENTORY = ', 1)
    tail = rest[rest.index('\n// The one-ball'):]
    resources = (ROOT / 'web/petz/native-garment-resources.js').read_text(encoding='utf8')
    old = 'maxResourceBytes:71908,maxTotalBytes:700276});'
    assert resources.count(old) == 1, 'published garment packet budget changed'
    return {
        '/petz/native-garment-resource-inventory.js': (head + 'export const NATIVE_GARMENT_RESOURCE_INVENTORY = ' + json.dumps(rows, separators=(',', ':')) + ';\n' + tail).encode(),
        '/petz/native-garment-resources.js': resources.replace(old, f'maxResourceBytes:{largest},maxTotalBytes:{total},maxResources:{count}}});').encode(),
    }


def prepare(destination=DEFAULT_DESTINATION):
    from server.petz.import_assets import load_project_assets
    from server.petz.native_font_transport import load_native_font_packet
    from server.petz.native_garment_inventory import INVENTORY, REZ_INVENTORY
    from server.petz.native_fixed_resources import native_fixed_resource_packet
    import server.petz.native_application_resources as resources
    from server.petz.native_application_bundle import export_application_bundle
    from tools.petz.bundle_jxl import tree_pictures
    destination = Path(destination).resolve()
    if destination != DEFAULT_DESTINATION.resolve(): raise ValueError('Use the isolated garment-candidate destination')
    protected = [ROOT / p for p in PROTECTED]
    before = {p: sha256(p.read_bytes()).hexdigest() for p in protected}
    assets = load_project_assets()
    rows = candidate_rows()
    if rows != generated_rows(assets): raise RuntimeError('The garment fixture no longer matches the installed modules; rebuild it with --write-fixture')
    largest, total, count = limits(rows)
    old, packet = list(INVENTORY), resources.native_garment_resource_packet
    try:
        INVENTORY[:] = rows  # also the catalog files (GARMENT_INVENTORY is this list)
        resources.native_garment_resource_packet = lambda s: native_fixed_resource_packet(s, rows + REZ_INVENTORY, 'garment-resources', 'Garments', max_resource_bytes=largest, max_total_bytes=total, max_resources=count)
        payload = resources.application_startup_payload(assets, fonts=load_native_font_packet(ROOT / 'build/resources/petz/native-application-fonts.json'))
        import base64
        payload['files'].extend({'path': 'C:/Petz/Resource/Downloaded_Textures/' + p.name, 'encoded': base64.b64encode(p.read_bytes()).decode()} for p in loose_textures(assets))
        manifest = export_application_bundle(payload, destination, pictures=tree_pictures(ROOT / 'resources/petz'))
        (destination / 'test-module-overlays.json').write_text(json.dumps({p: b.decode('utf8') for p, b in module_overlays().items()}))
        size = manifest['strings']['size'] + manifest.get('bytes', {}).get('size', 0) + sum(e['size'] for e in manifest['entries'])
        return {'bundle': str(destination), 'packets': len(manifest['entries']), 'bytes': size, 'garmentModules': len(rows), 'garmentResources': count,
                'garmentBytes': total, 'largestResource': largest, 'clothesFiles': sum(f['path'].startswith('C:/Petz/Resource/Clothes/') for f in payload['files']),
                'manifestSha256': sha256((destination / 'manifest.json').read_bytes()).hexdigest()}
    finally:
        INVENTORY[:] = old; resources.native_garment_resource_packet = packet
        assert before == {p: sha256(p.read_bytes()).hexdigest() for p in protected}, 'Published files changed'


def served():
    """(bundle, overlays) for the browser checks: the shared bundle once it carries this candidate (tests/petz/native_candidate_bundle.py)."""
    from tests.petz.native_candidate_bundle import served as decide
    return decide(DEFAULT_DESTINATION, saved_overlays, 'python -m tests.petz.prepare_native_garment_candidate', [ROOT / 'tests/petz/fixtures/garment-candidate/inventory.json'], ('garments',), 'garments')


def saved_overlays():
    saved = DEFAULT_DESTINATION / 'test-module-overlays.json'
    if not saved.exists(): raise RuntimeError('Build the garment candidate before running browser acceptance')
    return {p: b.encode('utf8') for p, b in json.loads(saved.read_text()).items()}


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--write-fixture', action='store_true', help='regenerate the fixture from the installed modules first')
    args = parser.parse_args()
    if args.write_fixture:
        from server.petz.import_assets import load_project_assets
        FIXTURE.parent.mkdir(parents=True, exist_ok=True)
        FIXTURE.write_text(json.dumps(generated_rows(load_project_assets()), indent=1) + '\n', encoding='utf8')
    print(json.dumps(prepare()), flush=True)


if __name__ == '__main__':
    main()
