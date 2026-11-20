"""Mr Knight knight, round-mark, scoreboard and button artwork transport (MG_MrKnight)."""
from server.petz.assets import AssetStore
from server.petz.native_mr_knight_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_mr_knight_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'mr-knight-resources',
                                       'Mr Knight', max_resource_bytes=551667,
                                       max_total_bytes=667186)
