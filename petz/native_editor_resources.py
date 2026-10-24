"""Exact original Editor data resources for native startup and scene ownership."""
from petz.assets import AssetStore
from petz.native_editor_inventory import INVENTORY
from petz.native_fixed_resources import native_fixed_resource_packet


def native_editor_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'editor-startup-resources', 'Editor')
