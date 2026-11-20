"""Encode an exact data-resource inventory without transporting executable code."""
from hashlib import sha256
from base64 import b64encode
from server.petz.assets import AssetError, AssetStore
from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
from server.petz.ballz_version_conversion import CONVERSION as BALLZ_CONVERSION, ballz_version15
from server.petz.native_texture_resources import _encoded_resource, MAX_TOTAL_BYTES, MAX_RESOURCES, MAX_RESOURCE_BYTES


def native_fixed_resource_packet(assets: AssetStore, inventory: list, scope: str, label: str, *, max_resource_bytes: int = MAX_RESOURCE_BYTES, max_total_bytes: int = MAX_TOTAL_BYTES, max_resources: int | None = None) -> dict:
    if max_resources is None:
        max_resources = MAX_RESOURCES
    modules, total, count = [], 0, 0
    root = assets.resource_root.resolve()
    for expected in inventory:
        path = (root / expected['container']).resolve()
        if not path.is_relative_to(root):
            raise AssetError(f'{label} resource escaped Resource root')
        pe = assets.pe(path)
        if len(pe.data) != expected['size'] or sha256(pe.data).hexdigest() != expected['sha256']:
            raise AssetError(f'{label} resource module identity mismatch')
        resources = []
        for row in expected['resources']:
            if row.get('conversion') == BALLZ_CONVERSION:
                # Replaces its source row (same type and name), so no raw copy is retained.
                same = [r for r in expected['resources'] if (r['type'], r['name'], r['language']) == (row['type'], row['name'], row['language'])]
                matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (row['type'], row['name'], row['language'])]
                if row['type'] not in ('BHD', 'BDT') or len(same) != 1 or len(matches) != 1 or matches[0].offset != row['offset']:
                    raise AssetError(f'{label} Ballz conversion requires its single source resource')
                data = ballz_version15(row['type'], pe.data[matches[0].offset:matches[0].offset + matches[0].size])
                encoded = {'type': row['type'], 'name': row['name'], 'language': row['language'],
                           'offset': row['offset'], 'size': len(data), 'sha256': sha256(data).hexdigest(),
                           'conversion': row['conversion'], 'encoded': b64encode(data).decode('ascii')}
            elif 'conversion' in row:
                if row['conversion'] != 'flh101-flm-to-spr-v1' or row['type'] != 'SPR':
                    raise AssetError(f'{label} unsupported resource conversion')
                inputs = []
                for kind in ('FLH', 'FLM'):
                    originals = [r for r in expected['resources'] if
                                 (r['type'], r['name'], r['language']) == (kind, row['name'], row['language'])]
                    matches = [r for r in pe.resources if
                               (r.kind, r.name, r.language) == (kind, row['name'], row['language'])]
                    if len(originals) != 1 or len(matches) != 1 or 'conversion' in originals[0]:
                        raise AssetError(f'{label} conversion requires retained FLH/FLM inventory')
                    original = _encoded_resource(pe, matches[0], max_resource_bytes=max_resource_bytes)
                    if any(original.get(key) != value for key, value in originals[0].items()):
                        raise AssetError(f'{label} conversion source metadata mismatch')
                    if kind == 'FLH' and row['offset'] != matches[0].offset:
                        raise AssetError(f'{label} converted offset must identify its source FLH')
                    inputs.append(pe.data[matches[0].offset:matches[0].offset + matches[0].size])
                data = legacy_filmstrip_sprite(*inputs)
                if len(data) > max_resource_bytes:
                    raise AssetError(f'{label} converted resource exceeds budget')
                # Converted offset identifies the source FLH record. Size/hash
                # describe derived SPR bytes, never a raw PE byte range.
                encoded = {'type': 'SPR', 'name': row['name'], 'language': row['language'],
                           'offset': row['offset'], 'size': len(data), 'sha256': sha256(data).hexdigest(),
                           'conversion': row['conversion'], 'encoded': b64encode(data).decode('ascii')}
            else:
                matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (row['type'], row['name'], row['language'])]
                if len(matches) != 1:
                    raise AssetError(f'{label} resource inventory mismatch')
                encoded = _encoded_resource(pe, matches[0], max_resource_bytes=max_resource_bytes)
            if any(encoded[key] != value for key, value in row.items()):
                raise AssetError(f'{label} resource metadata mismatch')
            total += encoded['size']
            count += 1
            if total > max_total_bytes or count > max_resources:
                raise AssetError(f'{label} resource packet exceeds budget')
            resources.append(encoded)
        modules.append({**expected, 'resources': resources})
    return {'version': 1, 'scope': scope, 'modules': modules}
