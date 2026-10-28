"""Encode an exact data-resource inventory without transporting executable code."""
from hashlib import sha256
from petz.assets import AssetError, AssetStore
from petz.native_texture_resources import _encoded_resource, MAX_TOTAL_BYTES, MAX_RESOURCES, MAX_RESOURCE_BYTES


def native_fixed_resource_packet(assets: AssetStore, inventory: list, scope: str, label: str, *, max_resource_bytes: int = MAX_RESOURCE_BYTES, max_total_bytes: int = MAX_TOTAL_BYTES) -> dict:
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
            matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (row['type'], row['name'], row['language'])]
            if len(matches) != 1:
                raise AssetError(f'{label} resource inventory mismatch')
            encoded = _encoded_resource(pe, matches[0], max_resource_bytes=max_resource_bytes)
            if any(encoded[key] != value for key, value in row.items()):
                raise AssetError(f'{label} resource metadata mismatch')
            total += encoded['size']
            count += 1
            if total > max_total_bytes or count > MAX_RESOURCES:
                raise AssetError(f'{label} resource packet exceeds budget')
            resources.append(encoded)
        modules.append({**expected, 'resources': resources})
    return {'version': 1, 'scope': scope, 'modules': modules}
