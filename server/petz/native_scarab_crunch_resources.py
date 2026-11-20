"""Scarab Crunch cobra, scarab, display and vase artwork transport (MG_ScarabCrunchy)."""
from server.petz.assets import AssetStore
from server.petz.native_scarab_crunch_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_scarab_crunch_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'scarab-crunch-resources',
                                       'Scarab Crunch', max_resource_bytes=1692817,
                                       max_total_bytes=1966624)
