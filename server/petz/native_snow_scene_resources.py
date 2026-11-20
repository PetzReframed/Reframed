"""Exact Snow Scene data resources, including original ambient audio and host LnZ."""
from server.petz.assets import AssetStore
from server.petz.native_snow_scene_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_snow_scene_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'snow-scene-startup-resources', 'Snow Scene',
                                       max_resource_bytes=2359352, max_total_bytes=9446494)
