"""Exact Wild West artwork, props, host LnZ and sound data transport."""
from petz.assets import AssetStore
from petz.native_wild_west_inventory import INVENTORY
from petz.native_fixed_resources import native_fixed_resource_packet


def native_wild_west_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'wild-west-startup-resources',
                                       'Wild West', max_resource_bytes=4801091,
                                       max_total_bytes=16632441)
