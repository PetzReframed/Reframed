"""Bounded original Adoption Center data; no ENV executable payloads."""
from petz.assets import AssetStore
from petz.native_adoption_inventory import INVENTORY
from petz.native_fixed_resources import native_fixed_resource_packet


def native_adoption_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, "adoption-startup-resources", "Adoption")
