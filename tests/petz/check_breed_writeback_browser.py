"""Opt-in Edge/Windows PE copy checks; original assets are never written or executed."""

import base64
import ctypes
import hashlib
import re
import struct
import tempfile
from pathlib import Path
from collections import Counter

from playwright.sync_api import expect, sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

from server.petz.assets import PeFile
from tools.petz.assets.source import game_file

ROOT = "http://127.0.0.1:8000"
RESOURCES = game_file("Resource")
checksum_file = ctypes.WinDLL("imagehlp").MapFileAndCheckSumW
checksum_file.argtypes = [ctypes.c_wchar_p, ctypes.POINTER(ctypes.c_uint32), ctypes.POINTER(ctypes.c_uint32)]
checksum_file.restype = ctypes.c_uint32
kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
map_resources = kernel32.LoadLibraryExW
map_resources.argtypes = [ctypes.c_wchar_p, ctypes.c_void_p, ctypes.c_uint32]
map_resources.restype = ctypes.c_void_p
find_resource = kernel32.FindResourceExW
find_resource.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_uint16]
find_resource.restype = ctypes.c_void_p
resource_size = kernel32.SizeofResource
resource_size.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
resource_size.restype = ctypes.c_uint32
load_resource = kernel32.LoadResource
load_resource.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
load_resource.restype = ctypes.c_void_p
lock_resource = kernel32.LockResource
lock_resource.argtypes = [ctypes.c_void_p]
lock_resource.restype = ctypes.c_void_p
unmap_resources = kernel32.FreeLibrary
unmap_resources.argtypes = [ctypes.c_void_p]
unmap_resources.restype = ctypes.c_int


def windows_checksum(path: Path) -> tuple[int, int]:
    stored, calculated = ctypes.c_uint32(), ctypes.c_uint32()
    status = checksum_file(str(path), ctypes.byref(stored), ctypes.byref(calculated))
    assert status == 0, f"Windows checksum API failed with status {status}"
    return stored.value, calculated.value


def resource_nodes(pe: PeFile) -> list[tuple[tuple[str | int, ...], int]]:
    data = pe.data
    optional = struct.unpack_from("<I", data, 60)[0] + 24
    rva, size = struct.unpack_from("<II", data, optional + 112)
    base = pe.rva_offset(rva, size)
    result: list[tuple[tuple[str | int, ...], int]] = []

    def identifier(value: int) -> str | int:
        if not value & 0x80000000:
            return value
        start = base + (value & 0x7fffffff)
        length = struct.unpack_from("<H", data, start)[0]
        return data[start + 2:start + 2 + length * 2].decode("utf-16-le")

    def walk(offset: int, trail: tuple[str | int, ...]) -> None:
        assert len(trail) <= 2
        named, numbered = struct.unpack_from("<HH", data, base + offset + 12)
        for index in range(named + numbered):
            name, child = struct.unpack_from("<II", data, base + offset + 16 + index * 8)
            path = (*trail, identifier(name))
            if child & 0x80000000:
                walk(child & 0x7fffffff, path)
            else:
                assert len(path) == 3
                result.append((path, base + child))

    walk(0, ())
    assert len(result) == len(pe.resources)
    return result


def resource_entries(pe: PeFile) -> list[int]:
    return [entry for _, entry in resource_nodes(pe)]


def windows_resources(path: Path, pe: PeFile) -> Counter:
    """Map temporary candidates as data only; never resolve imports or call game code."""
    def win_identifier(value: str | int) -> ctypes.c_void_p | ctypes.c_wchar_p:
        if isinstance(value, str):
            assert "\0" not in value
            return ctypes.c_wchar_p(value)
        assert 0 <= value <= 65535
        return ctypes.c_void_p(value)

    checked = Counter()
    for flags in (0x40, 0x60):  # DATAFILE_EXCLUSIVE, optionally AS_IMAGE_RESOURCE.
        handle = map_resources(str(path.resolve()), None, flags)
        if not handle:
            raise ctypes.WinError(ctypes.get_last_error())
        try:
            # Microsoft LDR_IS_RESOURCE: reject executable-module handles.
            assert handle & 3, "Windows returned an executable module, not a data/resource mapping"
            checked[f"mapping-{handle & 3}"] += 1
            for (identity, _), resource in zip(resource_nodes(pe), pe.resources):
                kind, name, language = identity
                assert isinstance(language, int) and 0 <= language <= 65535
                type_pointer, name_pointer = win_identifier(kind), win_identifier(name)
                info = find_resource(handle, type_pointer, name_pointer, language)
                if not info:
                    raise ctypes.WinError(ctypes.get_last_error())
                ctypes.set_last_error(0)
                length = resource_size(handle, info)
                error = ctypes.get_last_error()
                if length == 0 and error:
                    raise ctypes.WinError(error)
                assert length == resource.size, f"Windows resource size differs for {identity}"
                if length:
                    loaded = load_resource(handle, info)
                    if not loaded:
                        raise ctypes.WinError(ctypes.get_last_error())
                    pointer = lock_resource(loaded)
                    if not pointer:
                        raise RuntimeError(f"LockResource returned NULL for nonempty resource {identity}")
                    actual = ctypes.string_at(pointer, length)
                else:
                    actual = b""
                    checked["empty"] += 1
                assert actual == pe.data[resource.offset:resource.offset + resource.size], (
                    f"Windows resource bytes differ for {identity}"
                )
                checked["resources"] += 1
                if kind == "LNZ":
                    checked["LNZ"] += 1
        finally:
            if not unmap_resources(handle):
                raise ctypes.WinError(ctypes.get_last_error())
    return checked


