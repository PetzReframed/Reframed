"""Shared mini-game sound names, smoke and Prairie Dog artwork transport."""
from server.petz.assets import AssetStore
from server.petz.native_mini_game_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_mini_game_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'mini-game-common-resources',
                                       'MiniGame', max_resource_bytes=9414554,
                                       max_total_bytes=24120470)
