"""Write an authored breed, skeleton and scene for asset reader tests."""
import struct

from server.petz.assets import AssetStore
from tests.petz.fixtures.resource_pe import resource_pe


def write_geometry_cat(root, extra_lnz=b"", **options):
    return write_geometry_breed(root, "cat", extra_lnz, **options)


def write_geometry_breed(root, species, extra_lnz=b"", *, juvenile=None, animation_groups=None,
                         master_lnz=b"", portraits=None, extra_add_balls=b""):
    folder, child = {"cat": ("Catz", "kitten"), "dog": ("Dogz", "puppy")}[species]
    prefix = species.upper()
    count = 67
    lnz = (b"[Ballz Info]\n" + b"1 -1 -1 0 -1 0 0 -1\n" * count
           + b"\n[Add Ball]\n0 5 -10 15 1 -1 -1 0 -1 -1 8 0 0 -1\n"
           + extra_add_balls + b"\n" + extra_lnz)
    if portraits is None:
        dib = struct.pack("<IiiHHIIiiII", 40, 1, 1, 1, 8, 0, 4, 0, 0, 256, 0) + bytes(256 * 4 + 4)
        portraits = {"PORTRAIT": dib}
    resources = {("LNZ", "ADULT"): lnz}
    resources.update({("BMP", name): dib for name, dib in portraits.items()})
    if juvenile is not None:
        resources["LNZ", "ADULT"] += f"\n[Little One]\n{child}.lnz\n".encode()
        resources["LNZ", child.upper()] = b"[Default Linez File]\nadult.lnz\n\n" + juvenile
    breed, _ = resource_pe(resources)
    if animation_groups is None:
        animation_groups = [[bytes(14 + 10*count + 2)]]
    skeleton = {("LNZ", prefix + "MASTER"): b"[Eyes]\n0 1\n2 3\n" + master_lnz}
    ends, offsets = [], []
    for index, frames in enumerate(animation_groups):
        payload = bytearray()
        for frame in frames:
            offsets.append(6 + len(payload))
            payload.extend(frame)
        ends.append(len(offsets))
        skeleton["BDT", f"{prefix}{index}"] = struct.pack("<IH", 6 + len(payload), 15) + payload
    table = 40 + 2*count + 2*len(ends)
    directory = bytearray(table)
    struct.pack_into("<4H", directory, 0, table, 0, 15, count)
    struct.pack_into(f"<{count+1+len(ends)}H", directory, 38, *([10] * count), len(ends), *ends)
    skeleton["BHD", prefix] = bytes(directory) + struct.pack(f"<{len(offsets)}I", *offsets)
    archive, _ = resource_pe(skeleton)
    for name, data in ((f"{folder}/Ink.{species}", breed), (f"{folder} 5 Rez.dll", archive), ("Area/Desk.env", b"")):
        path = root / "Resource" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    store = AssetStore(root)
    key, = store.breeds
    return store, key
