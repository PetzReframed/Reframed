"""Original first-run Intro Retail data resources with fixed module provenance."""
from server.petz.assets import AssetStore
from server.petz.native_fixed_resources import native_fixed_resource_packet
from server.petz.native_intro_inventory import INVENTORY


def native_intro_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'intro-retail-resources', 'Intro Retail')
