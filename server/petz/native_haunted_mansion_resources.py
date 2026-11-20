"""Exact Haunted Mansion data closure and its five Petz 5 Rez.dll strips; no ENV executable payloads."""
from server.petz.assets import AssetStore
from server.petz.native_haunted_mansion_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_haunted_mansion_resource_packet(assets: AssetStore) -> dict:
    # The backdrop HAUNTEDMANSION is 2359352 bytes; with the clock parts and MrBonez the closure is 5680969 bytes.
    return native_fixed_resource_packet(assets, INVENTORY, 'haunted-mansion-startup-resources', 'Haunted Mansion',
                                        max_resource_bytes=2359352, max_total_bytes=5680969)
