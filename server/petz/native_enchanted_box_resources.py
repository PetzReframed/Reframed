"""Exact original Enchanted Box resources used by Nursery FillOnce."""
import base64
from hashlib import sha256
from server.petz.assets import AssetError, AssetStore
from server.petz.native_enchanted_box_inventory import INVENTORY, FILE_INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_enchanted_box_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'enchanted-box-resources', 'Enchanted Box')


def native_enchanted_box_file_sources(assets: AssetStore) -> list:
    """Verified loose music files for the client-owned mounted namespace."""
    result = []
    root = assets.resource_root.resolve()
    for row in FILE_INVENTORY:
        path = (root / row['relativePath']).resolve()
        if not path.is_relative_to(root):
            raise AssetError('Enchanted Box file escaped Resource root')
        try:
            data = path.read_bytes()
        except OSError as error:
            raise AssetError('Missing Enchanted Box music file') from error
        if len(data) != row['size'] or sha256(data).hexdigest() != row['sha256']:
            raise AssetError('Enchanted Box music file identity mismatch')
        result.append({'relativePath': row['relativePath'],
                       'encoded': base64.b64encode(data).decode('ascii')})
    return result
