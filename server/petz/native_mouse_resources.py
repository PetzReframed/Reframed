"""Bounded original MouseSprite resources, retaining their native DLL owners."""
from server.petz.assets import AssetStore
from server.petz.native_fixed_resources import native_fixed_resource_packet
from server.petz.native_mouse_inventory import INVENTORY


def native_mouse_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'mouse-startup-resources', 'MouseSprite')