def align(value: int, alignment: int) -> int:
    return (value + alignment - 1) // alignment * alignment


paths = sorted([*RESOURCES.rglob("*.cat"), *RESOURCES.rglob("*.dog")])
assert len(paths) == 32, "This test requires the supplied 32-breed asset bundle"
lnz_count = 0
resource_count = 0
native_checks = Counter()
with sync_playwright() as p, tempfile.TemporaryDirectory(prefix="petz-breed-copy-test-") as scratch:
    browser = p.chromium.launch(channel="msedge", headless=True)
    page = browser.new_page()
    requests, errors = [], []
    page.on("request", lambda request: requests.append(request))
    page.on("pageerror", lambda error: errors.append(str(error)))
    for route in ("breed-file", "pet-save"):
        response = page.goto(f"{ROOT}/tests/{route}")
        assert response.status == 200
        expect(page.locator("body")).to_have_attribute("data-test-status", re.compile("^(passed|failed)$"),
                                                    timeout=120000)
        results = page.locator("#results").inner_text()
        assert page.locator("body").get_attribute("data-test-status") == "passed", results
        print(route, results.splitlines()[-1], flush=True)
    page.evaluate("() => localStorage.setItem('petz-online.original-copy.v1', 'unchanged')")
    for path in paths:
        pe = PeFile(path)
        original = pe.data
        original_hash = hashlib.sha256(original).hexdigest()
        copy = Path(scratch) / "original.bin"  # the Windows checksum API reads a file
        copy.write_bytes(original)
        stored, calculated = windows_checksum(copy)
        assert stored == 0
        checksum_offset = struct.unpack_from("<I", original, 60)[0] + 24 + 64
        expected_resources = [[r.kind, r.name, r.language, r.offset, r.size] for r in pe.resources]
        resource_count += len(pe.resources)
        lnz_count += sum(r.kind == "LNZ" for r in pe.resources)
        for checked in (False, True):
            source = bytearray(original)
            if checked:
                struct.pack_into("<I", source, checksum_offset, calculated)
            digest = hashlib.sha256(source).hexdigest()
            result = page.evaluate("""async encoded => {
                const {inspectBreedFile, patchBreedLnz, replaceBreedLnz} = await import('/petz/breed-file.js');
                const {PetDocument} = await import('/petz/pet-document.js');
                const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
                const hash = async data => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
                    value => value.toString(16).padStart(2, '0')).join('');
                const inspection = inspectBreedFile(bytes);
                const patches = inspection.lnz.filter(resource => resource.byteLength).map(resource => {
                    const offset = resource.offset;
                    return {offset, before: bytes.slice(offset, offset + 1),
                        after: new Uint8Array([bytes[offset] === 65 ? 66 : 65])};
                });
                const noop = patchBreedLnz(bytes, []), edited = patchBreedLnz(bytes, patches);
                const reverse = patches.map(patch => ({offset: patch.offset, before: patch.after, after: patch.before}));
                const restored = patchBreedLnz(edited, reverse);
                const replacements = inspection.lnz.map((resource, index) => {
                    const before = bytes.slice(resource.offset, resource.offset + resource.byteLength);
                    const suffix = new TextEncoder().encode('\\r\\n; append-only fixture\\r\\n');
                    const after = index % 3 === 0 ? new Uint8Array([...before, ...suffix]) :
                        index % 3 === 1 ? before.slice(0, Math.floor(before.length / 2)) : new Uint8Array();
                    return {name: resource.name, language: resource.language, before, after};
                });
                const resized = replaceBreedLnz(bytes, replacements.reverse());
                const document = new PetDocument('breed', bytes);
                const committed = document.commit(0, resized, 'Resize LNZ resources');
                if (!committed.changed || committed.discardedUndoCount)
                    throw new Error('Real breed edit was not retained in undo history');
                document.undo(document.state.revision);
                if (await hash(document.snapshot().bytes) !== await hash(bytes))
                    throw new Error('Real breed document undo did not restore the exact original layout');
                document.redo(document.state.revision);
                if (await hash(document.snapshot().bytes) !== await hash(resized))
                    throw new Error('Real breed document redo changed the edited layout');
                document.reset(document.state.revision);
                if (await hash(document.snapshot().bytes) !== await hash(bytes) || document.state.historyBytes !== 0)
                    throw new Error('Real breed document reset failed');
                const limited = new PetDocument('breed', bytes, {historyByteLimit: 1});
                if (limited.commit(0, resized, 'Unrecorded resize').discardedUndoCount !== 1)
                    throw new Error('Oversized real breed undo loss was not reported');
                limited.reset(limited.state.revision);
                if (await hash(limited.snapshot().bytes) !== await hash(bytes))
                    throw new Error('History eviction lost the permanent original breed');
                const contentRestored = replaceBreedLnz(resized, replacements.map(item => ({
                    name: item.name, language: item.language, before: item.after, after: item.before,
                })));
                const restoredResources = inspectBreedFile(contentRestored).lnz;
                for (const item of replacements) {
                    const resource = restoredResources.find(r => r.name === item.name && r.language === item.language);
                    if (!resource || resource.byteLength !== item.before.length ||
                        !item.before.every((value, index) => contentRestored[resource.offset + index] === value))
                        throw new Error('Subsequent replacement did not restore the original resource content');
                }
                let binary = '';
                for (let offset = 0; offset < resized.length; offset += 32768)
                    binary += String.fromCharCode(...resized.subarray(offset, offset + 32768));
                return {resources: inspection.resources.map(r => [String(r.kind), String(r.name), String(r.language),
                        r.offset, r.byteLength]),
                    checksum: inspection.checksum, editedChecksum: inspectBreedFile(edited).checksum,
                    source: await hash(bytes), noop: await hash(noop), edited: await hash(edited),
                    restored: await hash(restored), independent: bytes.buffer !== noop.buffer && bytes.buffer !== edited.buffer,
                    resized: btoa(binary), resizeNoop: await hash(replaceBreedLnz(bytes, [])),
                    sourceAfterResize: await hash(bytes),
                    contentRestored: await hash(contentRestored), restoredFileBytes: contentRestored.length,
                    patches: patches.map(patch => ({offset: patch.offset, value: patch.after[0]}))};
            }""", base64.b64encode(source).decode("ascii"))
            assert result["resources"] == expected_resources
            assert result["checksum"]["calculated"] == calculated
            assert result["source"] == result["noop"] == result["restored"] == digest
            assert result["independent"]
            expected = source.copy()
            for patch in result["patches"]:
                expected[patch["offset"]] = patch["value"]
            candidate = Path(scratch) / "candidate.bin"
            candidate.write_bytes(source)
            native_checks.update(windows_resources(candidate, PeFile(candidate)))
            if path == paths[0] and not checked:
                incorrect = PeFile(candidate)
                resource = next(item for item in incorrect.resources if item.kind == "LNZ" and item.size)
                altered = bytearray(incorrect.data)
                altered[resource.offset] ^= 1
                incorrect.data = bytes(altered)
                try:
                    windows_resources(candidate, incorrect)
                except AssertionError as error:
                    assert "Windows resource bytes differ" in str(error), str(error)
                else:
                    raise AssertionError("Windows oracle accepted deliberately incorrect expected resource bytes")
                assert candidate.read_bytes() == source, "Failed oracle check changed the candidate"
            candidate.write_bytes(expected)
            _, edited_checksum = windows_checksum(candidate)
            if checked:
                struct.pack_into("<I", expected, checksum_offset, edited_checksum)
            candidate.write_bytes(expected)
            native_checks.update(windows_resources(candidate, PeFile(candidate)))
            assert result["editedChecksum"]["calculated"] == edited_checksum
            assert result["editedChecksum"]["stored"] == (edited_checksum if checked else 0)
            assert result["edited"] == hashlib.sha256(expected).hexdigest()
            assert result["edited"] != digest
            assert result["resizeNoop"] == result["sourceAfterResize"] == digest
            resized = base64.b64decode(result["resized"], validate=True)
            assert result["contentRestored"] != digest and result["restoredFileBytes"] > len(resized)
            candidate.write_bytes(resized)
            resized_pe = PeFile(candidate)
            pe_offset = struct.unpack_from("<I", source, 60)[0]
            optional = pe_offset + 24
            count = struct.unpack_from("<H", source, pe_offset + 6)[0]
            slot = optional + struct.unpack_from("<H", source, pe_offset + 20)[0] + count * 40
            section_alignment, file_alignment = struct.unpack_from("<II", source, optional + 32)
            image_size = struct.unpack_from("<I", source, optional + 56)[0]
            edits = []
            lnz_index = 0
            for resource, entry in zip(pe.resources, resource_entries(pe)):
                if resource.kind != "LNZ":
                    continue
                before = source[resource.offset:resource.offset + resource.size]
                after = (before + b"\r\n; append-only fixture\r\n" if lnz_index % 3 == 0 else
                         before[:len(before) // 2] if lnz_index % 3 == 1 else b"")
                edits.append((entry, resource, after))
                lnz_index += 1
            edits.sort(key=lambda item: item[0])
            payload = bytearray()
            locations = {}
            for entry, resource, after in edits:
                payload.extend(b"\0" * (align(len(payload), 4) - len(payload)))
                locations[(resource.kind, resource.name, resource.language)] = (len(payload), after)
                payload.extend(after or b"\0")
            raw_offset = align(len(source), file_alignment)
            raw_size = align(len(payload), file_alignment)
            expected_resize = source + bytearray(raw_offset + raw_size - len(source))
            expected_resize[raw_offset:raw_offset + len(payload)] = payload
            expected_resize[slot:slot + 8] = b".petzlnz"
            struct.pack_into("<H", expected_resize, pe_offset + 6, count + 1)
            initialized = struct.unpack_from("<I", source, optional + 8)[0]
            struct.pack_into("<I", expected_resize, optional + 8, initialized + raw_size)
            struct.pack_into("<I", expected_resize, optional + 56, align(image_size + raw_size, section_alignment))
            struct.pack_into("<IIII", expected_resize, slot + 8, len(payload), image_size, raw_size, raw_offset)
            struct.pack_into("<I", expected_resize, slot + 36, 0x40000040)
            for entry, resource, after in edits:
                relative, _ = locations[(resource.kind, resource.name, resource.language)]
                struct.pack_into("<II", expected_resize, entry, image_size + relative, len(after))
            resize_stored, resize_checksum = windows_checksum(candidate)
            if checked:
                struct.pack_into("<I", expected_resize, checksum_offset, resize_checksum)
            assert resize_stored == (resize_checksum if checked else 0)
            assert resized == expected_resize, "Unexpected bytes outside planned section/header/resource updates"
            assert len(resized_pe.resources) == len(pe.resources)
            native_checks.update(windows_resources(candidate, resized_pe))
            for old_resource, new_resource in zip(pe.resources, resized_pe.resources):
                key = (old_resource.kind, old_resource.name, old_resource.language)
                assert key == (new_resource.kind, new_resource.name, new_resource.language)
                actual = resized[new_resource.offset:new_resource.offset + new_resource.size]
                if key in locations:
                    relative, after = locations[key]
                    assert new_resource.offset == raw_offset + relative and actual == after
                else:
                    assert new_resource.offset == old_resource.offset and new_resource.size == old_resource.size
                    assert actual == source[old_resource.offset:old_resource.offset + old_resource.size]
        assert hashlib.sha256(path.read_bytes()).hexdigest() == original_hash
        print(f"PASS {path.name}: exact document undo/redo/reset; source/fixed/resized Windows resource reads", flush=True)
    assert lnz_count == 71
    assert resource_count == 2497
    assert native_checks["resources"] == resource_count * 12
    assert native_checks["LNZ"] == lnz_count * 12
    assert native_checks["empty"] == 12
    assert native_checks["mapping-1"] + native_checks["mapping-2"] + native_checks["mapping-3"] == 384
    assert not errors, errors
    assert all(request.method == "GET" and request.url.startswith(ROOT + "/") for request in requests)
    assert page.evaluate("() => localStorage.getItem('petz-online.original-copy.v1')") == "unchanged"
    print("PASS 32 breeds / 71 LNZ resources; Windows checksum oracle; no uploads or original-file changes")
    print(f"PASS Windows resource lookup totals: {dict(native_checks)}")
    browser.close()
