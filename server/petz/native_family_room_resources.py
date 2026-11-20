"""Bounded original Family Room data; no ENV executable payloads."""
from server.petz.assets import AssetStore
from server.petz.native_family_room_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_family_room_resource_packet(assets: AssetStore) -> dict:
    # Exact original DAYTOCLOUDY SPR exceeds 4MiB; aggregate remains below16MiB.
    return native_fixed_resource_packet(assets, INVENTORY, 'family-room-startup-resources', 'Family Room', max_resource_bytes=4300380)
