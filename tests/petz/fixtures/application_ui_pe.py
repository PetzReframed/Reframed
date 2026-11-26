"""Authored PE32 resource tree for the application UI importer. Contains no executable code."""
import struct
from tests.petz.fixtures.resource_pe import resource_pe


# IDs added in each portable packet version, in packet order. The PE directory
# itself uses the Windows numeric resource order, which differs from this order.
MENU, ACCEL, DIB, DIALOG = 4, 9, 2, 5
VERSIONS = (
    [(MENU, 120), (ACCEL, 125), (DIB, 507)],
    [(MENU, 122)],
    [(DIALOG, 163), (DIALOG, 164), (DIALOG, 177), (DIB, 511)],
    [(DIALOG, 176)],
    [(DIALOG, 128), (DIB, 244)],
    [(DIALOG, 129), (DIALOG, 190)],
    [(DIALOG, 180)],
    [(DIALOG, 188), (DIB, 510)],
    [(DIALOG, 186), (DIALOG, 187)],
    [(DIALOG, n) for n in range(252, 273)] + [(MENU, 206)],
    [(MENU, 205)],
    [(DIALOG, n) for n in (160, 161, 162, 167, 172, 183, 184, 185)],
    [(DIALOG, 235), (DIB, 237)],
    [(MENU, n) for n in (200, 202, 204, 207, 220)],
    [(DIB, 509)],
    [(DIALOG, n) for n in (168, 169, 171, 178, 189, 192)],
    [(DIALOG, 135), (DIB, 234), (DIALOG, 225)],
    [(DIB, n) for n in (227, 228, 229, 230, 233)],
    [(DIALOG, 221), (DIALOG, 208)],
    [(DIALOG, 224)],
    [(DIALOG, 250)],
    [(DIALOG, 215)],
    [(DIALOG, 170)],
    [(DIALOG, 175)],
    [(DIALOG, 209), (DIALOG, 302)],
)


def payload(kind, name):
    title = f"Fixture {name}\0".encode("utf-16le")
    if kind == MENU:
        return struct.pack("<4H", 0, 0, 0x80, name) + title
    if kind == ACCEL:
        return struct.pack("<4H", 0x81, ord("Q"), name, 0)
    if kind == DIALOG:
        return struct.pack("<IIH4hHH", 0, 0, 0, 2, 3, 40, 12, 0, 0) + title
    if kind == DIB:
        return struct.pack("<IiiHH6I", 40, 1, 1, 1, 24, 0, 4, 0, 0, 0, 0) + bytes((name & 255, 91, 17, 0))
    raise ValueError(kind)


def build_pe():
    return resource_pe({(kind, name): payload(kind, name) for version in VERSIONS for kind, name in version})
