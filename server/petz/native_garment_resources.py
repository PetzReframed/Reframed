"""Exact data resources of the bundled clothing modules (clothing text, strips, thumbnails,
strings and LoadInfo records) for the Salon closet's rows; no executable payloads."""
from server.petz.assets import AssetStore
from server.petz.native_garment_inventory import INVENTORY, REZ_INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_garment_resource_packet(assets: AssetStore) -> dict:
    # The largest resource is 94747 bytes; the 196 modules' closure (187 original and nine
    # imported earlier-game garments) and the Clothes model from Petz 5 Rez.dll total 7692742 bytes in 1648 resources.
    return native_fixed_resource_packet(assets, INVENTORY + REZ_INVENTORY, 'garment-resources', 'Garments',
                                        max_resource_bytes=94747, max_total_bytes=7692742,
                                        max_resources=1648)
