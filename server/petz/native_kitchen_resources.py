"""Exact Kitchen data closure; no ENV executable payloads."""
from server.petz.assets import AssetStore
from server.petz.native_kitchen_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_kitchen_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'kitchen-startup-resources', 'Kitchen')
