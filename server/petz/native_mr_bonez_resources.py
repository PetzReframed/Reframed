"""Mr Bonez tile and music-note artwork transport (MG_MrBonez)."""
from server.petz.assets import AssetStore
from server.petz.native_mr_bonez_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_mr_bonez_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'mr-bonez-resources',
                                       'Mr Bonez', max_resource_bytes=314970,
                                       max_total_bytes=357148)
