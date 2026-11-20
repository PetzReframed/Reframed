"""Exact Beach data closure; no ENV executable payloads."""
from server.petz.assets import AssetStore
from server.petz.native_beach_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_beach_resource_packet(assets: AssetStore) -> dict:
    # BeachWaves.spr is 4918784 bytes; the module's 41 data resources are 15319516 bytes.
    return native_fixed_resource_packet(assets, INVENTORY, 'beach-startup-resources', 'Beach',
                                        max_resource_bytes=4918784, max_total_bytes=15319516)
