"""Exact Circus data resources, including ambient audio, props and host LnZ."""
from petz.assets import AssetStore
from petz.native_circus_inventory import INVENTORY
from petz.native_fixed_resources import native_fixed_resource_packet


def native_circus_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'circus-startup-resources', 'Circus',
                                       max_resource_bytes=2359352, max_total_bytes=8928160)
