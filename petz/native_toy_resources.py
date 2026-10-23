"""Original data for the four Adoption Center startup toys."""
from petz.assets import AssetStore
from petz.native_toy_inventory import INVENTORY
from petz.native_fixed_resources import native_fixed_resource_packet


def native_toy_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, "adoption-toy-resources", "Starter toy")
