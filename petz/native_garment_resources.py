"""Exact data resources of the bundled clothing modules (clothing text, strips, thumbnails,
strings and LoadInfo records) for the Salon closet's rows; no executable payloads."""
from petz.assets import AssetStore
from petz.native_garment_inventory import INVENTORY, REZ_INVENTORY
from petz.native_fixed_resources import native_fixed_resource_packet


def native_garment_resource_packet(assets: AssetStore) -> dict:
    # The largest resource is 71908 bytes; the fourteen modules' closure is 696636 bytes and the
    # Clothes model from Petz 5 Rez.dll 3640 more.
    return native_fixed_resource_packet(assets, INVENTORY + REZ_INVENTORY, 'garment-resources', 'Garments',
                                        max_resource_bytes=71908, max_total_bytes=700276)
