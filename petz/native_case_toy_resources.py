"""Original Case default-toy catalog and Away Filmstrip resource closure."""
from petz.assets import AssetStore
from petz.native_case_toy_inventory import INVENTORY
from petz.native_fixed_resources import native_fixed_resource_packet


def native_case_toy_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'case-toy-resources', 'Case toys')
