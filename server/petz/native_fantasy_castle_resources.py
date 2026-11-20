"""Exact Fantasy Castle data closure and the two knight strips; no ENV executable payloads."""
from server.petz.assets import AssetStore
from server.petz.native_fantasy_castle_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_fantasy_castle_resource_packet(assets: AssetStore) -> dict:
    # MagicBook.spr is 5156992 bytes; with the knight strips the closure is 10557033 bytes.
    return native_fixed_resource_packet(assets, INVENTORY, 'fantasy-castle-startup-resources', 'Fantasy Castle',
                                        max_resource_bytes=5156992, max_total_bytes=10557033)
