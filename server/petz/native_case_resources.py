"""Original Case resource rows and unchanged loose Default.bmp skin bytes."""
import base64
from hashlib import sha256
from server.petz.assets import AssetError, AssetStore
from server.petz.native_case_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet

DEFAULT_CASE_SKIN = 'Skinz/Default.bmp'
DEFAULT_CASE_SKIN_SIZE = 1440056
DEFAULT_CASE_SKIN_SHA256 = 'f02218dd877c5c1eb7b3fa56872210a6e4ae35cd58aa761a22c10d21f6253b72'


def validate_default_case_skin(data: bytes) -> bytes:
    if len(data) != DEFAULT_CASE_SKIN_SIZE or sha256(data).hexdigest() != DEFAULT_CASE_SKIN_SHA256:
        raise AssetError('Original Default Case skin identity mismatch')
    return data


def native_case_resource_packet(assets: AssetStore) -> dict:
    data = validate_default_case_skin((assets.root / DEFAULT_CASE_SKIN).read_bytes())
    packet = native_fixed_resource_packet(assets, INVENTORY, 'case-startup-resources', 'Case')
    packet['files'] = [{'path': DEFAULT_CASE_SKIN, 'size': len(data), 'sha256': DEFAULT_CASE_SKIN_SHA256,
                        'encoded': base64.b64encode(data).decode('ascii')}]
    return packet
