"""Exact Salon data closure (its backdrops, window, weather, cloud, shower and closet strips); no ENV executable payloads."""
from server.petz.assets import AssetStore
from server.petz.native_salon_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_salon_resource_packet(assets: AssetStore) -> dict:
    # Each backdrop BMP is 2359352 bytes; the closure is 14058418 bytes.
    return native_fixed_resource_packet(assets, INVENTORY, 'salon-startup-resources', 'Salon',
                                        max_resource_bytes=2359352, max_total_bytes=14058418)
