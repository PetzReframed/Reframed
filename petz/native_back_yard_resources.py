"""Exact Back Yard data closure; no ENV executable payloads."""
from petz.assets import AssetStore
from petz.native_back_yard_inventory import INVENTORY
from petz.native_fixed_resources import native_fixed_resource_packet


def native_back_yard_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'back-yard-startup-resources', 'Back Yard')
