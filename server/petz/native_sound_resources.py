"""Bounded original WAV packets, one verified sound module per request."""
from server.petz.assets import AssetError, AssetStore
from server.petz.native_fixed_resources import native_fixed_resource_packet
from server.petz.native_sound_inventory import INVENTORY


def native_sound_resource_packet(assets: AssetStore, kind: str) -> dict:
    if kind not in INVENTORY:
        raise AssetError('Unknown native sound module')
    return native_fixed_resource_packet(assets, INVENTORY[kind], f'sound-playback-{kind}', 'Sound')
