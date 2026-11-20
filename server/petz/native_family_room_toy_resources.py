"""Bounded original Family Room starter-toy data resources."""
from server.petz.assets import AssetStore
from server.petz.native_family_room_toy_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet

COMMON_PICTURE_INVENTORY = {
    'container': 'Petz 5 Rez.dll', 'size': 47965817,
    'sha256': '9c3beb51d1eb8a1212cc06893fbf27e301454fb140109c4da69467acf55b8eff',
    'resources': [{'type': 'BMP', 'name': 'PICTURE', 'language': '1033',
                   'offset': 632752, 'size': 8076,
                   'sha256': '05d000e42cbabc4298213b6e8f96f7411feef137bdc89e3e36dba802c372f129'}],
}


def native_family_room_toy_resource_packet(assets: AssetStore) -> dict:
    inventory = [*INVENTORY, COMMON_PICTURE_INVENTORY]
    return native_fixed_resource_packet(assets, inventory,
                                        'family-room-toy-resources', 'Family Room toys',
                                        max_resources=sum(len(m['resources']) for m in inventory),
                                        max_total_bytes=sum(r['size'] for m in inventory for r in m['resources']))
