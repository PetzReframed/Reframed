"""Exact South Seas data closure; no ENV executable payloads."""
from server.petz.assets import AssetStore
from server.petz.native_south_seas_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_south_seas_resource_packet(assets: AssetStore) -> dict:
    # SOUTHSEAS.bmp is 2359352 bytes; the module's 30 data resources are 10103408 bytes.
    return native_fixed_resource_packet(assets, INVENTORY, 'south-seas-startup-resources', 'South Seas',
                                        max_resource_bytes=2359352, max_total_bytes=10103408)
