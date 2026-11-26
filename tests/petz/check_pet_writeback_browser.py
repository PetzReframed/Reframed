"""Copy-only LNZ patch checks; never write samples or upload pet bytes."""

import hashlib
import re
import struct

from playwright.sync_api import expect, sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))  # the repository: tests.petz.built_pets
from tests.petz.built_pets import sample_pets
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT = "http://127.0.0.1:8000"
# The development server's sample pets (server/shared/server.py PET_SAMPLES), a dog and a cat built through the
# port's adoption (tests/petz/built_pets.py sample_pets); their digests guard them against a write.
PETS = sample_pets()
HASHES = {name: hashlib.sha256(path.read_bytes()).hexdigest() for name, path in PETS.items()}

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context()
    page = context.new_page()
    requests, errors = [], []
    page.on("request", lambda request: requests.append(request))
    page.on("pageerror", lambda error: errors.append(str(error)))
    response = page.goto(f"{ROOT}/tests/pet-save")
    assert response.status == 200
    expect(page.locator("body")).to_have_attribute("data-test-status", re.compile("^(passed|failed)$"),
                                                timeout=120000)
    results = page.locator("#results").inner_text()
    assert page.locator("body").get_attribute("data-test-status") == "passed", results
    print(results.splitlines()[-1])
    page.evaluate("() => localStorage.setItem('petz-online.original-copy.v1', 'unchanged')")
    for name, digest in HASHES.items():
        path = PETS[name]
        source = path.read_bytes()
        assert hashlib.sha256(source).hexdigest() == digest, f"{name} is not the sample just built"
        result = page.evaluate("""async values => {
            const {inspectPetAssociations, patchPetLnz} = await import('/petz/pet-save.js');
            const bytes = new Uint8Array(values), original = bytes.slice();
            const inspection = inspectPetAssociations(bytes);
            const patches = ['adult', 'juvenile'].map(stage => {
                const definition = inspection.appearance[stage];
                const match = definition.text.match(/[0-9]([ \\t])[+-]?[0-9]/);
                if (!match) throw new Error(`Missing numeric whitespace fixture in ${stage}`);
                const offset = definition.offset + match.index + 1;
                return {offset, before: bytes.slice(offset, offset + 1),
                    after: new Uint8Array([bytes[offset] === 9 ? 32 : 9])};
            });
            const noop = patchPetLnz(bytes, []), edited = patchPetLnz(bytes, patches);
            const after = inspectPetAssociations(edited);
            if (JSON.stringify(inspection.behavior) !== JSON.stringify(after.behavior) ||
                JSON.stringify(inspection.associations) !== JSON.stringify(after.associations))
                throw new Error('Saved behavior or associations changed');
            if (inspection.lnzVariationSeed !== after.lnzVariationSeed)
                throw new Error('LNZ patch changed the stored variation seed');
            if (!bytes.every((value, index) => value === original[index]))
                throw new Error('Source bytes changed');
            const reverse = patches.map(patch => ({offset: patch.offset, before: patch.after, after: patch.before}));
            const restored = patchPetLnz(edited, reverse);
            if (!restored.every((value, index) => value === original[index]))
                throw new Error('Reverse transaction did not restore the original file');
            return {noop: Array.from(noop), edited: Array.from(edited), storedSeed: inspection.lnzVariationSeed,
                patches: patches.map(patch => ({offset: patch.offset, value: patch.after[0]}))};
        }""", list(source))
        assert result["storedSeed"] == struct.unpack_from("<I", source, 895)[0]
        assert bytes(result["noop"]) == source
        expected = bytearray(source)
        for patch in result["patches"]:
            assert source[patch["offset"]] in (9, 32)
            expected[patch["offset"]] = patch["value"]
        payload_end = source.index(b"PFMAGICPETZIII\0")
        expected[798:800] = (sum(expected[816:payload_end]) & 65535).to_bytes(2, "little")
        expected[796:798] = b"\0\0"
        expected[796:798] = (sum(expected[:816]) & 65535).to_bytes(2, "little")
        assert bytes(result["edited"]) == expected
        assert bytes(result["edited"]) != source
        page.goto(f"{ROOT}/pets")
        page.locator("#pet-file").set_input_files(path)
        expect(page.locator("#status")).to_contain_text("payload has not been inspected")
        seed_label = page.get_by_text("Stored LNZ variation seed", exact=True)
        expect(seed_label).to_have_count(0)
        page.locator("#pet-state-mode").check()
        expect(seed_label.locator("xpath=following-sibling::dd[1]")).to_have_text(str(struct.unpack_from("<I", source, 895)[0]))
        expect(page.locator("#status")).to_contain_text("payload checksum remains unverified")
        page.locator("#pet-appearance-mode").check()
        expect(page.locator("#status")).to_contain_text("payload checksums matched")
        expect(seed_label.locator("xpath=following-sibling::dd[1]")).to_have_text(str(struct.unpack_from("<I", source, 895)[0]))
        page.locator("#pet-appearance-mode").uncheck()
        page.locator("#pet-state-mode").uncheck()
        expect(page.locator("#status")).to_contain_text("payload has not been inspected")
        expect(seed_label).to_have_count(0)
        assert hashlib.sha256(path.read_bytes()).hexdigest() == digest, f"{name} was modified on disk"
        print(f"PASS {name}: exact no-op, fixed-width edits, independent checksums and full undo")
        adult_start = 5998
        adult_end = source.index(b"\0", adult_start)
        juvenile_start = adult_end + 5
        juvenile_end = source.index(b"\0", juvenile_start)
        assert source[adult_end:juvenile_start] == source[juvenile_end:juvenile_end + 5] == b"\0\xaa\xcc\xbb\x03"
        for adult_after, juvenile_after in [
            (source[adult_start:adult_end] + b"\r\n; resize fixture\r\n", source[juvenile_start:juvenile_end]),
            (b"", source[juvenile_start:juvenile_end] + b"\r\n; larger juvenile\r\n"),
            (b"", b""),
        ]:
            resized = page.evaluate("""async ({values, adult, juvenile}) => {
                const {inspectPetAssociations, replacePetLnz} = await import('/petz/pet-save.js');
                const {PetDocument} = await import('/petz/pet-document.js');
                const source = new Uint8Array(values), original = source.slice();
                const before = inspectPetAssociations(source);
                const replacements = ['juvenile', 'adult'].map(stage => {
                    const definition = before.appearance[stage];
                    return {stage, before: source.slice(definition.offset, definition.offset + definition.byteLength),
                        after: new Uint8Array(stage === 'adult' ? adult : juvenile)};
                });
                const noop = replacePetLnz(source, []), edited = replacePetLnz(source, replacements);
                const document = new PetDocument('pet', source);
                const commit = document.commit(0, edited, 'Replace definitions');
                if (!commit.changed || commit.discardedUndoCount) throw new Error('Pet edit was not retained');
                document.undo(document.state.revision);
                const undone = document.snapshot().bytes;
                if (undone.length !== source.length || !undone.every((value, index) => value === source[index]))
                    throw new Error('Pet document undo was not byte-identical');
                document.redo(document.state.revision);
                const redone = document.snapshot().bytes;
                if (redone.length !== edited.length || !redone.every((value, index) => value === edited[index]))
                    throw new Error('Pet document redo was not byte-identical');
                document.reset(document.state.revision);
                const reset = document.snapshot().bytes;
                if (reset.length !== source.length || !reset.every((value, index) => value === source[index]) ||
                    document.state.historyBytes !== 0 || document.state.dirty)
                    throw new Error('Pet document reset lost original bytes or retained history');
                const after = inspectPetAssociations(edited);
                const inverse = replacements.map(item => ({stage: item.stage, before: item.after, after: item.before}));
                const restored = replacePetLnz(edited, inverse);
                if (!noop.every((value, index) => value === source[index]) ||
                    restored.length !== source.length || !restored.every((value, index) => value === source[index]))
                    throw new Error('Resize no-op or inverse differs from the original');
                if (!source.every((value, index) => value === original[index]))
                    throw new Error('Resize changed source bytes');
                const delta = edited.length - source.length;
                if (after.associations.offset !== before.associations.offset + delta ||
                    after.associations.endOffset !== before.associations.endOffset + delta)
                    throw new Error('Association boundaries did not shift with the resized definitions');
                if (JSON.stringify(after.associations.values) !== JSON.stringify(before.associations.values) ||
                    JSON.stringify(after.associations.timestamps) !== JSON.stringify(before.associations.timestamps))
                    throw new Error('Association values changed');
                if (!edited.subarray(after.appearance.endOffset).every((value, index) =>
                    value === source[before.appearance.endOffset + index]))
                    throw new Error('Remaining serialized payload or picture changed');
                return {edited: Array.from(edited), adultOffset: after.appearance.adult.offset,
                    juvenileOffset: after.appearance.juvenile.offset, appearanceEnd: after.appearance.endOffset,
                    pictureOffset: after.pictureOffset};
            }""", {"values": list(source), "adult": list(adult_after), "juvenile": list(juvenile_after)})
            expected = bytearray(source[:adult_start] + adult_after + source[adult_end:juvenile_start]
                                 + juvenile_after + source[juvenile_end:])
            delta = len(expected) - len(source)
            new_payload_end = payload_end + delta
            expected[798:800] = (sum(expected[816:new_payload_end]) & 65535).to_bytes(2, "little")
            expected[796:798] = b"\0\0"
            expected[796:798] = (sum(expected[:816]) & 65535).to_bytes(2, "little")
            assert bytes(resized["edited"]) == expected
            assert resized["adultOffset"] == adult_start
            assert resized["juvenileOffset"] == adult_start + len(adult_after) + 5
            assert resized["pictureOffset"] == new_payload_end + 15
            # Walk variable appearance records independently of the browser parser.
            records_offset = resized["juvenileOffset"] + len(juvenile_after) + 5 + 4 + 0xdc8
            count = struct.unpack_from("<i", expected, records_offset)[0]
            position = records_offset + 4
            assert count >= 0
            for _ in range(count):
                length = struct.unpack_from("<i", expected, position + 2)[0]
                assert length >= 0
                position += 6 + length
                assert position < new_payload_end
            assert expected[position:position + 17] == b"p.f.magicpetzIII\0"
            assert position + 17 == resized["appearanceEnd"]
        assert hashlib.sha256(path.read_bytes()).hexdigest() == digest, f"{name} was modified on disk"
        print(f"PASS {name}: resized records/picture preservation; exact inverse and document undo/redo/reset")
    assert not errors, errors
    assert all(request.method == "GET" and request.url.startswith(ROOT + "/") for request in requests)
    assert all("variationSeed=" not in request.url for request in requests), "Inspector reused a stored seed in an API request"
    assert page.evaluate("() => localStorage.getItem('petz-online.original-copy.v1')") == "unchanged"
    print("PASS no uploads, external requests, browser-save changes or original-file writes")
    browser.close()
