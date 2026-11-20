"""Exact Nursery data closure; no ENV executable payloads."""
from server.petz.assets import AssetStore
from server.petz.native_nursery_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_nursery_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'nursery-startup-resources', 'Nursery')
