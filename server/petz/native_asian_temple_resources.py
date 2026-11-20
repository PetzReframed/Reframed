"""Exact AsianTemple data closure and the Sleeping Monkey strip; no ENV executable payloads."""
from server.petz.assets import AssetStore
from server.petz.native_asian_temple_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_asian_temple_resource_packet(assets: AssetStore) -> dict:
    # DayToCloudy.spr is 7264791 bytes; with the monkey strip the closure is 19558026 bytes.
    return native_fixed_resource_packet(assets, INVENTORY, 'asian-temple-startup-resources', 'AsianTemple',
                                        max_resource_bytes=7264791, max_total_bytes=19558026)
